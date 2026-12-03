const C = 800, PR = 6, MAXS = 760, STEP = 1 / 240, KP = 3270, KH = 2.2e7;
const TAU = Math.PI * 2;
const S = { grav: 1, boost: 3 };

const hash = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const mkRng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };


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
const res = [];
for (let k = 0; k < 30; k++) {
  seed = 1000 + k * 7919; chunks = new Map();
  const b0 = chunk(0, 0).bodies[0], d = b0.r * 2.6;
  let x = b0.x, y = b0.y - d, vx = Math.sqrt(KP * b0.r * b0.r / d), vy = 0, t = 0, out = 'stable 30 s';
  while (t < 30) {
    const env = around(x, y, 2);
    const [ax, ay] = gravity(x, y, env.bodies, null);
    vx += ax * STEP; vy += ay * STEP; x += vx * STEP; y += vy * STEP; t += STEP;
    const hit = env.bodies.find((b) => Math.hypot(x - b.x, y - b.y) < b.r + PR);
    if (hit) { out = (hit === b0 ? 'chute sur départ' : 'chute ailleurs') + ' à ' + t.toFixed(1) + ' s'; break; }
    if (Math.hypot(x - b0.x, y - b0.y) > 400) { out = 'échappé à ' + t.toFixed(1) + ' s'; break; }
  }
  res.push(out);
}
const tally = {}; for (const r of res) { const key = r.replace(/ à .*/, ''); tally[key] = (tally[key] || 0) + 1; }
console.log(tally); console.log(res.filter(r => !r.startsWith('stable')).slice(0, 10).join(' | '));
