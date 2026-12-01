**English** | [Deutsch](can-uart.de.md) | [Italiano](can-uart.it.md) | [Français](can-uart.fr.md)

# CAN + UART on one ESP32

One ESP32 serves both buses: the CAN transceiver at **J13**, the serial port at **X10A**. Good when
both connectors are close together or you want less hardware. Both buses run independently, each
with its own buffer and timing.

[← Overview and basics](README.md)

> [!WARNING]
> **Disconnect the indoor and the outdoor unit from the mains before you open the unit.**

![ATOM S3 Lite with ATOM CAN on J13 and the Grove port on X10A](images/atom-both-buses.svg)

## 1. Hardware

An [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) with the
[ATOM CAN](https://docs.m5stack.com/en/atom/atom_can): the ATOM CAN for J13, the Grove port for
X10A. Other ESP32 boards work as described in the hardware sections of [CAN](can.md#1-hardware) and
[UART](uart.md#1-hardware).

## 2. Example

[`examples/daikin-can-uart-bridge.yaml`](../../examples/daikin-can-uart-bridge.yaml). Adjust the
lines marked `# Adjust`:

| Setting | Default |
|---|---|
| `name`, `friendly_name` | `daikin-can-uart` |
| `board` | `esp32-s3-devkitc-1` |
| `canbus` → `tx_pin` / `rx_pin` | `GPIO5` / `GPIO6` (ATOM CAN) |
| `uart` → `tx_pin` / `rx_pin` | `GPIO1` / `GPIO2` (Grove port) |

## 3. Flash

As described in [Basics → Flash the ESP32](README.md#flash-the-esp32).

## 4. Connect

1. **Mains off** (indoor and outdoor unit).
2. ATOM CAN to **J13**: as in [CAN → Connect](can.md#4-connect).
3. Grove port to **X10A**: as in [UART → Connect](uart.md#4-connect).
4. Power: from the 5 V of X10A **or** by USB, not both.

## 5. Add to Home Assistant

Add the node in the ESPHome integration, then *Add integration → Daikin Heat Pump Control* and
choose the **same node** for the CAN bus and the UART bus (it is preselected for both). Choose your
outdoor unit and, if it is in the list, your indoor unit.

Already running two ESP32 boards and switching to one? *⋮ → Reconfigure → Search the ESPHome
devices* and assign the new node to both buses.

## 6. Check and troubleshooting

See [CAN → Check](can.md#6-check), [UART → Check](uart.md#6-check) and
[General troubleshooting](README.md#general-troubleshooting).
