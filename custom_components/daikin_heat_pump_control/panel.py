"""Frontend module, card and sidebar panel."""

from functools import partial
from pathlib import Path
from typing import Any, Final

import probatio

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from .const import (
    CONF_SHOW_DEBUG_PANEL,
    CONF_SHOW_PANEL,
    DEBUG_PANEL_ELEMENT,
    DEBUG_PANEL_ICON,
    DEBUG_PANEL_TITLE,
    DEBUG_PANEL_URL_PATH,
    DOMAIN,
    FRONTEND_MODULE,
    FRONTEND_URL,
    PANEL_ELEMENT,
    PANEL_ICON,
    PANEL_URL_PATH,
)
from .runtime import DaikinConfigEntry

FRONTEND_DIR: Final = Path(__file__).parent / "frontend"

# Sidebar titles by system language; Home Assistant does not translate the
# title of a custom panel per user.
PANEL_TITLES: Final[dict[str, str]] = {
    "de": "Wärmepumpe",
    "en": "Heat pump",
    "fr": "Pompe à chaleur",
    "it": "Pompa di calore",
}

LAYOUTS: Final = ("auto", "light", "dark", "petrol")

_COLOR = probatio.All(
    [probatio.All(int, probatio.Range(min=0, max=255))],
    probatio.Length(min=3, max=3),
)
_PERCENT = probatio.All(probatio.Coerce(float), probatio.Range(min=0, max=100))

# Appearance of the dashboard, shared by the card configuration and the panel.
APPEARANCE_SCHEMA: Final = probatio.Schema(
    {
        probatio.Optional("layout"): probatio.In(LAYOUTS),
        probatio.Optional("animations"): bool,
        probatio.Optional("background"): {
            probatio.Optional("show"): bool,
            probatio.Optional("color"): _COLOR,
            probatio.Optional("opacity"): _PERCENT,
        },
        probatio.Optional("box"): {
            probatio.Optional("fill"): _COLOR,
            probatio.Optional("fill_opacity"): _PERCENT,
            probatio.Optional("border"): _COLOR,
            probatio.Optional("border_opacity"): _PERCENT,
        },
        probatio.Optional("text"): {
            probatio.Optional("value_color"): _COLOR,
            probatio.Optional("label_color"): _COLOR,
        },
    }
)


def panel_title(language: str) -> str:
    """Return the sidebar title for a language such as `de` or `de-CH`."""
    return PANEL_TITLES.get(
        language.split("-", maxsplit=1)[0].lower(), PANEL_TITLES["en"]
    )


async def async_setup_frontend(hass: HomeAssistant) -> None:
    """Serve the frontend files and load the module on every page."""
    integration = await async_get_integration(hass, DOMAIN)
    await hass.http.async_register_static_paths(
        [StaticPathConfig(FRONTEND_URL, str(FRONTEND_DIR), cache_headers=True)]
    )
    frontend.add_extra_js_url(
        hass, f"{FRONTEND_URL}/{FRONTEND_MODULE}?v={integration.version}"
    )


async def async_register_panel(hass: HomeAssistant, entry: DaikinConfigEntry) -> None:
    """Add the panels to the sidebar that are switched on.

    The dashboard panel is on by default, the debug panel (admins only) off.
    """
    integration = await async_get_integration(hass, DOMAIN)
    module_url = f"{FRONTEND_URL}/{FRONTEND_MODULE}?v={integration.version}"
    config: dict[str, Any] = {"entry_id": entry.entry_id}
    panels: list[tuple[str, str, str, str, bool]] = []
    if entry.options.get(CONF_SHOW_PANEL, True):
        panels.append(
            (
                PANEL_URL_PATH,
                PANEL_ELEMENT,
                panel_title(hass.config.language),
                PANEL_ICON,
                False,
            )
        )
    if entry.options.get(CONF_SHOW_DEBUG_PANEL, False):
        panels.append(
            (
                DEBUG_PANEL_URL_PATH,
                DEBUG_PANEL_ELEMENT,
                DEBUG_PANEL_TITLE,
                DEBUG_PANEL_ICON,
                True,
            )
        )
    for url_path, element, title, icon, require_admin in panels:
        await panel_custom.async_register_panel(
            hass,
            frontend_url_path=url_path,
            webcomponent_name=element,
            sidebar_title=title,
            sidebar_icon=icon,
            module_url=module_url,
            config=config,
            require_admin=require_admin,
        )
        entry.async_on_unload(partial(_remove_panel, hass, url_path))


def _remove_panel(hass: HomeAssistant, url_path: str) -> None:
    frontend.async_remove_panel(hass, url_path, warn_if_unknown=False)
