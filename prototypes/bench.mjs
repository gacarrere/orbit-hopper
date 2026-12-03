import fs from 'node:fs';
import vm from 'node:vm';
// Faux navigateur : assez pour exécuter le vrai script de la page (logique, rendu, interface).
const els = new Map();
const el = (id) => { if (!els.has(id)) els.set(id, { id, textContent: '', hidden: false, value: '1', checked: false, disabled: false, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, setAttribute() {}, focus() {}, closest: () => null, getContext: () => ctx, width: 0, height: 0 }); return els.get(id); };
const grad = { addColorStop() {} };
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => (/Gradient$/.test(k) ? grad : undefined)), set: (t, k, v) => { t[k] = v; return true; } });
const sandbox = {
  document: { getElementById: el, addEventListener() {}, hidden: false, activeElement: null },
  addEventListener() {}, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
  performance: { now: () => 0 }, requestAnimationFrame() {}, localStorage: { getItem: () => null, setItem() {} },
  setTimeout: (f) => 0, Math, JSON, Set, Map, Object, String, Number, Array, Infinity, console,
};
sandbox.globalThis = sandbox; sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('harness-game.js', 'utf8'), sandbox);
const T = sandbox.__T, STEP = 1 / 240;
T.go();
const run = (secs) => { for (let t = 0; t < secs; t += STEP) { const g = T.G; if (g.over) return; T.step(STEP, T.around(g.p.x, g.p.y, 2)); } };
const speed = () => Math.round(Math.hypot(T.G.p.vx, T.G.p.vy));
const b0 = () => T.chunk(0, 0).bodies[0];

// 1. Depuis l'orbite de départ : accroché pendant t, puis relâché 1,5 s
console.log('1. Plonger depuis l’orbite de départ puis relâcher :');
for (const hold of [0.5, 1.0, 1.5, 2.5]) {
  T.newGame(); T.setHold(true); run(hold); const vh = speed(); T.setHold(false); run(1.5);
  const d = Math.round(Math.hypot(T.G.p.x - b0().x, T.G.p.y - b0().y));
  console.log(`   accroché ${hold} s : ${vh} px/s au relâchement, ${speed()} px/s 1,5 s plus tard, à ${d} px du départ, boucliers ${T.G.shields}${T.G.over ? ' (perdu)' : ''}`);
}
// 2. Foncer droit sur une planète à 400 px/s
const aim = (hold) => {
  T.newGame(); const b = b0(), p = T.G.p; p.x = b.x + 300; p.y = b.y; p.vx = -400; p.vy = 0; p.hook = null;
  T.setHold(hold); run(1.2); const v = speed(); T.setHold(false); run(0.8);
  return `${v} px/s après 1,2 s, boucliers ${T.G.shields}`;
};
console.log('2. Foncer droit sur une planète (400 px/s) :');
console.log('   en maintenant      : ' + aim(true));
console.log('   sans rien faire    : ' + aim(false));
// 3. Rendu et interface : une image complète sans erreur
T.newGame(); T.setHold(true); run(0.5);
T.draw(T.around(T.G.p.x, T.G.p.y, 2), 1 / 60); T.hud(T.around(T.G.p.x, T.G.p.y, 2));
console.log('3. Rendu et interface exécutés sans erreur ; consigne affichée : « ' + els.get('hint').textContent + ' »');
