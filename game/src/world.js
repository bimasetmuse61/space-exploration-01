// Astra Cartographer — the Veil Reach itself. One seeded function builds the
// whole map: the station, the eight chartable sites, the drifting rocks and
// the backdrop stars. Every name, colour and discovery note is original.

import { WORLD, MAW } from './config.js';
import { mulberry32, range, pick } from './random.js';

// The eight places worth reaching. Each pays credits when first charted and
// carries a discovery note for the log. Values rise with distance from the
// station, so the map rewards going further.
const SITE_DEFS = [
  {
    id: 'emberhold', name: 'Emberhold', kind: 'planet', radius: 64,
    color: '#e2583e', dark: '#7a2418', accent: '#ffb347',
    value: 60, note: 'Rivers of cooling lava. Fuel seeps from the vents — the Reach refuels here.',
    blurb: 'Lava world',
  },
  {
    id: 'tessellate', name: 'Tessellate', kind: 'planet', radius: 52,
    color: '#7fd4ff', dark: '#1d4e6b', accent: '#d6f4ff',
    value: 90, note: 'A crystal desert that hums one pure note. Shards refract the ship lights.',
    blurb: 'Crystal desert',
  },
  {
    id: 'pale-choir', name: 'Pale Choir', kind: 'moon', radius: 40,
    color: '#dfe9f5', dark: '#6d7f96', accent: '#ffffff',
    value: 110, note: 'Ice plains sing when the wind crosses them. The crew records the chord.',
    blurb: 'Singing ice moon',
  },
  {
    id: 'gallowglass', name: 'Gallowglass', kind: 'wreck', radius: 46,
    color: '#9aa5b1', dark: '#3c4450', accent: '#ffd166',
    value: 130, note: 'A fleet graveyard, hulls tangled like driftwood. One beacon still blinks.',
    blurb: 'Derelict fleet',
  },
  {
    id: 'mirrorsea', name: 'Mirrorsea', kind: 'planet', radius: 70,
    color: '#3ec6a7', dark: '#0f5b4a', accent: '#b8fff0',
    value: 80, note: 'An ocean with no shore and no bottom. The surface mirrors constellations.',
    blurb: 'Endless ocean',
  },
  {
    id: 'cinderwick', name: 'Cinderwick', kind: 'planet', radius: 48,
    color: '#b5651d', dark: '#4a2408', accent: '#ff8c42',
    value: 70, note: 'Ash falls upward here. Volcanoes light the night side like a festival.',
    blurb: 'Ash volcanoes',
  },
  {
    id: 'hollow-lantern', name: 'Hollow Lantern', kind: 'ruin', radius: 42,
    color: '#c9a86a', dark: '#5c4a26', accent: '#ffe9a8',
    value: 120, note: 'A hollowed asteroid, carved into a lantern-city. Its lamps still burn.',
    blurb: 'Lantern-city ruin',
  },
  {
    id: 'the-maw', name: 'The Maw', kind: 'anomaly', radius: 58,
    color: '#8b5cf6', dark: '#1a0b2e', accent: '#e9d5ff',
    value: 150, note: 'A sleeping black hole, ringed in bent starlight. Chart it from a safe distance.',
    blurb: 'Black hole — keep clear',
  },
];

// Fixed-ish spread: each site owns a sector so the map always reads as a map.
const SITE_SPOTS = [
  [700, 560], [1450, 420], [2350, 520], [3300, 620],
  [3600, 1650], [2900, 2250], [1850, 2350], [850, 1900],
];

export function buildStarSystem(seed) {
  const rng = mulberry32(seed);

  const stars = [];
  for (let i = 0; i < WORLD.starCount; i++) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0, Math.PI * 2),
      bright: range(rng, 0.35, 1),
    });
  }

  const nebulae = [];
  const nebulaColors = ['#2b1b4d', '#123a4d', '#4d1b2e', '#1d3a24'];
  for (let i = 0; i < WORLD.nebulaCount; i++) {
    nebulae.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: range(rng, 320, 620),
      color: pick(rng, nebulaColors),
    });
  }

  const sites = SITE_DEFS.map((def, i) => {
    const [sx, sy] = SITE_SPOTS[i];
    return {
      ...def,
      x: sx + range(rng, -90, 90),
      y: sy + range(rng, -70, 70),
      charted: false,
      seedOffset: rng() * Math.PI * 2,
    };
  });

  const station = {
    id: 'port-meridian', name: 'Port Meridian', kind: 'station', radius: 56,
    x: 2100, y: 1400,
    note: 'The only friendly dock in the Reach. Fuel and repairs, priced fair.',
  };

  const asteroids = [];
  for (let i = 0; i < WORLD.asteroidCount; i++) {
    asteroids.push({
      x: range(rng, 150, WORLD.width - 150),
      y: range(rng, 150, WORLD.height - 150),
      r: range(rng, 9, 26),
      vx: range(rng, -9, 9),
      vy: range(rng, -9, 9),
      rot: rng() * Math.PI * 2,
      rotSpeed: range(rng, -0.4, 0.4),
      shade: range(rng, 0.4, 0.75),
    });
  }

  return { seed, stars, nebulae, sites, station, asteroids, mawRange: MAW.pullRange };
}

export function chartableSites(world) {
  return world.sites;
}

export function chartedCount(world) {
  return world.sites.filter((s) => s.charted).length;
}

export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const site of world.sites) {
    const dx = site.x - x;
    const dy = site.y - y;
    const d = Math.hypot(dx, dy) - site.radius;
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}
