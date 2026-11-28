"""Repair flows of the integration: taking over the previous statistics."""

import asyncio
from datetime import UTC, datetime
from typing import Any

from homeassistant.components.repairs import RepairsFlow, RepairsFlowResult
from homeassistant.core import HomeAssistant

from .migration import ISSUE_LEGACY_STATISTICS, LegacyMigration
from .migration.statistics import Job, async_import, async_plan
from .runtime import DaikinConfigEntry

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
    """Show the preview and take the statistics over."""

    def __init__(self, migration: LegacyMigration) -> None:
        """Initialize the flow."""
        self.migration = migration
        self.jobs: list[Job] = []
        self._task: asyncio.Task[int] | None = None

    async def async_step_init(
        self, user_input: dict[str, str] | None = None
    ) -> RepairsFlowResult:
        """Show what will be taken over."""
        return await self.async_step_confirm()

    async def async_step_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> RepairsFlowResult:
        """Show what will be taken over."""
        if user_input is not None:
            return await self.async_step_import()
        self.jobs = await async_plan(self.hass, self.migration.pairs())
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
