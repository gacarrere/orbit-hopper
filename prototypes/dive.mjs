const src = await import('node:fs').then(fs => fs.readFileSync('sim.mjs', 'utf8'));
const lib = src.slice(0, src.indexOf('const res = [];'));
const run = new Function(lib + `
return function (boost, dmul, rel) {
  S.boost = boost; seed = 4242; chunks = new Map();
  const b0 = chunk(0, 0).bodies[0], d = b0.r * dmul;
  let x = b0.x, y = b0.y - d, vx = Math.sqrt(KP * b0.r * b0.r / d), vy = 0, t = 0, minS = 1e9;
  while (t < 6) {
    const env = around(x, y, 2), hooked = t < rel ? b0 : null;
    const [ax, ay] = gravity(x, y, env.bodies, hooked);
    vx += ax * STEP; vy += ay * STEP; x += vx * STEP; y += vy * STEP; t += STEP;
    minS = Math.min(minS, Math.hypot(x - b0.x, y - b0.y) - b0.r);
    if (env.bodies.some(b => Math.hypot(x - b.x, y - b.y) < b.r + PR)) return 'crash ' + t.toFixed(2) + 's';
    if (Math.hypot(x - b0.x, y - b0.y) > 9 * b0.r) return 'projeté (v=' + Math.round(Math.hypot(vx, vy)) + ', rase ' + Math.round(minS) + ' px)';
  }
  return 'reste en orbite';
};`)();
for (const [k, dm] of [[3, 2.6], [2, 4]]) {
  console.log('accroche ×' + k + ', départ à ' + dm + ' rayons :');
  for (const rel of [0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.6]) console.log('   relâché à ' + rel + ' s → ' + run(k, dm, rel));
}
