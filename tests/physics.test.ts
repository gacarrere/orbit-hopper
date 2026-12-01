import { describe, expect, it } from 'vitest';
import { angleFrom, isInsideOrbit, launchVelocity, orbitPosition, type Planet } from '../src/physics';
import { createRng } from '../src/rng';

const planet: Planet = { x: 100, y: 100, radius: 20, orbitRadius: 50, angularSpeed: 2, hue: 0 };

describe('rng', () => {
  it('est déterministe pour une même graine', () => {
    const a = createRng(123);
    const b = createRng(123);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('produit des valeurs dans [0, 1)', () => {
    const r = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('physique', () => {
  it('place le joueur sur l’orbite', () => {
    const pos = orbitPosition(planet, 0);
    expect(pos).toEqual({ x: 150, y: 100 });
    expect(angleFrom(planet, pos)).toBeCloseTo(0);
  });

  it('lance tangentiellement à l’orbite, dans le sens de rotation', () => {
    for (const angle of [0, 1, 2.5, -2]) {
      const pos = orbitPosition(planet, angle);
      const v = launchVelocity(planet, angle, 400);
      const radial = { x: pos.x - planet.x, y: pos.y - planet.y };
      expect(radial.x * v.x + radial.y * v.y).toBeCloseTo(0, 6); // perpendiculaire
      expect(Math.hypot(v.x, v.y)).toBeCloseTo(400);
      // Même sens que le mouvement orbital : la position un instant après.
      const ahead = orbitPosition(planet, angle + planet.angularSpeed * 1e-3);
      expect((ahead.x - pos.x) * v.x + (ahead.y - pos.y) * v.y).toBeGreaterThan(0);
    }
  });

  it('inverse le sens pour une rotation négative', () => {
    const reversed = { ...planet, angularSpeed: -2 };
    const v1 = launchVelocity(planet, 0, 1);
    const v2 = launchVelocity(reversed, 0, 1);
    expect(v2.y).toBeCloseTo(-v1.y);
  });

  it('détecte l’entrée dans le champ de capture', () => {
    expect(isInsideOrbit({ x: 140, y: 100 }, planet)).toBe(true);
    expect(isInsideOrbit({ x: 151, y: 100 }, planet)).toBe(false);
  });
});
