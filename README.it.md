[English](README.md) | [Deutsch](README.de.md) | **Italiano** | [Français](README.fr.md)

# Daikin Heat Pump Control

Integrazione di Home Assistant per pompe di calore Daikin con regolatore RoCon (Rotex HPSU, Daikin
Altherma, ECH₂O). Legge e scrive i valori della RoCon tramite CAN e legge i valori dell'unità esterna tramite UART
(seriale). Una o due schede ESP32 con un piccolo firmware ESPHome fanno da bridge; tutta la
logica gira in Home Assistant.

## Funzioni

- CAN: circa 110 valori della RoCon (temperature, portata, pressione, modalità di funzionamento,
  codice di errore, impostazioni, contatori di energia); le impostazioni si possono scrivere (number,
  select, switch).
- UART: valori del circuito frigorifero (compressore, ventilatore, valvola di espansione, pressioni,
  surriscaldamento, sottoraffreddamento); protocollo I o S riconosciuto automaticamente; 13 unità
  esterne.
- Valori calcolati: potenza termica, salto termico, differenze, valori livellati; controlli del codice
  di errore; sbrinamento ottimizzato; pulsante per una produzione di acqua calda.
- Pannello "Pompa di calore" nella barra laterale e card `custom:daikin-heat-pump-card` con lo schema
  della pompa di calore (chiaro, scuro, petrolio), animazioni e tutti i valori.

## Requisiti

- Home Assistant 2026.11 o successivo.
- Un ESP32 con transceiver CAN sul bus CAN del regolatore RoCon e/o un ESP32 sul connettore X10A
  dell'unità interna (entrambi i bus su un solo ESP32 sono possibili).
- ESPHome 2026.11 o successivo per compilare il firmware del bridge.

## Installazione

> [!IMPORTANT]
> **Si passa dai precedenti componenti ESPHome?** Rispettare l'ordine qui sotto. Le statistiche
> (storico) delle entità precedenti si possono riprendere solo finché sull'ESP32 gira ancora l'**ultima
> versione** di [Daikin-Rotex-HPSU-CAN](https://github.com/Trunks1982/Daikin-Rotex-HPSU-CAN) o [esphome-components (UART)](https://github.com/wrfz/esphome-components) e questa
> integrazione è configurata con essa. Una volta installato il firmware del bridge non si può più
> riprendere nulla (a meno di reinstallare l'ultimo firmware precedente).

### 1. Aggiornare i precedenti componenti ESPHome (solo se usati)

Se sulle schede ESP32 girano i precedenti componenti ESPHome [Daikin-Rotex-HPSU-CAN](https://github.com/Trunks1982/Daikin-Rotex-HPSU-CAN) e/o
[esphome-components (UART)](https://github.com/wrfz/esphome-components), aggiornarli prima all'ultima versione e installarli. Il loro
firmware comunica allora all'integrazione quale entità appartiene a quale valore, così può riprendere in
modo affidabile le statistiche delle entità precedenti (vedi *Ripresa delle statistiche precedenti*).

### 2. Integrazione

1. Aprire il Marketplace (*Impostazioni → Marketplace*) e, dal menu ⋮, aggiungere `https://github.com/wrfz/daikin-heat-pump-control` come
   repository personalizzato (categoria *Integrazione*). Serve un collegamento con GitHub.
2. Installare *Daikin Heat Pump Control* e riavviare Home Assistant.

### 3. Configurazione

*Impostazioni → Dispositivi e servizi → Aggiungi integrazione → Daikin Heat Pump Control*.
L'integrazione elenca i nodi ESPHome trovati; assegnare un nodo a ogni bus. I nodi segnati con `*`
usano ancora il firmware precedente; i loro bus partono non appena viene installato il firmware del
bridge. Un nodo si può anche inserire con host, porta e chiave API.

### 4. Firmware del bridge

Installare il firmware del bridge solo dopo aver aggiornato e configurato l'integrazione: una versione
precedente dell'integrazione non funziona con il firmware attuale del bridge.

1. Copiare l'esempio adatto da [`examples/`](examples) accanto alla propria configurazione ESPHome:
   - `daikin-can-bridge.yaml` – CAN
   - `daikin-uart-bridge.yaml` – UART
   - `daikin-can-uart-bridge.yaml` – entrambi i bus su un ESP32
2. Adattare i valori segnati con `# Adjust`: nome del nodo, scheda, pin e i nomi dei propri secret
   (`wifi_ssid`, `wifi_password`, `daikin_api_key`, `daikin_ota_password`). Se si sostituisce un nodo
   con il firmware precedente, mantenerne il `name`.
3. Compilare e installare.

Durante la compilazione ESPHome carica il componente del bridge da questo repository; tutto il resto
è nell'esempio. Il bridge non può girare insieme ai componenti precedenti sullo stesso ESP32; in tal
caso la compilazione si interrompe con un messaggio. Per una versione fissa impostare `ref:` sotto
`external_components` su un tag di rilascio invece di `main`.

## Opzioni

*Configura* sull'integrazione:

- **Bus e interrogazione**: intervallo di interrogazione (globale e per gruppo), offset e limiti dei
  controlli del codice di errore, unità esterna e protocollo UART.
- **Dashboard**: pannello nella barra laterale sì/no, valori esterni (COP, potenza elettrica,
  temperatura ambiente, …) e le righe del riquadro informativo.

## Dashboard

Il pannello *Pompa di calore* mostra lo schema con tutti i valori. La card è disponibile in ogni
dashboard senza risorsa:

```yaml
type: custom:daikin-heat-pump-card
```

L'aspetto (layout, animazioni, colori) si imposta nell'editor della card o, per il pannello, con
l'icona dell'ingranaggio (amministratori).

## Ripresa delle statistiche precedenti

Chi ha usato i precedenti componenti ESPHome e ha rispettato l'ordine dell'installazione riceve la
segnalazione *Riprendere le misure delle precedenti entità ESPHome*. Mostra un'anteprima e copia le
statistiche orarie delle entità precedenti in quelle nuove. Senza l'ultimo firmware precedente (vedi
*Installazione*, passo 1) non c'è nulla da riprendere.

## Risoluzione dei problemi

- **Segnalazione "Aggiornare il firmware bridge"**: sul nodo gira un firmware del bridge più vecchio;
  installare l'esempio attuale.
- **Nessun valore UART**: le entità UART compaiono appena il protocollo dell'unità interna è
  riconosciuto, di solito in pochi secondi. Se non succede, impostare il protocollo (I o S) nelle opzioni.
- **Diagnostica**: *Scarica diagnostica* sull'integrazione contiene lo stato dei bridge, gli ultimi
  frame e i valori.

## Sviluppo

```bash
pytest                                   # test con pompa di calore ed ESP simulati
pytest -m e2e                            # firmware del bridge sulla piattaforma host di ESPHome
ruff check . && ruff format --check .
mypy -p custom_components.daikin_heat_pump_control
cd frontend-src && npm ci && npm run lint && npm test && npm run build
```

## Marchi

Questo progetto non è affiliato, approvato né collegato a Daikin Industries, Ltd. o alle sue società
controllate. Daikin, Rotex, Altherma ed ECH₂O sono marchi dei rispettivi proprietari; sono citati solo
per indicare con quali apparecchi funziona l'integrazione.

## Licenza

[Apache License 2.0](LICENSE)
