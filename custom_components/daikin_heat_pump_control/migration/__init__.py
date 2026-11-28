"""Take over the statistics of the entities of the previous ESPHome components.

Only entities named in the manifest of the previous firmware are taken over.
The manifest is read while the previous firmware runs; the assignment is
stored, so it is still known after the bridge firmware is flashed.
"""

from collections.abc import Mapping
import logging
from typing import Final

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er, issue_registry as ir

from ..bridge.node import BridgeNode
from ..const import DOMAIN, Bus
from ..entity import bus_unique_id
from ..storage import MigrationStorage
from .mapping import STATISTICS_DOMAIN, capture
from .statistics import async_plan

_LOGGER = logging.getLogger(__name__)

ISSUE_LEGACY_STATISTICS: Final = "legacy_statistics"


class LegacyMigration:
    """Offer to take over the statistics of the entities named in the manifests."""

    def __init__(
        self,
        hass: HomeAssistant,
        entry: ConfigEntry,
        nodes: Mapping[str, BridgeNode],
        storage: MigrationStorage,
    ) -> None:
        """Initialize for the nodes of a config entry."""
        self.hass = hass
        self.entry = entry
        self.nodes = nodes
        self.storage = storage

    @property
    def available(self) -> bool:
        """Return True if the recorder keeps statistics."""
        return "recorder" in self.hass.config.components

    def targets(self, bus: Bus) -> dict[str, str]:
        """Return key -> entity id of the new sensors of a bus."""
        prefix = bus_unique_id(self.entry, bus, "")
        return {
            entity.unique_id.removeprefix(prefix): entity.entity_id
            for entity in er.async_entries_for_config_entry(
                er.async_get(self.hass), self.entry.entry_id
            )
            if entity.domain == STATISTICS_DOMAIN
            and entity.unique_id.startswith(prefix)
        }

    async def async_capture(
        self, node: BridgeNode, manifest: Mapping[Bus, Mapping[str, str]]
    ) -> None:
        """Remember the previous entities named in the manifests of a node."""
        new = False
        for bus, names in manifest.items():
            if bus not in node.assigned_buses or not names:
                continue
            found = capture(self.hass, node.mac, names)
            _LOGGER.debug(
                "%s: %d previous %s entities found", node.title, len(found), bus
            )
            new = await self.storage.async_capture(bus, found) or new
        if new:
            await self.async_check()

    def pairs(self) -> dict[str, list[str]]:
        """Return new entity id -> previous statistic ids."""
        pairs: dict[str, list[str]] = {}
        for bus in Bus:
            targets = self.targets(bus)
            for entity_id, key in self.storage.captured.get(bus, {}).items():
                if (target := targets.get(key)) is not None:
                    pairs.setdefault(target, []).append(entity_id)
        return pairs

    async def async_check(self) -> None:
        """Offer the take-over as repair issue while there are hours to write."""
        if (
            self.storage.done
            or not self.available
            or not (pairs := self.pairs())
            or not await async_plan(self.hass, pairs)
        ):
            ir.async_delete_issue(self.hass, DOMAIN, ISSUE_LEGACY_STATISTICS)
            return
        ir.async_create_issue(
            self.hass,
            DOMAIN,
            ISSUE_LEGACY_STATISTICS,
            is_fixable=True,
            is_persistent=False,
            severity=ir.IssueSeverity.WARNING,
            translation_key=ISSUE_LEGACY_STATISTICS,
            data={"entry_id": self.entry.entry_id},
        )

    async def async_finish(self) -> None:
        """Note that the statistics were taken over."""
        await self.storage.async_set_done()
        ir.async_delete_issue(self.hass, DOMAIN, ISSUE_LEGACY_STATISTICS)
