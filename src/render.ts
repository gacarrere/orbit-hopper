import { CAMERA_ANCHOR, type Game } from './game';
import { WORLD_HEIGHT, WORLD_WIDTH } from './level';
import { createRng } from './rng';
import type { Vec } from './physics';

interface BgStar {
  x: number;
  y: number;
  r: number;
  depth: number;
}

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private bg: BgStar[];
  private trail: Vec[] = [];
  private flash = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D indisponible');
    this.ctx = ctx;
    const rng = createRng(42);
    this.bg = Array.from({ length: 120 }, () => ({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      r: rng() * 1.4 + 0.3,
      depth: rng() * 0.4 + 0.1,
    }));
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = WORLD_WIDTH * dpr;
    this.canvas.height = WORLD_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(game: Game, best: number, dt: number): void {
    const ctx = this.ctx;
    if (game.events.includes('lost')) {
      this.flash = 1;
      this.trail = [];
    }
    this.flash = Math.max(0, this.flash - dt * 2.5);

    // Fond et étoiles en parallaxe
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    for (const s of this.bg) {
      const y = (((s.y - game.cameraY * s.depth) % WORLD_HEIGHT) + WORLD_HEIGHT) % WORLD_HEIGHT;
      ctx.fillStyle = `rgba(200,215,255,${0.3 + s.depth})`;
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Étoiles bonus
    for (const star of game.stars) {
      if (star.taken) continue;
      const sy = game.toScreenY(star.y);
      if (sy < -20 || sy > WORLD_HEIGHT + 20) continue;
      drawStar(ctx, star.x, sy, 9, performance.now() / 600);
    }

    // Planètes et orbites
    const current = game.player.mode === 'orbit' ? game.player.planet : -1;
    game.planets.forEach((p, i) => {
      const sy = game.toScreenY(p.y);
      if (sy < -p.orbitRadius - 10 || sy > WORLD_HEIGHT + p.orbitRadius + 10) return;
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = i === current ? 'rgba(124,204,255,0.7)' : 'rgba(124,204,255,0.25)';
      ctx.beginPath();
      ctx.arc(p.x, sy, p.orbitRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const grad = ctx.createRadialGradient(p.x - p.radius / 3, sy - p.radius / 3, 2, p.x, sy, p.radius);
      grad.addColorStop(0, `hsl(${p.hue} 80% 70%)`);
      grad.addColorStop(1, `hsl(${p.hue} 60% 35%)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, sy, p.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // Traînée et joueur
    const pos = game.playerPosition();
    const screen = { x: pos.x, y: game.toScreenY(pos.y) };
    this.trail.push({ x: pos.x, y: pos.y });
    if (this.trail.length > 24) this.trail.shift();
    this.trail.forEach((t, i) => {
      const a = i / this.trail.length;
      ctx.fillStyle = `rgba(255,181,71,${a * 0.5})`;
      ctx.beginPath();
      ctx.arc(t.x, game.toScreenY(t.y), 2 + a * 4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.shadowColor = '#ffb547';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffd38a';
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Flash rouge quand on perd une vie
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,70,90,${this.flash * 0.35})`;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    this.drawHud(game, best);
  }

  private drawHud(game: Game, best: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#e6ecff';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${game.score}`, 18, 36);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#8a94b8';
    ctx.fillText(`Record ${best}`, 18, 56);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff6b81';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('♥'.repeat(Math.max(game.lives, 0)), WORLD_WIDTH - 18, 36);

    if (game.phase === 'ready') {
      this.overlay('Orbit Hopper', 'Lancez-vous au bon moment pour attraper l’orbite suivante');
    } else if (game.phase === 'over') {
      this.overlay(`Score : ${game.score}`, 'Partie terminée. Cliquez pour rejouer');
    }
  }

  private overlay(title: string, subtitle: string): void {
    const ctx = this.ctx;
    const y = WORLD_HEIGHT * CAMERA_ANCHOR - 220;
    ctx.fillStyle = 'rgba(11,16,32,0.72)';
    ctx.fillRect(30, y - 50, WORLD_WIDTH - 60, 110);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e6ecff';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText(title, WORLD_WIDTH / 2, y);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#b8c2e6';
    ctx.fillText(subtitle, WORLD_WIDTH / 2, y + 32);
  }
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#ffe680';
  ctx.shadowColor = '#ffe680';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
