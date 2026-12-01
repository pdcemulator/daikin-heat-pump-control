[English](can.md) | [Deutsch](can.de.md) | **Italiano** | [Français](can.fr.md)

# Bridge CAN

Un ESP32 con transceiver CAN sul bus di sistema **J13** del regolatore RoCon. Legge i valori della
pompa di calore e scrive le impostazioni. È il punto di partenza abituale; il
[bridge UART](uart.it.md) può seguire più tardi.

[← Panoramica e basi](README.it.md)

> [!WARNING]
> **Scollega dalla rete l'unità interna e quella esterna prima di aprire l'apparecchio.**

## 1. Hardware

| Collaudato e semplice | Funziona anche |
|---|---|
| [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) + [ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) – si innestano, senza saldature | [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U) + [Unit Mini CAN](https://docs.m5stack.com/en/unit/Unit-Mini%20CAN); qualsiasi ESP32 con CAN a 20 kbit/s (p. es. ESP32-S3) + un transceiver a 3,3 V come l'SN65HVD230 |

Inoltre un cavo USB-C con linee dati, un doppino corto e intrecciato e un alimentatore USB. La
[tabella di ESPHome](https://esphome.io/components/canbus/esp32_can) riporta le velocità CAN delle
varianti di ESP32.

## 2. Esempio

[`examples/daikin-can-bridge.yaml`](../../examples/daikin-can-bridge.yaml). Adatta le righe marcate
`# Adjust`:

| Impostazione | Predefinito | Da cambiare se |
|---|---|---|
| `name`, `friendly_name` | `daikin-can` | vuoi un altro nome |
| `board` | `esp32-s3-devkitc-1` | la tua scheda non è un ESP32-S3 |
| `canbus` → `tx_pin` / `rx_pin` | `GPIO5` / `GPIO6` (ATOM S3 Lite + ATOM CAN) | il tuo transceiver è su altri pin |

## 3. Programmare

Prepara `secrets.yaml` una volta e programma l'esempio come descritto in
[Basi → Programmare l'ESP32](README.it.md#programmare-lesp32).

## 4. Collegare

![Cablaggio CAN: ESP32, transceiver CAN e connettore J13 della RoCon BM1](images/can-wiring.svg)

1. **Togli la rete** (unità interna ed esterna).
2. Apri l'unità interna e individua la scheda **RoCon BM1** del regolatore. Il connettore a 4 poli
   **J13** è il bus di sistema. I suoi fili sono indicati nello schema elettrico dell'unità interna:
   `CAN-H`, `CAN-L`, `CAN-GND`, `CAN-VCC`.
3. Collega il transceiver:

   | Transceiver | J13 |
   |---|---|
   | `CAN H` | `CAN-H` |
   | `CAN L` | `CAN-L` |
   | `GND` | `CAN-GND` |
   | – | `CAN-VCC` resta libero |

   `CAN-H` e `CAN-L` devono essere **intrecciati** tra loro (un doppino intrecciato, p. es. da un cavo
   di rete o telefonico), per tutta la lunghezza fino a J13.

4. Una stazione ambiente o un modulo miscelatore (RoCon U1, M1) su J13 resta; collega l'ESP32
   **in parallelo** agli stessi morsetti.
5. Transceiver all'ESP32: `TXD` ← `GPIO5` (TX), `RXD` → `GPIO6` (RX), `VCC` e `GND`. Con ATOM S3
   Lite e ATOM CAN basta innestarli.
6. Alimenta l'ESP32 con un alimentatore USB.

Tieni il cavo corto. Non aggiungere una terminazione da 120 Ω – il bus è già terminato
negli apparecchi; se il tuo transceiver ha una resistenza inseribile, lasciala disinserita.

## 5. Aggiungere a Home Assistant

Come in [Basi → Aggiungere a Home Assistant](README.it.md#aggiungere-a-home-assistant): aggiungi il
nodo nell'integrazione ESPHome, poi *Aggiungi integrazione → Daikin Heat Pump Control* e sceglilo per
il **bus CAN**. Lascia vuoto il bus UART finché non hai un bridge UART.

I valori compaiono entro un minuto; il pannello *Pompa di calore* mostra lo schema.

## 6. Verificare

Oltre alle [verifiche del bridge](README.it.md#verificare-il-bridge):

| Entità di *Daikin Bridge …* | Valore corretto |
|---|---|
| Stato bus CAN | *Errore attivo* (è il funzionamento normale) |
| Errori di trasmissione CAN, errori di ricezione CAN, CAN bus-off | 0, o in aumento solo ogni tanto |

Le temperature di mandata ed esterna del dispositivo *Daikin CAN* devono corrispondere al display
dell'apparecchio.

## 7. Risoluzione dei problemi

| Problema | Cosa controllare |
|---|---|
| Nessun valore CAN, stato bus CAN *Bus spento* | `CAN-H` e `CAN-L` invertiti, `CAN-GND` mancante, `tx_pin` / `rx_pin` errati |
| Nessun valore CAN, nessun errore | ESP32 non su J13 (connettore sbagliato), transceiver senza alimentazione |
| Altro: | [Risoluzione generale dei problemi](README.it.md#risoluzione-generale-dei-problemi) |

## Avanti

Vuoi anche i valori del circuito frigorifero? Aggiungi il [bridge UART](uart.it.md).
