**English** | [Deutsch](uart.de.md) | [Italiano](uart.it.md) | [Français](uart.fr.md)

# UART bridge

An ESP32 at the serial connector **X10A** of the indoor unit. It reads the values of the
refrigerant circuit and the outdoor unit (compressor, fan, expansion valve, pressures, subcooling,
superheat). Usually it comes in addition to the [CAN bridge](can.md); it also works on its own.

[← Overview and basics](README.md)

> [!WARNING]
> **Disconnect the indoor and the outdoor unit from the mains before you open the unit.**

## 1. Hardware

| Tried and simple | Also works |
|---|---|
| [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) or [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U), wired to the Grove port | another ESP32 **with a level shifter** 3.3 V ↔ 5 V |

Plus a USB-C cable that carries data and four wires.

> [!NOTE]
> X10A works with **5 V signals**. The ATOM S3 Lite and AtomS3U have been used on it without a level
> shifter for years; with other boards use a level shifter, otherwise the input of the ESP32 can be
> damaged.

## 2. Example

[`examples/daikin-uart-bridge.yaml`](../../examples/daikin-uart-bridge.yaml). Adjust the lines
marked `# Adjust`:

| Setting | Default | Change when |
|---|---|---|
| `name`, `friendly_name` | `daikin-uart` | you want another name |
| `board` | `esp32-s3-devkitc-1` | your board is not an ESP32-S3 |
| `uart` → `tx_pin` / `rx_pin` | `GPIO1` / `GPIO2` (Grove port of the ATOM S3 Lite) | you use other pins |

The serial settings (9600 baud, 8E1) are fixed; the integration takes the protocol of the unit
(I or S) from the indoor unit or detects it by itself.

## 3. Flash

Flash the example as described in [Basics → Flash the ESP32](README.md#flash-the-esp32). If you
already set up the CAN bridge, `secrets.yaml` is ready.

## 4. Connect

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

## 5. Add to Home Assistant

Add the node in the ESPHome integration (see [Basics](README.md#add-to-home-assistant)). Then:

- **CAN already runs:** on the integration *⋮ → Reconfigure → Search the ESPHome devices*, choose the
  new node for the **UART bus** and keep the CAN bus as it is.
- **UART only:** *Add integration → Daikin Heat Pump Control* and choose the node for the
  **UART bus**.

Then choose your **outdoor unit** and, if it is in the list, your **indoor unit**; the protocol
comes from the indoor unit or is detected automatically. Both can be changed later under *Configure
→ Buses and polling → Devices*.

## 6. Check

Besides the [checks of the bridge](README.md#check-the-bridge): the device *Daikin UART* shows
compressor speed, fan, outdoor temperature and refrigerant pressure within a minute. Values the
selected outdoor unit does not offer are not created or stay *unavailable*.

## 7. Troubleshooting

| Problem | What to check |
|---|---|
| No UART values | TX and RX swapped, GND missing, 5 V level without level shifter; if the detection fails, force the protocol (I or S) in the options under *Protocol (troubleshooting)* |
| UART values partly *unavailable* | Normal for registers your outdoor unit does not have; check that the right outdoor unit is selected |
| More: | [General troubleshooting](README.md#general-troubleshooting) |
