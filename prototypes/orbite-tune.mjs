// Balayage de réglages du modèle « Orbite ». node orbite-tune.mjs
import * as M from './orbite-model.mjs';
const { planet, stepVerlet, hookTo, touching, mkRng, STEP, TAU, CFG } = M;

function world(seed) {
  const rnd = mkRng(seed), bodies = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (i === 0 && j === 0) { bodies.unshift(planet(0, 0, 34)); continue; }
    const near = Math.abs(i) <= 1 && Math.abs(j) <= 1, u0 = rnd();
    const x = i * 800 + (rnd() - 0.5) * 400, y = j * 800 + (rnd() - 0.5) * 400;
    if (!near && u0 < 0.3) continue;
    const u = rnd(), r = u < 0.35 ? 14 + rnd() * 7 : u < 0.8 ? 26 + rnd() * 16 : 56 + rnd() * 20;
    bodies.push(planet(x, y, r));
  }
  return bodies;
}

function hookedSafety() {
  let crash = 0, far = 0, N = 1500; const rnd = mkRng(99);
  for (let i = 0; i < N; i++) {
    const bodies = world(1000 + i), b = bodies[0];
    const d = b.r + 14 + rnd() * 10 * b.r, a = rnd() * TAU, sp = rnd() * 700, va = rnd() * TAU;
    const s = { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, vx: Math.cos(va) * sp, vy: Math.sin(va) * sp, hook: null };
    hookTo(s, b); let maxD = 0;
    for (let t = 0; t < 6; t += STEP) {
      stepVerlet(s, bodies);
      maxD = Math.max(maxD, Math.hypot(s.x - b.x, s.y - b.y) / b.r);
      if (touching(s, bodies)) { crash++; break; }
    }
    if (maxD > 12) far++;
  }
  return { crash: (100 * crash / N).toFixed(1), loin: (100 * far / N).toFixed(1) };
}

function capture(v, mode) {
  let held = 0, N = 200, tBack = 0; const rnd = mkRng(v + 1);
  for (let i = 0; i < N; i++) {
    const p = planet(0, 0, 34), s = { x: -9 * p.r, y: (rnd() * 2 - 1) * 4 * p.r, vx: v, vy: 0, hook: null };
    let prev = 1e9, hooked = false;
    for (let t = 0; t < 8 && !hooked; t += STEP) {
      stepVerlet(s, [p]); const d = Math.hypot(s.x, s.y);
      if (mode === 'entrée' ? d < 5 * p.r : (d > prev && d < 5 * p.r)) { hookTo(s, p); hooked = true; }
      prev = d;
      if (touching(s, [p])) { hooked = 'crash'; break; }
    }
    if (hooked !== true) { if (hooked === 'crash') held += 0; continue; }
    let maxD = 0, back = null;
    for (let t = 0; t < 8; t += STEP) {
      stepVerlet(s, [p]); const d = Math.hypot(s.x, s.y); maxD = Math.max(maxD, d);
      if (back === null && d > 6 * p.r) back = -1;
      if (back === -1 && d < 5 * p.r) back = t;
    }
    if (maxD < 8 * p.r) held++;
  }
  return (100 * held / N).toFixed(0);
}

const CONFIGS = {
  'A  k sûr ≥1, glissade sur la planète saisie': { kMin: 1, tailDamp: 0, glideAll: false },
  'B  + glissade sur toutes les planètes': { kMin: 1, tailDamp: 0, glideAll: true },
  'C  + laisse amortie 2/s': { kMin: 1, tailDamp: 2, glideAll: true },
  'D  + laisse amortie 4/s': { kMin: 1, tailDamp: 4, glideAll: true },
  'E  + k ≥ 1,5': { kMin: 1.5, tailDamp: 4, glideAll: true },
  'F  laisse 8/s, k ≥ 1,5': { kMin: 1.5, tailDamp: 8, glideAll: true },
};
for (const [name, c] of Object.entries(CONFIGS)) {
  Object.assign(CFG, c);
  const sf = hookedSafety(), caps = [];
  for (const v of [200, 350, 500, 700]) caps.push(v + ':' + capture(v, 'entrée') + '/' + capture(v, 'périastre'));
  console.log(name.padEnd(48), 'crash accroché', sf.crash.padStart(5) + ' %', ' >12r', sf.loin.padStart(5) + ' %', ' capture entrée/périastre % →', caps.join('  '));
}
