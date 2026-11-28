[English](README.md) | [Deutsch](README.de.md) | [Italiano](README.it.md) | **Français**

# Daikin Heat Pump Control

Intégration Home Assistant pour les pompes à chaleur Daikin avec régulateur RoCon (Rotex HPSU, Daikin
Altherma, ECH₂O). Elle lit et écrit les valeurs de la RoCon via CAN et lit les valeurs de l'unité extérieure via UART
(série). Une ou deux cartes ESP32 avec un petit firmware ESPHome servent de bridge ; toute la
logique tourne dans Home Assistant.

## Fonctions

- CAN : environ 110 valeurs de la RoCon (températures, débit, pression, mode de fonctionnement, code
  d'erreur, réglages, compteurs d'énergie) ; les réglages peuvent être écrits (number, select, switch).
- UART : valeurs du circuit frigorifique (compresseur, ventilateur, détendeur, pressions, surchauffe,
  sous-refroidissement) ; protocole I ou S détecté automatiquement ; 13 unités extérieures.
- Valeurs calculées : puissance thermique, écart, différences, valeurs lissées ; contrôles du code
  d'erreur ; dégivrage optimisé ; bouton pour une production d'eau chaude.
- Panneau « Pompe à chaleur » dans la barre latérale et carte `custom:daikin-heat-pump-card` avec le
  schéma de la pompe à chaleur (clair, sombre, pétrole), animations et toutes les valeurs.

## Prérequis

- Home Assistant 2026.11 ou plus récent.
- Un ESP32 avec un transceiver CAN sur le bus CAN du régulateur RoCon et/ou un ESP32 sur le connecteur
  X10A de l'unité intérieure (les deux bus sur un seul ESP32 sont possibles).
- ESPHome 2026.11 ou plus récent pour compiler le firmware du bridge.

## Installation

> [!IMPORTANT]
> **Vous utilisiez les anciens composants ESPHome ?** Respecter l'ordre ci-dessous. Les statistiques
> (historique) des anciennes entités ne peuvent être reprises que tant que l'ESP32 utilise encore la
> **dernière version** de [Daikin-Rotex-HPSU-CAN](https://github.com/Trunks1982/Daikin-Rotex-HPSU-CAN) ou [esphome-components (UART)](https://github.com/wrfz/esphome-components) et
> que cette intégration est configurée avec. Une fois le firmware du bridge flashé, plus rien ne peut
> être repris (sauf à reflasher le dernier ancien firmware).

### 1. Mettre à jour les anciens composants ESPHome (seulement s'ils étaient utilisés)

Si vos cartes ESP32 utilisent les anciens composants ESPHome [Daikin-Rotex-HPSU-CAN](https://github.com/Trunks1982/Daikin-Rotex-HPSU-CAN) et/ou
[esphome-components (UART)](https://github.com/wrfz/esphome-components), les mettre d'abord à jour vers leur dernière version et les
flasher. Leur firmware indique alors à l'intégration quelle entité correspond à quelle valeur, afin
qu'elle puisse reprendre de façon fiable les statistiques des anciennes entités (voir *Reprise des
anciennes statistiques*).

### 2. Intégration

1. Ouvrir le Marketplace (*Paramètres → Marketplace*) et, via le menu ⋮, ajouter `https://github.com/wrfz/daikin-heat-pump-control` comme dépôt
   personnalisé (catégorie *Intégration*). Une connexion GitHub est nécessaire.
2. Installer *Daikin Heat Pump Control* et redémarrer Home Assistant.

### 3. Configuration

*Paramètres → Appareils et services → Ajouter une intégration → Daikin Heat Pump Control*.
L'intégration liste les nœuds ESPHome trouvés ; attribuer un nœud à chaque bus. Les nœuds marqués `*`
utilisent encore l'ancien firmware ; leurs bus démarrent dès que le firmware du bridge est flashé. Un
nœud peut aussi être saisi par hôte, port et clé API.

### 4. Firmware du bridge

Ne flasher le firmware du bridge qu'une fois l'intégration mise à jour et configurée : une version
antérieure de l'intégration ne fonctionne pas avec le firmware actuel du bridge.

1. Copier l'exemple adapté de [`examples/`](examples) à côté de sa configuration ESPHome :
   - `daikin-can-bridge.yaml` – CAN
   - `daikin-uart-bridge.yaml` – UART
   - `daikin-can-uart-bridge.yaml` – les deux bus sur un ESP32
2. Adapter les valeurs marquées `# Adjust` : nom du nœud, carte, broches et noms de ses secrets
   (`wifi_ssid`, `wifi_password`, `daikin_api_key`, `daikin_ota_password`). En remplaçant un nœud doté
   de l'ancien firmware, conserver son `name`.
3. Compiler et flasher.

À la compilation, ESPHome charge le composant du bridge depuis ce dépôt ; tout le reste se trouve
dans l'exemple. Le bridge ne peut pas fonctionner avec les anciens composants sur le même ESP32 ; la
compilation s'arrête alors avec un message. Pour une version figée, mettre `ref:` sous
`external_components` sur un tag de version au lieu de `main`.

## Options

*Configurer* sur l'intégration :

- **Bus et interrogation** : intervalle d'interrogation (global et par groupe), décalages et limites
  des contrôles du code d'erreur, unité extérieure et protocole UART.
- **Tableau de bord** : panneau dans la barre latérale oui/non, valeurs externes (COP, puissance
  électrique, température ambiante, …) et les lignes de l'encadré d'informations.

## Tableau de bord

Le panneau *Pompe à chaleur* affiche le schéma avec toutes les valeurs. La carte est disponible dans
chaque tableau de bord sans ressource :

```yaml
type: custom:daikin-heat-pump-card
```

L'apparence (disposition, animations, couleurs) se règle dans l'éditeur de la carte ou, pour le
panneau, avec l'icône d'engrenage (administrateurs).

## Reprise des anciennes statistiques

Si vous utilisiez les anciens composants ESPHome et avez respecté l'ordre de l'installation, le
problème *Reprendre les mesures des anciennes entités ESPHome* apparaît dans les réparations. Il montre
un aperçu et copie les statistiques horaires des anciennes entités vers les nouvelles. Sans le dernier
ancien firmware (voir *Installation*, étape 1), il n'y a rien à reprendre.

## Dépannage

- **Problème « Mettre à jour le firmware bridge »** : le nœud utilise un firmware de bridge plus ancien ;
  flasher l'exemple actuel.
- **Aucune valeur UART** : les entités UART apparaissent dès que le protocole de l'unité intérieure
  est détecté, en général en quelques secondes. Sinon, régler le protocole (I ou S) dans les options.
- **Diagnostic** : *Télécharger le diagnostic* sur l'intégration contient l'état des bridges, les
  dernières trames et les valeurs.

## Développement

```bash
pytest                                   # tests avec pompe à chaleur et ESP simulés
pytest -m e2e                            # firmware du bridge sur la plateforme hôte d'ESPHome
ruff check . && ruff format --check .
mypy -p custom_components.daikin_heat_pump_control
cd frontend-src && npm ci && npm run lint && npm test && npm run build
```

## Marques

Ce projet n'est ni affilié, ni approuvé, ni lié à Daikin Industries, Ltd. ou à ses filiales. Daikin,
Rotex, Altherma et ECH₂O sont des marques de leurs propriétaires respectifs ; elles ne sont citées que
pour indiquer avec quels appareils l'intégration fonctionne.

## Licence

[Apache License 2.0](LICENSE)
