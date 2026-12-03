// Vitesse de progression vers l'extérieur d'un joueur qui vise la voisine la plus éloignée du départ.
import * as M from './orbite-model.mjs';
import { runOne } from './orbite-bot.mjs';
Object.assign(M.CFG, { law: 'kepler', kMin: 1.5, kMax: 2.5, tailDamp: 8, glideAll: true, omegaMax: 2 * Math.PI });
const V = { sigma: 0.08, slow: true, wc: Math.PI, slowMin: 0.35, assist: 0, targeted: true, outward: true, maxHops: 25, holes: true };
const rows = [];
for (let i = 1; i <= 24; i++) { const r = runOne(V, i); rows.push(r); }
// distance atteinte à t = 15, 30, 60, 90 s (temps de jeu)
for (const T of [15, 30, 60, 90]) {
  const d = rows.map((r) => { let best = 0; for (const [t, x] of r.prog) if (t <= T) best = x; return best; }).sort((a, b) => a - b);
  console.log('t=' + T + 's  distance p10/p50/p90', d[Math.floor(d.length * .1)], d[Math.floor(d.length * .5)], d[Math.floor(d.length * .9)]);
}
console.log('fins', rows.map((r) => r.end + ':' + r.hops).join(', '));
