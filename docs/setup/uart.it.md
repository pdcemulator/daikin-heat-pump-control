[English](uart.md) | [Deutsch](uart.de.md) | **Italiano** | [Français](uart.fr.md)

# Bridge UART

Un ESP32 sull'interfaccia seriale **X10A** dell'unità interna. Legge i valori del circuito frigorifero
e dell'unità esterna (compressore, ventilatore, valvola di espansione, pressioni, sottoraffreddamento,
surriscaldamento). Di solito si aggiunge al [bridge CAN](can.it.md); funziona anche da solo.

[← Panoramica e basi](README.it.md)

> [!WARNING]
> **Scollega dalla rete l'unità interna e quella esterna prima di aprire l'apparecchio.**

## 1. Hardware

| Collaudato e semplice | Funziona anche |
|---|---|
| [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) o [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U), collegato tramite la porta Grove | un altro ESP32 **con un traslatore di livello** 3,3 V ↔ 5 V |

Inoltre un cavo USB-C con linee dati e quattro fili.

> [!NOTE]
> X10A lavora con **segnali a 5 V**. ATOM S3 Lite e AtomS3U funzionano lì da anni senza traslatore di
> livello; con altre schede usa un traslatore di livello, altrimenti l'ingresso dell'ESP32 può
> danneggiarsi.

## 2. Esempio

[`examples/daikin-uart-bridge.yaml`](../../examples/daikin-uart-bridge.yaml). Adatta le righe
marcate `# Adjust`:

| Impostazione | Predefinito | Da cambiare se |
|---|---|---|
| `name`, `friendly_name` | `daikin-uart` | vuoi un altro nome |
| `board` | `esp32-s3-devkitc-1` | la tua scheda non è un ESP32-S3 |
| `uart` → `tx_pin` / `rx_pin` | `GPIO1` / `GPIO2` (porta Grove dell'ATOM S3 Lite) | usi altri pin |

I parametri seriali (9600 baud, 8E1) sono fissi; l'integrazione prende il protocollo
dell'apparecchio (I o S) dall'unità interna o lo rileva da sola.

## 3. Programmare

Programma l'esempio come descritto in [Basi → Programmare l'ESP32](README.it.md#programmare-lesp32).
Se hai già configurato il bridge CAN, `secrets.yaml` è pronto.

## 4. Collegare

![X10A a 5 e 8 pin e i loro fili verso l'ESP32](images/uart-x10a.svg)

1. **Togli la rete** (unità interna ed esterna).
2. Il connettore **X10A** si trova sulla scheda **A1P** dell'unità interna ed è indicato sulla scheda.
   Sulla HPSU l'A1P è dietro la scheda RoCon BM1, che va prima smontata. X10A è sotto la copertura in
   plastica nera a sinistra, che si sgancia con due clip. Il manuale di manutenzione del tuo
   apparecchio mostra la posizione esatta.
3. A seconda dell'apparecchio, X10A ha **5 o 8 pin**. Il pin 1 è indicato sulla scheda.

   | Pin (5 pin) | Pin (8 pin) | X10A | ESP32 |
   |---|---|---|---|
   | 1 | 1 | 5 V | 5 V – alimentazione (facoltativa) |
   | 2 | 4 | TX | RX (`GPIO2`) |
   | 3 | 3 | RX | TX (`GPIO1`) |
   | 5 | 8 | GND | GND |

   Gli altri pin restano liberi. Il TX dell'apparecchio va all'RX dell'ESP32 e viceversa.

4. **Alimentazione**: tre fili (TX, RX, GND) bastano se l'ESP32 ha un proprio alimentatore USB. Anche
   i 5 V di X10A possono alimentarlo – una HPSU compact 508 alimenta senza problemi due ATOM S3 Lite e
   un ATOM CAN. Usa **o** il pin 5 V **o** un alimentatore USB, mai entrambi contemporaneamente.

## 5. Aggiungere a Home Assistant

Aggiungi il nodo nell'integrazione ESPHome (vedi [Basi](README.it.md#aggiungere-a-home-assistant)).
Quindi:

- **Il CAN funziona già:** sull'integrazione *⋮ → Riconfigura → Cerca tra i dispositivi ESPHome*,
  scegli il nuovo nodo per il **bus UART** e lascia il bus CAN com'è.
- **Solo UART:** *Aggiungi integrazione → Daikin Heat Pump Control* e scegli il nodo per il
  **bus UART**.

Scegli poi la tua **unità esterna** e, se è nell'elenco, la tua **unità interna**; il protocollo
viene dall'unità interna o è rilevato automaticamente. Entrambe si cambiano più tardi in *Configura
→ Bus e interrogazione → Apparecchi*.

## 6. Verificare

Oltre alle [verifiche del bridge](README.it.md#verificare-il-bridge): il dispositivo *Daikin UART*
mostra entro un minuto velocità del compressore, ventilatore, temperatura esterna e pressione del
refrigerante. I valori che l'unità esterna scelta non offre non vengono creati o restano *non
disponibili*.

## 7. Risoluzione dei problemi

| Problema | Cosa controllare |
|---|---|
| Nessun valore UART | TX e RX invertiti, GND mancante, livello 5 V senza traslatore; se il rilevamento non riesce, forza il protocollo (I o S) nelle opzioni in *Protocollo (risoluzione dei problemi)* |
| Valori UART in parte *non disponibili* | Normale per i registri che la tua unità esterna non ha; controlla che sia scelta l'unità esterna giusta |
| Altro: | [Risoluzione generale dei problemi](README.it.md#risoluzione-generale-dei-problemi) |
