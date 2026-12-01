[English](can-uart.md) | **Deutsch** | [Italiano](can-uart.it.md) | [Français](can-uart.fr.md)

# CAN + UART auf einem ESP32

Ein ESP32 bedient beide Busse: den CAN-Transceiver an **J13**, die serielle Schnittstelle an
**X10A**. Gut, wenn beide Anschlüsse nah beieinander liegen oder du Hardware sparen willst. Die Busse
laufen unabhängig voneinander, jeder mit eigenem Puffer und eigener Zeitsteuerung.

[← Überblick und Grundlagen](README.de.md)

> [!WARNING]
> **Innen- und Außengerät vom Netz trennen, bevor du das Gerät öffnest.**

![ATOM S3 Lite mit ATOM CAN an J13 und dem Grove-Anschluss an X10A](images/atom-both-buses.svg)

## 1. Hardware

Ein [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) mit
[ATOM CAN](https://docs.m5stack.com/en/atom/atom_can): das ATOM CAN für J13, der Grove-Anschluss für
X10A. Andere ESP32-Boards gehen wie in den Hardware-Abschnitten von [CAN](can.de.md#1-hardware) und
[UART](uart.de.md#1-hardware) beschrieben.

## 2. Beispiel

[`examples/daikin-can-uart-bridge.yaml`](../../examples/daikin-can-uart-bridge.yaml). Die mit
`# Adjust` markierten Zeilen anpassen:

| Einstellung | Vorgabe |
|---|---|
| `name`, `friendly_name` | `daikin-can-uart` |
| `board` | `esp32-s3-devkitc-1` |
| `canbus` → `tx_pin` / `rx_pin` | `GPIO5` / `GPIO6` (ATOM CAN) |
| `uart` → `tx_pin` / `rx_pin` | `GPIO1` / `GPIO2` (Grove-Anschluss) |

## 3. Flashen

Wie unter [Grundlagen → ESP32 flashen](README.de.md#esp32-flashen) beschrieben.

## 4. Anschließen

1. **Netz aus** (Innen- und Außengerät).
2. ATOM CAN an **J13**: wie unter [CAN → Anschließen](can.de.md#4-anschließen).
3. Grove-Anschluss an **X10A**: wie unter [UART → Anschließen](uart.de.md#4-anschließen).
4. Versorgung: über die 5 V von X10A **oder** per USB, nicht beides.

## 5. In Home Assistant einbinden

Den Knoten in der ESPHome-Integration hinzufügen, dann *Integration hinzufügen → Daikin Heat Pump
Control* und **denselben Knoten** für CAN-Bus und UART-Bus wählen (er ist für beide vorausgewählt).
Dein Außengerät und, wenn es in der Liste steht, dein Innengerät wählen.

Du hast bisher zwei ESP32 und stellst auf einen um? *⋮ → Neu konfigurieren → ESPHome-Geräte
durchsuchen* und den neuen Knoten beiden Bussen zuweisen.

## 6. Prüfen und Fehlersuche

Siehe [CAN → Prüfen](can.de.md#6-prüfen), [UART → Prüfen](uart.de.md#6-prüfen) und
[Allgemeine Fehlersuche](README.de.md#allgemeine-fehlersuche).
