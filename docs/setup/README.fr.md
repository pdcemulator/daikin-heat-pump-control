[English](README.md) | [Deutsch](README.de.md) | [Italiano](README.it.md) | **Français**

# Installer le bridge (ESP32)

L'intégration communique avec la pompe à chaleur par un ou deux ESP32. Ils exécutent un petit
firmware ESPHome, le **bridge** : il transmet les trames du bus CAN et de l'interface série (UART) à
Home Assistant et inversement. Toute la logique se trouve dans Home Assistant ; le firmware ne doit
donc être reflashé que rarement.

![Vue d'ensemble : Home Assistant, les bridges ESP32 et les connecteurs de l'unité intérieure](images/overview.svg)

| Bus | Connecteur | Ce qu'il apporte |
|---|---|---|
| **CAN** | `J13` sur la carte RoCon BM1 | Valeurs et réglages du régulateur RoCon – lecture **et** écriture |
| **UART** | `X10A` sur la carte A1P | Valeurs du circuit frigorifique et de l'unité extérieure – lecture seule |

Tu peux utiliser un seul bus ou les deux. Les deux bus tiennent aussi sur un seul ESP32.

> [!WARNING]
> **Coupe l'alimentation de l'unité intérieure et de l'unité extérieure avant d'ouvrir l'appareil.**
> Les travaux sur la pompe à chaleur se font à tes propres risques ; la garantie et le support du
> fabricant peuvent être perdus. Personne dans ce projet n'accepte de responsabilité pour des dégâts.

> [!TIP]
> **Tu utilises encore les anciens composants ESPHome ?** Suis le
> [guide de migration](../migration.fr.md) – il conserve l'historique de tes entités. Le câblage reste
> tel quel.

## Sommaire

1. [Ce qu'il te faut](#1-ce-quil-te-faut)
2. [Choisir l'exemple](#2-choisir-lexemple)
3. [Préparer ESPHome](#3-préparer-esphome)
4. [Flasher l'ESP32](#4-flasher-lesp32)
5. [Raccorder le CAN](#5-raccorder-le-can)
6. [Raccorder l'UART](#6-raccorder-luart)
7. [Les deux bus sur un ESP32](#7-les-deux-bus-sur-un-esp32)
8. [Ajouter à Home Assistant](#8-ajouter-à-home-assistant)
9. [Vérifier le fonctionnement](#9-vérifier-le-fonctionnement)
10. [Dépannage](#10-dépannage)

## 1. Ce qu'il te faut

**Logiciel**

- Home Assistant 2026.11 ou plus récent avec l'intégration *Daikin Heat Pump Control* installée
  (voir le [README](../../README.fr.md#installation)).
- L'**ESPHome Device Builder** (application dans Home Assistant ou ESPHome sur ton ordinateur),
  version 2026.11 ou plus récente.
- Pour le premier flash : Google Chrome ou Microsoft Edge (Firefox et Safari ne peuvent pas
  communiquer avec les périphériques USB).

**Matériel**

| Pour | Éprouvé et simple | Fonctionne aussi |
|---|---|---|
| CAN | [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) + [ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) – s'emboîtent, sans soudure | [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U) + [Unit Mini CAN](https://docs.m5stack.com/en/unit/Unit-Mini%20CAN) ; tout ESP32 avec CAN à 20 kbit/s (p. ex. ESP32-S3) + un transceiver 3,3 V comme le SN65HVD230 |
| UART | ATOM S3 Lite ou AtomS3U sur le port Grove | un autre ESP32 **avec un convertisseur de niveau** 3,3 V ↔ 5 V |
| Les deux | un ATOM S3 Lite + ATOM CAN (UART sur le port Grove) | – |

En plus : un câble USB-C avec lignes de données, quelques fils (paire torsadée pour le CAN) et un
bloc d'alimentation USB si l'ESP32 n'est pas alimenté par la pompe à chaleur.

> [!NOTE]
> Le connecteur X10A travaille avec des **signaux 5 V**. L'ATOM S3 Lite et l'AtomS3U y fonctionnent
> depuis des années sans convertisseur de niveau ; avec d'autres cartes, utilise un convertisseur de
> niveau, sinon l'entrée de l'ESP32 peut être endommagée.

L'ESP32 doit gérer le CAN à 20 kbit/s ; le
[tableau d'ESPHome](https://esphome.io/components/canbus/esp32_can) indique les débits des variantes
d'ESP32.

## 2. Choisir l'exemple

Le dossier [`examples/`](../../examples) contient une configuration complète pour chaque montage :

| Exemple | Pour |
|---|---|
| [`daikin-can-bridge.yaml`](../../examples/daikin-can-bridge.yaml) | un ESP32 sur le CAN |
| [`daikin-uart-bridge.yaml`](../../examples/daikin-uart-bridge.yaml) | un ESP32 sur l'UART |
| [`daikin-can-uart-bridge.yaml`](../../examples/daikin-can-uart-bridge.yaml) | un ESP32 sur les deux bus |

Deux ESP32 (un par bus) sont un bon choix si J13 et X10A sont éloignés ou si les bus doivent rester
indépendants ; un seul ESP32 pour les deux économise du matériel. L'intégration gère les deux cas.

En général, seules les lignes marquées `# Adjust` sont à modifier :

| Réglage | Signification | Valeur des exemples |
|---|---|---|
| `name`, `friendly_name` | nom du nœud dans ESPHome et Home Assistant | `daikin-can`, `daikin-uart`, `daikin-can-uart` |
| `board` | ta carte ; `esp32-s3-devkitc-1` convient à l'ATOM S3 Lite et à la plupart des ESP32-S3 | `esp32-s3-devkitc-1` |
| `canbus` → `tx_pin` / `rx_pin` | broches vers le transceiver CAN | `GPIO5` / `GPIO6` (ATOM S3 Lite + ATOM CAN) |
| `uart` → `tx_pin` / `rx_pin` | broches vers X10A | `GPIO1` / `GPIO2` (port Grove de l'ATOM S3 Lite) |
| `ref` | version du composant bridge ; un tag de version la fige | `main` |

Tout le reste – débit, paramètres série, le bloc `daikin_bridge:` – reste tel quel. Tu peux
ajouter tes propres composants (capteurs, relais, …) à la fin du fichier. Ne déclare **pas** toi-même
les actions API du bridge ; le composant les apporte.

## 3. Préparer ESPHome

Les exemples lisent le Wi-Fi et les clés dans ton `secrets.yaml` (dans l'ESPHome Device Builder :
*⋮ → Secrets*). Ajoute :

```yaml
wifi_ssid: "MonWiFi"
wifi_password: "mon-mot-de-passe-wifi"
daikin_api_key: "…"        # 32 octets aléatoires, base64
daikin_ota_password: "…"   # mot de passe au choix pour les mises à jour par Wi-Fi
```

Pour obtenir une clé API : lors de la création d'un nouvel appareil (étape suivante), ESPHome en
affiche une – copie-la. Ou crée-la toi-même, p. ex. avec `openssl rand -base64 32`. L'intégration
reprend la clé de l'intégration ESPHome ; elle ne la demande que si le nœud n'y est pas ajouté.

## 4. Flasher l'ESP32

![Étapes : YAML d'exemple, premier flash par USB, mises à jour par Wi-Fi, Home Assistant](images/flow.svg)

**Dans l'ESPHome Device Builder**

1. **+ New device** → saisir un nom (p. ex. `daikin-can`) → *ESP32-S3* → passer l'installation.
2. Ouvrir le nouvel appareil avec **Edit** et remplacer tout le contenu par l'exemple choisi. Adapter
   les lignes marquées `# Adjust` ; garder le nom saisi à l'étape 1.
3. **Save**, puis **Install** :
   - *Plug into this computer* – brancher l'ESP32 en USB sur l'ordinateur du navigateur et choisir
     son port. Le navigateur compile et flashe le firmware ; la première compilation prend quelques
     minutes.
   - Ou *Manual download* → *Factory format* et flasher le fichier avec
     [web.esphome.io](https://web.esphome.io).
4. L'ESP32 redémarre et rejoint ton Wi-Fi. Dans l'ESPHome Device Builder, il passe à *Online*.

Désormais, les mises à jour passent par le Wi-Fi : *Install → Wirelessly*.

> [!TIP]
> **Le navigateur ne trouve pas la carte ?** Utilise un câble USB avec lignes de données. Mets la
> carte en mode téléchargement : sur l'ATOM S3 Lite, maintiens le bouton latéral environ deux secondes
> jusqu'à ce que la LED verte s'allume ; sur d'autres cartes, maintiens *BOOT* en branchant.

**En ligne de commande** (ESPHome sur ton ordinateur) : place l'exemple à côté de ton
`secrets.yaml`, puis `esphome run daikin-can-bridge.yaml`.

À la compilation, ESPHome charge le composant `daikin_bridge` depuis ce dépôt. Un message au sujet des
anciens composants (`daikin_rotex_can`, `daikin_rotex_uart`) signifie que le fichier en contient
encore des parties – elles ne peuvent pas fonctionner à côté du bridge.

## 5. Raccorder le CAN

![Câblage CAN : ESP32, transceiver CAN et connecteur J13 de la RoCon BM1](images/can-wiring.svg)

Le bus CAN de la RoCon est le bus système des sondes d'ambiance et des modules mélangeurs. L'ESP32 s'y
connecte comme un appareil de plus.

1. **Coupe l'alimentation** (unité intérieure et extérieure).
2. Ouvre l'unité intérieure et repère la carte **RoCon BM1** du régulateur. Le connecteur à 4 pôles
   **J13** est le bus système. Ses fils figurent dans le schéma de raccordement de l'unité
   intérieure : `CAN-H`, `CAN-L`, `CAN-GND`, `CAN-VCC`.
3. Raccorde le transceiver :

   | Transceiver | J13 |
   |---|---|
   | `CAN H` | `CAN-H` |
   | `CAN L` | `CAN-L` |
   | `GND` | `CAN-GND` |
   | – | `CAN-VCC` reste libre |

4. Si une sonde d'ambiance ou un module mélangeur (RoCon U1, M1) est déjà raccordé à J13, branche
   l'ESP32 **en parallèle** sur les mêmes bornes – le bus a de la place pour les deux.
5. Relie le transceiver à l'ESP32 : `TXD` ← `GPIO5` (TX), `RXD` → `GPIO6` (RX), `VCC` et `GND`. Avec
   l'ATOM S3 Lite et l'ATOM CAN, il suffit de les emboîter.
6. Alimente l'ESP32 avec un bloc USB (ou par X10A, voir plus bas).

Utilise une paire de fils courte et torsadée. N'ajoute pas de terminaison de 120 Ω – le bus est déjà
terminé dans les appareils ; si ton transceiver a une résistance commutable, laisse-la désactivée.

## 6. Raccorder l'UART

![X10A à 5 et 8 broches et leurs fils vers l'ESP32](images/uart-x10a.svg)

1. **Coupe l'alimentation** (unité intérieure et extérieure).
2. Le connecteur **X10A** se trouve sur la carte **A1P** de l'unité intérieure ; il est marqué sur la
   carte. Sur la HPSU, l'A1P est derrière la carte RoCon BM1, qu'il faut d'abord retirer. X10A est sous
   le cache en plastique noir à gauche ; il se détache avec deux clips. La notice de maintenance de
   ton appareil montre l'emplacement exact.
3. Selon l'appareil, X10A a **5 ou 8 broches**. La broche 1 est marquée sur la carte.

   | Broche (5 broches) | Broche (8 broches) | X10A | ESP32 |
   |---|---|---|---|
   | 1 | 1 | 5 V | 5 V – alimentation (facultative) |
   | 2 | 4 | TX | RX (`GPIO2`) |
   | 3 | 3 | RX | TX (`GPIO1`) |
   | 5 | 8 | GND | GND |

   Les autres broches restent libres. Le TX de l'appareil va au RX de l'ESP32 et inversement.

4. **Alimentation** : trois fils (TX, RX, GND) suffisent si l'ESP32 a son propre bloc USB. Le 5 V de
   X10A peut aussi l'alimenter – une HPSU compact 508 alimente sans problème deux ATOM S3 Lite et un
   ATOM CAN. Utilise **soit** la broche 5 V, **soit** un bloc USB, jamais les deux en même temps.

Les paramètres série (9600 bauds, 8E1) sont fixés dans l'exemple ; l'intégration détecte elle-même le
protocole de l'appareil (I ou S).

## 7. Les deux bus sur un ESP32

![ATOM S3 Lite avec ATOM CAN sur J13 et port Grove sur X10A](images/atom-both-buses.svg)

Avec l'exemple `daikin-can-uart-bridge.yaml`, un ATOM S3 Lite avec ATOM CAN dessert les deux bus :
l'ATOM CAN va sur J13 (section 5), le port Grove sur X10A (section 6). Les deux bus fonctionnent
indépendamment, chacun avec son propre tampon et sa propre temporisation.

## 8. Ajouter à Home Assistant

1. Home Assistant trouve le nouveau nœud et le propose dans l'intégration **ESPHome** (*Paramètres →
   Appareils et services*). Ajoute-le : l'intégration y reprend alors la clé API.
2. *Ajouter une intégration → Daikin Heat Pump Control*. L'intégration liste les nœuds ESPHome
   trouvés ; choisis le nœud pour le **CAN** et pour l'**UART** (le même pour les deux s'il dessert
   les deux bus). Un nœud peut aussi être saisi par hôte, port et clé API.
3. Avec l'UART : choisis ton **unité extérieure**. Le protocole reste sur *automatique*.
4. Sous *Configurer → Bus et interrogation → Appareils*, tu peux aussi choisir ton **unité
   intérieure**.

Les valeurs apparaissent en moins d'une minute ; le panneau *Pompe à chaleur* affiche le schéma.

## 9. Vérifier le fonctionnement

L'intégration crée un appareil par ESP32 (*Daikin Bridge …*) avec des entités de diagnostic :

| Entité | Bonne valeur |
|---|---|
| Connexion | connecté |
| Signal Wi-Fi | meilleur que −75 dBm |
| État du bus CAN | *Erreur active* (c'est le fonctionnement normal) |
| Erreurs d'émission CAN, erreurs de réception CAN, CAN bus-off | 0, ou augmentant seulement de temps en temps |
| Débordements du tampon CAN / UART | 0 |
| Version du bridge | la version de l'exemple actuel |

Regarde ensuite les valeurs des appareils *Daikin CAN* et *Daikin UART* – une température de départ
et une température extérieure qui correspondent à l'affichage de l'appareil sont bon signe.
*Télécharger les diagnostics* sur l'intégration montre les dernières trames de chaque bus.

## 10. Dépannage

| Problème | À vérifier |
|---|---|
| Le navigateur ne trouve pas de carte | Câble USB avec lignes de données, mode téléchargement (section 4), Chrome ou Edge |
| Le nœud reste hors ligne | Nom et mot de passe Wi-Fi dans `secrets.yaml`, signal à l'emplacement de la pompe à chaleur |
| Réparation *Mettre à jour le firmware bridge de …* | Le nœud exécute un firmware bridge plus ancien : flashe l'exemple actuel |
| Pas de valeurs CAN, état du bus CAN *Bus désactivé* | `CAN-H` et `CAN-L` inversés, `CAN-GND` manquant, mauvais `tx_pin` / `rx_pin` |
| Pas de valeurs CAN, pas d'erreurs | ESP32 pas sur J13 (mauvais connecteur), transceiver sans alimentation |
| Pas de valeurs UART | TX et RX inversés, GND manquant, niveau 5 V sans convertisseur ; si la détection échoue, règle le protocole (I ou S) dans les options |
| Valeurs UART en partie *indisponibles* | Normal pour les registres que ton unité extérieure n'a pas ; vérifie que la bonne unité extérieure est choisie |
| Les valeurs arrivent, l'écriture ne marche pas | Une autre instance de Home Assistant est maître du bridge ; appuie sur *Devenir maître* dans le panneau |
| La compilation s'arrête avec un message sur les anciens composants | Retire `daikin_rotex_can:` / `daikin_rotex_uart:` et leur entrée dans `external_components` |
