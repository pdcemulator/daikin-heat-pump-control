"""What a debug log needs to know about the heat pump and the bridges."""

from typing import TYPE_CHECKING, Any

from .const import (
    CONF_INDOOR_UNIT,
    CONF_OUTDOOR_UNIT,
    CONF_UART_DETECTED_PROTOCOL,
    CONF_UART_PROTOCOL,
)
from .indoor import INDOOR_UNITS_BY_MODEL

if TYPE_CHECKING:
    from .runtime import DaikinConfigEntry


def master_status(entry: DaikinConfigEntry) -> dict[str, Any]:
    """Return whether this instance is the master of all connected bridges."""
    nodes = [node for node in entry.runtime_data.nodes.values() if node.bridge_ready]
    return {
        "master": all(node.master for node in nodes),
        "clients": max((node.clients for node in nodes), default=0),
    }


def device_info(entry: DaikinConfigEntry, version: str | None) -> dict[str, Any]:
    """Return what a debug log needs to know about the heat pump and the bridges."""
    runtime = entry.runtime_data
    uart = runtime.uart
    indoor = entry.options.get(CONF_INDOOR_UNIT)
    unit = INDOOR_UNITS_BY_MODEL.get(indoor) if isinstance(indoor, str) else None
    survey = None
    if uart is not None and uart.survey_storage is not None:
        survey = uart.survey_storage.survey
    can = runtime.can
    software = can.state("controller_software") if can is not None else None
    c0b4 = can.state("software_c0b4") if can is not None else None
    return {
        "integration": version,
        "indoor_unit": indoor,
        "indoor_unit_name": unit.label if unit is not None else None,
        "outdoor_unit": entry.options.get(CONF_OUTDOOR_UNIT),
        "uart_protocol": entry.options.get(CONF_UART_PROTOCOL),
        "uart_detected_protocol": entry.data.get(CONF_UART_DETECTED_PROTOCOL),
        "indoor_unit_protocol": unit.protocol if unit is not None else None,
        "master": master_status(entry)["master"],
        "rocon_software": software if isinstance(software, str) else None,
        "rocon_c0b4": int(c0b4)
        if isinstance(c0b4, float | int) and not isinstance(c0b4, bool)
        else None,
        "bridges": [
            {
                "name": node.title,
                "buses": sorted(node.assigned_buses),
                "bridge": node.identity.project_version if node.identity else None,
                "esphome": node.identity.esphome_version if node.identity else None,
            }
            for node in runtime.nodes.values()
        ],
        "survey": survey,
    }
