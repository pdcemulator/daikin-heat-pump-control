"""Tests for sending CAN read requests from the debug panel."""

from typing import Any
from unittest.mock import patch

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.daikin_heat_pump_control.can.protocol import (
    ReadRequestError,
    parse_read_request,
)
from custom_components.daikin_heat_pump_control.debug import dev_instance
from homeassistant.core import HomeAssistant

from helpers import daikin_entry, run_bus, setup_can
from sim.esp import SimulatedEsp

SEND = "daikin_heat_pump_control/debug/can/send"
INFO = "daikin_heat_pump_control/debug/info"
DEV = "custom_components.daikin_heat_pump_control.websocket.dev_instance"


@pytest.mark.parametrize(
    ("text", "data"),
    [
        ("31 00 FA 01 99", "3100FA01990000"),
        ("3100fa0199", "3100FA01990000"),
        ("0x31, 0x00, 0x05", "31000500000000"),
        ("31 00 FA C0 FC 00 00", "3100FAC0FC0000"),
    ],
)
def test_parse_read_request(text: str, data: str) -> None:
    """Read requests are filled with zeros to seven bytes."""
    assert parse_read_request(text).hex().upper() == data


@pytest.mark.parametrize(
    ("text", "code"),
    [
        ("", "empty"),
        ("   ", "empty"),
        ("31 00 FG", "character"),
        ("31 0", "incomplete_byte"),
        ("31 0x", "incomplete_byte"),
        ("30 00 FA 01 44 00 01", "not_read"),
        ("32", "not_read"),
        ("31 00 FA 01 99 00 00 00", "too_long"),
        ("31 00", "too_short"),
        ("31 00 FA 01", "long_register_short"),
    ],
)
def test_parse_read_request_faults(text: str, code: str) -> None:
    """The first fault of a text is reported by its code."""
    with pytest.raises(ReadRequestError) as err:
        parse_read_request(text)
    assert err.value.code == code


def test_dev_instance() -> None:
    """A version with `dev` is a development build."""
    module = "custom_components.daikin_heat_pump_control.debug.HA_VERSION"
    with patch(module, "2027.1.0.dev0"):
        assert dev_instance()
    with patch(module, "2026.11.3"):
        assert not dev_instance()
    with patch(module, "2026.12.0b1"):
        assert not dev_instance()


async def _send(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, client: Any, data: str
) -> dict[str, Any]:
    await client.send_json_auto_id({"type": SEND, "data": data})
    await run_bus(hass, freezer, 4, step=0.1)
    return await client.receive_json()


async def test_send_read_request(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    can_esp: SimulatedEsp,
    freezer: FrozenDateTimeFactory,
) -> None:
    """In a development build a read request goes out and its answer comes back."""
    await setup_can(hass, can_esp)
    await run_bus(hass, freezer, 30)
    client = await hass_ws_client(hass)
    with patch(DEV, return_value=True):
        await client.send_json_auto_id({"type": INFO})
        assert (await client.receive_json())["result"]["dev"] is True
        response = await _send(hass, freezer, client, "31 00 FA C0 FC")
        assert response["result"]["sent"] == "680#31 00 FA C0 FC 00 00"
        answer = response["result"]["answer"]
        assert answer["can_id"] == "180"
        assert answer["data"].startswith("D2 00 FA C0 FC")
        assert [value["key"] for value in answer["values"]] == ["tv"]
        assert answer["values"][0]["value"].endswith("°C")

        response = await _send(hass, freezer, client, "31 00 FA 00 00")
        assert response["result"] == {
            "sent": "680#31 00 FA 00 00 00 00",
            "answer": None,
        }

        response = await _send(hass, freezer, client, "30 00 FA 01 44 00 01")
        assert response["error"] == {
            "code": "invalid",
            "message": "not_read",
        }


async def test_send_refused(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    can_esp: SimulatedEsp,
    uart_esp: SimulatedEsp,
    freezer: FrozenDateTimeFactory,
) -> None:
    """Outside a development build, without CAN or as non-master nothing is sent."""
    entry = await setup_can(hass, can_esp)
    await run_bus(hass, freezer, 1)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": INFO})
    assert (await client.receive_json())["result"]["dev"] is False
    response = await _send(hass, freezer, client, "31 00 FA C0 FC")
    assert response["error"]["code"] == "not_dev"

    with patch(DEV, return_value=True):
        with patch.object(
            type(entry.runtime_data.can), "master", new=property(lambda _self: False)
        ):
            response = await _send(hass, freezer, client, "31 00 FA C0 FC")
            assert response["error"]["code"] == "not_master"
        assert await hass.config_entries.async_unload(entry.entry_id)
        response = await _send(hass, freezer, client, "31 00 FA C0 FC")
        assert response["error"]["code"] == "not_loaded"

        uart_entry = daikin_entry(
            hass, uart=uart_esp, options={"outdoor_unit": "RRLQ006CAV3"}
        )
        assert await hass.config_entries.async_setup(uart_entry.entry_id)
        await hass.async_block_till_done()
        response = await _send(hass, freezer, client, "31 00 FA C0 FC")
        assert response["error"]["code"] == "no_can"


async def test_send_admin_only(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    can_esp: SimulatedEsp,
) -> None:
    """Only admins send frames."""
    await setup_can(hass, can_esp)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    with patch(DEV, return_value=True):
        await client.send_json_auto_id({"type": SEND, "data": "31 00 FA C0 FC"})
        response = await client.receive_json()
    assert response["error"]["code"] == "unauthorized"
