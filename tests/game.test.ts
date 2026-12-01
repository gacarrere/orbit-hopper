import { describe, expect, it } from 'vitest';
import { Game, LAUNCH_SPEED, POINTS_PER_PLANET, POINTS_PER_STAR, START_LIVES } from '../src/game';
import type { Planet } from '../src/physics';

const planet = (x: number, y: number): Planet => ({
  x,
  y,
  radius: 20,
  orbitRadius: 60,
  angularSpeed: 2,
  hue: 0,
});

/** Partie avec deux planètes alignées verticalement, joueur en vol de 0 vers 1. */
function flyingGame(vel = { x: 0, y: -LAUNCH_SPEED }): Game {
  const game = new Game(1);
  game.phase = 'playing';
  game.planets = [planet(240, 0), planet(240, -250)];
  game.stars = [];
  game.player = { mode: 'flight', from: 0, pos: { x: 240, y: -60 }, vel, time: 0 };
  return game;
}

describe('Game', () => {
  it('démarre en attente, en orbite autour de la première planète', () => {
    const game = new Game(1);
    expect(game.phase).toBe('ready');
    expect(game.player.mode).toBe('orbit');
    expect(game.lives).toBe(START_LIVES);
    expect(game.planets.length).toBeGreaterThan(5);
  });

  it('la première action lance le joueur', () => {
    const game = new Game(1);
    game.action();
    expect(game.phase).toBe('playing');
    expect(game.player.mode).toBe('flight');
    expect(game.events).toContain('launch');
  });

  it('capture le joueur par la planète suivante et marque des points', () => {
    const game = flyingGame();
    game.update(0.5);
    expect(game.player).toMatchObject({ mode: 'orbit', planet: 1 });
    expect(game.score).toBe(POINTS_PER_PLANET);
    expect(game.events).toContain('capture');
  });

  it('ramasse les étoiles sur la trajectoire', () => {
    const game = flyingGame();
    game.stars = [{ x: 240, y: -120, taken: false }];
    game.update(0.5);
    expect(game.stars[0].taken).toBe(true);
    expect(game.score).toBe(POINTS_PER_PLANET + POINTS_PER_STAR);
  });

  it('perd une vie si le joueur sort de l’écran', () => {
    const game = flyingGame({ x: LAUNCH_SPEED, y: 0 });
    game.update(1);
    expect(game.lives).toBe(START_LIVES - 1);
    expect(game.player).toMatchObject({ mode: 'orbit', planet: 0 });
    expect(game.events).toContain('lost');
  });

  it('termine la partie quand il n’y a plus de vies, puis rejoue', () => {
    const game = flyingGame({ x: LAUNCH_SPEED, y: 0 });
    game.lives = 1;
    game.update(1);
    expect(game.phase).toBe('over');
    expect(game.events).toContain('gameover');

    game.action();
    expect(game.phase).toBe('playing');
    expect(game.lives).toBe(START_LIVES);
    expect(game.score).toBe(0);
  });

  it('ne marque pas de points en revenant sur une planète déjà atteinte', () => {
    const game = flyingGame();
    game.highest = 1;
    game.update(0.5);
    expect(game.score).toBe(0);
  });
});
