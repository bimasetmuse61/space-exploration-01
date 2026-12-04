// Astra Cartographer — everything the eye sees. One canvas, drawn in layers:
// deep space, the bodies, the ship, then the interface (resource bars, the
// discovery log, the minimap and the state overlays). The HUD is painted on
// the canvas so a screenshot always shows the whole game.

import { CANVAS, WORLD, SHIP, SCAN } from './config.js';
import { chartedCount } from './world.js';

function cameraFor(ship) {
  const x = Math.max(0, Math.min(WORLD.width - CANVAS.width, ship.x - CANVAS.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - CANVAS.height, ship.y - CANVAS.height / 2));
  return { x, y };
}

function drawStars(ctx, world, cam, time) {
  for (const s of world.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -4 || sx > CANVAS.width + 4 || sy < -4 || sy > CANVAS.height + 4) continue;
    const tw = 0.7 + 0.3 * Math.sin(time * 1.4 + s.twinkle);
    ctx.globalAlpha = s.bright * tw;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, world, cam) {
  for (const n of world.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > CANVAS.width + n.r || sy < -n.r || sy > CANVAS.height + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, site, cam, time) {
  const sx = site.x - cam.x;
  const sy = site.y - cam.y;
  if (sx < -site.radius - 90 || sx > CANVAS.width + site.radius + 90 ||
      sy < -site.radius - 90 || sy > CANVAS.height + site.radius + 90) return;

  if (site.kind === 'anomaly') {
    // The Maw: bent starlight ring around a black heart.
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.25);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 1 ? site.accent : site.color;
      ctx.globalAlpha = 0.9 - i * 0.25;
      ctx.lineWidth = 5 - i;
      ctx.beginPath();
      ctx.ellipse(0, 0, site.radius + 14 + i * 7, (site.radius + 14 + i * 7) * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = site.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    const g = ctx.createRadialGradient(
      sx - site.radius * 0.35, sy - site.radius * 0.4, site.radius * 0.1,
      sx, sy, site.radius,
    );
    g.addColorStop(0, site.accent);
    g.addColorStop(0.35, site.color);
    g.addColorStop(1, site.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks: craters on rock, bands on gas and water.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 5; i++) {
      const a = site.seedOffset + i * 1.7;
      const d = site.radius * (0.25 + (i % 3) * 0.2);
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d, site.radius * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    if (site.kind === 'wreck' || site.kind === 'ruin') {
      ctx.strokeStyle = site.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius + 8, site.seedOffset, site.seedOffset + Math.PI * 1.2);
      ctx.stroke();
    }
    if (site.id === 'tessellate') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius + 6, 0.4, 2.4);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Charted sites wear a green ring; the rest wait for the surveyor.
  if (site.charted) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name and one-line identity, always legible over the dark.
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText(site.name.toUpperCase(), sx, sy + site.radius + 22);
  ctx.font = '11px monospace';
  ctx.fillStyle = site.charted ? '#4ade80' : '#9fb4d8';
  ctx.fillText(site.charted ? '✓ CHARTED' : site.blurb, sx, sy + site.radius + 38);
}

function drawStation(ctx, station, cam, time) {
  const sx = station.x - cam.x;
  const sy = station.y - cam.y;
  if (sx < -120 || sx > CANVAS.width + 120 || sy < -120 || sy > CANVAS.height + 120) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#c8d6ea';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * station.radius * 0.55, Math.sin(a) * station.radius * 0.55);
    ctx.lineTo(Math.cos(a) * station.radius, Math.sin(a) * station.radius);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(sx, sy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText('PORT MERIDIAN', sx, sy + station.radius + 22);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('DOCK — FUEL & REPAIRS', sx, sy + station.radius + 38);
}

function drawAsteroids(ctx, world, cam, time) {
  ctx.fillStyle = '#8d97a8';
  for (const rock of world.asteroids) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    if (sx < -40 || sx > CANVAS.width + 40 || sy < -40 || sy > CANVAS.height + 40) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.rot + time * rock.rotSpeed);
    ctx.globalAlpha = rock.shade;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = rock.r * (0.75 + ((i * 37) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, ship, cam, time) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    fg.addColorStop(0, '#ffd166');
    fg.addColorStop(1, 'rgba(226,88,62,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Kestrel silhouette: a swept dart with a bright cockpit.
  ctx.fillStyle = '#e8f0ff';
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(5, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Docked glow.
  if (ship.docked) {
    ctx.strokeStyle = 'rgba(255,209,102,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(sx, sy, SHIP.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawAutopilot(ctx, ship, cam) {
  if (!ship.autopilot) return;
  const t = ship.autopilot;
  ctx.strokeStyle = 'rgba(125,211,252,0.65)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
  ctx.lineTo(t.x - cam.x, t.y - cam.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.arc(t.x - cam.x, t.y - cam.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  if (t.site) {
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`COURSE: ${t.site.name.toUpperCase()}`, t.x - cam.x, t.y - cam.y - 20);
  }
}

function drawScanRing(ctx, scanner, cam, time) {
  if (!scanner.active) return;
  const site = scanner.active;
  const sx = site.x - cam.x;
  const sy = site.y - cam.y;
  const r = site.radius + 26 - scanner.progress * 18;
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(4, r), 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(74,222,128,0.4)';
  ctx.beginPath();
  ctx.arc(sx, sy, site.radius + 30, -Math.PI / 2, -Math.PI / 2 + scanner.progress * Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`SCANNING ${Math.round(scanner.progress * 100)}%`, sx, sy - site.radius - 34);
}

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(10,16,32,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4);
  ctx.strokeStyle = 'rgba(232,240,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 4);
}

function drawHud(ctx, ship, world, state, time) {
  const charted = chartedCount(world);
  ctx.fillStyle = 'rgba(6,10,24,0.82)';
  ctx.fillRect(0, 0, CANVAS.width, 58);
  ctx.strokeStyle = 'rgba(125,211,252,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 58);
  ctx.lineTo(CANVAS.width, 58);
  ctx.stroke();

  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText('ASTRA CARTOGRAPHER', 16, 24);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('SURVEY SHIP KESTREL  ·  THE VEIL REACH', 16, 42);

  bar(ctx, 330, 12, 210, 18, ship.fuel / 100, ship.fuel < 25 ? '#e2583e' : '#f59e0b', 'FUEL', `${Math.floor(ship.fuel)}`);
  bar(ctx, 330, 34, 210, 18, ship.hull / 100, ship.hull < 30 ? '#e2583e' : '#4ade80', 'HULL', `${Math.floor(ship.hull)}`);

  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`◈ ${Math.floor(ship.credits)} CR`, 570, 26);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`CHARTED ${charted}/8`, 570, 46);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`T+${state.missionTime}`, CANVAS.width - 16, 26);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(state.phase === 'playing' ? 'CLICK A WORLD TO SET COURSE' : state.phase.toUpperCase(), CANVAS.width - 16, 46);
}

function drawLogPanel(ctx, log) {
  const x = 972;
  const y = 72;
  const w = 292;
  const h = 300;
  ctx.fillStyle = 'rgba(6,10,24,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(125,211,252,0.35)';
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('— DISCOVERY LOG —', x + 12, y + 20);
  ctx.font = '11px monospace';
  let ly = y + 40;
  for (const e of log.entries.slice(0, 11)) {
    const wrapped = wrapText(e.text, 38);
    wrapped.slice(0, 2).forEach((part, j) => {
      if (ly > y + h - 10) return;
      ctx.fillStyle = j === 0 && e === log.entries[0] ? '#e8f0ff' : '#9fb4d8';
      ctx.fillText(j === 0 ? `[${e.time}] ${part}` : `        ${part}`, x + 12, ly);
      ly += 13;
    });
    ly += 5;
    if (ly > y + h - 10) break;
  }
  if (log.entries.length === 0) {
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('No discoveries yet.', x + 12, y + 44);
    ctx.fillText('Fly to a world and scan it.', x + 12, y + 60);
  }
}

function wrapText(text, width) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    if ((cur + ' ' + word).trim().length > width) {
      lines.push(cur.trim());
      cur = word;
    } else {
      cur = `${cur} ${word}`;
    }
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

function drawMinimap(ctx, ship, world) {
  const x = 16;
  const y = CANVAS.height - 156;
  const w = 230;
  const h = 140;
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  ctx.fillStyle = 'rgba(6,10,24,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(125,211,252,0.35)';
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('SECTOR MAP', x + 8, y + 14);
  for (const site of world.sites) {
    ctx.fillStyle = site.charted ? '#4ade80' : site.color;
    ctx.beginPath();
    ctx.arc(x + site.x * sx, y + site.y * sy, site.charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(x + world.station.x * sx, y + world.station.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + ship.x * sx, y + ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(x + ship.x * sx, y + ship.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHints(ctx, ship, scanSite, state) {
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('W / ↑ thrust · A D steer · S brake · E scan · P pause · R restart · Click a world or the sector map to autopilot', CANVAS.width / 2, CANVAS.height - 14);
  if (scanSite && !scanSite.charted && state.phase === 'playing') {
    const cam = cameraFor(ship);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`PRESS E TO SCAN ${scanSite.name.toUpperCase()}`, ship.x - cam.x, ship.y - cam.y - 34);
  }
  if (ship.fuel <= 0 && state.phase === 'playing') {
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#e2583e';
    ctx.fillText('OUT OF FUEL — DRIFT TO PORT MERIDIAN OR PRESS R TO RESTART', CANVAS.width / 2, 84);
  }
  if (ship.docked && state.phase === 'playing') {
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('DOCKED AT PORT MERIDIAN — REFUELLING & REPAIRING', CANVAS.width / 2, 84);
  }
}

function drawOverlay(ctx, state, ship, world) {
  const charted = chartedCount(world);
  if (state.phase === 'briefing') {
    ctx.fillStyle = 'rgba(4,6,16,0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f0ff';
    ctx.font = 'bold 44px monospace';
    ctx.fillText('ASTRA CARTOGRAPHER', CANVAS.width / 2, 250);
    ctx.font = '16px monospace';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('Chart all eight wonders of the Veil Reach', CANVAS.width / 2, 292);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#c9d8ef';
    const lines = [
      'You fly the survey ship Kestrel. Fuel burns with every thrust,',
      'so plot your route: near worlds pay little, far wonders pay much.',
      'Scan a world up close (E), dodge the rocks, and mind the Maw.',
      'Dock at Port Meridian to refuel and repair — it costs credits.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, CANVAS.width / 2, 340 + i * 24));
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#ffd166';
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', CANVAS.width / 2, 480);
    ctx.font = '12px monospace';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('W thrust · A/D steer · S brake · E scan · Click a world to autopilot', CANVAS.width / 2, 520);
  } else if (state.phase === 'complete') {
    ctx.fillStyle = 'rgba(4,16,8,0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 40px monospace';
    ctx.fillText('SECTOR COMPLETE', CANVAS.width / 2, 320);
    ctx.fillStyle = '#e8f0ff';
    ctx.font = '16px monospace';
    ctx.fillText(`All 8 wonders charted in ${state.missionTime}  ·  Bonus +200 cr  ·  Final credits ${Math.floor(ship.credits)}`, CANVAS.width / 2, 364);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('PRESS R TO CHART A NEW REACH', CANVAS.width / 2, 410);
  } else if (state.phase === 'gameover') {
    ctx.fillStyle = 'rgba(16,4,4,0.66)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2583e';
    ctx.font = 'bold 40px monospace';
    ctx.fillText('KESTREL LOST', CANVAS.width / 2, 320);
    ctx.fillStyle = '#e8f0ff';
    ctx.font = '16px monospace';
    ctx.fillText(`Hull failed with ${charted}/8 wonders charted. The Reach keeps its secrets — for now.`, CANVAS.width / 2, 364);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('PRESS R TO FLY AGAIN', CANVAS.width / 2, 410);
  } else if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(4,6,16,0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f0ff';
    ctx.font = 'bold 36px monospace';
    ctx.fillText('PAUSED', CANVAS.width / 2, 380);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('Press P to resume', CANVAS.width / 2, 416);
  }
}

export function render(ctx, game) {
  const { ship, world, scanner, log, state, time } = game;
  const cam = cameraFor(ship);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawNebulae(ctx, world, cam);
  drawStars(ctx, world, cam, time);
  drawAsteroids(ctx, world, cam, time);
  drawStation(ctx, world.station, cam, time);
  for (const site of world.sites) drawPlanet(ctx, site, cam, time);
  drawAutopilot(ctx, ship, cam);
  drawShip(ctx, ship, cam, time);
  drawScanRing(ctx, scanner, cam, time);
  drawHud(ctx, ship, world, state, time);
  drawLogPanel(ctx, log);
  drawMinimap(ctx, ship, world);
  drawHints(ctx, ship, game.scanSite, state);
  drawOverlay(ctx, state, ship, world);
}
