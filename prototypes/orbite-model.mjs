// Modèle physique candidat pour « Orbite » — bibliothèque partagée par les bancs d'essai.
// Unités : px, s. Planètes fixes. Gravité en 1/r² à portée limitée.
// Accroche = la planète saisie tire k fois plus fort, et ne faiblit plus au-delà de 5 rayons.

export const TAU = Math.PI * 2;
export const PR = 6;            // rayon du vaisseau
export const MARGIN = 8;        // marge de sécurité au-dessus de la surface
export const STEP = 1 / 240;
export const T_REF = 3.0;       // période d'une orbite circulaire à 3 rayons, identique pour toutes les tailles
export const CFG = { kMax: 2.5, kMin: 1, tailDamp: 0, glideAll: false, law: 'kepler', springW: 2, omegaMax: 0,
  fronde: 0, frondeZone: 1.2, frondeHalf: 0.6, tailFrom: 5, vmax: 0, floorPad: 2 };
// fronde (px/s) : vitesse ajoutée au lâcher pour un frôlement parfait ; la charge (0..1) monte quand on frôle
// la planète saisie (à moins de frondeZone·r de la surface) et retombe de moitié toutes les frondeHalf s.
// omegaMax (rad/s) : tension maximale ; le périastre accroché reste ≥ √(|h|/ωmax), donc ω ≤ ωmax
// law 'kepler' : k·μ/d² jusqu'à rt puis constante ; law 'log' : k·μ/(d·3r), égale à μ/d² à 3 rayons (orbites en rosette) // réglables par les bancs d'essai
export const MU_HOLE = 2.2e7;

// densité constante : mu ∝ r³, donc la période à 3 rayons ne dépend pas de la taille
export const muOf = (r) => (4 * Math.PI ** 2 * (3 * r) ** 3) / T_REF ** 2;

export function planet(x, y, r) {
  return { kind: 'planet', x, y, r, mu: muOf(r), r1: 5 * r, r2: 9 * r, rt: 5 * r };
}
export function hole(x, y) {
  return { kind: 'hole', x, y, r: 16, mu: MU_HOLE, r1: 200, r2: 380, rt: 200 };
}

const smooth = (b, d) => {
  if (d <= b.r1) return 1;
  if (d >= b.r2) return 0;
  const u = (d - b.r1) / (b.r2 - b.r1);
  return 1 - u * u * (3 - 2 * u);
};
/** Force radiale (vers le centre, par unité de masse) d'un corps libre. */
export const fFree = (b, d) => (b.mu / (d * d)) * smooth(b, d);
/** Corps saisi. Potentiel total accroché : k·A(d) + B(d) (linéaire en k, ce qui rend safeK exact).
 *  'kepler' : A = −μ/d jusqu'à rt puis force constante ; B = 0.
 *  'spring' : A = −μ/d ; B = laisse élastique ½·c·d², c = (CFG.springW)². Orbites en rosette, toujours liées. */
export const springC = () => CFG.springW * CFG.springW;
export const fHook = (b, d, k) => {
  if (CFG.law === 'spring') return (k * b.mu) / (d * d) + springC() * Math.min(d, b.rt);
  return (k * b.mu) / Math.min(d, b.rt) ** 2;
};
export const phiA = (b, d) => (CFG.law === 'spring' || d <= b.rt ? -b.mu / d : -b.mu / b.rt + (b.mu / b.rt ** 2) * (d - b.rt));
export const phiB = (b, d) => {
  if (CFG.law !== 'spring') return 0;
  const c = springC();
  return d <= b.rt ? 0.5 * c * d * d : 0.5 * c * b.rt * b.rt + c * b.rt * (d - b.rt);
};
export const phiHook = (b, d, k) => k * phiA(b, d) + phiB(b, d);

/** Potentiel libre, obtenu par intégration numérique de la force (table par corps, mise en cache). */
const phiCache = new WeakMap();
export function phiFree(b, d) {
  let t = phiCache.get(b);
  if (!t) {
    // phi(d) = −∫_d^∞ f ; f = 0 au-delà de r2. Table sur [0.5 r, r2], pas fin.
    const n = 4000, lo = b.r * 0.5, hi = b.r2, h = (hi - lo) / n, tab = new Float64Array(n + 1);
    tab[n] = 0;
    for (let i = n - 1; i >= 0; i--) {
      const a = lo + i * h, c = a + h, m = (a + c) / 2;
      tab[i] = tab[i + 1] - (h / 6) * (fFree(b, a) + 4 * fFree(b, m) + fFree(b, c));
    }
    t = { lo, h, n, tab };
    phiCache.set(b, t);
  }
  if (d >= b.r2) return 0;
  const u = (d - t.lo) / t.h, i = Math.max(0, Math.min(t.n - 1, Math.floor(u))), f = u - i;
  return t.tab[i] * (1 - f) + t.tab[i + 1] * f;
}
/** Énergie potentielle « en plus » quand on est accroché à b avec k. Toujours croissante avec d. */
export const extra = (b, d, k) => phiHook(b, d, k) - phiFree(b, d);

/** Multiplicateur sûr : le plus grand k ≤ K_MAX dont l'orbite (corps seul) ne descend pas sous la marge.
 *  Condition exacte pour un potentiel central à un seul minimum effectif :
 *  v²/2 + k·φ(r) < h²/(2 Rs²) + k·φ(Rs)  ⇔  k < (h²/Rs² − v²) / (2 (φ(r) − φ(Rs))). */
export function safeK(b, s) {
  const rx = s.x - b.x, ry = s.y - b.y, d = Math.hypot(rx, ry);
  const h = rx * s.vy - ry * s.vx, v2 = s.vx * s.vx + s.vy * s.vy;
  const Rs = Math.max(b.r + PR + MARGIN, CFG.omegaMax ? Math.sqrt(Math.abs(h) / CFG.omegaMax) : 0);
  if (d <= Rs) return CFG.kMin;
  // v²/2 + k·A(d) + B(d) < h²/(2Rs²) + k·A(Rs) + B(Rs)
  const den = 2 * (phiA(b, d) - phiA(b, Rs));
  const ks = (h * h / (Rs * Rs) - v2 - 2 * (phiB(b, d) - phiB(b, Rs))) / den;
  return Math.max(CFG.kMin, Math.min(CFG.kMax, ks * 0.98));
}

export function accel(s, bodies) {
  let ax = 0, ay = 0;
  for (const b of bodies) {
    const dx = b.x - s.x, dy = b.y - s.y, d = Math.hypot(dx, dy);
    const f = s.hook && s.hook.b === b ? fHook(b, d, s.hook.k) : fFree(b, d);
    ax += (dx / d) * f; ay += (dy / d) * f;
  }
  return [ax, ay];
}
/** Énergie mécanique « normale » (sans accroche) : c'est celle que le joueur garde en lâchant. */
export function energy(s, bodies) {
  let e = 0.5 * (s.vx * s.vx + s.vy * s.vy);
  for (const b of bodies) e += phiFree(b, Math.hypot(s.x - b.x, s.y - b.y));
  return e;
}

/** Glissade de secours (accroché seulement) : la vitesse radiale entrante devient tangentielle, la norme est conservée. */
function floorGlide(s, bodies) {
  if (!s.hook) return false;
  let hit = false;
  for (const b of CFG.glideAll ? bodies : [s.hook.b]) {
    if (b.kind === 'hole') continue;
    const rx = s.x - b.x, ry = s.y - b.y, d = Math.hypot(rx, ry);
    // planète saisie : plancher relevé avec la vitesse, pour que ω ne dépasse jamais ωmax (tension maximale)
    const hm = Math.abs(rx * s.vy - ry * s.vx);
    const m = Math.max(b.r + PR + CFG.floorPad, b === s.hook.b && CFG.omegaMax ? Math.sqrt(hm / CFG.omegaMax) : 0);
    if (d >= m) continue;
    const ux = rx / d, uy = ry / d, tx = -uy, ty = ux;
    const vr = s.vx * ux + s.vy * uy;
    let vt = s.vx * tx + s.vy * ty;
    if (vr < 0) { vt = (vt >= 0 ? 1 : -1) * Math.hypot(vt, vr); s.vx = vt * tx; s.vy = vt * ty; }
    s.x = b.x + ux * m; s.y = b.y + uy * m;
    hit = true;
  }
  return hit;
}

/** Un pas de Verlet vitesse (kick-drift-kick), symplectique : l'énergie ne dérive pas. */
export function stepVerlet(s, bodies, dt = STEP) {
  let [ax, ay] = s.a || accel(s, bodies);
  s.vx += ax * dt / 2; s.vy += ay * dt / 2;
  s.x += s.vx * dt; s.y += s.vy * dt;
  [ax, ay] = accel(s, bodies);
  s.vx += ax * dt / 2; s.vy += ay * dt / 2;
  s.a = [ax, ay];
  tailDamp(s, dt);
  const g = floorGlide(s, bodies);
  if (s.hook && CFG.fronde) {
    const b = s.hook.b, sd = Math.hypot(s.x - b.x, s.y - b.y) - b.r - PR;
    const close = Math.max(0, Math.min(1, 1 - sd / (CFG.frondeZone * b.r)));
    s.hook.charge = Math.max((s.hook.charge || 0) * Math.pow(0.5, dt / CFG.frondeHalf), close);
  }
  if (!s.hook && CFG.vmax) { const v = Math.hypot(s.vx, s.vy); if (v > CFG.vmax) { const nv = CFG.vmax + (v - CFG.vmax) * Math.exp(-1.5 * dt); s.vx *= nv / v; s.vy *= nv / v; } }
  return g;
}
/** Vitesse après la fronde, si l'on lâche maintenant. */
export function releaseVel(s) {
  const v = Math.hypot(s.vx, s.vy), add = s.hook && CFG.fronde ? CFG.fronde * (s.hook.charge || 0) : 0;
  return v > 0 ? [s.vx * (v + add) / v, s.vy * (v + add) / v] : [0, 0];
}
/** Au-delà de rt, accroché : la vitesse radiale sortante est amortie (la « laisse » retient). */
function tailDamp(s, dt) {
  if (!s.hook || !CFG.tailDamp) return;
  const b = s.hook.b, rx = s.x - b.x, ry = s.y - b.y, d = Math.hypot(rx, ry);
  if (d <= CFG.tailFrom * b.r) return;
  const ux = rx / d, uy = ry / d, vr = s.vx * ux + s.vy * uy;
  if (vr <= 0) return;
  const nv = vr * Math.exp(-CFG.tailDamp * dt);
  s.vx += (nv - vr) * ux; s.vy += (nv - vr) * uy;
}
/** Euler semi-implicite (celui des prototypes v1–v5), pour comparaison. */
export function stepEuler(s, bodies, dt = STEP) {
  const [ax, ay] = accel(s, bodies);
  s.vx += ax * dt; s.vy += ay * dt;
  s.x += s.vx * dt; s.y += s.vy * dt;
  s.a = null;
  return floorGlide(s, bodies);
}
export function hookTo(s, b) { s.hook = { b, k: safeK(b, s), r0: Math.hypot(s.x - b.x, s.y - b.y) }; s.a = null; }
export function release(s) { [s.vx, s.vy] = releaseVel(s); s.hook = null; s.a = null; }
/** Jauge : énergie (v²/2) gagnée si l'on lâche maintenant. Exacte, même avec d'autres planètes autour. */
export const gauge = (s) => {
  const b = s.hook.b, d = Math.hypot(s.x - b.x, s.y - b.y);
  return extra(b, s.hook.r0, s.hook.k) - extra(b, d, s.hook.k);
};
export const touching = (s, bodies) => bodies.find((b) => Math.hypot(s.x - b.x, s.y - b.y) < b.r + PR);

export const mkRng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
