"""High and low pressure of the refrigerant circuit from the one pressure sensor.

The sensor sits at a fixed point of the circuit. While heating or making hot
water it is on the side the outdoor unit profile names; while defrosting or
cooling the 4-way valve reverses the circuit and the point takes the other
role. With the compressor stopped or during pressure equalization the
pressures settle towards each other and neither role applies.

After a change of the state (compressor, 4-way valve, defrost) the indoor
unit repeats the outdoor unit frame from before until the outdoor unit sends
a new one; the new role applies from that frame on.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Final

from ..uart.table import PressureSide
from .refrigerant import (
    COMPRESSOR,
    DEFROST,
    FINGERPRINT,
    FOUR_WAY_VALVE,
    MODE,
    SATURATION,
)

PRESSURE: Final = "refrigerant_pressure"
PRESSURE_EQUALIZATION: Final = "press_eq"
HIGH_PRESSURE: Final = "refrigerant_high_pressure"
CONDENSING: Final = "condensing_temp"
LOW_PRESSURE: Final = "refrigerant_low_pressure"
EVAPORATING: Final = "evaporating_temp"
ROLE_KEYS: Final = (HIGH_PRESSURE, CONDENSING, LOW_PRESSURE, EVAPORATING)
INPUTS: Final = (
    PRESSURE,
    SATURATION,
    COMPRESSOR,
    PRESSURE_EQUALIZATION,
    DEFROST,
    FOUR_WAY_VALVE,
    MODE,
    *FINGERPRINT,
)


@dataclass(frozen=True, slots=True)
class RoleValues:
    """Pressure and saturation per role; None where the role does not apply."""

    high_pressure: float | None = None
    condensing: float | None = None
    low_pressure: float | None = None
    evaporating: float | None = None

    def as_states(self) -> dict[str, float | None]:
        """Return the values by entity key."""
        return {
            HIGH_PRESSURE: self.high_pressure,
            CONDENSING: self.condensing,
            LOW_PRESSURE: self.low_pressure,
            EVAPORATING: self.evaporating,
        }


NO_ROLES: Final = RoleValues()


def _number(states: Mapping[str, object], key: str) -> float | None:
    value = states.get(key)
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value)


def reversed_circuit(states: Mapping[str, object]) -> bool | None:
    """Return True while defrosting or cooling, None when it is not known."""
    if states.get(DEFROST) is True:
        return True
    valve = states.get(FOUR_WAY_VALVE)
    if valve in ("heating", "cooling"):
        return valve == "cooling"
    mode = states.get(MODE)
    if isinstance(mode, str) and states.get(DEFROST) is False:
        return mode == "cooling"
    return None


class PressureRoles:
    """Assign the pressure of the sensor to the high or the low pressure side."""

    def __init__(self, side: PressureSide) -> None:
        """Initialize for the side of the sensor while heating."""
        self._side = side
        self._state: tuple[bool, bool] | None = None
        self._fingerprint: tuple[object, ...] | None = None
        self._settling = False

    def reset(self) -> None:
        """Forget the state, e.g. after the connection was lost."""
        self._state = None
        self._fingerprint = None
        self._settling = False

    def _current_state(self, states: Mapping[str, object]) -> tuple[bool, bool] | None:
        speed = _number(states, COMPRESSOR)
        reverse = reversed_circuit(states)
        if speed is None or reverse is None:
            return None
        running = speed > 0 and states.get(PRESSURE_EQUALIZATION) is not True
        return running, reverse

    def update(self, states: Mapping[str, object]) -> RoleValues:
        """Return the values per role for the current states."""
        state = self._current_state(states)
        fingerprint = tuple(states.get(key) for key in FINGERPRINT)
        if state != self._state:
            self._state = state
            self._fingerprint = fingerprint
            self._settling = True
        elif self._settling and fingerprint != self._fingerprint:
            previous = self._fingerprint
            self._fingerprint = fingerprint
            # A value that was not known before is no new frame.
            if previous is not None and any(
                old is not None and old != new
                for old, new in zip(previous, fingerprint, strict=True)
            ):
                self._settling = False
        if state is None or not state[0] or self._settling:
            return NO_ROLES
        pressure = _number(states, PRESSURE)
        saturation = _number(states, SATURATION)
        high = (self._side is PressureSide.HIGH) != state[1]
        if high:
            return RoleValues(high_pressure=pressure, condensing=saturation)
        return RoleValues(low_pressure=pressure, evaporating=saturation)
