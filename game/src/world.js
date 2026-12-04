// The Kestrel system: one job, build the world from the seed — star, planets,
// station, derelict, anomalies and the asteroid belt — and advance orbits.
import { ANOMALIES, BELT, DERELICT, GAME, PLANETS, STATION } from './config.js';
import { mulberry32, range } from './random.js';

export function buildWorld() {
  const rng = mulberry32(GAME.seed);
  const star = { x: 0, y: 0, radius: 95, name: 'Kestrel' };

  const planets = PLANETS.map((p) => ({
    ...p,
    orbitSpeed: 0.011 / Math.sqrt(p.orbitRadius / 500),
    scanned: false,
    remaining: p.stock,
    depleted: false,
    // Seeded surface detail: crater positions on the disc, drawn by render.
    craters: Array.from({ length: 7 }, () => ({
      a: rng() * Math.PI * 2,
      r: range(rng, 0.15, 0.75),
      s: range(rng, 0.08, 0.2),
    })),
    bandSeed: rng(),
  }));

  const station = {
    ...STATION,
    orbitSpeed: 0.011 / Math.sqrt(STATION.orbitRadius / 500),
    kind: 'station',
    scanned: true, // the depot is charted from the start
  };

  const derelict = {
    ...DERELICT,
    orbitSpeed: 0.011 / Math.sqrt(DERELICT.orbitRadius / 500),
    kind: 'derelict',
    scanned: false,
    looted: false,
  };

  const anomalies = ANOMALIES.map((a) => ({
    ...a,
    orbitSpeed: 0.004,
    scanned: false,
    found: false,
    pulse: rng() * Math.PI * 2,
  }));

  const asteroids = Array.from({ length: BELT.count }, () => {
    const a = rng() * Math.PI * 2;
    const r = range(rng, BELT.inner, BELT.outer);
    return {
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      radius: range(rng, BELT.sizeMin, BELT.sizeMax),
      spin: range(rng, -1, 1),
      angle: rng() * Math.PI * 2,
      drift: range(rng, 0.004, 0.012),
    };
  });

  // Starfield: three parallax layers of fixed world-space stars.
  const starfield = [0.25, 0.5, 0.9].map((parallax, layer) => ({
    parallax,
    stars: Array.from({ length: 260 - layer * 60 }, () => ({
      x: range(rng, -GAME.worldRadius, GAME.worldRadius),
      y: range(rng, -GAME.worldRadius, GAME.worldRadius),
      r: range(rng, 0.6, 1.4 + layer * 0.5),
      tw: rng() * Math.PI * 2,
    })),
  }));

  return { star, planets, station, derelict, anomalies, asteroids, starfield, time: 0 };
}

export function bodyPosition(body, time) {
  const a = body.angle + body.orbitSpeed * time;
  return { x: Math.cos(a) * body.orbitRadius, y: Math.sin(a) * body.orbitRadius };
}

export function updateWorld(world, dt) {
  world.time += dt;
  for (const rock of world.asteroids) {
    rock.angle += rock.drift * dt;
    const r = Math.hypot(rock.x, rock.y);
    rock.x = Math.cos(rock.angle) * r;
    rock.y = Math.sin(rock.angle) * r;
  }
  for (const a of world.anomalies) a.pulse += dt;
}

// Every dockable / scannable body with its live position.
export function allBodies(world) {
  const out = [];
  for (const p of world.planets) out.push({ ...p, ...bodyPosition(p, world.time), kind: 'planet' });
  out.push({ ...world.station, ...bodyPosition(world.station, world.time) });
  out.push({ ...world.derelict, ...bodyPosition(world.derelict, world.time) });
  return out;
}

export function nearestBody(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const b of allBodies(world)) {
    const d = Math.hypot(b.x - x, b.y - y) - b.size;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}
