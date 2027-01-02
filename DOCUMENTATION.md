# Coeurnoh Universe — Documentation complète

Coeurnoh Universe est une plateforme multiservices (réseaux sociaux, sites web, entreprises, factures, emploi, académie, immobilier, voyages, réservations, événements, concours, alertes, boutique, portefeuille). Elle fonctionne comme une application installable sur téléphone (PWA), sur https://coeurnohuniverse.com/.

> **Un seul fichier.** Ce document regroupe toutes les notes du projet. Il remplace les anciens fichiers séparés du dossier `docs/` (`README.md`, `ARCHITECTURE.md`, `INSTALLATION-DEPLOIEMENT.md`, `DESIGN-SYSTEM.md`, `SECURITE.md`, `PERFORMANCE.md`, `AUDIT-ET-MATRICE.md`, `TESTS.md`, `A-CONFIGURER.md`, `FEUILLE-DE-ROUTE.md`). Ces notes ne servent qu'à lire et à se souvenir : l'application ne les utilise jamais.

## Sommaire

| Partie | À quoi elle sert |
|---|---|
| [Partie 1 : Les 5 règles qu'on ne casse jamais](#partie-1--les-5-règles-quon-ne-casse-jamais) | Les règles de base à ne jamais enfreindre. |
| [Partie 2 : Installation et déploiement](#partie-2--installation-et-déploiement) | Comment mettre à jour l'application et vérifier qu'elle marche. |
| [Partie 3 : Éléments extérieurs à configurer](#partie-3--éléments-extérieurs-à-configurer) | Les éléments qui dépendent de comptes extérieurs (clés, règles Firestore, facturation Firebase). |
| [Partie 4 : Feuille de route](#partie-4--feuille-de-route) | Ce qui reste à construire, dans l'ordre conseillé. |
| [Partie 5 : Audit et matrice](#partie-5--audit-et-matrice) | Le grand prompt, partie par partie : ce qui est fait, partiel ou à faire, et le tableau de tous les services. |
| [Partie 6 : Sécurité](#partie-6--sécurité) | Ce qui protège l'application, les failles trouvées et corrigées, les risques qui restent. |
| [Partie 7 : Architecture](#partie-7--architecture) | Comment l'application est construite : pages, fonctions serveur, base de données, argent. |
| [Partie 8 : Tests](#partie-8--tests) | Les tests réellement exécutés, ce qu'ils vérifient et ce qu'ils ne vérifient pas. |
| [Partie 9 : Performance](#partie-9--performance) | Les poids et les temps mesurés, et les améliorations possibles. |
| [Partie 10 : Design System](#partie-10--design-system) | Les couleurs, icônes et règles visuelles officielles de la marque. |

---

## Partie 1 : Les 5 règles qu'on ne casse jamais

1. **L'argent se calcule et s'écrit côté serveur**, dans une transaction, avec une ligne dans le relevé `wallet_transactions`. Jamais depuis le navigateur.
2. **Un paiement est « réussi » seulement après confirmation du fournisseur** (signature de la notification, puis revérification auprès du fournisseur).
3. **Aucun numéro de carte n'est stocké ni affiché** par l'application.
4. **`app.min.js`, `app.min.css` et `index.html` vont toujours ensemble** et ne se modifient jamais à la main : on lance `node tools/build.js` (aussi après avoir corrigé un texte dans un fichier de langue `lang-xx.js`).
5. **Vercel gratuit : 12 fonctions maximum** dans `api/` (déjà 12). Une nouvelle fonction se range dans une fonction existante.

---

## Partie 2 : Installation et déploiement

### Mettre à jour l'application (méthode habituelle, depuis le téléphone)

1. Dépose les fichiers reçus dans le dépôt GitHub **`main`**, chacun dans son dossier : à la racine (à côté de `script.js`), dans `api/`, dans `api/_lib/`, dans `tests/`, dans `docs/` (pour les notes, un seul fichier : `DOCUMENTATION.md`).
2. Vercel redéploie tout seul. Attends que le déploiement soit terminé (statut « Ready »).
3. **Ouvre l'application 2 fois** (la 1re fois elle télécharge la nouvelle version, la 2e l'active). Fais pareil pour la **page admin**.
4. Contrôle rapide : ouvre le menu → Portefeuille, puis l'admin → onglet Bénéfices → « Générer le rapport ».

> `index.html`, `app.min.js` et `app.min.css` se déposent **toujours ensemble**. Si un fichier de langue `lang-xx.js` a changé, `index.html` change aussi (son numéro de version) : on dépose les quatre ensemble.

> Les **nouveaux fichiers à la racine** de cette version : `lang-en.js`, `lang-es.js`, `lang-it.js`, `lang-pt.js`, `lang-de.js`, `lang-sw.js`, `lang-ln.js`, `admin-profit.js`, `admin-availability.js`. Ils se déposent à côté de `script.js`, comme les autres.

### Vérifier le projet sur un ordinateur (si tu en as un)

Prérequis : Node.js 20 ou plus (le contrôle automatique GitHub utilise Node 22). Aucune dépendance à installer pour les tests.

```
node tools/build.js           # reconstruit app.min.js, app.min.css et les empreintes de index.html (y compris celles des fichiers de langue lang-xx.js)
node tools/build.js --check   # vérifie que tout est à jour (échoue sinon)
node --test tests/*.test.js   # lance tous les tests (479 au dernier contrôle)
```

La vérification se lance aussi toute seule sur GitHub à chaque dépôt (fichier `ci.yml`, qui doit être rangé dans `.github/workflows/` pour être actif).

### À chaque livraison, on change les numéros de version

- `CACHE_NAME` dans `sw.js` (ex. `coeurnohboost-v42`) ;
- le numéro `V` dans `stability.js` et les `?v=` dans `auth-guard.js`, `menu-pro.js`, `messaging-pro.js`, `script.js`, `admin.html` ;
- le test `tests/admin-icons.test.js` qui vérifie ces numéros.

Sans cela, les téléphones gardent l'ancienne version en mémoire.

### Premier déploiement (nouvelle installation)

1. Créer un projet **Firebase** (Authentication : e-mail + Google ; Firestore).
2. Créer un projet **Vercel** relié au dépôt GitHub (branche `main`).
3. Ajouter les **variables d'environnement** listées dans [la partie « Éléments extérieurs à configurer »](#partie-3--éléments-extérieurs-à-configurer).
4. Coller les **règles Firestore** (par petits morceaux, jamais en fichier) et publier.
5. Déclarer le domaine `coeurnohuniverse.com` dans Vercel.
6. Déclarer chez chaque fournisseur de paiement l'adresse de notification : `https://coeurnohuniverse.com/api/payment-webhook?provider=<nom>` (`saspay`, `cryptomus`, `mbotepay`, `optgateway`) ; pour SasPay l'adresse courte `https://coeurnohuniverse.com/api/webhooks/saspay` est équivalente.

### Retour en arrière

- **Code** : dans Vercel → Deployments → choisir la version précédente → « Promote to Production ». C'est immédiat.
- **Données** : l'admin peut exporter une sauvegarde par collection (onglet « Exploitation : assistance, sauvegarde, journal » de l'admin, fourni par `care.js`). Pour des sauvegardes automatiques complètes de Firestore, il faut la formule Firebase **Blaze** (voir [la partie « Éléments extérieurs à configurer »](#partie-3--éléments-extérieurs-à-configurer)).

---

## Partie 3 : Éléments extérieurs à configurer

Tout ce qui dépend d'un compte chez un fournisseur (clés, secrets, facturation) ne peut pas être fait dans le code. Voici la liste complète, relevée dans le code. Les clés se collent dans **Vercel → Settings → Environment Variables** (jamais dans un fichier du dépôt), puis on redéploie.

### 1. Variables d'environnement Vercel

#### Indispensables

| Variable | À quoi elle sert |
|---|---|
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Compte de service Firebase : permet au serveur de lire et écrire Firestore. |
| `CRON_SECRET` | Protège les 2 tâches automatiques (6 h et 8 h) : sans lui, n'importe qui pourrait les lancer. |

#### Paiements (selon ceux que tu utilises)

| Fournisseur | Variables | Adresse à déclarer chez le fournisseur |
|---|---|---|
| **SasPay** (mobile multi-pays) | `SASPAY_API_KEY` (commence par `sk_live_`), `SASPAY_WEBHOOK_SECRET` ; facultatif : `SASPAY_API_BASE` | `https://coeurnohuniverse.com/api/payment-webhook?provider=saspay` |
| **MBotePay** | `MBOTEPAY_API_KEY`, `MBOTEPAY_WEBHOOK_SECRET` | `…/api/payment-webhook?provider=mbotepay` |
| **OPTGateway** | `OPTGATEWAY_API_KEY`, `OPTGATEWAY_WEBHOOK_SECRET` ; facultatif : `OPTGATEWAY_API_BASE` | `…/api/payment-webhook?provider=optgateway` |
| **Cryptomus** (crypto) | `CRYPTOMUS_MERCHANT_ID`, `CRYPTOMUS_PAYMENT_KEY` | `…/api/payment-webhook?provider=cryptomus` |

Notes importantes :
- Une clé SasPay `sk_test_` est **refusée en production** (volontairement). Elle n'est acceptée que si `SASPAY_ALLOW_TEST=1`, à ne jamais mettre en production.
- Le secret du webhook SasPay **ne commence pas** par `sk_`. Le code accepte quand même l'inversion des deux noms.
- Sans secret de webhook, la notification est refusée (c'est voulu).
- **Si les clients ne reçoivent pas la demande de confirmation sur leur téléphone** (la page SasPay reste sur « Payment pushed successfully ») : l'envoi vers l'opérateur est fait par SasPay, pas par l'application. Dans l'admin, onglet **Dépôts** : (1) **Revérifier chez SasPay** affiche, dans « Dernier contrôle », le statut réel du paiement, le réseau choisi et la raison donnée par SasPay ; (2) les boutons **RDC : utiliser SasPay / RDC : utiliser OPTGateway** changent le fournisseur Mobile Money **de la RDC seulement**, en moins d'une minute (champ `mobileMoneyByCountry`, par exemple `{"CD": "optgateway"}`, de `settings/payments_config` ; refusé si la clé du fournisseur est absente de Vercel). Tous les autres pays restent sur SasPay, car OPTGateway ne couvre que la carte et le Mobile Money congolais. Le crédit du solde reste fait uniquement après vérification auprès du fournisseur.

#### Services optionnels

| Variable | Service |
|---|---|
| `MTP_API_KEY` | Fournisseur des commandes de croissance réseaux sociaux (et alerte de solde bas). |
| `WEBPUSH_PRIVATE_KEY`, `WEBPUSH_SUBJECT` | Notifications push. |
| `RESEND_API_KEY`, `ALERT_EMAIL` | E-mails et alertes e-mail à l'administrateur. |
| `CALLMEBOT_PHONE`, `CALLMEBOT_APIKEY` | Alerte WhatsApp (solde bas, erreurs). |
| `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL` | Maquettes générées par IA ; peut aussi servir à l'Académie. |
| `ANTHROPIC_API_KEY`, `ACADEMY_AI_MODEL`, `ACADEMY_AI_MODEL_GEMINI` | IA de l'Académie (cours, quiz, tuteur). |
| `TOPUP_SEAL_KEY` | Clé du sceau des demandes de recharge ; à défaut, le code utilise la clé privée Firebase. |

### 2. Sécurité Firebase

| Élément | État | Ce qu'il faut faire |
|---|---|---|
| **Règles Firestore** | Déjà en place chez toi. Je ne les ai **jamais vues** (elles ne sont pas dans le dépôt) : je ne peux pas les certifier. | Rien à m'envoyer. Si tu veux un contrôle, je te donne de petits morceaux à coller. |
| **App Check** | Prêt mais **inactif** (`SITE_KEY` vide dans `app-check.js`). | Créer une clé reCAPTCHA v3, la coller dans `app-check.js`, observer quelques jours dans la console Firebase, puis « Appliquer ». |
| **Domaines autorisés** (Authentication) | À vérifier. | `coeurnohuniverse.com` doit y figurer. |

### 3. Choses qui demandent la formule payante Firebase (Blaze)

| Fonction | Pourquoi |
|---|---|
| Connexion **par SMS** réelle | Reportée à ta demande ; Firebase facture l'envoi des SMS. |
| **Sauvegardes automatiques** de Firestore | L'export planifié demande Blaze. En attendant, l'export manuel de l'admin existe. |

#### Moyens de connexion : lequel est gratuit, lequel coûte (prix relevés en novembre 2026)

| Moyen | Coût | Limite de pays | Où on en est |
|---|---|---|---|
| **E-mail + mot de passe** | 0 $ (50 000 utilisateurs actifs par mois gratuits avec Firebase) | Aucune | Déjà en place |
| **Google** | 0 $ (même quota) | Aucune | Déjà en place |
| **Facebook, Microsoft** | Pas d'abonnement à ma connaissance, mais il faut créer une application développeur chez eux et parfois la faire valider (non revérifié ici) | Aucune | Reporté à ta demande |
| **Apple** | 99 $ par an (programme Apple Developer) | Aucune | Reporté à ta demande |
| **SMS (numéro de téléphone)** | Impossible en gratuit : demande la formule Blaze (carte bancaire) ; chaque SMS envoyé est facturé, d'environ 0,01 $ à 0,46 $ selon le pays (source secondaire, à revérifier sur la page Google) ; 10 SMS gratuits par jour pour les essais | Le prix change beaucoup selon le pays | Reporté à ta demande |

Le moins cher : **e-mail et Google (0 $)**, déjà actifs. Le plus cher et le plus variable : le SMS.

### 4. Dépôt GitHub

| Action | Pourquoi |
|---|---|
| Ranger `ci.yml` dans `.github/workflows/ci.yml` | Pour que le contrôle automatique se lance vraiment à chaque dépôt (aujourd'hui il est à la racine, donc inactif). Son titre s'affiche aussi avec des caractères abîmés. |
| Supprimer `immo-travel-pro (1).js` | Doublon non utilisé qui diffère du vrai fichier `immo-travel-pro.js`. |

### 5. Services disponibles par pays (rien à configurer à l'extérieur)

L'administrateur règle les pays fermés dans l'admin, onglet **Tarifs** (carte « Services disponibles par pays »). Le réglage est écrit dans Firestore, `pricing/service_availability`, comme les autres réglages de l'admin (`pricing/auth_methods`, `pricing/site`…) : il utilise **la même permission**. Le pays est lu par le serveur dans les en-têtes de connexion de Vercel : rien à activer.

Si le bouton « Enregistrer » répond « ton compte n'a pas la permission », la règle Firestore de la collection `pricing` n'autorise pas ce document : dis-le-moi, je te donnerai un petit morceau de règle à coller (je ne peux pas le vérifier moi-même, les règles ne sont pas dans le dépôt).

### 6. Essais réels à faire par toi (je ne peux pas les faire)

Un essai en **mode test** chez chaque fournisseur de paiement, puis un petit essai réel : recharge → solde crédité une seule fois → ligne dans le relevé → retrait demandé → marqué payé dans l'admin. Je ne te demande pas d'achat test et je ne simule jamais un paiement.

---

## Partie 4 : Feuille de route

Ce qui reste à construire, **dans l'ordre conseillé**. Chaque point dit pourquoi, ce que ça demande, et le risque.

### Fait dans cette étape

| Chantier | Résultat |
|---|---|
| **Chargement à la demande des langues** | Fait et mesuré : première ouverture −25 % de temps (4G lente), −19 % d'octets ; changement de langue en 0,3 s (voir la partie « Performance »). |
| **Onglet Bénéfices : lecture par période** | Fait : 30 jours par défaut, 3 000 commandes au plus ; « Tout » seulement par choix explicite. |
| **Disponibilité des services par pays** (version prudente) | Fait pour la **Boutique** et le **Boost** : l'admin ferme un service pour des pays (onglet Tarifs) ; le serveur refuse avant tout mouvement d'argent. Voir les limites ci-dessous. |
| **Mesure de performance réelle** | Faite en laboratoire (Chromium, réseau et processeur simulés). Reste à confirmer sur de vrais téléphones. |
| **Logo allégé** | Icône 192 px à la place de 512 px pour l'en-tête : −183 Ko à chaque première ouverture. |

### Ce qui reste, dans l'ordre conseillé

| # | Chantier | Pourquoi | Ce que ça demande | Risque / remarque |
|---|---|---|---|---|
| 1 | **Contrôle des règles Firestore** | Tout le reste de la sécurité s'appuie dessus ; je ne les ai jamais vues. | Relecture par petits morceaux à coller. | Aucun, c'est de la lecture. |
| 2 | **Essais réels des paiements** | Les tests actuels imitent les fournisseurs. | Toi : essai en mode test chez chacun, puis un petit essai réel. | Aucun achat test demandé, aucun paiement simulé. |
| 3 | **Activer App Check** | Empêche les scripts pirates de parler à Firestore. | Clé reCAPTCHA v3 dans `app-check.js`, observation, « Appliquer ». | Appliquer trop tôt peut bloquer de vrais utilisateurs : observer d'abord. |
| 4 | **Ranger `ci.yml` dans `.github/workflows/`** (la cause du rouge n'est pas connue : je n'ai pas pu lire les journaux) et supprimer `immo-travel-pro (1).js` | Le contrôle automatique n'est pas actif ; le doublon prête à confusion. | Déplacer / supprimer deux fichiers sur GitHub ; si c'est rouge, copier le message de l'étape qui échoue. | Très faible. |
| 5 | **Rôles et permissions** (modérateur, comptable, support) | Aujourd'hui un seul administrateur peut tout. Validation à deux pour les gros retraits. | Changement des règles Firestore + serveur + admin. | Élevé : touche l'argent et les règles ; à faire avec tests. |
| 6 | **Services par pays : aller plus loin** | Aujourd'hui seuls Boutique et Boost sont contrôlables, et seulement à l'achat. | (a) Tes décisions : quels services, quels pays. (b) Étendre aux autres achats (domaines, billets, cours…) dans `payments-core.js`. (c) Masquer les boutons dans l'application (pays lu par `GET /api/payment-initiate?geo=1`). | Moyen. Le pays vient de la connexion : un VPN le contourne. |
| 7 | **Polices à l'ouverture** | Polices ≈ 142 Ko (voir la partie « Performance » §6). Le logo et l'image d'accueil ont déjà été allégés (§7). | Moins de graisses de police. | Faible. |
| 8 | **Charger à la demande les modules rarement utiles au démarrage** (`academy-hub.js`, `messaging-pro.js`, `panel-store.js` ≈ 88 Ko) | Ouverture plus rapide. | Les charger à l'ouverture du service. | Moyen : tests de non-régression. |
| 9 | **Tests de bout en bout dans un navigateur** | Rejouer connexion → recharge → achat → retrait. | Environnement relié à Firebase de test (l'environnement actuel ne l'atteint pas). Les mesures navigateur de cette étape remplacent Firebase par un faux objet. | Demande un projet Firebase de test séparé. |
| 10 | **Relecture Allemand / Kiswahili / Lingála** par un locuteur natif | Les 1 864 textes de la page + environ 2 700 à 2 900 textes des écrans internes (2 927 en allemand) (tous les modules : Académie, Centre de localisation, guide, constructeur de site, boutique de domaines, concours, messagerie, panneau, aide…) sont traduits (aide d'une IA, bêta). Les textes **assemblés par morceaux** dans le code (ex. un nom de pays suivi de son indicatif), les messages des **boîtes système** (alert) et les noms de pays donnés par le téléphone ne sont pas traduisibles ainsi. | Une relecture humaine. | — |
| 11 | **8 langues du monde en plus** (arabe, chinois, hindi, allemand, russe, turc, japonais, indonésien…) | Ouverture à d'autres marchés. Chaque langue = 1 864 textes à traduire + vérification ; l'arabe demande aussi la mise en page droite-à-gauche. | Mise en page RTL + traductions (un nouveau pack `lang-xx.js` suffit côté textes). | Élevé pour le visuel. |
| 12 | **Tableau de bord admin : compteurs** | `loadStats` relit `users` et `orders` en entier. | Compteurs agrégés. | Faible. |
| 13 | **Retirer `unsafe-inline` de la CSP** | Meilleure protection contre le XSS. | Sortir les scripts et styles en ligne dans des fichiers. | Moyen : beaucoup de pages touchées. |
| 14 | **Sauvegardes automatiques Firestore** | Aujourd'hui, export manuel seulement. | Firebase **Blaze** + export planifié. | Coût de la formule payante. |
| 15 | **Connexion par SMS, puis Apple / Facebook / Microsoft** | **Reportés à ta demande.** | SMS : Firebase Blaze. | Ne pas démarrer sans ton feu vert. |
| 16 | **Découper `script.js`** par service | Premier chargement plus léger. | Gros chantier de refonte. | Élevé. |
| 17 | **Environnements séparés** (test / production) | Essayer sans toucher aux vrais comptes. | Second projet Firebase + second projet Vercel. | Lié au point 9. |

### Règles pour la suite

- **L'argent d'abord** : tout nouveau mouvement d'argent = transaction serveur + ligne de relevé + test.
- **Pas de nouvelle fonction dans `api/`** (limite Vercel gratuite de 12) : ranger dans une fonction existante.
- **Une livraison = une version** : on change `CACHE_NAME` et les numéros de version, on relance `node tools/build.js`, puis les tests.

---

## Partie 5 : Audit et matrice

Ce document compare le projet au **grand prompt « MASTER PROJECT TRANSFORMATION »** (Parties I à XVII) et dit, sans embellir, ce qui est **fait**, **partiel** ou **à faire**.

> Le fichier du grand prompt reçu s'arrête au milieu d'une phrase dans la **Partie XVIII** (critères de validation finale). Je n'ai donc pas pu la comparer ligne par ligne : les parties I à XVII sont couvertes, la XVIII est incomplète dans le fichier.

### 1. Verdict honnête

- **Argent, paiements, sécurité serveur, automatisation, documentation** : travail réel, vérifié par 479 tests simulés. C'est le point fort.
- **Ce qui n'est pas prouvé** : le fonctionnement avec de **vrais fournisseurs**, dans un **vrai navigateur**, sur de **vrais téléphones**, et les **règles Firestore** (jamais vues). Je ne déclare donc pas ces points « opérationnels ».
- **Ce qui reste à construire** : rôles et permissions, services par pays au-delà de la Boutique et du Boost (et masquage des boutons), tests de bout en bout, arabe / droite-à-gauche. Voir [la partie « Feuille de route »](#partie-4--feuille-de-route).

### 2. Partie par partie

| Partie | Sujet | État | Détail |
|---|---|---|---|
| I | Niveau d'exigence | Fait | Travail mené comme une équipe : audit, correction, tests, documents. |
| II | Protéger l'existant | Fait | Rien de supprimé ; tests anciens conservés et toujours verts ; inventaire dans la partie « Architecture ». Retour en arrière : voir la partie « Installation et déploiement ». |
| III | Identité de marque | Fait | Palette, typographie, ombres, icônes, règle de couleur appliquée ; logo et nom conservés. Voir la partie « Design System ». |
| IV | Expérience de la plateforme | Partiel | Menu, accueil et parcours retravaillés dans les lots précédents ; **pas re-testé sur appareils réels**. |
| V | Chaque service | Partiel | Matrice ci-dessous. Les services touchant l'**argent** sont audités en profondeur ; les autres ont été **lus**, pas réécrits. |
| VI | International | Partiel | 8 langues (toutes complètes sur la page principale ; Allemand, Kiswahili et Lingála traduits avec l'aide d'une IA, à faire relire), **chargées à la demande** (un petit fichier par langue), SasPay multi-pays, devises et taux avec garde-fou, **Boutique et Boost fermables par pays** (réglage admin, contrôle serveur). **Manque** : les autres services par pays, le masquage des boutons dans l'application, arabe / droite-à-gauche. |
| VII | Architecture | Partiel | Serveur structuré, transactions, limites Vercel respectées, CI, **langues chargées à la demande** (−25 % de temps d'ouverture mesuré en 4G lente). **Manque** : environnements test/production séparés, sauvegardes automatiques (Blaze), découpage du gros `script.js`. |
| VIII | Finance et paiements | Fait (en tests simulés) | Signatures, idempotence, doublons, échecs, files en attente, remboursements, relevé, rapprochement, rapport CSV. **Pas de test sandbox réel** : à faire par toi. Reçus : factures existantes. |
| IX | Espace utilisateur | Partiel | Profil, portefeuille, historique, messagerie, notifications, activité existent. **Non audité en détail** : gestion des sessions. |
| X | Centre admin | Partiel | Tableau de bord, transactions, demandes, rapport financier, **Bénéfices par période**, **services par pays (Boutique, Boost)**, journal, assistance, diffusion. **Manque** : rôles / permissions, gestion complète des marchés. |
| XI | Automatisation | Fait | 2 tâches quotidiennes : envois programmés, contrôle des soldes, nettoyage des comptes inactifs, alerte d'erreurs, surveillance du solde fournisseur. Contrôle humain conservé pour les retraits. IA seulement là où utile (Académie, maquettes) avec plafonds de dépense. |
| XII | Croissance | Fait | Sitemap, pages publiques, métadonnées, partage, parrainage, fidélité. Aucun faux avis ni faux chiffre (exemples marqués « Exemple »). |
| XIII | Sécurité | Partiel | Voir la partie « Sécurité ». **Règles Firestore non vues, App Check inactif, pas de rôles, CSP avec `unsafe-inline`.** |
| XIV | Finition visuelle | Partiel | Cohérence assurée par variables CSS et règle de couleur ; **jugement final sur appareil réel à faire par toi**. |
| XV | Tests | Partiel | 479 tests unitaires / intégration simulés, plus des **essais réels dans Chromium** pour les langues et la vitesse (non rejoués automatiquement). **Pas de bout en bout complet (Firebase simulé), pas de charge, pas de vrais fournisseurs.** Voir la partie « Tests ». |
| XVI | Méthode | Fait | Phases, liste de tâches, aucune opération d'argent modifiée sans transaction ni test. |
| XVII | Livraison intégrale | Partiel | Voir la liste ci-dessous (pas d'archive, à ta demande). |

### 3. Livrables de la Partie XVII

| # | Livrable | État |
|---|---|---|
| 1–5 | Frontend, backend, modules, nouvelles fonctions, services enrichis | Dans le dépôt (livraisons 1 à 6 ; la dernière contient tout ce qui a changé depuis la 5). |
| 6 | Migrations | **Aucune nécessaire** : pas de changement de structure de données. |
| 7 | Configurations | `vercel.json`, variables d'environnement : voir la partie « Éléments extérieurs à configurer ». |
| 8 | Design System | la partie « Design System » |
| 9 | Ressources graphiques | Logo, icônes, polices, vidéos d'intro déjà dans le dépôt (conservés). |
| 10 | Intégrations | 4 fournisseurs de paiement, fournisseur de croissance, notifications, IA : voir la partie « Éléments extérieurs à configurer ». |
| 11 | Tests | 54 fichiers dans `tests/` (479 tests). |
| 12–14 | Documentation, installation, déploiement | README, ARCHITECTURE, INSTALLATION-DEPLOIEMENT. |
| 15 | Rapport de sécurité | la partie « Sécurité » |
| 16 | Rapport de performance | la partie « Performance » (poids **et temps** mesurés en laboratoire dans Chromium ; pas sur de vrais téléphones) |
| 17 | Rapport d'audit | Ce document. |
| 18 | Matrice des services | Section 4. |
| 19 | Rapport des tests | la partie « Tests » |
| 20 | Éléments externes | la partie « Éléments extérieurs à configurer » |
| — | **Archive complète** | **Non fournie** : tu as demandé des fichiers un par un, sans zip. |

### 4. Matrice de transformation des services

« Audité » = j'ai lu le code complet de la logique et cherché des défauts. « Lu » = parcours lu, sans audit détaillé.

| Service | État initial | Problèmes identifiés | Ajouts | Backend | Tests | Résultat |
|---|---|---|---|---|---|---|
| **Portefeuille et recharges** (SasPay, Mobile Money, carte, crypto) | 4 modes, relevé `wallet_transactions`. | Taux de change aberrant possible ; file SasPay de plus de 100 paiements mal revérifiée ; achat de son propre produit créait de l'argent. | Taux borné 0,4×–2,5× ; lecture par pages ; garde nocturne ; **rapport financier + CSV + rapprochement**. | `payment-initiate`, `payment-webhook`, `saspay`, `payments-core`, `balance-guard` | 159 (argent) | Audité. Solide en tests simulés ; **essai réel fournisseur à faire**. |
| **Retraits vendeurs** | Retrait débité à la demande ; validation par la page admin. | Page admin écrivait les soldes : **double remboursement possible** ; montant non arrondi. | Opérations `wd_paid` / `wd_reject` côté serveur (une seule fois) ; arrondi, minimum 0,01, plafond 1 000 000. | `payments-core`, `notify-user` | `admin-requests`, `panel-wd` | Audité. Corrigé. |
| **Dépôts manuels** (admin) | Approbation par la page admin. | Même risque de double crédit. | `dep_approve` / `dep_reject` serveur ; refus pour SasPay ; plafond. | `payments-core` | `admin-requests` | Audité. Corrigé. |
| **Domaines** (boutique de domaines) | Achat par solde, activation par l'admin. | Refus : client remboursé mais **crédit admin non retiré** (argent créé). | `dom_activate` / `dom_reject` serveur, **écriture inverse** du revenu admin. | `payments-core`, `site-domain` | `admin-requests` | Audité. Corrigé. |
| **Croissance réseaux sociaux** | Commande chez fournisseur, remboursement en cas d'échec. | Aucun défaut relevé (remboursement sûr). | Surveillance quotidienne du solde fournisseur ; **fermeture possible par pays** (contrôle avant tout débit). | `place-smm-order`, `mtp-balance`, `_lib/availability` | `availability` (garde pays) ; **pas de test de la commande elle-même** | Audité (lecture). À tester avec le fournisseur. |
| **Sites web et sites clients** | Mini-sites, panneau propriétaire, sites clients financés. | Aucun défaut d'argent relevé (transferts audités). | — | `render-site`, `client-sites` | 39 (sites et pages) | Audité (argent) ; reste lu. |
| **Entreprises** (Business Pro) | Page entreprise publique, abonnement. | Aucun défaut relevé. | — | `payments-core`, `render-site` | `render-business` | Audité (argent). |
| **Factures** | Génération et page publique. | Aucun défaut relevé. | — | côté navigateur | `invoice-page` | Lu. |
| **Académie** | Cours, quiz, tuteur IA, essai gratuit, abonnement, planning. | Aucun défaut relevé ; plafonds de dépense IA présents. | — | `academy-ai`, `payments-core` | 42 | Audité (argent, IA). |
| **Concours** | Inscriptions et gains par solde. | Aucun défaut relevé (commission 15 %). | — | `payments-core` | `self-purchase` | Audité (argent). |
| **Événements et billets** | Billets par solde, validation à l'entrée. | Achat de son propre billet traité par la correction « soi-même ». | — | `payments-core`, `event-checkin` | `event-checkin`, `self-purchase` | Audité (argent). |
| **Boutique et livres** | Achats par solde, vendeur 85 %. | Achat de son propre produit corrigé. | **Fermeture possible par pays** (contrôle avant toute transaction). | `shop-purchase`, `payments-core`, `_lib/availability` | `self-purchase`, `availability` | Audité (argent). |
| **Emploi, immobilier, voyages, réservations** | Modules `immo-travel-pro`, `pro-finder-plus`, `location-*`. | Fichier en double `immo-travel-pro (1).js`. | — | côté navigateur | `counters` (compteurs) | **Lu seulement**, non audité en profondeur. |
| **Alertes, carte et localisation** | `earth-live`, `nearby-map`, `location-*`. | Aucun défaut relevé. | — | côté navigateur | `earth-live` | Lu. |
| **Messagerie, appels, notifications** | Messagerie, push, appels. | Aucun défaut relevé. | — | `notify-user`, `broadcast-notification` | 58 | Audité (envoi, clic, activation). |
| **Parrainage, fidélité, partage** | Codes, points, pages partageables. | Aucun défaut relevé (fidélité auditée côté argent). | — | `payments-core` | `share-page` | Audité (argent). |
| **Administration** | Page admin séparée. | Opérations d'argent faites par la page (voir ci-dessus) ; onglet Bénéfices relisait toutes les commandes. | **Rapport financier** (onglet Bénéfices) + export CSV sécurisé (neutralise les formules) + **correction d'une recharge créditée plusieurs fois** (compte nommé, bouton de retrait, une seule fois) + **Bénéfices par période** + **carte « Services disponibles par pays »**. | `payments-core` (`adminManage`) | `admin-requests`, `admin-icons`, `admin-profit`, `availability` | Audité. Reste : **rôles**. |
| **Langues** | 5 langues complètes, toutes chargées à chaque ouverture (125 Ko compressés). | Pas de langues africaines ; textes inutiles téléchargés. | **Kiswahili et Lingála complets** (1 864 textes, bêta à relire) ; **tout change quand on change de langue** (page relancée une fois) ; filet de sécurité pour les textes français restants ; **chargement à la demande** : français dans l'application, 6 petits fichiers `lang-xx.js`, reprise automatique au retour du réseau. | `translations.js`, `lang-*.js` | `langues-afrique`, `lang-packs` (21), essais réels Chromium | Fait et mesuré ; **relecture par un locuteur natif nécessaire**. |
| **Automatisations** | Envois programmés, contrôle des soldes. | Aucun défaut relevé. | — | `run-scheduled-broadcasts`, `mtp-balance` | `balance-guard`, `monitoring`, `notifications` | Audité (lecture). |

### 5. Ce que je ne peux pas affirmer

- Que les paiements fonctionnent avec les **vrais** serveurs des fournisseurs.
- Que les **règles Firestore** empêchent toute écriture directe d'un solde par le navigateur.
- Que l'application est fluide sur **tous** les téléphones et réseaux (les temps ont été mesurés en laboratoire, avec un réseau et un processeur simulés).
- Qu'un service fermé pour un pays l'est vraiment pour **toutes** les personnes de ce pays : le pays vient de la connexion internet et un VPN peut le contourner.
- Que les textes **Kiswahili et Lingála** sont sans faute (traduits avec l'aide d'une IA : une personne qui parle ces langues doit les relire).
- Que **tous** les écrans changent de langue : la page principale, le menu, les réglages, l'assistance et les fiches « Exemple » oui ; certains écrans internes (Académie : quiz, certificats, documents ; Centre de localisation ; guide ; constructeur de site ; panneau) ont encore leurs propres textes en français/anglais.

---

## Partie 6 : Sécurité

Ce rapport dit ce qui est **réellement en place** (vérifié dans le code), les failles **trouvées et corrigées** pendant ce travail, et les **risques qui restent**. Il ne prétend pas qu'une application est « inviolable » : ce serait faux.

### 1. Ce qui protège l'application aujourd'hui

| Sujet | Ce qui est en place | Où |
|---|---|---|
| Identité | Chaque fonction serveur vérifie le jeton Firebase de la personne (et sa révocation). Le compte administrateur est reconnu **côté serveur** par son identifiant, jamais parce que la page « dit » qu'elle est admin. | `api/_lib/security.js` |
| Limitation des requêtes | Compteur par personne et par action (plus de 10 fichiers serveur l'utilisent : retraits, paiements, achats, sites, notifications…). | `security.js` (`rateLimit`) |
| Argent | Tout calcul et toute écriture d'argent se font **côté serveur**, dans une transaction Firestore, avec une ligne dans le relevé `wallet_transactions`. Le navigateur n'envoie que « quoi » et « qui », jamais « combien ». | `api/_lib/payments-core.js` |
| Paiements | Une recharge n'est créditée qu'après **signature valide** de la notification (HMAC SHA-256, comparaison à temps constant) puis **revérification auprès du fournisseur** ; un verrou empêche le double crédit. Les quatre fournisseurs sont couverts : SasPay, Cryptomus, MBotePay, OPTGateway. | `api/payment-webhook.js`, `api/_lib/saspay.js` |
| Clé de test | Une clé SasPay `sk_test_` est refusée en production (sinon de faux paiements créditeraient de vrais soldes). | `saspay.js` |
| Cartes bancaires | Aucun numéro de carte n'est stocké ni affiché : le paiement se fait sur la page du fournisseur. | — |
| Contrôle nocturne | Chaque nuit, le serveur compare chaque solde au dernier mouvement du relevé et alerte en cas d'écart. | `api/_lib/balance-guard.js` |
| Appels vers l'extérieur | Les adresses privées (réseau interne, `127.0.0.1`, `169.254.169.254`…) sont refusées : protection contre le détournement du serveur (SSRF). | `api/_lib/safe-http.js` |
| Secrets des sites clients | Les clés saisies par les propriétaires de sites sont chiffrées avant enregistrement et masquées à l'affichage. | `api/_lib/site-panel.js` |
| Texte saisi par les gens | Un test automatique échoue si un nom, un titre, une bio ou un commentaire est inséré dans une page sans `escapeHtml()`. | `tests/xss-audit.test.js` |
| En-têtes HTTP | HSTS 2 ans (preload), `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (paiement bloqué, caméra/micro limités), `Cross-Origin-Opener-Policy`, **Content-Security-Policy** avec liste précise des sites autorisés. | `vercel.json` |
| Pages sensibles | `admin.html` : `noindex` + `no-store` (jamais mise en cache). Réponses `/api/*` : `no-store`. | `vercel.json` |
| Secrets | Aucune clé secrète dans le dépôt : tout passe par les variables d'environnement Vercel. | vérifié par recherche dans les fichiers |
| App Check | Le module `app-check.js` (reCAPTCHA v3, mode surveillance) est **prêt mais INACTIF** : la ligne `SITE_KEY` est vide dans le fichier, donc il ne fait rien. Il s'active en y collant la clé publique reCAPTCHA v3 ; ensuite « Appliquer » se fait dans la console Firebase après quelques jours à ~100 %. | `app-check.js` |
| Services par pays | L'administrateur peut fermer la **Boutique** et le **Boost** pour des pays (onglet Tarifs). Le **serveur** refuse l'achat **avant** toute transaction ou tout débit, d'après le pays de la connexion. Vide par défaut ; en cas de doute (pays inconnu, panne, réglage illisible) le service reste ouvert ; l'administrateur n'est jamais bloqué. | `api/_lib/availability.js`, `shop-purchase.js`, `place-smm-order.js` |
| Journal | Les actions de l'administrateur sont journalisées ; les erreurs du navigateur sont collectées ; alerte si les erreurs explosent. | `care.js`, `run-scheduled-broadcasts.js` |

### 2. Failles trouvées et corrigées dans ce travail

| # | Faille | Risque | Correction |
|---|---|---|---|
| 1 | **Acheter son propre produit** créait de l'argent (le vendeur et l'acheteur étaient la même personne). | Création de solde. | Refus côté serveur + détection dans le contrôle nocturne + test `self-purchase`. |
| 2 | **Retraits, demandes de domaine et dépôts manuels** étaient validés par la page admin (le navigateur écrivait les soldes). Un double clic ou un rejeu pouvait **rembourser ou créditer deux fois**. | Double remboursement / double crédit. | Les 6 opérations (`wd_paid`, `wd_reject`, `dom_activate`, `dom_reject`, `dep_approve`, `dep_reject`) passent par le serveur : statut « en attente » obligatoire, montants lus dans la demande enregistrée, une seule application. 27 tests. |
| 3 | **Refus d'un domaine** : le client était remboursé mais le crédit de l'administrateur n'était **pas retiré**. | Argent créé à chaque refus. | Remboursement unique + écriture inverse du revenu admin (`site_domain_purchase_income_reversed`). |
| 4 | **Taux de change aberrant** (API de change en panne ou erronée) pouvait créditer un mauvais montant en SasPay. | Mauvais crédit. | Taux accepté seulement entre 0,4× et 2,5× du taux de secours ; sinon taux de secours ; sans taux → service indisponible (pas de devinette). |
| 5 | **File SasPay de plus de 100 paiements en attente** : les plus anciens n'étaient plus revérifiés. | Paiements réels non crédités. | Lecture par pages (jusqu'à 5 pages par statut), tests `saspay-queue`. |
| 6 | **Montant de retrait vendeur** non arrondi / sans plafond. | Montants invalides, centimes fantômes. | Arrondi à 2 décimales, minimum 0,01, maximum 1 000 000, refus si non numérique. |
| 7 | **Une recharge validée 7 fois** avec l'ancienne méthode (page admin) : une demande de 5 $ a crédité 35 $. Trouvée par le rapport financier du 17/11/2026. | 30 $ créés sans paiement sur un compte. | Plus possible : le serveur refuse une demande déjà validée (corrigé en n° 2). Pour l'existant : le rapport nomme le compte et un bouton retire le surplus **une seule fois** (jamais sous zéro, ligne `topup_correction` dans le relevé, journal admin). 5 tests. |

### 3. Risques qui restent (à connaître honnêtement)

| Risque | Gravité | Explication | Piste |
|---|---|---|---|
| **Règles Firestore non auditées par moi** | Haute | Le fichier de règles n'est pas dans le dépôt : je ne l'ai jamais vu, donc je ne peux **pas** certifier que le navigateur ne peut pas écrire un solde ou lire les données d'autrui. Tout le reste de la sécurité repose en partie sur elles. | Faire relire les règles (petits morceaux à coller, jamais en fichier). |
| **App Check inactif** | Moyenne | Sans lui, un script pirate qui connaît la configuration publique de Firebase peut parler à Firestore comme s'il était ton application (les règles Firestore restent la seule barrière). | Coller la clé reCAPTCHA v3 dans `app-check.js`, observer, puis appliquer. |
| Pas de **rôles** | Moyenne | Un seul compte administrateur, qui peut tout. Pas de modérateur limité, pas de « deux personnes pour valider un gros retrait ». | Voir la feuille de route. |
| CSP avec `unsafe-inline` | Moyenne | Les scripts et styles écrits dans les pages sont autorisés ; en cas de faille XSS, la CSP protège moins. Le test anti-XSS réduit ce risque. | Migrer les scripts en ligne vers des fichiers, puis retirer `unsafe-inline`. |
| Limitation des requêtes « laisse passer » si Firestore est indisponible | Faible | C'est un choix de disponibilité (mieux vaut ne pas bloquer tout le monde). | Acceptable ; surveiller. |
| Aucun test avec de **vrais** fournisseurs de paiement | Moyenne | Les tests simulent les réponses des fournisseurs ; ils ne remplacent pas un essai réel en mode test du fournisseur. | Essai en bac à sable fait par toi chez chaque fournisseur. |
| Pas de test de **bout en bout** dans un navigateur | Moyenne | L'environnement de travail n'atteint pas Firebase. | Voir la partie « Tests ». |
| Connexion par **SMS** et Apple / Facebook / Microsoft | — | Reportés à ta demande (le SMS demande Firebase Blaze). | Feuille de route. |
| Sauvegardes automatiques de Firestore | Moyenne | Seul l'export manuel existe (`care.js`). | Formule Blaze + export planifié. |
| **Services par pays** : contournable | Faible | Le pays vient de la connexion internet (en-tête Vercel / Cloudflare) : un VPN peut le contourner et un pays inconnu n'est jamais bloqué. Seuls la Boutique et le Boost sont contrôlables, et seulement au moment de l'achat (les boutons ne sont pas masqués). Ce n'est pas une preuve de résidence. | Étendre aux autres achats ; ne pas s'en servir comme garantie juridique. |
| Fichier en double `immo-travel-pro (1).js` | Faible | Non utilisé mais différent du vrai fichier : source de confusion. | Le supprimer du dépôt. |

### 4. Règles de sécurité à ne jamais casser

1. Ne jamais faire confiance à un montant envoyé par le navigateur.
2. Ne jamais marquer un paiement « réussi » sans confirmation du fournisseur.
3. Ne jamais stocker de numéro de carte.
4. Toute nouvelle opération d'argent = une transaction serveur + une ligne dans `wallet_transactions` + un test.
5. Toute nouvelle clé secrète = variable d'environnement Vercel, jamais dans un fichier du dépôt.

---

## Partie 7 : Architecture

### Vue d'ensemble

- **Application** : JavaScript simple (sans framework), installable (PWA), hébergée sur **Vercel** (formule gratuite).
- **Données et comptes** : **Firebase** (Authentication + Firestore). Le navigateur lit Firestore avec les règles de sécurité ; le serveur écrit tout ce qui touche à l'argent.
- **Fichiers du front** (à la racine) : `index.html`, `script.js` (cœur), et des modules « pro » par service (`menu-pro.js`, `payments-pro.js`, `invoice-pro.js`, `academy-*.js`, `site-*.js`, …). Ils sont regroupés par `tools/build.js` dans `app.min.js` et `app.min.css`. Les **packs de langue** (`lang-en.js`, `lang-es.js`, `lang-it.js`, `lang-pt.js`, `lang-sw.js`, `lang-ln.js`) restent à part : chargés à la demande.
- **Administration** : `admin.html` + `admin.js` + `admin-pro.css` (page séparée, réservée au compte administrateur), avec des petits modules : `admin-profit.js` (Bénéfices par période : calcul et lecture limitée), `admin-availability.js` (carte « Services disponibles par pays »), `admin-login-methods.js`, `admin-icons.js`…
- **Serveur** : dossier `api/` (12 fonctions Vercel) et `api/_lib/` (la logique partagée).

### Les 12 fonctions serveur (`api/`)

| Fonction | Rôle |
|---|---|
| `payments-actions.js` | Point d'entrée des opérations d'argent (achats par solde, concours, billets, cours, domaines, actions admin). La logique est dans `_lib/payments-core.js`. |
| `payment-initiate.js` | Démarre une recharge (SasPay, Mobile Money, carte, crypto). |
| `payment-webhook.js` | Reçoit les notifications des fournisseurs (SasPay, Cryptomus, MBotePay, OPTGateway), les vérifie, crédite une seule fois. Contient aussi les actions admin SasPay et le contrôle des soldes. |
| `place-smm-order.js` | Commandes de croissance réseaux sociaux auprès du fournisseur, avec remboursement sécurisé. |
| `shop-purchase.js` | Achats de la boutique (livres, produits). |
| `render-site.js` | Génère et sert les sites des utilisateurs, les pages publiques des services et le guide. |
| `notify-user.js` | Notifications, demandes de retrait des vendeurs, messages. |
| `broadcast-notification.js` | Envoi de notifications à tous (admin). |
| `run-scheduled-broadcasts.js` | **Tâche automatique quotidienne (8 h)** : envois programmés, contrôle des soldes, nettoyage des comptes inactifs, alerte si trop d'erreurs. |
| `mtp-balance.js` | **Tâche automatique quotidienne (6 h)** : surveille le solde chez le fournisseur de commandes (alerte si bas) et nettoie les anciens journaux de notifications ; utilisable aussi depuis l'admin. |
| `generate-mockup.js` | Maquettes générées par IA (payantes, remboursées en cas d'échec). |
| `get-service-map-defaults.js` | Correspondance des services du fournisseur. |

### Modules serveur importants (`api/_lib/`)

- `security.js` : vérification de l'identité (jeton Firebase), limitation du nombre de requêtes, journal.
- `payments-core.js` : opérations d'argent. Chaque opération est **une transaction Firestore** : lire d'abord, écrire ensuite, solde + ligne de relevé ensemble.
- `wallet-ledger.js` : écrit chaque mouvement dans `wallet_transactions` avec le solde après opération.
- `balance-guard.js` : compare chaque solde au dernier mouvement du relevé ; détecte aussi les achats « de son propre produit » (ancienne faille).
- `saspay.js` : SasPay (pays, devises, taux de change, session de paiement, vérification).
- `care.js` : sauvegarde exportable, journal d'activité de l'administrateur, assistance.
- `topup-seal.js` : sceau qui empêche de modifier une demande de recharge.
- `availability.js` : services fermés par pays (réglage `pricing/service_availability`, pays de la connexion, mémoire de 60 s, « en cas de doute on laisse passer »). Appelé par `shop-purchase.js` et `place-smm-order.js` avant tout mouvement d'argent. Rangé dans `_lib/` : ne compte pas comme fonction Vercel.
- `post-social.js` : « qui a aimé » et nombre de vues des publications (comptage fait par le serveur).
- `academy-ai.js`, `academy-study.js` : cours générés par l'IA ; `academy-ai.js` valide aussi le schéma, le sujet d'image et les images de vocabulaire.
- `site-extras.js`, `site-formation.js` : options avancées des sites (horaires, panier) et « Programme et sessions » des formations (validation, affichage, données Google « Course »).
- `public-pages.js`, `site-*.js`, `guide-data.js` : pages publiques et sites générés (référencement).

### Où va l'argent

1. **Recharge** : le client paie chez le fournisseur → la notification arrive sur `payment-webhook.js` → le serveur **revérifie** auprès du fournisseur → crédite **une seule fois** (verrou `payment_claims`) → ligne `topup_*` dans le relevé.
2. **Achat par solde** (cours, billets, concours, livres, domaines, commandes) : une transaction débite l'acheteur, crédite le vendeur (85 %) et l'administrateur (15 %), et écrit les lignes du relevé.
3. **Retrait** : le solde est débité à la demande ; l'administrateur marque « payé » ou « refusé » — **le serveur** applique et ne rembourse qu'une seule fois.
4. **Contrôle** : chaque nuit le serveur compare les soldes au relevé ; l'onglet Bénéfices de l'admin donne le **rapport financier** (recharges, retraits, mouvements internes, rapprochement avec les demandes de recharge) ; si une recharge a été créditée plusieurs fois, il nomme le compte et permet de retirer le surplus une seule fois (`fin_correct`).

### Collections Firestore principales

`users`, `wallet_transactions`, `topup_requests`, `payment_claims`, `withdrawal_requests`, `domain_purchase_requests`, `orders`, `contests`, `contest_entries`, `events`, `event_tickets`, `courses`, `course_enrollments`, `mini_sites`, `notif_logs`, `client_errors`, `app_config`, `admin_audit` (et une centaine d'autres collections de contenu).

### Les langues

Huit langues : français, anglais, espagnol, italien, portugais, **allemand, Kiswahili et Lingála** — les 1 864 textes de la page principale existent dans les 8 langues (allemand, Kiswahili et Lingála : traduits avec l'aide d'une IA, **à faire relire par une personne qui parle ces langues**).

- Le **français** est dans `translations.js` (toujours chargé, c'est la langue de base), avec le moteur : `t()`, `applyTranslations()`, `changeLanguage()`, `addTranslation()`.
- Chaque **autre langue** est un fichier à part (`lang-xx.js`) téléchargé **seulement si la personne la choisit**. `index.html` demande tout de suite le fichier de la langue enregistrée (en parallèle du reste) ; l'ordre d'arrivée n'a pas d'importance.
- Dans `index.html`, un texte se traduit avec `data-i18n="clé"` ; un champ, une infobulle, un texte pour lecteur d'écran ou une image avec `data-i18n-placeholder`, `data-i18n-title`, `data-i18n-aria-label`, `data-i18n-alt`.
- **Après un vrai changement de langue, la page se relance une seule fois** (moins d'une seconde, depuis le cache) pour que tous les écrans déjà dessinés repartent dans la nouvelle langue. Pas de relance si la fenêtre de connexion est ouverte, ni pour la même langue, ni au démarrage. Interrupteur de test : `window.__cnNoLangReload = true`.
- **Filet de sécurité** (`translateLiterals`) : un texte resté en français dans un écran est traduit s'il est EXACTEMENT un texte français connu du dictionnaire (jamais un texte partiel, un nombre, une zone de saisie ni un bloc `translate="no"`). Le français n'est jamais modifié.
- Pas de réseau : le texte reste en français (jamais vide, jamais une clé brute), message clair au changement de langue, et la langue s'applique toute seule au retour du réseau.
- Une clé qui manquerait un jour en Kiswahili ou en Lingála s'affiche en français (jamais en anglais) ; en allemand, elle s'afficherait en anglais.
- **Allemand (`de`)** : ajouté comme les autres langues (`lang-de.js`, bouton « Deutsch », entrée dans `translations.js`, `tools/build.js`, `vercel.json`). Il a aussi sa table `window.__cnPhrases.de` (2 927 textes d'écrans internes). Les petits dictionnaires de `menu-pro.js`, `care-pro.js` et `showcase.js` ont un bloc `DE`/`CDE` à part (les listes d'origine gardent 7 colonnes). Dans `showcase.js`, les exemples de fiches s'affichent en anglais pour l'allemand.
- **Écrans internes** (Académie, Centre de localisation, guide, constructeur de site, aide…) : ces écrans ont leurs propres textes (français, anglais, espagnol, italien, portugais). Pour le Kiswahili et le Lingála, chaque pack (`lang-sw.js`, `lang-ln.js`) contient une table `window.__cnPhrases.<langue>` « texte français affiché → traduction » (environ 2 400 textes chacun), appliquée par le moteur de `translations.js` **uniquement quand le texte affiché est exactement celui de la table** ; un texte avec des variables (`{n} leçons`) fonctionne comme un modèle. Un texte absent de la table reste en français. Pour en ajouter un : l'écrire dans la table de chaque pack, puis `node tools/build.js` (les tests `lang-phrases` contrôlent les variables).
- Les modules avec leurs propres petits dictionnaires (`menu-pro.js`, `care-pro.js`, `showcase.js`) sont en 8 langues ; les autres (Académie, Centre de localisation, guide, constructeur de site, panneau) restent à faire.
- Les modules qui ajoutent leurs propres textes passent par `addTranslation(langue, clé, texte)` : jamais d'écriture directe dans `TRANSLATIONS[langue]` (un test le vérifie).
- Corriger un texte : le français dans `translations.js`, une autre langue dans son `lang-xx.js`, puis `node tools/build.js` (qui écrit le numéro de version du fichier dans `index.html`).

---

## Partie 8 : Tests

**Commande** : `node --test tests/*.test.js` (Node.js 20 ou plus, aucune dépendance à installer).
**Dernier résultat complet** : **716 tests sur 716 réussis**, répartis dans **72 fichiers**, aussi sur une copie « ordinateur GitHub vierge » (sans aucun paquet installé). La vérification finale est relancée avant livraison (voir la fin de ce document).
Les tests se lancent aussi tout seuls sur GitHub à chaque dépôt si `ci.yml` est rangé dans `.github/workflows/`.

### Comment les tests sont faits

- Les fonctions serveur sont chargées avec de **fausses** versions de Firebase, de la sécurité et des notifications.
- Une **fausse base Firestore en mémoire** imite les lectures, les écritures, les filtres et les **transactions avec versions** (rejeu en cas de conflit), pour vérifier les doubles clics et les rejeux.
- Les textes du front (`translations.js` pour le français, `lang-xx.js` pour les autres langues) sont exécutés dans un bac à sable isolé avec un **faux navigateur** (`tests/lang-env.js` : faux stockage, faux document, fausse horloge, faux téléchargement qui réussit, échoue ou ne répond jamais).
- Des **tests de sabotage** ont été faits : on retire volontairement une protection (dernier choix de langue, double téléchargement, garde par pays, exception administrateur…) et on vérifie qu'au moins un test devient rouge.

### Ce qui est couvert

| Domaine | Fichiers | Tests | Ce qui est vérifié |
|---|---|---|---|
| **Argent et paiements** | `admin-requests`, `saspay`, `payment-webhook`, `optgateway`, `mobile-money-opt`, `pay-speed`, `pay-flow`, `payment`, `self-purchase`, `balance-guard`, `saspay-queue`, `panel-wd` | **159** | Opérations admin (retraits, domaines, dépôts) appliquées **une seule fois**, remboursements uniques, rapport financier et CSV, signatures des notifications, rejeu d'une même notification sans double crédit, taux de change, file SasPay de plus de 100 paiements, achat de son propre produit refusé, contrôle des soldes, retraits vendeurs. |
| **Sécurité et intégrité** | `xss-audit`, `safe-http`, `integrity`, `care` | **30** | Aucun texte saisi inséré sans protection, adresses internes refusées, secrets chiffrés, fichiers valides, traductions complètes, boutons reliés à une fonction, limite de 12 fonctions Vercel, en-têtes de sécurité non affaiblis, assistance (demandes limitées à 5 en cours, droits), export personnel sans secrets. |
| **Messagerie et notifications** | `messaging`, `notifications`, `notification-click`, `message-notification`, `push-guide`, `monitoring` | **58** | Envoi, lecture, clic sur une notification, guide d'activation des notifications (une seule demande de permission), App Check (reCAPTCHA v3) et collecte des erreurs. |
| **Académie et IA** | `academy-ai`, `academy-quiz`, `academy-trial`, `academy-v2`, `study-planner`, `ai-spend` | **42** | Génération de cours, quiz, essai gratuit, planning d'étude, plafond de dépense IA. |
| **Sites et pages publiques** | `render-site`, `render-business`, `site-owner`, `site-system`, `site-panel`, `site-panel-render`, `site-stats`, `share-page`, `invoice-page` | **39** | Génération des sites, pages d'entreprise, panneau propriétaire, statistiques, pages de partage, factures. |
| **Langues et poids** | `lang-packs`, `perf-budget` | **24** | Chaque pack de langue bien formé et rangé sous son code ; texte **identique** quel que soit l'ordre d'arrivée des fichiers ; français affiché en attendant, puis langue appliquée à l'arrivée ; pas de double téléchargement ; réseau absent, lent ou en panne ; choix qui change vite ; reprise au retour du réseau ; le fichier rapide ne contient aucune autre langue ; démarrage anticipé dans `index.html` identique à la détection du moteur ; `build.js --check` refuse un pack modifié ; petites images jamais lourdes ; garde-fou de poids. |
| **Admin : bénéfices et services par pays** | `admin-profit`, `availability` | **16** | Périodes (aujourd'hui, 7/30/92 jours, mois, tout), lecture limitée et plafonnée à 3 000 commandes, total signalé comme partiel au-delà ; pays de la connexion, réglage nettoyé, refus Boutique et Boost **avant** toute transaction, administrateur jamais bloqué, pays inconnu ou panne = ouvert, **fichier `availability.js` absent (dépôt incomplet) = ouvert aussi**, une lecture par minute, nombre de fonctions Vercel ≤ 12. |
| **Divers** | `earth-live`, `event-checkin`, `counters`, `my-activity`, `legacy-host`, `intro-splash`, `admin-icons`, `bundle`, `langues-afrique`, `connexion-pays` | **69** | Carte en direct, validation des billets, compteurs, activité, ancien domaine non indexé, écran d'intro, icônes admin et **numéros de version**, **fichier regroupé à jour**, Kiswahili / Lingála, liste des pays de recharge SasPay (alphabétique, sans pays favori). |

### Ce qui n'est PAS couvert (à lire)

| Manque | Conséquence |
|---|---|
| **Aucun test avec de vrais fournisseurs de paiement** (SasPay, Cryptomus, MBotePay, OPTGateway) | La logique est vérifiée avec des réponses imitées. Un essai réel en mode test chez chaque fournisseur reste à faire par toi. |
| **Aucun test de bout en bout complet dans un navigateur** (l'environnement de travail n'atteint pas Firebase) | Les parcours « je clique, je vois » ne sont pas rejoués automatiquement. Des essais réels dans Chromium (Firebase remplacé par un faux objet) ont été faits à la main pour les langues et la vitesse : résultats dans la partie « Performance », mais **non rejoués par la suite de tests**. |
| **Règles Firestore non testées** | Je n'ai pas le fichier de règles ; leur comportement n'est pas vérifié. |
| **Pas de test de charge** | On ne sait pas combien de personnes en même temps. |
| **Tailles d'écran et vrais téléphones** | Contrôlées par lecture du CSS, pas sur appareils. |
| **Allemand, Kiswahili et Lingála** | Les textes sont testés pour la structure (clés, chiffres, repli en français) mais **pas relus par un locuteur natif**. |

### Vérification finale avant livraison

Les résultats exacts de la dernière exécution (build, `--check`, tests) sont donnés dans le message de livraison.

---

## Partie 9 : Performance

Ce rapport donne des chiffres **mesurés** (poids des fichiers et temps dans un vrai navigateur Chromium avec réseau et processeur ralentis), et dit clairement ce que ces mesures **ne prouvent pas**.

### 1. Ce qui a été fait dans cette étape

| Changement | Effet mesuré |
|---|---|
| **Les langues se chargent à la demande.** Le français reste dans l'application ; l'anglais, l'espagnol, l'italien, le portugais, le kiswahili et le lingála sont des petits fichiers (`lang-xx.js`) téléchargés seulement si la personne choisit cette langue. | `app.min.js` : 1 307 062 → **986 209 octets** (−321 Ko bruts). Le texte de 11 858 entrées est identique à avant (comparé un par un). |
| **Logo de l'en-tête et de la carte de bienvenue** : l'icône 192 px (38 Ko) remplace l'icône 512 px (225 Ko), même dessin, affichée en 34 / 46 / 50 pixels. | −183 Ko téléchargés à chaque première ouverture. |
| **Onglet Bénéfices de l'admin** : lecture limitée à la période choisie (30 jours par défaut, 3 000 commandes au plus) au lieu de toute la collection `orders`. | Nombre de lectures Firestore borné ; « Tout » reste possible, par choix explicite. |

### 2. Mesures dans un vrai navigateur

**Méthode.** Chromium réel, serveur de mesure avec compression **Brotli** (comme un hébergeur), cache vide à chaque passage (première visite). Deux réseaux simulés, avec processeur 4 fois plus lent (téléphone modeste) : **4G lente** (1,6 Mbit/s, 150 ms) et **3G** (400 kbit/s, 400 ms). Chaque chiffre est la **médiane** de 5 passages (4G lente) ou 3 passages (3G). « Avant » = copie exacte du projet juste avant ce travail ; « après » = version livrée. Aucune erreur JavaScript dans les deux versions (Firebase est remplacé par un faux objet, car l'environnement de travail ne l'atteint pas).

#### Première ouverture d'un visiteur français (le cas courant)

| | 4G lente avant | 4G lente après | 3G avant | 3G après |
|---|---|---|---|---|
| Page prête (DOMContentLoaded) | 4 794 ms | **3 597 ms** (−25 %) | 18 615 ms | **13 751 ms** (−26 %) |
| Page complètement chargée | 7 154 ms | **5 955 ms** (−17 %) | 27 308 ms | **22 441 ms** (−18 %) |
| Octets téléchargés | 1 250 Ko | **1 009 Ko** (−19 %) | 1 250 Ko | **1 009 Ko** |

#### Première ouverture d'un visiteur dont le téléphone est en anglais

Le fichier de sa langue est demandé tout de suite (en parallèle du reste), pas après.

| | 4G lente avant | 4G lente après | 3G avant | 3G après |
|---|---|---|---|---|
| Texte affiché en anglais | 4 796 ms | **3 707 ms** | 18 599 ms | **14 197 ms** |
| Octets téléchargés | 1 250 Ko | 1 031 Ko | 1 250 Ko | 1 031 Ko |

#### D'où vient le gain

| Étape | Octets (visiteur français) | Page prête 4G lente |
|---|---|---|
| Avant | 1 250 Ko | 4 794 ms |
| Après la découpe des langues seule | 1 192 Ko (−59 Ko) | 4 425 ms (−0,4 s) |
| Après le logo allégé aussi | 1 009 Ko (−183 Ko de plus) | 3 597 ms |

**Ce qui n'a pas changé** : le temps de calcul JavaScript (≈ 400 à 480 ms mesurés, identique avant et après, à la marge d'erreur près). Le gain vient du **téléchargement**, pas du calcul.

#### Changer de langue

| Cas | 4G lente | 3G |
|---|---|---|
| Français → espagnol (fichier de 23 Ko à télécharger) | **0,30 s** | **0,89 s** |
| Repasser sur une langue déjà chargée | ≈ 10 ms, aucune requête | ≈ 16 ms, aucune requête |

#### Pannes et retours

| Situation | Résultat vérifié dans le navigateur |
|---|---|
| Pas de réseau au moment de changer de langue | La langue actuelle reste, le sélecteur revient dessus, message rouge « Impossible de charger cette langue. Vérifie ta connexion puis réessaie. », le choix enregistré ne change pas, aucune erreur. |
| Le réseau revient, la personne réessaie | La langue s'applique. |
| Ouverture en anglais sans réseau pour le fichier de langue | Texte en français (jamais de texte vide ni de clé brute) ; **dès que la connexion revient, l'anglais s'applique tout seul**. |
| Fichier de langue qui ne répond jamais | Abandon propre après 12 s. |
| Choix qui change vite (anglais puis espagnol) | Le dernier choix gagne, même si les fichiers arrivent dans le désordre. |

#### Deuxième visite (cache du navigateur), visiteur anglais, 4G lente

| | 1re visite | 2e visite |
|---|---|---|
| Octets téléchargés | 1 031 Ko | **11,7 Ko** |
| Texte affiché en anglais | 3 642 ms | **592 ms** |
| `app.min.js` et `lang-en.js` redemandés au serveur | — | **non** (cache d'un an, nom versionné) |

### 3. Poids des fichiers (octets)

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
| `lang-ln.js` (lingála, bêta) | 317 320 | environ 95 000 | — |
| `lang-de.js` (allemand, bêta) | 329 671 | environ 107 500 | — |

(Les tailles de `lang-sw.js` et `lang-ln.js` ci-dessus datent d'avant les tables d'écrans internes ; aujourd'hui ≈ 316 Ko chacun, ≈ 95–102 Ko compressés. Ils ne sont téléchargés que si la personne choisit la langue.)

Les packs ne sont **pas** minifiés : ce sont les fichiers à modifier pour corriger un texte (puis `node tools/build.js`).

### 4. Ce qui est téléchargé à chaque première ouverture (version livrée)

46 requêtes, 1 009 Ko compressés (vidéos d'intro non comptées). Les plus gros :

| Fichier | Taille |
|---|---|
| `app.min.js` | 206 Ko |
| `logo-mark.png` | 124 Ko |
| `hero-phones-v2.webp` | 78 Ko |
| `cn-serif.woff2` | 40 Ko |
| `icon-192-v2.png` | 38 Ko |
| `academy-hub.js` | 33 Ko |
| page `/` (HTML) | 32 Ko |
| `messaging-pro.js` | 31 Ko |
| `app.min.css` | 29 Ko |
| 4 polices (`cn-inter-400/500/600`, `cn-display-600`) | 24 à 26 Ko chacune |
| `panel-store.js` | 24 Ko |

### 5. Mécanismes qui accélèrent déjà les visites suivantes

| Mécanisme | Effet |
|---|---|
| `app.min.js`, `app.min.css` et **les packs de langue** : cache d'**1 an** (`immutable`), nom versionné par empreinte | Après la 1re visite, rien à retélécharger tant que le fichier ne change pas. |
| Images, polices : cache 7 jours + mise à jour en arrière-plan | Affichage immédiat, rafraîchi discrètement. |
| Vidéos d'intro : cache d'1 an | Pas de retéléchargement. |
| `sw.js` et `manifest.json` : toujours revérifiés | Les mises à jour arrivent (on change `CACHE_NAME` à chaque livraison). |
| Service worker (PWA) | L'application démarre depuis la mémoire du téléphone. |
| `/api/*` : jamais en cache | Les soldes et les statuts sont toujours à jour. |
| Compression, `defer` sur le script principal, repli automatique si le fichier regroupé échoue | Affichage sans blocage, avec secours. |

### 6. Points faibles restants (mesurés)

| Point | Pourquoi c'est un souci | Gain possible |
|---|---|---|
| ~~`logo-mark.png` : 124 Ko~~ | **Fait (v41)** : l'écran d'ouverture utilise `logo-mark-480.webp` (40 Ko). | — |
| ~~`hero-phones-v2.webp` : 78 Ko~~ | **Fait (v41)** : 4 tailles (34 / 47 / 64 / 79 Ko), le téléphone choisit la bonne. | — |
| 5 polices : ≈ 142 Ko | Téléchargées à l'ouverture. | Garder 3 graisses au lieu de 4 ; « sous-ensemble » des caractères réellement utilisés. |
| Modules JS chargés au démarrage (`academy-hub.js`, `messaging-pro.js`, `panel-store.js` : ≈ 88 Ko) | Rarement utiles dès la 1re seconde. | Les charger quand la personne ouvre le service. |
| `script.js` est un seul gros bloc | Tout est analysé même si on n'ouvre qu'un service. | Découpage par service. Chantier important. |
| `index.html` de 32 Ko compressés | Contient l'écran de tous les services. | Charger les écrans rares à la demande. |
| `icon-512-v2.png` (225 Ko) | Reste nécessaire pour l'installation de l'application (manifest). | Version optimisée du même dessin. |
| Onglet **Tableau de bord** de l'admin lit encore `users` et `orders` en entier (`loadStats`) | Coût de lecture croissant. | Compteurs agrégés. |

### 7. Ce que ces mesures ne prouvent pas

- Ce sont des mesures **de laboratoire** (réseau et processeur simulés), pas des téléphones réels : l'ordre de grandeur est fiable, pas le chiffre exact sur ton téléphone.
- Les bibliothèques Firebase (chargées depuis les serveurs de Google) ne sont **pas** incluses : elles étaient injoignables et ont été remplacées par un faux objet, de la même façon avant et après.
- Les vidéos d'intro ne sont pas comptées (identiques avant et après).
- Aucun test de charge (nombre de personnes en même temps).
- Un visiteur dont le fichier de langue arrive après l'ouverture voit brièvement le texte en français avant la bascule (en général le fichier arrive avant : il est demandé en même temps que le script principal). Avant cette étape, ce visiteur voyait déjà le français jusqu'à l'exécution du script principal.
- Hors ligne, une langue **jamais ouverte avant** ne peut pas être choisie (message clair) ; une langue déjà utilisée reste disponible grâce au cache.

### 8. Coût Firestore et serveur

- Les tâches automatiques tournent **1 fois par jour** (6 h et 8 h) : compatible avec la formule gratuite Vercel.
- Les files de paiement (SasPay) sont lues par **pages limitées** (3 à 5 pages) : coût de lecture borné.
- Le rapport financier lit au maximum **5 000 lignes** du relevé : coût borné.
- L'onglet **Bénéfices** lit au maximum **3 000 commandes** (période choisie) ; seul le choix « Tout (peut être lent) » relit toute la collection.
- Le réglage « services par pays » est lu **une fois par minute au plus** par le serveur (mémoire de 60 s).

---


### 7. Mise à jour « démarrage plus rapide » (v41) — mesures avant / après

Mesure dans Chromium, téléphone modeste (processeur ralenti 4 fois), réseau **4G lente** (1,6 Mb/s, 150 ms), médiane de 5 essais, vidéo d'ouverture servie comme en vrai. Les scripts Firebase ne sont pas comptés (le banc d'essai n'a pas accès à Internet) : le gain réel est donc au moins aussi grand.

| Mesure | Avant | Après |
|---|---|---|
| Application prête (DOMContentLoaded) | 4,6 s | **3,6 s** |
| Page entièrement chargée | 7,1 s | **6,3 s** |
| Données téléchargées à la 1re ouverture | 1 338 Ko | **1 181 Ko** |
| Sur réseau **3G** (400 Kb/s) : prêt / 1er élément principal | 18,3 s / 13,6 s | **15,0 s / 6,6 s** |

Sans la vidéo (visiteur non francophone ou téléphone qui la coupe) : prête en 3,0 s au lieu de 3,6 s, premier élément principal (le logo) en 1,5 s au lieu de 2,9 s.

Ce qui a changé (rien de visible côté dessin, tout est dans les tests `tests/perf-budget.test.js`) :

| Changement | Effet |
|---|---|
| Logo de l'écran d'ouverture : `logo-mark-480.webp` (480 × 224, 40 Ko) au lieu de `logo-mark.png` (720 × 335, 127 Ko). Même dessin (écart maximal 2/255 par couleur, invisible). `fetchpriority="high"`. L'ancien fichier reste en place. | −87 Ko ; apparaît 1,4 s plus tôt sur 4G lente. |
| Image d'accueil : `srcset` avec 600 / 800 / 1000 / 1200 px et `fetchpriority="low"` (dimensions réservées, pas de saut de page). | −20 à −45 Ko selon l'écran ; ne gêne plus le script principal. |
| Script principal `app.min.js` : `<link rel="preload" … fetchpriority="high">` dans l'en-tête. `tools/build.js` met maintenant à jour **toutes** les occurrences de `app.min.js?v=` / `app.min.css?v=`. | Le téléchargement démarre ~0,2 s plus tôt et passe avant les images. |
| Petite icône d'en-tête `icon-128-v2.png` (9,5 Ko) et icône d'onglet `favicon-48-v2.png` (2,5 Ko) ; la 192 px reste déclarée (Google, installation). | −26 Ko à l'ouverture. |
| Préparation de la connexion à `gstatic.com` **sans** « crossorigin » (les scripts Firebase n'en ont pas) en plus de l'existante. | Évite une connexion neuve (≈ 1 à 2 allers-retours réseau). Non mesurable en laboratoire. |
| Vidéo d'ouverture (≈ 310 Ko) : **non téléchargée** si la connexion est lente (2G/3G ou moins de 1,5 Mb/s). Le logo fixe s'affiche à la place. | −312 Ko sur réseau lent ; le script principal n'est plus ralenti. Sans effet sur iPhone / Firefox (pas d'information de connexion). |

À savoir : le service worker passe à `coeurnohboost-v41` ; il faut rouvrir l'application 2 fois après le dépôt.

**Pistes non faites (à décider ensemble)** : l'écran d'ouverture dure toujours 2,6 s (choix de marque : la durée est le plus gros délai fixe, on peut la réduire ou la limiter à la 1re ouverture du jour) ; scripts Firebase inutiles au démarrage (`app-check` ≈ 14 Ko non activé, `messaging` ≈ 19 Ko) ; minifier les 30 modules (gain mesuré seulement ≈ 50 Ko compressés) ; découper `script.js` (140 Ko compressés).

### 9. Mise à jour v42 — comptes inactifs récupérables, cartes cliquables, système « en ligne », référencement

**Ce qui a changé pour toi (admin)**

| Avant | Maintenant |
|---|---|
| Les cartes de la page **Statistiques** n'étaient que des chiffres. | Chaque carte est un **bouton** (aussi au clavier) : *Utilisateurs* → liste des utilisateurs ; *Nouveaux (7 jours)* → liste des utilisateurs ; *Commandes totales* → toutes les commandes ; *Commandes en attente* → commandes filtrées « En attente » ; *Chiffre d'affaires* → Bénéfices ; *Dépôts à valider* → Dépôts ; *Comptes archivés* → la liste des comptes archivés. |
| Onglet Commandes : liste unique. | **Puces de filtre** : Toutes / En attente / En cours / À vérifier / Terminées / Remboursées (lit les 400 plus récentes quand un filtre est choisi). |
| Un compte absent 30 jours était **détruit** (connexion + données) : la personne ne pouvait plus se reconnecter. | Le compte est **mis de côté (archivé)**, jamais détruit. La personne se reconnecte avec le **même e-mail / même Google / même mot de passe** et retrouve **toutes ses informations**, avec un message « Bon retour ! ». |

**Comment fonctionne l'archivage** (`api/_lib/inactive-cleanup.js`, tâche quotidienne existante, aucune nouvelle fonction Vercel) :

| Étape | Détail |
|---|---|
| 1. Copie | Fiche personnelle, profil public, publications, appareils et contacts d'urgence sont copiés dans `archived_accounts/{uid}` (collection **réservée au serveur** : les règles Firestore refusent déjà tout accès aux téléphones, **aucun changement de règles**). |
| 2. Drapeau | Le compte de connexion reste ; on lui pose le drapeau `archived` (les autres droits du compte sont conservés). Le nettoyage saute les comptes déjà archivés. |
| 3. Retrait | Les originaux sont retirés de l'application (la fiche personnelle en dernier). Si ce retrait échoue, le drapeau et la copie sont annulés : le compte reste comme avant. |
| Effacé pour la vie privée (jamais copié) | Position en direct, historique de position, session SOS, liens de partage de position, présence. |
| Jamais touché | Commandes, mouvements d'argent, notifications, partages reçus, contacts d'urgence des autres. |
| Garde-fous inchangés | Jamais archivé : l'admin, un compte récent ou vu depuis moins de 30 jours, un solde > 0, un site / entreprise / formation / site client. **Nouveau** : un compte trop gros (plus de 1 500 éléments à copier) est laissé tel quel. Le **premier passage reste à blanc**. |

**Comment le compte revient** (`restoreAccount`) : à l'ouverture, si la fiche manque (ou si le compte porte encore le drapeau), l'application demande au serveur `POST /api/payment-initiate {provider:'restore'}` (limité à 12 par heure, seulement pour **son propre** compte). Le serveur remet tout en place **sans écraser** une donnée vivante ; la seule fiche remplacée est une fiche vide recréée automatiquement après l'archivage. Puis il retire le drapeau et efface la copie. Trois filets : `auth-guard.js` (`ensureUserDoc`, `healAccount`) récupère **avant** de créer une fiche vide et ne crée **rien** en cas d'erreur réseau ; `recordSeen` récupère aussi si le jeton porte le drapeau.

**Page admin → Utilisateurs → « Comptes archivés »** : liste (100 plus récents) avec **Récupérer** (à la main) et **Supprimer définitivement** (copie + compte de connexion ; refusé pour un compte non archivé et pour l'admin). Actions serveur `archives_list`, `archive_restore`, `archive_purge` dans `payment-webhook.js` (réservées à l'admin).
**« Supprimer mon compte »** (Paramètres) efface aussi la copie d'archive. `legal.html` (Confidentialité) décrit ce fonctionnement.

**Système « en ligne »** (`api/_lib/online-now.js`, aucune nouvelle fonction Vercel)

| Où | Ce que tu vois |
|---|---|
| Admin → Statistiques | Carte **« En ligne maintenant »** (nombre + « X dans l'heure · Y en 24 h »), mise à jour **toute seule toutes les 30 s** ; un clic ouvre la liste des personnes en ligne. |
| Admin → Utilisateurs | En haut : **« En ligne maintenant : N »** avec la liste (nom, e-mail, pays, « Actif il y a 1 min », bouton Message) et bouton Actualiser. Dans toute la liste, une pastille verte **« En ligne »** apparaît à côté du nom des personnes connectées. |
| Application (accueil connecté) | Petite pastille **« 1 284 membres en ligne »** (8 langues), rafraîchie toutes les 90 s tant que l'application est visible. **Seul le nombre** est donné aux membres, jamais de noms. Affichée à partir de **3** personnes en ligne (pour ne pas afficher « 1 en ligne », c'est soi-même). Réglage : `CN_ONLINE_MIN_SHOWN` dans `script.js`. |
| Profil d'un vendeur / messagerie | Inchangé : « En ligne » / « Vu il y a… » (même règle des 5 minutes). |

Comment ça marche : chaque téléphone dont l'application est **visible** écrit un battement `lastActiveAt` toutes les 2 min dans `presence/{uid}` (même document qu'avant, **aucun changement de règles Firestore**). Une personne est « en ligne » si son dernier battement a moins de **5 minutes**. Nouveau : **application en arrière-plan = pas de battement** (donc plus compté en ligne, et moins de batterie / d'écritures) ; au retour dans l'application, battement immédiat. Le comptage est fait par le **serveur** (comptage groupé : 1 lecture facturée pour 1 000 personnes comptées) et gardé **20 s en mémoire** : coût de lecture minuscule, même avec beaucoup de monde. La liste nominative est donnée **uniquement à l'admin** (`online_now` dans `payment-webhook.js`) ; le public passe par `payment-initiate {provider:'online'}` (nombres seulement, personne connectée requise, sans limite par personne pour ne pas coûter une écriture à chaque appel).
**Limite honnête** : seules les personnes **connectées à un compte** sont comptées (un visiteur sans compte n'écrit rien) ; le nombre est une photo à 5 minutes près, pas à la seconde.

**Référencement** : il était déjà complet (balises, Open Graph, données structurées Organisation / Application / FAQ, plan du site avec `hreflang`, guide en 5 langues, robots.txt). Ajouts : l'allemand, le swahili et le lingala dans les langues déclarées (`inLanguage`), `og:locale` allemand et swahili, date du plan du site mise à jour. **Aucun site ne peut promettre d'être « premier partout »** : ce qui compte maintenant, c'est de déclarer le site dans **Google Search Console** et **Bing Webmaster** (envoyer `sitemap.xml`), et d'avoir des liens depuis d'autres sites.

**Tests** : `tests/inactive-archive.test.js` (10 tests : archivage, retour à l'identique, aucun écrasement, garde-fous, compte trop gros, filet `recordSeen`, actions admin, branchements) et `tests/online-now.test.js` (5 tests : fenêtre de 5 min, heure / 24 h, mémoire de 20 s, liste admin, branchements et confidentialité). Essais réels dans Chromium : cartes (clic + clavier), filtres de commandes, retour de compte (récupéré / rien à récupérer / erreur réseau), carte et liste « en ligne » de l'admin, pastille « membres en ligne » (visible à 1 284, cachée à 2) — cet essai a révélé et fait corriger un vrai défaut (mauvaise source du jeton) que les tests simulés ne voyaient pas.

À savoir : le service worker passe à `coeurnohboost-v42` ; il faut rouvrir l'application 2 fois après le dépôt (et la page admin aussi). **Limites** : les parrainages (filleuls) d'un compte archivé disparaissent des comptes le temps de l'archivage ; un compte archivé qui n'a jamais de fiche personnelle (inscription jamais finie) n'est pas touché.

### 10. Mise à jour v43 — vidéo d'ouverture, Boutique « vitrine », contacts et paiement du vendeur, liste des Entreprises

**Vidéo d'ouverture (intro animée)** : la v41 avait ajouté une règle « connexion lente → pas de vidéo » qui la supprimait chez toi. Elle est retirée : la vidéo est **tentée sur toutes les connexions** (délai de démarrage 4,5 s ; si elle ne démarre pas, l'image fixe prend le relais). Elle reste sautée seulement : si l'application a été rouverte il y a moins de 2 minutes (réouverture rapide, voulue), mouvement réduit demandé, économie de données, grand écran, ou langue non française. Fichiers : `index.html` (script de démarrage), `script.js` (`hideAppSplash`), test `tests/perf-budget.test.js`.

**Boutique « vitrine »** (`shop-pro.js`, chargé **à la demande** à l'ouverture de la Boutique, donc `app.min.js` ne grossit presque pas ; l'ancienne liste reste en secours si le fichier ne se charge pas)

| Ce que voit la personne | Détail |
|---|---|
| Couleurs | **Palette de l'application** (le vert qui fatiguait les yeux est supprimé) : bleu d'action `#1d4f91` pour les boutons pleins, ardoise `#28374f` pour les icônes, nuit `#14263f` pour les sélections, orange `#f39c1f` uniquement sur « Vendre ». Onglets plats, pastilles de filtre, cartes sobres, aucun dégradé. Tout se règle avec les variables `--sx-*` en tête de `shop-pro.js` (mode clair et mode sombre). |
| Accueil | Bandeau, recherche, onglets Accueil / Catalogue / Bibliothèque / Panier, catégories à icônes, « Ventes flash » avec compte à rebours, nouveautés, plus aimés, vendeurs vérifiés, vus récemment. |
| Catalogue | Filtres (type, prix mini/maxi, promotions, vendeurs vérifiés, favoris), 5 tris, pastilles de filtres, 20 articles puis « Voir plus ». |
| Vitrine d'un vendeur | Lien partageable `https://coeurnohuniverse.com/?boutique=IDENTIFIANT` + QR (dans le menu **Ma boutique**). |
| Bouton « Ma boutique » | **Remplace** le bouton QR du haut. Menu : Contacts et paiement, Publier un article, Voir ma vitrine, QR de ma boutique, Espace vendeur. |
| Contacts du vendeur | WhatsApp, appel, e-mail, Facebook, Instagram, TikTok, Telegram, site web : icônes sur sa vitrine ; WhatsApp aussi sur chaque carte article. |
| Paiement du vendeur | Jusqu'à **3 liens de paiement** (n'importe quelle passerelle : Mobile Money, PayPal, Stripe, Flutterwave, banque…) + **QR de paiement** (image) + message pour l'acheteur. Bouton **« Payer le vendeur »** sur la vitrine et icône portefeuille sur les cartes. |

**Règle importante (argent)** : un lien ou un QR de paiement du vendeur est un paiement **direct entre l'acheteur et le vendeur, hors Coeurnoh Universe**. L'application ne le confirme jamais, ne le marque jamais « payé », ne crédite rien, ne calcule aucun montant, ne le rembourse pas. L'écran le dit en clair (acheteur et vendeur). Un lien ne s'ouvre qu'après l'écran **« Tu quittes l'application »** (nom du site affiché, https obligatoire). Les paiements **dans** l'application (solde, panier, remise de 5 % dès 4 articles, 90 % vendeur / 10 % commission) restent calculés **côté serveur** (`api/shop-purchase.js`, inchangé).

**Où c'est enregistré et pourquoi** : `shop_profiles/{uid}` (Firestore), collection **réservée au serveur** (aucune règle Firestore ne l'ouvre aux téléphones : aucun changement de règles). L'application passe par `POST /api/payments-actions` (aucune nouvelle fonction Vercel : il y en a toujours 12) :

| Action | Qui | Ce qu'elle fait |
|---|---|---|
| `shop_profile_save` | la personne connectée (20 / période) | Enregistre **sa** boutique (jamais d'identifiant venu du téléphone). Garde seulement des liens https sûrs : pas d'adresse IP, pas de `localhost`, pas d'identifiant dans le lien, pas de `javascript:` ; réseaux sociaux = lien du bon réseau ou simple nom ; QR = image de l'hébergeur d'images de l'application (`res.cloudinary.com`, `/image/upload/`) ; 3 liens au plus, nom obligatoire. Tout vide = fiche supprimée. |
| `shop_profile_get` | toute personne connectée (120 / période) | Lit jusqu'à 40 vendeurs **en une requête** ; ne renvoie que les champs publics. Réponse gardée 5 minutes dans l'application. |
| `shop_profile_block` | **admin seulement** | Bloque / débloque les liens de paiement d'un vendeur (champ `payBlocked`). Ses contacts restent ; ses liens et son QR ne s'affichent plus ; il ne peut pas les remettre tant que c'est bloqué. |

**Admin** : page **Signalements** → pour chaque signalement qui désigne un vendeur, boutons **« Bloquer ses liens de paiement »** / **« Débloquer »** (avec confirmation). Un acheteur peut signaler un vendeur depuis la fenêtre « Payer le vendeur ». Le compte archivé (comptes inactifs) emporte aussi `shop_profiles` ; « Supprimer mon compte » l'efface ; « Télécharger mes données » l'inclut.

**Coût et vitesse** : articles gardés 2 minutes ; les « j'aime » déjà connus ne sont plus relus un par un (avant : jusqu'à 200 lectures à chaque ouverture) ; les compteurs en direct ne s'abonnent qu'au toucher d'un cœur ; affichage par pages de 20 ; `content-visibility:auto` sur les cartes.

**Liste des Entreprises (Découvrir)** : cartes « vitrine » (bandeau, logo, nom + badge vérifié + badge Pro, catégorie, accroche, adresse, nombre de vues) et gestes en un toucher : **Voir la page**, WhatsApp, Appeler, Partager. Couleurs de l'application (icônes ardoise, bleu d'action seulement sur le bouton plein et le badge Pro). Fichiers : `script.js` (`renderBusinessCards`), `style.css` (`.bzl-*`).

**Académie et « Créer ton site » (mise en forme professionnelle)** : les deux écrans étaient déjà complets ; ils sont maintenant plus sobres et cohérents avec le reste de l'application. « Créer ton site » : carte du site (icône, nom, badge **Publié** / **Brouillon**, lien dans un cadre clair avec icône), note « site privé » en bleu calme, offre **Pack Site Professionnel** présentée avec son prix, la ligne de réduction et la liste des avantages à coches (plus d'orange ni de bordure criarde), cercle de qualité du site qui suit maintenant le mode sombre (avant : centre blanc). Académie : couvertures de cours sans couleur vive (famille bleu / ardoise de l'application) et cartes « Exemples » de tous les services (Académie, Emploi, Immobilier, Événements, etc.) en une seule teinte ardoise au lieu d'une couleur par service. Les images envoyées par l'admin ne sont pas touchées.

**Tests** : `tests/shop-pro.test.js` (calculs, 8 langues, branchements, échappement, liens sûrs), `tests/shop-profile.test.js` (validation serveur, lecture groupée, blocage admin, bouton admin), `tests/business-cards.test.js`. Le service worker passe à `coeurnohboost-v44` ; il faut rouvrir l'application 2 fois après le dépôt (et la page admin aussi).

**Limites honnêtes** : (1) les liens de paiement d'un vendeur ne sont pas vérifiés par Coeurnoh : seul le blocage par l'admin protège les acheteurs ; (2) les couleurs de la Boutique se règlent en un seul endroit (`--sx-*`) si une teinte ne te plaît pas ; (3) la connexion par SMS réelle et les connexions Apple / Facebook / Microsoft restent **reportées** ; (4) la vidéo d'ouverture est volontairement sautée à la réouverture rapide (< 2 minutes).

### 11. Mise à jour v44 — retour arrière sûr, détail d'une publication, Boîte à outils, Académie pédagogique, « Crée ton site » pour les formations

**Bouton « Retour » du téléphone (ne ferme plus l'application)** (`script.js`) : chaque écran ouvert (fenêtre, page de menu, plein écran de l'Académie `#cnh-fs`, onglet) ajoute une entrée dans l'historique du navigateur avec un numéro (`history.state.cnIdx`). Le geste « Retour » ferme d'abord le calque le plus haut, puis revient à l'écran précédent. Même **après une actualisation de la page**, l'application garde une entrée de protection : le Retour ramène à l'accueil au lieu de quitter. La protection s'arme seulement quand la personne est connectée (`installBackTrap()`). Le plein écran de l'Académie a sa propre gestion : il retire son entrée puis la remet, donc un Retour dans une leçon revient à la liste.

**Détail d'une publication : qui a aimé, contact, vues** (`post-social.js` à la racine, chargé à la demande ; `api/_lib/post-social.js` côté serveur) :

| Ce que voit la personne | Détail |
|---|---|
| Nombre de vues | Photos, vidéos et textes. **Une vue par personne et par publication** ; les vues de l'auteur sur sa propre publication ne comptent pas. |
| Qui a aimé | Liste (60 personnes au plus) avec nom, photo, badge vérifié et type de réaction ; toucher une personne ouvre son profil. Chaque ligne permet aussi de **suivre** la personne et de lui **écrire** (messagerie de l'application). Textes en 8 langues. |

| Action serveur (`POST /api/payments-actions`) | Qui | Ce qu'elle fait |
|---|---|---|
| `post_likers` | personne connectée (120 / période) | Lit les « j'aime » (300 au plus) et les profils publics **en lecture groupée** ; ne renvoie que des champs publics. |
| `post_views` | personne connectée (240 / période) | Compte les vues de 25 publications au plus par appel : crée `publication_views/{idPublication}_{uid}` et ajoute 1 à `viewsCount`. **Le téléphone n'écrit jamais un compteur public** : aucune règle Firestore à changer. |

**Boîte à outils** (`pro.css`) : l'entête de la page est maintenant pleine (plus transparente), l'espace en haut qui coupait l'écran est supprimé et les tuiles ont une grille régulière (icône, titre, description, pastille) en mode clair et sombre.

**Académie : voix, illustrations réelles, parcours plus simple** (`academy-visual.js` nouveau, chargé à la demande par `academy-hub.js` ; `academy-ui.css` ; `api/_lib/academy-ai.js` ; `api/_lib/academy-study.js`) :

| Nouveauté | Détail |
|---|---|
| Voix (explications et prononciation) | Lecture à voix haute avec la synthèse vocale **de l'appareil** (`speechSynthesis`, aucun coût, aucune clé). Textes découpés en morceaux de 170 caractères au plus. Lecteur guidé : leçon complète, section, pratique. Pour une langue étrangère : écoute, **répète**, pause « à toi », puis la suite. Langues : fr, en, es, it, pt, de, sw ; le lingála utilise la voix française faute de voix dédiée. |
| Images réelles (pas d'émojis) | Le serveur demande à l'IA un sujet d'illustration (`visual`) et une image par mot de vocabulaire (`img`). L'application cherche l'image sur **Wikipédia** (miniature libre de droits, page d'homonymie refusée) et affiche toujours le **crédit** avec le lien. Hôtes ajoutés à la politique de sécurité `vercel.json` (`connect-src` pour en, es, it, pt, de, sw, ln.wikipedia.org). |
| Schémas | Le serveur valide un schéma (`diagram` : étapes, frise, cycle, comparaison, arbre ; 6 éléments au plus, textes bornés). Le dessin est fait **dans l'application** à partir de données nettoyées (aucun SVG venu de l'IA). Les anciennes leçons reçoivent un schéma automatique. |
| Leçons plus riches | L'IA fait deux appels en parallèle : la leçon, puis les « extras » (supports pédagogiques ; limite de réponse portée à 4 000 jetons). |
| Auto-études plus faciles | Le formulaire demande seulement le sujet ; niveau, durée et options sont dans « Options avancées » avec une phrase qui explique chaque niveau. |

**« Crée ton site » : sites de formations et d'ateliers** (`api/_lib/site-formation.js` nouveau, `api/_lib/site-extras.js`, `api/render-site.js`, `site-pro.js`, `site-runtime.js`) :

| Nouveauté | Détail |
|---|---|
| Programme et sessions (éditeur) | Nouvelle tuile **« Programme et sessions »** (en premier pour un site d'enseignement). Trois onglets : **Programme** (durée, niveau, mode, horaires, langue, certificat), **Sessions** (jusqu'à 12 : formation, dates de début et de fin, lieu ou plateforme, places, prix), **Inscription** (jusqu'à 6 étapes + 6 badges de confiance, avec des étapes recommandées en un bouton). |
| Site public | Section **« Programme et inscriptions »** : fiches du programme, prochaines sessions (bouton **« Réserver ma place »** qui ouvre WhatsApp avec un message prêt, sinon le formulaire), étapes, badges. Une session terminée disparaît toute seule (calculée dans le fuseau du propriétaire). Plan gratuit : 3 sessions affichées ; payant : 12. |
| Vocabulaire par métier | Formation : « Nos formateurs », « Avis des apprenants » ; santé : « Notre équipe soignante » ; sport : « Nos coachs » ; juridique : « Notre équipe juridique ». Les autres métiers gardent « Notre équipe ». |
| Référencement Google | Une fiche **Course** par formation (nom, description, organisme) avec ses sessions (**CourseInstance** : dates, mode, lieu), en plus des données déjà présentes. |
| Langues | Tous les nouveaux textes sont traduits en **5 langues** (fr, en, es, it, pt), y compris les dates (« Du 3 déc. 2026 au 14 janv. 2027 » → « From 3 Dec 2026 to 14 Jan 2027 ») et « 20 places ». |
| Textes plus professionnels | Fuseaux horaires : liste internationale (une ligne par décalage, jamais de perte du fuseau déjà enregistré) au lieu d'une liste centrée sur un seul pays ; téléphone du formulaire de rendez-vous sans pays imposé ; exemples de prix et de livraison neutres. |

**Où c'est enregistré et pourquoi** : dans `mini_sites/{uid}` → `extras.formation`, par l'action serveur **`site_extras`** déjà existante : **aucune règle Firestore à changer, aucune nouvelle fonction dans `api/`** (le total reste à 12). Le serveur **valide tout** (`normalizeFormation`) : dates réelles seulement (2000 à 2100), fin après début, chevrons `<` `>`, caractères de contrôle, invisibles et marques de sens d'écriture retirés, longueurs bornées, doublons de badges retirés, prototype jamais pollué. La page publique ré-échappe encore chaque valeur. **Un ancien écran** (qui ne connaît pas le programme) **n'efface jamais** celui déjà enregistré : le serveur le conserve quand le champ n'est pas envoyé ; l'éditeur d'horaires et de panier renvoie aussi le programme à chaque enregistrement.

**Tests** : `tests/post-social.test.js`, `tests/academy-visual.test.js` (11 tests : validations serveur, 8 langues, SVG sûr, Wikipédia, ordre de lecture, politique de sécurité), `tests/site-formation.test.js` (10 tests : dates impossibles, textes dangereux, plafonds, sessions passées, échappement, Course, enregistrement sans perte, traduction des textes fixes, éditeur) ; `tests/academy-v2.test.js` accepte les nouveaux styles `.cnv-*` ; le service worker passe à `coeurnohboost-v45`. **Dernier résultat complet : 545 tests sur 545 réussis.**

**À faire une fois chez toi** : (1) déposer les fichiers, attendre le déploiement Vercel, **ouvrir l'application 2 fois** (page admin aussi) pour que les téléphones prennent la nouvelle version ; (2) créer un site de formation de test, activer « Programme et sessions », ajouter une session et ouvrir le lien public.

**Limites honnêtes** : (1) le bouton Retour a été vérifié dans un navigateur de test, **pas sur un vrai téléphone** ; (2) les voix dépendent des voix installées sur le téléphone (le lingála lit avec la voix française) ; (3) les images viennent de Wikipédia : sans réseau ou sans image libre, la leçon s'affiche avec son schéma ; (4) les nouveaux champs d'Académie (`diagram`, `visual`, `img`) n'existent que pour les leçons **générées après** cette mise à jour ; (5) les vues et la liste « qui a aimé » passent par les nouvelles actions serveur : elles fonctionnent après le déploiement des fichiers `api/` ; (6) les traductions en espagnol, italien et portugais du site public sont de bonne qualité mais pas relues par un locuteur natif ; (7) les exemples de la galerie de modèles restent africains (noms, villes) : ce sont des exemples, remplacés par les infos du propriétaire.

---

## Mise à jour v46 : vitrine d'accueil, galerie Google, assistant du cours, voix au choix

**1. Panneau de la page d'accueil** (`billboard.js` nouveau, chargé par `stability.js`) : sous les boutons « Créer mon compte » / « Se connecter », les photos et vidéos choisies par l'administrateur défilent comme un panneau publicitaire (glissement du doigt, points de navigation, bouton Pause, vidéos muettes en boucle avec bouton Son, lecture arrêtée hors écran, « réduire les animations » respecté). Sans réglage, l'image d'origine reste ; si cette image est introuvable, une **illustration intégrée** (SVG) la remplace : la zone n'est plus jamais vide. Le dernier panneau est gardé sur l'appareil pour un affichage immédiat à la visite suivante.

**2. Onglet admin « Vitrine & médias »** (`admin-media.js` nouveau, `admin.js`, `admin.html`) : une seule bibliothèque (60 médias au plus) avec deux interrupteurs par média : **Page d'accueil** (8 au plus affichés) et **Galerie Google**. Envoi vers Cloudinary (photo 10 Mo, vidéo 60 Mo) ; largeur, hauteur et durée sont relevées automatiquement. Titre, description, texte alternatif, lien au toucher, ordre, copie et partage du lien, retrait. Chaque changement s'enregistre seul. Réglages dans **Firestore `pricing/media_center`** (même principe que `pricing/auth_methods` : lisible par tous, modifiable par l'administrateur ; **aucune règle à changer, aucune nouvelle fonction dans `api/`**, le total reste à 12).

**3. Galerie publique pour Google Images et Google Vidéos** (`api/_lib/media-seo.js` nouveau, `api/render-site.js`, `vercel.json`, `robots.txt`, `sitemap.xml`) :

| Adresse | Contenu |
|---|---|
| `/galerie` | Liste des médias de la galerie (CollectionPage + ItemList, fil d'Ariane), indexable. |
| `/galerie/<id>-<titre>` | Une page par média : **ImageObject** (adresse du fichier, miniature, dimensions, date) ou **VideoObject** (durée ISO 8601, miniature, date, `og:video`), lecteur sans lecture automatique, bouton Partager, autres médias. Mauvais titre dans l'adresse : redirection 301 vers l'adresse officielle. |
| `/sitemap-media.xml` | Plan du site **images + vidéos** (extensions Google `image:` et `video:`) : médias de la galerie **et** photos/vidéos des publications publiées (`/p/pub/<id>`). Annoncé dans `sitemap-sites.xml` et dans `robots.txt`. |

Les pages de partage des publications (`/p/pub/<id>`) gagnent aussi une fiche **VideoObject** (vidéo) ou **ImageObject** (photo sans prix), `og:video` et un vrai lecteur. **Sécurité** : seules les adresses `https://res.cloudinary.com/…` sont acceptées (revalidées côté serveur et côté navigateur), le type photo/vidéo est déduit de l'adresse, les textes sont nettoyés puis échappés, les liens `javascript:` et `//` sont refusés ; la lecture du document est mise en mémoire 2 minutes et ne bloque jamais.

**4. Assistant du cours** (`academy-learn.js`, `api/_lib/academy-ai.js`, `api/_lib/academy-study.js`) : dans chaque cours, l'élève inscrit choisit un chapitre, pose sa question (ou la dicte) et reçoit la réponse tout de suite. Action serveur `course_tutor` (inscription vérifiée, 20 questions par jour, contenu du cours traité comme des **données** et non comme des ordres, quota remboursé si l'IA échoue, dépenses suivies par `ai-spend.js`). Réponse en texte sûr, bouton Écouter, Copier, « Demander au formateur ».

**5. Voix au choix** (`academy-voice.js` nouveau) : moteur partagé par les leçons, le lecteur et l'assistant. Choisit **automatiquement la meilleure voix** de l'appareil (naturelle > appareil > robotique), fenêtre **« Ma voix »** pour choisir sa voix par langue (femme / homme quand le nom le permet), l'écouter avant de la garder et régler la vitesse (0,6 à 1,4). Le texte lu est nettoyé (balises, liens, emojis, symboles dits en toutes lettres, une ligne = une pause). Textes en 8 langues. Rien n'est envoyé à un serveur.

**6. Vues et « Personnes qui ont aimé »** (`script.js`, `pro.css`, `api/_lib/post-social.js`) : le compteur de vues est toujours visible (même à 0), l'auteur compte **une fois**, les autres une fois par personne ; le serveur renvoie les totaux et l'application ne les fait jamais redescendre.

**7. « Crée ton site »** : revue des **43 modèles** sur téléphone et ordinateur ; (a) les sections qui apparaissent au défilement pouvaient rester **invisibles** si elles étaient très longues (seuil de 12 % jamais atteint) : seuil corrigé ; (b) liens « Confidentialité » / « Conditions » du pied de page : contraste 3,4:1 corrigé (aucun texte sous 4,5:1 dans les 43 modèles, mesuré automatiquement).

**Tests** : `tests/media-seo.test.js` (16 tests : adresses sûres, textes nettoyés, galerie, pages photo/vidéo, redirection 301, plan du site, partage des publications, panneau d'accueil, onglet admin avec base simulée), `tests/academy-voice.test.js` (10 tests : 8 langues complètes, classement des voix, choix mémorisé, vitesse, texte lu, découpage), `tests/academy-course-tutor.test.js` (6 tests), `tests/post-social.test.js` ; `tests/academy-v2.test.js` accepte les préfixes `.cnvo-` et `.cna-` ; le service worker passe à `coeurnohboost-v46`. **Dernier résultat complet : 577 tests sur 577 réussis.**

**Dépôt** : à la racine à côté de `script.js` (dont `billboard.js`, `admin-media.js`, `academy-voice.js`), dans `api/`, `api/_lib/`, `tests/`, `docs/`. Ensuite **ouvrir l'application 2 fois** (page admin aussi). **Piège connu** : il existe deux fichiers nommés `post-social.js` : celui de la **racine** (côté navigateur) et `api/_lib/post-social.js` (côté serveur). Ne jamais les confondre ni renommer celui d'`api/_lib/`.

**Limites honnêtes** : (1) l'image des deux téléphones de l'accueil (`hero-phones-v2*.webp`) n'a pas pu être vérifiée sur ton déploiement : si elle est vide, c'est que ces fichiers n'ont pas été déposés ; l'illustration de secours ou ton panneau la remplace ; (2) les règles Firestore ne sont pas dans le dépôt : `pricing/media_center` suppose que `pricing` reste lisible par tous et modifiable par l'administrateur (comme `pricing/auth_methods`) ; (3) les voix « naturelles » dépendent de l'appareil (aucune voix cloud n'est incluse) ; (4) Google décide seul de la date d'indexation : l'envoi de `sitemap-media.xml` dans Search Console accélère la découverte, sans garantir un classement.

## Mise à jour v47 : voix professionnelles, micro, cours pour débutants, moteurs de recherche

**1. Voix professionnelles de l'Académie** (`academy-voice.js` réécrit, `api/_lib/academy-tts.js` nouveau, action serveur `academy_voice` dans `api/_lib/payments-core.js`, `academy-ui.css`) : en plus des voix du téléphone, l'élève choisit parmi **plusieurs voix professionnelles différentes** (femme / homme, tons français et anglais distincts : posé, chaleureux, dynamique…). Le serveur fabrique la voix avec Gemini (clé `GEMINI_API_KEY`) ou, si elle est présente, avec ElevenLabs (clé `ELEVENLABS_API_KEY`). Chaque phrase déjà fabriquée est gardée (collection `academy_tts_cache`, et mémoire du téléphone `cn-tts-v1`) : la deuxième écoute est immédiate et ne coûte rien. Un seul lecteur audio est débloqué au premier toucher (obligatoire sur téléphone). Si le serveur ne répond pas, l'application bascule toute seule sur la voix du téléphone. Le swahili et le lingála utilisent la voix du téléphone. **Mode économie de données** : une case coupe les voix professionnelles (chaque phrase pèse environ 0,2 Mo).

**2. Micro qui fonctionne partout** (`academy-voice.js`, `api/_lib/payments-core.js`) : dictée par le navigateur quand il sait le faire ; sinon l'application enregistre elle-même (son converti en WAV 16 kHz) et le serveur transcrit avec Gemini. Limites par jour : `ACADEMY_REC_DAILY_FREE` / `ACADEMY_REC_DAILY_PLUS`.

**3. Prononciation sur chaque phrase** (`academy-learn.js`, `academy-voice.js`) : chaque phrase de leçon a un haut-parleur (écouter) et un micro (répéter) ; le serveur compare ce que l'élève a dit et donne un retour simple. Même mécanique pour les phrases du lecteur guidé.

**4. Assistant plus rapide** (`api/_lib/academy-ai.js`, `api/_lib/academy-study.js`, `academy-hub.js`, `academy-learn.js`) : la réponse s'affiche **mot après mot** (flux NDJSON) au lieu d'attendre la fin. Modèles rapides par défaut (`ACADEMY_AI_MODEL_FAST`, `ACADEMY_AI_MODEL_FAST_GEMINI` pour les changer). Si Vercel ou le réseau regroupe tout, la réponse complète s'affiche quand même (aucune perte). La minuterie de coupure est toujours nettoyée (aucune fuite).

**5. Cours avancés mais clairs pour un débutant** (`api/_lib/academy-ai.js`) : chaque notion est expliquée d'abord avec des mots simples et un exemple de la vie courante, puis approfondie ; les mots techniques sont définis à leur première apparition. Les objets sont enseignés **avec une image** (`academy-visual.js`, fonctions `picSpec` et `showPic`) dans le lecteur guidé.

**6. « Crée ton site »** : titres et descriptions par défaut des mini-sites plus professionnels (nom + type d'activité, coupés proprement), pages de partage nettoyées.

**7. Référencement (moteurs de recherche)** (`api/_lib/public-pages.js`, `api/render-site.js`, `index.html`, `legal.html`) :
- **Titre** : 60 caractères au plus (fonction `clampTitle`, qui retire le suffixe « Coeurnoh Universe » seulement quand il fait dépasser) ; **description** : 110 à 160 caractères, coupée à la fin d'une phrase (`snippet`).
- **Mots-clés** par page (balise `keywords`), adresse canonique, `hreflang` (5 langues + `x-default` pour le guide), Open Graph et Twitter, données structurées JSON-LD.
- Pages couvertes : accueil, **guide (75 pages)**, **17 pages de service + page « tous les services » + aide**, pages légales (le texte propre à chaque page est posé par le JavaScript : Google le lit, mais les aperçus WhatsApp montrent « Informations légales »), pages de partage, mini-sites.
- **Plans du site** : `sitemap.xml`, `sitemap-sites.xml` et `sitemap-media.xml` (images et vidéos). Bouton d'annonce aux moteurs qui acceptent IndexNow (Bing, Yandex, Seznam, Naver…) dans l'onglet « Vitrine & médias » ; **Google ne lit pas IndexNow** : il découvre les pages par le plan du site envoyé dans la Search Console. Vercel durci pour que ces fichiers ne renvoient pas d'erreur 404.
- **Espaces séparés dans l'admin** : publications destinées aux moteurs de recherche et publications de la page d'accueil ne se mélangent plus (`admin-media.js`, `admin.html`). Légende du panneau d'accueil qui ne cache plus la photo (`billboard.js`).
- **Vues** (`api/_lib/media-stats.js`, `post-social.js`) : sur l'accueil, une vue = le média est resté affiché à l'écran ; dans la galerie, une vue = une vraie personne ouvre la page (les robots des moteurs ne comptent pas, ils ont leur propre compteur « passages »). La provenance est affichée (Google, Bing, DuckDuckGo, Yahoo, Yandex, Baidu, assistants IA, réseaux sociaux, accès direct). Les compteurs ne contiennent aucune donnée personnelle.

**Versions** : service worker `coeurnohboost-v47` ; chaîne des modules chargés à la demande `V = '20261202'` dans `stability.js` (stability → auth-guard → menu-pro → app.min.js) ; `app.min.js` et `app.min.css` reconstruits avec `node tools/build.js` (contrôle : `node tools/build.js --check`).

**Tests** (nouveaux ou étendus) : `academy-voice-pro.test.js`, `academy-voice-server.test.js`, `academy-voice-wiring.test.js`, `academy-stream-client.test.js` (flux coupé n'importe où, accents coupés, réponse JSON classique, coupure réseau), `academy-ai.test.js` (consigne « débutant »), `academy-visual.test.js` (images d'objets), `seo-pages.test.js` (9 tests : longueur des titres et descriptions, mots-clés, canoniques, langues, 43 modèles de site), `media-seo.test.js`, `media-pipeline.test.js`, `post-social.test.js`, `admin-icons.test.js`. **Dernier résultat complet : 666 tests sur 666 réussis**, dans 70 fichiers.

**Dépôt** : à la racine à côté de `script.js`, dans `api/`, `api/_lib/`, `tests/`, `docs/`. Ensuite **ouvrir l'application 2 fois** (page admin aussi). **Piège connu** : deux fichiers s'appellent `post-social.js` (un dans `api/_lib/`, un à la racine) : ne pas les confondre au dépôt.

**À faire une fois chez toi** : (1) sur Vercel, vérifier que `GEMINI_API_KEY` existe (nécessaire aux voix professionnelles et au micro de secours) ; réglages facultatifs : `ELEVENLABS_API_KEY`, `GEMINI_TTS_MODEL`, `ACADEMY_TTS_DAILY_FREE`, `ACADEMY_TTS_DAILY_PLUS`, `ACADEMY_REC_DAILY_FREE`, `ACADEMY_REC_DAILY_PLUS`, `ACADEMY_AI_MODEL_FAST`, `ACADEMY_AI_MODEL_FAST_GEMINI` ; (2) dans Google Search Console, envoyer à nouveau `https://coeurnohuniverse.com/sitemap.xml`, `https://coeurnohuniverse.com/sitemap-sites.xml` et `https://coeurnohuniverse.com/sitemap-media.xml` (adresse complète), puis « Demander une indexation » pour l'accueil et les pages de service.

**Limites honnêtes** : (1) rien de tout cela n'a pu être essayé en direct sur ton déploiement : le flux mot après mot sur Vercel, les voix Gemini / ElevenLabs, le micro de secours, IndexNow et Search Console ne sont vérifiés que par des tests avec serveur simulé ; (2) l'optimisation prépare les pages (titres, descriptions, mots-clés, plans du site) mais **personne ne peut garantir une position dans Google** ni le délai d'indexation (souvent plusieurs jours à semaines) ; (3) sans `GEMINI_API_KEY`, les voix professionnelles et le micro de secours sont absents (la voix du téléphone reste) ; (4) les règles Firestore de `pricing/media_center` n'ont pas pu être vérifiées ; (5) un attaquant utilisant beaucoup d'adresses réseau différentes pourrait gonfler les compteurs de vues ; (6) les aperçus de partage des pages légales (WhatsApp, etc.) restent génériques.

## Mise à jour v48 : publier partout, actualités, vues, anti-spam

**1. Accueil : 5 photos et 5 vidéos qui se remplacent** (`billboard.js` réécrit, `admin-media.js`, `api/_lib/media-seo.js`, `api/_lib/media-admin.js`) : la page d'accueil a deux places, une pour les **photos** (5 au plus) et une pour les **vidéos** (5 au plus). Quand une 6e publication est ajoutée, la **plus ancienne disparaît toute seule** de l'accueil (règle `enforceHome` : tri par `homeAt`, date d'arrivée sur l'accueil, puis par ordre de la liste). Une publication retirée de l'accueil reste dans la galerie si elle y était ; sinon elle sort de la bibliothèque (le fichier reste chez Cloudinary, il n'est pas effacé). La même règle est codée dans le serveur, dans l'admin et dans l'accueil ; un test vérifie qu'elles donnent le même résultat.

**2. Aperçu, téléchargement, partage** (`billboard.js`) : toucher une photo ou une vidéo l'ouvre en grand (aperçu) ; boutons **Télécharger**, **Partager** et lien vers la page. Le téléchargement demande à Cloudinary un fichier à enregistrer (`fl_attachment`) ; si ce n'est pas possible, l'application récupère le fichier elle-même, puis en dernier recours ouvre le média dans un nouvel onglet.

**3. Les vues comptent partout** (`api/_lib/media-stats.js`, action `media_hit` dans `api/render-site.js`) : sur l'accueil, une vue = le média est resté **au moins 1 seconde** à l'écran, visible à 35 % au moins, une fois par appareil toutes les 30 minutes (l'administrateur n'est pas compté) ; dans la galerie et dans les actualités, une vue = une vraie personne ouvre la page (les robots des moteurs ne comptent pas). Aussi comptés : aperçus, téléchargements, partages, clics. Compteurs dans `media_stats/<id>` (aucune donnée personnelle), visibles dans l'onglet « Vitrine & médias ».

**4. Actualités visibles par les moteurs de recherche** (`api/_lib/news-seo.js` nouveau, `api/render-site.js`, `admin-media.js`, `vercel.json`, `robots.txt`) : nouvel onglet **Actualités** dans l'admin (jusqu'à 40 articles : titre, résumé, texte, image). Pages publiques : `/actualites` (liste) et `/actualites/<numéro>-<titre>` (article, données structurées `NewsArticle`), plan du site pour Google Actualités `/sitemap-news.xml` (articles des 48 dernières heures, comme l'exige Google), flux `/flux-actualites.xml` (RSS), et références dans `sitemap.xml` et `robots.txt`. Les images et vidéos gardent leurs pages de galerie (`/galerie`) avec données structurées `ImageObject` / `VideoObject` et le plan `sitemap-media.xml`. Bouton IndexNow pour Bing et les autres (pas Google).

**5. « Créer ton site » : sites de tes clients plus professionnels et mieux protégés** (`api/render-site.js`, `api/_lib/spam-guard.js` nouveau) :
- Pied de page : boutons **Partager**, **WhatsApp**, lien discret « Créé avec Coeurnoh Universe » avec suivi (`utm_source=mini-site`), et bouton **Signaler ce site**.
- **Protection anti-spam** des formulaires (contact, rendez-vous, newsletter) : champ piège invisible (`hp`), temps passé sur la page (moins de 1,5 seconde = robot), limites par adresse réseau et par site, notation du contenu (hameçonnage, publicité de référencement, liens en rafale, alphabet étranger, mots répétés, majuscules), adresses e-mail jetables, doublons (même message dans l'heure). Un robot reçoit « envoyé » mais **rien n'est enregistré** et le propriétaire n'est pas dérangé. Une page ancienne gardée en mémoire (sans minuterie) est jugée un peu plus sévèrement. Un e-mail invalide reste signalé à la vraie personne. Une adresse e-mail dans un message n'est pas comptée comme un lien.
- **Signalement d'un site** : un visiteur peut signaler (arnaque, spam, contenu choquant, autre) ; l'administrateur reçoit une notification ; un signalement par personne et par jour par site ; l'adresse réseau n'est pas gardée (collection `site_reports`).
- **Site suspect** (hameçonnage évident, publicité massive) : il **reste en ligne** pour son propriétaire mais reçoit la balise `noindex` et disparaît des plans du site : la réputation de coeurnohuniverse.com auprès de Google est protégée sans punir un client à tort. Seuil volontairement haut.
- Compteur du jour : `spam_stats/<AAAA-MM-JJ>` (nombre et raisons), affiché sur la page `/sante`.

**6. Le site ne tombe plus en entier** (`api/render-site.js`) : chaque morceau du serveur (`api/_lib/...`) est chargé « en douceur ». S'il manque un fichier (cas déjà arrivé : un fichier déposé au mauvais endroit a fait une erreur 500 sur tout le site), seule la fonction concernée est indisponible (page 503 claire) et le reste fonctionne. La page **`/sante`** liste chaque morceau (vert / rouge) et donne le nom du fichier manquant avec son dossier. Un test (`resilience.test.js`) retire chaque fichier à tour de rôle et vérifie que le site tient.

**Versions** : service worker `coeurnohboost-v48` ; chaîne des modules `V = '20261203'` dans `stability.js` (stability → auth-guard → menu-pro → app.min.js) ; `admin.html` charge `admin-media.js?v=4` ; `app.min.js` et `index.html` reconstruits avec `node tools/build.js` (contrôle : `node tools/build.js --check`). Toujours **12 fonctions** dans `api/` (aucune ajoutée) ; `vercel.json` : 5 réécritures de plus (actualités, plan et flux).

**Tests** (nouveaux ou étendus) : `media-pipeline.test.js` (33 tests : règle 5+5, compteurs, vues, aperçu / téléchargement / partage, actualités), `media-seo.test.js`, `admin-icons.test.js` (versions), `resilience.test.js` (nouveau, 27 tests : site debout même avec un fichier manquant, `/sante`), `spam-guard.test.js` (nouveau, 9 tests : règles, vrais messages acceptés, spam / piège / minuterie / doublons arrêtés, newsletter, signalement, site suspect, `/sante`). **Dernier résultat complet : 716 tests sur 716 réussis**, dans 72 fichiers.

**Dépôt** : à la racine à côté de `script.js` (billboard.js, admin-media.js, admin.html, stability.js, auth-guard.js, menu-pro.js, sw.js, app.min.js, index.html, vercel.json, robots.txt), dans `api/` (render-site.js), dans `api/_lib/` (media-seo.js, media-stats.js, media-admin.js, **news-seo.js** et **spam-guard.js**, nouveaux), dans `tests/`, dans `docs/`. Ensuite **ouvrir l'application 2 fois** (page admin aussi). **Piège connu** : deux fichiers s'appellent `post-social.js` (un dans `api/_lib/`, un à la racine) : ne pas les confondre ; les deux nouveaux fichiers `api/_lib/` ne vont **jamais** à la racine.

**À faire une fois chez toi** : dans Google Search Console, envoyer `https://coeurnohuniverse.com/sitemap-news.xml` (nouveau) et renvoyer `sitemap.xml`, `sitemap-sites.xml`, `sitemap-media.xml` (adresses complètes) ; facultatif : le flux `https://coeurnohuniverse.com/flux-actualites.xml`. Ouvrir `https://coeurnohuniverse.com/sante` : tout doit être vert.

**Limites honnêtes** : (1) rien n'a été essayé en direct sur ton déploiement (Vercel, Cloudinary, Google) : seulement des tests avec serveur et base simulés, et un vrai navigateur pour l'accueil ; (2) **personne ne peut garantir** l'entrée dans Google Actualités, Google Images ou Google Vidéos, ni le délai : le plan `sitemap-news.xml` ne montre que les 48 dernières heures ; (3) les règles Firestore de `pricing/news_center` n'ont pas pu être vérifiées (elles doivent être identiques à celles de `pricing/media_center` : lecture pour tous, écriture par l'administrateur) ; (4) un fichier retiré de la bibliothèque n'est pas effacé chez Cloudinary ; (5) le téléchargement `fl_attachment` peut être refusé si Cloudinary est en mode « transformations strictes » (les solutions de secours sont codées) ; (6) un attaquant utilisant beaucoup d'adresses réseau différentes peut gonfler les compteurs de vues ; (7) le filtre anti-spam est une règle de bon sens, pas une garantie : dans de rares cas un vrai message très ressemblant à de la publicité peut être arrêté en silence ; (8) l'éditeur « Créer ton site » lui-même (`script.js`) n'a pas été modifié : les améliorations portent sur la page publiée (partage, WhatsApp, signalement, suivi, anti-spam) ; (9) un site suspect est seulement caché des moteurs de recherche, jamais supprimé tout seul ; (10) les signalements se lisent dans les notifications de l'administrateur (et dans la collection `site_reports`), il n'y a pas encore d'écran dédié.

## Mise à jour v49 : éditeur « Créer ton site », vérification humain sans clé, équipe et rôles, livres visibles, nettoyage

**1. Éditeur « Créer ton site » refait** (`script.js`, `pro.css`, `translations.js` et les 7 packs de langue, clés `sfm_*` et `sfl_*`) : l'éditeur s'ouvre en plein écran en **5 étapes** (Activité, Apparence, Offres, Contenu, Contact) avec une barre d'étapes, une barre du bas qui reste visible (Aperçu et Enregistrer), le lien du site proposé automatiquement à partir du nom, et un renvoi vers l'étape concernée quand un champ est faux. La page d'entrée du service (avant la création) présente les avantages, les 3 étapes et les questions fréquentes, sans faux avis ni faux chiffres. Couleurs calmes (bleu d'action, ardoise, bleu nuit), sans dégradé ni emoji ; les images et icônes choisies par l'administrateur ne sont jamais recolorées.

**2. Vérification « humain » sans clé** (`api/_lib/human-check.js` nouveau, `api/render-site.js`) : remplace tout captcha qui demanderait de créer des clés. Le serveur donne au navigateur un défi signé (HMAC) ; le téléphone cherche en arrière-plan un nombre dont l'empreinte SHA-256 commence par un certain nombre de zéros (une fraction de seconde), et l'envoie avec le formulaire. Le défi expire après 30 minutes, ne sert qu'**une seule fois** et ne peut pas être utilisé avant 0,6 s. Le secret de signature est dérivé de la clé serveur déjà présente (`FIREBASE_PRIVATE_KEY`) : **rien à configurer**. Branché sur les messages, rendez-vous, newsletter et signalements des sites. Si le calcul est impossible (vieux navigateur, serveur sans clé), on laisse passer comme avant : **jamais de blocage d'une vraie personne**. App Check reste facultatif.

**3. Équipe et rôles** (`api/_lib/staff-roles.js` nouveau, `api/render-site.js`, `admin-team.js` et `staff-panel.js` nouveaux, `admin.html`, `admin.js`, `index.html`, `script.js`, `pro.css`) : le propriétaire (`ADMIN_UID`) ajoute une personne par l'e-mail de son compte et choisit son rôle dans l'onglet **Équipe** de l'administration.
- **Modérateur** : voit et traite les signalements (publications et sites), met un site hors ligne ou le remet en ligne.
- **Support** : lit et répond aux messages « Aide pour mon site », retrouve un compte par e-mail ; ne voit aucun argent.
- **Comptable** : lecture seule des chiffres (recharges, retraits, commandes) ; ni téléphone, ni compte de paiement, ni identifiant.
- **Propriétaire** : toi seul ; gère l'équipe ; le site du propriétaire ne peut jamais être mis hors ligne.
Tout est vérifié **par le serveur à chaque demande** (actions `staff_*` de `api/render-site.js`) : un bouton affiché à tort ne donne aucun accès, et les règles Firestore ne changent pas. Nouvelles collections, utilisées seulement par le serveur (aucune règle Firestore à ouvrir pour elles : sans règle, le navigateur n'y a pas accès) : `staff/<uid>`, `staff_audit` (journal : qui, quoi, quand), `site_moderation/<ownerUid>` ; le champ `users/<uid>.staffRole` ne sert qu'à afficher le bouton « Espace équipe ». Un site mis hors ligne par la modération disparaît partout (page, plan du site, messages, signalements) sans toucher à sa fiche : son propriétaire est prévenu et ne peut pas annuler la mesure. Si `staff-roles.js` manque, le reste du site fonctionne et `/sante` l'indique.

**4. Livres visibles dans les moteurs de recherche** (`api/_lib/books-seo.js` nouveau, `api/render-site.js`, `vercel.json`, `robots.txt`) : les livres publiés dans l'administration (collection `academy_books`) ont une liste `/livres`, une page par livre `/livres/<id>` (titre, auteur, description, **prix**, bouton d'achat qui ouvre le livre dans l'application avec `?livre=`), un plan du site `sitemap-livres.xml` et un flux `flux-livres.xml` (Google Merchant, facultatif). Un livre suspect reçoit `noindex` ; l'administrateur peut masquer un livre avec `seoHidden: true`.

**5. Nettoyage de tout ce qui ressemble à de l'« IA »** : le mot « IA » n'apparaît plus dans les écrans, les messages d'erreur ni l'historique du portefeuille (« Maquette professionnelle »). L'icône étincelle est remplacée par une étoile sobre, l'icône robot par un engrenage, les emojis de l'administration sont retirés. Les fonctions restent sous des noms neutres ; l'assistant du cours dit clairement qu'il est automatique (« Réponse automatique : elle peut contenir des erreurs ») et n'est jamais présenté comme une personne. Le sujet « Intelligence artificielle » reste comme **matière à apprendre** dans le catalogue de l'Académie. Dans la page d'administration, les noms techniques des fournisseurs (clés Vercel) restent visibles pour toi seul.

**6. Titres plus clairs** (`api/_lib/media-seo.js`, `api/render-site.js`) : sans titre ni description, une vidéo ou une photo s'appelle « Vidéo publiée le 12 novembre 2026 sur Coeurnoh Universe » et une publication « Publication de <vendeur> sur Coeurnoh Universe », au lieu d'un titre identique pour tous.

**Versions** : service worker `coeurnohboost-v49` ; chaîne des modules `V = '20261204'` (stability → auth-guard → menu-pro → app.min.js) ; `admin.html` charge `admin.js?v=20261204`, `academy-spend-admin.js?v=4` et `admin-team.js?v=1` ; `app.min.js`, `app.min.css` et `index.html` reconstruits avec `node tools/build.js`.

**Tests** : 749 tests, tous réussis. Nouveaux : `books-seo.test.js` (10), `human-check.test.js` (9), `staff-roles.test.js` (11 : permissions de chaque rôle, refus côté serveur, ajout / changement / retrait, modération qui retire vraiment un site, comptable sans donnée personnelle, module absent). Adaptés : `resilience.test.js` (staff-roles et human-check « en douceur »), `integrity.test.js`, `admin-requests.test.js`, `admin-icons.test.js` (versions).

**À faire une fois chez toi** : dans Google Search Console, envoyer `https://coeurnohuniverse.com/sitemap-livres.xml` ; facultatif : le flux `https://coeurnohuniverse.com/flux-livres.xml` dans Google Merchant Center ; ouvrir l'application et l'administration **2 fois** après le dépôt. Pour donner un rôle : Administration → Équipe → écrire l'e-mail du compte (la personne doit déjà avoir un compte).

**Limites honnêtes** : (1) rien n'a été essayé en direct sur ton déploiement (Vercel, Firestore, Google) : seulement des tests avec serveur et base simulés, et un vrai navigateur pour l'éditeur, la vérification humain et l'espace équipe ; (2) **personne ne peut garantir** l'apparition dans Google Actualités, Google Livres ou un rang précis : les pages sont prêtes, la décision reste celle des moteurs ; l'onglet Google Livres demande en plus le programme Google Books Partner ; (3) la vérification humain est un **frein économique**, pas un test d'images : elle gêne les envois en masse mais n'arrête pas un humain déterminé ; (4) les rôles n'ont pas été vérifiés contre ta vraie base Firestore ; (5) les vues des pages de livres ne sont pas comptées ; (6) les livres des autres vendeurs sont indexés sauf `seoHidden: true` ; (7) le filtre anti-spam repose sur des règles simples et peut se tromper.


## Mise à jour v50 : 12 rôles d'équipe avec droits précis, chargement par étapes plus rapide

**1. Douze rôles d'équipe** (`api/_lib/staff-roles.js` réécrit, `api/render-site.js`, `admin-team.js` et `staff-panel.js` réécrits, `admin.html`, `admin-pro.css`, `pro.css`) : en plus du **Propriétaire** (toi seul), tu peux donner 12 rôles. Chaque rôle est une liste de **droits** (13 droits, listés dans `PERMS`) ; le serveur vérifie le droit à chaque demande.

| Rôle | Ce qu'il peut faire |
|---|---|
| Adjoint | tout sauf l'argent et la gestion de l'équipe |
| Modérateur | voir et traiter les signalements, marquer « à vérifier », mettre un site hors ligne ou en ligne |
| Modérateur junior | voir les signalements et les marquer « à vérifier » ; ne traite rien et ne retire aucun site |
| Responsable des sites | liste des sites, signalements, messages d'aide en lecture, mise hors ligne / en ligne |
| Support | lire et répondre aux messages d'aide, retrouver un compte par e-mail |
| Responsable support | comme le Support, plus sites, signalements et chiffres généraux |
| Community manager | répondre aux messages d'aide, voir les signalements et les sites, marquer « à vérifier » |
| Comptable | recharges, retraits, commandes (lecture seule, sans téléphone ni compte de paiement) |
| Analyste | chiffres généraux (nombres de comptes, sites, livres), sites et livres en lecture seule |
| Auditeur | journal des actions, signalements, sites, messages et chiffres généraux, sans rien modifier |
| Responsable du contenu | voir les livres et les cacher / montrer dans les moteurs de recherche |
| Observateur | voit presque tout en lecture seule, ne modifie rien |

Règles : « répondre » suppose « lire » ; « traiter » ou « marquer » suppose « voir » ; seul le comptable a le droit « finance » (argent) ; seuls Support, Responsable support et Adjoint ont « user_find » (retrouver un compte) ; **aucun rôle ne peut gérer l'équipe** (réservé au propriétaire, même avec des droits en plus).

**2. Système de rôles amélioré** : par personne, le propriétaire peut (a) donner des **droits en plus** (les droits sensibles sont marqués « sensible »), (b) fixer une **durée** (7, 30, 90 jours, 1 an ou sans fin) : l'accès se ferme tout seul à la date, même si le serveur gardait l'ancien rôle en mémoire, et une date illisible ferme l'accès (jamais d'accès par erreur), (c) **suspendre** et **réactiver** sans perdre le rôle (changer le rôle d'une personne suspendue ne la réactive pas), (d) écrire une **note privée** (que la personne ne voit jamais), (e) voir le **journal filtrable** (période, action, personne, mot) avec les noms ; la personne est prévenue (notification) à chaque changement. Les modérateurs peuvent aussi marquer un signalement **« à vérifier »** avec une note ; il remonte en tête de liste et seul un modérateur le conclut.

**3. Nouvelles actions serveur** (toutes dans `api/render-site.js`, aucune nouvelle fonction dans `api/`) : `staff_sites` (liste des sites : nom, adresse, état, jamais de téléphone ni d'e-mail), `staff_books` et `staff_book_seo` (liste des livres sans le fichier à vendre ; cacher un livre des moteurs de recherche = `seoHidden`, le livre reste en vente, effet sous 2 minutes au plus à cause de la mémoire du serveur), `staff_stats` (des nombres seulement ; comptage direct de Firestore, sinon lecture plafonnée avec « au moins » affiché ; les chiffres d'argent seulement avec le droit « finance »), `staff_audit`, `staff_report_flag`, `staff_update`, `staff_set_active`. Les messages d'aide ont deux niveaux : lire (`help_read`) et répondre / clore (`help`).

**4. Espace équipe** (`staff-panel.js`) : les onglets et les boutons dépendent des droits (Signalements, Sites, Messages, Comptes, Livres, Chiffres, Argent, Journal). Sans droit de modifier, l'écran est en lecture seule et le dit. Un accès terminé affiche un message clair.

**5. Chargement par étapes** (`menu-pro.js`, `stability.js`) : les modules secondaires (services, Académie, cartes, concours, paiements, messagerie, connexions Apple / téléphone) ne se chargent plus tous pendant l'ouverture : seuls ceux de l'écran d'accueil et de la connexion de base partent tout de suite, les autres par petits groupes de 4 quand le téléphone est libre (environ 1 seconde après la fin du chargement) ou dès le premier toucher ou défilement ; avec l'économie de données ou une connexion 2G, on attend un vrai geste (25 secondes au plus) ; un lien profond (`?open=`, `?livre=`…) ou un retour de paiement les charge tout de suite. Correction : `location-pro.js` et `login-pro.js` utilisaient le même repère `data-cn-lp` (l'un empêchait l'autre de se charger) ; `location-pro.js` utilise maintenant `data-cn-lq`. **Mesures en laboratoire** (téléphone simulé, 5 passages 4G et 3 passages 3G, même machine, avec / sans l'étape) : fin du chargement **5,3 s → 3,7 s en 4G et 21,0 s → 13,4 s en 3G** ; sur 3G, blocage du téléphone pendant le chargement 255 ms → 81 ms et 955 Ko → 620 Ko téléchargés dans les 3,5 premières secondes. **Sans effet** sur le premier affichage (FCP 1,4 s en 4G, 4,6 s en 3G) ni sur la plus grande image (LCP) : ils dépendent surtout d'`app.min.js` (≈ 1 Mo avant compression, 225 Ko transférés), un chantier à part. En 4G simulée, le blocage mesuré est un peu plus élevé avec l'étape (266 ms contre 159 ms) : à surveiller.

**Versions** : service worker `coeurnohboost-v50` ; chaîne des modules `V = '20261205'` (stability → auth-guard → menu-pro → app.min.js) ; `admin.html` charge `admin-pro.css?v=7` et `admin-team.js?v=2` ; `app.min.js`, `app.min.css` et `index.html` reconstruits avec `node tools/build.js`.

**Tests** : 779 tests, tous réussis. Nouveaux ou réécrits : `staff-roles.test.js` (25 : droits exacts des 12 rôles, toutes les actions pour chaque rôle, droits en plus, durée et expiration, suspension, « à vérifier », sites, livres vraiment cachés sur un serveur neuf, chiffres sans argent, comptage Firestore direct ou plafonné, journal filtré, lecture sans réponse, module absent, aucune donnée personnelle visible), `idle-gate.test.js` (16, chargement par étapes). Essais dans un vrai navigateur : 9 rôles, onglets et boutons exacts, formulaire du propriétaire (ajout, modification, suspension, journal), aucun défilement horizontal, aucune erreur.

**À faire une fois chez toi** : après le dépôt, ouvrir l'application et l'administration **2 fois**. Pour donner un rôle : Administration → Équipe → e-mail du compte → choisir le rôle (et la durée).

**Limites honnêtes** : (1) rien n'a été essayé en direct sur ton déploiement (Vercel, Firestore) : tests avec serveur et base simulés et un vrai navigateur ; les rôles n'ont pas été essayés avec la vraie base ; (2) `location-pro.js` (météo, position) est de nouveau actif grâce à la correction du repère : il n'a jamais été vérifié en direct ; (3) les vitesses sont mesurées en laboratoire, pas sur de vrais téléphones ; (4) les polices n'ont pas été changées ; (5) le compteur de l'administration (comptes, commandes, chiffre d'affaires) lit toujours toutes les données : à remplacer plus tard par des comptages serveur.

---

## Mise à jour v51 : sites en marque blanche, sites plus professionnels, tableau de bord admin plus léger

**1. Marque blanche des sites créés** (`api/render-site.js`, `api/_lib/site-design.js`, `script.js`) : un visiteur qui ouvre le site d'un utilisateur (adresse `/s/nom` ou nom de domaine du client) ne voit **plus jamais** Coeurnoh Universe, quelle que soit l'offre : plus de « Créé avec… », plus de lien « Crée ton propre site », plus de badge PRO, plus de bouton qui renvoie vers l'application (sauf dans l'aperçu de l'éditeur, que seul le propriétaire voit). Le titre de la page est le nom du site (sans suffixe), le texte de partage ne cite pas la plateforme, l'image de partage et l'icône sont ceux du site (logo, sinon image de couverture, sinon une icône aux initiales générée). Les pages « introuvable » et « revient dans un instant » sont neutres. Dans l'éditeur, l'interrupteur « Retirer la mention » et la ligne d'avantage correspondante ont été retirés (la mention n'existe plus pour personne). La fonction `renderPublicSiteHtml` de `script.js`, inutilisée depuis que les sites sont rendus par le serveur, a été supprimée. Test : `tests/site-whitelabel.test.js` (accueil, pages de détail, mentions légales, aperçu, pages d'erreur ; avec et sans offre, avec et sans logo).

**Exception connue** : la boutique « Panel de croissance » (`/panel/nom`) garde l'icône de l'application tant que son propriétaire n'a pas envoyé son propre logo.

**2. Sites plus professionnels** (`api/render-site.js`) : titre de présentation « À propos de [nom] » (au lieu de répéter la phrase d'accroche déjà visible en haut), suppression des doublons horaires/adresse dans cette section, titre du formulaire de contact adapté au métier (restaurant : « Une question ou une réservation ? », boutique, beauté, santé, hôtel, etc. ; « Parlons de votre projet » reste pour les entreprises et agences). L'option **« Barre d'actions mobile »** (Options Pro de l'éditeur) existait dans l'éditeur mais n'était pas appliquée par le serveur : elle affiche maintenant en bas de l'écran du téléphone « Appeler », « WhatsApp » et « Itinéraire » (seulement les actions possibles, seulement avec l'offre apparence, jamais avec le panier).

**3. Tableau de bord admin plus léger** (`admin.js`) : les nombres (utilisateurs, nouveaux, commandes, en attente, dépôts) sont comptés par Firestore sans télécharger les documents (`count()`, avec retour automatique à l'ancienne lecture si le téléphone la refuse). Le chiffre d'affaires, qui demande de lire les commandes, s'affiche juste après (« … » en attendant) et est gardé 5 minutes dans l'onglet.

**4. Ce qui n'a pas été fait, et pourquoi** : découper `script.js` en fichiers chargés à la demande. Les fonctionnalités (emploi, événements, voyage, immobilier, concours, factures…) sont reliées à une vingtaine d'autres fichiers qui les surchargent ou les appellent ; un découpage sans test sur de vrais téléphones risquerait de casser des écrans. Les mesures en laboratoire montrent déjà que le chargement par étapes ne retarde pas l'affichage. `app.min.js` passe de 1 060 662 à 1 051 567 octets.

**5. Fichier mal placé détecté (v51.1)** : `staff-roles.js` avait été déposé dans `api/lib/` au lieu de `api/_lib/` (sans le tiret bas). Conséquences : l'onglet « Équipe & rôles » affichait « Service momentanément indisponible », et Vercel comptait ce fichier comme une 13e fonction. Corrections : le fichier est renvoyé pour `api/_lib/`, le propriétaire voit maintenant un message qui nomme le fichier manquant et le bon dossier, et un contrôle automatique (`tests/resilience.test.js`) refuse tout fichier `.js` dans un sous-dossier de `api/` dont le nom ne commence pas par `_`. Vérification complète du dépôt GitHub (zip du 6 décembre) : les 45 autres fichiers de la v50 et les 16 de la v51 sont identiques à ceux livrés.

**6. Versions** : `sw.js` `coeurnohboost-v51`, chaîne `20261206` (`stability.js`, `auth-guard.js`, `menu-pro.js`), `admin.js?v=20261206`. Tests : 787 réussis.

---

## Mise à jour v52 : audit complet, ménage automatique, paiements plus sûrs

**1. Ménage automatique** (`api/_lib/housekeeping.js`, lancé par la tâche quotidienne déjà existante `api/run-scheduled-broadcasts.js`, donc aucune nouvelle fonction Vercel et toujours 2 tâches planifiées) :
- **Rappel de fin d'abonnement** : 3 jours avant la fin d'un site Premium (`mini_sites.premiumUntil`) ou d'un Business Pro (`businesses.proUntil`), la personne reçoit une notification dans l'application et une alerte sur son téléphone. Un seul rappel par échéance (champ `expiryReminded` posé sur le document) ; si l'abonnement est prolongé, la date change et un nouveau rappel pourra partir plus tard. Le compte administrateur est ignoré.
- **Résumé pour l'administrateur** : s'il y a des retraits (`status = pending`) ou des recharges « à vérifier » (`pending_admin_review`) qui attendent depuis plus de 24 h, une seule notification (au plus une toutes les 20 h, état dans `app_config/admin_digest`).
- Règles : ne modifie jamais un solde, ne crédite et ne supprime rien. Chaque tâche est isolée (si l'une plante, l'autre continue). Chargé « en douceur » : si le fichier manque, les messages programmés et les autres contrôles continuent. Au plus ~600 lectures Firestore par jour.

**2. Filet de sécurité SasPay** (`api/payment-webhook.js`, fonction `settlePendingSaspayAuto`) : chaque jour, les recharges SasPay restées « en attente » (notification perdue, personne pas revenue dans l'application) sont revérifiées auprès de SasPay. Le crédit n'a lieu QUE si SasPay confirme le paiement (même chemin que la notification automatique, transaction Firestore, une seule fois). Les sessions jamais payées depuis 72 h sont marquées « expirées ».

**3. Durcissements** : (a) le secret des tâches automatiques est comparé à temps constant (`api/run-scheduled-broadcasts.js`, `api/mtp-balance.js`) ; (b) `api/payment-webhook.js` : le réglage « corps brut » (`config.api.bodyParser = false`) était posé avant le remplacement de l'objet exporté et donc perdu ; il est maintenant posé après (a priori sans effet visible sur Vercel tant que `req.body` n'est pas lu, mais l'intention est enfin respectée) ; (c) `vercel.json` : 60 secondes autorisées pour la tâche quotidienne (elle fait plusieurs travaux) ; (d) `api/_lib/push.js` : le compteur de pastille lit au plus 99 notifications au lieu de toutes.

**4. Anciens fichiers remis à niveau** (ils différaient de la version vérifiée par les tests) : `api/_lib/saspay.js` (diagnostic SasPay : raison de l'échec, réseau, tentative de secours sur `payments`), `login-pro.js` (la fenêtre de connexion se redessine une fois la langue chargée ; numéro de version relevé dans `menu-pro.js`), `messaging-pro.js` (numéro de version des appels), `site-gallery.js` (traductions ajoutées proprement). Les fichiers qui ne diffèrent que par des couleurs sont gardés tels quels.

**5. Versions** : `sw.js` = `coeurnohboost-v52`, chaîne `stability` → `auth-guard` → `menu-pro` = `20261207`, `admin.js?v=20261207`.

**6. Constaté, non modifié** : (a) `site-gallery.js` n'est chargé par aucun fichier de l'application (inutilisé) ; (b) les anciennes demandes de paiement non-SasPay restées « en attente » ne sont pas expirées automatiquement (une notification tardive pourrait encore les valider, on ne risque donc pas de perdre un paiement) ; (c) la politique de sécurité du navigateur (CSP) autorise `'unsafe-inline'` pour les scripts : nécessaire pour les pages de sites générées côté serveur ; (d) fichiers inutilisés à la racine : `intro-dark.webm`, `intro-light.mp4`, affiches d'intro, `splash-v1.mp4` (sans effet).

## Mise à jour v53 : modèles de sites vraiment différents, galerie visible

**Constat de départ** (photos des 43 modèles, téléphone et ordinateur) : tous les modèles avaient le même haut de page (grande photo sombre, titre, deux boutons) ; 13 d'entre eux (dispositions « glass » et « split ») n'avaient aucune mise en page propre, seule la couleur changeait.

**1. Cinq compositions d'accueil nouvelles** (`api/render-site.js`, `LAYOUT_CSS`, uniquement quand le site a une photo de couverture ; sans photo, le bandeau uni reste comme avant). Il y a maintenant 9 dispositions réellement différentes :
- `glass` (6 modèles) : photo plein fond, texte en bas à gauche (la classique) ; `center` (8) et `aurora` (3) : texte centré ; `poster` (4) : titre en majuscules avec barre latérale.
- **`split`** (7 : ardoise, royal, violet, lagon, kivu, saphir, kasai) : téléphone = photo en haut, texte sur un panneau uni dessous ; ordinateur = deux colonnes, texte à gauche et photo à droite.
- **`banner`** (6 : ocean, emeraude, nuit, corporate, kinshasa, tanganyika) : panneau uni, photo encadrée décalée d'un aplat de couleur (allure agence / cabinet).
- **`minimal`** (3 : minimal, congo, ivoire) : très grand titre sur fond clair, photo posée dessous.
- **`studio`** (4 : studio, atelier, foret, leopard) : photo pleine largeur, titre dans une carte nette posée à cheval dessus.
- **`magazine`** (2 : magazine, okapi) : titre centré façon une de journal (filet, empattements), photo pleine largeur dessous.
Pour ces cinq dispositions la variante de hauteur « pack » (`hr`) est retirée (`STRUCT_LAYOUTS`) pour ne pas se battre avec la mise en page. Textes sombres sur panneau clair pour les modèles clairs (`hero-light`), clairs sur panneau sombre pour les autres.

**2. Galerie des modèles enfin visible** (`site-gallery.js`, `script.js`). Le fichier existait (vrais aperçus du serveur, 6 catégories, aperçu plein écran téléphone / ordinateur, « Utiliser ce modèle ») mais ne s'affichait plus : il cherchait un bouton `openSiteTypeGate` que l'écran « Crée ton site » n'a plus depuis qu'il passe par `openSiteStart`. Maintenant : montée sous le bouton « Créer mon site » (bloc `.sfl-hero`), chargée à la demande par `cnLoadSiteGallery()` seulement quand la personne n'a pas encore de site ; les 43 modèles (noms en 5 langues repris de `SITE_TEMPLATE_EXTRA`) ; deux affichages : « Par activité » (20 métiers) et « Tous les modèles (43) » avec le même contenu pour comparer, avec choix de l'activité de l'exemple. Allemand et swahili s'affichent en anglais, lingála en français. Les aperçus sont mis en cache 1 h côté serveur (déjà le cas).

**3. Textes cohérents avec la marque blanche** : « retrait de notre marque » n'est plus présenté comme un avantage du Pack Pro (`sb_pro_inactive` dans les 8 langues, tutoriel `site-start.js`), puisque la mention n'existe plus pour personne depuis la v51.

**4. Vérifications** : 129 pages (43 modèles × 3 activités) rendues à 360 px et 1200 px : aucun débordement horizontal, bandeau toujours visible. Galerie testée dans une page simulée (montage, 43 cartes, changement de style et d'activité, remise au créateur). 8 nouveaux tests (`tests/site-models.test.js`). Versions : `sw.js` = `coeurnohboost-v53`, chaîne `stability` → `auth-guard` → `menu-pro` = `20261208`.

**5. Non fait dans cette version** : (a) découpage de `script.js` (1 Mo, 257 Ko compressé) en fichiers chargés à la demande : risque trop élevé sans pouvoir tester chaque parcours sur le vrai Firebase ; (b) nouvelle palette ou nouvelles polices pour toute l'application : les règles de couleur du propriétaire (bleu d'action, ardoise, bleu nuit, orange réservé) sont conservées ; (c) aperçus avec de vraies photos : les aperçus utilisent des illustrations générées, jamais de photo externe ; (d) le référencement du code est déjà complet (titre, description, canonique, Open Graph, données structurées, 5 plans de site, robots.txt) ; ce qui manque est hors du code : inscription et demandes d'indexation dans Google Search Console / Bing Webmaster, et liens depuis d'autres sites.

**6. Contrôles complémentaires faits après la mise en place des modèles (v53)**
- **Contraste des textes** : 688 mesures (accueil des 43 modèles × 2 activités × téléphone et ordinateur), titre, sous-titre et boutons comparés au fond uni de leur panneau : 0 texte sous le seuil (4,5 pour le texte courant, 3 pour le grand texte). Les textes posés directement sur une photo (modèles « glass », « center », « aurora », « poster ») ne sont pas mesurables de cette façon : ils reposent sur le voile sombre existant.
- **Sites sans photo de couverture** : une illustration générée est utilisée comme couverture, les nouvelles compositions s'appliquent donc aussi aux sites sans photo.
- **Vitesse (mesure en laboratoire, pas sur le vrai réseau)** : navigateur téléphone simulé, processeur ralenti 4 fois, réseau local : premier affichage du texte 0,33 à 0,42 s, plus grand élément visible 0,57 à 0,74 s, 1 à 3 tâches longues (150 à 340 ms au total). Premier chargement : environ 1,3 Mo dont `app.min.js` 273 Ko compressé et la vidéo d'intro 312 Ko (voulue, mise en cache un an). Les modules secondaires (Académie, messagerie, localisation…) ne démarrent qu'après environ 1,5 s. Rien n'a été découpé : le chargement est déjà étagé.
- **Sécurité, relue sans changement nécessaire** : jetons Firebase vérifiés (y compris révoqués) sur chaque fonction, signatures des webhooks comparées en temps constant avec fenêtre de 5 minutes, secret des tâches planifiées, limitation de fréquence partagée, nettoyage des textes, échappement des champs des sites (HTML, attributs, JavaScript en ligne, données structurées), test `xss-audit`.
- **Langues** : 1 910 clés dans chacune des 8 langues, 0 manquante par rapport au français ; les 11 clés « absentes » du contrôle automatique sont des préfixes construits dynamiquement (par exemple `sfl_s1t`) qui existent bien.
- **Référencement** : titre, description, URL canonique, Open Graph, données structurées (Organization, WebSite, FAQPage, WebApplication), 5 plans de site et `robots.txt` sont en place. Il manque seulement des liens vers les profils officiels (`sameAs`) : à ajouter quand les adresses des profils sont décidées.

## Mise à jour v54 : choix visuel des modèles, Académie, faille corrigée

**1. « Crée ton site », étape « Apparence »** : la liste déroulante « Thème » est remplacée par un vrai choix visuel (`siteModelPickerHtml` dans `script.js`, styles dans `pro.css`). Chaque modèle a sa miniature de structure (9 compositions d'accueil : plein écran, centré, aurore, affiche, texte + photo, bannière, minimal, studio, magazine) et sa couleur. La vitrine montre d'abord 12 modèles qui couvrent toutes les compositions ; « Voir les 43 modèles » déplie le reste. Un modèle Pro s'essaie en aperçu gratuit (comme dans la galerie) et ne s'applique qu'avec le Pack Pro. La liste déroulante `#site-template` reste dans la page (masquée) : tout le code existant (aperçu, enregistrement, galerie) continue de la lire. `SITE_MODEL_LOOK` (client) doit rester identique à `SITE_TEMPLATES` de `api/render-site.js` : `tests/site-models.test.js` le vérifie. Trois textes ajoutés dans les 8 langues (`sfm_models_more`, `sfm_models_less`, `sfm_models_pro_hint`) ; le libellé du champ devient « Modèle du site ».

**2. Académie** (`academy-hub.js`, `academy-ui.css`, `study-planner.js`, `script.js`) :
- l'image de couverture ajoutée par le formateur (`coverImage`) n'était affichée nulle part : elle l'est maintenant dans la liste des cours et en haut de la fiche du cours (adresse `https` uniquement) ;
- « par — » n'apparaît plus quand le cours n'a pas de nom d'auteur ; la ligne « Niveau · prix · auteur » n'a plus de séparateur orphelin ;
- accords corrects (« 0 chapitre », « 1 chapitre », « 2 chapitres », « 0 inscrit ») à la place de « chapitre(s) » ;
- « Reprendre » est maintenant le premier bloc de l'accueil Auto-études, avant le planning d'étude ;
- les trois pastilles de l'en-tête défilent sur une seule ligne sur téléphone (l'en-tête est moins haut).

**3. Sécurité (corrigé)** : le titre d'un cours, le titre d'une offre d'emploi et le nom d'un professionnel qui envoie un devis étaient placés dans un `onclick="f('...')"` avec `escapeHtml`. Le navigateur retransforme `&#39;` en `'` avant d'exécuter le code : un titre comme `x');...//` s'exécutait au clic d'un autre utilisateur. Ces trois endroits utilisent maintenant `escapeForJs` (comme le reste du code), et les prix passés aux gestionnaires sont convertis en nombre. `tests/inline-handler-safety.test.js` échoue si un texte d'utilisateur repasse par `escapeHtml` dans un gestionnaire en ligne.

**4. Vérifications** : 816 tests ; 5 écrans de l'Académie et 5 étapes de l'éditeur parcourus dans 5 langues (fr, en, es, de, ln) avec un Firebase simulé : aucune erreur de page ; essai d'un titre piégé : la fonction reçoit le texte tel quel, aucun code n'est exécuté. Versions : `sw.js` = `coeurnohboost-v54`, chaîne `stability` → `auth-guard` → `menu-pro` = `20261209`.

## Mise à jour v55 : 200 modèles de sites, 3 écrans refaits, polices, 8 langues sur les sites, brouillon automatique

**1. 200 modèles de sites (10 par activité, 20 activités)** : source unique `api/_lib/site-catalog.js` (le fichier du site `script.js` en reçoit une copie générée par `node tools/sync-site-catalog.js` ; `--check` vérifie qu'elle est à jour). Chaque modèle a sa propre mise en page d'accueil, sa police, sa forme de boutons et de cartes, sa palette et sa manière d'ouvrir la page ; un test vérifie qu'aucun des 10 modèles d'une activité ne ressemble à un autre (`tests/site-catalog.test.js`).

**2. Trois écrans refaits** (le hub « Services », la page de présentation « Crée ton site », l'étape 1 « Créer mon site ») : mise en page plus sobre, cartes régulières, une seule couleur d'action (bleu `#1d4f91`), icônes en SVG, aucun dégradé, aucun emoji. Styles dans `style.css`, `admin-pro.css`, `academy-ui.css`, `pro.css`.

**3. Polices** : titres de l'application en `CN Pop` (`cn-pop-500/700.woff2`, ~9 Ko chacune) à la place d'une police de titre trop « générique » ; texte courant inchangé (`CN Inter`). Pour les sites, 6 familles supplémentaires choisies selon le modèle : `cn-adv-400/700` (géométrique), `cn-bon-700` et `cn-sch-700` (à empattements épais), `cn-pag-400/700` (empattements classiques), `cn-cho-400` (calligraphique, titres de page seulement). Elles ne sont téléchargées que si le modèle choisi les utilise (`font-display: swap`).

**4. Sites des utilisateurs en 8 langues** : français, anglais, espagnol, italien, portugais, **allemand, kiswahili et lingála** s'ajoutent (`site-runtime.js`, `api/_lib/site-chrome.js`, `api/render-site.js`, `site-gallery.js`, `site-models.js`). Le visiteur change de langue avec le sélecteur du site ou `?lang=de|sw|ln`. Le test `tests/site-langues.test.js` vérifie qu'aucune phrase n'est vide dans une langue et que les `{variables}` sont les mêmes partout.
- Limites connues : le texte des pages légales (Confidentialité, Conditions) reste en français ; le texte écrit par le propriétaire du site reste dans sa langue (ce n'est pas traduit à sa place) ; l'éditeur du propriétaire reste en anglais pour l'espagnol, l'italien et le portugais.

**5. Brouillon automatique et protection à la sortie** (`script.js`, `translations.js`, `lang-*.js`, `pro.css`) : quand on crée un site, les champs sont gardés sur le téléphone (14 jours, clé `cn_site_draft_v1_<uid>`) ; en revenant on retrouve son travail avec un bandeau « Brouillon récupéré » et un bouton « Repartir de zéro ». En modifiant un site existant, fermer l'écran avec des changements non enregistrés demande une confirmation. Le brouillon est effacé après un enregistrement réussi.

**6. Versions** : `sw.js` `CACHE_NAME` → `coeurnohboost-v55` ; `site-runtime.js` rechargé avec `RUNTIME_V = '20261210a'` ; `?v=20261210` pour `stability.js`, `auth-guard.js`, `site-gallery.js`, `site-models.js`, `admin.js`.

**7. Vérifications** : 832 tests, `node tools/build.js --check` et `node tools/sync-site-catalog.js --check` à jour ; exemples de sites parcourus en allemand, kiswahili et lingála sans aucune erreur de page.

## Mise à jour v56 : appels fiables même application fermée, messagerie plus sobre, paiements de secours automatiques

**1. Alerte d'appel application fermée** (`sw.js`, `api/notify-user.js`, `api/_lib/push.js`, `calls-pro.js`) : la notification d'appel entrant a deux boutons, **Répondre** (ouvre `/?call=<id>&accept=1`, l'appel est accepté tout de suite) et **Refuser**. « Refuser » marche sans ouvrir l'application : le service worker appelle `POST /api/notify-user` avec `action:'call-decline'`, `callId` et `sig`. `sig` = HMAC-SHA256 de `callId` + identifiant du destinataire (clé `CALL_SIG_SECRET`, sinon `FIREBASE_PRIVATE_KEY`), 32 premiers caractères hexadécimaux, vérifié côté serveur ; limite 8 demandes / 600 s par appel ; l'appel passe à `declined` et la ligne `call_inbox/<destinataire>` est supprimée.

**2. Appel manqué** : quand l'appelant raccroche avant la réponse, `calls-pro.js` envoie `action:'call-end'` (retente une fois après 2,5 s). Le serveur ne l'accepte que de l'appelant, statut `cancelled` ou `missed`, moins de 10 min, une seule fois (`endPushedAt`). La notification de sonnerie (même étiquette `cn-call-<id>`) est fermée et remplacée par « Appel manqué » / « Appel vidéo manqué ».

**3. Appels plus fiables** (`calls-pro.js`) : correction de l'horloge (`syncClock()` lit l'en-tête `Date` de `/manifest.json`) car un téléphone mal réglé faisait ignorer l'appel après 60 s ; serveurs STUN/TURN en plus (`stun.cloudflare.com`, `turns:openrelay.metered.ca:443`) ; coupure réseau tolérée 15 s au lieu de 9 s ; contrôle « hors ligne » avant d'appeler ; messages clairs si le micro est refusé, absent ou occupé (`mic_missing`, `mic_busy`, `offline`).

**4. Messagerie** (`messaging-pro.js`) : 8 langues (allemand, kiswahili, lingála ajoutés) ; plus d'orange dans le chat (bleu d'action et ardoise) ; un seul contour de focus dans la zone d'écriture (la règle globale `pro.css` ajoutait un second contour) ; bouton « Rappeler » en pastille bleue ; bandeau « Active les alertes » si les notifications ne sont pas activées (repoussé 7 jours, clé `cn_alerts_snooze`).

**5. Paiements : bascule automatique entre passerelles** (`api/payment-initiate.js`) : si SasPay échoue côté service (pays/opérateur indisponible, refus, erreur serveur ≥ 500), la demande est refaite sur OPTGateway, et inversement. Jamais de bascule pour un montant refusé, une erreur 400 ou un succès. Interrupteur : `settings/payments_config.gatewayFailover = false` la coupe (actif par défaut). Messages d'erreur serveur en 8 langues. Le comportement de SasPay (v54) est inchangé.

**6. Connexion et création de site** : conseils de mot de passe et de correction d'e-mail en allemand, kiswahili et lingála (`auth-guard.js`, `login-pro.js`) ; le message « nom de domaine invalide » de « Créer ton site » est traduit (`site_domain_invalid`) ; la création des 20 types de sites a été parcourue en fr, de, sw, ln sans erreur ; les étiquettes du haut de l'Académie passent à la ligne sur téléphone au lieu d'être coupées.

**7. Versions** : `sw.js` `CACHE_NAME` → `coeurnohboost-v56` ; `?v=20261211` pour `stability.js`, `auth-guard.js`, `login-pro.js`, `messaging-pro.js`, `calls-pro.js`, `site-gallery.js`, `site-models.js` ; `RUNTIME_V` inchangé.

**8. Limites connues** : les pages publiques du guide (`guide-data.js`, `public-pages.js`) restent en 5 langues ; le texte des pages légales des sites reste en français ; dans l'éditeur du propriétaire, l'espagnol, l'italien et le portugais retombent sur l'anglais.

## Mise à jour v57 : Boîte à outils, sites plus solides, Académie (cours complet, certificats, domaines), statuts façon Instagram, « en ligne » plus juste

**1. Boîte à outils** (`toolbox-pro.js`, nouveau, branché par `menu-pro.js` → `openTool`) : convertisseur de monnaies en temps réel (taux rafraîchis toutes les ~2 min depuis une source mise à jour environ toutes les 5 min, repli journalier ; adresses ajoutées à `connect-src` de `vercel.json`), outils enrichis un par un ; `qr-lite.js` gère les versions 1 à 20 (textes plus longs) ; `location-center.js` aux couleurs sobres ; tests : `tests/toolbox.test.js`.

**2. « Créer ton site »** (`api/render-site.js`, `api/_lib/site-design.js`) : ETag + réponse 304, `content-visibility`, impression propre, image de repli si une photo ne charge pas ; test `tests/site-pro.test.js`.

**3. API plus solide** (`api/_lib/net.js`, nouveau) : `fetchTimeout` / `isTimeout` ; délais maximum sur tous les appels sortants (`generate-mockup`, `mtp-balance`, `notify-user`, `managed-panel`) ; `generate-mockup` a `maxDuration: 60` dans `vercel.json` ; test `tests/net-timeout.test.js`. Toujours 12 fonctions dans `api/`.

**4. Boutique** (`api/shop-purchase.js`, `script.js`) : les vraies raisons d'un refus sont affichées (au lieu de « Une erreur est survenue ») ; anciens articles sans type et livres sans fichier gérés ; test `tests/shop-purchase.test.js`.

**5. Académie** : 
- **Télécharger le cours complet** (`academy-pack.js`, nouveau ; `academy-hub.js`) : bouton dans la barre d'outils de la leçon et dans la vue du parcours ; payant, prix réglé dans l'admin (`admin.html` → « Étape 2 bis — Cours complet et certificat », champs `coursePackEnabled / coursePackPrice / coursePackPlusFree / pathCertPrice` de `app_config/academy_ai`) ; achat unique (`pack_buy`), génération de toutes les leçons (2 en parallèle, reprise des leçons en échec sans second paiement), un seul fichier HTML + impression PDF ; serveur : `api/_lib/academy-study.js` (`pack_buy`, `cert`, `pack:true` sans quota), `api/_lib/academy-ai.js`.
- **Certificat** à la fin de chaque parcours : SVG A4 paysage (nom, titre, niveau, domaine, leçons, heures, note, date, QR de vérification vers `/?cert=CODE`), impression/PDF, PNG, lien, partage ; fenêtre de félicitations.
- **Images** (`academy-visual.js`) : une image d'en-tête s'affiche toujours (photo Wikipédia → même sujet dans la langue → Wikimedia Commons → scène du domaine) ; pictogrammes (≈ 45) pour le vocabulaire quand il n'y a pas de photo.
- **Grand centre international** (`api/_lib/academy-catalog-plus.js`, nouveau) : 12 catégories, 188 groupes, 1301 sujets ; recherche globale en haut de l'accueil et carte « Ton domaine n'est pas dans la liste ? » → création d'un cours sur le sujet tapé.
- Tests : `academy-pack`, `academy-pack-client`, `academy-images`, `academy-catalog-plus`, `academy-visual`.

**6. Statuts façon Instagram** (`stories-pro.js` nouveau ; `script.js` ; `style.css`) : anneau dégradé orange → rouge → violet (non vu) / gris (vu) ; non vus d'abord ; badge « + » ; écran de création (galerie, appareil photo, statut texte sur fond de couleur, texte sur photo, aperçu, progression d'envoi) ; visionneuse : appui long = pause, glisser vers le bas = fermer, barre qui suit les vidéos, texte affiché, suppression de sa propre story, clavier (Échap, flèches). Les documents `stories` gardent les mêmes champs (statut texte et texte sur photo sont dessinés dans l'image ; le texte d'une vidéo est enregistré dans `caption`, avec repli sans ce champ si les règles le refusent). Préfixe CSS `cns-` (pas de collision avec `sp-`). Couleurs Instagram : exception demandée pour les statuts uniquement. Test : `tests/stories-pro.test.js`.

**7. « En ligne » plus juste** (`script.js`, `api/payment-initiate.js` `provider:'offline'`, `api/_lib/online-now.js` `markOffline`) : quand l'application se ferme (`pagehide`) ou reste 8 s en arrière-plan, le téléphone prévient le serveur et la personne sort du compteur tout de suite ; la vraie heure de départ est gardée dans `presence/{uid}.lastSeenAt` (les écrans « Vu il y a… » la lisent en priorité) ; compteur affiché à partir de 2 personnes, rafraîchi toutes les 60 s ; un appel par personne toutes les 15 s ; ne touche que le compte de l'appelant. Test : `tests/online-now.test.js`.

**8. Achat de domaine** (`domain-shop.js`) : si la connexion est coupée pendant l'achat, la fenêtre se ferme, un message explique la situation et l'état réel (solde, commande) est rechargé au lieu de laisser réessayer à l'aveugle ; le serveur reste protégé (une commande par personne, remboursement automatique si le registre refuse, mise « à vérifier » si la réponse est inconnue). Test : `tests/domain-shop-cut.test.js`.

**9. Versions** : `sw.js` `CACHE_NAME` → `coeurnohboost-v57` ; `?v=20261212` pour `stability.js`, `auth-guard.js`, `menu-pro.js`, `messaging-pro.js`, `admin.html`, `script.js` et les nouveaux modules ; `app.min.js` / `app.min.css` reconstruits (`node tools/build.js`). 892 tests passent.

Limites honnêtes : les vraies photos Wikipédia / Wikimedia, un vrai paiement et une vraie sonnerie sur téléphone fermé n'ont pas pu être essayés dans l'environnement de travail (un repli visuel s'affiche toujours).

## Mise à jour v58 : statuts comme WhatsApp, Boutique publique, outils gratuits, Académie sérieuse (examen, certificat, révisions)

**1. Statuts** (`stories-pro.js`, `script.js`, `style.css`) : appui long = pause, on relâche = la suite repart (comme WhatsApp) ; la légende s'affiche dans une barre sous l'image, jamais sur la photo.

**2. Boutique grand marché public** (`api/_lib/shop-seo.js` nouveau, `api/render-site.js`, `vercel.json`, `robots.txt`, `api/_lib/books-seo.js`, `script.js`, `shop-pro.js`) : les articles de tous les vendeurs s'affichent par pages (suite au défilement) ; pages publiques d'articles et de livres (titre, description, JSON-LD) et `sitemap-boutique.xml` pour les moteurs de recherche. Les moteurs décident eux-mêmes quand montrer une page : rien n'est indexé automatiquement (le plan du site peut être envoyé dans Search Console).

**3. Outils gratuits** (`toolbox-pro.js`) : texte de bio (65 styles, modèles, cadres, alignement), QR avec modèles de paiement (carte, mobile, crypto), lien WhatsApp avec recherche de pays et détection automatique, convertisseur temps réel avec recherche de devise par nom de pays, générateur d'affiches (8 formats, 7 styles, 10 polices, taille, couleur, dégradé, alignement), hashtags enrichis.

**4. Examen final sécurisé** (`api/_lib/academy-exam.js` nouveau, `api/_lib/academy-study.js` ops `exam_info` / `exam_start` / `exam_submit`, `academy-exam-ui.js` nouveau) : questions tirées UNIQUEMENT des leçons terminées (banque secrète générée avec chaque leçon, sinon le quiz), mélangées à chaque essai ; chrono, correction et essais gérés par le serveur ; **temps doublé : 2 minutes par question** (15 min minimum, 90 min maximum) ; 75 % pour réussir ; 3 essais par 24 h, pause de 10 min après un échec ; copie, menu et sélection bloqués, départs de l'écran comptés ; les bonnes réponses ne quittent jamais le serveur. Le certificat est refusé tant que l'examen n'est pas réussi.

**5. Certificat professionnel** (`academy-pack.js`) : cadre double, angles décorés, anneaux discrets, sceau en rosette avec rubans, compétences validées (titres des modules), note de l'examen et mention (Réussite / Très bien / Excellent), signature, code QR et code de vérification, ligne « délivré après un examen final chronométré ». Vérification publique (`api/_lib/academy-extras.js`).

**6. Révisions après la formation** (`api/_lib/academy-review.js` nouveau, `api/_lib/academy-study.js` ops `review_stats` / `review_deck` / `review_grade`, `academy-review-ui.js` nouveau, `academy-hub.js`) : cartes = flashcards + questions du quiz des leçons TERMINÉES ; méthode des boîtes (réussite : demain, 3 j, 7 j, 14 j, 30 j ; échec : retour dans 10 minutes) ; la planification est décidée et gardée côté serveur (`academy_review/{uid}`) ; 5 points et la série du jour pour une séance d'au moins 5 cartes, une seule fois par jour ; fermer en cours de séance enregistre les réponses déjà données ; ligne « Révisions » à l'accueil (nombre de cartes à revoir) et bouton sur chaque parcours.

**7. Comprendre** (`academy-hub.js`) : bloc « Je n'ai pas compris » après chaque leçon (explique plus simplement, autre exemple, question libre au tuteur) et bouton sous chaque mauvaise réponse du quiz ; 6 questions de quiz par leçon.

**8. Cours complet** (`academy-pack.js`, `academy-hub.js`) : « Télécharger le cours complet » reste payant (prix réglé dans l'admin). Correction du refus : seules les vraies fermetures (solde, essai terminé, catégorie réservée ou fermée, limite du jour, connexion perdue) arrêtent la préparation ; les autres erreurs sont retentées 3 fois ; les photos lentes ne bloquent plus (25 s au total, le schéma les remplace). Récupération : télécharger, partager (feuille de partage du téléphone), ouvrir pour lire, imprimer / PDF, ou garder dans l'application (jusqu'à 300 leçons ; si l'espace manque, on garde moins de leçons au lieu de refuser).

**9. Langues** (`api/_lib/academy-catalog-plus.js`, `api/_lib/academy-ai.js`) : Douala (duálá) et 35 autres langues (Ewondo, Basaa, Wolof, Sango, Bambara, Igbo, Tagalog…) ; l'assistant ne doit jamais inventer de mots dans une langue peu documentée et invite à vérifier avec un locuteur natif.

**10. Fiabilité** (`api/_lib/net.js`, `api/generate-mockup.js`, `api/mtp-balance.js`, `api/notify-user.js`, `api/_lib/managed-panel.js`) : tous les appels vers d'autres services ont un délai maximum.

**11. Versions** : `sw.js` `CACHE_NAME` → `coeurnohboost-v58` ; `?v=20261215` pour `stability.js`, `auth-guard.js`, `menu-pro.js`, `messaging-pro.js`, `admin.html`, `script.js`, `academy-hub.js`, `academy-pack.js`, `toolbox-pro.js` ; `app.min.js` / `app.min.css` reconstruits avec `node tools/build.js`.

Limites honnêtes : les vraies photos Wikipédia, les taux de change réels, un vrai paiement et une vraie sonnerie sur téléphone fermé n'ont pas pu être essayés dans l'environnement de travail (un repli s'affiche toujours). Les banques de questions d'examen n'existent que pour les leçons générées après cette mise à jour : pour les anciennes, le quiz de la leçon sert de banque.

## Mise à jour v59 : webhook SasPay réparé (réponses 2xx rapides, journal, aucun double crédit)

**Problème** : SasPay a désactivé automatiquement `https://coeurnohuniverse.com/api/webhooks/saspay` (« plusieurs notifications sans réponse valide »).

**Causes trouvées dans le code** (reproduites par les essais, voir plus bas) :
1. Réponse **503** dans deux cas normaux : une erreur passagère chez SasPay, ou une notification « paiement réussi » alors que d'AUTRES recharges restaient simplement en attente (clients qui n'ont pas payé). SasPay réessayait 5 fois, recevait 5 erreurs et coupait l'adresse.
2. Réponse **trop lente** : le serveur contrôlait jusqu'à 40 recharges (2 à 3 appels SasPay chacune, 4 à 5 s de délai par appel) AVANT de répondre.
3. Signature **trop stricte** : horodatage refusé au-delà de 5 minutes (un réenvoi tardif de SasPay reçoit 403), une seule écriture de signature acceptée, corps lu octet par morceau puis collé en texte (un « é » coupé entre deux morceaux changeait le texte signé).
4. Méthodes `HEAD` / `OPTIONS` sur l'adresse : 405.

**Règles du nouveau webhook** (`handleSaspayWebhook` dans `api/payment-webhook.js`) :
- signature fausse → **403** (ce n'est pas SasPay) ; secret du webhook absent chez nous → **500** (panne de configuration) ;
- notification correctement signée → **toujours 200**, même si SasPay est lent, même si le paiement n'est pas encore visible, même s'il y a d'autres recharges en attente, même si le corps n'est pas du JSON ;
- seul cas de **503** : Firestore totalement en panne (ni le traitement ni le journal ne peuvent s'écrire), pour que SasPay renvoie ;
- délai de réponse : **5 s** (réglable avec `SASPAY_WEBHOOK_BUDGET_MS`, entre 0,3 et 25 s). Appels vers SasPay limités à 2,5 s, 6 recharges contrôlées à la fois, la recharge que la notification désigne (session, référence, montant + devise) est contrôlée EN PREMIER ;
- si SasPay annonce un paiement réussi mais ne le montre pas encore « payé », le serveur revérifie jusqu'à 3 fois (pause de 1,5 s, réglable avec `SASPAY_RETRY_GAP_MS`) dans la limite du délai, au lieu de répondre une erreur ;
- temps écoulé → 200 « partial » ; sur Vercel, le travail en cours est laissé finir (`waitUntil`) ; sinon il est repris par les filets de sécurité (retour du client `saspay-sync`, tâche de 08:00, bouton « Revérifier tous les paiements SasPay ») ;
- **aucun double crédit** : le crédit passe toujours par `creditBalanceOnce` (transaction Firestore : statut `completed` + verrou `payment_claims` + cachet anti-falsification). Deux livraisons simultanées ou des réessais ne créditent qu'une fois.

**Signature** (`verifyWebhook` dans `api/_lib/saspay.js`, la version stricte `verifySignature` reste) : HMAC-SHA256 avec le secret, comparaison à temps constant ; accepte hexadécimal ou base64, préfixe `sha256=` / `v1=`, texte signé « horodatage.corps » ou « corps » seul, horodatage ancien (la notification ne sert que de déclencheur : le crédit n'a lieu qu'après revérification du paiement chez SasPay). Un refus écrit dans les journaux Vercel : `[saspay-webhook] requete refusee : <raison>`.

**Journal des notifications** (`api/_lib/saspay-hooklog.js`, collection Firestore `saspay_webhook_logs`) : une fiche par notification (identifiant = empreinte du corps, donc les réenvois incrémentent `attempts`) avec événement, statut (`ok`, `partial`, `test`, `ignored`, `config`, `error`), code HTTP, durée, bilan, `unresolved` (à reprendre). Jamais de secret, de signature ni de numéro. Les refus sont notés dans une seule fiche `_rejected` (au plus une écriture par minute). Écrire le journal ne fait jamais échouer ni ralentir la réponse (800 ms maximum). Écran admin : onglet Recharges → « Voir les notifications SasPay » (réglages présents sans leur valeur, avertissement si le secret ressemble à la clé API, 15 dernières notifications). Journaux Vercel : lignes `[saspay-webhook] <événement> <statut> <durée>`.

**Réglages à vérifier dans Vercel** : `SASPAY_API_KEY` (commence par `sk_live_`), `SASPAY_WEBHOOK_SECRET` (le secret affiché par SasPay pour CE webhook ; il change si le webhook est recréé), puis « Redeploy » après toute modification.

**Essais** : `tests/saspay-webhook-reliability.test.js` envoie de VRAIES requêtes HTTP vers `/api/webhooks/saspay` (réécriture de `vercel.json` imitée), Firestore et SasPay simulés : test, paiement réussi, réenvoi identique, deux livraisons simultanées, autres recharges en attente (avant : 503), paiement visible plus tard, SasPay lent (120 recharges), SasPay muet, fausse signature, variantes de signature, accents coupés entre deux morceaux, corps non JSON, panne Firestore. Les mêmes essais ÉCHOUENT avec l'ancien code (503 dans le cas ci-dessus, blocage quand SasPay ne répond pas).

## Mise à jour v60 : bibliothèque d'examens, Boutique « annuaire des vendeurs », studio de design, liens de contact, Académie plus complète

**1. Bibliothèque internationale d'examens** (`api/_lib/exam-library.js` nouveau, `api/_lib/payments-core.js` actions `exam_lib` et `exam_admin`, `academy-exams.js` nouveau, `admin-exams.js` nouveau, `academy-hub.js`, `academy-ui.css`, `admin.html`, `admin.js`) :
- Élève : Académie → ligne « Bibliothèque d'examens » → pays → recherche + filtres (examen, année, option, matière, niveau, type, fiabilité) → document (source, fichier, texte) → test chronométré corrigé par le serveur → correction avec explications. Les bonnes réponses ne quittent jamais le serveur avant la correction. Un test interrompu par une coupure réseau garde les réponses (bouton « Réessayer »).
- Honnêteté imposée par le SERVEUR : chaque document porte une fiabilité (officiel vérifié, archive avec source, sujet d'entraînement, correction proposée, à vérifier) ; un document « officiel » exige sa source ; aucun sujet officiel ne peut porter une année qui n'a pas eu lieu ; le fichier doit venir de l'envoi fait depuis l'admin ; rien n'est publié sans toi. Les pays de départ (RD Congo, Ouganda, Cameroun, Sénégal, Côte d'Ivoire, France, Belgique, Canada, États-Unis, Royaume-Uni) ne contiennent QUE les noms réels des examens, aucun sujet : tant que tu n'as rien publié, l'écran dit « Bientôt ».
- Admin : onglet « Examens (bibliothèque) » → pays (examens, niveaux, options, matières, une ligne = un nom), documents (ajouter, modifier, publier, retirer, supprimer), envoi de PDF/image (25 Mo, dossier `exam-docs`), questions de test en texte simple (`Q:` / `A)` `B)` + étoile sur la bonne réponse). Un nouvel examen ou une nouvelle matière écrite dans un document s'ajoute toute seule à la liste du pays.
- Collections Firestore (écrites uniquement par le serveur) : `exam_countries`, `exam_docs`, `exam_results`. Aucune règle Firestore à changer.
- Essais : `tests/exam-library.test.js` (serveur), `tests/academy-exam-library-client.test.js`, `tests/admin-exams.test.js`. Le parcours complet (admin qui ajoute et publie, élève qui passe le test) a aussi été essayé dans un vrai navigateur avec le vrai code du serveur.
- Limite honnête : la bibliothèque est VIDE de sujets tant que tu n'en as pas ajouté. Aucun ancien sujet n'a été inventé ni copié depuis internet.

**2. Boutique : annuaire des vendeurs** (`shop-directory.js` nouveau, `shop-pro.js`, `api/_lib/shop-profile.js`, `api/_lib/payments-core.js` actions `shop_directory`, `shop_directory_block`, `admin.js`) : 5e onglet « Vendeurs » (recherche, pays, catégories, vendeur en ligne, vérifié, 3 aperçus d'articles) ; page vendeur avec bandeau, logo, nom de boutique, présentation, ville/pays, catégories ; fenêtre « Contacter » avec tous ses moyens (14 canaux) ; « Ma vitrine » dans les réglages (nom, texte, pays, ville, 5 catégories max, logo, bandeau, case « apparaître dans l'annuaire »). Aucune donnée privée n'est envoyée. L'admin peut retirer un vendeur de l'annuaire (« Retirer de l'annuaire ») sans toucher à ses articles.

**3. Liens de contact universels + messages prêts** (`contact-links.js` nouveau, `toolbox-pro.js`, `menu-pro.js`) : outil gratuit qui fabrique un lien propre pour WhatsApp, Telegram, Messenger, Instagram, TikTok, Facebook, LinkedIn, YouTube, X, Snapchat, e-mail, téléphone…, avec QR, enregistrement sur l'appareil et bibliothèque de messages (présentation, relance, commande, remerciement…) en 8 langues.

**4. Studio de design** (`design-pro.js` nouveau, `cn-f-*.woff` 14 polices nouvelles, `toolbox-pro.js`) : « Générateur d'affiche » et « Texte pour bio » refaits : 57 polices (dont 14 fichiers de police ajoutés à la racine), 44 préréglages de couleurs, dégradés (dessinés dans l'image, pas en CSS), ombres, contours, position et taille de chaque texte, 11 motifs de fond simples et professionnels, 9 modèles, 21 formats (carré, story, A4, bannières…), export PNG. **Légendes de publication** (`captions-pro.js` nouveau) : le générateur de hashtags écrit aussi le texte de la publication (8 langues, ton au choix). **QR de paiement** : carte (lien de paiement), Mobile Money, crypto (adresse vérifiée par réseau, avertissement « non annulable »), PayPal, virement SEPA ; il encode TES coordonnées de paiement, il ne fait pas passer l'argent par la plateforme.

**5. Certificat** (`academy-pack.js`) : mise en page inspirée du modèle fourni (cadre, sceau, bandeau de titre), logo Coeurnoh Universe (`logo-mark.png`, intégré dans l'image pour que le PNG et l'impression soient identiques), compétences validées, note, mention, code de vérification.

**6. Académie** (`academy-hub.js`, `academy-voice.js`, `api/_lib/academy-study.js`) : l'abonnement affiche toujours le temps restant ; prolonger AJOUTE des jours à ce qui reste (`addedDays`, `extended`) ; les voix robotiques (eSpeak, voix de fantaisie d'Apple) ne sont plus proposées quand une vraie voix existe pour la langue (si c'est la seule, elle reste) ; la croix de fermeture des écrans examen/révision était invisible (icône `close` inexistante, remplacée par `x`).

**7. Personnes en ligne** (`api/_lib/online-now.js`, `api/payment-initiate.js` fournisseurs `online_list` / `online_hide`, `api/_lib/inactive-cleanup.js`, `script.js`, `style.css`, `translations.js`, `lang-*.js`) : liste réelle des membres actifs depuis moins de 5 minutes, avec choix de rester invisible ; aucun faux chiffre.

**8. SasPay** (`api/payment-webhook.js`, `api/_lib/saspay.js`, `api/_lib/saspay-hooklog.js`, `vercel.json`) : voir v59. En plus : ouvrir l'adresse du webhook dans un navigateur affiche maintenant `{"ok":true,"service":"saspay-webhook"}` au lieu d'une page vide ; correction d'une copie de `Hmac` dans la vérification de signature.

**9. Versions** : `?v=20261218` pour `academy-pack.js`, `academy-exam-ui.js`, `academy-review-ui.js`, `academy-voice.js` (chargés depuis `academy-hub.js`), `shop-pro.js` (depuis `script.js`), `toolbox-pro.js` (depuis `menu-pro.js`), `admin.js` ; nouveaux fichiers chargés à la demande : `academy-exams.js`, `shop-directory.js`, `design-pro.js`, `captions-pro.js`, `contact-links.js`, `admin-exams.js`. `app.min.js` / `app.min.css` / `index.html` reconstruits avec `node tools/build.js`. Il y a toujours **12** fonctions dans `api/` (limite Vercel Hobby) : aucune nouvelle fonction, tout passe par `api/payments-actions.js`.

**À supprimer sur GitHub** : le fichier `academy-review.js` à la RACINE (déposé par erreur autrefois). Le bon fichier est `api/_lib/academy-review.js`.

**Pas encore fait (dépend d'un service extérieur, à ne pas simuler)** : lien de paiement par carte « pour le client » via la passerelle (page de paiement hébergée, historique des paiements du vendeur) : cela demande de brancher SasPay sur un nouveau flux d'argent qui ne peut pas être essayé ici. Le QR de paiement actuel n'est qu'un lien/une adresse que TU fournis ; il ne confirme jamais un paiement. De vraies photos pédagogiques (langue des signes, sports) : elles viennent de sources externes au moment de l'affichage ; hors connexion ou si la source est vide, un schéma s'affiche à la place.

## Mise à jour v61 : modèles officiels publiés par l'admin, 35 modèles, aperçu fixe, formats et exports pro, « Texte pour bio » réparé

**1. Modèles officiels (publiés par l'admin)** (`design-pro.js`, `api/_lib/design-templates.js` nouveau, `api/_lib/payments-core.js`, `menu-pro.js`, `tests/design-templates.test.js` nouveau) : l'admin crée une affiche dans le Générateur d'affiche (onglet « Projets » → carte « Publier comme modèle officiel » → titre + catégorie → Publier ou Brouillon). Les utilisateurs connectés voient alors ce modèle dans l'onglet « Modèles », le modifient librement (texte, photo, couleurs, polices) et exportent. Le modèle original n'est jamais changé.
- Serveur : actions `tpl_lib` (liste/lecture ; l'utilisateur ne voit que les modèles publiés) et `tpl_admin` (liste, enregistrer, publier/retirer, supprimer ; réservé à l'admin, vérifié côté serveur). Collection Firestore `design_templates`, écrite uniquement par le serveur (aucune règle Firestore à changer). Limites : titre 60 car., 80 éléments, 8 images (≤ 520 000 car. chacune, 700 000 au total), miniature ≤ 60 000 car. Les photos sont compressées dans l'application avant l'envoi (≤ 900 px).
- Aucune nouvelle fonction Vercel : toujours EXACTEMENT 12 fichiers dans `api/`.

**2. 35 modèles prêts à modifier** (9 déjà là + 26 nouveaux) classés par catégorie : Réseaux sociaux, Business, Événements, Éducation, Cartes. Fonds dessinés dans l'application (scènes : soie, liquide, rayures, aurore, papier découpé, Memphis, etc.), pas de photos de stock. Ils se règlent aussi dans les textes (surlignage ligne par ligne, néon, ombre longue, contour, glitch).

**3. Textes sur une seule ligne** : réglage « Retour à la ligne » de chaque texte : « Automatique » (retour à la ligne entre les mots, jamais au milieu d'un mot), « Une seule ligne » (seulement les retours à la ligne que tu écris, la taille se réduit pour tenir) et « Ajusté à la largeur » (la taille s'adapte à la largeur de la boîte).

**4. Aperçu toujours visible** : pendant qu'on règle les panneaux, l'aperçu reste collé juste sous l'en-tête de l'écran (hauteur mesurée au lieu d'une valeur fixe).

**5. Formats, formes, filtres, qualité** : 26 formats (dont X 1600×900, événement Facebook, bannière web, carte postale 300 dpi, roll-up) ; formes losange, cœur, éclat, flèche en plus ; filtres photo (noir et blanc, sépia, vif, délavé, chaud, froid, sombre) + flou ; qualité d'export « Standard » ou « Haute » (plafonnée à 4096 px de côté et 16 millions de pixels) en PNG, JPG ou PDF.

**6. Copier** : bouton « Copier l'image » partout ; en mode « Texte pour bio » aussi « Copier avec couleurs » (HTML enrichi + texte simple).
- Limite honnête : un message texte simple (WhatsApp, Facebook, Instagram) ne peut PAS transporter de couleur. Pour garder la couleur il faut envoyer l'IMAGE (ou la mettre en statut). L'application l'explique à côté du bouton.

**7. « Texte pour bio » réparé** (`toolbox-pro.js`) : l'application teste maintenant, avec un canevas, si l'appareil sait vraiment dessiner chaque alphabet ; les familles illisibles ou vides sont masquées au lieu d'afficher des cartes vides (compteur « masquées »). Catégories : Tous, Gras, Élégant, Sobre, Formes, Petit, Favoris. Le mode par défaut est « Image » (polices pro, couleurs, positions) ; le mode « Texte » sert pour copier-coller. Clé mémorisée `cn_tb_bio_mode2` (l'ancien réglage est ignoré).

**8. Référencement** (`api/render-site.js`, `sitemap.xml`) : page « Outils gratuits » mise à jour (plus de 30 modèles, FAQ honnête sur les couleurs). Dates du plan du site (`lastmod`) remises à jour. Rien n'est « indexé automatiquement » : Google décide ; soumettre `sitemap.xml` dans Search Console reste à faire par toi.

**9. Versions** : `toolbox-pro.js?v=20261220` (dans `menu-pro.js`), `design-pro.js?v=20261220` (dans `toolbox-pro.js`). Le cache du service worker (`coeurnohboost-v58`) ne change pas : rouvrir l'application 2 fois suffit.

**Limites honnêtes** : la recherche de photos libres (Wikimedia Commons, domaine public/CC0) n'a pu être testée qu'avec une simulation ici (le réseau du serveur de test est limité) ; les polices en ligne (Google Fonts) ne se chargent pas hors ligne, les 14 polices incluses oui ; les modèles officiels ne sont visibles que pour les utilisateurs connectés.

## Mise à jour v62 : Studio de conception professionnel, 34 affiches de référence reproduites, texte pour bio « Transformations », menu « Boîte à outils » refait

**1. Les 36 affiches envoyées par l'admin sont devenues des modèles modifiables** (`design-pro.js`) : les 16 affiches du premier envoi et les 20 du deuxième sont reproduites une par une, comparées côte à côte avec l'image d'origine : mêmes mises en page, mêmes couleurs, mêmes dégradés, mêmes fonds, mêmes polices (ou la plus proche disponible). 34 modèles au total : 14 du premier envoi (`ref_agence`, `ref_bday_blue`, `ref_design_prix`, `ref_formation`, `ref_concert`, `ref_bday_ribbons`, `ref_semaine`, `ref_car`, `ref_pourquoi`, `ref_business`, `ref_artiste`, `ref_domaine`, `ref_celebration`, `ref_weekend`) et 20 du deuxième (`q_besoin`, `q_booster`, `q_qualite`, `q_lipanda`, `q_caleb`, `q_lundi`, `q_dimanche`, `q_semaine_j`, `q_simplicite`, `q_debut`, `q_concevoir`, `q_onedaygo`, `q_formation_ia`, `q_lunettes`, `q_bday_rubans`, `q_bday_bleu`, `q_bday_or`, `q_bday_rouge`, `q_bday_violet`, `q_bday_fenetre`). Deux affiches du premier envoi (Fête de l'indépendance, Happy Birthday) existaient aussi dans le deuxième : il n'en reste qu'une version chacune (`q_lipanda`, `q_caleb`) ; les anciens modèles `ref_independance` et `ref_happy_bday` sont retirés. Chaque élément (texte, forme, photo à remplacer, icône) se sélectionne, se déplace, se règle (couleur, dégradé, ombre, contour, rotation, ordre des calques…). Au total : 104 modèles dans 19 catégories.
- Les images de référence ne sont PAS embarquées dans l'application : elles restent dans le dossier de travail pour comparer à chaque modification.
- Outils de reproduction ajoutés au code : formes libres à points absolus, arcs, traits courbes, étirement vertical des textes (voir 2), listes d'éléments aplaties automatiquement.

**2. Étirement vertical du texte** (`design-pro.js`) : nouveau réglage « Étirement vertical » (50 à 300 %, `sty`) pour les titres très étroits des affiches (Joyeux, 1an, FORMATION…). Dessiné à l'écran, à l'export et dans les aperçus ; la hauteur de la zone sélectionnée en tient compte. Texte traduit en 8 langues (`s_sty`).

**3. Texte pour bio : catégorie « Transformations »** (`toolbox-pro.js`) : rotation, inversé, miroir, retourné, espacements (point, tiret, étoile…), en 8 langues, avec le test « l'appareil sait-il dessiner ce caractère ? » avant d'afficher un style.

**4. Boîte à outils refaite** (`menu-pro.js`, `menu-pro.css`) : recherche, familles (Design et images, Réseaux sociaux, Utilitaires), cartes avec icône, titre complet et description (plus de titres coupés), compteurs. Description de « Générateur d'affiches » mise à jour. Corrigé : l'étiquette du convertisseur de devises affichait « badge_badge_new ». Il y a réellement 8 outils (pas 100) : affiches, mockups, liens de contact, texte pour bio, hashtags, QR code, convertisseur de devises, centre de localisation.

**5. Données et textes** : numéros de téléphone, e-mails, adresses, noms de personnes et d'organisations des affiches d'origine sont remplacés par des champs à remplacer (« +243 000 000 000 », « contact@exemple.com », « NOM PRÉNOM », « VOTRE LOGO »…). Les marques de réseaux sociaux sont remplacées par des cercles à lettre ou à icône générique. L'admin peut republier ses versions personnalisées comme modèles officiels.

**6. Publier un modèle officiel / créer une catégorie** (admin) : ouvrir « Générateur d'affiche » → ajuster le modèle → onglet « Projets » → carte « Publier comme modèle officiel » → titre, catégorie (ou « Nouvelle catégorie », ex. Mariage), accès Gratuit ou Premium (prix en dollars), image d'aperçu facultative → « Publier » (visible pour tous) ou « Enregistrer en brouillon ». « Mettre à jour le modèle » remplace le dessin ; « Enregistrer les infos seulement » ne change que le titre, la catégorie, le prix. Aucune règle Firestore à changer (écriture par le serveur).

**7. Tests** : `tests/design.test.js` vérifie maintenant les 34 modèles de référence (construction, éléments modifiables, polices connues, noms en 8 langues, catégories, absence de numéros réels, doublons retirés), l'étirement vertical, les catégories de polices (12). Total : 1055 tests réussis. `app.min.js` / `app.min.css` reconstruits (`node tools/build.js`), toujours EXACTEMENT 12 fichiers dans `api/`.

**8. Versions** : `toolbox-pro.js?v=20261224` (dans `menu-pro.js`), `design-pro.js?v=20261224` (dans `toolbox-pro.js`). Le cache du service worker (`coeurnohboost-v58`) ne change pas : rouvrir l'application 2 fois (page admin comprise) suffit pour charger les nouveaux fichiers.

**Limites honnêtes** :
- Les photos des affiches sont des CADRES à remplir (aucune photo de personne n'est embarquée). Les fonds faits de photos, de collages ou de paysages sont approchés avec des formes et des dégradés dessinés.
- Certaines polices (League Gothic, Kaushan Script, Sacramento, Mr Dafoe, Yellowtail, Lilita One, Great Vibes, Shrikhand, Titan One, Bodoni…) viennent de Google Fonts : elles s'affichent exactement en ligne, mais ma vérification hors ligne a dû utiliser des polices de remplacement ; l'ajustement automatique de largeur (« Ajuster ») empêche tout débordement.
- Les affiches de format 0,75 à 0,91 sont ramenées au format réseaux sociaux 4:5 (1080×1350) ou carré ; les tailles sur mesure ne sont pas gérées par les modèles.
- Les logos de réseaux sociaux (Facebook, TikTok…) ne sont pas dessinés : cercles à lettre ou icône générique.
- Je n'ai pas pu tester dans un vrai téléphone ni en ligne (réseau limité) : le rendu a été vérifié avec un navigateur de test, modèle par modèle.

## Mise à jour v63 : Studio (multi-pages, papier déchiré, 170 icônes, 23 catégories, couleurs pro), certificats validés par l'admin, tableau de bord, centre des tarifs, gestion des comptes

### Studio de conception
- **Fonds à bulles retirés**, papier déchiré reconstruit (bords irréguliers, ombre cohérente, fibres).
- **Vrai multi-pages** (jusqu'à 30 pages par projet, onglet « Pages ») : ajouter, dupliquer, supprimer, réordonner, renommer ; export PDF multi-pages ou ZIP d'images.
- **Bibliothèque d'icônes** : 170 icônes en 19 catégories (puces défilantes), ajout et remplacement d'une icône sur l'élément sélectionné.
- **Modèles** : 29 nouveaux modèles (mariage, concert, automobile, beauté, mode, marketing, bannière, couverture, post Instagram, post Facebook, miniature YouTube) → 133 modèles et **23 catégories** demandées (chacune au moins 3 modèles, nom en 8 langues, acceptée par le serveur `api/_lib/design-templates.js`).
- **Couleurs** : champ HEX / RGB à côté de chaque sélecteur (`1d4f91`, `#f0c`, `rgb(255,0,0)`, `12, 200, 90`), couleurs récentes gardées sur le téléphone, 8 palettes professionnelles dépliables, pipette quand le navigateur la propose.
- Convertisseur de devises : noms de monnaies intégrés (plus de « CDF — CDF »).

### Académie : certificats validés par l'admin (onglet Admin › Certificats)
- Liste des élèves qui ont **terminé** (toutes les leçons + examen réussi), demandes en attente, certificats délivrés, annulés, refusés ; recherche.
- **Aperçu complet** du vrai certificat (filigrane « APERÇU — NON VALIDÉ ») avant de délivrer ; correction du nom / du titre (l'original est gardé) ; valider (le prix du certificat est débité à la validation) ou « délivrer sans frais » ; refuser avec raison ; rouvrir ; annuler / rétablir ; télécharger, imprimer, copier le lien.
- **Numéro unique** séquentiel (N° 000007) pris dans la même transaction que l'émission ; **vérification d'authenticité** publique (`?cert=CODE`) qui affiche le numéro et « annulé » si le certificat a été révoqué.
- Réglage « validation manuelle » (désactivé par défaut) : activé, la demande de l'élève passe par l'admin. Code : `api/_lib/academy-cert-admin.js`, `admin-certs.js`, action serveur `cert_admin`.

### Administration
- **Tableau de bord** (Statistiques) : période Aujourd'hui / 7 / 30 / 90 jours, 7 chiffres cliquables avec variation par rapport à la période précédente, courbe (barres, une série, une échelle) avec valeur au toucher et vue tableau, répartition de l'argent dépensé par service (remboursements déduits). Calcul serveur `api/_lib/dash-stats.js` (op `dash_stats`, lecture seule, 8 000 mouvements maximum, signalé si la limite est atteinte). Page `admin-dash.js`.
- **Centre des tarifs et des fournisseurs** (Automatisation) : prix de vente par service et qualité, ID fournisseur (même règle que la commande : Firestore, sinon fichier de secours), **coût fournisseur observé** et marge calculés sur les vraies commandes (90 jours, dollars seulement), autres tarifs (sites, domaines, maquettes IA, Académie), commissions affichées en lecture seule (fixées dans le code). **Historique** : un point de sauvegarde est pris automatiquement avant chaque modification de prix / ID / monétisation / maquettes / Académie, ou à la demande ; différences avec la configuration actuelle ; **restauration** avec raison + confirmation (point « avant restauration » pris d'abord). Les commandes, transactions et soldes ne sont jamais touchés (une commande garde le prix payé). Les modifications de prix de plus de 30 % et les changements d'ID fournisseur demandent une confirmation. Code : `api/_lib/pricing-center.js` (ops `px_*`), `admin-pricing.js`, collection `admin_config_history` (conservée 1 an).
- **Gestion des comptes** (Utilisateurs) : recherche (nom, e-mail, téléphone, identifiant), fiche (solde, commandes, mouvements, certificats, journal du compte), **suspension / rétablissement réels** (compte Firebase désactivé + sessions révoquées : le serveur refuse ses jetons grâce à `checkRevoked`), **ajustement de solde** (±500 $ max par opération, jamais sous zéro, une seule transaction solde + relevé `admin_adjustment`, personne prévenue). Raison écrite + confirmation obligatoires, chaque action est inscrite dans `admin_audit` (kind `user_admin`). Rien n'est supprimé. Code : `api/_lib/user-admin.js` (ops `ua_*`), `admin-users.js`.
- Limite connue : une personne suspendue peut encore lire ses propres documents Firestore directement jusqu'à l'expiration de son jeton (au plus 1 heure) ; tout ce qui passe par le serveur (commandes, paiements, retraits…) est refusé immédiatement.

### SEO international et espaces privés
- Les pages publiques générées côté serveur gardent leur hreflang (5 langues + x-default), leurs plans du site (6 fichiers listés dans robots.txt) et leur canonical. La page d'accueil est une seule adresse (la langue change dans l'application) : aucun hreflang n'est donc déclaré dessus.
- Nouveau : en-tête `X-Robots-Tag: noindex, nofollow, noarchive` pour les états privés de l'application (`?cert=`, `?msg=`, `?call=`, `?mysite`, `?leads`, `?edit=`, `?reply=`, `?accept=`, `?openTab=`) dans `vercel.json`. Administration, `/api/` et `/p/facture/` restent fermés. Tests : `tests/seo-private.test.js`.

### Tests et vérifications
- Nouveaux tests : `academy-cert-admin`, `admin-dash`, `pricing-center`, `user-admin`, `seo-private` ; tests du studio étendus (`design`, `design-templates`).
- Toujours exactement 12 fonctions dans `api/` ; les nouveaux modules sont dans `api/_lib/`. Cache du service worker inchangé (`coeurnohboost-v58`).

## Mise à jour v64 : surveillance en direct de MoreThanPanel, QR avec logo et photo de profil, carte « 13 hashtags », certificat épuré, Studio (polices, titres prêts, 9 modèles, flou, papier déchiré fin, nettoyage par l'admin)

### Administration : surveillance MoreThanPanel (Automatisation)
- **ID manquants** : liste précise des services et des qualités (Standard, Premium, VIP) qui n'ont pas d'ID fournisseur.
- **Vérification en direct** : la liste des services de MoreThanPanel est comparée à la dernière vérification (toutes les 5 minutes quand la page est ouverte, et à l'ouverture si elle date de plus de 10 minutes). Pour chaque ID utilisé on indique ce qui a changé : prix fournisseur, service supprimé, nom, quantités minimum / maximum, recharge. Chaque changement dit **quels services, quelles qualités et quels packs sont touchés** et la marge qui reste (marge fine = moins de 15 %).
- **Aide au choix d'un ID** : recherche dans la liste du fournisseur (plateforme + type), prix, min / max, recharge et marge estimée par qualité ; appliquer l'ID en un geste (le serveur vérifie que l'ID existe, fait un point de sauvegarde automatique du Centre des tarifs et écrit une ligne dans le journal d'audit).
- Les commandes refusées par le fournisseur (service introuvable, solde, quantité…) sont gardées pour que rien ne passe inaperçu. Pastille dans le menu admin et bandeau en haut quand quelque chose demande ton attention.
- **Jamais modifiés par cette surveillance** : commandes, soldes, prix de vente. Seule écriture : l'ID d'une case (`service_map`). Code : `api/_lib/provider-watch.js`, `admin-watch.js`, actions du serveur dans `api/_lib/payments-core.js` (réservées à l'administrateur), `api/mtp-balance.js` et `api/place-smm-order.js` (journal des refus). Tests : `tests/provider-watch.test.js`.

### Boîte à outils
- **Code QR** : logo de la plateforme au centre (WhatsApp, Instagram, Facebook, TikTok, YouTube, Telegram, X…) dessiné dans l'application (aucune image externe) et **carte avec photo de profil** (modèle de ta capture). La photo de profil automatique est un essai « au mieux » via un service public (`unavatar.io`, autorisé dans la politique de sécurité `vercel.json`, `img-src`) : si le service ne répond pas ou si le compte est privé, la carte s'affiche sans photo et la personne peut en choisir une.
- **Carte « Hashtags »** refaite comme ta référence : fond sombre, titre épais, 2 colonnes de cartes numérotées avec un # de couleur, bouton orange, format 1080 × 1620 pour 13 hashtags.
- Version des chargements : `toolbox-pro.js?v=20261227` (menu), `design-pro.js?v=20261228` (boîte à outils).

### Académie : certificat
- Le logo « Multi services » est retiré : seul **Coeurnoh Academy** reste, avec moins de texte, une mise en page plus nette et une page de vérification plus claire (`academy-pack.js`, `academy-studio.js`, `academy-ui.css`).

### Studio de conception
- **Polices** : 15 catégories. Nouvelles catégories : *Signatures* (27 écritures de signature), *Pinceau* (14) et *Titres et affiches* (23), en plus des polices existantes. Ce sont les **équivalents gratuits** (Google Fonts) des styles de tes images ; les polices payantes exactes (Holiday, Amsterdam, Taken by Vultures…) ne peuvent pas être utilisées dans une application gratuite.
- **Titres prêts** (onglet Icônes) : 44 titres composés (texte + filets + cadres) dont on change seulement le texte et les couleurs ; ils se calculent à la bonne taille et se placent au centre de la page.
- **Flou** réglable sur les textes, les formes et les icônes (Réglages › Ombre et flou).
- **Papier déchiré « fin »** : bord en fibres (déchirure réaliste), 3 nouveaux fonds déchirés (vert, bordeaux et noir) dans la catégorie Papier déchiré.
- **9 nouveaux modèles** reproduisant tes nouvelles images : concert sur papier déchiré, « Réservez la date » (calendrier percé), carte QR WhatsApp, 13 hashtags, gros titre avec ombre, ruban « Nouveau post », papier percé, liste de polices (story), signature manuscrite. Les noms, marques et numéros de téléphone sont des **exemples** à remplacer ; les cadres photo et le QR se remplissent avec une image. La signature est un modèle d'écriture avec ta propre police (la signature d'une vraie personne n'est pas reproduite).
- **Nettoyage par l'administrateur** (onglets Modèles, Fond et Réglages › Police) : le bouton « Nettoyage » affiche un petit œil barré sur chaque modèle, fond ou police intégré. Le toucher **le masque pour tout le monde** ; on le remet à tout moment (bouton « Tout remettre » ou l'œil à nouveau). Les affiches déjà créées gardent leur apparence. Ces éléments étant dans le code de l'application, « supprimer » veut dire « masquer » (réversible). Éléments de base protégés : modèle vide, polices Montserrat et Anton. Stockage : document Firestore `design_hidden/main`, lu et écrit **uniquement par le serveur** (`api/_lib/design-templates.js`, opérations `hidden`, `hide`, `hide_many`, `hide_reset` ; actions `tpl_lib` et `tpl_admin` déjà existantes, donc **aucune règle Firestore à changer** et toujours 12 fonctions dans `api/`).

### Limites connues (dites franchement)
- Les polices et photos viennent de services externes (Google Fonts, `unavatar.io`) qui n'ont pas pu être appelés depuis mon environnement de test : leur affichage réel est à confirmer sur ton téléphone (sans connexion, des polices de secours s'affichent).
- Le modèle « DESIGN avec fermeture éclair » (texte en perspective coupé par une fermeture) n'est pas reproduit : l'outil ne sait pas découper un texte ni le déformer en perspective.
- La carte QR du modèle WhatsApp contient un dessin de QR factice : pour un vrai QR, générez-le avec l'outil QR de la Boîte à outils puis ajoutez-le comme image dans le cadre.

### Tests et vérifications
- Nouveaux tests : `provider-watch`, `academy-pack-save` ; `design` (9 modèles, 44 titres, flou, déchirure fine, aucun dégradé CSS ni émoji) et `design-templates` (nettoyage réservé à l'admin, masquer / remettre, protections, branchement du client) étendus. Suite complète : 1112 tests passent.
- Toujours exactement 12 fonctions dans `api/` ; cache du service worker inchangé (`coeurnohboost-v58`). Après dépôt : rouvrir l'application 2 fois (la page admin aussi).

## Mise à jour v65 : Tarifs SMM qui s'enregistrent toujours, prix MoreThanPanel dans la confirmation, pilote automatique, services en direct pour les clients, Studio (sélection du texte, zoom, plein écran)

### Administration : Tarifs SMM (ce que tu as demandé)
- **Confirmation d'un changement de prix** : une fenêtre **dans la page** (plus la fenêtre grise du navigateur, que le téléphone peut bloquer) montre, pour **chaque** prix modifié : **ancien prix**, **nouveau prix**, **prix chez MoreThanPanel**, ton bénéfice pour 1000 et le pourcentage de variation, avec l'heure de lecture du prix fournisseur et un lien « Ouvrir MoreThanPanel ». Une vente **à perte** est signalée en rouge et demande un bouton distinct « Enregistrer malgré la perte ». Même fenêtre dans *Services & marges* (carte d'un service).
- **L'enregistrement n'est plus « refusé »** : l'enregistrement passe maintenant par le serveur (`sm_save_prices`, réservé à l'admin) qui valide **tous** les prix avant d'écrire, prend **un point de sauvegarde**, écrit, **relit** pour vérifier et note chaque changement dans le journal. Le résultat reste **affiché dans la page** (vert « Enregistré à HH:MM et vérifié » ou rouge « Prix NON enregistrés : <vraie raison> ») : il ne disparaît plus tout seul.
- **Cause de l'ancien refus** : je n'ai pas pu la prouver depuis mon environnement (les règles Firestore ne sont pas dans le dépôt et je n'ai pas accès à ton téléphone). Les causes possibles corrigées : fenêtres natives bloquées par le téléphone (le « confirmer » renvoyait « non » sans rien dire), écriture directe refusée sans explication, champs vides remplacés en silence. Si le serveur ne répond pas (connexion coupée, serveur occupé), l'écran tente l'écriture directe **et le dit**; si le serveur **refuse** (perte, prix invalide), il n'y a **aucun contournement** : le message rouge donne la raison.
- **Prix MoreThanPanel sous chaque champ** (Tarifs SMM) : coût fournisseur et marge, qui se recalculent pendant que tu tapes. Boutons « Ouvrir MoreThanPanel » et « Gérer service par service ».
- **Packages, Monétisation, ID fournisseur** : même traitement (état dans la page, relecture, pas de `alert()`). Avant, un champ vide pouvait enregistrer un prix de **0 $** (service offert) : c'est maintenant refusé (seul un prix « à configurer » déjà à 0 comme TikTok monétisation reste possible). Un ID doit être un entier et est vérifié chez MoreThanPanel avant d'être enregistré.
- `adminManageCall` dit la vraie cause d'un échec (session, connexion, serveur pas à jour, serveur occupé, refus) au lieu de toujours « Le serveur n'est pas à jour ».

### Pilote automatique (Services & marges › Pilote auto)
- **Ce qu'il fait seul** : contrôle les ID et les prix chez MoreThanPanel, **remplace un ID introuvable** (absent de la liste en direct depuis plus de 30 minutes) par un service **de la même plateforme et du même type**, aux bonnes quantités, avec une marge saine ; **relève ton prix de vente** (jamais il ne le baisse) quand la marge passe sous la marge minimale ; prévient quand le **solde fournisseur** est bas.
- **Garde-fous** : ne touche jamais un ID présent chez le fournisseur ; ne fait rien si la liste du fournisseur n'est pas lue en direct ; candidat accepté seulement s'il correspond positivement à la plateforme et au type, respecte min/max du catalogue, a une marge suffisante et un score d'au moins 45 ; hausse limitée à 3 fois l'ancien prix et 1000 $ ; hausse refusée si le fournisseur a fait un bond de plus de 3 fois (probable erreur de sa part) ; au plus 40 hausses et 12 réparations par passage. **Point de sauvegarde avant chaque changement**, journal (source « auto ») et notification (cloche + téléphone ; WhatsApp / e-mail seulement pour le passage quotidien). Les cas douteux sont listés « À décider par toi » avec un bouton « Voir le service ».
- **Réglages** (par défaut : réparer les ID = oui, protéger les marges = oui, remplir les cases sans ID = **non**) : marge minimale 10 %, marge visée 30 %, alerte solde bas 5 $. Tout est modifiable dans l'onglet.
- **Quand il se déclenche** : tâche quotidienne (`/api/mtp-balance`, 06:00), ouverture de l'écran admin (au plus toutes les 5 minutes), visite d'un client (au plus toutes les 15 minutes, via `services_tick`), bouton « Contrôler maintenant » (sans attente de 30 minutes).
- **Limites dites franchement** : l'offre gratuite Vercel (Hobby) n'autorise qu'**une tâche planifiée par jour** : entre deux, le contrôle dépend d'une ouverture de l'admin ou d'une visite. Je n'ai pas pu tester contre le vrai MoreThanPanel (pas de réseau dans mon environnement) : la logique est testée avec un faux fournisseur. La « connexion automatique » se fait par la **clé API** `MTP_API_KEY` enregistrée sur Vercel ; se connecter automatiquement au **site** morethanpanel.com avec un mot de passe n'est ni possible ni sûr, et n'est pas fait.
- **Services & marges** : les cases « sans ID », « ID introuvables », « à perte », « à vérifier » sont **cliquables** (elles filtrent les services concernés), bouton « Copier » l'ID, lien « Voir sur MoreThanPanel » sur chaque carte, bandeau d'état du pilote en haut.

### Application des clients : « Services en direct »
- Écran *Services disponibles* : barre « **En direct** · mis à jour à HH:MM · N services disponibles sur M » (actualisation toutes les 60 s tant que l'écran est ouvert), onglets **Réseaux** (grille d'origine, inchangée) et **Tous les services** : par réseau, chaque service avec Standard / Premium / VIP, **prix pour 1000**, **quantités min – max**, **disponibilité vérifiée au même moment**, bouton **Commander** qui ouvre le formulaire déjà réglé sur ce service et cette qualité. Recherche, puces par réseau, raccourcis vers les **packages à prix fixe** et la **Monétisation**.
- Les prix reçus sont recopiés dans le catalogue de l'application : **prix affiché = prix payé**, même si tu viens de les changer.
- **Le client ne voit jamais** le nom du fournisseur, les ID, les coûts ni les marges (le serveur ne les envoie pas : `autoPilot.live()`). Aucune promesse inventée : pas de « garantie » ni de « recharge automatique » affichées (l'application n'a pas de recharge).
- Si la lecture en direct échoue : dernières données gardées avec un avertissement ; sans aucune donnée : prix de l'application, annoncés comme tels, **sans** afficher « Disponible ». Visiteur non connecté : invitation à se connecter.
- Fichier autonome `services-live.js` (hors `app.min.js`), textes en 7 langues (le lingála retombe sur le français). Les textes nouveaux en allemand, italien, portugais, espagnol et kiswahili sont de ma main : à faire relire par un locuteur.

### Studio de conception
- **Sélection / modification du texte** réparée : la zone de saisie est liée à **l'élément sélectionné** (`data-eid`), on ne modifie plus un autre texte.
- **Zoom** de 100 % à 800 % (boutons, pincement, molette avec Ctrl, touche sur le pourcentage pour passer au palier suivant) et **plein écran de l'espace de travail** (la barre d'outils et la zone de texte restent, même avec le clavier ouvert).

### Ce qui n'est PAS fait (dit franchement)
- « Moderniser toutes les interfaces » et « audit complet du backend » : seuls les écrans touchés ici (Tarifs SMM, Services & marges, Services disponibles) ont été refaits ; les autres écrans admin gardent leur apparence. L'audit s'est limité à ce qui a été touché (tests, validations, sécurité de la vue publique).
- Mise à jour **instantanée** sans rouvrir : elle passe par la lecture toutes les 60 s ; je n'ai pas ajouté d'écoute Firestore en temps réel car les règles de sécurité ne sont pas dans le dépôt (je ne peux pas garantir qu'elle serait autorisée).
- Tout ce qui parle au vrai MoreThanPanel (lecture de la liste, solde, remplacement d'ID) n'a pas pu être essayé en vrai depuis mon environnement.

### Tests et vérifications
- Nouveaux tests : `auto-pilot` (22), `services-ui` (11), `service-manager` étendu (réglages, aperçu des prix, enregistrement multiple), `provider-watch` (durée maximale 60 s), `design` étendu. Vérifié aussi dans un vrai navigateur (téléphone 390 × 844) : fenêtre de confirmation, enregistrement, perte, réseau coupé, refus du serveur, filtres, pilote, écran clients, repli sans lecture en direct, visiteur.
- Toujours exactement 12 fonctions dans `api/` (nouveau code dans `api/_lib/auto-pilot.js`) ; cache du service worker inchangé (`coeurnohboost-v58`). Versions : `admin.js?v=20261230`, `admin-pro.css?v=10`, `admin-services.js?v=2`, `admin-pricing.js?v=3`, `admin-watch.js?v=3`, `services-live.js?v=20261230`, `design-pro.js?v=20261230`. Après dépôt : rouvrir l'application 2 fois (la page admin aussi).

## Mise à jour v66 : commandes protégées (anti-doublon, remboursement automatique), services suspendus avant paiement, centre de maintenance, marges par réseau, icônes du bas plus grandes

### Ce que j'ai vérifié d'abord (documentation officielle de MoreThanPanel)
- Une **seule adresse** (`https://morethanpanel.com/api/v2`), une clé `key` et une `action` : `services`, `add`, `status` (une commande, ou jusqu'à **100** d'un coup avec `orders`), `refill`, `refill_status`, `cancel`, `balance`. Le **drip-feed** existe (`runs`, `interval`).
- **Pas de webhook** : on ne peut que **demander** l'état des commandes. C'est donc le suivi automatique ci-dessous qui s'en charge, par lecture régulière.
- Aucune limite de requêtes publiée : l'application envoie les demandes **une par une** et lit les commandes **par groupes**.
- La liste complète des **valeurs de statut** n'est pas publiée. Seuls les statuts courants sont reconnus (Pending, Processing, In progress, Completed, Partial, Canceled). **Un statut inconnu ne déclenche jamais d'argent** : après 3 lectures identiques la commande passe « à vérifier ».
- L'API **ne vérifie pas les liens** : la validité du lien reste contrôlée côté application.

### Commande du client : protections (fichier `api/place-smm-order.js`, code dans `api/_lib/order-guard.js`)
- **Anti double-facturation** : la même commande (même client, même lien, même service, même quantité) reçue deux fois en moins de **45 secondes** (double clic, réseau lent) ne débite et n'envoie **qu'une fois** ; la deuxième réponse renvoie la première commande. Vérifié aussi pour deux envois simultanés.
- **Refus avant paiement** (rien n'est débité, rien n'est envoyé) si : le service est **suspendu**, les commandes sont **suspendues** (fonds du fournisseur épuisés), l'ID a **disparu** de la dernière liste du fournisseur, ou la commande serait **vendue à perte** (coût fournisseur de la dernière lecture supérieur au prix du client). Le client voit un message simple, **jamais** le nom du fournisseur, un ID ou un coût. En cas de doute (lecture impossible) la commande suit son cours normal.
- **Refus du fournisseur après paiement** (ex. « Incorrect service ID », « Not enough funds on balance ») : client **remboursé en entier**, revenu admin repris, verrou levé (il peut réessayer), journal, et le service est **suspendu pour les nouvelles commandes** (1 h pour un ID, 30 min pour les fonds), l'administrateur est prévenu **une seule fois**. Un simple « commande déjà en cours sur ce lien » rembourse le client mais **ne suspend rien**.
- **Réponse douteuse** (sans numéro de commande, illisible, panne réseau) : la commande passe **« à vérifier »**, le client reste débité, **aucun remboursement automatique** (on ne sait pas si le fournisseur l'a prise : risque de double remboursement).
- **Journal de chaque commande** (`order_events`) : créée, envoyée, refusée, à vérifier, terminée, remboursée… et **journal des protections** (`order_guard_log`) : refus avant paiement, suspensions, libérations.

### Suivi automatique des commandes (`api/_lib/order-sync.js`)
- Lit l'état des commandes « en cours » chez MoreThanPanel **par groupes de 100** (une seule demande), au plus toutes les 2 minutes, chaque commande au plus une fois par minute.
- **Terminée** → marquée terminée, client prévenu. **Annulée** → remboursement **complet**, **une seule fois**. **Partielle** → remboursement **au prorata** de la partie non livrée (prix × restant ÷ quantité, au centime), une seule fois. En cours → rien ne change.
- Statut inconnu 3 fois, ou commande introuvable chez le fournisseur 3 fois, ou réglage « Rembourser seul… » coupé, ou restant illisible → **« à vérifier »**, **aucun mouvement d'argent**, administrateur prévenu.
- Commande restée **« en attente » sans numéro fournisseur** plus de 10 minutes → « à vérifier » (jamais remboursée toute seule). Verrous anti-doublon de plus d'un jour supprimés.
- Les commandes du **panel** et de l'**API revendeur** ne sont **jamais** touchées par ce suivi. Un remboursement ne peut pas être fait deux fois (marqueurs `refunded` / `partialRefunded` écrits dans la même transaction que les écritures de solde).
- Se déclenche : tâche quotidienne (`/api/mtp-balance`, jusqu'à 100 commandes), passage du pilote (visite d'un client ou ouverture de l'admin, 40 commandes), et bouton « Relire l'état des commandes maintenant ».

### Centre de maintenance (Services & marges › **Maintenance**)
- Tableau de bord réel : liaison MoreThanPanel (active / injoignable / clé absente), solde, services en ordre, sans ID valide, à perte, en quarantaine ; **alertes** classées Grave / Attention / Info ; **quarantaine** avec bouton **Libérer** (un service, ou toutes les commandes) ; **services à corriger** avec « Voir le service » ; **réparations et remplacements automatiques** du pilote ; **commandes** (en cours, terminées, à vérifier avec la raison, remboursées, partielles) ; **bénéfices réels sur 30 jours** ; fournisseurs ; journal des protections.
- **Bénéfice réel** : seulement les commandes de service dont le **coût réel en dollars** est connu (relu chez le fournisseur). Les autres sont comptées à part, **rien n'est deviné**. Les commandes remboursées ne comptent pas ; une partielle compte pour ce qui a été livré.
- Le centre **ne modifie jamais** les commandes, soldes ou paiements, sauf les deux boutons ci-dessus (libérer, relire).

### Marges par réseau ou par service
- Dans *Pilote auto* : une marge **en pourcentage (5 à 90 %)** ou un **gain fixe (0,01 à 500 $ pour 1000)**, pour **tout un réseau** ou **un service précis** (le service passe avant le réseau, le réseau avant la marge générale). Enregistrement **refusé** si : doublon, réseau ou service inconnu, valeur hors limites, pourcentage inférieur à la marge minimale. Le pilote utilise ces règles quand il **relève** un prix trop bas (jamais il ne baisse un prix). Sans règle, le calcul est **identique** à avant.
- Nouveaux réglages (activés par défaut) : **Rembourser seul les commandes annulées ou partielles** et **Refuser les ventes à perte**.
- **Reddit 2875** (106,36 $ chez le fournisseur contre 6,00 $ vendus) : la hausse reste **à ta décision** (le pilote refuse une hausse de plus de 3 fois) ; en attendant, les **nouvelles** commandes sur ce service sont **refusées avant paiement** (aucune vente à perte). Les ID **2386, 2549, 2572** (introuvables) seront traités par le pilote après dépôt, quand il pourra les comparer à la vraie liste du fournisseur.

### Application des clients
- **Services disponibles** : en lecture en direct, un service ou une qualité **indisponible ou suspendu n'est plus montré** (avant : ligne grisée « Indisponible »). Un réseau sans aucun service disponible disparaît des puces. Si **toutes** les commandes sont suspendues : bandeau « Commandes momentanément suspendues pour vérification » et « Suspendu » à la place du bouton. Sans lecture en direct : repli sur les prix de l'application, annoncé, sans jamais écrire « Disponible ».
- **Barre du bas de l'accueil** : icônes **agrandies de façon modérée** (26 px, 24 px sur les très petits écrans), barre un peu plus haute, libellés toujours entiers en 8 langues (vérifié à 320, 360, 390 et 430 px).

### Ce qui n'est PAS fait (dit franchement)
- **Fournisseur de secours (bascule automatique)** : **non construit**. Il faut l'adresse API et la clé d'un **deuxième** panel réel ; je n'en invente pas. Chaque commande enregistre maintenant `provider: 'morethanpanel'`, ce qui prépare le terrain. Le centre de maintenance l'indique honnêtement (« non branché »).
- **Rien n'a pu être essayé contre le vrai MoreThanPanel** (pas de réseau dans mon environnement, aucun achat réel). Tout est testé avec un faux fournisseur et un faux Firestore. À la première vraie commande, surveille l'onglet **Maintenance** et le journal.
- La liste des **statuts** du fournisseur n'étant pas publiée, seuls les statuts courants déclenchent un remboursement. Les autres passent « à vérifier ».
- Entre deux visites, le suivi dépend de la **tâche quotidienne** (offre gratuite Vercel : une par jour), d'une ouverture de l'admin ou d'une visite d'un client.
- « Interface client inspirée de MoreThanPanel » : l'écran *Services disponibles* (v65) et les changements ci-dessus ; les autres écrans clients n'ont pas été refaits. Nouveaux textes en allemand, italien, portugais, espagnol, kiswahili : de ma main, à faire relire.
- Les règles de sécurité Firestore ne sont pas dans le dépôt : les nouvelles collections (`order_locks`, `order_events`, `order_guard_log`) ne sont écrites **que par le serveur**, mais vérifie qu'elles ne sont pas lisibles par les clients.

### Tests et vérifications
- Nouveaux : `order-guard` (9), `order-sync` (16), `maintenance-center` (8), `place-order` (18 : la vraie commande, de bout en bout, avec faux fournisseur), règles de marge et suspension dans `auto-pilot` (27 au total), `services-ui`, `service-manager` étendus. Suite complète : **1226 tests**, 0 échec ; construction et synchronisation du catalogue à jour.
- Vérifié dans un vrai navigateur (390 × 844) : onglet Maintenance (libérer, annuler, relire, vérifier), règles de marge (ajout, refus d'une valeur invalide, retrait, rien ne dépasse de l'écran), écran clients (service masqué, suspension générale, réseau sans service, repli, visiteur), barre du bas. Ce contrôle a trouvé un défaut dans ma nouvelle carte (menu des services vide) : corrigé et protégé par un test.
- Toujours exactement 12 fonctions dans `api/`. Cache du service worker inchangé (`coeurnohboost-v58`). Versions : `admin-pro.css?v=11`, `admin-services.js?v=4`, `services-live.js?v=20261231`. Après dépôt : rouvrir l'application 2 fois (la page admin aussi).

## Mise à jour v67 : forfaits et packs automatiques, réparation automatique de chaque service, couleurs propres à chaque service, fiches « Détails »

### 1. Forfaits et packs : livraison automatique (fichiers `api/_lib/composite-orders.js`, `api/place-smm-order.js`, `api/_lib/order-sync.js`)
- Un **forfait** ou un **pack** est une commande composée de plusieurs lignes (abonnés + j'aime + vues…). Le **serveur recalcule le prix** (jamais celui envoyé par l'écran), envoie **chaque ligne** au fournisseur et suit l'état **ligne par ligne**.
- **Deux liens** quand il le faut (un lien de profil et un lien de publication) : l'écran les demande, le serveur vérifie qu'ils sont présents.
- Le suivi automatique (tâche quotidienne, pilote, bouton admin) relit chaque ligne. Ligne **annulée** → remboursement de **cette ligne**, une seule fois. **Partielle** → remboursement **au prorata**. Réponse douteuse → la commande passe **« à vérifier »**, **aucun remboursement automatique**.
- **Automatiques** : forfaits dont toutes les lignes atteignent le minimum du fournisseur, packs **TikTok** et **Spotify**. **Restent manuels (dit franchement)** : 5 forfaits dont une ligne est **sous le minimum** du fournisseur, et les packs **YouTube, Facebook, Instagram, Twitch** (services sans ID vérifié pour toutes les lignes). Ils ne sont pas envoyés tout seuls : ils restent « à traiter » pour l'équipe.
- Centre de maintenance : carte des commandes composées et **3 nouvelles alertes**. Admin : le détail par ligne est visible dans les commandes.

### 2. Réparation automatique du panel (fichiers `api/_lib/auto-pilot.js`, `api/_lib/order-guard.js`)
- **Solde rétabli** : si le solde chez le fournisseur remonte (au moins 5 ou le seuil bas réglé), la **suspension générale** est **levée toute seule**, avec une note au journal. Les commandes reprennent.
- **ID refusé par le fournisseur** (« Incorrect service ID ») : après **30 minutes**, le pilote cherche un **remplaçant** avec les mêmes règles de score que pour un ID disparu, **jamais le même ID**. Les autres raisons de refus ne déclenchent **aucune** réparation. Si la réparation automatique est coupée : alerte manuelle.
- Le pilote **ne touche jamais** aux prix de vente, aux commandes ni aux soldes des clients.

### 3. Réparation automatique de chaque service du menu (NOUVEAU : `api/_lib/service-care.js`)
Lancé **chaque matin** par le ménage existant (`api/_lib/housekeeping.js`, tâche quotidienne `/api/run-scheduled-broadcasts`) : **aucune nouvelle fonction Vercel, aucune nouvelle tâche**.

| Service | Ce qui est automatique |
|---|---|
| Trouver un professionnel | Ferme les demandes **ouvertes sans activité depuis 60 jours** (jamais une demande mise en avant) et **prévient la personne** (elle peut republier). |
| Emploi / Immobilier | **Un seul rappel** à l'auteur : offre en ligne depuis 90 jours, annonce « disponible » depuis 120 jours. Rien n'est fermé à sa place. |
| Événements | **La veille**, un rappel à chaque détenteur de billet (une seule personne avec 3 billets = un seul rappel). Répare une **date de fin absente ou avant le début**. |
| Réservation | **La veille**, rappel au **client et au professionnel**. |
| Factures | L'émetteur est prévenu **le lendemain de l'échéance**, puis **7 jours plus tard**, si la facture n'est pas payée (payée, annulée ou à zéro : ignorée). |
| Achat de domaine | L'équipe est prévenue si une demande **payée attend depuis 24 h** (urgent après 72 h). Le propriétaire est prévenu **30 jours puis 7 jours** avant la fin. **L'achat chez le registraire reste fait par l'équipe.** |
| Concours, Académie, Boutique, Assistance, Portefeuille | **Signalés** à l'administrateur s'ils attendent trop longtemps (48 h, 24 h pour l'argent). La décision reste la tienne. |
| Site, Entreprises | Rappels de fin de Premium / Business Pro (existants) ; la fonction s'arrête d'elle-même à la date de fin. |
| Alertes | Comparées aux nouveaux produits **côté serveur** à chaque publication. |
| Voyages, Près de chez vous, Outils gratuits | **Rien à réparer côté serveur** : tout se passe dans le téléphone ou est affiché/masqué par son auteur. |

- **Règles de sécurité** (vérifiées par des tests qui lisent le code) : **aucun solde modifié, aucun crédit, aucun remboursement, aucune suppression, aucune commande touchée**. Les seules écritures : notifications, repères « déjà rappelé » (`care…`), une date de fin corrigée, et l'état « annulée » d'une vieille demande (repère `autoClosed` pour la retrouver).
- **Jamais de doublon** : le repère est posé **avant** la notification (au pire un rappel manque). **120 écritures au plus** par passage et **22 secondes** maximum (et jamais au-delà de la 38ᵉ seconde de la tâche quotidienne : le **filet de sécurité des recharges SasPay** passe après et garde son temps) : le reste est repris le lendemain. Chaque contrôle est **isolé** : une panne n'arrête pas les autres.
- **Résumé pour l'administrateur** : une seule notification, seulement pour ce qui attend **vraiment** ta décision ; pas de répétition si rien n'a changé, renvoyée après 72 h ou si la liste change.
- **Admin › Services & marges › Santé des services** : état de **chaque service en mots** (En ordre / À ta décision / Urgent / Contrôle en erreur), mode (Automatique, Semi-automatique, Dans le téléphone), ce qui a été réparé, boutons **« Vérifier sans rien changer »** et **« Vérifier et réparer maintenant »**, interrupteur des réparations, délais réglables de **30 à 365 jours**. Réglages : `app_config/service_care` ; dernier passage : `app_config/service_care_state`.

### 4. Couleur propre à chaque service (fichiers `pro.css`, `menu-pro.js`)
- **Demande de l'administrateur** : chaque écran prend la couleur de **son** service (Pro, Site, Entreprises, Factures, Domaines, Emploi, Académie, Immobilier, Voyages, Réservation, Près de chez vous, Événements, Concours, Alertes, Portefeuille, API, Réseau, Parrainage, Enregistrés et les 8 outils gratuits).
- Chaque couleur est la **version foncée** de l'icône du menu (même teinte, contraste **d'au moins 4,5 : 1** sur blanc et sur son fond teinté). Elle colore : pastille d'icône, barre sous le titre, cadre d'en-tête, onglet actif, boutons pleins, anneau de focus. **Pas de dégradé, pas d'emoji.** Mode sombre : variante dédiée.
- **Exception voulue à la règle de la Partie 10** : dans un écran de service, le **bleu nuit / bleu d'action** est remplacé par la couleur du service. Restent inchangés : la **Boutique** (sa palette bleu profond + ambre), les **fenêtres de paiement** (bleu d'action), les images et icônes envoyées par l'admin, les modèles du studio d'affiches.
- **Pour changer une couleur** : tableau `[data-svc="…"]{--svc:#…}` dans `pro.css` (bloc « v67 : CHAQUE SERVICE PREND SA COULEUR »). Le test `service-colors` vérifie la lisibilité et que chaque service du menu a sa couleur.
- **Harmonisation** : mêmes titres (1,5 rem), même bouton retour rond, mêmes onglets en pastilles, mêmes cartes (rayon 16), même bandeau d'en-tête (Académie, Concours, Crée ton site, **Boutique**, **centre de localisation**). Couleurs hors palette (`#1d4ed8`, `#12295f`) remplacées dans les écrans (`#1d4f91`, `#14263f`) ; restent volontairement : couleurs de contenu (fond de statut, accent des sites des clients, code QR, badge de fichier).

### 5. Fiches « Détails » des services (fichier `services-live.js`)
- Bouton **Détails** sur chaque carte de *Services disponibles* et lien **« Détails de ce service »** dans le formulaire de commande : ce que fait le service, **quel lien indiquer**, prix et quantités par qualité, **calculateur de prix** (prix réel du catalogue, aucune estimation ; message clair si la quantité est hors limites) et **ce qui se passe après la commande**.
- **Vérité sur le remboursement** : la fiche annonce « remboursée automatiquement » **seulement si le serveur le confirme** ; sinon « notre équipe la vérifie et te rembourse ».
- Accessible : dialogue modal, focus sur la croix, Échap, Tab circulaire, retour du focus. Aucune mention du fournisseur. 7 langues (lingála : français en repli).

### Ce qui n'est PAS fait (dit franchement)
- **Rien n'a pu être essayé contre le vrai MoreThanPanel** (pas de réseau dans mon environnement). Forfaits, packs, remboursements et réparations sont testés avec un faux fournisseur et un faux Firestore.
- **9 forfaits/packs restent manuels** (voir 1). **Fournisseur de secours (bascule)** : toujours non construit (il faut l'adresse et la clé d'un deuxième panel réel).
- Le **ménage par service n'a jamais tourné sur tes vraies données** : il est testé avec un faux Firestore. Les écrans de liste lisent peut-être plus de 200 documents par état : le contrôle note alors « liste tronquée » et reprend le lendemain. Une requête peut demander un **index Firestore** (le message d'erreur du contrôle l'indique dans la carte « Santé des services »).
- Les couleurs de service sont **vérifiées à l'écran sur les écrans d'entrée** (clair et sombre). Les **écrans internes avec de vraies données** (formulaires d'entreprise, détail d'un cours, détail d'une annonce, fiche d'un domaine acheté) reprennent les mêmes variables mais **n'ont pas été photographiés un par un**.
- Les écrans d'événements terminés disparaissent **de la liste** d'eux-mêmes (par la date) ; ils ne sont **pas** archivés en base (le statut « terminé » s'afficherait « annulé » chez leur auteur).
- Textes lingála et kiswahili de la v67 : **meilleur effort**, à faire relire par un locuteur.

### Tests et vérifications
- Nouveaux : `service-care` (19 : chaque règle, aucun argent touché, aucune suppression, isolation des pannes, limite d'écritures, interrupteur, écran admin), `service-colors` (7), `composite-orders` (18), `place-order` (30), `order-sync` (26), `auto-pilot` (31), `maintenance-center`, `services-ui`. Suite complète : **1299 tests, 0 échec**.
- Vérifié dans un vrai navigateur (390 × 844) : onglet Santé des services (18 contrôles : états en mots, dry-run, réparer, interrupteur, délais refusés hors 30–365, texte du serveur échappé), fiche Détails (27 contrôles : clavier, calculateur, commande, remboursement annoncé selon le serveur), en-têtes des services en clair et en sombre, en-têtes qui restent collés en haut.
- Toujours exactement 12 fonctions dans `api/`. Cache du service worker inchangé (`coeurnohboost-v58`). Versions : `admin-pro.css?v=12`, `admin-services.js?v=6`, `admin.js?v=20270101`, `services-live.js?v=20270102`. Après dépôt : rouvrir l'application 2 fois (page admin aussi).

## Partie 10 : Design System

Toutes les couleurs de l'application passent par des variables CSS (fichier `style.css`, bloc `:root`). Le mode clair et le mode sombre les redéfinissent : aucun texte ne peut se retrouver « blanc sur blanc ». Pour changer une couleur, on change la variable, jamais une valeur écrite en dur.

> **Exception v67 — couleur de service** : à l'intérieur d'un écran de service du menu (ou d'un outil gratuit), le bleu d'action et le bleu nuit ci-dessous sont remplacés par **la couleur foncée de ce service** (voir « Mise à jour v67 », §4). La Boutique et les fenêtres de paiement gardent leur palette.

### Palette officielle

| Rôle | Variable | Valeur | Où l'utiliser |
|---|---|---|---|
| **Bleu d'action** | `--action` | `#1d4f91` | **Rare** : boutons pleins principaux, liens, anneau de focus au clavier, moyen de paiement choisi. Nulle part ailleurs. |
| Bleu d'action (survol / appui) | `--action-hover` / `--action-press` | `#173f75` / `#12335e` | États du bouton principal. |
| **Ardoise** | `--slate` | `#28374f` | Icônes, flèches, avatars, boutons secondaires (lettres du logo). |
| **Bleu nuit** | `--night` | `#14263f` | Sélections, onglets actifs. |
| **Orange** | `--accent` | `#f39c1f` | Globe du logo, bouton « Vendre » de la boutique, barre du bas active. |
| Rouge (marque) | `--red` | `#d7263d` | « MULTI SERVICES » et alertes. |
| Texte | `--ink` / `--ink-2` / `--muted` | `#141a26` / `#38435a` / `#5d6779` | Titres, texte, texte discret. |
| Fonds | `--bg` / `--soft` / `--soft-2` | `#f2f3f5` / `#f3f5f9` / `#e8ecf3` | Page, cartes douces. |
| Traits | `--line` / `--line-2` | `#e2e6ee` / `#cfd6e2` | Bordures. |

### Typographie, formes, ombres

| Élément | Valeur | Remarque |
|---|---|---|
| Texte courant | `--font` : **CN Inter** (Inter hébergée avec l'application), puis polices du système | Poids 400, 500, 600, 700. Aucun chargement externe : affichage rapide et hors ligne. |
| Titres | `--font-head` : **CN Display** (Inter Display) | Poids 600 et 700. |
| Titres éditoriaux (guide, pages publiques) | `--font-title` : **CN Serif** | Usage limité. |
| Arrondi des cartes | `--radius` : 16 px | Boutons et champs un peu plus petits, même famille. |
| Ombres | `--shadow-sm`, `--shadow-md`, `--shadow-lg` | Sobres, jamais colorées. Plus profondes en mode sombre. |
| Teintes d'état | `--tint-blue`, `--tint-green`, `--tint-amber`, `--tint-red` (fond, texte, bordure) | Succès = vert, attention = ambre, erreur = rouge, information = ardoise. |

### Mode clair et mode sombre

Le mode sombre est défini dans `style.css` par `html[data-theme="dark"]` : il redéfinit les mêmes variables, sans toucher aux composants. Toute nouvelle couleur doit donc être **une variable avec sa version sombre**.

### Règles absolues

- **Pas de dégradés** : couleurs pleines.
- **Pas d'emoji dans l'interface** : on utilise des icônes SVG (trait de 2 px, extrémités arrondies, même famille partout). Les drapeaux de pays du sélecteur de langue sont les seules images de ce type.
- **Les icônes et images que tu envoies depuis l'admin ne sont jamais recolorées** : `admin-icons.js` et l'affichage de ces images ne se modifient pas.
- Un seul bleu d'action par écran pour le bouton principal ; le reste en ardoise.

### Composants

| Composant | Où c'est défini | Remarque |
|---|---|---|
| Boutons (`.btn`, `.btn-primary`, `.btn-outline`, `.btn-sm`) | `style.css`, `polish.css`, `admin-pro.css` | Un plein par zone d'action, les autres en contour ardoise. |
| Cartes (`.order-box`, `.admin-row`, `.adm-fin-card`) | `style.css`, `admin-pro.css` | Bord 1 px `--line`, coins arrondis. |
| Formulaires (`.field`, `.text-input`) | `style.css` | Libellé au-dessus, aide en gris. |
| Tableaux (`.adm-fin-table`) | `admin-pro.css` | Défilement horizontal sur petit écran, chiffres alignés à droite. |
| Barre du bas, menu, fenêtres | `menu-pro.css`, `menu-pro.js` | Onglet actif en bleu nuit, repère orange. |
| Notifications | `push-center.js`, `showToast` dans `script.js` | Messages courts en français simple. |

### Marque

- Nom : **COEURNOH UNIVERSE** (jamais un autre nom).
- Logo : `icon-512-v2.png` (l'icône de l'application) et les lettres du logo en ardoise avec le globe orange. Le logo existant est conservé tel quel.
- Ton des messages : tutoiement, phrases courtes, français simple.

### Accessibilité

- Anneau de focus visible au clavier en bleu d'action (`--action-ring`).
- Module `a11y-pro.js` : libellés des boutons, navigation au clavier, respect des préférences de mouvement réduit.
- Contrastes : texte `#141a26` sur fonds clairs ; les teintes d'état (succès, alerte, erreur) associent un fond doux à un texte foncé lisible.
