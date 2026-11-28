"""Copy hourly statistics of previous entities to the new entities.

Only the hours before the first hour of the new entity are written, so
nothing it recorded is overwritten and a second run writes nothing. Several
sources are taken one after the other, each up to the first hour of the next.
Counters: the readings of the sources (their state, or their hourly maximum
if they have no sum) are turned into a running sum; afterwards the sums of
the new hours are raised so that there is no step at the change-over.
"""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
import logging
from typing import Any, Final

from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.models import (
    StatisticData,
    StatisticMeanType,
    StatisticMetaData,
)
from homeassistant.components.recorder.statistics import (
    async_import_statistics,
    get_metadata,
    statistics_during_period,
)
from homeassistant.core import HomeAssistant

_LOGGER = logging.getLogger(__name__)

START: Final = datetime(2000, 1, 1, tzinfo=UTC)
# A counter reading below this share of the previous one means a reset.
RESET_FRACTION: Final = 0.1
# Units that are the same value under another name.
SAME_UNITS: Final = frozenset(
    {("°C", "K"), ("K", "°C"), ("RPM", "rpm"), ("rpm", "RPM")}
)

type Row = Mapping[str, Any]


@dataclass(slots=True, kw_only=True)
class Step:
    """The hours taken from one source."""

    source: str
    first: float
    last: float
    hours: int


@dataclass(slots=True, kw_only=True)
class Job:
    """What is written for one new entity."""

    target: str
    metadata: StatisticMetaData
    steps: list[Step] = field(default_factory=list)
    rows: list[StatisticData] = field(default_factory=list)
    # Counters: raise the sums of the new hours from this hour on.
    adjust_from: datetime | None = None
    adjustment: float = 0.0
    skipped: list[str] = field(default_factory=list)


def units_fit(old: str | None, new: str | None) -> bool:
    """Return True if values in `old` can be taken as `new` unchanged."""
    return old == new or (old, new) in SAME_UNITS


def _counter_rows(rows: list[tuple[Row, bool]]) -> list[StatisticData]:
    """Readings and a running sum from rows (row, has its own state)."""
    result: list[StatisticData] = []
    previous: float | None = None
    total = 0.0
    for row, has_state in rows:
        reading = row.get("state") if has_state else row.get("max")
        if reading is None:
            continue
        if previous is not None:
            if reading < previous * RESET_FRACTION:
                total += reading
            elif reading < previous:
                # A dip below the previous reading is ignored.
                continue
            else:
                total += reading - previous
        previous = reading
        result.append(
            StatisticData(
                start=datetime.fromtimestamp(row["start"], UTC),
                state=reading,
                sum=round(total, 6),
            )
        )
    return result


def _mean_rows(rows: Iterable[Row]) -> list[StatisticData]:
    result: list[StatisticData] = []
    for row in rows:
        data = StatisticData(start=datetime.fromtimestamp(row["start"], UTC))
        for key in ("mean", "min", "max"):
            if (value := row.get(key)) is not None:
                data[key] = value
        result.append(data)
    return result


def _plan(hass: HomeAssistant, pairs: Mapping[str, list[str]]) -> list[Job]:
    """Work out the jobs (runs in the recorder executor)."""
    ids = set(pairs) | {source for sources in pairs.values() for source in sources}
    metadata = {
        statistic_id: meta
        for statistic_id, (_, meta) in get_metadata(hass, statistic_ids=ids).items()
    }
    now = datetime.now(UTC)
    types: Any = {"mean", "min", "max", "state", "sum"}
    jobs: list[Job] = []
    for target, sources in pairs.items():
        target_meta = metadata.get(target)
        if target_meta is None:
            continue
        target_rows = statistics_during_period(
            hass, START, now, {target}, "hour", None, types
        ).get(target, [])
        if not target_rows:
            continue
        boundary = target_rows[0]["start"]
        job = Job(target=target, metadata=target_meta)
        chain: list[tuple[str, list[Any], bool]] = []
        for source in sources:
            source_meta = metadata.get(source)
            if source_meta is None:
                continue
            if not units_fit(
                source_meta["unit_of_measurement"], target_meta["unit_of_measurement"]
            ):
                job.skipped.append(source)
                continue
            rows: list[Any] = [
                row
                for row in statistics_during_period(
                    hass, START, now, {source}, "hour", None, types
                ).get(source, [])
                if row["start"] < boundary
            ]
            if rows:
                chain.append((source, rows, source_meta["has_sum"]))
        chain.sort(key=lambda item: item[1][0]["start"])
        selected: list[tuple[Row, bool]] = []
        for index, (source, rows, has_sum) in enumerate(chain):
            until = (
                chain[index + 1][1][0]["start"] if index + 1 < len(chain) else boundary
            )
            taken = [row for row in rows if row["start"] < until]
            if taken:
                job.steps.append(
                    Step(
                        source=source,
                        first=taken[0]["start"],
                        last=taken[-1]["start"],
                        hours=len(taken),
                    )
                )
                selected.extend((row, has_sum) for row in taken)
        if not selected:
            continue
        if target_meta["has_sum"]:
            job.rows = _counter_rows(selected)
            if job.rows:
                first_new = target_rows[0]
                last_old = job.rows[-1]
                reading = first_new.get("state") or 0.0
                corrected = last_old["sum"] + max(0.0, reading - last_old["state"])
                job.adjustment = round(corrected - (first_new.get("sum") or 0.0), 6)
                job.adjust_from = datetime.fromtimestamp(boundary, UTC)
        else:
            job.rows = _mean_rows(row for row, _ in selected)
        if job.rows:
            jobs.append(job)
    return jobs


async def async_plan(hass: HomeAssistant, pairs: Mapping[str, list[str]]) -> list[Job]:
    """Return what would be written for new entity id -> previous statistic ids."""
    return await get_instance(hass).async_add_executor_job(_plan, hass, pairs)


async def async_import(hass: HomeAssistant, jobs: Iterable[Job]) -> int:
    """Write the jobs; return the number of hours written."""
    instance = get_instance(hass)
    hours = 0
    for job in jobs:
        meta = job.metadata
        metadata = StatisticMetaData(
            mean_type=meta.get("mean_type", StatisticMeanType.NONE),
            has_sum=meta["has_sum"],
            name=meta["name"],
            source="recorder",
            statistic_id=job.target,
            unit_class=meta["unit_class"],
            unit_of_measurement=meta["unit_of_measurement"],
        )
        async_import_statistics(hass, metadata, job.rows)
        if job.adjust_from is not None and job.adjustment:
            instance.async_adjust_statistics(
                job.target,
                job.adjust_from,
                job.adjustment,
                meta["unit_of_measurement"] or "",
            )
        hours += len(job.rows)
        _LOGGER.info(
            "Took over %d hours of statistics for %s from %s",
            len(job.rows),
            job.target,
            ", ".join(step.source for step in job.steps),
        )
    await instance.async_block_till_done()
    return hours


def list_orphans(hass: HomeAssistant, entity_ids: set[str]) -> dict[str, str | None]:
    """Return recorder statistics without entity -> their unit (executor)."""
    return {
        statistic_id: meta["unit_of_measurement"]
        for statistic_id, (_, meta) in get_metadata(
            hass, statistic_source="recorder"
        ).items()
        if statistic_id not in entity_ids
    }


async def async_list_orphans(
    hass: HomeAssistant, entity_ids: set[str]
) -> dict[str, str | None]:
    """Return recorder statistics without entity -> their unit."""
    return await get_instance(hass).async_add_executor_job(
        list_orphans, hass, entity_ids
    )


async def async_existing(hass: HomeAssistant, statistic_ids: set[str]) -> set[str]:
    """Return those of the statistic ids that have statistics."""
    found = await get_instance(hass).async_add_executor_job(
        lambda: get_metadata(hass, statistic_ids=statistic_ids)
    )
    return set(found)
