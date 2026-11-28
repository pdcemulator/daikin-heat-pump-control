[English](README.md) | **Deutsch** | [Italiano](README.it.md) | [Français](README.fr.md)

# Daikin Heat Pump Control

Home-Assistant-Integration für Daikin-Wärmepumpen mit RoCon-Regler (Rotex HPSU, Daikin Altherma,
ECH₂O). Sie liest und schreibt die Werte der RoCon über CAN und liest über UART (seriell) die Werte des
Außengeräts. Ein oder zwei ESP32 mit einer kleinen ESPHome-Firmware dienen als Bridge; die
gesamte Logik läuft in Home Assistant.

## Funktionen

- CAN: rund 110 Werte der RoCon (Temperaturen, Durchfluss, Druck, Betriebsart, Fehlercode,
  Einstellungen, Energiezähler); Einstellungen lassen sich schreiben (number, select, switch).
- UART: Werte des Kältekreises (Verdichter, Lüfter, Expansionsventil, Drücke, Überhitzung,
  Unterkühlung); Protokoll I oder S wird automatisch erkannt; 13 Außengeräte.
- Berechnete Werte: thermische Leistung, Spreizung, Differenzen, geglättete Werte; Prüfungen zum
  Fehlercode; optimiertes Abtauen; Taste für eine Warmwasserbereitung.
- Panel „Wärmepumpe“ in der Seitenleiste und Card `custom:daikin-heat-pump-card` mit dem Schema der
  Wärmepumpe (hell, dunkel, petrol), Animationen und allen Werten.

## Voraussetzungen

- Home Assistant 2026.11 oder neuer.
- Ein ESP32 mit CAN-Transceiver am CAN-Bus des RoCon-Reglers und/oder ein ESP32 am Anschluss X10A des
  Innengeräts (beide Busse an einem ESP32 sind möglich).
- ESPHome 2026.11 oder neuer zum Bauen der Bridge-Firmware.

## Installation

> [!IMPORTANT]
> **Umstieg von den bisherigen ESPHome-Komponenten?** Die Reihenfolge unten einhalten. Die Statistiken
> (Verlauf) der bisherigen Entities lassen sich nur übernehmen, solange auf dem ESP32 noch die
> **neueste Version** von [Daikin-Rotex-HPSU-CAN](https://github.com/Trunks1982/Daikin-Rotex-HPSU-CAN) bzw. [esphome-components (UART)](https://github.com/wrfz/esphome-components)
> läuft und diese Integration damit eingerichtet ist. Ist die Bridge-Firmware geflasht, lässt sich
> nichts mehr übernehmen (außer man flasht die neueste bisherige Firmware noch einmal).

### 1. Bisherige ESPHome-Komponenten aktualisieren (nur falls verwendet)

Laufen auf den ESP32 die bisherigen ESPHome-Komponenten [Daikin-Rotex-HPSU-CAN](https://github.com/Trunks1982/Daikin-Rotex-HPSU-CAN) und/oder
[esphome-components (UART)](https://github.com/wrfz/esphome-components), diese zuerst auf ihre neueste Version aktualisieren und flashen.
Ihre Firmware teilt der Integration dann mit, welche Entity zu welchem Wert gehört, sodass sie die
Statistiken der bisherigen Entities zuverlässig übernehmen kann (siehe *Übernahme der bisherigen
Statistiken*).

### 2. Integration

1. Den Marketplace öffnen (*Einstellungen → Marketplace*) und über das Menü ⋮ `https://github.com/wrfz/daikin-heat-pump-control` als
   benutzerdefiniertes Repository hinzufügen (Kategorie *Integration*). Dafür ist eine Verbindung mit
   GitHub nötig.
2. *Daikin Heat Pump Control* installieren und Home Assistant neu starten.

### 3. Einrichten

*Einstellungen → Geräte & Dienste → Integration hinzufügen → Daikin Heat Pump Control*. Die
Integration zeigt die gefundenen ESPHome-Knoten; jedem Bus einen Knoten zuweisen. Mit `*` markierte
Knoten laufen noch mit der bisherigen Firmware; ihre Busse starten, sobald die Bridge-Firmware geflasht
ist. Ein Knoten lässt sich auch über Host, Port und API-Schlüssel eingeben.

### 4. Bridge-Firmware

Die Bridge-Firmware erst flashen, wenn die Integration aktualisiert und eingerichtet ist: Eine ältere
Version der Integration funktioniert nicht mit der aktuellen Bridge-Firmware.

1. Das passende Beispiel aus [`examples/`](examples) neben die eigene ESPHome-Konfiguration kopieren:
   - `daikin-can-bridge.yaml` – CAN
   - `daikin-uart-bridge.yaml` – UART
   - `daikin-can-uart-bridge.yaml` – beide Busse an einem ESP32
2. Die mit `# Adjust` markierten Werte anpassen: Knotenname, Board, Pins und die Namen der eigenen
   Secrets (`wifi_ssid`, `wifi_password`, `daikin_api_key`, `daikin_ota_password`). Wird ein Knoten
   mit der bisherigen Firmware ersetzt, dessen `name` beibehalten.
3. Kompilieren und flashen.

ESPHome lädt beim Kompilieren die Bridge-Komponente aus diesem Repository; alles andere steht im
Beispiel. Die Bridge kann nicht zusammen mit den bisherigen Komponenten auf demselben ESP32 laufen;
das Kompilieren bricht dann mit einer Meldung ab. Für einen festen Stand `ref:` unter
`external_components` auf ein Release-Tag statt `main` setzen.

## Optionen

*Konfigurieren* an der Integration:

- **Bus und Abfrage**: Abfrageintervall (global und je Gruppe), Offsets und Grenzwerte der Prüfungen
  zum Fehlercode, Außengerät und UART-Protokoll.
- **Dashboard**: Panel in der Seitenleiste an/aus, externe Werte (COP, elektrische Leistung,
  Raumtemperatur, …) und die Zeilen der Info-Box.

## Dashboard

Das Panel *Wärmepumpe* zeigt das Schema mit allen Werten. Die Card steht in jedem Dashboard ohne
Ressource zur Verfügung:

```yaml
type: custom:daikin-heat-pump-card
```

Die Darstellung (Layout, Animationen, Farben) wird im Card-Editor eingestellt, für das Panel über das
Zahnrad (Admins).

## Übernahme der bisherigen Statistiken

Wer die bisherigen ESPHome-Komponenten genutzt und die Reihenfolge der Installation eingehalten hat,
bekommt das Repair-Issue *Messwerte der bisherigen ESPHome-Entities übernehmen*. Es zeigt eine
Vorschau und kopiert die Stundenstatistiken der bisherigen Entities zu den neuen. Ohne die neueste
bisherige Firmware (siehe *Installation*, Schritt 1) gibt es nichts zu übernehmen.

## Fehlersuche

- **Repair-Issue „Bridge-Firmware aktualisieren“**: Auf dem Knoten läuft eine ältere Bridge-Firmware;
  das aktuelle Beispiel flashen.
- **Keine UART-Werte**: Die UART-Entities erscheinen, sobald das Protokoll des Innengeräts erkannt
  ist, meist nach wenigen Sekunden. Klappt das nicht, das Protokoll (I oder S) in den Optionen setzen.
- **Diagnose**: *Diagnose herunterladen* an der Integration enthält den Zustand der Bridges, die
  letzten Frames und die Werte.

## Entwicklung

```bash
pytest                                   # Tests gegen simulierte Wärmepumpe und ESPs
pytest -m e2e                            # Bridge-Firmware auf der ESPHome-Host-Plattform
ruff check . && ruff format --check .
mypy -p custom_components.daikin_heat_pump_control
cd frontend-src && npm ci && npm run lint && npm test && npm run build
```

## Marken

Dieses Projekt steht in keiner Verbindung zu Daikin Industries, Ltd. oder deren Tochtergesellschaften
und wird von ihnen weder unterstützt noch empfohlen. Daikin, Rotex, Altherma und ECH₂O sind Marken
ihrer jeweiligen Inhaber; sie werden nur genannt, um zu beschreiben, mit welchen Geräten die
Integration funktioniert.

## Lizenz

[Apache License 2.0](LICENSE)
