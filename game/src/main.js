// Astra Cartographer — the game loop and state machine. Wires input, ship,
// scanner, log and renderer together; owns the mission clock, the phase
// changes (briefing → playing → complete / game over) and the restart.

import { CANVAS, WORLD, SCAN, CHART_BONUS_CREDITS } from './config.js';
import { buildStarSystem, chartedCount, nearestSite } from './world.js';
import { createShip, updateShip, setAutopilot } from './ship.js';
import { createScanner, updateScanner, startScan, scanTarget } from './scanner.js';
import { createLog, stampLog } from './log.js';
import { createInput, consumePress, consumeClick } from './input.js';
import { render } from './render.js';
import { randomSeed } from './random.js';
import {
  soundScanPing, soundDiscovery, soundThud, soundClick, soundWarning, unlockAudio,
} from './audio.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;
const ctx = canvas.getContext('2d');

const game = {
  world: null,
  ship: null,
  scanner: null,
  log: null,
  time: 0,
  missionSeconds: 0,
  scanSite: null,
  state: { phase: 'briefing', missionTime: '00:00', time: 0 },
};

function formatTime(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(Math.floor(seconds % 60)).padStart(2, '0');
  return `${mm}:${ss}`;
}

function newRun() {
  game.world = buildStarSystem(randomSeed());
  game.ship = createShip(game.world);
  game.scanner = createScanner();
  game.log = createLog();
  game.missionSeconds = 0;
  game.state = { phase: 'briefing', missionTime: '00:00', time: 0 };
  stampLog(game.log, 'Briefing: chart all 8 wonders of the Veil Reach.');
  stampLog(game.log, 'Port Meridian docks fuel and repairs — for a fee.');
  stampLog(game.log, 'The Maw pays best and bites hardest. Fly careful.');
}

function restart() {
  newRun();
  game.state.phase = 'playing';
  stampLog(game.log, 'New Reach plotted. Kestrel away.');
}

const input = createInput(canvas);

function handleClick(click) {
  unlockAudio();
  // The sector map (bottom-left) is clickable: a tap there plots a course
  // to that point of the Reach, or to the nearest world beside it.
  if (click.x >= 16 && click.x <= 246 && click.y >= CANVAS.height - 156 && click.y <= CANVAS.height - 16) {
    const wx = ((click.x - 16) / 230) * WORLD.width;
    const wy = ((click.y - (CANVAS.height - 156)) / 140) * WORLD.height;
    const station = game.world.station;
    if (Math.hypot(station.x - wx, station.y - wy) < station.radius + 120) {
      // Aim for the dock apron beside the station, never its hull.
      setAutopilot(game.ship, { x: station.x - 190, y: station.y + 40, site: null });
      stampLog(game.log, 'Course set for Port Meridian.');
      soundClick();
      return;
    }
    const site = nearestSite(game.world, wx, wy, 220);
    if (site) {
      setAutopilot(game.ship, { x: site.x, y: site.y, site });
      stampLog(game.log, `Course set for ${site.name}.`);
    } else {
      setAutopilot(game.ship, { x: wx, y: wy, site: null });
  stampLog(game.log, 'Course set for open space.');
    }
    soundClick();
    return;
  }
  const camX = Math.max(0, Math.min(WORLD.width - CANVAS.width, game.ship.x - CANVAS.width / 2));
  const camY = Math.max(0, Math.min(WORLD.height - CANVAS.height, game.ship.y - CANVAS.height / 2));
  const wx = click.x + camX;
  const wy = click.y + camY;
  const site = nearestSite(game.world, wx, wy, 90);
  if (site) {
    // Clicking a site in scan range scans it; further away it becomes the course.
    const dist = Math.hypot(site.x - game.ship.x, site.y - game.ship.y) - site.radius;
    if (dist <= SCAN.range) {
      if (startScan(game.scanner, game.ship, game.world, game.log)) soundScanPing();
    } else {
      setAutopilot(game.ship, { x: site.x, y: site.y, site });
      stampLog(game.log, `Course set for ${site.name}.`);
      soundClick();
    }
    return;
  }
  const station = game.world.station;
  if (Math.hypot(station.x - wx, station.y - wy) < station.radius + 60) {
    setAutopilot(game.ship, { x: station.x - 190, y: station.y + 40, site: null });
    stampLog(game.log, 'Course set for Port Meridian.');
    soundClick();
    return;
  }
  setAutopilot(game.ship, { x: wx, y: wy, site: null });
  stampLog(game.log, 'Course set for open space.');
}

function step(dt) {
  game.time += dt;
  game.state.time = game.time;

  const click = consumeClick(input);
  if (game.state.phase === 'briefing') {
    if (consumePress(input, 'Enter') || consumePress(input, 'Space') || click) {
      unlockAudio();
      game.state.phase = 'playing';
      stampLog(game.log, 'Kestrel away. Good hunting, Cartographer.');
      soundClick();
    }
    return;
  }
  if (game.state.phase === 'complete' || game.state.phase === 'gameover') {
    if (consumePress(input, 'KeyR') || click) restart();
    return;
  }
  if (consumePress(input, 'KeyP')) {
    game.state.phase = game.state.phase === 'paused' ? 'playing' : 'paused';
    return;
  }
  if (game.state.phase === 'paused') return;
  if (consumePress(input, 'KeyR')) {
    restart();
    return;
  }

  game.missionSeconds += dt;
  game.log.clock = game.missionSeconds;
  game.state.missionTime = formatTime(game.missionSeconds);

  if (click) handleClick(click);
  if (consumePress(input, 'KeyE')) {
    if (startScan(game.scanner, game.ship, game.world, game.log)) soundScanPing();
  }

  const events = [];
  updateShip(game.ship, input, game.world, dt, events);
  updateScanner(game.scanner, game.ship, game.world, game.log, dt, events);
  game.scanSite = scanTarget(game.ship, game.world);

  let mawWarned = false;
  for (const ev of events) {
    if (ev.type === 'collision') {
      soundThud();
      stampLog(game.log, `Hull scrape — ${Math.floor(game.ship.hull)} hull left.`);
    } else if (ev.type === 'charted') {
      soundDiscovery();
      if (chartedCount(game.world) >= 8) {
        game.ship.credits += CHART_BONUS_CREDITS;
        game.state.phase = 'complete';
        stampLog(game.log, `SECTOR COMPLETE — bonus +${CHART_BONUS_CREDITS} cr.`);
      }
    } else if (ev.type === 'arrived') {
      stampLog(game.log, `Arrived at ${ev.site.name}. Press E to scan.`);
      soundClick();
    } else if (ev.type === 'maw-warning' && !mawWarned) {
      mawWarned = true;
      soundWarning();
    }
  }

  if (game.ship.hull <= 0) {
    game.state.phase = 'gameover';
    stampLog(game.log, 'Hull failed. Kestrel is lost.');
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}

newRun();
requestAnimationFrame(frame);
