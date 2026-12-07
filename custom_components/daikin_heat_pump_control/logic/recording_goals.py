"""Goals of a recording that ends once the heat pump went through its states.

A recording with goals needs the chosen ones of: a whole hot water run, 30
minutes of heating with the compressor running without a break, and a whole
defrost. The defrost is only needed while the outside temperature is below
`DEFROST_BELOW`; without a known outside temperature it is needed. A run
counts when it starts during the recording; a run already going at the start
does not. After the last goal the recording goes on for `TAIL_S`.

Every recording counts what it contains (`RecordingContents`): the time of
heating with the compressor running, and the runs and the time of hot water
and defrost.

The states come from CAN when it has the value, otherwise from UART.
"""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Final

HEATING_S: Final = 30 * 60
DEFROST_BELOW: Final = 7.0
TAIL_S: Final = 20 * 60

OPEN: Final = "open"
RUNNING: Final = "running"
DONE: Final = "done"
NOT_NEEDED: Final = "not_needed"

HOT_WATER: Final = "hot_water"
HEATING: Final = "heating"
DEFROST: Final = "defrost"
GOALS: Final = (HOT_WATER, HEATING, DEFROST)


@dataclass(frozen=True, slots=True, kw_only=True)
class PumpState:
    """What the goals need to know, None where no bus has the value."""

    hot_water: bool | None = None
    heating: bool | None = None
    compressor: bool | None = None
    defrost: bool | None = None
    outdoor: float | None = None


def _number(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value)


def pump_state(
    can: Mapping[str, object] | None, uart: Mapping[str, object] | None
) -> PumpState:
    """Return the state from the values of the CAN and the UART coordinator."""
    can = can or {}
    uart = uart or {}
    can_mode = can.get("mode_of_operating")
    uart_mode = uart.get("mode_of_operating")
    valve = uart.get("3_way_valve")

    hot_water: bool | None = None
    heating: bool | None = None
    defrost: bool | None = None
    if isinstance(can_mode, str):
        hot_water = can_mode == "hot_water"
        heating = can_mode == "heating"
        defrost = can_mode == "defrosting"
    elif isinstance(uart_mode, str):
        hot_water = (
            valve == "hot_water" if isinstance(valve, str) else uart_mode == "hot_water"
        )
        heating = uart_mode in ("heating", "heating_hot_water") and not hot_water
    if defrost is None and isinstance(uart.get("defrost_operation"), bool):
        defrost = bool(uart["defrost_operation"])
    if defrost:
        heating = False

    compressor: bool | None = None
    if isinstance(can.get("status_kompressor"), bool):
        compressor = bool(can["status_kompressor"])
    elif (speed := _number(uart.get("inv_freq"))) is not None:
        compressor = speed > 0

    outdoor = _number(can.get("temperature_outside"))
    if outdoor is None:
        outdoor = _number(uart.get("outdoor_temp"))
    return PumpState(
        hot_water=hot_water,
        heating=heating,
        compressor=compressor,
        defrost=defrost,
        outdoor=outdoor,
    )


class _Run:
    """A run of a state that counts when it starts and ends during the recording."""

    def __init__(self) -> None:
        self.state = OPEN
        self._seen_off = False

    def update(self, active: bool | None) -> None:
        if self.state == DONE or active is None:
            return
        if not active:
            if self.state == RUNNING:
                self.state = DONE
            self._seen_off = True
        elif self._seen_off:
            self.state = RUNNING


class RecordingGoals:
    """Follow the goals of a recording; times in seconds."""

    def __init__(self, wanted: Iterable[str] = GOALS) -> None:
        """Initialize with the wanted goals open."""
        self.wanted = tuple(goal for goal in GOALS if goal in set(wanted))
        self._hot_water = _Run()
        self._defrost = _Run()
        self._heating_since: float | None = None
        self._heating_s = 0.0
        self._heating_done = False
        self._outdoor: float | None = None
        self.complete_at: float | None = None

    def update(self, state: PumpState, now: float) -> None:
        """Take a new state."""
        self._hot_water.update(state.hot_water)
        self._defrost.update(state.defrost)
        if state.outdoor is not None:
            self._outdoor = state.outdoor
        if not self._heating_done:
            if state.heating and state.compressor:
                if self._heating_since is None:
                    self._heating_since = now
                self._heating_s = now - self._heating_since
                if self._heating_s >= HEATING_S:
                    self._heating_done = True
            else:
                self._heating_since = None
                self._heating_s = 0.0
        if self.complete_at is None and self._all_done:
            self.complete_at = now

    @property
    def _defrost_state(self) -> str:
        if self._defrost.state == DONE:
            return DONE
        if (
            self._defrost.state == OPEN
            and self._outdoor is not None
            and self._outdoor >= DEFROST_BELOW
        ):
            return NOT_NEEDED
        return self._defrost.state

    @property
    def _all_done(self) -> bool:
        done = {
            HOT_WATER: self._hot_water.state == DONE,
            HEATING: self._heating_done,
            DEFROST: self._defrost_state in (DONE, NOT_NEEDED),
        }
        return all(done[goal] for goal in self.wanted)

    def finished(self, now: float) -> bool:
        """Return True once all goals are done and the tail is over."""
        return self.complete_at is not None and now - self.complete_at >= TAIL_S

    def status(self) -> dict[str, Any]:
        """Return the state of the wanted goals for the panel and the file."""
        heating = (
            DONE
            if self._heating_done
            else RUNNING
            if self._heating_since is not None
            else OPEN
        )
        status: dict[str, Any] = {}
        if HOT_WATER in self.wanted:
            status[HOT_WATER] = self._hot_water.state
        if HEATING in self.wanted:
            status[HEATING] = heating
            status["heating_minutes"] = (
                int(HEATING_S if self._heating_done else self._heating_s) // 60
            )
        if DEFROST in self.wanted:
            status[DEFROST] = self._defrost_state
            status["outdoor"] = self._outdoor
        status["complete"] = self.complete_at is not None
        return status


class _Count:
    """Runs and time of a state; an unknown state keeps the last known one."""

    def __init__(self) -> None:
        self.active = False
        self.runs = 0
        self.seconds = 0.0

    def update(self, active: bool | None, elapsed: float) -> None:
        if self.active:
            self.seconds += elapsed
        if active is None:
            return
        if active and not self.active:
            self.runs += 1
        self.active = active


class RecordingContents:
    """Count what a recording contains; times in seconds.

    The time up to an update belongs to the state of the update before. A run
    going on at the start counts.
    """

    def __init__(self) -> None:
        """Initialize with nothing seen."""
        self._heating = _Count()
        self._hot_water = _Count()
        self._defrost = _Count()
        self._last: float | None = None
        self._known = False

    def update(self, state: PumpState, now: float) -> None:
        """Take a new state."""
        elapsed = 0.0 if self._last is None else max(0.0, now - self._last)
        self._last = now
        heating: bool | None = None
        if state.heating is not None:
            heating = state.heating and state.compressor is not False
        self._heating.update(heating, elapsed)
        self._hot_water.update(state.hot_water, elapsed)
        self._defrost.update(state.defrost, elapsed)
        if (heating, state.hot_water, state.defrost) != (None, None, None):
            self._known = True

    def status(self) -> dict[str, Any] | None:
        """Return the contents, None while no bus told the state."""
        if not self._known:
            return None
        return {
            "heating_minutes": int(self._heating.seconds) // 60,
            "hot_water": self._hot_water.runs,
            "hot_water_minutes": int(self._hot_water.seconds) // 60,
            "defrost": self._defrost.runs,
            "defrost_minutes": int(self._defrost.seconds) // 60,
        }
