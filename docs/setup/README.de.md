[English](README.md) | **Deutsch** | [Italiano](README.it.md) | [Français](README.fr.md)

# Bridge einrichten (ESP32)

Die Integration spricht über einen oder zwei ESP32 mit der Wärmepumpe. Darauf läuft eine kleine
ESPHome-Firmware, die **Bridge**: Sie reicht die Frames des CAN-Busses und der seriellen
Schnittstelle (UART) an Home Assistant weiter und zurück. Die ganze Logik steckt in Home Assistant,
deshalb muss die Firmware nur selten neu geflasht werden.

![Überblick: Home Assistant, die ESP32-Bridges und die Anschlüsse des Innengeräts](images/overview.svg)

| Bus | Anschluss | Was er liefert |
|---|---|---|
| **CAN** | `J13` auf der Platine RoCon BM1 | Werte und Einstellungen des RoCon-Reglers – lesen **und** schreiben |
| **UART** | `X10A` auf der Platine A1P | Werte des Kältekreises und des Außengeräts – nur lesen |

Du kannst einen Bus nutzen oder beide. Beide Busse passen auch auf einen einzigen ESP32.

> [!WARNING]
> **Innen- und Außengerät vom Netz trennen, bevor du das Gerät öffnest.** Arbeiten an der
> Wärmepumpe erfolgen auf eigene Verantwortung; Garantie und Herstellersupport können erlöschen.
> Niemand aus diesem Projekt übernimmt eine Haftung für Schäden.

> [!TIP]
> **Du nutzt noch die bisherigen ESPHome-Komponenten?** Dann folge der
> [Migrationsanleitung](../migration.de.md) – sie übernimmt den Verlauf deiner Entities. Die
> Verkabelung bleibt, wie sie ist.

## Inhalt

1. [Was du brauchst](#1-was-du-brauchst)
2. [Beispiel wählen](#2-beispiel-wählen)
3. [ESPHome vorbereiten](#3-esphome-vorbereiten)
4. [ESP32 flashen](#4-esp32-flashen)
5. [CAN anschließen](#5-can-anschließen)
6. [UART anschließen](#6-uart-anschließen)
7. [Beide Busse auf einem ESP32](#7-beide-busse-auf-einem-esp32)
8. [In Home Assistant einbinden](#8-in-home-assistant-einbinden)
9. [Prüfen, ob alles läuft](#9-prüfen-ob-alles-läuft)
10. [Fehlersuche](#10-fehlersuche)

## 1. Was du brauchst

**Software**

- Home Assistant 2026.11 oder neuer mit installierter Integration *Daikin Heat Pump Control*
  (siehe [README](../../README.de.md#installation)).
- Den **ESPHome Device Builder** (App in Home Assistant oder ESPHome auf deinem Rechner),
  Version 2026.11 oder neuer.
- Für das erste Flashen: Google Chrome oder Microsoft Edge (Firefox und Safari können nicht mit
  USB-Geräten sprechen).

**Hardware**

| Für | Erprobt und einfach | Geht auch |
|---|---|---|
| CAN | [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) + [ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) – zusammenstecken, kein Löten | [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U) + [Unit Mini CAN](https://docs.m5stack.com/en/unit/Unit-Mini%20CAN); jeder ESP32 mit CAN bei 20 kbit/s (z. B. ESP32-S3) + ein 3,3-V-Transceiver wie der SN65HVD230 |
| UART | ATOM S3 Lite oder AtomS3U am Grove-Anschluss | ein anderer ESP32 **mit Pegelwandler** 3,3 V ↔ 5 V |
| Beide | ein ATOM S3 Lite + ATOM CAN (UART am Grove-Anschluss) | – |

Dazu: ein USB-C-Kabel mit Datenleitungen, ein paar Leitungen (für CAN verdrillt) und ein
USB-Netzteil, falls der ESP32 nicht von der Wärmepumpe versorgt wird.

> [!NOTE]
> Die Schnittstelle X10A arbeitet mit **5-V-Signalen**. ATOM S3 Lite und AtomS3U laufen dort seit
> Jahren ohne Pegelwandler; bei anderen Boards einen Pegelwandler verwenden, sonst kann der Eingang
> des ESP32 Schaden nehmen.

Der ESP32 muss CAN mit 20 kbit/s können; die
[ESPHome-Tabelle](https://esphome.io/components/canbus/esp32_can) zeigt die Bitraten der
ESP32-Varianten.

## 2. Beispiel wählen

Im Ordner [`examples/`](../../examples) liegt für jeden Aufbau eine vollständige Konfiguration:

| Beispiel | Für |
|---|---|
| [`daikin-can-bridge.yaml`](../../examples/daikin-can-bridge.yaml) | einen ESP32 am CAN |
| [`daikin-uart-bridge.yaml`](../../examples/daikin-uart-bridge.yaml) | einen ESP32 am UART |
| [`daikin-can-uart-bridge.yaml`](../../examples/daikin-can-uart-bridge.yaml) | einen ESP32 an beiden Bussen |

Zwei ESP32 (einer je Bus) bieten sich an, wenn J13 und X10A weit auseinanderliegen oder die Busse
unabhängig bleiben sollen; ein ESP32 für beide spart Hardware. Die Integration kann beides.

Ändern musst du in der Regel nur die mit `# Adjust` markierten Zeilen:

| Einstellung | Bedeutung | Vorgabe in den Beispielen |
|---|---|---|
| `name`, `friendly_name` | Name des Knotens in ESPHome und Home Assistant | `daikin-can`, `daikin-uart`, `daikin-can-uart` |
| `board` | dein Board; `esp32-s3-devkitc-1` passt für den ATOM S3 Lite und die meisten ESP32-S3 | `esp32-s3-devkitc-1` |
| `canbus` → `tx_pin` / `rx_pin` | Pins zum CAN-Transceiver | `GPIO5` / `GPIO6` (ATOM S3 Lite + ATOM CAN) |
| `uart` → `tx_pin` / `rx_pin` | Pins zu X10A | `GPIO1` / `GPIO2` (Grove-Anschluss des ATOM S3 Lite) |
| `ref` | Version der Bridge-Komponente; ein Release-Tag hält sie fest | `main` |

Alles andere – Bitrate, serielle Einstellungen, der Block `daikin_bridge:` – bleibt, wie es ist.
Eigene Komponenten (Sensoren, Relais, …) darfst du am Ende der Datei ergänzen. Die API-Aktionen der
Bridge bitte **nicht** selbst anlegen; die bringt die Komponente mit.

## 3. ESPHome vorbereiten

Die Beispiele lesen WLAN und Schlüssel aus deiner `secrets.yaml` (im ESPHome Device Builder:
*⋮ → Secrets*). Ergänze:

```yaml
wifi_ssid: "MeinWLAN"
wifi_password: "mein-wlan-passwort"
daikin_api_key: "…"        # 32 zufällige Bytes, base64
daikin_ota_password: "…"   # beliebiges Passwort für Updates über WLAN
```

Einen API-Schlüssel bekommst du, wenn du im nächsten Schritt ein neues Gerät anlegst: ESPHome zeigt
dann einen an – kopieren. Oder selbst erzeugen, z. B. mit `openssl rand -base64 32`. Die Integration
übernimmt den Schlüssel aus der ESPHome-Integration; sie fragt nur danach, wenn der Knoten dort nicht
hinzugefügt ist.

## 4. ESP32 flashen

![Ablauf: Beispiel-YAML, erstes Flashen per USB, Updates über WLAN, Home Assistant](images/flow.svg)

**Im ESPHome Device Builder**

1. **+ New device** → Namen eingeben (z. B. `daikin-can`) → *ESP32-S3* → Installation überspringen.
2. Das neue Gerät mit **Edit** öffnen und den ganzen Inhalt durch das gewählte Beispiel ersetzen.
   Die mit `# Adjust` markierten Zeilen anpassen; den Namen aus Schritt 1 beibehalten.
3. **Save**, dann **Install**:
   - *Plug into this computer* – den ESP32 per USB an den Rechner mit dem Browser anschließen und
     seinen Port wählen. Der Browser baut und flasht die Firmware; der erste Build dauert ein paar
     Minuten.
   - Oder *Manual download* → *Factory format* und die Datei mit
     [web.esphome.io](https://web.esphome.io) flashen.
4. Der ESP32 startet neu und verbindet sich mit deinem WLAN. Im ESPHome Device Builder steht er dann
   auf *Online*.

Ab jetzt laufen Updates über WLAN: *Install → Wirelessly*.

> [!TIP]
> **Der Browser findet das Board nicht?** Ein USB-Kabel mit Datenleitungen verwenden. Das Board in
> den Download-Modus bringen: beim ATOM S3 Lite die Taste an der Seite etwa zwei Sekunden halten, bis
> die grüne LED leuchtet; bei anderen Boards *BOOT* beim Einstecken gedrückt halten.

**Auf der Kommandozeile** (ESPHome auf deinem Rechner): das Beispiel neben deine `secrets.yaml` legen,
dann `esphome run daikin-can-bridge.yaml`.

Beim Kompilieren lädt ESPHome die Komponente `daikin_bridge` aus diesem Repository. Eine Meldung zu
den bisherigen Komponenten (`daikin_rotex_can`, `daikin_rotex_uart`) heißt: Die Datei enthält noch
Teile davon – die laufen nicht neben der Bridge.

## 5. CAN anschließen

![CAN-Verkabelung: ESP32, CAN-Transceiver und Anschluss J13 der RoCon BM1](images/can-wiring.svg)

Der CAN-Bus der RoCon ist der Systembus für Raumstationen und Mischermodule. Der ESP32 hängt sich
daran wie ein weiteres Gerät.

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

4. Ist an J13 schon eine Raumstation oder ein Mischermodul (RoCon U1, M1) angeschlossen, den ESP32
   **parallel** an dieselben Klemmen hängen – der Bus hat Platz für beide.
5. Den Transceiver mit dem ESP32 verbinden: `TXD` ← `GPIO5` (TX), `RXD` → `GPIO6` (RX), `VCC` und
   `GND`. Bei ATOM S3 Lite und ATOM CAN erledigt das das Zusammenstecken.
6. Den ESP32 über ein USB-Netzteil versorgen (oder über X10A, siehe unten).

Eine kurze, verdrillte Doppelader verwenden. Keinen 120-Ω-Abschluss einbauen – der Bus ist in den
Geräten schon abgeschlossen; hat dein Transceiver einen zuschaltbaren Widerstand, bleibt er aus.

## 6. UART anschließen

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

Die seriellen Einstellungen (9600 Baud, 8E1) stehen fest im Beispiel; das Protokoll des Geräts
(I oder S) erkennt die Integration selbst.

## 7. Beide Busse auf einem ESP32

![ATOM S3 Lite mit ATOM CAN an J13 und dem Grove-Anschluss an X10A](images/atom-both-buses.svg)

Mit dem Beispiel `daikin-can-uart-bridge.yaml` bedient ein ATOM S3 Lite mit ATOM CAN beide Busse:
das ATOM CAN geht an J13 (Abschnitt 5), der Grove-Anschluss an X10A (Abschnitt 6). Die Busse laufen
unabhängig voneinander, jeder mit eigenem Puffer und eigener Zeitsteuerung.

## 8. In Home Assistant einbinden

1. Home Assistant findet den neuen Knoten und bietet ihn in der Integration **ESPHome** an
   (*Einstellungen → Geräte & Dienste*). Dort hinzufügen: Die Integration übernimmt dann den
   API-Schlüssel daraus.
2. *Integration hinzufügen → Daikin Heat Pump Control*. Die Integration listet die gefundenen
   ESPHome-Knoten; den Knoten für **CAN** und für **UART** wählen (derselbe für beide, wenn er beide
   Busse bedient). Ein Knoten lässt sich auch über Host, Port und API-Schlüssel eintragen.
3. Mit UART: dein **Außengerät** wählen. Das Protokoll bleibt auf *automatisch*.
4. Unter *Konfigurieren → Bus und Abfrage → Geräte* kannst du zusätzlich dein **Innengerät** wählen.

Die Werte erscheinen innerhalb einer Minute; das Panel *Wärmepumpe* zeigt das Schema.

## 9. Prüfen, ob alles läuft

Die Integration legt je ESP32 ein Gerät an (*Daikin Bridge …*) mit Diagnose-Entities:

| Entity | Guter Wert |
|---|---|
| Verbindung | verbunden |
| WLAN-Signal | besser als −75 dBm |
| CAN-Busstatus | *Fehler aktiv* (das ist der normale Betrieb) |
| CAN-Sendefehler, CAN-Empfangsfehler, CAN Bus-Off | 0 oder nur ab und zu steigend |
| CAN- / UART-Pufferüberläufe | 0 |
| Bridge-Version | die Version des aktuellen Beispiels |

Danach die Werte der Geräte *Daikin CAN* und *Daikin UART* ansehen – Vorlauf- und Außentemperatur,
die zur Anzeige der Anlage passen, sind ein gutes Zeichen. *Diagnose herunterladen* an der Integration
zeigt die letzten Frames jedes Busses.

## 10. Fehlersuche

| Problem | Was prüfen |
|---|---|
| Browser findet kein Board | USB-Kabel mit Datenleitungen, Download-Modus (Abschnitt 4), Chrome oder Edge |
| Knoten bleibt offline | WLAN-Name und Passwort in `secrets.yaml`, Signal am Ort der Wärmepumpe |
| Reparatur *Bridge-Firmware auf … aktualisieren* | Auf dem Knoten läuft eine ältere Bridge-Firmware: das aktuelle Beispiel flashen |
| Keine CAN-Werte, Busstatus *Bus aus* | `CAN-H` und `CAN-L` vertauscht, `CAN-GND` fehlt, falsche `tx_pin` / `rx_pin` |
| Keine CAN-Werte, keine Fehler | ESP32 nicht an J13 (falscher Anschluss), Transceiver ohne Spannung |
| Keine UART-Werte | TX und RX vertauscht, GND fehlt, 5-V-Pegel ohne Pegelwandler; klappt die Erkennung nicht, das Protokoll (I oder S) in den Optionen setzen |
| UART-Werte teils *nicht verfügbar* | Normal für Register, die dein Außengerät nicht hat; prüfen, ob das richtige Außengerät gewählt ist |
| Werte kommen, schreiben geht nicht | Eine andere Home-Assistant-Instanz ist Master der Bridge; im Panel *Master werden* drücken |
| Kompilieren bricht mit Meldung zu bisherigen Komponenten ab | `daikin_rotex_can:` / `daikin_rotex_uart:` und ihren Eintrag in `external_components` entfernen |
