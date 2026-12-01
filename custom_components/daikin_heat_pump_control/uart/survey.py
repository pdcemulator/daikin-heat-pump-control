"""Survey of the UART registers: ask every register once and keep the answer.

The survey only sends read requests. Each register gets one request; the
answer is kept raw, because in protocol S the length of an unknown register is
not known. An answer is complete when an I frame or a NAK has arrived, or when
no byte came for `QUIET_MS`; without any byte the register counts as silent
after `TIMEOUT_MS`. Times are ms of the ESP clock.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any, Final

from .protocol import I_ANSWER, NAK, Protocol, checksum, request

QUIET_MS: Final = 300
TIMEOUT_MS: Final = 1000
ALL_REGISTERS: Final = range(256)

ANSWER: Final = "answer"
NO_ANSWER: Final = "none"
REFUSED: Final = "nak"


@dataclass(frozen=True, slots=True, kw_only=True)
class SurveyEntry:
    """What one register answered."""

    register: int
    result: str
    data: bytes = b""
    # Length of the payload and whether the checksum is right; in protocol S
    # the answer is taken as it came, from the register byte to the checksum.
    length: int | None = None
    checksum_ok: bool | None = None

    def as_dict(self) -> dict[str, Any]:
        """Return the entry for the store, the diagnostics and the log."""
        entry: dict[str, Any] = {"result": self.result}
        if self.data:
            entry["data"] = self.data.hex(" ").upper()
        if self.length is not None:
            entry["length"] = self.length
            entry["checksum_ok"] = self.checksum_ok
        return entry


def _i_frame(data: bytes, register: int) -> tuple[int, bool] | None:
    """Return payload length and checksum state of a complete I answer."""
    if len(data) < 3 or data[0] != I_ANSWER or data[1] != register:
        return None
    total = 2 + data[2]
    if data[2] < 2 or len(data) < total:
        return None
    return total - 4, checksum(data[: total - 1]) == data[total - 1]


def _s_frame(data: bytes, register: int) -> tuple[int, bool] | None:
    """Return payload length and checksum state of an S answer of the register."""
    if len(data) < 2 or data[0] != register:
        return None
    return len(data) - 2, checksum(data[:-1]) == data[-1]


def evaluate(protocol: Protocol, register: int, data: bytes) -> SurveyEntry:
    """Return the entry for the bytes received after the request of a register."""
    if not data:
        return SurveyEntry(register=register, result=NO_ANSWER)
    if data == NAK:
        return SurveyEntry(register=register, result=REFUSED)
    frame = (
        _i_frame(data, register) if protocol is Protocol.I else _s_frame(data, register)
    )
    if frame is not None:
        length, checksum_ok = frame
        return SurveyEntry(
            register=register,
            result=ANSWER,
            data=data,
            length=length,
            checksum_ok=checksum_ok,
        )
    return SurveyEntry(register=register, result=ANSWER, data=data)


class RegisterSurvey:
    """Ask the registers one after the other and collect their answers."""

    def __init__(
        self, protocol: Protocol, registers: Iterable[int] = ALL_REGISTERS
    ) -> None:
        """Initialize the survey of the registers in a protocol."""
        self.protocol = protocol
        self._pending = list(registers)
        self.total = len(self._pending)
        self.entries: list[SurveyEntry] = []
        self._current: int | None = None
        self._since = 0
        self._last_byte: int | None = None
        self._buffer = bytearray()

    @property
    def done(self) -> bool:
        """Return True once every register was asked."""
        return self._current is None and not self._pending

    @property
    def waiting(self) -> bool:
        """Return True while an answer is expected."""
        return self._current is not None

    def next_request(self, now: int) -> bytes | None:
        """Return the request of the next register while none is open."""
        if self._current is not None or not self._pending:
            return None
        self._current = self._pending.pop(0)
        self._since = now
        self._last_byte = None
        self._buffer.clear()
        return request(self.protocol, self._current)

    def sent(self, timestamp: int) -> None:
        """Start the timeout when the bridge reports the request as sent."""
        if self._current is not None and self._last_byte is None:
            self._since = max(self._since, timestamp)

    def feed(self, timestamp: int, data: bytes) -> None:
        """Add received bytes to the answer of the open register."""
        if self._current is None or not data:
            return
        self._buffer.extend(data)
        self._last_byte = timestamp

    def check(self, now: int) -> SurveyEntry | None:
        """Close the open register if its answer is complete or overdue."""
        register = self._current
        if register is None:
            return None
        data = bytes(self._buffer)
        complete = data == NAK or (
            self.protocol is Protocol.I and _i_frame(data, register) is not None
        )
        if not complete:
            if self._last_byte is not None:
                if now - self._last_byte < QUIET_MS:
                    return None
            elif now - self._since < TIMEOUT_MS:
                return None
        entry = evaluate(self.protocol, register, data)
        self.entries.append(entry)
        self._current = None
        return entry

    def result(self) -> dict[str, dict[str, Any]]:
        """Return the entries by register (two hex digits)."""
        return {f"{entry.register:02X}": entry.as_dict() for entry in self.entries}
