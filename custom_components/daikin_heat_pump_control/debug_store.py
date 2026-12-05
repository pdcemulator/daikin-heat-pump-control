"""Data store of the debug panel: the log lines and the values in them.

While the debug panel is switched on, the store takes every log line of the
buses, whether a panel is open or not. The lines go to a file (one JSON line
per log line; a day of both buses is far too much for the memory); the values
in them are kept in memory as a history of their changes, from which the
charts of the panel are drawn. The live store reaches back `HOURS`; older
lines and values fall away. Starting a long recording or clearing the store
empties it. After a restart or a reload the store is read back from its file.

The value of a line is the text the log shows ("30.0 °C", "on", "heating");
the history is built from it, so a log read from a file gives the same.
"""

from array import array
from bisect import bisect_left, bisect_right
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import timedelta
import json
import logging
import math
from pathlib import Path
import re
import time
from typing import TYPE_CHECKING, Any, Final

from homeassistant.core import CALLBACK_TYPE, HassJob, HomeAssistant, callback
from homeassistant.helpers.event import async_call_later, async_track_time_interval

from .const import DOMAIN, Bus
from .debug import Line, bus_log

if TYPE_CHECKING:
    from .runtime import DaikinConfigEntry

_LOGGER = logging.getLogger(__name__)

HOURS: Final = 24
HOUR_MS: Final = 3600 * 1000
FLUSH_INTERVAL: Final = timedelta(seconds=10)
TRIM_INTERVAL: Final = timedelta(hours=1)
# Lines between two entries of the index of the file.
INDEX_STEP: Final = 1000
DEFAULT_POINTS: Final = 1000
MAX_POINTS: Final = 10000
MAX_LINES_PAGE: Final = 1000
NOTIFY_DELAY: Final = 1.0

NUMBER: Final = "number"
BINARY: Final = "binary"
TEXT: Final = "text"

# "30.0 °C", "-2", "1.8 A", "5757 h"
_NUMBER: Final = re.compile(r"^(-?\d+(?:\.\d+)?)(?: (.+))?$")
# The log shows a value that is not known as this text.
UNKNOWN_TEXT: Final = "—"

type Value = float | str | None
type KeysListener = Callable[[dict[str, Any]], None]


def store_file(hass: HomeAssistant) -> Path:
    """Return the file of the log lines."""
    return Path(hass.config.path(DOMAIN, "debug", "lines.jsonl"))


def parse_value(text: str) -> tuple[str | None, Value, str | None]:
    """Return kind, value and unit of the text of a logged value.

    The kind is None for an unknown value ("—").
    """
    if text == UNKNOWN_TEXT:
        return None, None, None
    if text in ("on", "off"):
        return BINARY, text, None
    if match := _NUMBER.match(text):
        return NUMBER, float(match[1]), match[2] or ""
    return TEXT, text, None


@dataclass(slots=True)
class Series:
    """The changes of one value of one bus, oldest first."""

    id: str
    bus: str
    key: str
    name: str
    kind: str
    unit: str | None
    times: array[int] = field(default_factory=lambda: array("q"))
    # numbers as floats (NaN: unknown), binary and text values as strings
    numbers: array[float] = field(default_factory=lambda: array("d"))
    texts: list[str | None] = field(default_factory=list)

    def __len__(self) -> int:
        """Return the number of changes."""
        return len(self.times)

    def value(self, index: int) -> Value:
        """Return the value of a change."""
        if self.kind == NUMBER:
            number = self.numbers[index]
            return None if math.isnan(number) else number
        return self.texts[index]

    def add(self, at: int, value: Value) -> None:
        """Add a value if it differs from the last one."""
        if self.times and self.value(len(self) - 1) == value:
            return
        if self.times and at < self.times[-1]:
            # lines of two buses come in batches: keep the order of the times
            at = self.times[-1]
        self.times.append(at)
        if self.kind == NUMBER:
            self.numbers.append(math.nan if value is None else float(value))
        else:
            self.texts.append(None if value is None else str(value))

    def trim(self, before: int) -> None:
        """Drop the changes before `before`, keeping the one in force then."""
        index = bisect_right(self.times, before) - 1
        if index <= 0:
            return
        del self.times[:index]
        if self.kind == NUMBER:
            del self.numbers[:index]
        else:
            del self.texts[:index]

    def window(self, start: int, end: int, points: int) -> list[list[Any]]:
        """Return the changes from `start` to `end` as [time, value].

        The value in force at `start` comes first, at `start`. Numbers are
        thinned to about `points`: per time slot the first, smallest, largest
        and last value, so peaks stay. Binary and text values keep every change.
        """
        first = bisect_right(self.times, start)
        last = bisect_right(self.times, end)
        result: list[list[Any]] = []
        if first > 0:
            result.append([start, self.value(first - 1)])
        indexes = range(first, last)
        if self.kind != NUMBER or len(indexes) <= points:
            result.extend([self.times[i], self.value(i)] for i in indexes)
            return result
        slots = max(1, points // 4)
        width = max(1, (end - start) / slots)
        slot_start = first
        while slot_start < last:
            slot = int((self.times[slot_start] - start) // width)
            slot_end = bisect_left(
                self.times, start + (slot + 1) * width, slot_start, last
            )
            slot_end = max(slot_end, slot_start + 1)
            chosen = {slot_start, slot_end - 1}
            known = [
                i for i in range(slot_start, slot_end) if self.value(i) is not None
            ]
            if known:
                chosen.add(min(known, key=lambda i: self.numbers[i]))
                chosen.add(max(known, key=lambda i: self.numbers[i]))
            if len(known) < slot_end - slot_start:
                # a gap (unknown) inside the slot stays visible
                chosen.add(
                    next(
                        i for i in range(slot_start, slot_end) if self.value(i) is None
                    )
                )
            result.extend([self.times[i], self.value(i)] for i in sorted(chosen))
            slot_start = slot_end
        return result

    def info(self) -> dict[str, Any]:
        """Return what the list of the panel shows about the value."""
        return {
            "id": self.id,
            "bus": self.bus,
            "key": self.key,
            "name": self.name,
            "kind": self.kind,
            "unit": self.unit,
        }


class Values:
    """The value histories of the logged lines."""

    def __init__(self) -> None:
        """Initialize empty."""
        self.series: dict[str, Series] = {}

    def add_lines(self, lines: Iterable[Line]) -> bool:
        """Add the values of lines; True when a new value appeared."""
        new = False
        for line in lines:
            for item in line.get("values") or ():
                new |= self._add(line, item)
        return new

    def _add(self, line: Line, item: dict[str, Any]) -> bool:
        kind, value, unit = parse_value(str(item.get("value", "")))
        series_id = f"{line['bus']}.{item['key']}"
        series = self.series.get(series_id)
        new = series is None
        if series is None:
            if kind is None:
                # the kind is not known yet: wait for the first known value
                return False
            series = self.series[series_id] = Series(
                id=series_id,
                bus=line["bus"],
                key=item["key"],
                name=item.get("name", ""),
                kind=kind,
                unit=unit,
            )
        elif kind is not None and kind != series.kind:
            value = None
        series.add(int(line["time"]), value)
        return new

    def trim(self, before: int) -> None:
        """Drop the changes before `before` (the value then in force stays)."""
        for series in self.series.values():
            series.trim(before)


@dataclass(slots=True)
class _Index:
    """Time and position in the file of every `INDEX_STEP`-th line."""

    times: list[int] = field(default_factory=list)
    offsets: list[int] = field(default_factory=list)
    lines: int = 0
    size: int = 0
    first: int | None = None
    last: int | None = None

    def add(self, at: int, length: int) -> None:
        if self.lines % INDEX_STEP == 0:
            self.times.append(at)
            self.offsets.append(self.size)
        if self.first is None:
            self.first = at
        self.last = at
        self.lines += 1
        self.size += length


def _encode(line: Line) -> bytes:
    return (json.dumps(line, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def _read_file(path: Path, since: int) -> tuple[list[Line], int]:
    """Return the lines of the file from `since` on and the size of the file.

    Unreadable lines are skipped; older lines are dropped from the file.
    """
    if not path.exists():
        return [], 0
    lines: list[Line] = []
    dropped = False
    with path.open("rb") as file:
        for raw in file:
            try:
                line = json.loads(raw)
            except ValueError:
                dropped = True
                continue
            if not isinstance(line, dict) or not isinstance(line.get("time"), int):
                dropped = True
                continue
            if line["time"] < since:
                dropped = True
                continue
            lines.append(line)
    if dropped:
        _write_lines(path, lines)
    return lines, path.stat().st_size


def _write_lines(path: Path, lines: list[Line]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    with temp.open("wb") as file:
        for line in lines:
            file.write(_encode(line))
    temp.replace(path)


def _append(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("ab") as file:
        file.write(data)


def _cut(path: Path, offset: int) -> None:
    """Drop the start of the file up to `offset`."""
    temp = path.with_suffix(".tmp")
    with path.open("rb") as source, temp.open("wb") as target:
        source.seek(offset)
        while chunk := source.read(1 << 20):
            target.write(chunk)
    temp.replace(path)


def _clear(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"")


def _read_block(path: Path, start: int, end: int | None) -> list[bytes]:
    with path.open("rb") as file:
        file.seek(start)
        data = file.read() if end is None else file.read(end - start)
    return data.splitlines()


class DebugStore:
    """Log lines and value histories of the debug panel of a config entry."""

    def __init__(
        self, hass: HomeAssistant, entry: DaikinConfigEntry, path: Path | None = None
    ) -> None:
        """Initialize for a config entry."""
        self.hass = hass
        self.entry = entry
        self.path = path or store_file(hass)
        self.values = Values()
        self.source = "live"
        self._index = _Index()
        self._buffer: list[bytes] = []
        self._listeners: list[KeysListener] = []
        self._unsubs: list[CALLBACK_TYPE] = []
        self._unsub_notify: CALLBACK_TYPE | None = None
        self.running = False

    # ---------------------------------------------------------- lifecycle

    async def async_start(self) -> None:
        """Read the file back and take the lines of the buses from now on."""
        since = self._now() - HOURS * HOUR_MS
        lines, _size = await self.hass.async_add_executor_job(
            _read_file, self.path, since
        )
        self._rebuild(lines)
        buses = {
            bus for bus in self.entry.runtime_data.channels if isinstance(bus, Bus)
        }
        self._unsubs.append(bus_log(self.hass).async_subscribe(buses, self._on_lines))
        self._unsubs.append(
            async_track_time_interval(
                self.hass, self._on_flush, FLUSH_INTERVAL, cancel_on_shutdown=True
            )
        )
        self._unsubs.append(
            async_track_time_interval(
                self.hass, self._on_trim, TRIM_INTERVAL, cancel_on_shutdown=True
            )
        )
        self.running = True

    async def async_stop(self) -> None:
        """Write what is buffered and stop taking lines."""
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        if self._unsub_notify is not None:
            self._unsub_notify()
            self._unsub_notify = None
        self.running = False
        await self.async_flush()

    async def async_remove(self) -> None:
        """Remove the file (the debug panel was switched off)."""
        await self.async_stop()
        await self.hass.async_add_executor_job(self._unlink)

    def _unlink(self) -> None:
        self.path.unlink(missing_ok=True)

    def _now(self) -> int:
        return round(time.time() * 1000)

    def _rebuild(self, lines: list[Line]) -> None:
        self.values = Values()
        self.values.add_lines(lines)
        self._index = _Index()
        for line in lines:
            self._index.add(line["time"], len(_encode(line)))

    # ------------------------------------------------------------- lines

    @callback
    def _on_lines(self, lines: list[Line]) -> None:
        for line in lines:
            data = _encode(line)
            self._buffer.append(data)
            self._index.add(line["time"], len(data))
        if self.values.add_lines(lines):
            self._notify_later()

    async def async_flush(self) -> None:
        """Append the buffered lines to the file."""
        if not self._buffer:
            return
        data = b"".join(self._buffer)
        self._buffer.clear()
        await self.hass.async_add_executor_job(_append, self.path, data)

    async def _on_flush(self, _now: Any) -> None:
        await self.async_flush()

    async def _on_trim(self, _now: Any) -> None:
        await self.async_trim(self._now() - HOURS * HOUR_MS)

    async def async_trim(self, before: int) -> None:
        """Drop the lines and changes older than `before`."""
        self.values.trim(before)
        index = self._index
        # whole blocks of the index only: the first block may keep older lines
        keep = bisect_right(index.times, before) - 1
        if keep <= 0:
            return
        await self.async_flush()
        offset = index.offsets[keep]
        await self.hass.async_add_executor_job(_cut, self.path, offset)
        index.times = index.times[keep:]
        index.offsets = [value - offset for value in index.offsets[keep:]]
        index.lines -= keep * INDEX_STEP
        index.size -= offset
        index.first = index.times[0]

    async def async_clear(self, source: str = "live") -> None:
        """Empty the store."""
        self._buffer.clear()
        self.values = Values()
        self._index = _Index()
        self.source = source
        await self.hass.async_add_executor_job(_clear, self.path)
        self._notify()

    async def async_lines(
        self,
        *,
        before: int | None = None,
        after: int | None = None,
        limit: int = MAX_LINES_PAGE,
        text: str = "",
    ) -> dict[str, Any]:
        """Return a page of lines, oldest first.

        Without `after` the page ends before `before` (or with the newest
        line); with `after` it starts after it. `text` keeps the lines whose
        JSON contains it (case-insensitive).
        """
        await self.async_flush()
        index = self._index
        limit = max(1, min(limit, MAX_LINES_PAGE))
        needle = text.lower().encode()
        return await self.hass.async_add_executor_job(
            self._page,
            list(index.times),
            list(index.offsets),
            before,
            after,
            limit,
            needle,
        )

    def _page(
        self,
        times: list[int],
        offsets: list[int],
        before: int | None,
        after: int | None,
        limit: int,
        needle: bytes,
    ) -> dict[str, Any]:
        if not offsets or not self.path.exists():
            return {"lines": [], "more_before": False, "more_after": False}
        blocks = [
            (offsets[i], offsets[i + 1] if i + 1 < len(offsets) else None)
            for i in range(len(offsets))
        ]

        def matching(block: int) -> list[Line]:
            start, end = blocks[block]
            found = []
            for raw in _read_block(self.path, start, end):
                if needle and needle not in raw.lower():
                    continue
                line = json.loads(raw)
                if before is not None and line["time"] >= before:
                    continue
                if after is not None and line["time"] <= after:
                    continue
                found.append(line)
            return found

        result: list[Line] = []
        if after is None:
            block = len(blocks) - 1
            if before is not None:
                block = min(block, max(0, bisect_left(times, before)))
            while block >= 0 and len(result) <= limit:
                result = matching(block) + result
                block -= 1
            return {
                "lines": result[-limit:],
                "more_before": len(result) > limit or block >= 0,
                "more_after": before is not None,
            }
        block = max(0, bisect_right(times, after) - 1)
        while block < len(blocks) and len(result) <= limit:
            result += matching(block)
            block += 1
        page = result[:limit]
        return {
            "lines": page,
            "more_before": True,
            "more_after": len(result) > limit or block < len(blocks),
        }

    # ------------------------------------------------------------ values

    def keys(self) -> dict[str, Any]:
        """Return the source, the time span and the values of the store."""
        index = self._index
        return {
            "source": self.source,
            "first": index.first,
            "last": index.last,
            "lines": index.lines,
            "values": sorted(
                (series.info() for series in self.values.series.values()),
                key=lambda info: (info["key"], info["bus"]),
            ),
        }

    def series(
        self,
        ids: Iterable[str],
        start: int | None = None,
        end: int | None = None,
        points: int = DEFAULT_POINTS,
    ) -> dict[str, Any]:
        """Return the changes of values in a time span, numbers thinned."""
        index = self._index
        start = start if start is not None else (index.first or 0)
        end = end if end is not None else (index.last or self._now())
        points = max(4, min(points, MAX_POINTS))
        return {
            "start": start,
            "end": end,
            "series": {
                series_id: series.window(start, end, points)
                for series_id in ids
                if (series := self.values.series.get(series_id)) is not None
            },
        }

    @callback
    def async_subscribe(self, listener: KeysListener) -> CALLBACK_TYPE:
        """Send the keys to `listener` whenever values appear or go."""
        self._listeners.append(listener)

        @callback
        def _remove() -> None:
            self._listeners.remove(listener)

        return _remove

    @callback
    def _notify(self) -> None:
        if self._unsub_notify is not None:
            self._unsub_notify()
            self._unsub_notify = None
        keys = self.keys()
        for listener in list(self._listeners):
            listener(keys)

    @callback
    def _notify_later(self) -> None:
        if self._unsub_notify is not None:
            return

        @callback
        def _fire(_now: Any) -> None:
            self._unsub_notify = None
            self._notify()

        self._unsub_notify = async_call_later(
            self.hass,
            NOTIFY_DELAY,
            HassJob(_fire, f"{DOMAIN} debug store keys", cancel_on_shutdown=True),
        )
