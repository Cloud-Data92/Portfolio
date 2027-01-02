// Synthetic receipts only. Recompute each prefix so seeking never mutates history.
export const pad = (n) => String(n).padStart(2, "0");
export function clock(seconds) {
  return [9, Math.floor(seconds / 60), seconds % 60].map(pad).join(":");
}

// One simulated API poll per second. A stalled writer can later drain two records per tick.
const responseTimes = [
  92, 88, 103, 97, 90, 115, 110, 430, 96, 84, 91, 82, 120, 185, 278, 315, 199,
  124, 89, 95, 476, 146, 99, 114, 95, 123, 204, 312, 290, 118, 395, 105, 92, 97,
  91, 86,
];
const values = [
  100, 100.4, 101, 100.6, 100.6, 101.3, 100.9, 101.5, 101.2, 102, 101.7, 102.4,
  102.1, 101.6, 101.9, 102.7, 102.2, 102.2, 101.7, 101.2, 101.5, 100.9, 101.2,
  101.6, 102.5, 102.9, 102.3, 102.3, 101.8, 102.4, 103.2, 102.8, 102.4, 102.6,
  103.1, 102.9,
];
export const marketEvents = responseTimes.map((latency, i) => {
  const tick = i + 1,
    id = { 5: 4, 18: 17, 28: 27 }[tick] ?? tick;
  return {
    tick,
    id: "EV-" + pad(id),
    latency,
    value: values[i],
    created: [8, 21, 31].includes(tick) ? tick - 4 : id,
    writer: ![14, 15, 16, 26, 27, 28, 29].includes(tick),
  };
});
// A change applies from the selected receipt onward. Scrubbing never loses the earlier history.
export function setWriter(schedule, tick, ready) {
  const next = new Map(schedule);
  for (let i = tick; i <= marketEvents.length; i++) {
    if (ready && i > tick) next.delete(i);
    else next.set(i, ready);
  }
  return next;
}
export function marketState(n, schedule = new Map()) {
  const rows = [],
    seen = new Set(),
    accepted = [],
    queue = [];
  let late = 0,
    duplicates = 0;
  for (const event of marketEvents.slice(0, n)) {
    const row = { ...event, writer: schedule.get(event.tick) ?? event.writer };
    rows.push(row);
    if (seen.has(row.id)) {
      row.status = "Duplicate";
      duplicates++;
    } else if (row.tick - row.created > 2) {
      row.status = "Late";
      late++;
    } else {
      row.status = "Queued";
      queue.push(row);
    }
    seen.add(row.id);
    if (row.writer)
      for (const item of queue.splice(0, 2)) {
        item.status = "Stored";
        item.written = row.tick;
        accepted.push(item);
      }
    row.depth = queue.length;
  }
  const times = rows.map((r) => r.latency).sort((a, b) => a - b);
  const p95 = times[Math.ceil(times.length * 0.95) - 1] ?? 0;
  return { rows, accepted, queue, late, duplicates, p95 };
}
