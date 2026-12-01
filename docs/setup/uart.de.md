[English](uart.md) | **Deutsch** | [Italiano](uart.it.md) | [Français](uart.fr.md)

# UART-Bridge

Ein ESP32 an der seriellen Schnittstelle **X10A** des Innengeräts. Er liest die Werte des
Kältekreises und des Außengeräts (Verdichter, Lüfter, Expansionsventil, Drücke, Unterkühlung,
Überhitzung). Meist kommt er zusätzlich zur [CAN-Bridge](can.de.md); er funktioniert aber auch allein.

[← Überblick und Grundlagen](README.de.md)

> [!WARNING]
> **Innen- und Außengerät vom Netz trennen, bevor du das Gerät öffnest.**

## 1. Hardware

| Erprobt und einfach | Geht auch |
|---|---|
| [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) oder [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U), verbunden über den Grove-Anschluss | ein anderer ESP32 **mit Pegelwandler** 3,3 V ↔ 5 V |

Dazu ein USB-C-Kabel mit Datenleitungen und vier Leitungen.

> [!NOTE]
> X10A arbeitet mit **5-V-Signalen**. ATOM S3 Lite und AtomS3U laufen dort seit Jahren ohne
> Pegelwandler; bei anderen Boards einen Pegelwandler verwenden, sonst kann der Eingang des ESP32
> Schaden nehmen.

## 2. Beispiel

[`examples/daikin-uart-bridge.yaml`](../../examples/daikin-uart-bridge.yaml). Die mit `# Adjust`
markierten Zeilen anpassen:

| Einstellung | Vorgabe | Ändern, wenn |
|---|---|---|
| `name`, `friendly_name` | `daikin-uart` | du einen anderen Namen willst |
| `board` | `esp32-s3-devkitc-1` | dein Board kein ESP32-S3 ist |
| `uart` → `tx_pin` / `rx_pin` | `GPIO1` / `GPIO2` (Grove-Anschluss des ATOM S3 Lite) | du andere Pins nutzt |

Die seriellen Einstellungen (9600 Baud, 8E1) stehen fest; das Protokoll des Geräts (I oder S)
nimmt die Integration vom Innengerät oder erkennt es selbst.

## 3. Flashen

Das Beispiel flashen, wie unter [Grundlagen → ESP32 flashen](README.de.md#esp32-flashen)
beschrieben. Hast du die CAN-Bridge schon eingerichtet, ist `secrets.yaml` bereits fertig.

## 4. Anschließen

![X10A mit 5 und 8 Pins und ihre Leitungen zum ESP32](images/uart-x10a.svg)

1. **Netz aus** (Innen- und Außengerät).
2. Der Anschluss **X10A** sitzt auf der Platine **A1P** des Innengeräts und ist auf der Platine
   beschriftet. Bei der HPSU liegt die A1P hinter der Platine RoCon BM1, die vorher ausgebaut werden
   muss. X10A befindet sich unter der schwarzen Kunststoffabdeckung links; sie lässt sich mit zwei
   Clips lösen. Die genaue Lage zeigt die Wartungsanleitung deines Geräts.
3. X10A hat je nach Gerät **5 oder 8 Pins**. Pin 1 ist auf der Platine markiert.

   | Pin (5 Pins) | Pin (8 Pins) | X10A | ESP32 |
   |---|---|---|---|
   | 1 | 1 | 5 V | 5 V – Versorgung (optional) |
   | 2 | 4 | TX | RX (`GPIO2`) |
   | 3 | 3 | RX | TX (`GPIO1`) |
   | 5 | 8 | GND | GND |

   Die übrigen Pins bleiben frei. TX des Geräts geht an RX des ESP32 und umgekehrt.

4. **Versorgung**: Drei Leitungen (TX, RX, GND) reichen, wenn der ESP32 ein eigenes USB-Netzteil hat.
   Die 5 V von X10A können ihn auch versorgen – eine HPSU compact 508 versorgt zwei ATOM S3 Lite und
   ein ATOM CAN problemlos. **Entweder** den 5-V-Pin **oder** ein USB-Netzteil verwenden, nie beides
   gleichzeitig.

## 5. In Home Assistant einbinden

Den Knoten in der ESPHome-Integration hinzufügen (siehe
[Grundlagen](README.de.md#in-home-assistant-einbinden)). Dann:

- **CAN läuft schon:** an der Integration *⋮ → Neu konfigurieren → ESPHome-Geräte durchsuchen*, den
  neuen Knoten für den **UART-Bus** wählen und den CAN-Bus lassen, wie er ist.
- **Nur UART:** *Integration hinzufügen → Daikin Heat Pump Control* und den Knoten für den
  **UART-Bus** wählen.

Danach dein **Außengerät** und, wenn es in der Liste steht, dein **Innengerät** wählen; das
Protokoll kommt vom Innengerät oder wird automatisch erkannt. Beides lässt sich später unter
*Konfigurieren → Bus und Abfrage → Geräte* ändern.

## 6. Prüfen

Zusätzlich zu den [Prüfungen der Bridge](README.de.md#bridge-prüfen): Das Gerät *Daikin UART* zeigt
innerhalb einer Minute Verdichterdrehzahl, Lüfter, Außentemperatur und Kältemitteldruck. Werte, die
das gewählte Außengerät nicht bietet, werden nicht angelegt oder bleiben *nicht verfügbar*.

## 7. Fehlersuche

| Problem | Was prüfen |
|---|---|
| Keine UART-Werte | TX und RX vertauscht, GND fehlt, 5-V-Pegel ohne Pegelwandler; klappt die Erkennung nicht, das Protokoll (I oder S) in den Optionen unter *Protokoll (Fehlersuche)* erzwingen |
| UART-Werte teils *nicht verfügbar* | Normal für Register, die dein Außengerät nicht hat; prüfen, ob das richtige Außengerät gewählt ist |
| Weiteres: | [Allgemeine Fehlersuche](README.de.md#allgemeine-fehlersuche) |
