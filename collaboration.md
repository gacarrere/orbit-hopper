# Orbite : rapport de collaboration (1er au 7 décembre 2026)

Ce document résume tout le travail fait ensemble : la mise en place du dépôt, la revue des idées, et surtout la conception de la gravité du jeu, devenu « Orbite ». Il doit permettre de reprendre sans rien perdre, même dans un nouvel environnement.

> **Passation (7 décembre)** : le travail le plus récent est sur la branche **`claude/magical-noether-ieb4zc`**, pas sur `main` ni `conception-orbite`. L'état de référence est **`prototypes/bac-a-sable.html`** (jouable, validé par l'utilisateur), vérifié par **`prototypes/bac-a-sable-banc.mjs`** (23/23). Lire d'abord la section 8 bis (jour 3 et suivants), puis la section 9. Les prototypes `orbite-jeu.html` (v2 « Fronde ») et antérieurs sont de l'historique.

---

## 1. Façon de travailler

- **Dépôt** : `github.com/gacarrere/orbit-hopper` (renommage en `orbite` accepté, pas encore fait).
- **Git** : Claude fait les commits, tu pousses toi-même. Le token Onyxia n'est pas le bon pour GitHub, donc on n'utilise pas d'authentification côté Claude.
- **Adresse des commits** : `358741826+gacarrere@users.noreply.github.com`, réglée en configuration locale du dépôt (`git config user.email`). Ton adresse professionnelle ne doit pas apparaître. **À refaire dans un nouveau clone.**
- **Ton des explications** : technique, précis, sans ton commercial ni « style IA ». Répondre d'abord à la question posée.
- **Profil** : peu d'expérience en programmation (un peu de Python) ; la difficulté est surtout la structure d'un programme.
- **Langage** : TypeScript (choix confirmé le 1er décembre, après discussion de Python/Pygame/pygbag).

---

## 2. Le dépôt et l'outillage (1er décembre)

### Ce qui existe
- Jeu web en **TypeScript strict + Vite 6 + Canvas 2D**, déployé sur GitHub Pages : https://gacarrere.github.io/orbit-hopper/
- Code organisé en couches : la logique (`src/rng.ts`, `physics.ts`, `level.ts`, `game.ts`) ne touche pas au DOM ; le rendu (`render.ts`) et l'entrée (`main.ts`) sont à part. C'est ce qui permet de tester la logique avec **Vitest** (`tests/`).
- **GitHub Actions** : `ci.yml` (vérifications) et `deploy.yml` (publication sur Pages). Dependabot activé.
- Cours sur le fonctionnement du code (artefact) : https://claude.ai/artifact/Lz48AaXdD1WT6z5zSHGNss

### Branches
| Branche | État |
|---|---|
| `main` | Jeu d'origine « Orbit Hopper » (montée verticale), poussé et déployé. |
| `outillage-lint-e2e` | ESLint + tests de bout en bout Playwright dans la CI. Poussée. **Résultat de la CI jamais vérifié.** Playwright n'a jamais tourné en local (installation des dépendances système via sudo refusée). |
| `conception-orbite` | Ce rapport + les prototypes de gravité des jours 1 et 2. Poussée. |
| `claude/magical-noether-ieb4zc` | Part de `conception-orbite` (+14 commits) : bac à sable de gravité (jours 3 à 7), banc, rapport à jour. **Branche de référence, jamais fusionnée.** |

---

## 3. Revue des propositions (1er décembre)

Faite dans un artefact commentable : https://claude.ai/artifact/BBHHDZQgjn6Vz33fNS5Rrz. Tes verdicts :

| Proposition | Verdict | Ton commentaire (résumé) |
|---|---|---|
| Particules et « +10 » à la capture | Oui | « Un jeu comme ça doit envoyer des doses de dopamine assez abusées : étincelles, paillettes, couleurs. » |
| Trait de visée | Oui | Va dans le sens d'une saturation visuelle (légère). |
| Combo | Oui | |
| Niveau du jour | Oui | |
| Vibration mobile, pause, délai avant relance | Oui | |
| ESLint, Playwright, mode hors ligne (PWA) | Oui | ESLint et Playwright faits. |
| Sons (Web Audio) | Plus tard | Bonne idée, pas urgent. |
| Planète instable | À discuter | Pas ce principe : **travailler la gravité elle-même**, aller beaucoup plus loin dans l'interaction des objets. |
| Trou noir | À discuter | « Je veux des vraies trajectoires. » |
| Saut parfait | À discuter | La précision doit être récompensée **par la planète et la gravité elles-mêmes**, pas par un bonus abstrait. |
| Planète mobile, astéroïdes, classement local | À discuter | |
| Graine dans l'URL | Non | |

**Principe qui en est sorti** : pas de carburant. Sans prise de risque, on ne gagne simplement pas de points.

---

## 4. Le concept « Orbite »

- Espace 2D ouvert, planètes **fixes**, vraie gravité en 1/r².
- **Appuyer** = s'accrocher à la planète la plus proche, où qu'on soit (pas de zone visible, pas de flottement). **Relâcher** = partir avec la vitesse qu'on a, dans la direction du mouvement.
- Les points viennent du risque : enchaîner les planètes, frôler, ramasser des étoiles, missions.
- Défaite : s'écraser (boucliers), ou trou noir (mortel).
- Ce que tu as aimé dès le début : **plonger près d'une planète pour accélérer puis lâcher** (« super satisfaisant »). C'est le cœur du jeu.

---

## 5. Historique des prototypes et de tes retours

### Jour 1 (1er décembre) : itérations rapides

| Version | Ce qui changeait | Ton retour |
|---|---|---|
| v1 | Zones d'accroche visibles | Planètes trop loin, impossible d'atteindre la deuxième. Plus de zones visibles, accroche partout. |
| v2 (`v2-accroche-partout.html`) | Accroche à la planète la plus proche | Orbites toutes rondes ; un peu facile. Demande : orbite qui dépend de l'angle d'arrivée. |
| v3/v4 (`v4-orbites-kepler.html`) | Vraies orbites de Kepler (ellipses) | « Ça commence à être sympa. » Mais accroché, on n'est pas assez attiré. |
| v4 corrigée | Plancher d'attraction | « Trop dur : soit je n'accélère pas, soit je fonce dans une planète sans rien pouvoir faire. » |
| v5 (`v5-accroche-protectrice.html`) | Accroche protectrice (glissade sur la surface), boucliers, accélération lente accrochée | « De pire en pire. Accroché à une planète je m'éloigne ?! » |

**Causes trouvées** :
- Accroche ×3 depuis une orbite circulaire : le point le plus proche tombe à d/(2k−1), sous la surface, donc crash inévitable.
- **Effet Stark** : avec des planètes fixes et une gravité à portée infinie, l'orbite de départ s'effondrait dans 28 mondes sur 30. D'où une **portée limitée** (5 → 9 rayons).
- v5 : l'accélération tangentielle augmente le moment cinétique, donc le rayon d'équilibre grandit et on part en spirale vers l'extérieur.

### Jour 2 (2 décembre) : étude mesurée

Ta demande : une vraie réflexion sur ce qui est jouable et agréable, pas « 10 tentatives qui échouent ». Claude a écrit un modèle physique partagé, un banc d'invariants et un **joueur automatique** (bot avec une erreur humaine de ±80 ms) pour comparer les règles avant de te montrer quoi que ce soit.

Document de conception (schémas, règles, mesures, plan) : https://claude.ai/artifact/UXsZnYTnbmyv5GEAxwFD3a (copie : `prototypes/orbite-conception.html`).

Tes décisions :
- **Pression de fond : onde de supernova** partie du départ, qu'il faut distancer.
- Renommage du dépôt : d'accord.
- Force de la « laisse » : à régler en jouant.

### Jour 2, soir : l'échec de la v1 jouable

Prototype jouable : https://claude.ai/artifact/Fh8LWqz45CsW6AyDwVUAoc

Ton retour : « Tellement chiant à jouer, on prend pas de vitesse, ou on tape la planète et on prend ENCORE MOINS de vitesse. Pas mieux et pas pire que ce que j'ai essayé hier. Injouable. »

**Diagnostic (vérifié par mesure)** :
- Le bot ne mesurait que « jamais bloqué » et « cible atteinte », **jamais la vitesse gagnée**.
- Les règles de sécurité mangeaient la vitesse : multiplicateur d'accroche calculé « sûr », plancher qui dépend de la vitesse, amortissement de la laisse.
- La caméra dézoomait en 1/v, ce qui annulait la vitesse perçue à l'écran.
- Mesure : plongée depuis le départ (185 px/s), puis 2 s après le lâcher, **118 à 182 px/s**, donc plus lent qu'au départ.

Tes choix (questionnaire) : accélération par **« Fronde »**, chocs en vol libre **« Glisser sans perte »**.

### Jour 2, nuit : v2 « Fronde » (version actuelle)

- **Fronde** : accroché, raser la planète (moins de 1,2 rayon au-dessus de la surface) remplit un arc vert autour du vaisseau. Au lâcher, on gagne jusqu'à **+300 px/s** × la charge. La charge se vide de moitié toutes les 0,6 s : il faut lâcher tôt.
- Plus de limite de rotation, accroche à pleine force (k = 2,5), laisse seulement au-delà de 8 rayons.
- Choc en vol libre : un bouclier perdu, **aucune perte de vitesse** (on glisse).
- Caméra : zoom = base × borner(√(350/v), 0,6 ; 1). Ça défile vraiment plus vite quand on va vite.
- Vitesse affichée sous le score ; la ligne pointillée tient compte de la fronde.
- Mesure : 2 s après le lâcher, **520 à 930 px/s** (contre 118–182 en v1).

**Ton verdict sur la v2 : pas encore donné.**

---

## 6. Modèle physique actuel (détail)

Source de référence : `prototypes/orbite-model.mjs` ; le jeu (`prototypes/orbite-jeu.html`) en contient une copie.

| Règle | Formule / valeur | Raison |
|---|---|---|
| Gravité libre | a = μ/r² | Vraies trajectoires (ta demande). |
| Masse des planètes | μ = 4π²(3r)³/T², T = 3 s | Densité constante : une orbite à 3 rayons dure 3 s quelle que soit la taille. Le jeu reste lisible. |
| Portée | Pleine jusqu'à 5r, s'éteint (smoothstep) jusqu'à 9r | Évite l'effet Stark (dérive des orbites). |
| Intégration | Verlet vitesse, pas de 1/240 s | Dérive d'énergie 0,53 % contre 24,4 % en Euler. |
| Accroche | Planète dont la **surface** est la plus proche, gravité × k (k = 2,5) | Pas de zone, ça accroche toujours. |
| Laisse | Au-delà de 8r : amortissement de la vitesse radiale sortante | Ne pas partir à l'infini en tenant. |
| Glissade | Toucher la surface accroché : la vitesse radiale devient tangentielle, énergie conservée | Pas de crash en tenant. |
| Fronde | Charge en rasant (< 1,2r de la surface), demi-vie 0,6 s, +300 px/s × charge au lâcher | Récompenser la plongée risquée. |
| Vitesse max | Plafond souple 1100 px/s | Garder le contrôle. |
| Ralenti | Échelle de temps = borner(π/ω ; 0,35 ; 1), lissée sur 0,15 s | Laisser le temps de viser quand on tourne vite. |
| Onde | Départ après 15 s, 45 px/s + 0,9 px/s² | Pression de fond. **Calée sur l'ancien rythme, sans doute trop lente maintenant.** |
| Monde | Cases de 800 px, difficulté par anneaux, départ toujours stable, étoiles sur les orbites (2,2 à 4 rayons) | |
| Score | Combo de planètes, frôlements, multiplicateur de vitesse v/200 borné à [1 ; 4] | |

Réglages par défaut du jeu : `{ k: 2.5, tailDamp: 8, tailFrom: 8, fronde: 300, frondeZone: 1.2, frondeHalf: 0.6, vmax: 1100, slow: true, wave: true }`. Ils sont enregistrés dans le navigateur (clé `orbite-cfg2`) et modifiables dans le menu Réglages.

---

## 7. Outils de mesure (dans `prototypes/`)

Tout se lance avec `node <fichier>` (Node 20+), sans dépendance.

| Fichier | Rôle |
|---|---|
| `orbite-model.mjs` | Modèle physique partagé (`CFG`, gravité, accroche, lâcher, fronde, intégrateurs). |
| `orbite-bench.mjs` | Invariants : dérive d'énergie, exactitude de la jauge, sécurité de l'accroche (4 000 tirages), départ stable. |
| `orbite-bot.mjs` | Joueur automatique : modes `targeted`, `outward`, `greedy`. |
| `orbite-ablation.mjs` | Compare 8 variantes de règles (résultats dans `abl2-*.json`). |
| `orbite-fronde.mjs` | Compare 5 réglages de fronde (`fr-*.json`). |
| `orbite-pace.mjs` | Vitesse de progression vers l'extérieur (sert à régler l'onde). |
| `orbite-tune.mjs` | Balayage des réglages de capture. |
| `orbite-figs.mjs` | Génère les données des schémas (`figs.json`). |
| `jeu-bench.mjs [fichier.html]` | **Le plus important** : exécute le vrai script du jeu avec un faux DOM. Vérifie le départ stable (200 mondes), tenir 8 s, plongée, onde, 600 images sans erreur, vitesse après lâcher, choc. |
| `orbite-jeu.html` | Jeu jouable v2 (ouvrir dans un navigateur). |
| `orbite-jeu-v1.html` | Sauvegarde de la v1 (pour comparer). |
| `v2-…`, `v4-…`, `v5-….html`, `bench.mjs`, `sim.mjs`, `dive.mjs`, `harness-game.js` | Prototypes et outils du jour 1. |

### Résultats de la v2 (`jeu-bench.mjs`)
- Départ stable : 100 mondes sur 100.
- Tenir 8 s : 0 choc, jamais au-delà de 8 rayons.
- Un joueur immobile est rattrapé par l'onde après 17,2 s.
- 600 images sans erreur, 1,32 ms par image.
- Plongée depuis le départ : 900 → 934 px/s (lâcher → 2 s après) au mieux, 443 → 525 au pire.
- Choc à 500 px/s : un bouclier perdu, vitesse conservée (667 px/s).

---

## 8. Leçons

1. **Mesurer ce que le joueur ressent** (vitesse gagnée, vitesse à l'écran, plaisir de la plongée), pas seulement la robustesse (« jamais bloqué »). C'est ce qui a raté en v1.
2. Chaque règle de sécurité a un coût : vérifier qu'elle ne mange pas la récompense.
3. La caméra fait partie du ressenti physique : un zoom qui compense la vitesse l'efface.
4. Ne rien montrer sans l'avoir passé au banc (`jeu-bench.mjs`) ; mais le banc ne remplace pas ton essai.
5. Des planètes fixes avec une gravité à portée infinie déstabilisent les orbites : garder la portée limitée.

---

## 8 bis. Jour 3 (3 décembre) : repartir d'une gravité cohérente

**Décision** : on arrête d'empiler des règles et on ne prévoit rien au-delà de la gravité (score, menace : peut-être jamais). Objectif unique : un système de gravité **cohérent et jouable**.

**Définition de « cohérent »** : chaque changement de vitesse s'explique par une seule loi physique, la même partout, et le joueur peut le prédire. La v2 n'y répond pas : fronde (vitesse ajoutée par une jauge), laisse (frein au-delà de 8 rayons), plafond à 1100 px/s, ralenti.

**Bac à sable** (`prototypes/bac-a-sable.html`, banc `prototypes/bac-a-sable-banc.mjs`) : planètes fixes, gravité 1/r² à portée limitée (même loi que la v2), pas de 1/480 s, pas de mort ni de score. Seule action : tenir, avec deux variantes à comparer :
- **Gravité renforcée** : la planète tenue attire k fois plus fort. Gain : v² = v0² + 2(k−1)μ(1/r_lâcher − 1/r_prise).
- **Corde** : une corde s'attache à la distance actuelle et un treuil la raccourcit ; le moment cinétique se conserve, donc v_rotation = v0 × L0/L.
- Contact : rebond élastique ou glissade (les deux gardent la norme de la vitesse).

**Banc (12/12 vérifications)** : énergie en vol libre conservée à 0,04 % près ; gain de la gravité renforcée conforme à la formule à 0,1–0,4 % ; corde conforme à la loi à 0,000 % ; trajectoire affichée = trajectoire réelle (écart 0 px) ; départ stable dans 100 mondes sur 100.

**Ressenti mesuré** (depuis l'orbite de départ, 188 px/s) : vitesse une fois sorti de l'attraction, au mieux 287 px/s (gravité ×2,5), 352 px/s (gravité ×2,5 et glissade), 237 px/s (corde). C'est ×1,3 à ×1,9, loin des 520–930 px/s de la v2 : sortir du puits de la planète coûte l'essentiel du gain. Les leviers cohérents sont k et le treuil, réglables dans le menu. Planètes atteignables en un saut : 22 à 25 (gravité), 11 (corde, mais 35 % des essais touchent une planète contre 24–28 %).

**Diagnostic (ton retour)** : le vrai problème de tous les essais, c'est qu'on n'arrive jamais à se mettre en orbite : soit on s'écrase, soit on ne s'accroche pas assez. Cause physique : arriver de loin, c'est avoir assez d'énergie pour repartir ; se mettre en orbite demande d'en perdre. La gravité renforcée ne fait rien perdre : sur des survols, 0 % d'orbite propre (k = 2,5), 55 % d'écrasés. La corde capture, mais tu juges qu'elle a le même problème.

**Orbite imposée (ta proposition, action par défaut)** : à l'appui, on calcule une orbite de Kepler (attraction k·μ) qui passe par la position actuelle, dans le sens de rotation actuel. Ronde si l'on arrive perpendiculairement, ovale si l'on arrive en biais, aplatissement e = |sin(angle d'arrivée)|, borné pour que le point le plus bas reste à 0,15 rayon au-dessus de la surface. On la suit exactement (solution analytique) jusqu'au lâcher. Taille au choix : distance actuelle (demi-grand axe = r) ou vitesse d'arrivée. Si l'orbite traverse une autre planète, elle se casse.
- Banc : position continue à l'appui (10⁻¹² px), trajectoire = ellipse calculée (10⁻¹³), jamais sous la surface, sens gardé (800 appuis).
- Survols : 0 écrasé après l'appui, mais 96 % d'orbites ovales (on arrive surtout en biais) ; point le plus éloigné médian 9,7 rayons (max 16,6) en mode distance, 20,7 (max 51) en mode vitesse.
- Depuis l'orbite de départ en mode distance : on passe de 188 à 298 px/s sur le cercle, 221 px/s une fois sorti. En mode vitesse, jusqu'à 368 px/s.
- Contrôle : 40 % des essais touchent une planète (mode distance), le meilleur score des quatre actions, mais 10 planètes atteignables seulement.

**Zones mortes (ton retour : « trop loin des planètes, je dérive »)** : mesuré, 60 % du monde était hors de portée de toute gravité (28 planètes seulement, écart 3R+9R' plus grand que la portée de 9 rayons), et 100 % des lâchers depuis le départ y finissaient en 1,2 s (médiane). Corrections :
- monde rempli jusqu'à saturation avec un écart réduit à 3R+6R' (9 rayons gardés autour de la planète de départ, dont l'orbite reste stable sans tenir) : environ 170 planètes, 0,2 à 0,5 % de zones hors de portée ;
- tenir accroche toujours la planète la plus proche, même hors de portée de sa gravité : on ne peut plus dériver sans recours ;
- grille spatiale : 10 s de jeu calculées en 24 ms, 60 i/s dans le navigateur.
- Résultat : 0 % des lâchers passent plus d'1 s hors de portée ; 96 % des sauts depuis le départ atteignent une planète en mode distance.

**Orbite + treuil (ta proposition : allonger la corde plutôt que multiplier les planètes, et accélérer quand elle raccourcit)** : action par défaut, monde aéré (28 planètes) par défaut.
- À l'appui : même forme d'orbite (ronde ou ovale selon la direction), qui passe par la position actuelle **sans changer la vitesse**. La corde accroche à toute distance.
- En tenant : le treuil divise la corde par deux toutes les 0,8 s (réglable). L'orbite rétrécit en gardant sa forme et le moment cinétique se conserve : vitesse × 2 quand la corde est 2 fois plus courte. Arrêt à l'orbite la plus serrée (1,6 rayon par défaut) ou quand le point bas d'un ovale atteint le plancher.
- Banc (20/20) : aucun saut de position ni de vitesse à l'appui (5·10⁻¹⁰), moment cinétique conservé (2·10⁻¹⁵), jamais sous la surface. Corrigé au passage : l'équation de Kepler divergeait pour les ovales très aplatis (saut de 570 px), touchant aussi l'orbite imposée.
- Gain selon la distance d'accroche (arrivée perpendiculaire à 150 px/s) : 3 rayons ×1,9 mais reste captif ; 5 rayons ×3,1, sortie 343 px/s ; 8 rayons ×5, sortie 679 px/s, 2,5 tours/s ; 20 rayons ×12,5, sortie 1 848 px/s, 6,2 tours/s.
- Problèmes mesurés : depuis l'orbite de départ, on ressort plus lent qu'on est arrivé (32 à 150 px/s contre 188), car l'orbite ignore la gravité réelle et le lâcher se fait au fond du puits. Les ovales s'arrêtent vite de rétrécir. Dans le monde aéré, seulement 15 % des sauts depuis le départ atteignent une planète, et 70 % passent plus d'1 s hors de toute gravité (on peut se raccrocher, mais de loin).

**Ton retour** : « j'aime bien, mais BEAUCOUP TROP de vitesse et les orbites changent trop vite ; j'aime l'idée d'orbites un peu fixes ».

**Orbite + treuil, version « orbite de croisière »** (remplace la précédente) :
- Piège évité : arrêter simplement la corde plus loin rendait les planètes impossibles à quitter (depuis le départ, 188 px/s alors qu'il en faut environ 266 pour s'échapper).
- Chaque planète a une orbite de croisière (3 rayons, réglable) et une vitesse de croisière fixée par son attraction ×k (k = 2,5), toujours supérieure à la vitesse d'échappement : un lâcher fait toujours repartir.
- À l'appui, rien ne saute. En tenant, la corde amène l'orbite à la taille de croisière (au plus 200 px/s, puis en ralentissant), et la vitesse passe progressivement à celle de croisière. Ensuite l'orbite ne bouge plus.
- Mesures : environ 0,5 tour/s sur toutes les planètes (contre jusqu'à 6,2) ; vitesse de croisière 179 px/s (petites planètes), 298 (moyennes), 475 (grosses) ; sortie 132 à 402 px/s. Banc 20/20.

**À juger en jouant** : est-ce que les orbites fixes et la vitesse sont au bon niveau, et faut-il garder le monde aéré (42 % des sauts depuis le départ atteignent une planète, contre 96 % en dense) ?

**Retour en arrière (ton verdict)** : la version « orbite imposée, monde de 28 planètes » (commit `2892aab`) était « trop bien » ; tout ce qui a suivi (monde dense, corde à toute distance, treuil) a fait régresser. Le bac à sable est revenu à cette version, avec une seule retouche sans effet sur le jeu : la résolution de Kepler robuste. Les versions suivantes restent dans l'historique git (`8a47411`, `25a0f71`, `469b99e`, `6ed86a5`).

**Zones mortes, un seul changement (ton choix : « change la taille de la corde »)** : la portée de l'accroche passe de 9 à 20 rayons (curseur de 9 à 30), la gravité garde sa portée de 9 rayons, rien d'autre ne change. Zones où l'on ne peut rien accrocher : 4 à 6 % (contre 59 à 61 %). Contrepartie : accrocher au bord donne une grande orbite (600 px de rayon pour une planète moyenne). Banc 17/17.

**S'accrocher ralentissait (ton retour : « c'est l'inverse qu'on veut »)** : à l'appui, l'orbite imposait sa propre vitesse, √(kμ/r), qui baisse avec la distance (298 px/s à 3 rayons, 172 à 9, 115 à 20 pour une planète moyenne). Avec la corde à 20 rayons, 70 % des accroches ralentissaient. Correction, seul changement : si l'on va déjà plus vite que l'orbite, l'orbite prend notre vitesse (même forme, même taille, rythme plus rapide). 0 ralentissement sur 864 appuis ; on repart toujours au lâcher. Banc 18/18.

**Version de référence (ton verdict : « super, j'aime beaucoup beaucoup »)** : commit `c0cce96`. Orbite imposée en mode distance, attraction ×2,5, corde à 20 rayons, s'accrocher ne ralentit jamais, monde de 28 planètes. Tout changement futur se compare à cette version, un seul réglage à la fois.

**Planète cible (ta demande : « vas-y pour la planète cible »)** : seul ajout par rapport à `c0cce96`, sans score ni chrono. Une planète entourée d'un anneau jaune ; on l'atteint en s'y accrochant. Elle est tirée entre 1 000 et 1 600 px de la planète d'où l'on part (les voisines sont à ~620 px, donc 2 à 3 voisines plus loin), jamais une planète déjà atteinte. Une flèche jaune au bord de l'écran indique sa direction et sa distance quand elle est hors champ. Le message donne le nombre de sauts. La physique est inchangée.
Mesure au banc avec un joueur « idéal » (il essaie tous les instants de lâcher, au pas de 40 ms) : 12 cibles atteintes sur 12, médiane 2 sauts, maximum 4. Fenêtre du bon moment pour lâcher : médiane 280 ms, un quart des sauts sous 80 ms, trois quarts sous 600 ms. C'est le chiffre à surveiller : sous ~150 ms, viser devient de la chance. Le banc prend maintenant ~4 min. Banc 19/19.

**Orbites longues (ton retour : « quand je suis loin sur une orbite ovale, c'est loooong » ; tu as refusé de plafonner la durée du tour)** : seul changement, réglage « Ralentissement au loin » (s, de 0 à 100 %, défaut 50 %). Le chemin reste exactement le même ovale ; la vitesse le long de l'ovale vaut v_accroche × (v_Kepler / v_accroche)^s. À 100 %, c'est Kepler pur (version `c0cce96`) ; à 0 %, vitesse constante. La vitesse au moment de l'accroche ne change pas.
Mesures (planète de rayon 30, accroche à 190 px/s, arrivée à 45°) : au point lointain, 79 px/s à 100 %, 122 à 50 %, 190 à 0 %. Moitié lointaine d'une accroche à 20 rayons : 14,4 s → 11,0 s → 8,5 s. Mais le tour complet ne baisse que de 19,8 s à 17,7 s puis 17,1 s : **l'essentiel de la longueur vient de la taille de l'orbite** (une orbite ronde à 20 rayons fait 3 800 px de tour, soit 19,8 s à 190 px/s), pas du ralentissement. Effet de bord mesuré par le joueur idéal : la fenêtre du bon moment pour lâcher double (médiane 280 → 560 ms, premier quart 80 → 200 ms), sauts par cible médiane 2, max 5 (contre 4). Banc 21/21.

**Monde sans bord (ton retour : « je sors de tout univers habité »)** : la cause était double, un monde fini (28 planètes dans un disque de 2 400 px) et une cible qui, ne revenant jamais sur une planète atteinte, partait vers le bord.
Première version (`eb76569`), **erreur de ma part** : une planète par case de 800 px. Espacement garanti, mais une grille à peine déguisée, monde prévisible et identique d'un saut à l'autre (ton verdict : « t'as abusé »). J'avais optimisé ce que je mesurais (espacement, zones mortes, cible) en oubliant la variété.
Version actuelle, sans grille : chaque zone de 1 000 px tire 5 candidates au hasard (position, rayon de 18 à 48, « besoin d'espace » de 1 à 1,65) ; une candidate est gardée si aucune candidate gardée plus prioritaire n'est trop proche (tirage séquentiel au hasard, résultat indépendant de l'ordre d'exploration). Trop proche = moins que l'écart qui garde l'orbite à 3 rayons stable, multiplié par le besoin d'espace, ce qui crée amas et trouées. Seules les zones à 2 cases du joueur sont actives (~45 planètes).
Mesures : densité 1,48 planète par million de px² (ancien monde 1,55) ; 0 paire trop proche sur 11 430 ; plus proche voisine min 311, quart 529, médiane 600, trois quarts 693, max 1 030 px (grille : 451 / 698 / 894, ancien monde 436 / 619 / 722) ; zones mortes de l'accroche 3 % ; 180 cibles sur 180 dans la fourchette jusqu'à 14 500 px du départ ; joueur idéal 12/12, médiane 2 sauts, max 4, fenêtre de lâcher médiane 680 ms ; depuis le départ, 10 planètes atteignables en un saut. Banc 23/23.

**Pourquoi on gagne parfois beaucoup de vitesse et parfois on rame** (mesures, planète de rayon 30, accroche à 190 px/s, ralentissement au loin 50 %) : on repart avec la vitesse du moment du lâcher, moins ce que coûte la sortie du puits de la vraie planète (qui attire 2,5 fois moins que l'orbite imposée). Accroche loin et en biais, lâcher au point proche de l'ovale : 190 → 279 px/s une fois sorti (×1,47 ; à 400 px/s à l'arrivée, 586). Lâcher au point lointain : 190 → 122 (×0,64). Orbite ronde loin de la planète (10 rayons et plus) : 190 → 190, rien. Lâcher trop près de la surface (1,3 rayon) : 392 sur l'orbite mais 127 une fois sorti, la remontée mange tout. Gains et pertes se multiplient d'un saut à l'autre : deux bons sauts font ×2,2, deux mauvais ×0,4.

## 9. Ce qui reste à faire

### État au 7 décembre (bac à sable, `prototypes/bac-a-sable.html`)
- Tenir = orbite imposée (ellipse de Kepler qui passe par la position, forme selon l'angle d'arrivée), attraction ×2,5, accroche jusqu'à 20 rayons, s'accrocher ne ralentit jamais, « ralentissement au loin » à 50 %.
- Planète cible (anneau jaune, flèche hors écran), à 1 000–1 600 px de la précédente ; pas de score, pas de chrono, pas de menace (choix de l'utilisateur : le score est peut-être hors sujet pour toujours).
- Monde sans bord, sans grille (tirage séquentiel au hasard par zones de 1 000 px).
- Verdict de l'utilisateur : « carrément jouable ».

### Questions ouvertes, à traiter une par une (règle de l'utilisateur : un seul changement à la fois, comparé à l'état précédent)
1. **Vitesse ressentie comme aléatoire** : on gagne (×1,47) en lâchant au point proche d'un ovale, on perd (×0,64) au point lointain, et les facteurs se multiplient d'un saut à l'autre. Rien n'indique au joueur le bon moment. Piste non validée : un repère visuel du point proche.
2. **Orbites longues** : l'essentiel de la durée vient de la taille de l'orbite (accroche à 20 rayons : tour de 17 à 20 s), pas seulement du ralentissement au loin. L'utilisateur a **refusé** le plafonnement de la durée du tour.
3. 96 % des orbites sont ovales ; fréquence des orbites cassées (qui traversent une autre planète) jamais mesurée.
4. Le banc prend ~4 min (joueur idéal) : à accélérer si on l'utilise souvent.

### Ensuite (seulement quand le contrôle est jugé bon)
- Porter la physique du bac à sable dans `src/` (TypeScript) avec des tests Vitest qui reprennent ceux du banc, remplacer l'ancien jeu sur GitHub Pages, fusionner `outillage-lint-e2e` (CI jamais vérifiée).
- Score, menace, habillage : hors plan pour l'instant.

### Dépôt
- Le dépôt change d'organisation (annoncé le 7 décembre) : mettre à jour les URL de la section 11.
- Bug connu non corrigé dans `prototypes/orbite-jeu.html` : les calques `.ov` / `.set` écrasent l'attribut `hidden` (corrigé dans le bac à sable par `[hidden]{display:none!important}`).

---

## 10. Liens

| Quoi | Lien |
|---|---|
| Jeu en ligne (ancien concept) | https://gacarrere.github.io/orbit-hopper/ |
| **Bac à sable de gravité (état de référence)** | https://claude.ai/artifact/XLYiML8ZTeZBZ2c9qhBf5m |
| Prototype jouable Orbite v2 (historique) | https://claude.ai/artifact/Fh8LWqz45CsW6AyDwVUAoc |
| Document de conception de la gravité | https://claude.ai/artifact/UXsZnYTnbmyv5GEAxwFD3a |
| Prototype v5 (jour 1) | https://claude.ai/artifact/MQs5s944Ew7kEoEMCCmQcK |
| Revue des propositions (tes avis) | https://claude.ai/artifact/BBHHDZQgjn6Vz33fNS5Rrz |
| Cours sur le code | https://claude.ai/artifact/Lz48AaXdD1WT6z5zSHGNss |

Les artefacts restent accessibles depuis claude.ai, même après la fermeture de cet environnement.

---

## 11. Reprendre dans un nouvel environnement

```bash
git clone https://github.com/gacarrere/orbit-hopper.git   # adresse à changer après le transfert d'organisation
cd orbit-hopper
git config user.email "358741826+gacarrere@users.noreply.github.com"
git switch claude/magical-noether-ieb4zc
npm ci
npm test                                     # tests Vitest de l'ancien jeu (src/)
node prototypes/bac-a-sable-banc.mjs         # banc du bac à sable, ~4 min, doit afficher 23 OK
```

Pour jouer au bac à sable en local : ouvrir `prototypes/bac-a-sable.html` dans un navigateur (aucune dépendance).
La physique est entre les marqueurs `// <physique>` et `// </physique>` du fichier HTML, sans accès au DOM : le banc l'extrait et l'exécute dans Node.
