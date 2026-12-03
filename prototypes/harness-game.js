
{
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const $ = (id) => document.getElementById(id);
const C = 800, PR = 6, MAXS = 760, STEP = 1 / 240, KP = 3270, KH = 2.2e7;
const TAU = Math.PI * 2;
const S = { grav: 1, boost: 2, spin: 40, round: 0.4, after: false };
try { const o = JSON.parse(localStorage.getItem('oh-proto-v6') || '{}'); for (const k of Object.keys(S)) if (k in o) S[k] = o[k]; } catch {}
let best = 0; try { best = +localStorage.getItem('oh-proto-best') || 0; } catch {}

// ---------- Hasard reproductible ----------
const hash = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const mkRng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---------- Monde en zones de 1000 px, générées à la demande ----------
let seed = 1, chunks = new Map();
function chunk(cx, cy) {
  const k = cx + ',' + cy;
  let ch = chunks.get(k); if (ch) return ch;
  const r = mkRng(hash(cx, cy, seed));
  const bodies = [], stars = [];
  const ox = cx * C + C / 2, oy = cy * C + C / 2;
  if (cx === 0 && cy === 0) bodies.push({ id: k, kind: 'planet', type: 'normale', x: ox, y: oy, r: 42, hue: 200 });
  else {
    const near = Math.abs(cx) <= 1 && Math.abs(cy) <= 1;
    const x = ox + (r() - 0.5) * 400, y = oy + (r() - 0.5) * 400;
    const u0 = r();
    if (!near && u0 < 0.3) { /* case vide */ }
    else if (!near && u0 < 0.38) bodies.push({ id: k, kind: 'hole', x, y, r: 16 });
    else {
      const u = r(), type = u < 0.35 ? 'naine' : u < 0.8 ? 'normale' : 'geante';
      const rad = type === 'naine' ? 14 + r() * 7 : type === 'normale' ? 26 + r() * 16 : 56 + r() * 20;
      bodies.push({ id: k, kind: 'planet', type, x, y, r: rad, hue: Math.floor(r() * 360) });
    }
  }
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const sx = cx * C + r() * C, sy = cy * C + r() * C;
    if (bodies.every((b) => Math.hypot(sx - b.x, sy - b.y) > b.r * 1.6 + 40)) stars.push({ x: sx, y: sy, taken: false, ph: r() * TAU });
  }
  ch = { bodies, stars }; chunks.set(k, ch); return ch;
}
function around(x, y, R) {
  const cx = Math.floor(x / C), cy = Math.floor(y / C), bodies = [], stars = [];
  for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const ch = chunk(cx + i, cy + j); bodies.push(...ch.bodies); stars.push(...ch.stars); }
  return { bodies, stars };
}
const mu = (b) => (b.kind === 'hole' ? KH : KP * b.r * b.r) * S.grav;
const vcirc = (b, d) => Math.sqrt(mu(b) / d);

// ---------- Missions ----------
const MISSIONS = [
  { id: 'naine', txt: 'Faire 3 tours autour d’une planète naine (une seule accroche)', goal: 3, reward: 300 },
  { id: 'chaine', txt: 'Enchaîner 4 accroches sans faire de tour complet', goal: 4, reward: 250 },
  { id: 'trou', txt: 'Passer à moins de 150 px d’un trou noir et s’en échapper', goal: 1, reward: 400 },
  { id: 'etoiles', txt: 'Ramasser 3 étoiles en un seul vol', goal: 3, reward: 200 },
  { id: 'explore', txt: 'S’accrocher à 3 nouvelles planètes', goal: 3, reward: 200 },
  { id: 'rase', txt: 'Raser une planète à moins de 8 px de sa surface', goal: 1, reward: 200 },
];

// ---------- État ----------
let G, holding = false, cam = { x: 500, y: 500, z: 1 }, W = 0, H = 0, dpr = 1;
function newGame() {
  seed = (Date.now() % 1e9) | 0; chunks = new Map();
  const b0 = chunk(0, 0).bodies[0], d = b0.r * 4;
  G = {
    t: 0, over: false, paused: false, score: 0, chain: 0, loopDone: false, lastHook: b0.id,
    visited: new Set([b0.id]), flyStars: 0, pass: null, shake: 0, shields: 3, inv: 0,
    p: { x: b0.x, y: b0.y - d, vx: vcirc(b0, d), vy: 0, hook: null },
    mission: null, mPrev: -1, mNext: 0, popups: [], parts: [], trail: [],
  };
  cam = { x: b0.x, y: b0.y, z: cam.z || 1 };
  nextMission();
  $('over').hidden = true;
}
function nextMission() {
  let i; do { i = Math.floor(Math.random() * MISSIONS.length); } while (i === G.mPrev);
  G.mPrev = i; G.mission = { def: MISSIONS[i], prog: 0, done: false, tmp: {} };
}
const mult = () => Math.min(1 + G.chain, 9);
function addScore(n, x, y, txt, col) { G.score += n; if (txt) popup(x, y, txt + ' +' + Math.round(n), col); }
function progress(id, value) {
  const m = G.mission; if (!m || m.done || m.def.id !== id) return;
  m.prog = Math.min(m.def.goal, value);
  if (m.prog >= m.def.goal) {
    m.done = true; G.shake = 14;
    addScore(m.def.reward, G.p.x, G.p.y - 40, 'Mission', '#ffcf6b');
    burst(G.p.x, G.p.y, '#ffcf6b', 70, 420); burst(G.p.x, G.p.y, '#ff5fd2', 40, 300);
    G.mNext = G.t + 2;
  }
}
function popup(x, y, txt, col) { G.popups.push({ x, y, txt, col, t: 0 }); }
function burst(x, y, col, n, sp) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.2 + Math.random()); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.7, t: 0, col, s: 1.5 + Math.random() * 3 }); }
}

// ---------- Physique ----------
function hookTo(b) {
  const p = G.p;
  p.hook = { b, loop: 0, lastA: Math.atan2(p.y - b.y, p.x - b.x) };
  G.flyStars = 0; G.mission.tmp.loops = 0;
  if (b.id !== G.lastHook) {
    G.chain = G.loopDone ? 0 : G.chain + 1;
    if (G.chain > 0) { G.shake = 4 + G.chain * 1.5; popup(p.x, p.y - 28, 'Combo ×' + mult(), '#ff5fd2'); }
    progress('chaine', G.chain);
    if (!G.visited.has(b.id)) { G.visited.add(b.id); addScore(50 * mult(), b.x, b.y - b.r - 20, 'Nouvelle planète', '#7cd8ff'); G.mission.tmp.explore = (G.mission.tmp.explore || 0) + 1; progress('explore', G.mission.tmp.explore); }
  }
  G.lastHook = b.id; G.loopDone = false;
  burst(p.x, p.y, `hsl(${b.hue} 90% 70%)`, 26, 220); burst(p.x, p.y, '#7cd8ff', 14, 160);
}
/** Portée limitée : attraction pleine jusqu'à R1, puis décroissance douce jusqu'à 0 en R2.
 *  Sans cela, des planètes fixes et lointaines déforment toutes les orbites (effet Stark). */
const HOOK_MIN = 160;
const reachR = (b) => (b.kind === 'hole' ? [200, 380] : [b.r * 5, b.r * 9]);
function reach(b, d) {
  const [r1, r2] = reachR(b);
  if (d <= r1) return 1;
  if (d >= r2) return 0;
  const u = (d - r1) / (r2 - r1);
  return 1 - u * u * (3 - 2 * u);
}
/** Somme des attractions ; la planète saisie (si accroché) compte S.boost fois. */
function gravity(x, y, bodies, hooked) {
  let ax = 0, ay = 0;
  for (const b of bodies) {
    const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
    let f;
    if (b === hooked) {
      // planète saisie : pleine force à toute distance, et au moins HOOK_MIN px/s² au-delà de 5 rayons
      f = mu(b) * S.boost / (d2 * d);
      if (d > reachR(b)[0]) f = Math.max(f, HOOK_MIN / d);
    } else f = mu(b) * reach(b, d) / (d2 * d);
    ax += dx * f; ay += dy * f;
  }
  return [ax, ay];
}
/** Conique képlérienne autour de b (orbite « osculatrice ») : excentricité e, périastre rp. */
function conic(b, x, y, vx, vy, m) {
  const rx = x - b.x, ry = y - b.y, r = Math.hypot(rx, ry), v2 = vx * vx + vy * vy, rv = rx * vx + ry * vy;
  const ex = ((v2 - m / r) * rx - rv * vx) / m, ey = ((v2 - m / r) * ry - rv * vy) / m;
  const e = Math.hypot(ex, ey), hm = rx * vy - ry * vx, p = hm * hm / m;
  return { e, w: Math.atan2(ey, ex), p, rp: p / (1 + e) };
}
function end(cause, detail) {
  if (G.over) return;
  G.over = true; holding = false;
  burst(G.p.x, G.p.y, '#ff4d6d', 90, 460); burst(G.p.x, G.p.y, '#ffcf6b', 50, 300); G.shake = 22;
  const sc = Math.floor(G.score);
  if (sc > best) { best = sc; try { localStorage.setItem('oh-proto-best', String(best)); } catch {} }
  setTimeout(() => {
    $('o-cause').textContent = cause; $('o-score').textContent = sc; $('o-detail').textContent = detail + ' Record : ' + best + '.';
    $('over').hidden = false; $('b-again').disabled = true;
    setTimeout(() => { $('b-again').disabled = false; $('b-again').focus(); }, 800);
  }, 700);
}
const FLOOR = 14;       // accroché, on ne descend jamais à moins de 14 px de la surface
function bounce(b, d) {
  const p = G.p, nx = (p.x - b.x) / d, ny = (p.y - b.y) / d, vn = p.vx * nx + p.vy * ny;
  if (vn < 0) { p.vx -= 1.6 * vn * nx; p.vy -= 1.6 * vn * ny; } // restitution 0,6
  p.x = b.x + nx * (b.r + PR + 1); p.y = b.y + ny * (b.r + PR + 1);
  if (G.inv > 0) return false;
  G.shields--; G.inv = 0.8; G.chain = 0; G.loopDone = true; G.shake = 18;
  burst(p.x, p.y, '#ff4d6d', 50, 320); popup(p.x, p.y - 26, G.shields > 0 ? 'Choc : bouclier perdu' : 'Coque détruite', '#ff4d6d');
  if (G.shields <= 0) { end('Coque détruite', 'Trois chocs contre des planètes.'); return true; }
  return false;
}
function step(dt, env) {
  const p = G.p;
  if (p.hook && !holding) { p.hook = null; burst(p.x, p.y, '#ffcf6b', 12, 140); }
  G.inv = Math.max(0, G.inv - dt);
  const h = p.hook;
  const [ax, ay] = gravity(p.x, p.y, env.bodies, h && h.b);
  p.vx += ax * dt; p.vy += ay * dt;
  if (h) {
    // accroche : léger amortissement de la vitesse radiale (l'orbite s'arrondit lentement),
    // accélération tangentielle, et un plancher qui empêche de toucher la surface
    const b = h.b, rx = p.x - b.x, ry = p.y - b.y, r = Math.hypot(rx, ry), ux = rx / r, uy = ry / r, tx = -uy, ty = ux;
    let vr = p.vx * ux + p.vy * uy, vt = p.vx * tx + p.vy * ty;
    vr *= Math.exp(-S.round * dt);
    // au plancher : glissade, la vitesse vers la planète est redirigée le long de la surface (élan conservé)
    if (r <= b.r + FLOOR && vr < 0) { vt = (vt >= 0 ? 1 : -1) * Math.hypot(vt, vr); vr = 0; }
    const sg = vt >= 0 ? 1 : -1;
    vt = sg * Math.min(MAXS, Math.abs(vt) + S.spin * dt);
    p.vx = vr * ux + vt * tx; p.vy = vr * uy + vt * ty;
  }
  const sp = Math.hypot(p.vx, p.vy); if (sp > MAXS * 1.6) { p.vx *= MAXS * 1.6 / sp; p.vy *= MAXS * 1.6 / sp; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (h) {
    const b = h.b, r = Math.hypot(p.x - b.x, p.y - b.y), m = b.r + FLOOR;
    if (r < m) { p.x = b.x + (p.x - b.x) / r * m; p.y = b.y + (p.y - b.y) / r * m; }
    const a = Math.atan2(p.y - b.y, p.x - b.x); let da = a - h.lastA;
    if (da > Math.PI) da -= TAU; else if (da < -Math.PI) da += TAU;
    h.lastA = a; h.loop += Math.abs(da);
    if (h.loop >= TAU) {
      h.loop -= TAU; G.mission.tmp.loops = (G.mission.tmp.loops || 0) + 1;
      if (b.type === 'naine') progress('naine', G.mission.tmp.loops);
      if (G.chain > 0) popup(p.x, p.y - 26, 'Tour complet : combo perdu', '#a9b4dc');
      G.chain = 0; G.loopDone = true;
    }
  }
  let nearSurf = Infinity, nearB = null, hookable = null, hd = Infinity;
  for (const b of env.bodies) {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < b.r + PR) {
      if (b.kind === 'hole') return end('Avalé par un trou noir', 'Rien ne ressort d’un trou noir.');
      if (bounce(b, d)) return;
      continue;
    }
    if (d - b.r < nearSurf) { nearSurf = d - b.r; nearB = b; }
    if (!h && holding && b.kind === 'planet' && d - b.r < hd) { hd = d - b.r; hookable = b; }
    if (b.kind === 'hole') {
      if (d < 150) G.mission.tmp.hole = b.id;
      if (G.mission.tmp.hole === b.id && d > 350) { progress('trou', 1); G.mission.tmp.hole = null; }
    }
  }
  // frôlements : uniquement en vol libre (accroché, on est protégé, donc pas de risque, donc pas de points)
  if (nearB && !p.hook) {
    const lim = nearB.kind === 'hole' ? 90 : nearB.r * 0.7;
    if (nearSurf < lim) {
      const rate = (nearB.kind === 'hole' ? 320 : 120) * mult() * (1 - nearSurf / lim);
      if (!G.pass || G.pass.b !== nearB) G.pass = { b: nearB, pts: 0 };
      G.pass.pts += rate * dt; G.score += rate * dt;
      if (nearB.kind === 'planet' && nearSurf < 8) progress('rase', 1);
    } else if (G.pass && G.pass.b === nearB) {
      if (G.pass.pts >= 1) { popup(p.x, p.y - 24, 'Frôlement +' + Math.round(G.pass.pts), nearB.kind === 'hole' ? '#ff4d6d' : '#7cd8ff'); G.shake = Math.max(G.shake, 5); }
      G.pass = null;
    }
  } else if (G.pass) G.pass = null;
  for (const s of env.stars) {
    if (!s.taken && Math.hypot(s.x - p.x, s.y - p.y) < 24) {
      s.taken = true; G.flyStars++; addScore(25 * mult(), s.x, s.y, 'Étoile', '#ffe680');
      burst(s.x, s.y, '#ffe680', 30, 260); burst(s.x, s.y, '#ffffff', 10, 140); progress('etoiles', G.flyStars);
    }
  }
  if (hookable) hookTo(hookable);
}

// ---------- Rendu ----------
function resize() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; }
addEventListener('resize', resize); resize();
const sx = (x) => (x - cam.x) * cam.z + W / 2, sy = (y) => (y - cam.y) * cam.z + H / 2;
function drawBg() {
  ctx.fillStyle = '#070b1a'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.7, H * 0.2, 0, W * 0.7, H * 0.2, Math.max(W, H));
  g.addColorStop(0, 'rgba(90,40,140,.22)'); g.addColorStop(1, 'rgba(7,11,26,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const [f, cell, a] of [[0.12, 90, 0.45], [0.3, 140, 0.7], [0.55, 220, 0.95]]) {
    const ox = cam.x * f * cam.z, oy = cam.y * f * cam.z;
    const x0 = Math.floor(ox / cell), y0 = Math.floor(oy / cell);
    for (let i = x0 - 1; i <= x0 + Math.ceil(W / cell) + 1; i++) for (let j = y0 - 1; j <= y0 + Math.ceil(H / cell) + 1; j++) {
      const h = hash(i, j, f * 100 | 0), r = (h & 1023) / 1023, q = ((h >>> 10) & 1023) / 1023;
      const x = i * cell + r * cell - ox, y = j * cell + q * cell - oy;
      ctx.fillStyle = `rgba(210,220,255,${a * (0.4 + ((h >>> 20) & 15) / 25)})`;
      ctx.fillRect(x, y, f * 3.2, f * 3.2);
    }
  }
}
function drawPlanet(b, target, t) {
  const x = sx(b.x), y = sy(b.y), r = b.r * cam.z;
  if (target) { // planète qui sera saisie si l'on appuie maintenant
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + Math.sin(t * 6) * 0.15})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r + 9, 0, TAU); ctx.stroke();
  }
  const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.9);
  glow.addColorStop(0, `hsla(${b.hue},90%,65%,.35)`); glow.addColorStop(1, `hsla(${b.hue},90%,65%,0)`);
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, `hsl(${b.hue} 85% 72%)`); g.addColorStop(1, `hsl(${(b.hue + 30) % 360} 70% 28%)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  if (b.type === 'geante') { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let k = -2; k <= 2; k++) ctx.fillRect(x - r, y + k * r * 0.36 - r * 0.06, r * 2, r * 0.12); ctx.restore(); }
  if (G.visited.has(b.id)) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x, y - r - 8, 2.5, 0, TAU); ctx.fill(); }
}
function drawHole(b, t) {
  const x = sx(b.x), y = sy(b.y), r = b.r * cam.z;
  const g = ctx.createRadialGradient(x, y, r, x, y, r * 9);
  g.addColorStop(0, 'rgba(255,120,60,.55)'); g.addColorStop(0.35, 'rgba(255,60,140,.18)'); g.addColorStop(1, 'rgba(255,60,140,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 9, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.8);
  for (let k = 0; k < 3; k++) { ctx.strokeStyle = `rgba(255,${150 + k * 30},90,${0.7 - k * 0.18})`; ctx.lineWidth = (3 - k) * cam.z + 1; ctx.beginPath(); ctx.ellipse(0, 0, r * (2.3 + k * 0.8), r * (0.8 + k * 0.3), k * 0.9, 0, TAU); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(255,77,109,.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, 150 * cam.z, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
}
function drawStar(s, t) {
  const x = sx(s.x), y = sy(s.y), r = 9 * Math.max(cam.z, 0.7);
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.5 + s.ph); ctx.shadowColor = '#ffe680'; ctx.shadowBlur = 14; ctx.fillStyle = '#ffe680';
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = i * Math.PI / 5; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.restore();
}
function arrows(env) {
  const m = 26;
  for (const b of env.bodies) {
    const x = sx(b.x), y = sy(b.y);
    if (x > -b.r && x < W + b.r && y > -b.r && y < H + b.r) continue;
    const dx = x - W / 2, dy = y - H / 2, k = Math.min((W / 2 - m) / Math.abs(dx || 1e-6), (H / 2 - m) / Math.abs(dy || 1e-6));
    const ax = W / 2 + dx * k, ay = H / 2 + dy * k, a = Math.atan2(dy, dx);
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
    ctx.fillStyle = b.kind === 'hole' ? '#ff4d6d' : G.visited.has(b.id) ? 'rgba(124,216,255,.45)' : '#7cd8ff';
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.fill(); ctx.restore();
  }
}
function preview(env) {
  const p = G.p; if (!p.hook || !S.after) return;
  let x = p.x, y = p.y, vx = p.vx, vy = p.vy;
  ctx.fillStyle = '#ffcf6b';
  for (let i = 1; i <= 60; i++) {
    const [ax, ay] = gravity(x, y, env.bodies, null); vx += ax / 60; vy += ay / 60; x += vx / 60; y += vy / 60;
    if (env.bodies.some((b) => Math.hypot(x - b.x, y - b.y) < b.r + PR)) break;
    if (i % 3 === 0) { ctx.globalAlpha = 1 - i / 60; ctx.beginPath(); ctx.arc(sx(x), sy(y), 2.2, 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function draw(env, dt) {
  const t = performance.now() / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBg();
  const shx = (Math.random() - 0.5) * G.shake, shy = (Math.random() - 0.5) * G.shake;
  ctx.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr);
  const p = G.p;
  for (const s of env.stars) if (!s.taken) drawStar(s, t);
  let target = null, td = Infinity;
  if (!p.hook) for (const b of env.bodies) { const d = Math.hypot(p.x - b.x, p.y - b.y) - b.r; if (b.kind === 'planet' && d < td) { td = d; target = b; } }
  for (const b of env.bodies) {
    if (b.kind === 'hole') drawHole(b, t);
    else drawPlanet(b, b === target, t);
  }
  preview(env);
  const m = mult(), hue = 40 + (m - 1) * 35;
  G.trail.forEach((q, i) => { const a = i / G.trail.length; ctx.fillStyle = `hsla(${hue},100%,65%,${a * 0.6})`; ctx.beginPath(); ctx.arc(sx(q.x), sy(q.y), (1.5 + a * 4.5) * Math.max(cam.z, 0.7), 0, TAU); ctx.fill(); });
  if (!G.over) {
    const X = sx(p.x), Y = sy(p.y);
    if (p.hook) { ctx.strokeStyle = `hsla(${hue},100%,70%,.8)`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx(p.hook.b.x), sy(p.hook.b.y)); ctx.lineTo(X, Y); ctx.stroke(); }
    else if (holding) { ctx.strokeStyle = 'rgba(124,216,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, 14 + Math.sin(t * 12) * 3, 0, TAU); ctx.stroke(); }
    ctx.shadowColor = `hsl(${hue} 100% 60%)`; ctx.shadowBlur = 22; ctx.fillStyle = G.inv > 0 && Math.floor(t * 16) % 2 ? '#ff4d6d' : '#fff2c9';
    ctx.beginPath(); ctx.arc(X, Y, PR + 1, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
  }
  for (const q of G.parts) { ctx.globalAlpha = Math.max(0, 1 - q.t / q.life); ctx.fillStyle = q.col; ctx.fillRect(sx(q.x) - q.s / 2, sy(q.y) - q.s / 2, q.s, q.s); }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.font = '700 17px Sora, Inter, sans-serif';
  for (const q of G.popups) { ctx.globalAlpha = Math.max(0, 1 - q.t / 1.3); ctx.fillStyle = q.col; ctx.fillText(q.txt, sx(q.x), sy(q.y) - q.t * 46); }
  ctx.globalAlpha = 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  arrows(env);
}

// ---------- Interface ----------
let shown = {};
function hud(env) {
  const set = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
  set('score', String(Math.floor(G.score))); set('best', String(Math.max(best, Math.floor(G.score))));
  set('shields', '●'.repeat(Math.max(G.shields, 0)) + '○'.repeat(3 - Math.max(G.shields, 0)));
  const m = mult(); set('mult', '×' + m); $('mult').classList.toggle('zero', m === 1);
  const ms = G.mission; set('m-txt', ms.def.txt); set('m-prog', ms.done ? 'Réussie +' + ms.def.reward : ms.prog + ' / ' + ms.def.goal);
  $('m-bar').style.width = (ms.prog / ms.def.goal * 100) + '%'; $('mission').classList.toggle('done', ms.done);
  let hint = '', warn = false; const p = G.p;
  if (p.hook) hint = G.t < 12 ? 'Accroché : vous accélérez. Relâchez pour partir' : '';
  else if (G.t < 12) hint = 'Maintenez pour vous accrocher à la planète la plus proche';
  set('hint', hint); $('hint').hidden = !hint || G.over; $('hint').classList.toggle('warn', warn);
}
const isUi = (e) => e.target.closest && e.target.closest('button, .set, .ov');
cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!started || G.over || G.paused) return; holding = true; $('set').hidden = true; $('b-set').setAttribute('aria-expanded', 'false'); });
addEventListener('pointerup', () => { holding = false; });
addEventListener('pointercancel', () => { holding = false; });
addEventListener('blur', () => { holding = false; });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.code === 'Space') { if (isUi(e)) return; e.preventDefault(); if (started && !G.over && !G.paused) holding = true; }
  if (e.code === 'KeyP' && started && !G.over) togglePause();
});
addEventListener('keyup', (e) => { if (e.code === 'Space') holding = false; });
function togglePause(force) { G.paused = force ?? !G.paused; holding = false; $('paused').hidden = !G.paused; }
document.addEventListener('visibilitychange', () => { if (document.hidden && started && !G.over) togglePause(true); });
$('b-resume').addEventListener('click', () => togglePause(false));
let started = false;
$('b-start').addEventListener('click', () => { started = true; $('start').hidden = true; });
$('b-again').addEventListener('click', () => newGame());
$('b-new').addEventListener('click', () => { newGame(); $('set').hidden = true; $('b-set').setAttribute('aria-expanded', 'false'); });
$('b-set').addEventListener('click', () => { const o = $('set').hidden; $('set').hidden = !o; $('b-set').setAttribute('aria-expanded', String(o)); });
const fmt = (v, d) => String(+v.toFixed(d)).replace('.', ',');
function bindSettings() {
  const upd = () => {
    $('v-grav').textContent = '×' + fmt(S.grav, 2); $('v-boost').textContent = '×' + fmt(S.boost, 1); $('v-spin').textContent = S.spin + ' px/s²'; $('v-round').textContent = fmt(S.round, 1);
    try { localStorage.setItem('oh-proto-v6', JSON.stringify(S)); } catch {}
  };
  $('s-grav').value = S.grav; $('s-boost').value = S.boost; $('s-spin').value = S.spin; $('s-round').value = S.round; $('s-after').checked = S.after;
  $('s-grav').addEventListener('input', (e) => { S.grav = +e.target.value; upd(); });
  $('s-boost').addEventListener('input', (e) => { S.boost = +e.target.value; upd(); });
  $('s-spin').addEventListener('input', (e) => { S.spin = +e.target.value; upd(); });
  $('s-round').addEventListener('input', (e) => { S.round = +e.target.value; upd(); });
  $('s-after').addEventListener('change', (e) => { S.after = e.target.checked; upd(); });
  upd();
}
bindSettings();

// ---------- Boucle ----------
newGame();
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  const env = around(G.p.x, G.p.y, 2);
  if (started && !G.paused && !G.over) {
    acc += dt; G.t += dt;
    while (acc >= STEP && !G.over) { step(STEP, env); acc -= STEP; }
    if (G.mission.done && G.t > G.mNext) nextMission();
  } else acc = 0;
  if (!G.paused) {
    for (const q of G.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96; }
    G.parts = G.parts.filter((q) => q.t < q.life);
    for (const q of G.popups) q.t += dt; G.popups = G.popups.filter((q) => q.t < 1.3);
    G.shake *= Math.exp(-8 * dt);
    if (!G.over) { G.trail.push({ x: G.p.x, y: G.p.y }); if (G.trail.length > 70) G.trail.shift(); }
  }
  const speed = Math.hypot(G.p.vx, G.p.vy);
  const base = Math.max(0.5, Math.min(1.15, Math.min(W, H) / 820));
  const tz = base * (1 - Math.min(speed / MAXS, 1) * 0.3), k = 1 - Math.exp(-3 * dt);
  cam.z += (tz - cam.z) * k;
  cam.x += (G.p.x + G.p.vx * 0.25 - cam.x) * k; cam.y += (G.p.y + G.p.vy * 0.25 - cam.y) * k;
  draw(env, dt); hud(env);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

globalThis.__T = { get G() { return G; }, step, newGame, around, draw, hud, chunk, S, setHold(v) { holding = v; }, go() { started = true; } };
}
