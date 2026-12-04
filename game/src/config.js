// HELIO DRIFT — tuning constants, palette and the Kestrel system definition.
// One job: every number the rest of the game reads, in one place.
export const GAME = {
  title: 'HELIO DRIFT',
  subtitle: 'Salvage run in the Kestrel system',
  seed: 20261204,
  missionSeconds: 300,
  worldRadius: 3400,
  canvasWidth: 1280,
  canvasHeight: 800,
};

export const SHIP = {
  radius: 14,
  thrustAccel: 170,
  maxSpeed: 300,
  turnRate: 3.4, // radians per second
  brakeAccel: 220,
  fuelMax: 100,
  fuelBurnPerSecond: 5.5, // while thrusting
  warpFuelCost: 8,
  hullMax: 100,
  asteroidDamage: 12,
  dockRadius: 46,
  dockMaxSpeed: 55,
  scanRange: 340,
  scanRevealRange: 650,
  scanSeconds: 1.5,
};

export const ECONOMY = {
  refuelCreditsPerFuel: 1 / 3, // 1 credit buys 3 fuel
  derelictFuelBonus: 25,
  dataCacheCredits: 120,
  discoveryBonus: 40, // credits for each first scan of a body
};

export const PALETTE = {
  space: '#04081a',
  spaceEdge: '#0a1230',
  hudPanel: 'rgba(6, 14, 34, 0.82)',
  hudBorder: 'rgba(94, 234, 255, 0.35)',
  hudText: '#d7f6ff',
  hudDim: '#7fa8c0',
  accent: '#ffb454', // amber — warnings, credits
  cyan: '#5eeaff',
  green: '#7dffa8',
  red: '#ff6b6b',
  violet: '#c9a7ff',
};

// Planets of the Kestrel system. orbitRadius in world px, angle in radians,
// size in px, value = credits harvested per second while docked, stock = total.
export const PLANETS = [
  { name: 'Vireo', kind: 'rocky', orbitRadius: 520, angle: 0.6, size: 34, base: '#8a6f5c', top: '#c9a184', resource: 'Iron ore', value: 6, stock: 220, blurb: 'Iron-rich crust, easy pickings.' },
  { name: 'Talos', kind: 'desert', orbitRadius: 860, angle: 2.4, size: 42, base: '#a8763e', top: '#e0aa6a', resource: 'Copper veins', value: 9, stock: 320, blurb: 'Copper veins under the dunes.' },
  { name: 'Mire', kind: 'ocean', orbitRadius: 1240, angle: 4.1, size: 48, base: '#1d5f8a', top: '#4fb3e8', resource: 'Organics', value: 12, stock: 420, blurb: 'Warm seas, strange organics.' },
  { name: 'Kargath', kind: 'volcanic', orbitRadius: 1750, angle: 1.2, size: 44, base: '#5c1f1f', top: '#ff7a3c', resource: 'Rare metals', value: 18, stock: 560, blurb: 'Rare metals in the lava flows.' },
  { name: 'Ilya', kind: 'ice', orbitRadius: 2250, angle: 3.5, size: 40, base: '#7fa8c9', top: '#dff2ff', resource: 'Volatiles', value: 15, stock: 480, blurb: 'Volatiles locked in the ice.' },
  { name: 'Nadir', kind: 'gas giant', orbitRadius: 2850, angle: 5.3, size: 92, base: '#7a5c9e', top: '#c9a7ff', resource: 'Helium-3', value: 26, stock: 900, blurb: 'Helium-3, the far prize.' },
];

export const STATION = {
  name: 'Wayfarer Rest',
  orbitRadius: 1020,
  angle: 5.6,
  size: 26,
};

export const DERELICT = {
  name: 'SS Halcyon',
  orbitRadius: 1500,
  angle: 2.9,
  size: 22,
};

export const ANOMALIES = [
  { id: 'beacon', name: 'Ancient beacon', orbitRadius: 2050, angle: 0.2, reward: 'warp' },
  { id: 'cache', name: 'Data cache', orbitRadius: 700, angle: 3.9, reward: 'credits' },
  { id: 'bloom', name: 'Ion bloom', orbitRadius: 2600, angle: 4.6, reward: 'hazard' },
];

export const BELT = { inner: 1380, outer: 1620, count: 90, sizeMin: 4, sizeMax: 13 };

export const RANKS = [
  { min: 1500, title: 'Legend of the Kestrel' },
  { min: 1000, title: 'Master Salvager' },
  { min: 600, title: 'Seasoned Prospector' },
  { min: 300, title: 'Working Pilot' },
  { min: 0, title: 'Rookie Drifter' },
];
