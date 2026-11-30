**English** | [Deutsch](README.de.md) | [Italiano](README.it.md) | [Français](README.fr.md)

# Set up the bridge (ESP32)

The integration talks to the heat pump through one or two ESP32 boards. They run a small ESPHome
firmware, the **bridge**: it passes the frames of the CAN bus and of the serial connector (UART)
to Home Assistant and back. All the logic is in Home Assistant, so the firmware rarely changes.

![Overview: Home Assistant, the ESP32 bridges and the connectors of the indoor unit](images/overview.svg)

| Bus | Connector | What it gives you |
|---|---|---|
| **CAN** | `J13` on the RoCon BM1 board | Values and settings of the RoCon controller – read **and** write |
| **UART** | `X10A` on the A1P board | Values of the refrigerant circuit and the outdoor unit – read only |

You can use one bus or both. Both buses also fit on a single ESP32.

> [!WARNING]
> **Disconnect the indoor and the outdoor unit from the mains before you open the unit.** Work on the
> heat pump is at your own risk; it can void the warranty and the support of the manufacturer.
> Nobody involved in this project accepts liability for damage.

> [!TIP]
> **Already running the previous ESPHome components?** Follow the
> [migration guide](../migration.md) – it keeps the history of your entities. The wiring stays as it
> is.

## Contents

1. [What you need](#1-what-you-need)
2. [Choose the example](#2-choose-the-example)
3. [Prepare ESPHome](#3-prepare-esphome)
4. [Flash the ESP32](#4-flash-the-esp32)
5. [Connect CAN](#5-connect-can)
6. [Connect UART](#6-connect-uart)
7. [Both buses on one ESP32](#7-both-buses-on-one-esp32)
8. [Add to Home Assistant](#8-add-to-home-assistant)
9. [Check that it works](#9-check-that-it-works)
10. [Troubleshooting](#10-troubleshooting)

## 1. What you need

**Software**

- Home Assistant 2026.11 or later with the integration *Daikin Heat Pump Control* installed
  (see the [README](../../README.md#installation)).
- The **ESPHome Device Builder** (app in Home Assistant, or ESPHome on your computer), version
  2026.11 or later.
- For the first flash: Google Chrome or Microsoft Edge (Firefox and Safari cannot talk to USB
  devices).

**Hardware**

| For | Tried and simple | Also works |
|---|---|---|
| CAN | [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) + [ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) – plug together, no soldering | [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U) + [Unit Mini CAN](https://docs.m5stack.com/en/unit/Unit-Mini%20CAN); any ESP32 with 20 kbit/s CAN (e.g. ESP32-S3) + a 3.3 V transceiver such as the SN65HVD230 |
| UART | ATOM S3 Lite or AtomS3U on the Grove port | another ESP32 **with a level shifter** 3.3 V ↔ 5 V |
| Both | one ATOM S3 Lite + ATOM CAN (UART on the Grove port) | – |

Plus: a USB-C cable that carries data, a few wires (twisted pair for CAN), a USB power supply if
the ESP32 is not powered by the heat pump.

> [!NOTE]
> The X10A connector works with **5 V signals**. The ATOM S3 Lite and AtomS3U have been used on it
> without a level shifter for years; with other boards use a level shifter, otherwise the input of
> the ESP32 can be damaged.

The ESP32 must support CAN at 20 kbit/s; the
[ESPHome table](https://esphome.io/components/canbus/esp32_can) lists the bit rates of the ESP32
variants.

## 2. Choose the example

The folder [`examples/`](../../examples) has a complete configuration for each setup:

| Example | Use it for |
|---|---|
| [`daikin-can-bridge.yaml`](../../examples/daikin-can-bridge.yaml) | one ESP32 on CAN |
| [`daikin-uart-bridge.yaml`](../../examples/daikin-uart-bridge.yaml) | one ESP32 on UART |
| [`daikin-can-uart-bridge.yaml`](../../examples/daikin-can-uart-bridge.yaml) | one ESP32 on both buses |

Two ESP32 boards (one per bus) are a good choice when J13 and X10A are far apart or you want to keep
the buses independent; one ESP32 for both saves hardware. The integration handles both.

The lines marked `# Adjust` are the only ones you usually change:

| Setting | Meaning | Default in the examples |
|---|---|---|
| `name`, `friendly_name` | name of the node in ESPHome and Home Assistant | `daikin-can`, `daikin-uart`, `daikin-can-uart` |
| `board` | your board; `esp32-s3-devkitc-1` fits the ATOM S3 Lite and most ESP32-S3 | `esp32-s3-devkitc-1` |
| `canbus` → `tx_pin` / `rx_pin` | pins to the CAN transceiver | `GPIO5` / `GPIO6` (ATOM S3 Lite + ATOM CAN) |
| `uart` → `tx_pin` / `rx_pin` | pins to X10A | `GPIO1` / `GPIO2` (Grove port of the ATOM S3 Lite) |
| `ref` | version of the bridge component; a release tag keeps it fixed | `main` |

Everything else – bit rate, serial settings, the `daikin_bridge:` block – must stay as it is. You may
add your own components (sensors, relays, …) at the end of the file. Do **not** declare the API
actions of the bridge yourself; the component brings them.

## 3. Prepare ESPHome

The examples read the WLAN and the keys from your `secrets.yaml` (in the ESPHome Device Builder:
*⋮ → Secrets*). Add:

```yaml
wifi_ssid: "MyWLAN"
wifi_password: "my-wlan-password"
daikin_api_key: "…"        # 32 random bytes, base64
daikin_ota_password: "…"   # any password for updates over WLAN
```

Get an API key: when you create a new device (next step), ESPHome shows one – copy it. Or create
one yourself, e.g. with `openssl rand -base64 32`. The integration takes the key from the ESPHome
integration; it asks for it only if the node is not added there.

## 4. Flash the ESP32

![Steps: example YAML, first flash over USB, updates over WLAN, Home Assistant](images/flow.svg)

**In the ESPHome Device Builder**

1. **+ New device** → enter a name (e.g. `daikin-can`) → *ESP32-S3* → skip the install.
2. Open the new device with **Edit** and replace the whole content with the chosen example. Adjust
   the lines marked `# Adjust`; keep the name you entered in step 1.
3. **Save**, then **Install**:
   - *Plug into this computer* – connect the ESP32 by USB to the computer with the browser and pick
     its port. The browser builds and flashes the firmware; the first build takes a few minutes.
   - Or *Manual download* → *Factory format* and flash the file with
     [web.esphome.io](https://web.esphome.io).
4. The ESP32 restarts and joins your WLAN. In the ESPHome Device Builder it turns *Online*.

From now on, updates go over WLAN: *Install → Wirelessly*.

> [!TIP]
> **The browser does not find the board?** Use a USB cable with data lines. Put the board into its
> download mode: on the ATOM S3 Lite hold the button on the side for about two seconds until the
> green LED lights up, on other boards hold *BOOT* while plugging in.

**On the command line** (ESPHome on your computer): put the example next to your `secrets.yaml`,
then `esphome run daikin-can-bridge.yaml`.

When compiling, ESPHome loads the component `daikin_bridge` from this repository. A message about
the previous components (`daikin_rotex_can`, `daikin_rotex_uart`) means that the file still contains
parts of them – they cannot run next to the bridge.

## 5. Connect CAN

![CAN wiring: ESP32, CAN transceiver and connector J13 of the RoCon BM1](images/can-wiring.svg)

The CAN bus of the RoCon is the system bus for room stations and mixer modules. The ESP32 joins it
like one more device.

1. **Mains off** (indoor and outdoor unit).
2. Open the indoor unit and find the board **RoCon BM1** of the controller. The 4-pole connector
   **J13** is the system bus. Its wires are named in the wiring plan of the indoor unit:
   `CAN-H`, `CAN-L`, `CAN-GND`, `CAN-VCC`.
3. Connect the transceiver:

   | Transceiver | J13 |
   |---|---|
   | `CAN H` | `CAN-H` |
   | `CAN L` | `CAN-L` |
   | `GND` | `CAN-GND` |
   | – | `CAN-VCC` stays free |

4. If a room station or a mixer module (RoCon U1, M1) is already connected to J13, connect the ESP32
   **in parallel** to the same terminals – the bus has room for both.
5. Connect the transceiver to the ESP32: `TXD` ← `GPIO5` (TX), `RXD` → `GPIO6` (RX), `VCC` and
   `GND`. With the ATOM S3 Lite and ATOM CAN this is done by plugging them together.
6. Power the ESP32 with a USB power supply (or from X10A, see below).

Use a short, twisted pair of wires. Do not add a 120 Ω termination – the bus is terminated in the
devices already; if your transceiver has a switchable resistor, leave it off.

## 6. Connect UART

![X10A with 5 and 8 pins and their wires to the ESP32](images/uart-x10a.svg)

1. **Mains off** (indoor and outdoor unit).
2. The connector **X10A** sits on the board **A1P** of the indoor unit; it is labelled on the board.
   On the HPSU, the A1P is behind the RoCon BM1 board, which has to be taken out first. X10A is under
   the black plastic cover on the left; it opens with two clips. The service manual of your unit
   shows the exact place.
3. X10A has **5 or 8 pins**, depending on the unit. Pin 1 is marked on the board.

   | Pin (5 pins) | Pin (8 pins) | X10A | ESP32 |
   |---|---|---|---|
   | 1 | 1 | 5 V | 5 V – supply (optional) |
   | 2 | 4 | TX | RX (`GPIO2`) |
   | 3 | 3 | RX | TX (`GPIO1`) |
   | 5 | 8 | GND | GND |

   The other pins stay free. TX of the unit goes to RX of the ESP32 and the other way round.

4. **Power**: three wires (TX, RX, GND) are enough if the ESP32 has its own USB power supply. The
   5 V of X10A can also power it – an HPSU compact 508 powers two ATOM S3 Lite and an ATOM CAN
   without trouble. Use **either** the 5 V pin **or** a USB supply, never both at the same time.

The serial settings (9600 baud, 8E1) are fixed in the example; the integration detects the protocol
of the unit (I or S) by itself.

## 7. Both buses on one ESP32

![ATOM S3 Lite with ATOM CAN on J13 and the Grove port on X10A](images/atom-both-buses.svg)

With the example `daikin-can-uart-bridge.yaml`, one ATOM S3 Lite with the ATOM CAN serves both
buses: the ATOM CAN goes to J13 (section 5), the Grove port to X10A (section 6). Both buses run
independently; each has its own buffer and its own timing.

## 8. Add to Home Assistant

1. Home Assistant finds the new node and offers it in the **ESPHome** integration (*Settings →
   Devices & services*). Add it there: the integration then takes the API key from it.
2. *Add integration → Daikin Heat Pump Control*. The integration lists the ESPHome nodes it finds;
   choose the node for **CAN** and for **UART** (the same node for both if it serves both buses).
   A node can also be entered by host, port and API key.
3. With UART: choose your **outdoor unit**. The protocol stays on *automatic*.
4. Under *Configure → Buses and polling → Devices* you can also choose your **indoor unit**.

The values appear within a minute; the panel *Heat pump* shows the schematic.

## 9. Check that it works

The integration creates a device per ESP32 (*Daikin Bridge …*) with diagnostic entities:

| Entity | Good value |
|---|---|
| Connection | connected |
| Wi-Fi signal | better than −75 dBm |
| CAN bus state | *Error active* (this is normal operation) |
| CAN transmit errors, CAN receive errors, CAN bus off | 0, or rising only now and then |
| CAN / UART buffer overflows | 0 |
| Bridge version | the version of the current example |

Then look at the values of the devices *Daikin CAN* and *Daikin UART* – a flow temperature and an
outdoor temperature that match the display of the unit are a good sign. *Download diagnostics* on
the integration shows the last frames of each bus.

## 10. Troubleshooting

| Problem | What to check |
|---|---|
| Browser finds no board | USB cable with data lines, download mode (section 4), Chrome or Edge |
| Node stays offline | WLAN name and password in `secrets.yaml`, signal at the place of the heat pump |
| Repair issue *Update the bridge firmware* | The node runs an older bridge firmware: flash the current example |
| No CAN values, CAN bus state *Bus off* | `CAN-H` and `CAN-L` swapped, `CAN-GND` missing, wrong `tx_pin` / `rx_pin` |
| No CAN values, no errors | ESP32 not on J13 (wrong connector), transceiver without power |
| No UART values | TX and RX swapped, GND missing, 5 V level without level shifter; set the protocol (I or S) in the options if detection fails |
| UART values partly *unavailable* | Normal for registers your outdoor unit does not have; check that the right outdoor unit is selected |
| Values only update, nothing can be written | Another Home Assistant instance is the master of the bridge; press *Become master* in the panel |
| Compiling stops with a message about previous components | Remove `daikin_rotex_can:` / `daikin_rotex_uart:` and their `external_components` entry |
