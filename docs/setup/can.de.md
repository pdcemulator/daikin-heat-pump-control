[English](can.md) | **Deutsch** | [Italiano](can.it.md) | [Français](can.fr.md)

# CAN-Bridge

Ein ESP32 mit CAN-Transceiver am Systembus **J13** des RoCon-Reglers. Er liest die Werte der
Wärmepumpe und schreibt Einstellungen. Das ist der übliche Einstieg; die
[UART-Bridge](uart.de.md) kann später dazukommen.

[← Überblick und Grundlagen](README.de.md)

> [!WARNING]
> **Innen- und Außengerät vom Netz trennen, bevor du das Gerät öffnest.**

## 1. Hardware

| Erprobt und einfach | Geht auch |
|---|---|
| [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) + [ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) – zusammenstecken, kein Löten | [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U) + [Unit Mini CAN](https://docs.m5stack.com/en/unit/Unit-Mini%20CAN); jeder ESP32 mit CAN bei 20 kbit/s (z. B. ESP32-S3) + ein 3,3-V-Transceiver wie der SN65HVD230 |

Dazu ein USB-C-Kabel mit Datenleitungen, eine kurze verdrillte Doppelader und ein USB-Netzteil. Die
[ESPHome-Tabelle](https://esphome.io/components/canbus/esp32_can) zeigt die CAN-Bitraten der
ESP32-Varianten.

## 2. Beispiel

[`examples/daikin-can-bridge.yaml`](../../examples/daikin-can-bridge.yaml). Die mit `# Adjust`
markierten Zeilen anpassen:

| Einstellung | Vorgabe | Ändern, wenn |
|---|---|---|
| `name`, `friendly_name` | `daikin-can` | du einen anderen Namen willst |
| `board` | `esp32-s3-devkitc-1` | dein Board kein ESP32-S3 ist |
| `canbus` → `tx_pin` / `rx_pin` | `GPIO5` / `GPIO6` (ATOM S3 Lite + ATOM CAN) | dein Transceiver an anderen Pins hängt |

## 3. Flashen

`secrets.yaml` einmal vorbereiten und das Beispiel flashen, wie unter
[Grundlagen → ESP32 flashen](README.de.md#esp32-flashen) beschrieben.

## 4. Anschließen

![CAN-Verkabelung: ESP32, CAN-Transceiver und Anschluss J13 der RoCon BM1](images/can-wiring.svg)

1. **Netz aus** (Innen- und Außengerät).
2. Das Innengerät öffnen und die Platine **RoCon BM1** des Reglers suchen. Der 4-polige Anschluss
   **J13** ist der Systembus. Seine Adern stehen im Anschlussplan des Innengeräts:
   `CAN-H`, `CAN-L`, `CAN-GND`, `CAN-VCC`.
3. Den Transceiver anschließen:

   | Transceiver | J13 |
   |---|---|
   | `CAN H` | `CAN-H` |
   | `CAN L` | `CAN-L` |
   | `GND` | `CAN-GND` |
   | – | `CAN-VCC` bleibt frei |

   `CAN-H` und `CAN-L` müssen miteinander **verdrillt** sein (eine verdrillte Doppelader, z. B. aus
   einem Netzwerk- oder Telefonkabel), auf der ganzen Länge bis J13.

4. Eine Raumstation oder ein Mischermodul (RoCon U1, M1) an J13 bleibt; den ESP32 **parallel** an
   dieselben Klemmen hängen.
5. Transceiver an den ESP32: `TXD` ← `GPIO5` (TX), `RXD` → `GPIO6` (RX), `VCC` und `GND`. Bei
   ATOM S3 Lite und ATOM CAN erledigt das das Zusammenstecken.
6. Den ESP32 über ein USB-Netzteil versorgen.

Das Kabel kurz halten. Keinen 120-Ω-Abschluss einbauen – der Bus ist in den
Geräten schon abgeschlossen; hat dein Transceiver einen zuschaltbaren Widerstand, bleibt er aus.

## 5. In Home Assistant einbinden

Wie unter [Grundlagen → In Home Assistant einbinden](README.de.md#in-home-assistant-einbinden): den
Knoten in der ESPHome-Integration hinzufügen, dann *Integration hinzufügen → Daikin Heat Pump
Control* und ihn für den **CAN-Bus** wählen. Den UART-Bus leer lassen, solange du keine UART-Bridge
hast.

Die Werte erscheinen innerhalb einer Minute; das Panel *Wärmepumpe* zeigt das Schema.

## 6. Prüfen

Zusätzlich zu den [Prüfungen der Bridge](README.de.md#bridge-prüfen):

| Entity von *Daikin Bridge …* | Guter Wert |
|---|---|
| CAN-Busstatus | *Fehler aktiv* (das ist der normale Betrieb) |
| CAN-Sendefehler, CAN-Empfangsfehler, CAN Bus-Off | 0 oder nur ab und zu steigend |

Vorlauf- und Außentemperatur am Gerät *Daikin CAN* sollten zur Anzeige der Anlage passen.

## 7. Fehlersuche

| Problem | Was prüfen |
|---|---|
| Keine CAN-Werte, CAN-Busstatus *Bus aus* | `CAN-H` und `CAN-L` vertauscht, `CAN-GND` fehlt, falsche `tx_pin` / `rx_pin` |
| Keine CAN-Werte, keine Fehler | ESP32 nicht an J13 (falscher Anschluss), Transceiver ohne Spannung |
| Weiteres: | [Allgemeine Fehlersuche](README.de.md#allgemeine-fehlersuche) |

## Weiter

Du willst auch die Werte des Kältekreises? Dann die [UART-Bridge](uart.de.md) dazunehmen.
