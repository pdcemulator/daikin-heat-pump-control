**English** | [Deutsch](can.de.md) | [Italiano](can.it.md) | [Français](can.fr.md)

# CAN bridge

An ESP32 with a CAN transceiver at the system bus **J13** of the RoCon controller. It reads the
values of the heat pump and writes settings. This is the usual start; the
[UART bridge](uart.md) can follow later.

[← Overview and basics](README.md)

> [!WARNING]
> **Disconnect the indoor and the outdoor unit from the mains before you open the unit.**

## 1. Hardware

| Tried and simple | Also works |
|---|---|
| [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) + [ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) – plug together, no soldering | [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U) + [Unit Mini CAN](https://docs.m5stack.com/en/unit/Unit-Mini%20CAN); any ESP32 with 20 kbit/s CAN (e.g. ESP32-S3) + a 3.3 V transceiver such as the SN65HVD230 |

Plus a USB-C cable that carries data, a short twisted pair of wires and a USB power supply. The
[ESPHome table](https://esphome.io/components/canbus/esp32_can) lists the CAN bit rates of the ESP32
variants.

## 2. Example

[`examples/daikin-can-bridge.yaml`](../../examples/daikin-can-bridge.yaml). Adjust the lines marked
`# Adjust`:

| Setting | Default | Change when |
|---|---|---|
| `name`, `friendly_name` | `daikin-can` | you want another name |
| `board` | `esp32-s3-devkitc-1` | your board is not an ESP32-S3 |
| `canbus` → `tx_pin` / `rx_pin` | `GPIO5` / `GPIO6` (ATOM S3 Lite + ATOM CAN) | your transceiver is on other pins |

## 3. Flash

Prepare `secrets.yaml` once and flash the example as described in
[Basics → Flash the ESP32](README.md#flash-the-esp32).

## 4. Connect

![CAN wiring: ESP32, CAN transceiver and connector J13 of the RoCon BM1](images/can-wiring.svg)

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

   `CAN-H` and `CAN-L` must be **twisted** around each other (a twisted pair, e.g. from a network
   or telephone cable), along the whole length up to J13.

4. A room station or mixer module (RoCon U1, M1) on J13 stays; connect the ESP32 **in parallel** to
   the same terminals.
5. Transceiver to ESP32: `TXD` ← `GPIO5` (TX), `RXD` → `GPIO6` (RX), `VCC` and `GND`. With the ATOM
   S3 Lite and ATOM CAN this is done by plugging them together.
6. Power the ESP32 with a USB power supply.

Keep the cable short. Do not add a 120 Ω termination – the bus is terminated in the
devices already; if your transceiver has a switchable resistor, leave it off.

## 5. Add to Home Assistant

As in [Basics → Add to Home Assistant](README.md#add-to-home-assistant): add the node in the ESPHome
integration, then *Add integration → Daikin Heat Pump Control* and choose it for the **CAN bus**.
Leave the UART bus empty if you have no UART bridge yet.

The values appear within a minute; the panel *Heat pump* shows the schematic.

## 6. Check

Besides the [checks of the bridge](README.md#check-the-bridge):

| Entity of *Daikin Bridge …* | Good value |
|---|---|
| CAN bus state | *Error active* (this is normal operation) |
| CAN transmit errors, CAN receive errors, CAN bus off | 0, or rising only now and then |

The flow and outdoor temperature of the device *Daikin CAN* should match the display of the unit.

## 7. Troubleshooting

| Problem | What to check |
|---|---|
| No CAN values, CAN bus state *Bus off* | `CAN-H` and `CAN-L` swapped, `CAN-GND` missing, wrong `tx_pin` / `rx_pin` |
| No CAN values, no errors | ESP32 not on J13 (wrong connector), transceiver without power |
| More: | [General troubleshooting](README.md#general-troubleshooting) |

## Next

Want the values of the refrigerant circuit as well? Add the [UART bridge](uart.md).
