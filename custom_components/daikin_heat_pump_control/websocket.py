"""WebSocket API for the panel and the card."""

from typing import Any, Final

import probatio

from homeassistant.components import websocket_api
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.loader import async_get_integration

from .bridge.client import BridgeError
from .const import DOMAIN, Bus
from .dashboard import dashboard_entities, info_rows
from .debug import Line, bus_log
from .device import device_info, master_status
from .panel import APPEARANCE_SCHEMA
from .recording import MINUTES, RecordingError, Recordings
from .runtime import DaikinConfigEntry

ERR_NOT_LOADED: Final = "not_loaded"
# The duration of a recording, or "complete": until hot water, heating and defrost.
UNTIL_COMPLETE: Final = "complete"


@callback
def async_setup_websocket(hass: HomeAssistant) -> None:
    """Register the WebSocket commands."""
    websocket_api.async_register_command(hass, ws_entities)
    websocket_api.async_register_command(hass, ws_panel_config)
    websocket_api.async_register_command(hass, ws_set_panel_config)
    websocket_api.async_register_command(hass, ws_subscribe_master)
    websocket_api.async_register_command(hass, ws_claim_master)
    websocket_api.async_register_command(hass, ws_debug_info)
    websocket_api.async_register_command(hass, ws_debug_subscribe)
    websocket_api.async_register_command(hass, ws_recordings_subscribe)
    websocket_api.async_register_command(hass, ws_recording_start)
    websocket_api.async_register_command(hass, ws_recording_stop)
    websocket_api.async_register_command(hass, ws_recording_delete)


def _loaded_entry(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg_id: int
) -> DaikinConfigEntry | None:
    """Return the loaded config entry, or send an error."""
    entries: list[DaikinConfigEntry] = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        connection.send_error(
            msg_id, ERR_NOT_LOADED, "Daikin Heat Pump Control is not loaded"
        )
        return None
    return entries[0]


@websocket_api.websocket_command({probatio.Required("type"): f"{DOMAIN}/entities"})
@callback
def ws_entities(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the entity of every dashboard value and the info box rows."""
    if (entry := _loaded_entry(hass, connection, msg["id"])) is None:
        return
    connection.send_result(
        msg["id"],
        {
            "entities": dashboard_entities(hass, entry),
            "info": info_rows(entry.options),
        },
    )


@websocket_api.websocket_command({probatio.Required("type"): f"{DOMAIN}/panel_config"})
@callback
def ws_panel_config(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the appearance of the panel."""
    if (entry := _loaded_entry(hass, connection, msg["id"])) is None:
        return
    connection.send_result(msg["id"], {"config": entry.runtime_data.panel.config})


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/panel_config/set",
        probatio.Required("config"): APPEARANCE_SCHEMA,
    }
)
@websocket_api.async_response
async def ws_set_panel_config(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Store the appearance of the panel."""
    if (entry := _loaded_entry(hass, connection, msg["id"])) is None:
        return
    await entry.runtime_data.panel.async_save(msg["config"])
    connection.send_result(msg["id"], {"config": entry.runtime_data.panel.config})


@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/master/subscribe"}
)
@callback
def ws_subscribe_master(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Send the master status now and whenever it changes."""
    if (entry := _loaded_entry(hass, connection, msg["id"])) is None:
        return
    last: dict[str, Any] = master_status(entry)

    @callback
    def _changed() -> None:
        nonlocal last
        status = master_status(entry)
        if status != last:
            last = status
            connection.send_event(msg["id"], status)

    unsubs: list[CALLBACK_TYPE] = [
        node.async_add_listener(_changed) for node in entry.runtime_data.nodes.values()
    ]

    @callback
    def _unsubscribe() -> None:
        for unsub in unsubs:
            unsub()

    connection.subscriptions[msg["id"]] = _unsubscribe
    connection.send_result(msg["id"])
    connection.send_event(msg["id"], last)


@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): f"{DOMAIN}/master/claim"})
@websocket_api.async_response
async def ws_claim_master(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Make this instance the master of all connected bridges."""
    if (entry := _loaded_entry(hass, connection, msg["id"])) is None:
        return
    try:
        for node in entry.runtime_data.nodes.values():
            if node.bridge_ready:
                await node.async_claim()
    except (BridgeError, HomeAssistantError) as err:
        connection.send_error(msg["id"], "claim_failed", str(err))
        return
    connection.send_result(msg["id"], master_status(entry))


@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): f"{DOMAIN}/debug/info"})
@websocket_api.async_response
async def ws_debug_info(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the buses the debug panel can show and the data of the devices."""
    if (entry := _loaded_entry(hass, connection, msg["id"])) is None:
        return
    integration = await async_get_integration(hass, DOMAIN)
    connection.send_result(
        msg["id"],
        {
            "buses": [bus.value for bus in Bus if bus in entry.runtime_data.channels],
            "device": device_info(entry, str(integration.version)),
        },
    )


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/debug/subscribe",
        probatio.Required("buses"): [probatio.In([bus.value for bus in Bus])],
    }
)
@callback
def ws_debug_subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Send the log lines of the buses while the subscription lasts."""

    @callback
    def _lines(lines: list[Line]) -> None:
        connection.send_event(msg["id"], {"lines": lines})

    connection.subscriptions[msg["id"]] = bus_log(hass).async_subscribe(
        {Bus(bus) for bus in msg["buses"]}, _lines
    )
    connection.send_result(msg["id"])


def _recordings(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg_id: int
) -> Recordings | None:
    """Return the recordings of the loaded entry, or send an error."""
    if (entry := _loaded_entry(hass, connection, msg_id)) is None:
        return None
    recordings = entry.runtime_data.recordings
    assert recordings is not None
    return recordings


@websocket_api.require_admin
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/debug/recordings/subscribe"}
)
@callback
def ws_recordings_subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Send the running recording and the list now and whenever they change."""
    if (recordings := _recordings(hass, connection, msg["id"])) is None:
        return

    @callback
    def _state(state: dict[str, Any]) -> None:
        connection.send_event(msg["id"], state)

    connection.subscriptions[msg["id"]] = recordings.async_subscribe(_state)
    connection.send_result(msg["id"])
    _state(recordings.state())


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/debug/recording/start",
        probatio.Required("minutes"): probatio.In([*MINUTES, UNTIL_COMPLETE]),
    }
)
@websocket_api.async_response
async def ws_recording_start(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Start a long recording of the buses."""
    if (recordings := _recordings(hass, connection, msg["id"])) is None:
        return
    try:
        minutes = msg["minutes"]
        if minutes == UNTIL_COMPLETE:
            await recordings.async_start(0, until_complete=True)
        else:
            await recordings.async_start(minutes)
    except RecordingError as err:
        connection.send_error(msg["id"], err.code, f"Recording not started: {err.code}")
        return
    connection.send_result(msg["id"])


@websocket_api.require_admin
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/debug/recording/stop"}
)
@websocket_api.async_response
async def ws_recording_stop(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Stop the running recording; its file is kept."""
    if (recordings := _recordings(hass, connection, msg["id"])) is None:
        return
    await recordings.async_stop()
    connection.send_result(msg["id"])


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/debug/recording/delete",
        probatio.Required("recording_id"): str,
    }
)
@websocket_api.async_response
async def ws_recording_delete(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Delete a finished recording."""
    if (recordings := _recordings(hass, connection, msg["id"])) is None:
        return
    try:
        await recordings.async_delete(msg["recording_id"])
    except RecordingError as err:
        connection.send_error(msg["id"], err.code, f"Recording not deleted: {err.code}")
        return
    connection.send_result(msg["id"])
