// Astra Cartographer — the discovery log. Every charted site, every warning
// and every docking lands here as a short stamped line the pilot can read
// back; the panel shows the newest entries first.

export function createLog() {
  return { entries: [], clock: 0 };
}

export function stampLog(log, text) {
  const mm = String(Math.floor(log.clock / 60)).padStart(2, '0');
  const ss = String(Math.floor(log.clock % 60)).padStart(2, '0');
  log.entries.unshift({ time: `${mm}:${ss}`, text });
  if (log.entries.length > 30) log.entries.length = 30;
}

export function logLines(log, max) {
  return log.entries.slice(0, max);
}
