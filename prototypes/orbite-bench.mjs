// Bancs d'essai du modèle « Orbite ». node orbite-bench.mjs
import * as M from './orbite-model.mjs';
const { planet, hole, stepVerlet, stepEuler, hookTo, release, gauge, energy, touching, mkRng, STEP, TAU } = M;
const out = {};
const pct = (a, b) => ((100 * a) / b).toFixed(1) + ' %';

// ---------- Monde de test : grille jitterée, densité constante ----------
function world(seed, opts = {}) {
  const rnd = mkRng(seed), bodies = [], C = opts.C ?? 800;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const ox = i * C, oy = j * C;
    if (i === 0 && j === 0) { bodies.unshift(planet(0, 0, 34)); continue; }
    const near = Math.abs(i) <= 1 && Math.abs(j) <= 1, u0 = rnd();
    const x = ox + (rnd() - 0.5) * (opts.jit ?? 400), y = oy + (rnd() - 0.5) * (opts.jit ?? 400);
    if (!near && u0 < 0.3) continue;
    if (!near && u0 < 0.38 && opts.holes !== false) { bodies.push(hole(x, y)); continue; }
    const u = rnd(), r = u < 0.35 ? 14 + rnd() * 7 : u < 0.8 ? 26 + rnd() * 16 : 56 + rnd() * 20;
    bodies.push(planet(x, y, r));
  }
  return bodies;
}
const startState = (b0, m = 3) => ({ x: b0.x, y: b0.y - m * b0.r, vx: Math.sqrt(b0.mu / (m * b0.r)), vy: 0, hook: null });

// ---------- 1. Intégrateur : dérive d'énergie sur des passages rasants ----------
{
  const p = planet(0, 0, 34), bodies = [p], res = {};
  for (const [name, stepper] of [['euler', stepEuler], ['verlet', stepVerlet]]) {
    // orbite très excentrique : apoastre 5r, périastre 1,25 r
    const ra = 5 * p.r, rp = 1.25 * p.r, a = (ra + rp) / 2, va = Math.sqrt(p.mu * (2 / ra - 1 / a));
    const s = { x: 0, y: -ra, vx: va, vy: 0, hook: null };
    const e0 = energy(s, bodies); let worst = 0;
    for (let t = 0; t < 60; t += STEP) { stepper(s, bodies); worst = Math.max(worst, Math.abs(energy(s, bodies) - e0) / Math.abs(e0)); }
    res[name] = (100 * worst).toFixed(3) + ' % (60 s)';
  }
  out['1. Dérive d’énergie, orbite excentrique rasante'] = res;
}

// ---------- 2. Jauge : gain prédit vs gain mesuré, dans des mondes complets ----------
{
  let n = 0, worst = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const bodies = world(seed), b0 = bodies[0], rnd = mkRng(seed * 7);
    const s = startState(b0, 2.5 + rnd() * 2);
    for (let t = 0; t < rnd() * 1.5; t += STEP) stepVerlet(s, bodies);
    const e0 = energy(s, bodies); hookTo(s, b0);
    const hold = 0.2 + rnd() * 2.5; let glided = false;
    for (let t = 0; t < hold; t += STEP) glided = stepVerlet(s, bodies) || glided;
    if (glided) continue;
    const pred = gauge(s); release(s);
    const meas = energy(s, bodies) - e0;
    worst = Math.max(worst, Math.abs(meas - pred) / Math.max(1, Math.abs(pred)));
    n++;
  }
  out['2. Jauge exacte (écart max prédit/mesuré)'] = { essais: n, ecart: (100 * worst).toFixed(3) + ' %' };
}

// ---------- 3. Sécurité de l'accroche : états aléatoires autour d'une planète ----------
function safety(bodiesFn, label) {
  let crash = 0, glide = 0, far = 0, N = 4000, kSum = 0, kOne = 0;
  const rnd = mkRng(99);
  for (let i = 0; i < N; i++) {
    const bodies = bodiesFn(i), b = bodies[0];
    const d = b.r + M.PR + M.MARGIN + rnd() * 10 * b.r, a = rnd() * TAU, sp = rnd() * 700, va = rnd() * TAU;
    const s = { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, vx: Math.cos(va) * sp, vy: Math.sin(va) * sp, hook: null };
    hookTo(s, b); kSum += s.hook.k; if (s.hook.k <= 1.0001) kOne++;
    let g = false, maxD = 0;
    for (let t = 0; t < 8; t += STEP) {
      g = stepVerlet(s, bodies) || g;
      maxD = Math.max(maxD, Math.hypot(s.x - b.x, s.y - b.y) / b.r);
      if (touching(s, bodies)) { crash++; break; }
    }
    if (g) glide++;
    if (maxD > 40) far++;
  }
  out['3. Accroche ' + label] = { essais: N, crash: pct(crash, N), glissade_de_secours: pct(glide, N), k_moyen: (kSum / N).toFixed(2), k_plancher_1: pct(kOne, N), 'éloigné > 40 r': pct(far, N) };
}
safety(() => [planet(0, 0, 34)], 'planète seule');
safety((i) => world(1000 + i, { holes: false }), 'monde complet (sans trou noir)');

// ---------- 4. Bug v5 (spin) vs modèle k : distance au centre pendant 8 s d'accroche ----------
{
  const p = planet(0, 0, 34), series = { v5: [], k: [] };
  // v5 simplifié : boost ×2, spin 40 px/s², arrondi 0,4, plancher 14
  {
    const mu = p.mu, s = { x: 0, y: -4 * p.r, vx: Math.sqrt(mu / (4 * p.r)), vy: 0 };
    for (let t = 0, i = 0; t < 8; t += STEP, i++) {
      const d = Math.hypot(s.x, s.y), f = (2 * mu) / (d * d);
      s.vx += (-s.x / d) * f * STEP; s.vy += (-s.y / d) * f * STEP;
      const ux = s.x / d, uy = s.y / d, tx = -uy, ty = ux;
      let vr = s.vx * ux + s.vy * uy, vt = s.vx * tx + s.vy * ty;
      vr *= Math.exp(-0.4 * STEP);
      if (d <= p.r + 14 && vr < 0) { vt = Math.sign(vt) * Math.hypot(vt, vr); vr = 0; }
      vt = Math.sign(vt) * Math.min(760, Math.abs(vt) + 40 * STEP);
      s.vx = vr * ux + vt * tx; s.vy = vr * uy + vt * ty;
      s.x += s.vx * STEP; s.y += s.vy * STEP;
      const d2 = Math.hypot(s.x, s.y); if (d2 < p.r + 14) { s.x *= (p.r + 14) / d2; s.y *= (p.r + 14) / d2; }
      if (i % 24 === 0) series.v5.push([+t.toFixed(2), +(d2 / p.r).toFixed(3)]);
    }
  }
  {
    const s = startState(p, 4); hookTo(s, p);
    for (let t = 0, i = 0; t < 8; t += STEP, i++) {
      stepVerlet(s, [p]);
      if (i % 24 === 0) series.k.push([+t.toFixed(2), +(Math.hypot(s.x, s.y) / p.r).toFixed(3)]);
    }
    series.kUsed = +s.hook.k.toFixed(3);
  }
  out['4. Distance (en rayons) pendant l’accroche'] = series;
}

// ---------- 5. Une plongée depuis l'orbite de départ : gain, vitesse, vitesse angulaire au périastre ----------
{
  const rows = [];
  for (const r of [17, 34, 66]) for (const m of [3, 4, 5]) {
    const p = planet(0, 0, r), s = startState(p, m), v0 = Math.hypot(s.vx, s.vy);
    hookTo(s, p); let best = { d: 1e9 };
    for (let t = 0; t < 6; t += STEP) {
      stepVerlet(s, [p]);
      const d = Math.hypot(s.x, s.y);
      if (d < best.d) best = { d, v: Math.hypot(s.vx, s.vy), g: gauge(s), t };
    }
    const vOut = Math.sqrt(v0 * v0 + 2 * best.g);
    rows.push({ rayon: r, depart: m + ' r', k: +s.hook.k.toFixed(2), v0: Math.round(v0), 'v au périastre': Math.round(best.v),
      'périastre (px au-dessus du sol)': Math.round(best.d - r), 'descente (s)': +best.t.toFixed(2),
      'ω au périastre (°/s)': Math.round((best.v / best.d) * 180 / Math.PI), 'v à l’infini après lâcher': Math.round(vOut) });
  }
  out['5. Plongée depuis une orbite circulaire'] = rows;
}

// ---------- 6. Stabilité de l'orbite de départ, sans toucher, 60 s, 100 mondes ----------
{
  const res = {};
  for (const m of [3, 4]) {
    let ok = 0, crash = 0, lost = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const bodies = world(seed), b0 = bodies[0], s = startState(b0, m);
      let st = 'ok';
      for (let t = 0; t < 60; t += STEP) {
        stepVerlet(s, bodies);
        if (touching(s, bodies)) { st = 'crash'; break; }
        if (Math.hypot(s.x, s.y) > 6 * b0.r) { st = 'lost'; break; }
      }
      if (st === 'ok') ok++; else if (st === 'crash') crash++; else lost++;
    }
    res['départ ' + m + ' r'] = { stable: ok, crash, 'sorti de 6 r': lost };
  }
  out['6. Orbite de départ laissée libre 60 s'] = res;
}

// ---------- 7. Capture à l'arrivée : tenir à l'entrée (5 r) ou au plus près (périastre) ----------
{
  const rows = [];
  for (const v of [150, 250, 350, 450, 600, 800]) {
    const row = { 'vitesse d’arrivée': v };
    for (const mode of ['entrée', 'périastre']) {
      let held = 0, N = 300; const rnd = mkRng(v);
      for (let i = 0; i < N; i++) {
        const p = planet(0, 0, 34), bimp = (rnd() * 2 - 1) * 4 * p.r;
        const s = { x: -9 * p.r, y: bimp, vx: v, vy: 0, hook: null };
        let prev = 1e9, hooked = false;
        for (let t = 0; t < 8 && !hooked; t += STEP) {
          stepVerlet(s, [p]); const d = Math.hypot(s.x, s.y);
          if (mode === 'entrée' ? d < 5 * p.r : d > prev && d < 5 * p.r) { hookTo(s, p); hooked = true; }
          prev = d;
          if (touching(s, [p])) break;
        }
        if (!hooked) continue;
        let maxD = 0;
        for (let t = 0; t < 6; t += STEP) { stepVerlet(s, [p]); maxD = Math.max(maxD, Math.hypot(s.x, s.y)); }
        if (maxD < 8 * p.r) held++;
      }
      row['tenir dès ' + mode] = pct(held, N);
    }
    rows.push(row);
  }
  out['7. Capture (retenu à moins de 8 r)'] = rows;
}

console.log(JSON.stringify(out, null, 1));
