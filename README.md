**English** | [Deutsch](README.de.md) | [Italiano](README.it.md) | [Français](README.fr.md)

# Daikin Heat Pump Control

Home Assistant integration for Daikin heat pumps with the RoCon controller (Rotex HPSU, Daikin
Altherma, ECH₂O). It reads and writes the values of the RoCon over CAN and reads the values of the outdoor unit over
UART (serial). One or two ESP32 boards with a small ESPHome firmware serve as bridge; all the
logic runs in Home Assistant.

## Features

- CAN: about 110 values of the RoCon (temperatures, flow, pressure, operating mode, error code,
  settings, energy counters); settings can be written (number, select, switch).
- UART: values of the refrigerant circuit (compressor, fan, expansion valve, pressures, superheat,
  subcooling); protocol I or S detected automatically; 13 outdoor units.
- Computed values: thermal power, spread, deltas, smoothed values; checks of the error code;
  optimized defrosting; button for a hot water run.
- Panel "Heat pump" in the sidebar and card `custom:daikin-heat-pump-card` with the schematic of the
  heat pump (light, dark, petrol), animations and all values.

## Requirements

- Home Assistant 2026.11 or later.
- An ESP32 with a CAN transceiver at the CAN bus of the RoCon controller and/or an ESP32 at the X10A
  connector of the indoor unit (both buses on one ESP32 are possible).
- ESPHome 2026.11 or later to build the bridge firmware.

## Installation

> [!IMPORTANT]
> **Coming from the previous ESPHome components?** Keep the order below. The statistics (history) of
> your previous entities can only be taken over while the ESP32 still runs the **latest version** of
> [Daikin-Rotex-HPSU-CAN](https://github.com/Trunks1982/Daikin-Rotex-HPSU-CAN) or [esphome-components (UART)](https://github.com/wrfz/esphome-components), set up with this
> integration. Once the bridge firmware is flashed, nothing can be taken over any more (unless you
> flash the latest previous firmware again).

### 1. Update the previous ESPHome components (only if you used them)

If your ESP32 boards run the previous ESPHome components
[Daikin-Rotex-HPSU-CAN](https://github.com/Trunks1982/Daikin-Rotex-HPSU-CAN) and/or [esphome-components (UART)](https://github.com/wrfz/esphome-components), update them to their
latest version and flash them first. Their firmware then tells the integration which entity belongs to
which value, so it can take over the statistics of the previous entities reliably (see *Taking over
the previous statistics*).

### 2. Integration

1. Open the Marketplace (*Settings → Marketplace*) and add `https://github.com/wrfz/daikin-heat-pump-control` from the ⋮ menu under
   *Custom repositories* (category *Integration*). This needs a GitHub connection.
2. Install *Daikin Heat Pump Control* and restart Home Assistant.

### 3. Set up

*Settings → Devices & services → Add integration → Daikin Heat Pump Control*. The integration lists
the ESPHome nodes it finds; assign a node to each bus. Nodes marked with `*` still run the previous
firmware; their buses start as soon as the bridge firmware is flashed. A node can also be entered by
host, port and API key.

### 4. Bridge firmware

Flash the bridge firmware only after the integration is updated and set up: an older version of the
integration does not work with the current bridge firmware.

1. Copy the matching example from [`examples/`](examples) next to your ESPHome configuration:
   - `daikin-can-bridge.yaml` – CAN
   - `daikin-uart-bridge.yaml` – UART
   - `daikin-can-uart-bridge.yaml` – both buses on one ESP32
2. Adjust the values marked with `# Adjust`: node name, board, pins and the names of your secrets
   (`wifi_ssid`, `wifi_password`, `daikin_api_key`, `daikin_ota_password`). When replacing a node that
   ran the previous firmware, keep its `name`.
3. Compile and flash.

ESPHome loads the bridge component from this repository when compiling; everything else is in the
example. The bridge cannot run together with the previous components on the same ESP32; compiling
then stops with a message. For a fixed version set `ref:` under `external_components` to a release
tag instead of `main`.

## Options

*Configure* on the integration:

- **Bus and polling**: polling interval (global and per group), offsets and limits of the error code
  checks, outdoor unit and UART protocol.
- **Dashboard**: panel in the sidebar on/off, external values (COP, electric power, room temperature,
  …) and the rows of the info box.

## Dashboard

The panel *Heat pump* shows the schematic with all values. The card is available in every dashboard
without a resource:

```yaml
type: custom:daikin-heat-pump-card
```

Appearance (layout, animations, colours) is set in the card editor or, for the panel, with the gear
icon (admins).

## Taking over the previous statistics

If you used the previous ESPHome components and followed the order of the installation, a repair
issue *Take over the measurements of the previous ESPHome entities* appears. It shows a preview and
copies the hourly statistics of the previous entities to the new ones. Without the latest previous
firmware (see *Installation*, step 1) there is nothing to take over.

## Troubleshooting

- **Repair issue "Update the bridge firmware"**: the node runs an older bridge firmware; flash the
  current example.
- **No UART values**: the UART entities appear once the protocol of the indoor unit is detected,
  usually within seconds. If that does not happen, set the protocol (I or S) in the options.
- **Diagnostics**: *Download diagnostics* on the integration contains the state of the bridges, the
  last frames and the values.

## Development

```bash
pytest                                   # tests against the simulated heat pump and ESPs
pytest -m e2e                            # bridge firmware on the ESPHome host platform
ruff check . && ruff format --check .
mypy -p custom_components.daikin_heat_pump_control
cd frontend-src && npm ci && npm run lint && npm test && npm run build
```

## Trademarks

This project is not affiliated with, endorsed by or connected to Daikin Industries, Ltd. or its
subsidiaries. Daikin, Rotex, Altherma and ECH₂O are trademarks of their respective owners; they are
used only to describe which devices the integration works with.

## License

[Apache License 2.0](LICENSE)
