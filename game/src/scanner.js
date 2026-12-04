// Astra Cartographer — the survey scanner. Hold still near an uncharted
// site and press E (or click it): the scan ring closes in, the site is
// charted, its note joins the log and its survey fee lands in credits.

import { SCAN } from './config.js';
import { stampLog } from './log.js';
import { nearestSite } from './world.js';

export function createScanner() {
  return { active: null, progress: 0 };
}

export function scanTarget(ship, world) {
  return nearestSite(world, ship.x, ship.y, SCAN.range);
}

export function updateScanner(scanner, ship, world, log, dt, events) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (scanner.active) {
    const site = scanner.active;
    const dist = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
    if (dist > SCAN.range || speed > SCAN.maxDriftWhileScanning) {
      scanner.active = null;
      scanner.progress = 0;
      stampLog(log, `Scan of ${site.name} lost — hold still and stay close.`);
      events.push({ type: 'scan-lost', site });
      return;
    }
    scanner.progress += dt / SCAN.durationSeconds;
    if (scanner.progress >= 1) {
      site.charted = true;
      ship.credits += site.value;
      scanner.active = null;
      scanner.progress = 0;
      stampLog(log, `CHARTED ${site.name} — ${site.note}`);
      stampLog(log, `Survey fee +${site.value} cr for ${site.name}.`);
      events.push({ type: 'charted', site });
    }
  }
}

export function startScan(scanner, ship, world, log) {
  if (scanner.active) return false;
  const site = scanTarget(ship, world);
  if (!site) return false;
  if (site.charted) {
    stampLog(log, `${site.name} is already on the charts.`);
    return false;
  }
  scanner.active = site;
  scanner.progress = 0;
  stampLog(log, `Scanning ${site.name}… hold her steady.`);
  return true;
}
