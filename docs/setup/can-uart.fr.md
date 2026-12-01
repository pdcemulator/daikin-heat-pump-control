[English](can-uart.md) | [Deutsch](can-uart.de.md) | [Italiano](can-uart.it.md) | **Français**

# CAN + UART sur un ESP32

Un seul ESP32 dessert les deux bus : le transceiver CAN sur **J13**, l'interface série sur **X10A**.
Pratique quand les deux connecteurs sont proches ou pour économiser du matériel. Les deux bus
fonctionnent indépendamment, chacun avec son propre tampon et sa propre temporisation.

[← Vue d'ensemble et bases](README.fr.md)

> [!WARNING]
> **Coupe l'alimentation de l'unité intérieure et de l'unité extérieure avant d'ouvrir l'appareil.**

![ATOM S3 Lite avec ATOM CAN sur J13 et port Grove sur X10A](images/atom-both-buses.svg)

## 1. Matériel

Un [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) avec
l'[ATOM CAN](https://docs.m5stack.com/en/atom/atom_can) : l'ATOM CAN pour J13, le port Grove pour
X10A. D'autres cartes ESP32 conviennent comme décrit dans les sections matériel du
[CAN](can.fr.md#1-matériel) et de l'[UART](uart.fr.md#1-matériel).

## 2. Exemple

[`examples/daikin-can-uart-bridge.yaml`](../../examples/daikin-can-uart-bridge.yaml). Adapte les
lignes marquées `# Adjust` :

| Réglage | Valeur par défaut |
|---|---|
| `name`, `friendly_name` | `daikin-can-uart` |
| `board` | `esp32-s3-devkitc-1` |
| `canbus` → `tx_pin` / `rx_pin` | `GPIO5` / `GPIO6` (ATOM CAN) |
| `uart` → `tx_pin` / `rx_pin` | `GPIO1` / `GPIO2` (port Grove) |

## 3. Flasher

Comme décrit dans [Bases → Flasher l'ESP32](README.fr.md#flasher-lesp32).

## 4. Raccorder

1. **Coupe l'alimentation** (unité intérieure et extérieure).
2. ATOM CAN sur **J13** : comme dans [CAN → Raccorder](can.fr.md#4-raccorder).
3. Port Grove sur **X10A** : comme dans [UART → Raccorder](uart.fr.md#4-raccorder).
4. Alimentation : par le 5 V de X10A **ou** par USB, pas les deux.

## 5. Ajouter à Home Assistant

Ajoute le nœud dans l'intégration ESPHome, puis *Ajouter une intégration → Daikin Heat Pump Control*
et choisis **le même nœud** pour le bus CAN et le bus UART (il est présélectionné pour les deux).
Choisis ton unité extérieure et, si elle est dans la liste, ton unité intérieure.

Tu avais deux ESP32 et passes à un seul ? *⋮ → Reconfigurer → Rechercher parmi les appareils
ESPHome* et attribue le nouveau nœud aux deux bus.

## 6. Vérifier et dépanner

Voir [CAN → Vérifier](can.fr.md#6-vérifier), [UART → Vérifier](uart.fr.md#6-vérifier) et
[Dépannage général](README.fr.md#dépannage-général).
