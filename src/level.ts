import type { Planet, Vec } from './physics';
import { range, type Rng } from './rng';

export const WORLD_WIDTH = 480;
export const WORLD_HEIGHT = 800;

/** Écart horizontal maximal entre deux planètes pour que le saut reste faisable. */
export const MAX_HORIZONTAL_GAP = 240;

export function firstPlanet(): Planet {
  return {
    x: WORLD_WIDTH / 2,
    y: 0,
    radius: 22,
    orbitRadius: 70,
    angularSpeed: 1.6,
    hue: 200,
  };
}

/**
 * Génère la planète suivante, au-dessus de `prev` (l'axe y pointe vers le bas,
 * donc « au-dessus » veut dire y plus petit). La difficulté monte avec `index` :
 * les orbites rétrécissent et la rotation accélère.
 */
export function nextPlanet(rng: Rng, prev: Planet, index: number): Planet {
  const difficulty = Math.min(index / 30, 1);
  const orbitRadius = range(rng, 72, 58) - difficulty * 12;
  const margin = orbitRadius + 16;
  const minX = Math.max(margin, prev.x - MAX_HORIZONTAL_GAP);
  const maxX = Math.min(WORLD_WIDTH - margin, prev.x + MAX_HORIZONTAL_GAP);
  const speed = (1.6 + difficulty * 1.4) * range(rng, 0.9, 1.15);
  return {
    x: range(rng, minX, maxX),
    y: prev.y - range(rng, 200, 250) - difficulty * 30,
    radius: range(rng, 14, 26),
    orbitRadius,
    angularSpeed: rng() < 0.5 ? speed : -speed,
    hue: Math.floor(range(rng, 0, 360)),
  };
}

/** Étoile bonus entre deux planètes (ou null). */
export function starBetween(rng: Rng, a: Planet, b: Planet): Vec | null {
  if (rng() > 0.6) return null;
  return {
    x: (a.x + b.x) / 2 + range(rng, -40, 40),
    y: (a.y + b.y) / 2 + range(rng, -20, 20),
  };
}
