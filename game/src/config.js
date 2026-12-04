// Astra Cartographer — tuning constants. One place for every number that
// shapes how the ship flies, how much a discovery pays and how far a scan
// reaches, so balancing the game never means hunting through the code.

export const CANVAS = { width: 1280, height: 800 };

export const WORLD = {
  width: 4200,
  height: 2800,
  starCount: 420,
  nebulaCount: 7,
  asteroidCount: 42,
};

// The ship. Thrust is the only way to move; drift is forever, so every burn
// is a decision about fuel.
export const SHIP = {
  radius: 14,
  thrust: 260,
  turnRate: 3.6,
  maxSpeed: 330,
  brakeRate: 0.92,
  startFuel: 100,
  maxFuel: 100,
  thrustDrainPerSecond: 2.4,
  startHull: 100,
  maxHull: 100,
  startCredits: 80,
  collisionDamage: 9,
  collisionCooldownSeconds: 0.8,
};

export const SCAN = {
  range: 190,
  // A scan takes a moment; the ring closes in while the ship must hold still-ish.
  durationSeconds: 1.6,
  maxDriftWhileScanning: 60,
};

// Port Meridian, the only friendly dock in the Reach.
export const STATION = {
  dockRange: 150,
  dockSpeed: 55,
  refuelPerSecond: 25,
  refuelPricePerFuel: 0.5,
  repairPerSecond: 8,
  repairPricePerHull: 1,
};

// The Maw pulls ships that wander too close and chews hull off the careless.
export const MAW = {
  pullRange: 520,
  pullStrength: 260,
  dangerRange: 130,
  damagePerSecond: 6,
};

// Charting every site ends the run with a bonus.
export const CHART_BONUS_CREDITS = 200;
