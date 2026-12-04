// The salvage tug: one job, ship physics — thrust, drift, braking, warp,
// docking detection and asteroid collisions.
import { SHIP } from './config.js';
import { angleDelta, clamp } from './random.js';

export function createShip() {
  return {
    x: 200,
    y: 100,
    vx: 0,
    vy: 0,
    angle: 0.7, // nose toward Vireo, the first world in view
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    braking: false,
    invulnerableUntil: 0,
    trail: [], // {x, y, life} engine exhaust puffs
  };
}

export function updateShip(ship, input, dt, time) {
  ship.thrusting = false;
  ship.braking = false;

  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;

  if (input.thrust && ship.fuel > 0) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnPerSecond * dt);
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.55 });
  }
  if (input.brake) {
    ship.braking = true;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.brakeAccel * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
  }

  // Gentle drag keeps drift controllable without killing the feel.
  const drag = Math.pow(0.995, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft edge of the charted system: push back, never a wall of text.
  const r = Math.hypot(ship.x, ship.y);
  const limit = 3350;
  if (r > limit) {
    const nx = ship.x / r;
    const ny = ship.y / r;
    ship.x = nx * limit;
    ship.y = ny * limit;
    const outward = ship.vx * nx + ship.vy * ny;
    if (outward > 0) {
      ship.vx -= nx * outward * 1.6;
      ship.vy -= ny * outward * 1.6;
    }
  }

  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
  return ship;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Docking: close enough and slow enough to a body.
export function dockedBody(ship, body) {
  if (!body) return false;
  const d = Math.hypot(body.x - ship.x, body.y - ship.y);
  return d < body.size + SHIP.dockRadius && shipSpeed(ship) < SHIP.dockMaxSpeed;
}

// Asteroid hit: bounce off, lose hull, brief invulnerability.
export function collideAsteroids(ship, asteroids, time) {
  if (time < ship.invulnerableUntil) return null;
  for (const rock of asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.radius + SHIP.radius) {
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.vx = nx * 190 + ship.vx * 0.3;
      ship.vy = ny * 190 + ship.vy * 0.3;
      ship.x = rock.x + nx * (rock.radius + SHIP.radius + 2);
      ship.y = rock.y + ny * (rock.radius + SHIP.radius + 2);
      ship.hull = Math.max(0, ship.hull - SHIP.asteroidDamage);
      ship.invulnerableUntil = time + 1.2;
      return rock;
    }
  }
  return null;
}

// Warp jump toward the nav target: costs fuel, keeps a little drift.
export function warpTo(ship, tx, ty) {
  if (ship.fuel < SHIP.warpFuelCost) return false;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 500) return false; // too close to be worth the burn
  const jump = Math.min(d - 260, 900);
  ship.x += (dx / d) * jump;
  ship.y += (dy / d) * jump;
  ship.vx *= 0.25;
  ship.vy *= 0.25;
  ship.angle = Math.atan2(dy, dx);
  ship.fuel -= SHIP.warpFuelCost;
  return true;
}

export function steerToward(ship, tx, ty, dt) {
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  const d = angleDelta(ship.angle, want);
  const turn = clamp(d, -SHIP.turnRate * dt, SHIP.turnRate * dt);
  ship.angle += turn;
  return Math.abs(d) < 0.35;
}
