// Scanning, discoveries, harvest and the mission log: one job, everything
// the pilot learns and earns, and the record of it.
import { ECONOMY, SHIP } from './config.js';

export function createLog() {
  return [];
}

export function addLog(log, clock, text, kind = 'info') {
  log.unshift({ clock, text, kind });
  if (log.length > 7) log.length = 7;
  return log;
}

export function createProgress() {
  return {
    credits: 0,
    discoveries: 0,
    scannedCount: 0,
    harvestedCount: 0,
    warpUnlocked: false,
    derelictLooted: false,
    scan: null, // {body, t, total} while a scan channel is open
    harvest: null, // {body, rate} while docked and harvesting
    docked: null,
    refuel: null, // {t} while docked at the station
  };
}

function totalDiscoveries(world) {
  return world.planets.length + 1 + world.anomalies.length; // planets + derelict + anomalies
}

export function discoveriesFound(world, progress) {
  let n = 0;
  for (const p of world.planets) if (p.scanned) n += 1;
  if (world.derelict.scanned) n += 1;
  for (const a of world.anomalies) if (a.scanned) n += 1;
  return n;
}

export function discoveriesTotal(world) {
  return totalDiscoveries(world);
}

// Start a scan channel on the nearest body in range. Returns a message or null.
export function startScan(progress, world, ship, body) {
  if (progress.scan) return null;
  if (!body) return null;
  const d = Math.hypot(body.x - ship.x, body.y - ship.y);
  if (d > SHIP.scanRange + body.size) return null;
  progress.scan = { body, t: 0, total: SHIP.scanSeconds };
  return `Scanning ${body.name}…`;
}

export function updateScan(progress, world, ship, log, clock, dt, onChime) {
  const scan = progress.scan;
  if (!scan) return;
  scan.t += dt;
  const body = scan.body;
  // Moving out of range breaks the channel.
  if (Math.hypot(body.x - ship.x, body.y - ship.y) > SHIP.scanRange + body.size + 60) {
    progress.scan = null;
    addLog(log, clock, `Scan of ${body.name} lost — out of range.`, 'warn');
    return;
  }
  if (scan.t < scan.total) return;
  progress.scan = null;
  completeScan(progress, world, log, clock, body, onChime);
}

function completeScan(progress, world, log, clock, body, onChime) {
  if (body.kind === 'planet') {
    const planet = world.planets.find((p) => p.name === body.name);
    if (planet && !planet.scanned) {
      planet.scanned = true;
      progress.discoveries += 1;
      progress.scannedCount += 1;
      progress.credits += ECONOMY.discoveryBonus;
      addLog(log, clock, `Surveyed ${planet.name}: ${planet.resource} — ${planet.blurb} (+${ECONOMY.discoveryBonus} cr survey bonus)`, 'find');
      onChime?.('discovery');
      return;
    }
    addLog(log, clock, `${body.name}: ${body.resource}, ${Math.max(0, Math.round(body.remaining))} cr left in the ground.`, 'info');
    return;
  }
  if (body.kind === 'derelict') {
    const wreck = world.derelict;
    if (!wreck.scanned) {
      wreck.scanned = true;
      progress.discoveries += 1;
      addLog(log, clock, `Boarded the ${wreck.name}: crew gone, tanks intact. Salvage the fuel cache by docking.`, 'find');
      onChime?.('discovery');
      return;
    }
    addLog(log, clock, `${wreck.name}: ${wreck.looted ? 'fuel cache already taken.' : 'fuel cache still aboard — dock to take it.'}`, 'info');
    return;
  }
  if (body.kind === 'station') {
    addLog(log, clock, `${body.name}: fuel depot. Dock to refuel — 1 cr buys 3 fuel.`, 'info');
  }
}

// Anomalies are found by a scan pulse: any unscanned anomaly near the ship.
export function pulseAnomalies(progress, world, ship, log, clock, onChime) {
  for (const a of world.anomalies) {
    if (a.scanned) continue;
    const pos = { x: Math.cos(a.angle + a.orbitSpeed * world.time) * a.orbitRadius, y: Math.sin(a.angle + a.orbitSpeed * world.time) * a.orbitRadius };
    if (Math.hypot(pos.x - ship.x, pos.y - ship.y) > SHIP.scanRevealRange) continue;
    a.scanned = true;
    progress.discoveries += 1;
    if (a.reward === 'warp') {
      progress.warpUnlocked = true;
      addLog(log, clock, `${a.name}: a working jump beacon! Warp unlocked — press Q to jump toward your nav target (8 fuel).`, 'find');
    } else if (a.reward === 'credits') {
      progress.credits += ECONOMY.dataCacheCredits;
      addLog(log, clock, `${a.name}: a corporate data cache, intact. Sold for +${ECONOMY.dataCacheCredits} cr.`, 'find');
    } else {
      addLog(log, clock, `${a.name}: ion bloom — pretty, and it eats fuel. Keep clear.`, 'warn');
    }
    onChime?.('discovery');
  }
}

// Docking effects, called every frame while docked to a body.
export function updateDocked(progress, world, ship, body, log, clock, dt, onChime) {
  progress.docked = body;
  if (!body) {
    progress.harvest = null;
    progress.refuel = null;
    return;
  }
  if (body.kind === 'planet') {
    const planet = world.planets.find((p) => p.name === body.name);
    if (planet && !planet.depleted && planet.remaining > 0) {
      const rate = planet.value;
      const take = Math.min(planet.remaining, rate * dt);
      planet.remaining -= take;
      progress.credits += take;
      progress.harvest = { body, rate };
      if (planet.remaining <= 0) {
        planet.depleted = true;
        progress.harvestedCount += 1;
        addLog(log, clock, `${planet.name} mined out — ${planet.resource} exhausted.`, 'info');
        onChime?.('harvest');
      }
    } else {
      progress.harvest = null;
    }
    return;
  }
  if (body.kind === 'station') {
    progress.harvest = null;
    const want = 100 - ship.fuel;
    if (want > 0.5 && progress.credits >= ECONOMY.refuelCreditsPerFuel) {
      const buy = Math.min(want, progress.credits / ECONOMY.refuelCreditsPerFuel, 22 * dt);
      const cost = buy * ECONOMY.refuelCreditsPerFuel;
      ship.fuel += buy;
      progress.credits -= cost;
      progress.refuel = { rate: buy / dt };
    } else {
      progress.refuel = null;
    }
    return;
  }
  if (body.kind === 'derelict') {
    progress.harvest = null;
    const wreck = world.derelict;
    if (!wreck.looted) {
      wreck.looted = true;
      progress.derelictLooted = true;
      ship.fuel = Math.min(100, ship.fuel + ECONOMY.derelictFuelBonus);
      addLog(log, clock, `Salvaged ${ECONOMY.derelictFuelBonus} fuel from the ${wreck.name}.`, 'find');
      onChime?.('discovery');
    }
  }
}

// Ion bloom drains fuel when the ship drifts too close.
export function updateHazards(progress, world, ship, log, clock, dt) {
  for (const a of world.anomalies) {
    if (a.reward !== 'hazard' || !a.scanned) continue;
    const pos = { x: Math.cos(a.angle + a.orbitSpeed * world.time) * a.orbitRadius, y: Math.sin(a.angle + a.orbitSpeed * world.time) * a.orbitRadius };
    if (Math.hypot(pos.x - ship.x, pos.y - ship.y) < 220) {
      ship.fuel = Math.max(0, ship.fuel - 4 * dt);
    }
  }
}
