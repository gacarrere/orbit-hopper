// Banc du bac à sable : node prototypes/bac-a-sable-banc.mjs
// Charge le vrai code physique de bac-a-sable.html (entre les marqueurs <physique>) et vérifie
// 1) la cohérence : chaque changement de vitesse s'explique par la loi annoncée ;
// 2) le ressenti : vitesse gagnée par une plongée, et nombre de planètes qu'on peut atteindre.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const html = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'bac-a-sable.html'), 'utf8');
const code = html.slice(html.indexOf('// <physique>'), html.indexOf('// </physique>'));
const ctx = { Math, Float64Array, Object, Infinity, NaN, Number, Set, Map };
vm.createContext(ctx);
vm.runInContext(code + '\nglobalThis.P = { CIBLE, MONDE, choisirCible, actualiserMonde, planetesZone, PHYS, creerMonde, planete, pas, appuyer, lacher, energie, potentiel, vitesse, distance, revenir, prediction, pointOrbite, planeteProche };', ctx);
const P = ctx.P;
const DT = P.PHYS.dt;

const lignes = [];
const ok = (cond) => (cond ? 'OK ' : 'ÉCHEC');
const note = (cond, titre, detail) => lignes.push(`${ok(cond)}  ${titre.padEnd(58)} ${detail}`);
const pct = (x) => (100 * x).toFixed(3).replace('.', ',') + ' %';
const run = (m, s) => { for (let t = 0; t < s; t += DT) P.pas(m); };
const seule = (cfg) => P.creerMonde(1, cfg, [P.planete(0, 0, 30, 0)]);

lignes.push('— Cohérence —');

// 1. Vol libre : énergie conservée sur une orbite de 60 s (20 tours)
{
  const m = seule({}); const E0 = P.energie(m); let pire = 0;
  for (let t = 0; t < 60; t += DT) { P.pas(m); pire = Math.max(pire, Math.abs(P.energie(m) / E0 - 1)); }
  note(pire < 1e-3, 'Vol libre, orbite de départ, 60 s : écart d\'énergie max', pct(pire));
}

// 2. Vol libre dans le vrai monde, 200 lancers au hasard de 6 s (hors contacts)
{
  let pire = 0, n = 0;
  for (let i = 0; i < 200; i++) {
    const m = P.creerMonde(1); const a = (i / 200) * 2 * Math.PI, v = 150 + (i % 7) * 90;
    m.joueur.vx = Math.cos(a) * v; m.joueur.vy = Math.sin(a) * v;
    const E0 = P.energie(m), echelle = Math.abs(E0) + v * v;
    for (let t = 0; t < 6; t += DT) { P.pas(m); if (m.chocs) break; pire = Math.max(pire, Math.abs(P.energie(m) - E0) / echelle); }
    n++;
  }
  note(pire < 2e-3, `Vol libre, vrai monde, ${n} lancers de 6 s : écart d'énergie max`, pct(pire));
}

// 3. Gravité renforcée : pendant la prise, l'énergie (avec le puits ×k) est conservée,
//    et la vitesse de sortie suit v² = v0² + 2(k−1)μ(1/r_lâcher − 1/r_prise) pour r < 5 rayons.
{
  for (const k of [1.5, 2.5, 4]) {
    const m = seule({ action: 'gravite', k }); const p = m.planetes[0];
    const r0 = P.distance(m, p), v0 = P.vitesse(m);
    P.appuyer(m); const E0 = P.energie(m); let pire = 0, rmin = Infinity;
    // descendre jusqu'à 1,4 rayon (avant le contact)
    while (P.distance(m, p) > 1.4 * p.R && m.t < 5) { P.pas(m); pire = Math.max(pire, Math.abs(P.energie(m) / E0 - 1)); rmin = Math.min(rmin, P.distance(m, p)); }
    const r1 = P.distance(m, p); const info = P.lacher(m);
    const attendu = Math.sqrt(v0 * v0 + 2 * (k - 1) * p.mu * (1 / r1 - 1 / r0));
    // remonter à r0 en vol libre et mesurer la vitesse
    let vR0 = NaN; for (let t = 0; t < 5; t += DT) { P.pas(m); if (P.distance(m, p) >= r0) { vR0 = P.vitesse(m); break; } }
    const err = Math.abs(vR0 / attendu - 1);
    note(pire < 1e-3 && err < 5e-3, `Gravité ×${String(k).replace('.', ',')} : énergie pendant la prise / gain au lâcher`, `${pct(pire)} / ${Math.round(v0)} → ${Math.round(vR0)} px/s à 3 rayons (formule ${Math.round(attendu)}, écart ${pct(err)})`);
  }
}

// 4. Corde : la vitesse suit v = v0 × L0 / L (moment cinétique conservé)
{
  for (const tr of [60, 120, 240]) {
    const m = seule({ action: 'corde', treuil: tr }); const p = m.planetes[0];
    const v0 = P.vitesse(m); P.appuyer(m); const L0 = m.prise.L;
    const h0 = (m.joueur.x * m.joueur.vy - m.joueur.y * m.joueur.vx); let pire = 0;
    while (m.prise.L > m.prise.p.R + 12 && m.t < 10) { P.pas(m); const h = m.joueur.x * m.joueur.vy - m.joueur.y * m.joueur.vx; pire = Math.max(pire, Math.abs(h / h0 - 1)); }
    const L = P.distance(m, p), j = m.joueur;
    const vt = Math.abs(j.x * j.vy - j.y * j.vx) / L, err = Math.abs(vt / (v0 * L0 / L) - 1);
    note(pire < 5e-3 && err < 5e-3, `Corde, treuil ${tr} px/s : moment cinétique / loi v_t = v0·L0/L`, `${pct(pire)} / v_t ${Math.round(v0)} → ${Math.round(vt)} px/s (loi ${Math.round(v0 * L0 / L)}, écart ${pct(err)}) ; vitesse totale ${Math.round(P.vitesse(m))} avec le treuil`);
  }
}

// 5. Contacts : rebond et glissade gardent la norme de la vitesse
for (const choc of ['rebond', 'glisse']) {
  const m = seule({ choc }); const p = m.planetes[0];
  m.joueur.x = 0; m.joueur.y = -60; m.joueur.vx = 120; m.joueur.vy = 500;
  let vAvant = 0; while (!m.chocs && m.t < 2) { vAvant = P.vitesse(m); P.pas(m); }
  const err = Math.abs(P.vitesse(m) / vAvant - 1);
  note(m.chocs > 0 && err < 0.01, `Contact « ${choc} » : norme de la vitesse conservée`, `${Math.round(vAvant)} → ${Math.round(P.vitesse(m))} px/s (écart ${pct(err)})`);
}

// 6. La trajectoire affichée est celle qu'on suit vraiment en lâchant
{
  let pire = 0;
  for (const cfg of [{ action: 'gravite' }, { action: 'corde' }]) for (let d = 0.1; d < 1.2; d += 0.1) {
    const m = P.creerMonde(1, cfg); P.appuyer(m); run(m, d);
    const pts = P.prediction(m); P.lacher(m);
    for (let i = 0; i < pts.length; i += 2) { P.pas(m); if (m.chocs) break; pire = Math.max(pire, Math.hypot(m.joueur.x - pts[i], m.joueur.y - pts[i + 1])); }
  }
  note(pire < 0.5, 'Trajectoire prédite = trajectoire réelle (22 lâchers, 1,6 s)', `écart max ${pire.toFixed(3).replace('.', ',')} px`);
}

// 7. Orbite imposée (Kepler pur, loin = 1) : continuité à l'appui, orbite exacte, forme selon l'angle, jamais sous la surface
{
  let saut = 0, ecartR = 0, ecartE = 0, sous = 0, sens = 0, cercles = 0, n = 0;
  for (const taille of ['distance', 'vitesse']) for (let i = 0; i < 400; i++) {
    const m = seule({ action: 'orbite', taille, loin: 1 }); const p = m.planetes[0];
    const ang = (i / 400) * 2 * Math.PI, d = (1.3 + (i % 9) * 0.8) * p.R, v = 80 + (i % 13) * 40, dir = ((i * 37) % 360) * Math.PI / 180;
    m.joueur.x = Math.cos(ang) * d; m.joueur.y = Math.sin(ang) * d; m.joueur.vx = Math.cos(dir) * v; m.joueur.vy = Math.sin(dir) * v;
    const x0 = m.joueur.x, y0 = m.joueur.y, h0 = x0 * m.joueur.vy - y0 * m.joueur.vx;
    P.appuyer(m); const o = m.prise; n++;
    saut = Math.max(saut, Math.hypot(m.joueur.x - x0, m.joueur.y - y0));
    if (Math.sign(m.joueur.x * m.joueur.vy - m.joueur.y * m.joueur.vx) !== Math.sign(h0 || 1)) sens++;
    const K = o.K, E0 = 0.5 * P.vitesse(m) ** 2 - K / P.distance(m, p);
    let rmin = Infinity, rmax = 0;
    for (let t = 0; t < 4; t += DT) { P.pas(m); if (!m.prise) break; const r = P.distance(m, p); rmin = Math.min(rmin, r); rmax = Math.max(rmax, r); ecartE = Math.max(ecartE, Math.abs((0.5 * P.vitesse(m) ** 2 - K / r) / E0 - 1)); }
    if (rmin < o.a * (1 - o.e) * (1 - 1e-9) || rmax > o.a * (1 + o.e) * (1 + 1e-9)) ecartR++; // jamais hors de l'ellipse
    if (rmin < p.R + 3) sous++;
  }
  // arrivée perpendiculaire = cercle
  for (const d of [1.5, 3, 6]) { const m = seule({ action: 'orbite' }); const p = m.planetes[0]; m.joueur.x = 0; m.joueur.y = -d * p.R; m.joueur.vx = 300; m.joueur.vy = 0; P.appuyer(m); if (m.prise.e < 1e-9) cercles++; }
  note(saut < 1e-6, `Orbite imposée, ${n} appuis : la position ne saute pas à l'appui`, `saut max ${saut.toExponential(1)} px`);
  note(ecartE < 1e-9 && !ecartR, 'Orbite imposée : trajectoire = ellipse calculée (énergie de Kepler)', `écart ${ecartE.toExponential(1)}`);
  note(sous === 0 && sens === 0, 'Orbite imposée : jamais sous la surface, sens de rotation gardé', `${sous} sous la surface, ${sens} sens inversés`);
  note(cercles === 3, 'Arrivée perpendiculaire = orbite ronde', `${cercles} / 3`);
}

// 7 bis. Ralentissement au loin adouci (loin < 1) : même ovale, vitesse = v_accroche·(v_Kepler/v_accroche)^loin,
//        durée du tour conforme à celle annoncée, et écart de vitesse loin/près = celui de Kepler à la puissance loin.
for (const loin of [0.5, 0]) {
  let horsOvale = 0, ecartV = 0, ecartT = 0, n = 0; const rap = [];
  for (let i = 0; i < 60; i++) {
    const m = seule({ action: 'orbite', loin }); const p = m.planetes[0];
    const ang = (i / 60) * 2 * Math.PI, d = (2 + (i % 7) * 2.5) * p.R, v = 120 + (i % 5) * 60, dir = ang + Math.PI / 2 + 0.2 + (i % 4) * 0.25;
    m.joueur.x = Math.cos(ang) * d; m.joueur.y = Math.sin(ang) * d; m.joueur.vx = Math.cos(dir) * v; m.joueur.vy = Math.sin(dir) * v;
    P.appuyer(m); const o = m.prise; n++;
    const b = o.a * Math.sqrt(1 - o.e * o.e), cw = Math.cos(o.w), sw = Math.sin(o.w);
    let tour = 0, angPrec = Math.atan2(m.joueur.y, m.joueur.x), tFin = NaN, vmin = Infinity, vmax = 0;
    for (let t = 0; t < o.periode * 1.2 + 1; t += DT) {
      P.pas(m); if (!m.prise) break;
      const X = m.joueur.x - p.x, Y = o.sens * (m.joueur.y - p.y), xp = X * cw + Y * sw, yp = -X * sw + Y * cw;
      horsOvale = Math.max(horsOvale, Math.abs(((xp + o.a * o.e) / o.a) ** 2 + (yp / b) ** 2 - 1));
      const r = Math.hypot(X, Y), vk = Math.sqrt(o.K * (2 / r - 1 / o.a)), vAtt = o.vRef * (vk / o.vRef) ** loin, vv = P.vitesse(m);
      ecartV = Math.max(ecartV, Math.abs(vv / vAtt - 1)); vmin = Math.min(vmin, vv); vmax = Math.max(vmax, vv);
      const an = Math.atan2(m.joueur.y, m.joueur.x); let da = an - angPrec; da -= 2 * Math.PI * Math.round(da / (2 * Math.PI)); tour += Math.abs(da); angPrec = an;
      if (tour >= 2 * Math.PI && !Number.isFinite(tFin)) tFin = m.t;
    }
    if (Number.isFinite(tFin)) ecartT = Math.max(ecartT, Math.abs(tFin / o.periode - 1));
    if (o.e > 0.5) rap.push(`${(vmin / vmax).toFixed(2).replace('.', ',')} (Kepler ${((1 - o.e) / (1 + o.e)).toFixed(2).replace('.', ',')})`);
  }
  note(horsOvale < 1e-6 && ecartV < 1e-6 && ecartT < 5e-3, `Ralentissement au loin ${Math.round(loin * 100)} % : même ovale, loi de vitesse, durée du tour`,
    `${n} orbites · hors ovale ${horsOvale.toExponential(1)} · vitesse ${pct(ecartV)} · tour ${pct(ecartT)} · vitesse loin/près ex. ${rap.slice(0, 2).join(', ')}`);
}

// 8. Portée de l'accroche : zones où l'on ne peut rien accrocher (3 mondes)
{
  const res = []; let pire = 0;
  for (const seed of [1, 2, 3]) {
    const m = P.creerMonde(seed); let hors = 0, n = 0;
    for (let x = -8000; x <= 8000; x += 80) for (let y = -8000; y <= 8000; y += 80) {
      n++; m.joueur.x = x; m.joueur.y = y; P.actualiserMonde(m); if (!P.planeteProche(m)) hors++;
    }
    pire = Math.max(pire, hors / n); res.push(`${Math.round(100 * hors / n)} %`);
  }
  note(pire < 0.1, `Accroche à ${P.creerMonde(1).cfg.portee} rayons : zones mortes (carré de 16 000 px)`, res.join(' / '));
}

// 8 bis. Monde sans bord : espacement garanti partout, et la cible trouve toujours une planète dans sa fourchette
{
  let tropPres = 0, paires = 0, sansCible = 0, deborde = 0, loinMax = 0, nb = 0; const pp = [];
  for (const seed of [1, 2, 3]) {
    const m = P.creerMonde(seed); const tous = [];
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) tous.push(...P.planetesZone(m, i, j));
    nb += tous.length;
    for (const a of tous) {
      let best = Infinity;
      for (const b of tous) { if (b === a) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 1500) continue; best = Math.min(best, d);
        paires++; if (d < Math.max(3 * a.R + 9 * b.R, 3 * b.R + 9 * a.R) + 20) tropPres++; }
      if (Math.abs(a.x) < 7500 && Math.abs(a.y) < 7500) pp.push(best);
    }
    // 60 cibles d'affilée, en se téléportant sur chacune
    let ici = m.p0;
    for (let k = 0; k < 60; k++) {
      const c = m.cible, d = Math.hypot(c.x - ici.x, c.y - ici.y);
      if (d < P.CIBLE.min || d > P.CIBLE.max) { sansCible++; deborde = Math.max(deborde, P.CIBLE.min - d, d - P.CIBLE.max); }
      m.joueur.x = c.x; m.joueur.y = c.y - 3 * c.R; P.actualiserMonde(m); m.visitees.add(c); ici = c; m.cible = P.choisirCible(m, c);
      loinMax = Math.max(loinMax, Math.hypot(c.x, c.y));
    }
  }
  pp.sort((a, b) => a - b);
  note(tropPres === 0, `Monde sans bord, 3 × 289 zones (${nb} planètes) : espacement respecté`, `${tropPres} paires trop proches sur ${paires} · plus proche voisine : min ${Math.round(pp[0])}, quart ${Math.round(pp[pp.length >> 2])}, médiane ${Math.round(pp[pp.length >> 1])}, trois quarts ${Math.round(pp[(3 * pp.length) >> 2])}, max ${Math.round(pp.at(-1))} px`);
  // Si toutes les planètes de la fourchette sont déjà atteintes, on prend la plus proche de la fourchette.
  note(sansCible <= 5 && deborde < 300, `Monde sans bord : 3 × 60 cibles d'affilée dans ${P.CIBLE.min}–${P.CIBLE.max} px`, `${180 - sansCible}/180 dans la fourchette, les autres à ${Math.round(deborde)} px au plus · jusqu'à ${Math.round(loinMax)} px du départ`);
}

// 9. S'accrocher ne ralentit jamais (orbite imposée, mode distance)
{
  let ralentis = 0, n = 0;
  for (const d of [1.5, 3, 6, 9, 14, 19]) for (const v of [60, 120, 200, 300, 450, 700]) for (let k = 0; k < 24; k++) {
    const m = seule({ action: 'orbite' }); const a = (k / 24) * 2 * Math.PI, dir = a + 1.2 + (k % 5) * 0.3;
    m.joueur.x = Math.cos(a) * d * 30; m.joueur.y = Math.sin(a) * d * 30; m.joueur.vx = Math.cos(dir) * v; m.joueur.vy = Math.sin(dir) * v;
    if (!P.appuyer(m)) continue; n++; if (P.vitesse(m) < v * (1 - 1e-9)) ralentis++;
  }
  note(ralentis === 0, `S'accrocher ne ralentit jamais (${n} appuis de 1,5 à 19 rayons)`, `${ralentis} ralentissements`);
}

// 10. Départ stable dans 100 mondes : sans rien faire, on reste sur l'orbite de départ 60 s
{
  let stables = 0;
  for (let s = 1; s <= 100; s++) {
    const m = P.creerMonde(s); const p = m.p0; let mn = Infinity, mx = 0;
    for (let t = 0; t < 60; t += DT) { P.pas(m); const r = P.distance(m, p); mn = Math.min(mn, r); mx = Math.max(mx, r); }
    if (mn > 0.98 * 3 * p.R && mx < 1.02 * 3 * p.R) stables++;
  }
  note(stables === 100, 'Départ stable 60 s (rayon à ±2 %)', `${stables} / 100 mondes`);
}

// ---------- Ressenti ----------
lignes.push('', '— Ressenti (monde 1, depuis l\'orbite de départ, 185 px/s) —');

// Plongée : on tient pendant d secondes puis on lâche ; vitesse 2 s après, et vitesse de sortie.
function plongee(cfg, d) {
  const m = P.creerMonde(1, cfg); P.appuyer(m); run(m, d); const info = P.lacher(m); run(m, 2);
  return { lache: info.v, apres2: P.vitesse(m), sortie: info.sortie, chocs: m.chocs };
}
const modes = [
  ['Orbite imposée ×2,5 (distance)', { action: 'orbite', k: 2.5, taille: 'distance' }],
  ['Orbite imposée ×2,5 (vitesse)', { action: 'orbite', k: 2.5, taille: 'vitesse' }],
  ['Gravité ×2,5, rebond', { action: 'gravite', k: 2.5, choc: 'rebond' }],
  ['Gravité ×2,5, glissade', { action: 'gravite', k: 2.5, choc: 'glisse' }],
  ['Corde, treuil 120, rebond', { action: 'corde', treuil: 120, choc: 'rebond' }],
];
for (const [nom, cfg] of modes) {
  const res = [];
  for (const d of [0.2, 0.35, 0.5, 0.8, 1.2]) {
    const r = plongee(cfg, d);
    res.push(`${String(d).replace('.', ',')} s : ${Math.round(r.lache)} → ${Math.round(r.apres2)} (sortie ${Number.isFinite(r.sortie) ? Math.round(r.sortie) : 'captif'})${r.chocs ? ` (${r.chocs} choc${r.chocs > 1 ? 's' : ''})` : ''}`);
  }
  lignes.push(`${nom.padEnd(32)} tenir … : lâcher → 2 s après (px/s) | ${res.join(' | ')}`);
}

// Contrôle : en variant le moment où l'on appuie (sur un tour d'orbite) et la durée de prise,
// combien de planètes différentes peut-on atteindre en un seul saut (entrer à moins de 3 rayons en 6 s) ?
lignes.push('');
for (const [nom, cfg] of modes) {
  const atteintes = new Map(); let essais = 0;
  for (let attente = 0; attente < 3; attente += 0.1) {
    for (let tenue = 0.05; tenue <= 1.5; tenue += 0.05) {
      const m = P.creerMonde(1, cfg); run(m, attente); P.appuyer(m); run(m, tenue); P.lacher(m); essais++;
      for (let t = 0; t < 6; t += DT) {
        P.pas(m);
        const cible = m.planetes.find((p) => p !== m.p0 && P.distance(m, p) < 3 * p.R);
        if (cible) { const cle = cible.x + "," + cible.y; atteintes.set(cle, (atteintes.get(cle) || 0) + 1); break; }
      }
    }
  }
  const tri = [...atteintes.entries()].sort((a, b) => b[1] - a[1]);
  const total = tri.reduce((s, [, n]) => s + n, 0);
  lignes.push(`${nom.padEnd(32)} ${tri.length} planètes atteignables en un saut ; ${total}/${essais} essais touchent une planète (${Math.round(100 * total / essais)} %)`);
}

// Capture : survols qui frôlent la planète sans la toucher (on vise entre 1,5 et 4 rayons du centre),
// appui à un moment au hasard de l'approche. Que devient-on dans les 4 s qui suivent ?
lignes.push('', '— Capture (300 survols visant entre 1,5 et 4 rayons du centre, appui au hasard pendant l\'approche) —');
for (const [nom, cfg] of [['Sans appuyer', null], ...modes, ['Corde, treuil 30', { action: 'corde', treuil: 30 }]]) {
  const rails = cfg && cfg.action === 'orbite';
  const compte = rails ? { 'écrasé avant l\'appui': 0, 'orbite ronde (e < 0,3)': 0, 'orbite ovale': 0 } : { 'écrasé': 0, 'reparti': 0, 'orbite allongée': 0, 'orbite propre': 0 };
  let n = 0, apo = [];
  for (let i = 0; i < 300; i++) {
    const m = seule(cfg || {}); const p = m.planetes[0], R = p.R;
    const v = 150 + (i % 10) * 30, b = (1.5 + ((i * 7) % 25) / 10) * R * (i % 2 ? 1 : -1);
    m.joueur.x = -8.5 * R; m.joueur.y = b; m.joueur.vx = v; m.joueur.vy = 0;
    // durée d'approche jusqu'au plus près, pour placer l'appui au hasard avant
    const tAppui = (((i * 13) % 100) / 100) * (7.5 * R / v);
    run(m, tAppui); n++;
    if (rails) {
      if (m.chocs) { compte['écrasé avant l\'appui']++; continue; }
      P.appuyer(m); const o = m.prise; apo.push(o.a * (1 + o.e) / R);
      compte[o.e < 0.3 ? 'orbite ronde (e < 0,3)' : 'orbite ovale']++; continue;
    }
    if (cfg && !P.appuyer(m)) { compte['reparti']++; continue; }
    let rmin = Infinity, rmax = 0, res = null;
    for (let t = 0; t < 4; t += DT) { P.pas(m); const r = P.distance(m, p); rmin = Math.min(rmin, r); rmax = Math.max(rmax, r);
      if (m.chocs) { res = 'écrasé'; break; } if (r > 9 * R) { res = 'reparti'; break; } }
    compte[res || (rmax / rmin < 1.5 ? 'orbite propre' : 'orbite allongée')]++;
  }
  apo.sort((x, y) => x - y);
  const extra = apo.length ? ` · point le plus éloigné : médiane ${apo[apo.length >> 1].toFixed(1).replace('.', ',')} rayons, max ${apo[apo.length - 1].toFixed(1).replace('.', ',')}` : '';
  lignes.push(`${nom.padEnd(32)} ${Object.entries(compte).map(([k, c]) => `${k} ${Math.round(100 * c / n)} %`).join(' · ')}${extra}`);
}

// ---------- Cible ----------
// Un joueur « idéal » : à chaque saut, il essaie tous les instants de lâcher sur un tour (pas de 40 ms)
// et garde celui qui l'accroche le plus près de la cible. En vol, il appuie dès qu'une autre planète
// est à portée et qu'il en est à moins de 6 rayons, ou qu'il commence à s'en éloigner.
// On mesure les sauts par cible, et la fenêtre de lâcher : combien de temps dure le bon moment.
lignes.push('', '— Cible (joueur idéal, mondes 1 et 2, 6 cibles successives chacun) —');
{
  const photo = (m) => ({ j: { ...m.joueur }, prise: m.prise && { ...m.prise }, t: m.t, chocs: m.chocs, sauts: m.sauts, cible: m.cible, vis: new Set(m.visitees), att: m.atteintes.length, rs: null });
  const remettre = (m, f) => { Object.assign(m.joueur, f.j); m.prise = f.prise && { ...f.prise }; m.t = f.t; m.chocs = f.chocs; m.sauts = f.sauts; m.cible = f.cible; m.visitees = new Set(f.vis); m.atteintes.length = f.att; };
  // Vol après lâcher : on appuie dès qu'une autre planète est à portée ET (proche < 6R ou on s'en éloigne).
  function vol(m, depuis, duree = 4) {
    for (let t = 0; t < duree; t += DT) {
      const c0 = m.chocs; P.pas(m); if (m.chocs !== c0) return { choc: true };
      const q = P.planeteProche(m); if (!q || q === depuis) continue;
      const r = P.distance(m, q), vr = ((m.joueur.x - q.x) * m.joueur.vx + (m.joueur.y - q.y) * m.joueur.vy) / r;
      if (r / q.R < 6 || vr > 0) { P.appuyer(m); return { q, t }; }
    }
    return { rien: true };
  }
  const dC = (m, q) => Math.hypot(q.x - m.cible.x, q.y - m.cible.y);
  // Un saut « idéal » : on essaie tous les instants de lâcher sur un tour, on garde celui qui mène le plus près de la cible.
  function saut(m) {
    const o = m.prise, depuis = o.p, periode = o.periode, f0 = photo(m);
    let best = null; const sc = [];
    for (let tau = 0; tau < periode; tau += 0.04) {
      remettre(m, f0);
      for (let t = 0; t < tau; t += DT) P.pas(m);
      if (!m.prise) { sc.push(Infinity); continue; } // orbite cassée
      P.lacher(m); const cibleAvant = m.cible; const r = vol(m, depuis);
      if (!r.q) { sc.push(Infinity); continue; }
      const score = r.q === cibleAvant ? -1 : Math.hypot(r.q.x - cibleAvant.x, r.q.y - cibleAvant.y);
      sc.push(score);
      if (!best || score < best.score - 1 || (Math.abs(score - best.score) <= 1 && tau + r.t < best.tt)) best = { score, tau, tt: tau + r.t };
    }
    remettre(m, f0);
    if (!best) return false;
    const i0 = Math.round(best.tau / 0.04); let a = i0, b = i0;
    while (a > 0 && Math.abs(sc[a - 1] - best.score) <= 1) a--;
    while (b < sc.length - 1 && Math.abs(sc[b + 1] - best.score) <= 1) b++;
    fen.push((b - a + 1) * 40);
    bons.push(sc.filter((x) => x === -1).length / sc.length);
    for (let t = 0; t < best.tau; t += DT) P.pas(m);
    P.lacher(m); vol(m, depuis); return !!m.prise;
  }
  const fen = [], bons = [], res = []; let echecs = 0;
  for (const seed of [1, 2]) {
    const m = P.creerMonde(seed); P.appuyer(m);
    for (let k = 0; k < 6; k++) {
      const n0 = m.atteintes.length; let ok = false;
      for (let s = 0; s < 10 && saut(m); s++) if (m.atteintes.length > n0) { ok = true; break; }
      if (!ok) { echecs++; break; }
      res.push(m.atteintes.at(-1).sauts);
    }
  }
  const q = (t, f) => t[Math.min(t.length - 1, Math.floor(f * t.length))];
  res.sort((a, b) => a - b); fen.sort((a, b) => a - b);
  const d = P.CIBLE;
  note(echecs === 0, `Toutes les cibles (${d.min}–${d.max} px) atteintes en 10 sauts max`, `${res.length}/12 · sauts par cible : médiane ${q(res, 0.5)}, max ${res.at(-1)} (${res.join(', ')})`);
  lignes.push(`Fenêtre de lâcher du meilleur saut : quart des sauts sous ${q(fen, 0.25)} ms, médiane ${q(fen, 0.5)} ms, trois quarts sous ${q(fen, 0.75)} ms (min ${fen[0]}, max ${fen.at(-1)})`);
}

console.log(lignes.join('\n'));
process.exitCode = lignes.some((l) => l.startsWith('ÉCHEC')) ? 1 : 0;
