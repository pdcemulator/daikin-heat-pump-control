[English](can.md) | [Deutsch](can.de.md) | [Italiano](can.it.md) | **Français**

# Bridge CAN

Un ESP32 avec un transceiver CAN sur le bus système **J13** du régulateur RoCon. Il lit les valeurs de
la pompe à chaleur et écrit les réglages. C'est le début habituel ; le [bridge UART](uart.fr.md) peut
suivre plus tard.

[← Vue d'ensemble et bases](README.fr.md)

> [!WARNING]
> **Coupe l'alimentation de l'unité intérieure et de l'unité extérieure avant d'ouvrir l'appareil.**

## 1. Matériel

| Éprouvé et simple | Fonctionne aussi |
|---|---|
| [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) + [ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) – s'emboîtent, sans soudure | [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U) + [Unit Mini CAN](https://docs.m5stack.com/en/unit/Unit-Mini%20CAN) ; tout ESP32 avec CAN à 20 kbit/s (p. ex. ESP32-S3) + un transceiver 3,3 V comme le SN65HVD230 |

En plus : un câble USB-C avec lignes de données, une courte paire torsadée et un bloc d'alimentation
USB. Le [tableau d'ESPHome](https://esphome.io/components/canbus/esp32_can) indique les débits CAN
des variantes d'ESP32.

## 2. Exemple

[`examples/daikin-can-bridge.yaml`](../../examples/daikin-can-bridge.yaml). Adapte les lignes marquées
`# Adjust` :

| Réglage | Valeur par défaut | À changer si |
|---|---|---|
| `name`, `friendly_name` | `daikin-can` | tu veux un autre nom |
| `board` | `esp32-s3-devkitc-1` | ta carte n'est pas un ESP32-S3 |
| `canbus` → `tx_pin` / `rx_pin` | `GPIO5` / `GPIO6` (ATOM S3 Lite + ATOM CAN) | ton transceiver est sur d'autres broches |

## 3. Flasher

Prépare `secrets.yaml` une fois et flashe l'exemple comme décrit dans
[Bases → Flasher l'ESP32](README.fr.md#flasher-lesp32).

## 4. Raccorder

![Câblage CAN : ESP32, transceiver CAN et connecteur J13 de la RoCon BM1](images/can-wiring.svg)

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

   `CAN-H` et `CAN-L` doivent être **torsadés** ensemble (une paire torsadée, p. ex. d'un câble
   réseau ou téléphonique), sur toute la longueur jusqu'à J13.

4. Une sonde d'ambiance ou un module mélangeur (RoCon U1, M1) sur J13 reste ; branche l'ESP32
   **en parallèle** sur les mêmes bornes.
5. Transceiver vers l'ESP32 : `TXD` ← `GPIO5` (TX), `RXD` → `GPIO6` (RX), `VCC` et `GND`. Avec
   l'ATOM S3 Lite et l'ATOM CAN, il suffit de les emboîter.
6. Alimente l'ESP32 avec un bloc USB.

Garde le câble court. N'ajoute pas de terminaison de 120 Ω – le bus est déjà
terminé dans les appareils ; si ton transceiver a une résistance commutable, laisse-la désactivée.

## 5. Ajouter à Home Assistant

Comme dans [Bases → Ajouter à Home Assistant](README.fr.md#ajouter-à-home-assistant) : ajoute le nœud
dans l'intégration ESPHome, puis *Ajouter une intégration → Daikin Heat Pump Control* et choisis-le
pour le **bus CAN**. Laisse le bus UART vide tant que tu n'as pas de bridge UART.

Les valeurs apparaissent en moins d'une minute ; le panneau *Pompe à chaleur* affiche le schéma.

## 6. Vérifier

En plus des [vérifications du bridge](README.fr.md#vérifier-le-bridge) :

| Entité de *Daikin Bridge …* | Bonne valeur |
|---|---|
| État du bus CAN | *Erreur active* (c'est le fonctionnement normal) |
| Erreurs d'émission CAN, erreurs de réception CAN, CAN bus-off | 0, ou augmentant seulement de temps en temps |

Les températures de départ et extérieure de l'appareil *Daikin CAN* doivent correspondre à
l'affichage de l'appareil.

## 7. Dépannage

| Problème | À vérifier |
|---|---|
| Pas de valeurs CAN, état du bus CAN *Bus désactivé* | `CAN-H` et `CAN-L` inversés, `CAN-GND` manquant, mauvais `tx_pin` / `rx_pin` |
| Pas de valeurs CAN, pas d'erreurs | ESP32 pas sur J13 (mauvais connecteur), transceiver sans alimentation |
| Plus : | [Dépannage général](README.fr.md#dépannage-général) |

## Ensuite

Tu veux aussi les valeurs du circuit frigorifique ? Ajoute le [bridge UART](uart.fr.md).
