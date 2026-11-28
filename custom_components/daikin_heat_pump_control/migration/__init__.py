"""Take over the statistics of the entities of the previous ESPHome components."""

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
from .mapping import STATISTICS_DOMAIN, capture, device_names, expected_entity_ids
from .statistics import async_existing, async_plan

_LOGGER = logging.getLogger(__name__)

ISSUE_LEGACY_STATISTICS: Final = "legacy_statistics"


class LegacyMigration:
    """Find the previous statistics of the new entities and offer to take them over."""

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

    def nodes_buses(self) -> set[Bus]:
        """Return the buses of the nodes."""
        return {bus for node in self.nodes.values() for bus in node.assigned_buses}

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
        """Remember the previous entities of a node running the previous firmware."""
        new = False
        for bus in node.assigned_buses:
            found = capture(self.hass, node.mac, bus, manifest.get(bus))
            if found:
                _LOGGER.debug(
                    "%s: %d previous %s entities found", node.title, len(found), bus
                )
            new = await self.storage.async_capture(bus, found) or new
        if new:
            await self.async_check()

    async def async_pairs(self) -> dict[str, list[str]]:
        """Return new entity id -> previous statistic ids, captured ones first."""
        pairs: dict[str, list[str]] = {}
        for node in self.nodes.values():
            names = device_names(self.hass, node.mac, node.name)
            for bus in sorted(node.assigned_buses):
                targets = self.targets(bus)
                sources: dict[str, list[str]] = {}
                for entity_id, key in self.storage.captured.get(bus, {}).items():
                    sources.setdefault(key, []).append(entity_id)
                expected = expected_entity_ids(names, bus)
                for entity_id in sorted(await async_existing(self.hass, set(expected))):
                    key = expected[entity_id]
                    if entity_id not in sources.get(key, []):
                        sources.setdefault(key, []).append(entity_id)
                for key, ids in sources.items():
                    if (target := targets.get(key)) is not None:
                        pairs.setdefault(target, [])
                        pairs[target] += [i for i in ids if i not in pairs[target]]
        return pairs

    async def async_check(self) -> None:
        """Offer the take-over as repair issue while there is something to take."""
        if self.storage.done or not self.available:
            ir.async_delete_issue(self.hass, DOMAIN, ISSUE_LEGACY_STATISTICS)
            return
        # Only while there are hours to write: statistics taken over before
        # (or by other means) leave nothing to do.
        if not await async_plan(self.hass, await self.async_pairs()):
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
