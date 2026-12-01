import { describe, expect, it } from 'vitest';
import { firstPlanet, nextPlanet, WORLD_WIDTH } from '../src/level';
import { distance, launchVelocity, orbitPosition, type Planet } from '../src/physics';
import { createRng } from '../src/rng';
import { LAUNCH_SPEED, MAX_FLIGHT_TIME } from '../src/game';

function generate(seed: number, count: number): Planet[] {
  const rng = createRng(seed);
  const planets = [firstPlanet()];
  for (let i = 1; i < count; i++) planets.push(nextPlanet(rng, planets[i - 1], i));
  return planets;
}

/** Existe-t-il un angle de lancement depuis `a` qui fait entrer dans l'orbite de `b` ? */
function isReachable(a: Planet, b: Planet): boolean {
  for (let k = 0; k < 360; k++) {
    const angle = (k / 360) * Math.PI * 2;
    let pos = orbitPosition(a, angle);
    const v = launchVelocity(a, angle, LAUNCH_SPEED);
    for (let t = 0; t < MAX_FLIGHT_TIME; t += 1 / 120) {
      pos = { x: pos.x + v.x / 120, y: pos.y + v.y / 120 };
      if (pos.x < -40 || pos.x > WORLD_WIDTH + 40) break;
      if (distance(pos, b) <= b.orbitRadius) return true;
    }
  }
  return false;
}

describe('génération de niveau', () => {
  it('est reproductible avec une graine', () => {
    expect(generate(99, 20)).toEqual(generate(99, 20));
  });

  it('empile les planètes vers le haut, dans l’écran', () => {
    const planets = generate(5, 100);
    for (let i = 1; i < planets.length; i++) {
      const p = planets[i];
      expect(p.y).toBeLessThan(planets[i - 1].y);
      expect(p.x - p.orbitRadius).toBeGreaterThanOrEqual(0);
      expect(p.x + p.orbitRadius).toBeLessThanOrEqual(WORLD_WIDTH);
    }
  });

  it('les orbites ne se chevauchent pas', () => {
    const planets = generate(11, 100);
    for (let i = 1; i < planets.length; i++) {
      const [a, b] = [planets[i - 1], planets[i]];
      expect(distance(a, b)).toBeGreaterThan(a.orbitRadius + b.orbitRadius);
    }
  });

  it('chaque saut est faisable', () => {
    for (const seed of [1, 2, 3, 42, 2026]) {
      const planets = generate(seed, 60);
      for (let i = 1; i < planets.length; i++) {
        expect(isReachable(planets[i - 1], planets[i]), `graine ${seed}, saut ${i}`).toBe(true);
      }
    }
  });

  it('accélère la rotation avec la progression', () => {
    const planets = generate(8, 60);
    const avg = (ps: Planet[]) => ps.reduce((s, p) => s + Math.abs(p.angularSpeed), 0) / ps.length;
    expect(avg(planets.slice(40))).toBeGreaterThan(avg(planets.slice(1, 10)));
  });
});
