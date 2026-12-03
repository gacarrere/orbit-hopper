// Joueur automatique « humain » pour évaluer des règles d'accroche.
// À chaque saut : accroché à la planète courante, il cherche (sur 10 s de tenue au plus) un moment de lâcher
// qui l'emmène dans la zone d'une autre planète (ou d'une planète choisie), vise le milieu de cette fenêtre
// avec une erreur de timing gaussienne en temps réel, puis s'accroche dès qu'il arrive.
// node orbite-bot.mjs [parties]
import * as M from './orbite-model.mjs';
const { planet, hole, stepVerlet, hookTo, release, mkRng, STEP, TAU, CFG, PR } = M;

export function world(seed, holes) {
  const rnd = mkRng(seed), bodies = [];
  for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
    if (i === 0 && j === 0) { bodies.unshift(planet(0, 0, 34)); continue; }
    const near = Math.abs(i) <= 1 && Math.abs(j) <= 1, u0 = rnd();
    const x = i * 800 + (rnd() - 0.5) * 400, y = j * 800 + (rnd() - 0.5) * 400;
    if (!near && u0 < 0.3) continue;
    if (holes && !near && u0 < 0.38) { bodies.push(hole(x, y)); continue; }
    const u = rnd(), r = u < 0.35 ? 14 + rnd() * 7 : u < 0.8 ? 26 + rnd() * 16 : 56 + rnd() * 20;
    bodies.push(planet(x, y, r));
  }
  return bodies;
}
const clone = (s) => ({ x: s.x, y: s.y, vx: s.vx, vy: s.vy, hook: s.hook && { ...s.hook }, a: null });
let arriveV = 0;
const localBodies = (all, s) => all.filter((b) => Math.hypot(b.x - s.x, b.y - s.y) < 2400);
/** Planète « la plus proche » au sens de l'accroche : distance à la surface. */
function nearestPlanet(bodies, x, y) {
  let best = null, bd = Infinity;
  for (const b of bodies) if (b.kind === 'planet') { const d = Math.hypot(x - b.x, y - b.y) - b.r; if (d < bd) { bd = d; best = b; } }
  return best;
}
/** Vol libre simulé (la ligne pointillée) : dans quelle zone arrive-t-on ? */
function predict(s0, bodies, cur, horizon = 4) {
  const s = clone(s0); if (s0.hook) [s.vx, s.vy] = M.releaseVel(s0); s.hook = null;
  const dt = 1 / 60;
  for (let t = 0; t < horizon; t += dt) {
    stepVerlet(s, bodies, dt);
    for (const b of bodies) if (Math.hypot(s.x - b.x, s.y - b.y) < b.r + PR + 3) return { ok: false, why: b.kind === 'hole' ? 'trou' : 'crash' };
    const n = nearestPlanet(bodies, s.x, s.y);
    if (n !== cur) return { ok: true, target: n, t };
  }
  return { ok: false, why: 'retombe' };
}
const omega = (s, b) => { const rx = s.x - b.x, ry = s.y - b.y, d = Math.hypot(rx, ry); return Math.abs(rx * s.vy - ry * s.vx) / (d * d); };
const tscale = (V, s, b) => (V.slow ? Math.max(V.slowMin, Math.min(1, V.wc / Math.max(1e-6, omega(s, b)))) : 1);
function rotate(s, deg) { const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); const vx = s.vx * c - s.vy * n; s.vy = s.vx * n + s.vy * c; s.vx = vx; }
const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());

export function runOne(V, seed) {
  const all = world(seed, V.holes), rnd = mkRng(seed * 13 + 5), b0 = all[0];
  const s = { x: 0, y: -3 * b0.r, vx: Math.sqrt(b0.mu / (3 * b0.r)), vy: 0, hook: null };
  let cur = b0, hops = 0, glides = 0, hooks = 0;
  let clock = 0; const st = { ratios: [], arr: [], prog: [], speeds: [], windows: [], waits: [], omegaMax: [], capR: [], targetedOk: 0, targetedTry: 0 };
  hookTo(s, b0); hooks++;
  const fin = (end) => ({ hops, end, glides, hooks, ...st });
  while (hops < V.maxHops) {
    const bodies = localBodies(all, s);
    // cible : n'importe quelle voisine, ou une voisine imposée (parmi les 3 plus proches)
    let want = null;
    if (V.targeted) {
      const ns = bodies.filter((b) => b.kind === 'planet' && b !== cur).sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y)).slice(0, 3);
      if (!ns.length) return fin("bord du monde");
      want = V.outward ? ns.reduce((a, b) => (Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y) ? b : a)) : ns[Math.floor(rnd() * ns.length)]; st.targetedTry++;
    }
    // 1. chercher la première fenêtre en tenant (10 s au plus)
    const probe = clone(s); let ta = null, tb = null, t = 0, wmax = 0; const samples = [];
    for (; t < (V.greedy ? 6 : 10); t += 1 / 30) {
      const pr = predict(probe, bodies, cur);
      const good = pr.ok && (!want || pr.target === want);
      const ts = tscale(V, probe, cur);
      samples.push({ t, ts, good, vr: Math.hypot(...M.releaseVel(probe)) });
      if (!V.greedy) {
        if (good && ta === null) ta = t;
        if (ta !== null && !good) { tb = t; break; }
      }
      for (let k = 0; k < 8; k++) if (stepVerlet(probe, bodies)) {}
      wmax = Math.max(wmax, omega(probe, cur) * ts);
    }
    if (V.greedy) { // le joueur attend la sortie la plus rapide vers sa cible (dans les 6 s)
      let bi = -1; samples.forEach((x, i) => { if (x.good && (bi < 0 || x.vr > samples[bi].vr)) bi = i; });
      if (bi >= 0) { let a = bi, b = bi; while (a > 0 && samples[a - 1].good) a--; while (b < samples.length - 1 && samples[b + 1].good) b++;
        // fenêtre utile : autour du meilleur point, là où la vitesse reste à 90 % du maximum
        while (a < bi && samples[a].vr < 0.9 * samples[bi].vr) a++; while (b > bi && samples[b].vr < 0.9 * samples[bi].vr) b--;
        ta = samples[a].t; tb = samples[b].t + 1 / 30; }
    }
    if (ta === null && want) { want = null; // cible inatteignable en 10 s : on prend n'importe quelle sortie
      const p2 = clone(s); for (t = 0; t < 10; t += 1 / 30) { const pr = predict(p2, bodies, cur); if (pr.ok && ta === null) ta = t; if (ta !== null && !pr.ok) { tb = t; break; } for (let k = 0; k < 8; k++) stepVerlet(p2, bodies); }
    } else if (want) st.targetedOk++;
    if (ta === null) return fin('bloqué (aucune sortie en 10 s)');
    if (tb === null) tb = t;
    let real = 0; for (const x of samples) if (x.t >= ta && x.t < tb) real += (1 / 30) / x.ts;
    st.windows.push(real); st.waits.push(ta); st.omegaMax.push(wmax);
    // 2. lâcher : milieu de la fenêtre + erreur humaine (en temps réel, donc réduite par le ralenti)
    const mid = (ta + tb) / 2, tsAt = samples.find((x) => x.t >= mid)?.ts ?? 1;
    const tRel = Math.max(0, mid + gauss(rnd) * V.sigma * tsAt);
    let glided = false;
    for (let tt = 0; tt < tRel; tt += STEP) glided = stepVerlet(s, bodies) || glided;
    clock += tRel + 0.25; // 0,25 s : temps de décision humain avant de commencer à viser
    if (glided) glides++;
    release(s);
    if (V.assist) {
      let pr = predict(s, bodies, cur);
      for (let a = 1; a <= V.assist && !pr.ok; a++) for (const sg of [1, -1]) {
        const c = clone(s); rotate(c, sg * a); const p2 = predict(c, bodies, cur);
        if (p2.ok) { rotate(s, sg * a); pr = p2; break; }
      }
    }
    st.speeds.push(Math.hypot(s.vx, s.vy)); arriveV = st.arr.length ? st.arr[st.arr.length - 1] : Math.hypot(s.vx, s.vy);
    // 3. vol libre ; on s'accroche dès qu'une autre planète devient la plus proche
    let fly = 0, next = null;
    while (!next) {
      stepVerlet(s, bodies); fly += STEP; clock += STEP;
      for (const b of bodies) if (Math.hypot(s.x - b.x, s.y - b.y) < b.r + PR) return fin(b.kind === 'hole' ? 'trou noir' : 'crash en vol');
      const n = nearestPlanet(bodies, s.x, s.y);
      if (n !== cur) next = n;
      if (fly > 4) { next = cur; } // retombé : le joueur se raccroche à la même planète
    }
    st.ratios.push(Math.hypot(s.vx, s.vy) / Math.max(1, arriveV));
    hookTo(s, next); hooks++;
    if (next !== cur) {
      let maxD = 0; const c2 = clone(s);
      for (let tt = 0; tt < 3; tt += STEP) { stepVerlet(c2, bodies); maxD = Math.max(maxD, Math.hypot(c2.x - next.x, c2.y - next.y) / next.r); }
      st.capR.push(maxD);
      st.arr.push(Math.hypot(s.vx, s.vy)); cur = next; hops++; st.prog.push([+clock.toFixed(2), Math.round(Math.hypot(s.x, s.y))]);
    }
  }
  return fin('15 sauts');
}

const median = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length * p)] : NaN; };
export function evaluate(V, N) {
  const rat = [], arrs = [], ends = {}, hops = [], sp = [], win = [], waits = [], om = [], cap = [];
  let gl = 0, hk = 0, tOk = 0, tTry = 0;
  for (let i = 1; i <= N; i++) {
    const r = runOne({ maxHops: 15, ...V }, i);
    ends[r.end] = (ends[r.end] || 0) + 1; hops.push(r.hops);
    sp.push(...r.speeds); rat.push(...r.ratios.slice(1)); arrs.push(r.arr); win.push(...r.windows); waits.push(...r.waits); om.push(...r.omegaMax); cap.push(...r.capR);
    gl += r.glides; hk += r.hooks; tOk += r.targetedOk; tTry += r.targetedTry;
  }
  return {
    'sauts moyens /15': +(hops.reduce((a, b) => a + b, 0) / N).toFixed(1), fins: ends,
    'v lâcher p10/p50/p90': [q(sp, 0.1), q(sp, 0.5), q(sp, 0.9)].map(Math.round).join('/'),
    'fenêtre réelle médiane (ms)': Math.round(1000 * median(win)),
    'fenêtres < 150 ms': Math.round((100 * win.filter((w) => w < 0.15).length) / Math.max(1, win.length)) + '%',
    'attente avant fenêtre p50/p90 (s)': [q(waits, 0.5), q(waits, 0.9)].map((x) => x.toFixed(1)).join('/'),
    'ω max perçu p50/p90 (°/s)': [q(om, 0.5), q(om, 0.9)].map((x) => Math.round((x * 180) / Math.PI)).join('/'),
    'capture : distance max p90 (r)': q(cap, 0.9)?.toFixed(1),
    'glissades / accroches': gl + '/' + hk,
    'vitesse d’arrivée, rapport d’une planète à la suivante p25/p50/p75': [q(rat, 0.25), q(rat, 0.5), q(rat, 0.75)].map((x) => x.toFixed(2)).join('/'),
    'vitesse d’arrivée au 1er / 5e / 10e / 15e saut (médiane)': [0, 4, 9, 14].map((i) => Math.round(median(arrs.map((a) => a[i]).filter((x) => x !== undefined)))).join(' / '),
    ...(tTry ? { 'cible imposée atteinte': Math.round((100 * tOk) / tTry) + '%' } : {}),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +(process.argv[2] || 40);
  const HUMAN = { sigma: 0.08, slow: true, wc: Math.PI, slowMin: 0.35, assist: 6 };
  const LAWS = {
    'Kepler ×k, traîne constante + amortie': { law: 'kepler', kMin: 1.5, kMax: 2.5, tailDamp: 8, glideAll: true },
    'laisse élastique W=2': { law: 'spring', springW: 2, kMin: 1, kMax: 2, tailDamp: 0, glideAll: true },
    'laisse élastique W=1,5': { law: 'spring', springW: 1.5, kMin: 1, kMax: 2, tailDamp: 0, glideAll: true },
    'laisse élastique W=2,5': { law: 'spring', springW: 2.5, kMin: 1, kMax: 2, tailDamp: 0, glideAll: true },
  };
  for (const [ln, law] of Object.entries(LAWS)) {
    Object.assign(CFG, law);
    for (const [vn, v] of Object.entries({ 'libre': HUMAN, 'cible imposée': { ...HUMAN, targeted: true } })) {
      console.log((ln + ' | ' + vn).padEnd(56), JSON.stringify(evaluate(v, N)));
    }
  }
}
