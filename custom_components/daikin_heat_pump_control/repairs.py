"""Repair flows of the integration: taking over the previous statistics."""

import asyncio
from datetime import UTC, datetime
from typing import Any

import probatio

from homeassistant.components.repairs import RepairsFlow, RepairsFlowResult
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.selector import (
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
)

from .migration import ISSUE_LEGACY_STATISTICS, LegacyMigration
from .migration.statistics import (
    Job,
    async_import,
    async_list_orphans,
    async_plan,
    units_fit,
)
from .runtime import DaikinConfigEntry

NO_SOURCE = "-"
# Preview lines shown at most; the rest is summed up.
PREVIEW_LINES = 60


def _day(timestamp: float) -> str:
    return datetime.fromtimestamp(timestamp, UTC).date().isoformat()


def preview(jobs: list[Job]) -> str:
    """Return the jobs as Markdown list."""
    lines = [
        f"- `{job.target}` ← `{step.source}`: {step.hours} h, "
        f"{_day(step.first)} – {_day(step.last)}"
        for job in jobs
        for step in job.steps
    ]
    if len(lines) > PREVIEW_LINES:
        lines = [*lines[:PREVIEW_LINES], f"- … (+{len(lines) - PREVIEW_LINES})"]
    return "\n".join(lines)


class LegacyStatisticsFlow(RepairsFlow):
    """Assign the remaining statistics, show the preview and take them over."""

    def __init__(self, migration: LegacyMigration) -> None:
        """Initialize the flow."""
        self.migration = migration
        self.pairs: dict[str, list[str]] = {}
        self.jobs: list[Job] = []
        self._task: asyncio.Task[int] | None = None

    async def async_step_init(
        self, user_input: dict[str, str] | None = None
    ) -> RepairsFlowResult:
        """Find the sources; offer the remaining ones for manual assignment."""
        self.pairs = await self.migration.async_pairs()
        return await self.async_step_assign()

    async def _choices(self) -> dict[str, list[SelectOptionDict]]:
        """Return new entity id -> statistics without entity it could take."""
        hass = self.hass
        used = {source for sources in self.pairs.values() for source in sources}
        targets = {
            entity_id
            for bus in self.migration.nodes_buses()
            for entity_id in self.migration.targets(bus).values()
            if entity_id not in self.pairs
        }
        if not targets:
            return {}
        registry_ids = (
            set(er.async_get(hass).entities)
            | set(hass.states.async_entity_ids())
            | used
        )
        orphans = await async_list_orphans(hass, registry_ids)
        if not orphans:
            return {}
        choices: dict[str, list[SelectOptionDict]] = {}
        for target in sorted(targets):
            state = hass.states.get(target)
            unit = state.attributes.get("unit_of_measurement") if state else None
            options = [
                SelectOptionDict(value=statistic_id, label=statistic_id)
                for statistic_id, orphan_unit in sorted(orphans.items())
                if units_fit(orphan_unit, unit)
            ]
            if options:
                choices[target] = [
                    SelectOptionDict(value=NO_SOURCE, label=NO_SOURCE),
                    *options,
                ]
        return choices

    async def async_step_assign(
        self, user_input: dict[str, str] | None = None
    ) -> RepairsFlowResult:
        """Let the user pick previous statistics for the values found nowhere."""
        if user_input is not None:
            for target, source in user_input.items():
                if source and source != NO_SOURCE:
                    self.pairs.setdefault(target, []).append(source)
            return await self.async_step_confirm()
        choices = await self._choices()
        if not choices:
            return await self.async_step_confirm()
        schema = {
            probatio.Optional(target, default=NO_SOURCE): SelectSelector(
                SelectSelectorConfig(options=options, mode=SelectSelectorMode.DROPDOWN)
            )
            for target, options in choices.items()
        }
        return self.async_show_form(
            step_id="assign", data_schema=probatio.Schema(schema)
        )

    async def async_step_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> RepairsFlowResult:
        """Show what will be taken over."""
        if user_input is not None:
            return await self.async_step_import()
        self.jobs = await async_plan(self.hass, self.pairs)
        if not self.jobs:
            return self.async_abort(reason="nothing_to_import")
        return self.async_show_form(
            step_id="confirm",
            description_placeholders={
                "count": str(len(self.jobs)),
                "hours": str(sum(len(job.rows) for job in self.jobs)),
                "preview": preview(self.jobs),
            },
        )

    async def async_step_import(
        self, user_input: dict[str, Any] | None = None
    ) -> RepairsFlowResult:
        """Write the statistics."""
        if self._task is None:
            self._task = self.hass.async_create_task(
                async_import(self.hass, self.jobs), "daikin legacy statistics"
            )
        if not self._task.done():
            return self.async_show_progress(
                step_id="import",
                progress_action="import",
                progress_task=self._task,
            )
        await self._task
        await self.migration.async_finish()
        return self.async_show_progress_done(next_step_id="done")

    async def async_step_done(
        self, user_input: dict[str, Any] | None = None
    ) -> RepairsFlowResult:
        """Finish."""
        return self.async_create_entry(data={})


async def async_create_fix_flow(
    hass: HomeAssistant, issue_id: str, data: dict[str, Any] | None
) -> RepairsFlow:
    """Create the flow of a fixable issue."""
    assert issue_id == ISSUE_LEGACY_STATISTICS and data is not None
    entry: DaikinConfigEntry | None = hass.config_entries.async_get_entry(
        str(data["entry_id"])
    )
    assert entry is not None and entry.runtime_data.migration is not None
    return LegacyStatisticsFlow(entry.runtime_data.migration)
