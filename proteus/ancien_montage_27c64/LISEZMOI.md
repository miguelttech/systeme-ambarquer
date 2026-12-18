# Ancien montage : un compteur et 4 EPROM 27C64

Ces fichiers décrivent le **premier montage** du feu (celui du tutoriel) : un seul 74HC4040, A12 à la masse,
4 EPROM 27C64 de 8 Ko, 16 images de 256 ms. Ils ne servent plus pour le projet actuel
(`../feu_pharmacie.pdsprj`, 27C512 + U7), et sont gardés pour l'historique et pour le tutoriel.

| Fichier | Rôle |
|---|---|
| `generer_bins.py` | Ancien générateur : 4 fichiers de **8 192 octets** (27C64). |
| `cabler.py` | Ancien script de câblage du schéma à partir de `feu_pharmacie_base.pdsprj`. |
| `CABLAGE.md` | Brochage de l'ancien montage. |
| `apercu_trames.txt` | Les 16 images de l'ancienne animation. |

**Attention.** Ne lancez pas `generer_bins.py` dans `proteus/` : il remplacerait les fichiers de 64 Ko du
montage actuel par des fichiers de 8 Ko, et l'écran resterait faux. Pour le montage actuel, utilisez
`animations/generer.py` (voir le README à la racine).
