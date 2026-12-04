// Astra Cartographer — the survey ship Kestrel. Thrust, drift, turning,
// autopilot, collisions, docking, and the Maw's pull all live here.

import { SHIP, STATION, MAW, WORLD } from './config.js';

export function createShip(world) {
  return {
    // Parked just off Port Meridian's dock, nose toward the first site.
    x: world.station.x - 190,
    y: world.station.y + 40,
    vx: 0,
    vy: 0,
    angle: -0.35,
    fuel: SHIP.startFuel,
    hull: SHIP.startHull,
    credits: SHIP.startCredits,
    thrusting: false,
    autopilot: null, // { x, y, site } or null
    collisionCooldown: 0,
    docked: false,
  };
}

function clampToWorld(ship) {
  const m = 60;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = -Math.abs(ship.vy) * 0.4; }
}

function steerToward(ship, tx, ty, dt) {
  const desired = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = desired - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = SHIP.turnRate * dt;
  ship.angle += Math.max(-step, Math.min(step, diff));
  return Math.abs(diff);
}

export function updateShip(ship, input, world, dt, events) {
  ship.thrusting = false;
  ship.collisionCooldown = Math.max(0, ship.collisionCooldown - dt);

  const speed = Math.hypot(ship.vx, ship.vy);
  const nearStation =
    Math.hypot(ship.x - world.station.x, ship.y - world.station.y) <
    STATION.dockRange + world.station.radius;
  ship.docked = nearStation && speed < STATION.dockSpeed;

  // Manual helm cancels autopilot the moment the pilot touches the stick.
  if (input.left || input.right || input.thrust) ship.autopilot = null;

  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;

  let wantThrust = input.thrust;
  if (ship.autopilot) {
    const t = ship.autopilot;
    const dist = Math.hypot(t.x - ship.x, t.y - ship.y);
    const stopAt = t.site ? t.site.radius + 150 : 60;
    const speed = Math.hypot(ship.vx, ship.vy);
    // Brake early: the distance needed to shed this speed, so the ship
    // arrives slow instead of overshooting and swinging back.
    const brakeDist = (speed * speed) / (2 * SHIP.thrust) + 30;
    if (dist < stopAt) {
      // Hold station: brake against the drift until nearly still, then stop.
      if (speed > 30 && ship.fuel > 0) {
        const misalignment = steerToward(ship, ship.x - ship.vx, ship.y - ship.vy, dt);
        wantThrust = misalignment < 0.6;
      } else {
        ship.vx = 0;
        ship.vy = 0;
        ship.autopilot = null;
        if (t.site && !t.site.charted) events.push({ type: 'arrived', site: t.site });
      }
    } else if (dist < brakeDist && speed > 30) {
      const misalignment = steerToward(ship, ship.x - ship.vx, ship.y - ship.vy, dt);
      wantThrust = misalignment < 0.6 && ship.fuel > 0;
    } else {
      const misalignment = steerToward(ship, t.x, t.y, dt);
      wantThrust = misalignment < 0.6 && ship.fuel > 0;
    }
  }

  if (wantThrust && ship.fuel > 0) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrainPerSecond * dt);
  }
  if (input.brake) {
    ship.vx *= Math.pow(SHIP.brakeRate, dt * 60);
    ship.vy *= Math.pow(SHIP.brakeRate, dt * 60);
  }

  // The Maw drags at anything that drifts too close.
  const maw = world.sites.find((s) => s.id === 'the-maw');
  if (maw) {
    const dx = maw.x - ship.x;
    const dy = maw.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < MAW.pullRange && d > 1) {
      const pull = MAW.pullStrength * (1 - d / MAW.pullRange) * dt;
      ship.vx += (dx / d) * pull;
      ship.vy += (dy / d) * pull;
    }
    if (d < maw.radius + MAW.dangerRange) {
      ship.hull = Math.max(0, ship.hull - MAW.damagePerSecond * dt);
      events.push({ type: 'maw-warning' });
    }
  }

  // Cap speed so drift stays readable.
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > SHIP.maxSpeed) {
    ship.vx = (ship.vx / sp) * SHIP.maxSpeed;
    ship.vy = (ship.vy / sp) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  clampToWorld(ship);

  // Bump into planets, rocks and the station: a scrape, a bounce, a lesson.
  const solids = [...world.sites, world.station];
  for (const body of solids) {
    const dx = ship.x - body.x;
    const dy = ship.y - body.y;
    const d = Math.hypot(dx, dy);
    const min = body.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = body.x + nx * min;
      ship.y = body.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.7 * into * nx;
        ship.vy -= 1.7 * into * ny;
      }
      if (ship.collisionCooldown <= 0 && Math.abs(into) > 40) {
        ship.hull = Math.max(0, ship.hull - SHIP.collisionDamage);
        ship.collisionCooldown = SHIP.collisionCooldownSeconds;
        events.push({ type: 'collision', body });
      }
    }
  }
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.r + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.7 * into * nx;
        ship.vy -= 1.7 * into * ny;
      }
      if (ship.collisionCooldown <= 0 && Math.abs(into) > 40) {
        ship.hull = Math.max(0, ship.hull - SHIP.collisionDamage);
        ship.collisionCooldown = SHIP.collisionCooldownSeconds;
        events.push({ type: 'collision', body: rock });
      }
    }
  }

  // Docked: fuel and repairs flow, priced by the unit, while the ship rests.
  if (ship.docked) {
    if (ship.fuel < SHIP.maxFuel && ship.credits > 0) {
      const want = Math.min(STATION.refuelPerSecond * dt, SHIP.maxFuel - ship.fuel);
      const afford = Math.min(want, ship.credits / STATION.refuelPricePerFuel);
      ship.fuel += afford;
      ship.credits -= afford * STATION.refuelPricePerFuel;
    }
    if (ship.hull < SHIP.maxHull && ship.credits > 0) {
      const want = Math.min(STATION.repairPerSecond * dt, SHIP.maxHull - ship.hull);
      const afford = Math.min(want, ship.credits / STATION.repairPricePerHull);
      ship.hull += afford;
      ship.credits -= afford * STATION.repairPricePerHull;
    }
  }
}

export function setAutopilot(ship, target) {
  ship.autopilot = target;
}
