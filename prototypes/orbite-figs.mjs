// Données des figures de l'artefact (trajectoires réelles du modèle retenu). node orbite-figs.mjs > figs.json
import * as M from './orbite-model.mjs';
const { planet, stepVerlet, hookTo, release, STEP, CFG, PR, gauge, energy } = M;
Object.assign(CFG, { law: 'kepler', kMin: 1.5, kMax: 2.5, tailDamp: 8, glideAll: true, omegaMax: 2 * Math.PI });
const R = (v) => Math.round(v);
const out = {};
// Scène : planète A au centre, voisines B et C.
const A = planet(0, 0, 34), B = planet(620, -260, 28), Cc = planet(-420, 430, 22), D = planet(560, 380, 18);
const bodies = [A, B, Cc, D];
out.bodies = bodies.map((b) => ({ x: b.x, y: b.y, r: b.r }));
const arrive = () => ({ x: -700, y: -190, vx: 290, vy: 30, hook: null });
// 1. arrivée libre (sans tenir)
{
  const s = arrive(), path = [];
  for (let t = 0; t < 5; t += STEP) { stepVerlet(s, bodies); if (Math.round(t / STEP) % 6 === 0) path.push([R(s.x), R(s.y)]); if (Math.hypot(s.x, s.y) < A.r + PR) { path.push('crash'); break; } if (Math.abs(s.x) > 1100 || Math.abs(s.y) > 900) break; }
  out.free = path;
}
// 2. on tient dès l'entrée (5 r), puis lâcher à différents instants
{
  const s = arrive();
  while (Math.hypot(s.x, s.y) > A.rt) stepVerlet(s, bodies);
  out.hookPoint = [R(s.x), R(s.y)];
  const e0 = energy(s, bodies);
  hookTo(s, A); out.k = +s.hook.k.toFixed(2);
  const held = [], fans = [];
  for (let t = 0, i = 0; t <= 4.0001; t += STEP, i++) {
    if (i % 6 === 0) held.push([R(s.x), R(s.y), R(gauge(s)), R(Math.hypot(s.vx, s.vy))]);
    if (i % 36 === 0 && t > 0.1) {
      const c = { x: s.x, y: s.y, vx: s.vx, vy: s.vy, hook: null }, p = [[R(c.x), R(c.y)]];
      let end = 'retombe';
      for (let u = 0; u < 3; u += STEP) {
        stepVerlet(c, bodies);
        if (Math.round(u / STEP) % 6 === 0) p.push([R(c.x), R(c.y)]);
        const hit = bodies.find((b) => Math.hypot(c.x - b.x, c.y - b.y) < b.r + PR);
        if (hit) { end = 'crash'; break; }
        let nb = null, nd = Infinity; for (const b of bodies) { const dd = Math.hypot(c.x - b.x, c.y - b.y) - b.r; if (dd < nd) { nd = dd; nb = b; } }
        if (nb !== A) { end = 'vers ' + 'ABCD'[bodies.indexOf(nb)]; break; }
        if (Math.abs(c.x) > 1100 || Math.abs(c.y) > 900) break;
      }
      const g = gauge(s);
      fans.push({ t: +t.toFixed(2), path: p, end, v: R(Math.hypot(s.vx, s.vy)), vOut: R(Math.sqrt(Math.max(0, 2 * (energy(s, bodies) - e0) + 290 * 290 + 900))), gain: R(g) });
    }
    stepVerlet(s, bodies);
  }
  out.held = held; out.fans = fans;
}
// 3. distance au centre pendant 8 s d'accroche depuis l'orbite circulaire à 4 r : modèle retenu
{
  const p = planet(0, 0, 34), s = { x: 0, y: -4 * p.r, vx: Math.sqrt(p.mu / (4 * p.r)), vy: 0, hook: null };
  hookTo(s, p); const ser = [], path = [];
  for (let t = 0, i = 0; t < 8; t += STEP, i++) { stepVerlet(s, [p]); if (i % 24 === 0) ser.push([+t.toFixed(2), +(Math.hypot(s.x, s.y) / p.r).toFixed(3)]); if (i % 4 === 0) path.push([R(s.x), R(s.y)]); }
  out.radiusNew = ser; out.rosette = path; out.rosetteK = +s.hook.k.toFixed(2);
}
console.log(JSON.stringify(out));
