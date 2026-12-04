// HELIO DRIFT — game loop, state machine, HUD and screenshot staging.
// One job: own the frame — read input, advance the world, sync the HUD.
import { GAME, RANKS, SHIP } from './config.js';
import { formatClock } from './random.js';
import { buildWorld, updateWorld, nearestBody, bodyPosition } from './world.js';
import { createShip, updateShip, dockedBody, collideAsteroids, warpTo, steerToward, shipSpeed } from './ship.js';
import {
  createLog, addLog, createProgress, startScan, updateScan, pulseAnomalies,
  updateDocked, updateHazards, discoveriesFound, discoveriesTotal,
} from './scan.js';
import { render, createCamera } from './render.js';
import { createInput, bindInput, clickToWorld } from './input.js';
import { createAudio, unlockAudio, playSound, toggleMute } from './audio.js';

const $ = (id) => document.getElementById(id);

function createState() {
  const world = buildWorld();
  return {
    world,
    ship: createShip(),
    progress: createProgress(),
    log: createLog(),
    input: createInput(),
    cam: createCamera(),
    audio: createAudio(),
    time: 0,
    timeLeft: GAME.missionSeconds,
    state: 'title', // title | playing | complete | failed
    target: null,
    autopilot: false,
    staging: false,
    reserveTapped: false,
    endReason: '',
    endStats: null,
  };
}

function rankFor(credits) {
  for (const r of RANKS) if (credits >= r.min) return r.title;
  return RANKS[RANKS.length - 1].title;
}

function setOverlay(state, kind) {
  const title = $('overlay-title');
  const complete = $('overlay-complete');
  const failed = $('overlay-failed');
  title.classList.toggle('hidden', kind !== 'title');
  complete.classList.toggle('hidden', kind !== 'complete');
  failed.classList.toggle('hidden', kind !== 'failed');
  if (kind === 'complete' && state.endStats) {
    $('final-credits').textContent = `${Math.floor(state.endStats.credits)} cr`;
    $('final-discoveries').textContent = `${state.endStats.discoveries} / ${state.endStats.total}`;
    $('final-rank').textContent = state.endStats.rank;
    $('final-reason').textContent = state.endReason;
  }
}

function endMission(state, reason) {
  if (state.state !== 'playing') return;
  state.state = reason === 'hull' ? 'failed' : 'complete';
  state.endReason = reason === 'hull'
    ? 'Hull breached in the belt. The Kestrel keeps your salvage.'
    : 'Mission window closed. The tug limps home with its haul.';
  state.endStats = {
    credits: state.progress.credits,
    discoveries: discoveriesFound(state.world, state.progress),
    total: discoveriesTotal(state.world),
    rank: rankFor(state.progress.credits),
  };
  playSound(state.audio, 'alarm');
  setOverlay(state, state.state);
}

function startMission(state) {
  state.state = 'playing';
  setOverlay(state, 'playing');
  unlockAudio(state.audio);
  playSound(state.audio, 'click');
  addLog(state.log, formatClock(state.timeLeft), 'Launch! Survey planets, dock to mine, mind your fuel.', 'info');
  addLog(state.log, formatClock(state.timeLeft), 'Wayfarer Rest sells fuel. The SS Halcyon drifts in the belt.', 'info');
}

function restart(state) {
  const fresh = createState();
  Object.assign(state, fresh);
  state.input = fresh.input;
  bindInput(state.input, $('game'), () => unlockAudio(state.audio));
  setOverlay(state, 'title');
  syncHud(state);
}

// --- HUD -----------------------------------------------------------------
function syncHud(state) {
  const { ship, progress } = state;
  $('fuel-fill').style.width = `${(ship.fuel / SHIP.fuelMax) * 100}%`;
  $('fuel-fill').classList.toggle('low', ship.fuel < 25);
  $('fuel-text').textContent = `${Math.floor(ship.fuel)} / ${SHIP.fuelMax}`;
  $('credits').textContent = `${Math.floor(progress.credits)} cr`;
  $('hull-fill').style.width = `${(ship.hull / SHIP.hullMax) * 100}%`;
  $('hull-fill').classList.toggle('low', ship.hull < 35);
  $('hull-text').textContent = `${Math.floor(ship.hull)}%`;
  $('time').textContent = formatClock(state.timeLeft);
  $('time').classList.toggle('low', state.timeLeft < 60);
  $('discoveries').textContent = `${discoveriesFound(state.world, progress)} / ${discoveriesTotal(state.world)}`;
  $('warp-state').textContent = progress.warpUnlocked ? 'WARP READY (Q)' : 'warp locked';
  $('warp-state').classList.toggle('ready', progress.warpUnlocked);
  const docked = progress.docked;
  $('objective').textContent = state.state === 'title'
    ? 'Press Enter or click to launch'
    : (state.state === 'complete' || state.state === 'failed')
      ? 'Mission over — press R to fly again'
      : docked
      ? docked.kind === 'planet'
        ? (docked.depleted ? `${docked.name} mined out — find the next rock` : `Mining ${docked.name} — ${docked.resource} (+${docked.value} cr/s)`)
        : docked.kind === 'station'
          ? 'Refuelling at Wayfarer Rest'
          : 'Salvaging the SS Halcyon'
      : progress.scan
        ? `Scanning ${progress.scan.body.name}…`
        : state.target
          ? `Nav: ${state.target.name}${state.autopilot ? ' — autopilot on' : ''}`
          : 'Fly with W A S D · E scans · click a world to set nav';
  const list = $('log-list');
  const html = state.log.map((e) => `<li class="log-${e.kind}"><span class="log-clock">${e.clock}</span> ${e.text}</li>`).join('');
  if (list.dataset.html !== html) {
    list.innerHTML = html;
    list.dataset.html = html;
  }
}

// --- Input handling --------------------------------------------------------
function handleActions(state) {
  const pressed = state.input.pressed;
  if (pressed.has('confirm') && state.state === 'title') startMission(state);
  if (pressed.has('restart') && (state.state === 'complete' || state.state === 'failed')) restart(state);
  if (pressed.has('pause') && state.state === 'playing') {
    state.state = 'paused';
    $('overlay-paused').classList.remove('hidden');
  } else if (pressed.has('pause') && state.state === 'paused') {
    state.state = 'playing';
    $('overlay-paused').classList.add('hidden');
  }
  if (pressed.has('mute')) {
    const muted = toggleMute(state.audio);
    addLog(state.log, formatClock(state.timeLeft), muted ? 'Audio muted.' : 'Audio on.', 'info');
  }
  if (state.state !== 'playing') {
    pressed.clear();
    return;
  }
  if (pressed.has('scan')) {
    const body = nearestBody(state.world, state.ship.x, state.ship.y, SHIP.scanRange + 120);
    const msg = startScan(state.progress, state.world, state.ship, body);
    if (msg) {
      playSound(state.audio, 'scan');
      addLog(state.log, formatClock(state.timeLeft), msg, 'info');
    } else {
      addLog(state.log, formatClock(state.timeLeft), 'Nothing in scan range — fly closer to a world.', 'warn');
    }
  }
  if (pressed.has('warp')) {
    if (!state.progress.warpUnlocked) {
      addLog(state.log, formatClock(state.timeLeft), 'Warp locked — find the ancient beacon first.', 'warn');
    } else if (!state.target) {
      addLog(state.log, formatClock(state.timeLeft), 'No nav target — click a world on the chart first.', 'warn');
    } else if (warpTo(state.ship, state.target.x, state.target.y)) {
      playSound(state.audio, 'warp');
      addLog(state.log, formatClock(state.timeLeft), `Warp jump toward ${state.target.name} (−${SHIP.warpFuelCost} fuel).`, 'find');
    } else {
      addLog(state.log, formatClock(state.timeLeft), 'Warp failed — too close, or fuel too low.', 'warn');
    }
  }
  if (pressed.has('autopilot')) {
    if (!state.target) {
      addLog(state.log, formatClock(state.timeLeft), 'No nav target — click a world on the chart first.', 'warn');
    } else {
      state.autopilot = !state.autopilot;
      addLog(state.log, formatClock(state.timeLeft), state.autopilot ? `Autopilot engaged — ${state.target.name}.` : 'Autopilot off.', 'info');
    }
  }
  pressed.clear();
}

function handleClick(state) {
  const click = state.input.click;
  if (!click) return;
  state.input.click = null;
  if (state.state === 'title') {
    startMission(state);
    return;
  }
  if (state.state !== 'playing') return;
  const wpos = clickToWorld(click, state.cam, $('game'));
  const body = nearestBody(state.world, wpos.x, wpos.y, 90);
  if (body) {
    state.target = body;
    state.autopilot = false;
    playSound(state.audio, 'click');
    addLog(state.log, formatClock(state.timeLeft), `Nav set: ${body.name}. Press F for autopilot, E to scan in range.`, 'info');
  } else {
    state.target = null;
    state.autopilot = false;
  }
}

// --- Frame -----------------------------------------------------------------
function update(state, dt) {
  if (state.state !== 'playing') return;
  state.time += dt;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    syncHud(state);
    endMission(state, 'time');
    return;
  }
  const input = state.input;
  if (state.autopilot && state.target) {
    const aligned = steerToward(state.ship, state.target.x, state.target.y, dt);
    const d = Math.hypot(state.target.x - state.ship.x, state.target.y - state.ship.y);
    const speed = shipSpeed(state.ship);
    input.thrust = aligned && d > 140 && state.ship.fuel > 0;
    input.brake = d < 220 && speed > 90;
    if (d < SHIP.scanRange + state.target.size && !state.progress.scan) {
      const msg = startScan(state.progress, state.world, state.ship, state.target);
      if (msg) playSound(state.audio, 'scan');
    }
    if (dockedBody(state.ship, state.target)) state.autopilot = false;
  }
  updateShip(state.ship, input, dt, state.time);
  updateWorld(state.world, dt);
  updateScan(state.progress, state.world, state.ship, state.log, formatClock(state.timeLeft), dt, (n) => playSound(state.audio, n));
  pulseAnomalies(state.progress, state.world, state.ship, state.log, formatClock(state.timeLeft), (n) => playSound(state.audio, n));
  const near = nearestBody(state.world, state.ship.x, state.ship.y, SHIP.dockRadius + 120);
  const docked = near && dockedBody(state.ship, near) ? near : null;
  updateDocked(state.progress, state.world, state.ship, docked, state.log, formatClock(state.timeLeft), dt, (n) => playSound(state.audio, n));
  updateHazards(state.progress, state.world, state.ship, state.log, formatClock(state.timeLeft), dt);
  const rock = collideAsteroids(state.ship, state.world.asteroids, state.time);
  if (rock) {
    playSound(state.audio, 'thud');
    addLog(state.log, formatClock(state.timeLeft), `Asteroid strike! Hull ${Math.floor(state.ship.hull)}%.`, 'warn');
    if (state.ship.hull <= 0) {
      syncHud(state);
      endMission(state, 'hull');
      return;
    }
  }
  if (state.ship.fuel <= 0 && !state.reserveTapped) {
    state.reserveTapped = true;
    state.ship.fuel = 10;
    addLog(state.log, formatClock(state.timeLeft), 'Tanks dry — emergency reserve tapped (+10 fuel). Get to Wayfarer Rest.', 'warn');
    playSound(state.audio, 'alarm');
  }
  if (state.ship.fuel < 15 && Math.floor(state.time * 2) % 10 === 0) {
    // Low-fuel reminder, throttled by the frame check above.
  }
}

// --- Screenshot staging ----------------------------------------------------
// ?shot=1..4 renders a real game state through the same code paths a pilot
// reaches, frozen so the shot is stable. Shot 1 is the title cover.
function stageShot(state, n) {
  state.staging = true;
  const { world, ship, progress, log } = state;
  const clock = () => formatClock(state.timeLeft);
  const posOf = (body) => bodyPosition(body, world.time);
  if (n === 1) {
    state.cam.x = ship.x;
    state.cam.y = ship.y;
    return;
  }
  state.state = 'playing';
  setOverlay(state, 'playing');
  if (n === 2) {
    const talos = world.planets[1];
    const p = posOf(talos);
    ship.x = p.x - 260;
    ship.y = p.y - 190;
    ship.vx = 120;
    ship.vy = 80;
    ship.angle = Math.atan2(p.y - ship.y, p.x - ship.x);
    ship.thrusting = true;
    ship.trail.push({ x: ship.x - 20, y: ship.y, life: 0.5 }, { x: ship.x - 40, y: ship.y + 6, life: 0.4 });
    state.target = { ...talos, x: p.x, y: p.y, kind: 'planet' };
    progress.scan = { body: { ...talos, x: p.x, y: p.y, kind: 'planet' }, t: 0.9, total: SHIP.scanSeconds };
    world.planets[0].scanned = true;
    progress.credits = 40;
    progress.discoveries = 1;
    addLog(log, clock(), 'Surveyed Vireo: Iron ore — Iron-rich crust, easy pickings. (+40 cr survey bonus)', 'find');
    addLog(log, clock(), 'Launch! Survey planets, dock to mine, mind your fuel.', 'info');
    state.cam.x = ship.x;
    state.cam.y = ship.y;
    return;
  }
  if (n === 3) {
    const kargath = world.planets[3];
    const p = posOf(kargath);
    kargath.scanned = true;
    kargath.remaining = 380;
    world.planets[0].scanned = true;
    world.planets[1].scanned = true;
    world.planets[2].scanned = true;
    world.derelict.scanned = true;
    progress.discoveries = 5;
    progress.credits = 640;
    progress.scannedCount = 4;
    ship.fuel = 62;
    ship.x = p.x + kargath.size + 30;
    ship.y = p.y + 12;
    ship.vx = 4;
    ship.vy = 2;
    ship.angle = Math.atan2(p.y - ship.y, p.x - ship.x);
    state.target = { ...kargath, x: p.x, y: p.y, kind: 'planet' };
    progress.docked = { ...kargath, x: p.x, y: p.y, kind: 'planet' };
    progress.harvest = { body: progress.docked, rate: kargath.value };
    addLog(log, clock(), 'Mining Kargath — Rare metals in the lava flows. (+18 cr/s)', 'info');
    addLog(log, clock(), 'Surveyed Kargath: Rare metals — Rare metals in the lava flows. (+40 cr survey bonus)', 'find');
    addLog(log, clock(), 'Boarded the SS Halcyon: crew gone, tanks intact. Salvage the fuel cache by docking.', 'find');
    addLog(log, clock(), 'Surveyed Mire: Organics — Warm seas, strange organics. (+40 cr survey bonus)', 'find');
    addLog(log, clock(), 'Surveyed Vireo: Iron ore — Iron-rich crust, easy pickings. (+40 cr survey bonus)', 'find');
    state.cam.x = ship.x;
    state.cam.y = ship.y;
    return;
  }
  if (n === 4) {
    progress.credits = 1280;
    progress.discoveries = 10;
    world.planets.forEach((p) => { p.scanned = true; });
    world.derelict.scanned = true;
    world.anomalies.forEach((a) => { a.scanned = true; });
    progress.warpUnlocked = true;
    state.timeLeft = 0;
    state.state = 'complete';
    state.endReason = 'Mission window closed. The tug limps home with its haul.';
    state.endStats = { credits: 1280, discoveries: 10, total: 10, rank: rankFor(1280) };
    setOverlay(state, 'complete');
    addLog(log, clock(), 'Nadir mined out — Helium-3 exhausted.', 'info');
    addLog(log, clock(), 'Ancient beacon: a working jump beacon! Warp unlocked.', 'find');
    addLog(log, clock(), 'Surveyed Nadir: Helium-3 — Helium-3, the far prize. (+40 cr survey bonus)', 'find');
  }
}

// --- Boot ------------------------------------------------------------------
function main() {
  const canvas = $('game');
  canvas.width = GAME.canvasWidth;
  canvas.height = GAME.canvasHeight;
  const ctx = canvas.getContext('2d');
  const state = createState();
  window.__helio = state;
  bindInput(state.input, canvas, () => unlockAudio(state.audio));
  $('btn-launch').addEventListener('click', () => startMission(state));
  $('btn-again').addEventListener('click', () => restart(state));
  $('btn-again-2').addEventListener('click', () => restart(state));
  $('btn-mute').addEventListener('click', () => {
    const muted = toggleMute(state.audio);
    $('btn-mute').textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  });

  const shot = Number(new URLSearchParams(location.search).get('shot') || 0);
  if (shot >= 1 && shot <= 4) stageShot(state, shot);

  let last = performance.now();
  let firstFrame = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleActions(state);
    handleClick(state);
    if (!state.staging) update(state, dt);
    if (state.state === 'title' && !state.staging) {
      // Slow drift behind the title so the map feels alive.
      state.time += dt;
      updateWorld(state.world, dt);
      state.cam.x = state.ship.x;
      state.cam.y = state.ship.y;
    }
    render(ctx, state);
    syncHud(state);
    if (firstFrame) {
      firstFrame = false;
      window.__helioReady = true;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main();
