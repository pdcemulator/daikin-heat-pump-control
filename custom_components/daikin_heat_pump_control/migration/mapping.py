"""Which statistics of the previous ESPHome entities belong to which new entity.

The previous components named their entities in the user's YAML. While the
previous firmware runs, its entities are in the entity registry with a unique
id made of the MAC of the node and the name; the name leads to the key of the
value (from the manifest of the firmware, else from the names of the examples
in all languages). Afterwards only their statistics are left; the expected
entity ids are built from the device name and the example names.
"""

from collections.abc import Iterable, Mapping
from typing import Final

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import slugify

from ..bridge.client import normalize_mac
from ..const import Bus
from .legacy_names import CAN_NAMES, UART_NAMES

LEGACY_PLATFORM: Final = "esphome"
STATISTICS_DOMAIN: Final = "sensor"

LEGACY_NAMES: Final[dict[Bus, dict[str, tuple[str, ...]]]] = {
    Bus.CAN: CAN_NAMES,
    Bus.UART: UART_NAMES,
}


def _names_to_keys(names: Mapping[str, Iterable[str]]) -> dict[str, str]:
    """Return slug of a name -> key."""
    return {slugify(name): key for key, values in names.items() for name in values}


def parse_unique_id(unique_id: str) -> tuple[str, str, str] | None:
    """Return MAC, entity type and name (or object id) of an ESPHome unique id.

    Formats: `<mac>/<device>/<type>/<name>` and `<mac>-<type>-<name>`.
    """
    if "/" in unique_id:
        parts = unique_id.split("/", 3)
        if len(parts) == 4:
            return normalize_mac(parts[0]), parts[2], parts[3]
        return None
    parts = unique_id.split("-", 2)
    if len(parts) == 3:
        return normalize_mac(parts[0]), parts[1], parts[2]
    return None


def capture(
    hass: HomeAssistant,
    mac: str,
    bus: Bus,
    manifest: Mapping[str, str] | None = None,
) -> dict[str, str]:
    """Return previous entity id -> key for the sensors of a node in the registry.

    `manifest` maps keys to the names the user gave them in the firmware.
    """
    by_name = _names_to_keys(LEGACY_NAMES[bus])
    if manifest:
        by_name.update({slugify(name): key for key, name in manifest.items()})
    mac = normalize_mac(mac)
    found: dict[str, str] = {}
    for entity in er.async_get(hass).entities.values():
        if entity.platform != LEGACY_PLATFORM or entity.domain != STATISTICS_DOMAIN:
            continue
        parsed = parse_unique_id(entity.unique_id)
        if parsed is None or parsed[0] != mac:
            continue
        if (key := by_name.get(slugify(parsed[2]))) is not None:
            found[entity.entity_id] = key
    return found


def device_names(hass: HomeAssistant, mac: str, node_name: str) -> set[str]:
    """Return the names the ESPHome device of a node had or has."""
    names = {node_name} if node_name else set()
    device = dr.async_get(hass).async_get_device(
        connections={(dr.CONNECTION_NETWORK_MAC, normalize_mac(mac))}
    )
    if device is not None:
        names.update(name for name in (device.name, device.name_by_user) if name)
    return names


def expected_entity_ids(names: Iterable[str], bus: Bus) -> dict[str, str]:
    """Return expected previous entity id -> key from the device names."""
    expected: dict[str, str] = {}
    for device in sorted({slugify(name) for name in names}):
        for key, values in LEGACY_NAMES[bus].items():
            for name in values:
                expected[f"{STATISTICS_DOMAIN}.{device}_{slugify(name)}"] = key
    return expected
