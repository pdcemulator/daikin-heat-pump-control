"""Which previous ESPHome entity belongs to which value, from the firmware manifest.

The previous components serve a manifest with the key of each value and the
name the user gave its entity. While the previous firmware runs, its entities
are in the entity registry with a unique id made of the MAC of the node and
that name. Only entities named in the manifest are taken; without a manifest
nothing is.
"""

from collections.abc import Mapping
from typing import Final

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import slugify

from ..bridge.client import normalize_mac

LEGACY_PLATFORM: Final = "esphome"
STATISTICS_DOMAIN: Final = "sensor"


def parse_unique_id(unique_id: str) -> tuple[str, str, str] | None:
    """Return MAC, entity type and name (or object id) of an ESPHome unique id.

    Formats: `<mac>/<device>/<type>/<name>` and `<mac>-<type>-<object id>`.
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
    hass: HomeAssistant, mac: str, manifest: Mapping[str, str]
) -> dict[str, str]:
    """Return previous entity id -> key for the sensors of a node in the manifest.

    `manifest` maps keys to the entity names of the firmware.
    """
    by_name = {slugify(name): key for key, name in manifest.items()}
    mac = normalize_mac(mac)
    found: dict[str, str] = {}
    for entity in er.async_get(hass).entities.values():
        if entity.platform != LEGACY_PLATFORM or entity.domain != STATISTICS_DOMAIN:
            continue
        parsed = parse_unique_id(entity.unique_id)
        if parsed is None or parsed[0] != mac or parsed[1] != STATISTICS_DOMAIN:
            continue
        if (key := by_name.get(slugify(parsed[2]))) is not None:
            found[entity.entity_id] = key
    return found
