"""Buttons of the Daikin Heat Pump Control integration."""

from typing import override

from homeassistant.components.button import (
    ButtonDeviceClass,
    ButtonEntity,
    ButtonEntityDescription,
)
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .bridge.client import BridgeActionError
from .bridge.protocol import BridgeClientError
from .const import DOMAIN
from .coordinator import DHW_RUN
from .entity import BridgeEntity, CanEntity
from .runtime import DaikinConfigEntry

PARALLEL_UPDATES = 1

DHW_RUN_BUTTON = ButtonEntityDescription(key=DHW_RUN, translation_key=DHW_RUN)
RESTART_BUTTON = ButtonEntityDescription(
    key="restart",
    device_class=ButtonDeviceClass.RESTART,
    entity_category=EntityCategory.CONFIG,
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: DaikinConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the buttons."""
    entities: list[ButtonEntity] = [
        BridgeRestartButton(node, RESTART_BUTTON)
        for node in entry.runtime_data.nodes.values()
    ]
    if (coordinator := entry.runtime_data.can) is not None:
        entities.append(HotWaterRunButton(coordinator, DHW_RUN_BUTTON))
    async_add_entities(entities)


class HotWaterRunButton(CanEntity, ButtonEntity):
    """Start a hot water load."""

    @override
    async def async_press(self) -> None:
        """Raise hot water setpoint 1 to 70 °C and set it back once confirmed."""
        await self.coordinator.async_run_hot_water()


class BridgeRestartButton(BridgeEntity, ButtonEntity):
    """Restart the ESP of a bridge; only the master instance may."""

    @property
    @override
    def available(self) -> bool:
        """Return True while the bridge offers a restart."""
        return self.node.can_restart

    @override
    async def async_press(self) -> None:
        """Restart the ESP."""
        try:
            await self.node.async_restart()
        except BridgeClientError as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN, translation_key="not_master"
            ) from err
        except BridgeActionError as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="restart_failed",
                translation_placeholders={"name": self.node.title, "error": str(err)},
            ) from err
