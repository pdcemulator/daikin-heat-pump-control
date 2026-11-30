[English](README.md) | [Deutsch](README.de.md) | **Italiano** | [Français](README.fr.md)

# Configurare il bridge (ESP32)

L'integrazione comunica con la pompa di calore tramite uno o due ESP32. Su di essi gira un piccolo
firmware ESPHome, il **bridge**: inoltra a Home Assistant i frame del bus CAN e dell'interfaccia
seriale (UART) e viceversa. Tutta la logica è in Home Assistant, quindi il firmware va aggiornato solo
di rado.

![Panoramica: Home Assistant, i bridge ESP32 e i connettori dell'unità interna](images/overview.svg)

| Bus | Connettore | Cosa fornisce |
|---|---|---|
| **CAN** | `J13` sulla scheda RoCon BM1 | Valori e impostazioni del regolatore RoCon – lettura **e** scrittura |
| **UART** | `X10A` sulla scheda A1P | Valori del circuito frigorifero e dell'unità esterna – solo lettura |

Puoi usare un solo bus o entrambi. Entrambi i bus possono stare anche su un unico ESP32.

> [!WARNING]
> **Scollega dalla rete l'unità interna e quella esterna prima di aprire l'apparecchio.** Gli
> interventi sulla pompa di calore sono a tuo rischio; garanzia e assistenza del produttore possono
> decadere. Nessuno di questo progetto si assume responsabilità per eventuali danni.

> [!TIP]
> **Usi ancora i precedenti componenti ESPHome?** Segui la
> [guida alla migrazione](../migration.it.md) – mantiene lo storico delle tue entità. Il cablaggio resta
> com'è.

## Indice

1. [Cosa serve](#1-cosa-serve)
2. [Scegliere l'esempio](#2-scegliere-lesempio)
3. [Preparare ESPHome](#3-preparare-esphome)
4. [Programmare l'ESP32](#4-programmare-lesp32)
5. [Collegare il CAN](#5-collegare-il-can)
6. [Collegare l'UART](#6-collegare-luart)
7. [Entrambi i bus su un ESP32](#7-entrambi-i-bus-su-un-esp32)
8. [Aggiungere a Home Assistant](#8-aggiungere-a-home-assistant)
9. [Verificare il funzionamento](#9-verificare-il-funzionamento)
10. [Risoluzione dei problemi](#10-risoluzione-dei-problemi)

## 1. Cosa serve

**Software**

- Home Assistant 2026.11 o successivo con l'integrazione *Daikin Heat Pump Control* installata
  (vedi il [README](../../README.it.md#installazione)).
- L'**ESPHome Device Builder** (app in Home Assistant o ESPHome sul tuo computer), versione 2026.11 o
  successiva.
- Per la prima programmazione: Google Chrome o Microsoft Edge (Firefox e Safari non possono
  comunicare con i dispositivi USB).

**Hardware**

| Per | Collaudato e semplice | Funziona anche |
|---|---|---|
| CAN | [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) + [ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) – si innestano, senza saldature | [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U) + [Unit Mini CAN](https://docs.m5stack.com/en/unit/Unit-Mini%20CAN); qualsiasi ESP32 con CAN a 20 kbit/s (p. es. ESP32-S3) + un transceiver a 3,3 V come l'SN65HVD230 |
| UART | ATOM S3 Lite o AtomS3U sulla porta Grove | un altro ESP32 **con un traslatore di livello** 3,3 V ↔ 5 V |
| Entrambi | un ATOM S3 Lite + ATOM CAN (UART sulla porta Grove) | – |

Inoltre: un cavo USB-C con linee dati, qualche filo (doppino intrecciato per il CAN) e un
alimentatore USB se l'ESP32 non è alimentato dalla pompa di calore.

> [!NOTE]
> Il connettore X10A lavora con **segnali a 5 V**. ATOM S3 Lite e AtomS3U funzionano lì da anni senza
> traslatore di livello; con altre schede usa un traslatore di livello, altrimenti l'ingresso
> dell'ESP32 può danneggiarsi.

L'ESP32 deve supportare il CAN a 20 kbit/s; la
[tabella di ESPHome](https://esphome.io/components/canbus/esp32_can) riporta le velocità delle
varianti di ESP32.

## 2. Scegliere l'esempio

La cartella [`examples/`](../../examples) contiene una configurazione completa per ogni montaggio:

| Esempio | Per |
|---|---|
| [`daikin-can-bridge.yaml`](../../examples/daikin-can-bridge.yaml) | un ESP32 sul CAN |
| [`daikin-uart-bridge.yaml`](../../examples/daikin-uart-bridge.yaml) | un ESP32 sull'UART |
| [`daikin-can-uart-bridge.yaml`](../../examples/daikin-can-uart-bridge.yaml) | un ESP32 su entrambi i bus |

Due ESP32 (uno per bus) sono una buona scelta se J13 e X10A sono distanti o se i bus devono restare
indipendenti; un solo ESP32 per entrambi fa risparmiare hardware. L'integrazione gestisce entrambi i
casi.

Di solito basta modificare le righe marcate con `# Adjust`:

| Impostazione | Significato | Valore negli esempi |
|---|---|---|
| `name`, `friendly_name` | nome del nodo in ESPHome e Home Assistant | `daikin-can`, `daikin-uart`, `daikin-can-uart` |
| `board` | la tua scheda; `esp32-s3-devkitc-1` va bene per l'ATOM S3 Lite e la maggior parte degli ESP32-S3 | `esp32-s3-devkitc-1` |
| `canbus` → `tx_pin` / `rx_pin` | pin verso il transceiver CAN | `GPIO5` / `GPIO6` (ATOM S3 Lite + ATOM CAN) |
| `uart` → `tx_pin` / `rx_pin` | pin verso X10A | `GPIO1` / `GPIO2` (porta Grove dell'ATOM S3 Lite) |
| `ref` | versione del componente bridge; un tag di release la fissa | `main` |

Tutto il resto – velocità, parametri seriali, il blocco `daikin_bridge:` – resta com'è. Puoi
aggiungere componenti tuoi (sensori, relè, …) alla fine del file. **Non** dichiarare tu le azioni API
del bridge; le porta il componente.

## 3. Preparare ESPHome

Gli esempi leggono Wi-Fi e chiavi dal tuo `secrets.yaml` (nell'ESPHome Device Builder:
*⋮ → Secrets*). Aggiungi:

```yaml
wifi_ssid: "MioWiFi"
wifi_password: "mia-password-wifi"
daikin_api_key: "…"        # 32 byte casuali, base64
daikin_ota_password: "…"   # password a piacere per gli aggiornamenti via Wi-Fi
```

Per ottenere una chiave API: quando crei un nuovo dispositivo (passo successivo), ESPHome ne mostra
una – copiala. Oppure creala tu, p. es. con `openssl rand -base64 32`. L'integrazione prende la chiave
dall'integrazione ESPHome; la chiede solo se il nodo non vi è aggiunto.

## 4. Programmare l'ESP32

![Passi: YAML di esempio, prima programmazione via USB, aggiornamenti via Wi-Fi, Home Assistant](images/flow.svg)

**Nell'ESPHome Device Builder**

1. **+ New device** → inserisci un nome (p. es. `daikin-can`) → *ESP32-S3* → salta l'installazione.
2. Apri il nuovo dispositivo con **Edit** e sostituisci tutto il contenuto con l'esempio scelto.
   Adatta le righe marcate `# Adjust`; mantieni il nome inserito al passo 1.
3. **Save**, poi **Install**:
   - *Plug into this computer* – collega l'ESP32 via USB al computer con il browser e scegli la sua
     porta. Il browser compila e programma il firmware; la prima compilazione richiede qualche minuto.
   - Oppure *Manual download* → *Factory format* e programma il file con
     [web.esphome.io](https://web.esphome.io).
4. L'ESP32 si riavvia e si collega al tuo Wi-Fi. Nell'ESPHome Device Builder passa a *Online*.

Da ora gli aggiornamenti passano via Wi-Fi: *Install → Wirelessly*.

> [!TIP]
> **Il browser non trova la scheda?** Usa un cavo USB con linee dati. Metti la scheda in modalità
> download: sull'ATOM S3 Lite tieni premuto il tasto laterale per circa due secondi finché si accende il
> LED verde; su altre schede tieni premuto *BOOT* mentre la colleghi.

**Da riga di comando** (ESPHome sul tuo computer): metti l'esempio accanto al tuo `secrets.yaml`,
poi `esphome run daikin-can-bridge.yaml`.

Durante la compilazione ESPHome carica il componente `daikin_bridge` da questo repository. Un
messaggio sui componenti precedenti (`daikin_rotex_can`, `daikin_rotex_uart`) significa che il file ne
contiene ancora delle parti – non possono funzionare accanto al bridge.

## 5. Collegare il CAN

![Cablaggio CAN: ESP32, transceiver CAN e connettore J13 della RoCon BM1](images/can-wiring.svg)

Il bus CAN della RoCon è il bus di sistema per stazioni ambiente e moduli miscelatori. L'ESP32 vi si
collega come un dispositivo in più.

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

4. Se a J13 è già collegata una stazione ambiente o un modulo miscelatore (RoCon U1, M1), collega
   l'ESP32 **in parallelo** agli stessi morsetti – sul bus c'è posto per entrambi.
5. Collega il transceiver all'ESP32: `TXD` ← `GPIO5` (TX), `RXD` → `GPIO6` (RX), `VCC` e `GND`. Con
   ATOM S3 Lite e ATOM CAN basta innestarli.
6. Alimenta l'ESP32 con un alimentatore USB (o tramite X10A, vedi sotto).

Usa un doppino corto e intrecciato. Non aggiungere una terminazione da 120 Ω – il bus è già terminato
negli apparecchi; se il tuo transceiver ha una resistenza inseribile, lasciala disinserita.

## 6. Collegare l'UART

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

I parametri seriali (9600 baud, 8E1) sono fissati nell'esempio; l'integrazione rileva da sola il
protocollo dell'apparecchio (I o S).

## 7. Entrambi i bus su un ESP32

![ATOM S3 Lite con ATOM CAN su J13 e porta Grove su X10A](images/atom-both-buses.svg)

Con l'esempio `daikin-can-uart-bridge.yaml` un ATOM S3 Lite con ATOM CAN serve entrambi i bus:
l'ATOM CAN va su J13 (sezione 5), la porta Grove su X10A (sezione 6). I due bus funzionano in modo
indipendente, ciascuno con il proprio buffer e la propria temporizzazione.

## 8. Aggiungere a Home Assistant

1. Home Assistant trova il nuovo nodo e lo propone nell'integrazione **ESPHome** (*Impostazioni →
   Dispositivi e servizi*). Aggiungilo lì: l'integrazione ne prende poi la chiave API.
2. *Aggiungi integrazione → Daikin Heat Pump Control*. L'integrazione elenca i nodi ESPHome trovati;
   scegli il nodo per il **CAN** e per l'**UART** (lo stesso per entrambi se serve entrambi i bus). Un
   nodo si può anche inserire con host, porta e chiave API.
3. Con l'UART: scegli la tua **unità esterna**. Il protocollo resta su *automatico*.
4. In *Configura → Bus e interrogazione → Apparecchi* puoi scegliere anche la tua **unità interna**.

I valori compaiono entro un minuto; il pannello *Pompa di calore* mostra lo schema.

## 9. Verificare il funzionamento

L'integrazione crea un dispositivo per ogni ESP32 (*Daikin Bridge …*) con entità di diagnostica:

| Entità | Valore corretto |
|---|---|
| Connessione | connesso |
| Segnale Wi-Fi | migliore di −75 dBm |
| Stato bus CAN | *Errore attivo* (è il funzionamento normale) |
| Errori di trasmissione CAN, errori di ricezione CAN, CAN bus-off | 0, o in aumento solo ogni tanto |
| Overflow buffer CAN / UART | 0 |
| Versione bridge | la versione dell'esempio attuale |

Guarda poi i valori dei dispositivi *Daikin CAN* e *Daikin UART* – una temperatura di mandata e una
temperatura esterna che corrispondono al display dell'apparecchio sono un buon segno. *Scarica
diagnostica* sull'integrazione mostra gli ultimi frame di ciascun bus.

## 10. Risoluzione dei problemi

| Problema | Cosa controllare |
|---|---|
| Il browser non trova la scheda | Cavo USB con linee dati, modalità download (sezione 4), Chrome o Edge |
| Il nodo resta offline | Nome e password del Wi-Fi in `secrets.yaml`, segnale nel punto della pompa di calore |
| Riparazione *Aggiornare il firmware bridge su …* | Il nodo usa un firmware bridge più vecchio: programma l'esempio attuale |
| Nessun valore CAN, stato bus CAN *Bus spento* | `CAN-H` e `CAN-L` invertiti, `CAN-GND` mancante, `tx_pin` / `rx_pin` errati |
| Nessun valore CAN, nessun errore | ESP32 non su J13 (connettore sbagliato), transceiver senza alimentazione |
| Nessun valore UART | TX e RX invertiti, GND mancante, livello 5 V senza traslatore; se il rilevamento non riesce, imposta il protocollo (I o S) nelle opzioni |
| Valori UART in parte *non disponibili* | Normale per i registri che la tua unità esterna non ha; controlla che sia scelta l'unità esterna giusta |
| I valori arrivano, la scrittura non funziona | Un'altra istanza di Home Assistant è master del bridge; premi *Diventa master* nel pannello |
| La compilazione si ferma con un messaggio sui componenti precedenti | Rimuovi `daikin_rotex_can:` / `daikin_rotex_uart:` e la loro voce in `external_components` |
