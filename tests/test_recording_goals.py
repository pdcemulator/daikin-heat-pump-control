"""Tests for the goals and the contents of a recording."""

from custom_components.daikin_heat_pump_control.logic.recording_goals import (
    HEATING_S,
    TAIL_S,
    PumpState,
    RecordingContents,
    RecordingGoals,
    pump_state,
)


def test_pump_state_from_can_first() -> None:
    """CAN wins; UART fills what CAN does not have."""
    state = pump_state(
        {"mode_of_operating": "defrosting", "status_kompressor": True},
        {"mode_of_operating": "heating", "inv_freq": 0, "outdoor_temp": 3.5},
    )
    assert state == PumpState(
        hot_water=False, heating=False, compressor=True, defrost=True, outdoor=3.5
    )
    assert pump_state(None, None) == PumpState()


def test_pump_state_from_uart() -> None:
    """The 3-way valve tells hot water from heating; the defrost bit ends heating."""
    uart = {
        "mode_of_operating": "heating_hot_water",
        "3_way_valve": "hot_water",
        "inv_freq": 2400.0,
        "defrost_operation": False,
        "outdoor_temp": -1.0,
    }
    assert pump_state(None, uart) == PumpState(
        hot_water=True, heating=False, compressor=True, defrost=False, outdoor=-1.0
    )
    uart["3_way_valve"] = "heating"
    assert pump_state(None, uart).heating is True
    uart["defrost_operation"] = True
    assert pump_state(None, uart).heating is False
    without_valve = {"mode_of_operating": "hot_water", "inv_freq": True}
    state = pump_state(None, without_valve)
    assert state.hot_water is True
    assert state.compressor is None


def test_runs_count_only_when_started_during_the_recording() -> None:
    """A run going on at the start does not count; the next one does."""
    goals = RecordingGoals()
    hot = PumpState(hot_water=True, heating=False, compressor=True, defrost=False)
    idle = PumpState(hot_water=False, heating=False, compressor=False, defrost=False)
    goals.update(hot, 0)
    goals.update(idle, 10)
    assert goals.status()["hot_water"] == "open"
    goals.update(PumpState(), 15)
    goals.update(hot, 20)
    assert goals.status()["hot_water"] == "running"
    goals.update(idle, 30)
    assert goals.status()["hot_water"] == "done"


def test_heating_needs_30_minutes_without_a_break() -> None:
    """A break resets the time of heating."""
    goals = RecordingGoals()
    heating = PumpState(heating=True, compressor=True)
    goals.update(heating, 0)
    goals.update(heating, 600)
    assert goals.status()["heating"] == "running"
    assert goals.status()["heating_minutes"] == 10
    goals.update(PumpState(heating=True, compressor=False), 700)
    assert goals.status()["heating"] == "open"
    goals.update(heating, 800)
    goals.update(heating, 800 + HEATING_S)
    assert goals.status()["heating"] == "done"
    assert goals.status()["heating_minutes"] == 30


def test_defrost_only_below_7_degrees_and_the_tail() -> None:
    """Above 7 °C no defrost is needed; the recording goes on for the tail."""
    goals = RecordingGoals()
    goals.update(PumpState(hot_water=False, heating=False), 0)
    goals.update(PumpState(hot_water=True), 10)
    goals.update(PumpState(hot_water=False, heating=True, compressor=True), 20)
    goals.update(PumpState(heating=True, compressor=True), 20 + HEATING_S)
    assert goals.status()["defrost"] == "open"
    assert not goals.status()["complete"]
    goals.update(PumpState(outdoor=8.0), 30 + HEATING_S)
    status = goals.status()
    assert status["defrost"] == "not_needed"
    assert status["complete"]
    end = 30 + HEATING_S
    assert not goals.finished(end + TAIL_S - 1)
    assert goals.finished(end + TAIL_S)


def test_only_the_wanted_goals() -> None:
    """A recording needs only the chosen goals; the status lists only those."""
    goals = RecordingGoals(["defrost", "unknown", "hot_water"])
    assert goals.wanted == ("hot_water", "defrost")
    assert set(goals.status()) == {"hot_water", "defrost", "outdoor", "complete"}
    goals.update(PumpState(hot_water=False, defrost=False, outdoor=2.0), 0)
    goals.update(PumpState(hot_water=True), 10)
    goals.update(PumpState(hot_water=False, defrost=True), 20)
    assert not goals.status()["complete"]
    goals.update(PumpState(defrost=False), 30)
    assert goals.status()["complete"]
    heating = RecordingGoals(["heating"])
    heating.update(PumpState(heating=True, compressor=True), 0)
    heating.update(PumpState(heating=True, compressor=True), HEATING_S)
    assert heating.status() == {
        "heating": "done",
        "heating_minutes": 30,
        "complete": True,
    }


def test_contents_count_runs_and_time() -> None:
    """Runs count when they start, also at the start; unknown keeps the state."""
    contents = RecordingContents()
    assert contents.status() is None
    contents.update(PumpState(hot_water=True, heating=False, defrost=False), 0)
    contents.update(PumpState(), 300)
    contents.update(PumpState(hot_water=False, heating=True, compressor=True), 600)
    contents.update(PumpState(heating=True, compressor=False), 1800)
    contents.update(PumpState(heating=False, defrost=True), 2400)
    contents.update(PumpState(defrost=False, heating=True, compressor=True), 2700)
    contents.update(PumpState(hot_water=True, heating=False), 3000)
    contents.update(PumpState(hot_water=False), 3120)
    assert contents.status() == {
        "heating_minutes": 25,
        "hot_water": 2,
        "hot_water_minutes": 12,
        "defrost": 1,
        "defrost_minutes": 5,
    }
