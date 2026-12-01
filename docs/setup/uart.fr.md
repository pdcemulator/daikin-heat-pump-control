[English](uart.md) | [Deutsch](uart.de.md) | [Italiano](uart.it.md) | **Français**

# Bridge UART

Un ESP32 sur l'interface série **X10A** de l'unité intérieure. Il lit les valeurs du circuit
frigorifique et de l'unité extérieure (compresseur, ventilateur, détendeur, pressions,
sous-refroidissement, surchauffe). En général il s'ajoute au [bridge CAN](can.fr.md) ; il fonctionne
aussi seul.

[← Vue d'ensemble et bases](README.fr.md)

> [!WARNING]
> **Coupe l'alimentation de l'unité intérieure et de l'unité extérieure avant d'ouvrir l'appareil.**

## 1. Matériel

| Éprouvé et simple | Fonctionne aussi |
|---|---|
| [M5Stack ATOM S3 Lite](https://docs.m5stack.com/en/core/AtomS3%20Lite) ou [AtomS3U](https://docs.m5stack.com/en/core/AtomS3U), raccordé par le port Grove | un autre ESP32 **avec un convertisseur de niveau** 3,3 V ↔ 5 V |

En plus : un câble USB-C avec lignes de données et quatre fils.

> [!NOTE]
> X10A travaille avec des **signaux 5 V**. L'ATOM S3 Lite et l'AtomS3U y fonctionnent depuis des
> années sans convertisseur de niveau ; avec d'autres cartes, utilise un convertisseur de niveau,
> sinon l'entrée de l'ESP32 peut être endommagée.

## 2. Exemple

[`examples/daikin-uart-bridge.yaml`](../../examples/daikin-uart-bridge.yaml). Adapte les lignes
marquées `# Adjust` :

| Réglage | Valeur par défaut | À changer si |
|---|---|---|
| `name`, `friendly_name` | `daikin-uart` | tu veux un autre nom |
| `board` | `esp32-s3-devkitc-1` | ta carte n'est pas un ESP32-S3 |
| `uart` → `tx_pin` / `rx_pin` | `GPIO1` / `GPIO2` (port Grove de l'ATOM S3 Lite) | tu utilises d'autres broches |

Les paramètres série (9600 bauds, 8E1) sont fixés ; l'intégration prend le protocole de l'appareil
(I ou S) de l'unité intérieure ou le détecte elle-même.

## 3. Flasher

Flashe l'exemple comme décrit dans [Bases → Flasher l'ESP32](README.fr.md#flasher-lesp32). Si tu as
déjà installé le bridge CAN, `secrets.yaml` est prêt.

## 4. Raccorder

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

## 5. Ajouter à Home Assistant

Ajoute le nœud dans l'intégration ESPHome (voir [Bases](README.fr.md#ajouter-à-home-assistant)).
Ensuite :

- **Le CAN fonctionne déjà :** sur l'intégration *⋮ → Reconfigurer → Rechercher parmi les appareils
  ESPHome*, choisis le nouveau nœud pour le **bus UART** et laisse le bus CAN tel quel.
- **UART seul :** *Ajouter une intégration → Daikin Heat Pump Control* et choisis le nœud pour le
  **bus UART**.

Choisis ensuite ton **unité extérieure** et, si elle est dans la liste, ton **unité intérieure** ;
le protocole vient de l'unité intérieure ou est détecté automatiquement. Les deux se changent plus
tard sous *Configurer → Bus et interrogation → Appareils*.

## 6. Vérifier

En plus des [vérifications du bridge](README.fr.md#vérifier-le-bridge) : l'appareil *Daikin UART*
affiche en moins d'une minute la vitesse du compresseur, le ventilateur, la température extérieure et
la pression du fluide. Les valeurs que l'unité extérieure choisie n'offre pas ne sont pas créées ou
restent *indisponibles*.

## 7. Dépannage

| Problème | À vérifier |
|---|---|
| Pas de valeurs UART | TX et RX inversés, GND manquant, niveau 5 V sans convertisseur ; si la détection échoue, force le protocole (I ou S) dans les options sous *Protocole (dépannage)* |
| Valeurs UART en partie *indisponibles* | Normal pour les registres que ton unité extérieure n'a pas ; vérifie que la bonne unité extérieure est choisie |
| Plus : | [Dépannage général](README.fr.md#dépannage-général) |
