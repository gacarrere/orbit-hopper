// Mesure de la fronde : ce que le joueur gagne en vitesse, planète après planète. node orbite-fronde.mjs <i>
import * as M from './orbite-model.mjs';
import { evaluate } from './orbite-bot.mjs';
const BASE = { law: 'kepler', kMin: 1.5, kMax: 2.5, tailDamp: 8, tailFrom: 5, glideAll: true, omegaMax: 2 * Math.PI, fronde: 0, floorPad: 2, vmax: 0 };
const H = { sigma: 0.08, slow: true, wc: Math.PI, slowMin: 0.35, assist: 0, targeted: true, greedy: true, holes: false };
const ROWS = [
  ['Prototype publié (sans fronde), joueur qui cherche la vitesse', {}],
  ['Fronde +250, k fixe 2,5, plancher au ras du sol, laisse dès 8 r', { kMin: 2.5, omegaMax: 0, fronde: 250, tailFrom: 8, vmax: 900 }],
  ['Fronde +350, idem', { kMin: 2.5, omegaMax: 0, fronde: 350, tailFrom: 8, vmax: 900 }],
  ['Fronde +250, sans laisse', { kMin: 2.5, omegaMax: 0, fronde: 250, tailDamp: 0, vmax: 900 }],
  ['Fronde +250, k fixe 2, laisse dès 8 r', { kMin: 2, kMax: 2, omegaMax: 0, fronde: 250, tailFrom: 8, vmax: 900 }],
];
const [name, cfg] = ROWS[+process.argv[2]];
Object.assign(M.CFG, BASE, cfg);
console.log(JSON.stringify({ name, ...evaluate(H, 24) }));
