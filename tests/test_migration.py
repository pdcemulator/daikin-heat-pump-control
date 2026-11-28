"""Tests for taking over the statistics of the previous ESPHome entities."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.components.recorder.common import async_wait_recording_done
from pytest_homeassistant.components.repairs import (
    process_repair_fix_flow,
    start_repair_fix_flow,
)
from pytest_homeassistant.typing import ClientSessionGenerator

from custom_components.daikin_heat_pump_control.migration import ISSUE_LEGACY_STATISTICS
from custom_components.daikin_heat_pump_control.migration.mapping import parse_unique_id
from custom_components.daikin_heat_pump_control.migration.statistics import (
    _counter_rows,
    units_fit,
)
from custom_components.daikin_heat_pump_control.repairs import PREVIEW_LINES, preview
from homeassistant.components.recorder.models import (
    StatisticData,
    StatisticMeanType,
    StatisticMetaData,
)
from homeassistant.components.recorder.statistics import (
    async_import_statistics,
    statistics_during_period,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er, issue_registry as ir
from homeassistant.setup import async_setup_component

from helpers import DOMAIN, ENTRY_ID, MAC_CAN, daikin_entry
from sim.esp import FIRMWARE_LEGACY_CAN, SimulatedEsp

NOW = datetime(2026, 11, 28, 12, 0, tzinfo=UTC)


@pytest.fixture
def mock_recorder_before_hass(async_test_recorder: Any) -> None:
    """Set up the test recorder before Home Assistant starts."""


def test_parse_unique_id() -> None:
    """The unique ids of ESPHome entities are read in all formats."""
    assert parse_unique_id("34:B7:DA:5E:53:40/0/sensor/T-Aussen") == (
        "34:b7:da:5e:53:40",
        "sensor",
        "T-Aussen",
    )
    assert parse_unique_id("34B7DA5E5340-sensor-t_aussen") == (
        "34:b7:da:5e:53:40",
        "sensor",
        "t_aussen",
    )
    assert parse_unique_id("a/b") is None
    assert parse_unique_id("nothing") is None


def test_units_and_counters() -> None:
    """Units of the same value fit; counter readings become a running sum."""
    assert units_fit("°C", "K")
    assert units_fit("kWh", "kWh")
    assert not units_fit("Wh", "kWh")
    hour = 3600.0
    rows = [
        ({"start": 0.0, "max": 100.0}, False),
        ({"start": hour, "max": 101.0}, False),
        ({"start": 2 * hour, "max": 100.5}, False),  # dip: ignored
        ({"start": 3 * hour, "max": None}, False),
        ({"start": 4 * hour, "max": 2.0}, False),  # reset
        ({"start": 5 * hour, "state": 3.0}, True),
    ]
    result = _counter_rows(rows)
    assert [(row["state"], row["sum"]) for row in result] == [
        (100.0, 0.0),
        (101.0, 1.0),
        (2.0, 3.0),
        (3.0, 4.0),
    ]


def test_preview_is_limited() -> None:
    """A long preview is cut off with the number of the remaining lines."""
    from custom_components.daikin_heat_pump_control.migration.statistics import (  # noqa: PLC0415
        Job,
        Step,
    )

    job = Job(
        target="sensor.x",
        metadata=StatisticMetaData(
            mean_type=StatisticMeanType.ARITHMETIC,
            has_sum=False,
            name=None,
            source="recorder",
            statistic_id="sensor.x",
            unit_class=None,
            unit_of_measurement=None,
        ),
        steps=[
            Step(source=f"sensor.old_{i}", first=0, last=3600, hours=2)
            for i in range(PREVIEW_LINES + 3)
        ],
    )
    text = preview([job])
    assert text.endswith("(+3)")
    assert "1970-01-01 – 1970-01-01" in text


def _meta(statistic_id: str, unit: str, *, counter: bool = False) -> StatisticMetaData:
    return StatisticMetaData(
        mean_type=StatisticMeanType.NONE if counter else StatisticMeanType.ARITHMETIC,
        has_sum=counter,
        name=None,
        source="recorder",
        statistic_id=statistic_id,
        unit_class=None,
        unit_of_measurement=unit,
    )


def _hours(start: datetime, count: int, value: float) -> list[StatisticData]:
    return [
        StatisticData(
            start=start + timedelta(hours=i), mean=value, min=value, max=value
        )
        for i in range(count)
    ]


def _readings(start: datetime, values: list[float]) -> list[StatisticData]:
    return [
        StatisticData(start=start + timedelta(hours=i), state=v, sum=v - values[0])
        for i, v in enumerate(values)
    ]


def _target(hass: HomeAssistant, key: str) -> str:
    entity_id = er.async_get(hass).async_get_entity_id(
        "sensor", DOMAIN, f"{ENTRY_ID}_can_{key}"
    )
    assert entity_id is not None, key
    return entity_id


def _rows(hass: HomeAssistant, statistic_id: str) -> list[Any]:
    return statistics_during_period(
        hass,
        NOW - timedelta(days=10),
        None,
        {statistic_id},
        "hour",
        None,
        {"mean", "state", "sum"},
    ).get(statistic_id, [])


@pytest.mark.freeze_time(NOW)
@pytest.mark.usefixtures("recorder_mock", "entity_registry_enabled_by_default")
async def test_take_over(
    hass: HomeAssistant,
    esp_factory: Any,
    hass_client: ClientSessionGenerator,
) -> None:
    """Only the entities named in the manifest are taken over."""
    esp: SimulatedEsp = await esp_factory(
        name="hpsu-can", mac=MAC_CAN, can=True, firmware=FIRMWARE_LEGACY_CAN
    )
    esp.legacy_manifest = {
        "tv": "My flow",
        "t_ext": "Outside",
        "total_electrical_energy": "Energy",
    }
    esphome = MockConfigEntry(domain="esphome", unique_id=MAC_CAN)
    esphome.add_to_hass(hass)
    registry = er.async_get(hass)
    for name, object_id in (
        ("My flow", "my_heat_pump_flow"),
        ("Outside", "hpsu_outside"),
        ("Energy", "hpsu_energy"),
        # Not in the manifest: not taken.
        ("Flow rate", "hpsu_can_durchfluss"),
    ):
        registry.async_get_or_create(
            "sensor",
            "esphome",
            f"{MAC_CAN.upper()}/0/sensor/{name}",
            suggested_object_id=object_id,
            config_entry=esphome,
        )
    # Same name on another ESP: not taken.
    registry.async_get_or_create(
        "sensor",
        "esphome",
        "AABBCC999999/0/sensor/My flow",
        suggested_object_id="other_flow",
        config_entry=esphome,
    )
    entry = daikin_entry(hass, can=esp)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    migration = entry.runtime_data.migration
    assert migration is not None
    assert migration.storage.captured == {
        "can": {
            "sensor.my_heat_pump_flow": "tv",
            "sensor.hpsu_outside": "t_ext",
            "sensor.hpsu_energy": "total_electrical_energy",
        }
    }

    tv = _target(hass, "tv")
    outside = _target(hass, "t_ext")
    energy = _target(hass, "total_electrical_energy")
    flow = _target(hass, "flow_rate")
    start = NOW - timedelta(days=3)
    new = NOW - timedelta(hours=5)
    for statistic_id, unit, rows in (
        ("sensor.my_heat_pump_flow", "°C", _hours(start, 48, 30.0)),
        (tv, "°C", _hours(new, 3, 31.0)),
        ("sensor.hpsu_outside", "°C", _hours(start, 10, -2.0)),
        (outside, "°C", _hours(new, 3, -1.0)),
        ("sensor.hpsu_can_durchfluss", "L/h", _hours(start, 5, 900.0)),
        (flow, "L/h", _hours(new, 3, 1000.0)),
    ):
        async_import_statistics(hass, _meta(statistic_id, unit), rows)
    async_import_statistics(
        hass,
        _meta("sensor.hpsu_energy", "kWh", counter=True),
        _readings(start, [100.0, 101.0, 103.0]),
    )
    async_import_statistics(
        hass, _meta(energy, "kWh", counter=True), _readings(new, [105.0, 106.0])
    )
    await async_wait_recording_done(hass)

    await migration.async_check()
    issue = ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_STATISTICS)
    assert issue is not None
    assert issue.is_fixable

    assert await async_setup_component(hass, "repairs", {})
    client = await hass_client()
    flow_result = await start_repair_fix_flow(client, DOMAIN, ISSUE_LEGACY_STATISTICS)
    assert flow_result["step_id"] == "confirm"
    flow_id = flow_result["flow_id"]
    placeholders = flow_result["description_placeholders"]
    assert placeholders["count"] == "3"
    assert "sensor.my_heat_pump_flow" in placeholders["preview"]
    assert "durchfluss" not in placeholders["preview"]
    flow_result = await process_repair_fix_flow(client, flow_id)
    await hass.async_block_till_done()
    flow_result = await process_repair_fix_flow(client, flow_id)
    assert flow_result["type"] == "create_entry"
    await async_wait_recording_done(hass)

    assert [row["mean"] for row in _rows(hass, tv)] == [30.0] * 48 + [31.0] * 3
    assert len(_rows(hass, outside)) == 13
    assert len(_rows(hass, flow)) == 3
    assert [row["sum"] for row in _rows(hass, energy)] == [0.0, 1.0, 3.0, 5.0, 6.0]
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_STATISTICS) is None
    assert migration.storage.done
    # A second check keeps the issue away.
    await migration.async_check()
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_STATISTICS) is None


@pytest.mark.freeze_time(NOW)
@pytest.mark.usefixtures("recorder_mock", "entity_registry_enabled_by_default")
async def test_no_manifest_no_take_over(
    hass: HomeAssistant, can_esp: SimulatedEsp
) -> None:
    """Statistics with the usual names of the previous entities are not guessed."""
    entry = daikin_entry(hass, can=can_esp)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    tv = _target(hass, "tv")
    async_import_statistics(
        hass,
        _meta("sensor.hpsu_can_tv", "°C"),
        _hours(NOW - timedelta(days=1), 5, 30.0),
    )
    async_import_statistics(
        hass, _meta(tv, "°C"), _hours(NOW - timedelta(hours=2), 1, 31.0)
    )
    await async_wait_recording_done(hass)
    migration = entry.runtime_data.migration
    assert migration is not None
    await migration.async_check()
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_STATISTICS) is None


@pytest.mark.freeze_time(NOW)
@pytest.mark.usefixtures("recorder_mock")
async def test_nothing_to_take_over(
    hass: HomeAssistant,
    can_esp: SimulatedEsp,
    hass_client: ClientSessionGenerator,
) -> None:
    """Without hours to write there is no issue; a stale issue's flow aborts."""
    entry = daikin_entry(hass, can=can_esp)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    migration = entry.runtime_data.migration
    assert migration is not None
    await migration.async_check()
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_STATISTICS) is None
    # The previous entity has statistics, but the new one has no hour yet.
    async_import_statistics(
        hass,
        _meta("sensor.daikin_can_tv_old", "°C"),
        _hours(NOW - timedelta(days=1), 2, 30.0),
    )
    migration.storage.captured = {"can": {"sensor.daikin_can_tv_old": "tv"}}
    await async_wait_recording_done(hass)
    await migration.async_check()
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_STATISTICS) is None
    # An issue left from before ends without writing.
    ir.async_create_issue(
        hass,
        DOMAIN,
        ISSUE_LEGACY_STATISTICS,
        is_fixable=True,
        severity=ir.IssueSeverity.WARNING,
        translation_key=ISSUE_LEGACY_STATISTICS,
        data={"entry_id": entry.entry_id},
    )
    assert await async_setup_component(hass, "repairs", {})
    client = await hass_client()
    result = await start_repair_fix_flow(client, DOMAIN, ISSUE_LEGACY_STATISTICS)
    assert result["type"] == "abort"
    assert result["reason"] == "nothing_to_import"
