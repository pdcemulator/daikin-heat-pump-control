"""Tests for the roles of the pressure sensor (no Home Assistant)."""

from typing import Any

from custom_components.daikin_heat_pump_control.logic.pressure_roles import (
    NO_ROLES,
    PressureRoles,
    RoleValues,
    reversed_circuit,
)
from custom_components.daikin_heat_pump_control.uart.table import PressureSide


def _states(**changes: Any) -> dict[str, Any]:
    states: dict[str, Any] = {
        "inv_freq": 3000.0,
        "press_eq": False,
        "defrost_operation": False,
        "4_way_valve": "heating",
        "mode_of_operating": "heating",
        "refrigerant_pressure": 18.0,
        "saturation_temp": 30.2,
        "outdoor_temp": 2.0,
        "temp_after_compr": 60.0,
        "exch_temp": -1.0,
        "heat_sink_temp": 10.0,
    }
    states.update(changes)
    return states


def test_reversed_circuit() -> None:
    """Defrost or the 4-way valve tell; the mode only without a 4-way valve."""
    assert reversed_circuit(_states()) is False
    assert reversed_circuit(_states(defrost_operation=True)) is True
    assert reversed_circuit(_states(**{"4_way_valve": "cooling"})) is True
    no_valve = _states(**{"4_way_valve": None})
    assert reversed_circuit(no_valve) is False
    assert reversed_circuit({**no_valve, "mode_of_operating": "cooling"}) is True
    assert reversed_circuit({**no_valve, "defrost_operation": None}) is None


def test_roles_follow_new_frames() -> None:
    """A new role applies from the first new outdoor frame on."""
    roles = PressureRoles(PressureSide.HIGH)
    assert roles.update(_states()) == NO_ROLES
    assert roles.update(_states()) == NO_ROLES
    roles.reset()
    assert roles.update(_states(heat_sink_temp=None)) == NO_ROLES
    # A value known for the first time is no new frame.
    assert roles.update(_states()) == NO_ROLES
    assert roles.update(_states(temp_after_compr=61.0)) == RoleValues(
        high_pressure=18.0, condensing=30.2
    )
    defrost = _states(**{"4_way_valve": "cooling"}, refrigerant_pressure=5.0)
    assert roles.update(defrost) == NO_ROLES
    assert roles.update({**defrost, "exch_temp": 5.0}) == RoleValues(
        low_pressure=5.0, evaporating=30.2
    )
    assert roles.update(_states(inv_freq=0.0)) == NO_ROLES
    assert roles.update(_states(inv_freq=0.0, exch_temp=3.0)) == NO_ROLES
    assert roles.update(_states(press_eq=True)) == NO_ROLES
    assert roles.update(_states(inv_freq=None)) == NO_ROLES


def test_low_side() -> None:
    """A sensor on the low pressure side while heating."""
    roles = PressureRoles(PressureSide.LOW)
    roles.update(_states(refrigerant_pressure=6.6, saturation_temp=-2.0))
    assert roles.update(
        _states(refrigerant_pressure=6.6, saturation_temp=-2.0, exch_temp=-2.0)
    ) == RoleValues(low_pressure=6.6, evaporating=-2.0)
    assert RoleValues(low_pressure=6.6).as_states() == {
        "refrigerant_high_pressure": None,
        "condensing_temp": None,
        "refrigerant_low_pressure": 6.6,
        "evaporating_temp": None,
    }
