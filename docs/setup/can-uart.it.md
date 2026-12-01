[English](can-uart.md) | [Deutsch](can-uart.de.md) | **Italiano** | [Français](can-uart.fr.md)

# CAN + UART su un ESP32

Un solo ESP32 serve entrambi i bus: il transceiver CAN su **J13**, l'interfaccia seriale su **X10A**.
Utile quando i due connettori sono vicini o per risparmiare hardware. I due bus funzionano in modo
indipendente, ciascuno con il proprio buffer e la propria temporizzazione.

[← Panoramica e basi](README.it.md)

> [!WARNING]
> **Scollega dalla rete l'unità interna e quella esterna prima di aprire l'apparecchio.**

![ATOM S3 Lite con ATOM CAN su J13 e porta Grove su X10A](images/atom-both-buses.svg)

## 1. Hardware

Un [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) con
[ATOM CAN](https://docs.m5stack.com/en/atom/atom_can): l'ATOM CAN per J13, la porta Grove per X10A.
Altre schede ESP32 vanno bene come descritto nelle sezioni hardware di [CAN](can.it.md#1-hardware) e
[UART](uart.it.md#1-hardware).

## 2. Esempio

[`examples/daikin-can-uart-bridge.yaml`](../../examples/daikin-can-uart-bridge.yaml). Adatta le righe
marcate `# Adjust`:

| Impostazione | Predefinito |
|---|---|
| `name`, `friendly_name` | `daikin-can-uart` |
| `board` | `esp32-s3-devkitc-1` |
| `canbus` → `tx_pin` / `rx_pin` | `GPIO5` / `GPIO6` (ATOM CAN) |
| `uart` → `tx_pin` / `rx_pin` | `GPIO1` / `GPIO2` (porta Grove) |

## 3. Programmare

Come descritto in [Basi → Programmare l'ESP32](README.it.md#programmare-lesp32).

## 4. Collegare

1. **Togli la rete** (unità interna ed esterna).
2. ATOM CAN su **J13**: come in [CAN → Collegare](can.it.md#4-collegare).
3. Porta Grove su **X10A**: come in [UART → Collegare](uart.it.md#4-collegare).
4. Alimentazione: dai 5 V di X10A **o** via USB, non entrambi.

## 5. Aggiungere a Home Assistant

Aggiungi il nodo nell'integrazione ESPHome, poi *Aggiungi integrazione → Daikin Heat Pump Control* e
scegli **lo stesso nodo** per il bus CAN e il bus UART (è preselezionato per entrambi). Scegli la tua
unità esterna e, se è nell'elenco, la tua unità interna.

Avevi due ESP32 e passi a uno solo? *⋮ → Riconfigura → Cerca tra i dispositivi ESPHome* e assegna il
nuovo nodo a entrambi i bus.

## 6. Verificare e risolvere i problemi

Vedi [CAN → Verificare](can.it.md#6-verificare), [UART → Verificare](uart.it.md#6-verificare) e
[Risoluzione generale dei problemi](README.it.md#risoluzione-generale-dei-problemi).
