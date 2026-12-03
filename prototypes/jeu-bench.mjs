// Banc d'essai du vrai script de orbite-jeu.html (faux DOM). node jeu-bench.mjs
import fs from 'node:fs'; import vm from 'node:vm';
const FILE = process.argv[2] || 'orbite-jeu.html';
const html = fs.readFileSync(FILE, 'utf8');
let js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
js = js.slice(0, js.lastIndexOf('}')) + `
globalThis.__T = { get G() { return G; }, newGame, step, around, chunk, CFG, frame, draw, hud, gaugeDv, energy, waveR,
  setHold: (v) => { holding = v; }, start: () => { started = true; }, setSeed: (s) => { seed = s; chunks = new Map(); }, ORIGIN };
}`;
const els = new Map();
const el = (id) => { if (!els.has(id)) els.set(id, { id, textContent: '', hidden: false, value: '1', checked: false, disabled: false, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, setAttribute() {}, focus() {}, closest: () => null, getContext: () => ctx, width: 0, height: 0 }); return els.get(id); };
const grad = { addColorStop() {} };
let calls = 0;
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { calls++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('NaN passé à ctx.' + String(k)); return /Gradient$/.test(k) ? grad : undefined; }), set: (t, k, v) => { t[k] = v; return true; } });
let now = 0;
const sandbox = { document: { getElementById: el, addEventListener() {}, hidden: false }, addEventListener() {}, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
  performance: { now: () => now }, requestAnimationFrame() {}, localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, Math, JSON, Set, Map, Object, String, Number, Array, Float64Array, Infinity, console };
sandbox.globalThis = sandbox; vm.createContext(sandbox); vm.runInContext(js, sandbox);
const T = sandbox.__T, STEP = 1 / 240;
const run = (secs) => { for (let t = 0; t < secs; t += STEP) { if (T.G.over) return; T.step(STEP, T.around(T.G.p.x, T.G.p.y, 2)); T.G.t += STEP; } };
const dist0 = () => Math.hypot(T.G.p.x - T.ORIGIN.x, T.G.p.y - T.ORIGIN.y);
const speed = () => Math.hypot(T.G.p.vx, T.G.p.vy);
const out = [];
// 1. Départ stable, sans toucher, onde coupée, 200 mondes
T.CFG.wave = false;
{ let ok = 0, bad = [];
  for (let s = 1; s <= 200; s++) { T.newGame(); T.setSeed(s * 7919); T.newGame && 0;
    // newGame tire une graine horaire : on la remplace puis on réinitialise le joueur
    const b0 = T.chunk(0, 0).bodies[0], G = T.G; G.p = { x: b0.x, y: b0.y - 3 * b0.r, vx: Math.sqrt(b0.mu / (3 * b0.r)), vy: 0, hook: null, a: null };
    let mn = 1e9, mx = 0; run(60); const d = dist0();
    if (!T.G.over && d > 2 * b0.r && d < 4.5 * b0.r && T.G.shields === 3) ok++; else bad.push(s);
  }
  out.push(['Départ stable 60 s (objectif ≥ 98/100)', ok / 2 + ' / 100', bad.slice(0, 5).join(',')]); }
// 2. Tenir 8 s dès le départ, 100 mondes : jamais de choc, distance bornée
{ let hit = 0, far = 0;
  for (let s = 1; s <= 100; s++) { T.setSeed(s * 104729); const b0 = T.chunk(0, 0).bodies[0]; T.G.p = { x: b0.x, y: b0.y - 3 * b0.r, vx: Math.sqrt(b0.mu / (3 * b0.r)), vy: 0, hook: null, a: null }; T.G.shields = 3; T.G.over = false; T.G.lastHook = null;
    T.setHold(true); let mx = 0; for (let t = 0; t < 8; t += STEP) { T.step(STEP, T.around(T.G.p.x, T.G.p.y, 2)); mx = Math.max(mx, dist0()); if (T.G.over) break; }
    T.setHold(false); if (T.G.shields < 3 || T.G.over) hit++; if (mx > 8 * b0.r) far++; }
  out.push(['Tenir 8 s depuis le départ : chocs / éloigné > 8 r', hit + ' / ' + far, '']); }
// 3. Plongée : tenir jusqu'au plus près puis lâcher → la jauge et la vitesse finale concordent
{ T.setSeed(5); const b0 = T.chunk(0, 0).bodies[0]; T.G.p = { x: b0.x, y: b0.y - 4 * b0.r, vx: Math.sqrt(b0.mu / (4 * b0.r)), vy: 0, hook: null, a: null }; T.G.over = false; T.G.shields = 3;
  const v0 = speed(); T.setHold(true); let prev = 1e9, dv = 0;
  for (let t = 0; t < 4; t += STEP) { T.step(STEP, T.around(T.G.p.x, T.G.p.y, 2)); const d = dist0(); if (d > prev && t > 0.1) break; prev = d; dv = T.gaugeDv(T.around(T.G.p.x, T.G.p.y, 2)); }
  T.setHold(false); T.step(STEP, T.around(T.G.p.x, T.G.p.y, 2));
  out.push(['Plongée depuis 4 r : jauge au lâcher', '+' + Math.round(dv) + ' px/s', 'vitesse ' + Math.round(v0) + ' → ' + Math.round(speed()) + ' au plus près']); }
// 4. L'onde : immobile, quand est-on rattrapé ? (orbite à 3 r, onde active)
{ T.CFG.wave = true; T.setSeed(11); const b0 = T.chunk(0, 0).bodies[0]; T.G.p = { x: b0.x, y: b0.y - 3 * b0.r, vx: Math.sqrt(b0.mu / (3 * b0.r)), vy: 0, hook: null, a: null }; T.G.t = 0; T.G.over = false; T.G.shields = 3;
  let t = 0; for (; t < 30 && !T.G.over; t += STEP) { T.step(STEP, T.around(T.G.p.x, T.G.p.y, 2)); T.G.t += STEP; }
  out.push(['Sans jouer, rattrapé par l’onde après', t.toFixed(1) + ' s', 'onde à ' + Math.round(T.waveR(T.G.t)) + ' px']); }
// 5. Images complètes (rendu + interface + boucle) : pas d'erreur, pas de NaN, coût par image
{ T.CFG.wave = true; T.newGame(); T.start(); T.setHold(true); let ms = 0, n = 0;
  for (let i = 0; i < 600; i++) { now += 1000 / 60; if (i === 200) T.setHold(false); if (i === 320) T.setHold(true); const a = performance.now(); T.frame(now); ms += performance.now() - a; n++; }
  out.push(['600 images (boucle réelle) : erreurs', '0', 'coût moyen ' + (ms / n).toFixed(2) + ' ms/image, ' + Math.round(calls / n) + ' appels canvas/image, score ' + Math.round(T.G.score)]); }
// 6. Plongée depuis le départ : tenir t secondes, lâcher, vitesse juste après et 2 s plus tard
{ T.CFG.wave = false; const rows = [];
  for (const hold of [0.4, 0.7, 1.0, 1.3, 1.6, 2.0]) {
    T.setSeed(5); const b0 = T.chunk(0, 0).bodies[0]; T.G.p = { x: b0.x, y: b0.y - 3 * b0.r, vx: Math.sqrt(b0.mu / (3 * b0.r)), vy: 0, hook: null, a: null }; T.G.over = false; T.G.shields = 3; T.G.lastHook = null;
    const v0 = speed(); T.setHold(true); run(hold); T.setHold(false); T.step(STEP, T.around(T.G.p.x, T.G.p.y, 2)); const v1 = speed(); run(2);
    rows.push(hold + ' s : ' + Math.round(v1) + ' → ' + Math.round(speed()));
  }
  out.push(['Plongée depuis le départ (185 px/s) : lâcher → 2 s après', '', rows.join(' | ')]); }
// 7. Choc en vol libre à 500 px/s : vitesse conservée ?
{ T.setSeed(9); const b0 = T.chunk(0, 0).bodies[0]; T.G.p = { x: b0.x - 200, y: b0.y + 10, vx: 500, vy: 0, hook: null, a: null }; T.G.over = false; T.G.shields = 3; T.G.inv = 0;
  T.setHold(false); let t = 0; while (T.G.shields === 3 && t < 2) { T.step(STEP, T.around(T.G.p.x, T.G.p.y, 2)); t += STEP; }
  const vAt = speed(); run(0.02); out.push(['Choc en vol libre à 500 px/s', 'bouclier ' + T.G.shields, 'vitesse juste après le choc ' + Math.round(vAt)]); }
for (const r of out) console.log(r[0].padEnd(52), String(r[1]).padEnd(14), r[2]);
