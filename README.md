# 🪐 Orbit Hopper

[![CI](https://github.com/gacarrere/orbit-hopper/actions/workflows/ci.yml/badge.svg)](https://github.com/gacarrere/orbit-hopper/actions/workflows/ci.yml)
[![Deploy](https://github.com/gacarrere/orbit-hopper/actions/workflows/deploy.yml/badge.svg)](https://github.com/gacarrere/orbit-hopper/actions/workflows/deploy.yml)

Un petit jeu web original, et surtout une **preuve de concept (POC)** d'une chaîne
complète : de l'idée au code, aux tests, puis au déploiement continu sur GitHub Pages.

**Jouer :** https://gacarrere.github.io/orbit-hopper/

## Le jeu

Vous tournez autour d'une planète. Un **clic**, un **toucher** ou **Espace** vous lance
en ligne droite, tangente à votre orbite. Entrez dans l'orbite (cercle pointillé) d'une
autre planète pour vous y accrocher.

- +10 points par nouvelle planète atteinte, +5 par étoile ramassée
- 3 vies. Sortir de l'écran ou dériver trop longtemps coûte une vie
- Plus vous montez, plus les planètes tournent vite et plus leurs orbites rétrécissent
- Le record est conservé dans le navigateur

## La chaîne de la POC

```mermaid
flowchart LR
  dev[Code local<br/>npm run dev] --> push[git push]
  push --> pr{Branche ?}
  pr -- feature / PR --> ci[CI : typecheck + tests + build]
  pr -- main --> deploy[Deploy : typecheck + tests + build]
  deploy --> pages[GitHub Pages<br/>jeu en ligne]
  dependabot[Dependabot] -. PR de mises à jour .-> ci
```

| Étape | Outil | Fichier |
|---|---|---|
| Langage et typage | TypeScript (strict) | `tsconfig.json` |
| Build et serveur de dev | Vite | `vite.config.ts` |
| Tests unitaires | Vitest | `tests/` |
| Intégration continue | GitHub Actions | `.github/workflows/ci.yml` |
| Déploiement continu | GitHub Actions + Pages | `.github/workflows/deploy.yml` |
| Mises à jour des dépendances | Dependabot | `.github/dependabot.yml` |

## Architecture

```
src/
  rng.ts      générateur pseudo-aléatoire à graine (niveaux reproductibles)
  physics.ts  orbites, vitesse de lancement, capture (fonctions pures)
  level.ts    génération procédurale des planètes et des étoiles
  game.ts     état et règles du jeu, sans aucune dépendance au DOM
  render.ts   dessin sur canvas 2D
  main.ts     boucle de jeu, entrées clavier et tactiles, record
tests/        tests de la physique, de la génération et des règles
```

La logique (`game.ts`, `level.ts`, `physics.ts`) est séparée du rendu, donc elle se
teste sans navigateur. Un test vérifie par exemple que **chaque saut généré est
faisable** : pour chaque paire de planètes, il simule tous les angles de lancement.

## Démarrer en local

Prérequis : Node.js 20 ou plus.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests unitaires
npm run ci         # ce que fait la CI : typecheck + tests + build
npm run preview    # sert le build de production
```

## Déployer votre propre copie

1. Créez un dépôt vide sur GitHub, puis poussez ce code sur la branche `main`.
2. Dans **Settings → Pages**, choisissez la source **GitHub Actions**.
3. Chaque push sur `main` lance le workflow **Deploy**. L'URL publique s'affiche dans
   l'onglet *Actions* et dans l'environnement `github-pages`.

Le build utilise des chemins relatifs (`base: './'`), donc il marche quel que soit le
nom du dépôt.

## Réutiliser ce squelette pour un autre projet

Remplacez le contenu de `src/` et `tests/`. La CI, le déploiement et Dependabot restent
valables pour tout front-end statique construit avec Vite (React, Vue, Svelte, jeu canvas…).

## Licence

MIT
