# Rapport de performance

Ce rapport donne des chiffres **mesurés** (poids des fichiers et temps dans un vrai navigateur Chromium avec réseau et processeur ralentis), et dit clairement ce que ces mesures **ne prouvent pas**.

## 1. Ce qui a été fait dans cette étape

| Changement | Effet mesuré |
|---|---|
| **Les langues se chargent à la demande.** Le français reste dans l'application ; l'anglais, l'espagnol, l'italien, le portugais, le kiswahili et le lingála sont des petits fichiers (`lang-xx.js`) téléchargés seulement si la personne choisit cette langue. | `app.min.js` : 1 307 062 → **986 209 octets** (−321 Ko bruts). Le texte de 11 858 entrées est identique à avant (comparé un par un). |
| **Logo de l'en-tête et de la carte de bienvenue** : l'icône 192 px (38 Ko) remplace l'icône 512 px (225 Ko), même dessin, affichée en 34 / 46 / 50 pixels. | −183 Ko téléchargés à chaque première ouverture. |
| **Onglet Bénéfices de l'admin** : lecture limitée à la période choisie (30 jours par défaut, 3 000 commandes au plus) au lieu de toute la collection `orders`. | Nombre de lectures Firestore borné ; « Tout » reste possible, par choix explicite. |

## 2. Mesures dans un vrai navigateur

**Méthode.** Chromium réel, serveur de mesure avec compression **Brotli** (comme un hébergeur), cache vide à chaque passage (première visite). Deux réseaux simulés, avec processeur 4 fois plus lent (téléphone modeste) : **4G lente** (1,6 Mbit/s, 150 ms) et **3G** (400 kbit/s, 400 ms). Chaque chiffre est la **médiane** de 5 passages (4G lente) ou 3 passages (3G). « Avant » = copie exacte du projet juste avant ce travail ; « après » = version livrée. Aucune erreur JavaScript dans les deux versions (Firebase est remplacé par un faux objet, car l'environnement de travail ne l'atteint pas).

### Première ouverture d'un visiteur français (le cas courant)

| | 4G lente avant | 4G lente après | 3G avant | 3G après |
|---|---|---|---|---|
| Page prête (DOMContentLoaded) | 4 794 ms | **3 597 ms** (−25 %) | 18 615 ms | **13 751 ms** (−26 %) |
| Page complètement chargée | 7 154 ms | **5 955 ms** (−17 %) | 27 308 ms | **22 441 ms** (−18 %) |
| Octets téléchargés | 1 250 Ko | **1 009 Ko** (−19 %) | 1 250 Ko | **1 009 Ko** |

### Première ouverture d'un visiteur dont le téléphone est en anglais

Le fichier de sa langue est demandé tout de suite (en parallèle du reste), pas après.

| | 4G lente avant | 4G lente après | 3G avant | 3G après |
|---|---|---|---|---|
| Texte affiché en anglais | 4 796 ms | **3 707 ms** | 18 599 ms | **14 197 ms** |
| Octets téléchargés | 1 250 Ko | 1 031 Ko | 1 250 Ko | 1 031 Ko |

### D'où vient le gain

| Étape | Octets (visiteur français) | Page prête 4G lente |
|---|---|---|
| Avant | 1 250 Ko | 4 794 ms |
| Après la découpe des langues seule | 1 192 Ko (−59 Ko) | 4 425 ms (−0,4 s) |
| Après le logo allégé aussi | 1 009 Ko (−183 Ko de plus) | 3 597 ms |

**Ce qui n'a pas changé** : le temps de calcul JavaScript (≈ 400 à 480 ms mesurés, identique avant et après, à la marge d'erreur près). Le gain vient du **téléchargement**, pas du calcul.

### Changer de langue

| Cas | 4G lente | 3G |
|---|---|---|
| Français → espagnol (fichier de 23 Ko à télécharger) | **0,30 s** | **0,89 s** |
| Repasser sur une langue déjà chargée | ≈ 10 ms, aucune requête | ≈ 16 ms, aucune requête |

### Pannes et retours

| Situation | Résultat vérifié dans le navigateur |
|---|---|
| Pas de réseau au moment de changer de langue | La langue actuelle reste, le sélecteur revient dessus, message rouge « Impossible de charger cette langue. Vérifie ta connexion puis réessaie. », le choix enregistré ne change pas, aucune erreur. |
| Le réseau revient, la personne réessaie | La langue s'applique. |
| Ouverture en anglais sans réseau pour le fichier de langue | Texte en français (jamais de texte vide ni de clé brute) ; **dès que la connexion revient, l'anglais s'applique tout seul**. |
| Fichier de langue qui ne répond jamais | Abandon propre après 12 s. |
| Choix qui change vite (anglais puis espagnol) | Le dernier choix gagne, même si les fichiers arrivent dans le désordre. |

### Deuxième visite (cache du navigateur), visiteur anglais, 4G lente

| | 1re visite | 2e visite |
|---|---|---|
| Octets téléchargés | 1 031 Ko | **11,7 Ko** |
| Texte affiché en anglais | 3 642 ms | **592 ms** |
| `app.min.js` et `lang-en.js` redemandés au serveur | — | **non** (cache d'un an, nom versionné) |

## 3. Poids des fichiers (octets)

| Fichier | Avant : brut / gzip / brotli | Après : brut / gzip / brotli |
|---|---|---|
| `app.min.js` | 1 307 062 / 349 637 / 271 517 | **986 209 / 254 266 / 210 603** |
| `translations.js` (dans `app.min.js`) | 462 606 / 125 343 / 92 672 | 104 222 / 29 237 / 27 891 (français + moteur) |
| `index.html` | 191 838 / 37 119 / 32 255 | 193 020 / 37 642 / 32 806 (+ 1,2 Ko bruts, + 0,5 Ko compressés : le démarrage anticipé des langues) |
| `app.min.css` | 176 182 / 33 224 | inchangé |
| `sw.js` | 15 638 / 5 776 | inchangé |

| Pack de langue (chargé à la demande) | Brut | gzip | brotli |
|---|---|---|---|
| `lang-en.js` | 84 904 | 23 104 | 21 995 |
| `lang-es.js` | 89 887 | 24 662 | 23 521 |
| `lang-it.js` | 90 339 | 24 369 | 23 476 |
| `lang-pt.js` | 89 981 | 24 832 | 23 794 |
| `lang-sw.js` (kiswahili, bêta) | 8 360 | 3 365 | 3 283 |
| `lang-ln.js` (lingála, bêta) | 6 009 | 2 487 | 2 380 |

Les packs ne sont **pas** minifiés : ce sont les fichiers à modifier pour corriger un texte (puis `node tools/build.js`).

## 4. Ce qui est téléchargé à chaque première ouverture (version livrée)

46 requêtes, 1 009 Ko compressés (vidéos d'intro non comptées). Les plus gros :

| Fichier | Taille |
|---|---|
| `app.min.js` | 206 Ko |
| `logo-mark.png` | 124 Ko |
| `hero-phones-v2.webp` | 78 Ko |
| `cn-serif.woff2` | 40 Ko |
| `cn-pop-500/700.woff2` (titres, v55) | 9 Ko chacune |
| 6 polices de modèles de sites (`cn-adv`, `cn-bon`, `cn-cho`, `cn-pag`, `cn-sch`) | 18 à 24 Ko chacune, chargées seulement si le modèle les utilise |
| `icon-192-v2.png` | 38 Ko |
| `academy-hub.js` | 33 Ko |
| page `/` (HTML) | 32 Ko |
| `messaging-pro.js` | 31 Ko |
| `app.min.css` | 29 Ko |
| 4 polices (`cn-inter-400/500/600`, `cn-display-600`) | 24 à 26 Ko chacune |
| `panel-store.js` | 24 Ko |

## 5. Mécanismes qui accélèrent déjà les visites suivantes

| Mécanisme | Effet |
|---|---|
| `app.min.js`, `app.min.css` et **les packs de langue** : cache d'**1 an** (`immutable`), nom versionné par empreinte | Après la 1re visite, rien à retélécharger tant que le fichier ne change pas. |
| Images, polices : cache 7 jours + mise à jour en arrière-plan | Affichage immédiat, rafraîchi discrètement. |
| Vidéos d'intro : cache d'1 an | Pas de retéléchargement. |
| `sw.js` et `manifest.json` : toujours revérifiés | Les mises à jour arrivent (on change `CACHE_NAME` à chaque livraison). |
| Service worker (PWA) | L'application démarre depuis la mémoire du téléphone. |
| `/api/*` : jamais en cache | Les soldes et les statuts sont toujours à jour. |
| Compression, `defer` sur le script principal, repli automatique si le fichier regroupé échoue | Affichage sans blocage, avec secours. |

## 6. Points faibles restants (mesurés)

| Point | Pourquoi c'est un souci | Gain possible |
|---|---|---|
| `logo-mark.png` : 124 Ko | Plus gros fichier après le script ; affiché en 240 px de large. | Version WebP ou PNG optimisée, **sans changer le dessin** (à valider avec toi). |
| `hero-phones-v2.webp` : 78 Ko | Image de l'accueil. | Version plus légère ou chargement différé sous l'écran. |
| 5 polices : ≈ 142 Ko | Téléchargées à l'ouverture. | Garder 3 graisses au lieu de 4 ; « sous-ensemble » des caractères réellement utilisés. |
| Modules JS chargés au démarrage (`academy-hub.js`, `messaging-pro.js`, `panel-store.js` : ≈ 88 Ko) | Rarement utiles dès la 1re seconde. | Les charger quand la personne ouvre le service. |
| `script.js` est un seul gros bloc | Tout est analysé même si on n'ouvre qu'un service. | Découpage par service. Chantier important. |
| `index.html` de 32 Ko compressés | Contient l'écran de tous les services. | Charger les écrans rares à la demande. |
| `icon-512-v2.png` (225 Ko) | Reste nécessaire pour l'installation de l'application (manifest). | Version optimisée du même dessin. |
| Onglet **Tableau de bord** de l'admin lit encore `users` et `orders` en entier (`loadStats`) | Coût de lecture croissant. | Compteurs agrégés. |

## 7. Ce que ces mesures ne prouvent pas

- Ce sont des mesures **de laboratoire** (réseau et processeur simulés), pas des téléphones réels : l'ordre de grandeur est fiable, pas le chiffre exact sur ton téléphone.
- Les bibliothèques Firebase (chargées depuis les serveurs de Google) ne sont **pas** incluses : elles étaient injoignables et ont été remplacées par un faux objet, de la même façon avant et après.
- Les vidéos d'intro ne sont pas comptées (identiques avant et après).
- Aucun test de charge (nombre de personnes en même temps).
- Un visiteur dont le fichier de langue arrive après l'ouverture voit brièvement le texte en français avant la bascule (en général le fichier arrive avant : il est demandé en même temps que le script principal). Avant cette étape, ce visiteur voyait déjà le français jusqu'à l'exécution du script principal.
- Hors ligne, une langue **jamais ouverte avant** ne peut pas être choisie (message clair) ; une langue déjà utilisée reste disponible grâce au cache.

## 8. Coût Firestore et serveur

- Les tâches automatiques tournent **1 fois par jour** (6 h et 8 h) : compatible avec la formule gratuite Vercel.
- Les files de paiement (SasPay) sont lues par **pages limitées** (3 à 5 pages) : coût de lecture borné.
- Le rapport financier lit au maximum **5 000 lignes** du relevé : coût borné.
- L'onglet **Bénéfices** lit au maximum **3 000 commandes** (période choisie) ; seul le choix « Tout (peut être lent) » relit toute la collection.
- Le réglage « services par pays » est lu **une fois par minute au plus** par le serveur (mémoire de 60 s).
