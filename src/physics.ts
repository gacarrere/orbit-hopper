export interface Vec {
  x: number;
  y: number;
}

export interface Planet {
  x: number;
  y: number;
  /** Rayon visuel de la planète. */
  radius: number;
  /** Rayon de l'orbite et du champ de capture. */
  orbitRadius: number;
  /** Vitesse angulaire en rad/s ; le signe donne le sens de rotation. */
  angularSpeed: number;
  hue: number;
}

export function distance(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Position d'un objet sur l'orbite de `planet` à l'angle `angle`. */
export function orbitPosition(planet: Planet, angle: number): Vec {
  return {
    x: planet.x + Math.cos(angle) * planet.orbitRadius,
    y: planet.y + Math.sin(angle) * planet.orbitRadius,
  };
}

/** Vitesse de lancement : tangente à l'orbite, dans le sens de rotation. */
export function launchVelocity(planet: Planet, angle: number, speed: number): Vec {
  const dir = Math.sign(planet.angularSpeed) || 1;
  return {
    x: -Math.sin(angle) * dir * speed,
    y: Math.cos(angle) * dir * speed,
  };
}

export function isInsideOrbit(pos: Vec, planet: Planet): boolean {
  return distance(pos, planet) <= planet.orbitRadius;
}

export function angleFrom(planet: Planet, pos: Vec): number {
  return Math.atan2(pos.y - planet.y, pos.x - planet.x);
}
