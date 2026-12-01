"""Tests for the survey of the UART registers."""

from functools import partial
from typing import Any
from unittest.mock import PropertyMock, patch

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.daikin_heat_pump_control.const import Bus
from custom_components.daikin_heat_pump_control.debug import bus_log
from custom_components.daikin_heat_pump_control.uart.protocol import NAK, Protocol
from custom_components.daikin_heat_pump_control.uart.survey import (
    QUIET_MS,
    TIMEOUT_MS,
    RegisterSurvey,
    SurveyEntry,
    evaluate,
)
from custom_components.daikin_heat_pump_control.uart_coordinator import (
    SurveyError,
    UartCoordinator,
    extra_registers,
)
from homeassistant.core import HomeAssistant

from helpers import daikin_entry, run_bus, state_of
from sim.esp import SimulatedEsp
from sim.heat_pump import HeatPump
from sim.indoor import hpsu_0x61, i_frame

SURVEYED = (0x00, 0x21, 0x61, 0x63, 0xA0)
TV = "sensor.daikin_uart_tv"


# ------------------------------------------------------------------ unit


def test_evaluate() -> None:
    """Answers, NAKs and silence are told apart; I frames get their length."""
    frame = i_frame(0x61, bytes(16))
    entry = evaluate(Protocol.I, 0x61, frame)
    assert entry.result == "answer"
    assert entry.length == 16
    assert entry.checksum_ok is True
    assert entry.as_dict() == {
        "result": "answer",
        "data": frame.hex(" ").upper(),
        "length": 16,
        "checksum_ok": True,
    }
    bad = frame[:-1] + bytes((frame[-1] ^ 0xFF,))
    assert evaluate(Protocol.I, 0x61, bad).checksum_ok is False
    assert evaluate(Protocol.I, 0x61, NAK).as_dict() == {"result": "nak"}
    assert evaluate(Protocol.I, 0x61, b"").as_dict() == {"result": "none"}
    # Not an I frame of the register: kept raw.
    assert evaluate(Protocol.I, 0x62, frame).length is None
    assert evaluate(Protocol.I, 0x61, b"\x40\x61\x01\x00").length is None
    # S: an answer of the register, taken as it came; the checksum is noted.
    s_frame = bytes((0x56, 1, 2, 3, 4))
    s_frame += bytes(((~sum(s_frame)) & 0xFF,))
    assert evaluate(Protocol.S, 0x56, s_frame).as_dict() == {
        "result": "answer",
        "data": "56 01 02 03 04 9F",
        "length": 4,
        "checksum_ok": True,
    }
    assert evaluate(Protocol.S, 0x56, s_frame[:-1] + b"\x00").checksum_ok is False
    s_answer = evaluate(Protocol.S, 0x53, bytes(18))
    assert s_answer == SurveyEntry(register=0x53, result="answer", data=bytes(18))


def test_extra_registers() -> None:
    """Valid answers not polled; in protocol S a wrong checksum is accepted."""
    survey = {
        "registers": {
            "00": {"result": "answer", "length": 13, "checksum_ok": True},
            "10": {"result": "answer", "length": 17, "checksum_ok": False},
            "20": {"result": "answer", "data": "40"},
            "30": {"result": "nak"},
            "60": {"result": "answer", "length": 16, "checksum_ok": True},
        }
    }
    assert extra_registers(survey, Protocol.I, {0x60}) == {0x00: 13}
    assert extra_registers(survey, Protocol.S, {0x60}) == {0x00: 13, 0x10: 17}


def test_survey_order_and_timing() -> None:
    """One register at a time; complete answers close it at once."""
    survey = RegisterSurvey(Protocol.I, [0x61, 0x70, 0x71, 0x72])
    assert survey.total == 4
    assert survey.check(0) is None
    assert survey.next_request(0) == bytes.fromhex("0340615B")
    assert survey.next_request(0) is None
    assert survey.waiting
    survey.sent(50)
    frame = i_frame(0x61, bytes(16))
    survey.feed(60, frame[:5])
    assert survey.check(100) is None
    survey.feed(120, frame[5:])
    assert survey.check(130) == evaluate(Protocol.I, 0x61, frame)

    survey.next_request(200)
    survey.feed(260, NAK)
    assert survey.check(260) == SurveyEntry(register=0x70, result="nak")

    survey.next_request(300)
    survey.sent(400)
    assert survey.check(400 + TIMEOUT_MS - 1) is None
    assert survey.check(400 + TIMEOUT_MS) == SurveyEntry(register=0x71, result="none")

    survey.next_request(2000)
    survey.feed(2010, b"\x01\x02")
    survey.feed(2020, b"")
    assert survey.check(2010 + QUIET_MS - 1) is None
    assert survey.check(2010 + QUIET_MS).data == b"\x01\x02"
    assert survey.done
    assert list(survey.result()) == ["61", "70", "71", "72"]
    survey.feed(3000, b"\x01")
    survey.sent(3000)
    assert survey.next_request(3000) is None


# ----------------------------------------------------------- integration


async def _setup(hass: HomeAssistant, esp: SimulatedEsp, **options: Any) -> Any:
    entry = daikin_entry(
        hass,
        uart=esp,
        options={"outdoor_unit": "RRLQ008CAV3", "uart_protocol": "i", **options},
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def _uart(entry: Any) -> UartCoordinator:
    uart = entry.runtime_data.uart
    assert uart is not None
    return uart


@pytest.fixture(autouse=True)
def few_registers() -> Any:
    """Survey a few registers instead of all 256."""
    with patch(
        "custom_components.daikin_heat_pump_control.uart_coordinator.RegisterSurvey",
        partial(RegisterSurvey, registers=SURVEYED),
    ):
        yield


async def test_survey(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    uart_esp: SimulatedEsp,
    heat_pump: HeatPump,
    freezer: FrozenDateTimeFactory,
) -> None:
    """The survey asks every register, stores the result and polling goes on."""
    heat_pump.uart_silent.add(0xA0)
    entry = await _setup(hass, uart_esp)
    await run_bus(hass, freezer, 3, step=0.1)
    lines: list[dict[str, Any]] = []
    bus_log(hass).async_subscribe({Bus.UART}, lines.extend)
    messages: list[dict[str, Any]] = []
    _uart(entry).async_start_survey(messages.append)
    requests = len(heat_pump.uart_requests)

    heat_pump.set_uart_frame(hpsu_0x61(tv=33.0))
    await run_bus(hass, freezer, 5, step=0.1)
    assert [m["progress"] for m in messages[:-1]] == [1, 2, 3, 4, 5]
    assert messages[-1]["done"] is True
    survey = messages[-1]["survey"]
    assert survey["protocol"] == "i"
    registers = survey["registers"]
    assert list(registers) == ["00", "21", "61", "63", "A0"]
    assert registers["61"]["result"] == "answer"
    assert registers["61"]["checksum_ok"] is True
    assert registers["63"] == {"result": "nak"}
    assert registers["A0"] == {"result": "none"}
    assert heat_pump.uart_requests[requests : requests + 5] == list(SURVEYED)

    kinds = [line["event"]["kind"] for line in lines if "event" in line]
    assert "survey_answer" in kinds
    assert "survey_nak" in kinds
    assert "survey_none" in kinds

    await hass.async_block_till_done()
    stored = hass_storage[f"daikin_heat_pump_control.{entry.entry_id}.survey"]
    assert stored["data"]["registers"] == registers
    assert _uart(entry).diagnostics()["survey"] == survey
    assert _uart(entry).survey is None

    # The normal polling goes on.
    await run_bus(hass, freezer, 6, step=0.1)
    assert state_of(hass, TV) == "33.0"

    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "daikin_heat_pump_control/debug/info"})
    device = (await client.receive_json())["result"]["device"]
    assert device["survey"]["registers"] == registers

    # The stored survey is loaded again.
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert _uart(entry).diagnostics()["survey"]["registers"] == registers


async def test_survey_cancelled(
    hass: HomeAssistant, uart_esp: SimulatedEsp, freezer: FrozenDateTimeFactory
) -> None:
    """A running survey can be stopped; a second one cannot start."""
    entry = await _setup(hass, uart_esp)
    await run_bus(hass, freezer, 3, step=0.1)
    uart = _uart(entry)
    messages: list[dict[str, Any]] = []
    uart.async_start_survey(messages.append)
    with pytest.raises(SurveyError, match="busy"):
        uart.async_start_survey(messages.append)
    uart.async_cancel_survey()
    assert messages == [{"aborted": "cancelled"}]
    assert uart.survey is None


async def test_survey_ends_without_master(
    hass: HomeAssistant, uart_esp: SimulatedEsp, freezer: FrozenDateTimeFactory
) -> None:
    """Losing the master status or the bus stops a survey."""
    entry = await _setup(hass, uart_esp)
    await run_bus(hass, freezer, 3, step=0.1)
    uart = _uart(entry)
    messages: list[dict[str, Any]] = []
    uart.async_start_survey(messages.append)
    node = uart.channel.node
    with pytest.raises(SurveyError, match="busy"):
        uart.async_start_survey(messages.append)
    node.master = False
    uart._handle_node()
    assert messages == [{"aborted": "not_master"}]
    with pytest.raises(SurveyError, match="not_master"):
        uart.async_start_survey(messages.append)
    node.master = True
    uart._handle_node()
    uart.async_start_survey(messages.append)
    with patch.object(
        type(uart.channel), "available", new_callable=PropertyMock
    ) as available:
        available.return_value = False
        uart._handle_node()
        assert messages[-1] == {"aborted": "unavailable"}
        with pytest.raises(SurveyError, match="unavailable"):
            uart.async_start_survey(messages.append)
    uart._handle_node()
    uart.async_cancel_survey()
    assert len(messages) == 2
    # Let the open exchange finish so the bridge disconnects at once.
    await run_bus(hass, freezer, 0.3, step=0.1)


async def test_survey_needs_protocol(
    hass: HomeAssistant,
    uart_esp: SimulatedEsp,
    heat_pump: HeatPump,
    freezer: FrozenDateTimeFactory,
) -> None:
    """Without a known protocol there is no survey."""
    # No answer: the detection keeps running.
    heat_pump.uart_silent.update({0x60, 0x53})
    entry = await _setup(hass, uart_esp, uart_protocol="auto")
    await run_bus(hass, freezer, 0.3, step=0.1)
    with pytest.raises(SurveyError, match="no_protocol"):
        _uart(entry).async_start_survey(lambda _message: None)
