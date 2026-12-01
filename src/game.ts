import { firstPlanet, nextPlanet, starBetween, WORLD_HEIGHT, WORLD_WIDTH } from './level';
import {
  angleFrom,
  distance,
  isInsideOrbit,
  launchVelocity,
  orbitPosition,
  type Planet,
  type Vec,
} from './physics';
import { createRng, type Rng } from './rng';

export const LAUNCH_SPEED = 430;
export const MAX_FLIGHT_TIME = 2.5;
export const START_LIVES = 3;
export const POINTS_PER_PLANET = 10;
export const POINTS_PER_STAR = 5;
export const STAR_PICKUP_RADIUS = 20;
/** Position verticale (fraction de l'écran) où la caméra place la planète courante. */
export const CAMERA_ANCHOR = 0.7;
const MAX_STEP = 1 / 120;

export type Phase = 'ready' | 'playing' | 'over';

export type Player =
  | { mode: 'orbit'; planet: number; angle: number }
  | { mode: 'flight'; from: number; pos: Vec; vel: Vec; time: number };

export interface Star extends Vec {
  taken: boolean;
}

export type GameEvent = 'launch' | 'capture' | 'star' | 'lost' | 'gameover';

export class Game {
  phase: Phase = 'ready';
  planets: Planet[] = [];
  stars: Star[] = [];
  player: Player = { mode: 'orbit', planet: 0, angle: 0 };
  score = 0;
  lives = START_LIVES;
  /** Indice de la planète la plus haute atteinte. */
  highest = 0;
  cameraY = 0;
  /** Événements de la dernière mise à jour (effets visuels, sons…). */
  events: GameEvent[] = [];
  private rng: Rng;

  constructor(seed: number = Date.now()) {
    this.rng = createRng(seed);
    this.reset(seed);
  }

  reset(seed: number = Date.now()): void {
    this.rng = createRng(seed);
    this.phase = 'ready';
    this.planets = [firstPlanet()];
    this.stars = [];
    this.player = { mode: 'orbit', planet: 0, angle: -Math.PI / 2 };
    this.score = 0;
    this.lives = START_LIVES;
    this.highest = 0;
    this.cameraY = 0;
    this.events = [];
    this.ensurePlanets();
  }

  /** Action unique du joueur (clic, toucher, espace). */
  action(): void {
    if (this.phase === 'over') {
      this.reset();
      this.phase = 'playing';
      return;
    }
    if (this.phase === 'ready') {
      this.phase = 'playing';
    }
    this.launch();
  }

  launch(): void {
    if (this.phase !== 'playing' || this.player.mode !== 'orbit') return;
    const planet = this.planets[this.player.planet];
    this.player = {
      mode: 'flight',
      from: this.player.planet,
      pos: orbitPosition(planet, this.player.angle),
      vel: launchVelocity(planet, this.player.angle, LAUNCH_SPEED),
      time: 0,
    };
    this.events.push('launch');
  }

  update(dt: number): void {
    this.events = [];
    let remaining = Math.max(0, dt);
    while (remaining > 0) {
      const step = Math.min(remaining, MAX_STEP);
      this.step(step);
      remaining -= step;
    }
    this.updateCamera(dt);
  }

  playerPosition(): Vec {
    const p = this.player;
    return p.mode === 'orbit' ? orbitPosition(this.planets[p.planet], p.angle) : p.pos;
  }

  /** Convertit une ordonnée du monde en ordonnée écran. */
  toScreenY(worldY: number): number {
    return worldY - this.cameraY + WORLD_HEIGHT * CAMERA_ANCHOR;
  }

  private step(dt: number): void {
    const p = this.player;
    if (p.mode === 'orbit') {
      // En attente (« ready ») ou en jeu : le joueur tourne autour de sa planète.
      p.angle += this.planets[p.planet].angularSpeed * dt;
      return;
    }
    if (this.phase !== 'playing') return;

    p.time += dt;
    p.pos = { x: p.pos.x + p.vel.x * dt, y: p.pos.y + p.vel.y * dt };

    this.collectStars(p.pos);

    for (let i = 0; i < this.planets.length; i++) {
      if (i === p.from) continue;
      const planet = this.planets[i];
      if (isInsideOrbit(p.pos, planet)) {
        this.capture(i, p.pos);
        return;
      }
    }

    if (this.isLost(p.pos, p.time)) {
      this.loseLife(p.from);
    }
  }

  private capture(index: number, pos: Vec): void {
    const planet = this.planets[index];
    this.player = { mode: 'orbit', planet: index, angle: angleFrom(planet, pos) };
    if (index > this.highest) {
      this.score += (index - this.highest) * POINTS_PER_PLANET;
      this.highest = index;
    }
    this.events.push('capture');
    this.ensurePlanets();
  }

  private collectStars(pos: Vec): void {
    for (const star of this.stars) {
      if (!star.taken && distance(star, pos) <= STAR_PICKUP_RADIUS) {
        star.taken = true;
        this.score += POINTS_PER_STAR;
        this.events.push('star');
      }
    }
  }

  private isLost(pos: Vec, time: number): boolean {
    const sy = this.toScreenY(pos.y);
    return (
      time > MAX_FLIGHT_TIME ||
      pos.x < -40 ||
      pos.x > WORLD_WIDTH + 40 ||
      sy < -WORLD_HEIGHT * 0.5 ||
      sy > WORLD_HEIGHT + 40
    );
  }

  private loseLife(respawnPlanet: number): void {
    this.lives -= 1;
    this.events.push('lost');
    this.player = { mode: 'orbit', planet: respawnPlanet, angle: -Math.PI / 2 };
    if (this.lives <= 0) {
      this.phase = 'over';
      this.events.push('gameover');
    }
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const target = p.mode === 'orbit' ? this.planets[p.planet].y : this.planets[p.from].y;
    const k = 1 - Math.exp(-4 * dt);
    this.cameraY += (target - this.cameraY) * k;
  }

  /** Génère des planètes jusqu'à remplir largement l'écran au-dessus du joueur. */
  private ensurePlanets(): void {
    const limit = this.cameraY - WORLD_HEIGHT * 1.5;
    let last = this.planets[this.planets.length - 1];
    while (last.y > limit || this.planets.length < 6) {
      const next = nextPlanet(this.rng, last, this.planets.length);
      const star = starBetween(this.rng, last, next);
      if (star) this.stars.push({ ...star, taken: false });
      this.planets.push(next);
      last = next;
    }
  }
}
