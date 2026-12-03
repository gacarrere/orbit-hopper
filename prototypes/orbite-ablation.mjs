// node orbite-ablation.mjs <index> : une ligne d'ablation (lancées en parallèle)
import * as M from './orbite-model.mjs';
import { evaluate } from './orbite-bot.mjs';
const BASE = { law: 'kepler', kMin: 1.5, kMax: 2.5, tailDamp: 8, glideAll: true, omegaMax: 0 };
const H = { sigma: 0.08, slow: true, wc: Math.PI, slowMin: 0.35, assist: 6, targeted: true };
const ROWS = [
  ['Complet, ω ≤ 360°/s', { omegaMax: 2 * Math.PI }, H],
  ['Complet, sans limite de ω', {}, H],
  ['Sans ralenti', { omegaMax: 2 * Math.PI }, { ...H, slow: false }],
  ['Sans aide à la visée', { omegaMax: 2 * Math.PI }, { ...H, assist: 0 }],
  ['Sans ralenti ni aide', { omegaMax: 2 * Math.PI }, { ...H, slow: false, assist: 0 }],
  ['Joueur moins précis (±150 ms)', { omegaMax: 2 * Math.PI }, { ...H, sigma: 0.15 }],
  ['Sans amortissement de la laisse', { omegaMax: 2 * Math.PI, tailDamp: 0 }, H],
  ['Avec trous noirs', { omegaMax: 2 * Math.PI }, { ...H, holes: true }],
];
const [name, cfg, v] = ROWS[+process.argv[2]];
Object.assign(M.CFG, BASE, cfg);
console.log(JSON.stringify({ name, ...evaluate(v, 30) }));
