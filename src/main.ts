import './style.css';
import { Game } from './game';
import { Renderer } from './render';

const BEST_KEY = 'orbit-hopper:best';

function loadBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    /* stockage indisponible (navigation privée…) : on ignore */
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('#game introuvable');

const game = new Game();
const renderer = new Renderer(canvas);
let best = loadBest();

// Point d'accès pour les tests de bout en bout (Playwright) : seulement avec ?e2e dans l'URL.
declare global {
  interface Window {
    __orbitHopper?: Game;
  }
}
if (new URLSearchParams(location.search).has('e2e')) window.__orbitHopper = game;

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game.action();
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (!e.repeat) game.action();
  }
});
window.addEventListener('resize', () => renderer.resize());

let last = performance.now();
function frame(now: number): void {
  // Limite le pas de temps (onglet en arrière-plan, ralentissements).
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  game.update(dt);
  if (game.score > best) {
    best = game.score;
    saveBest(best);
  }
  renderer.draw(game, best, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
