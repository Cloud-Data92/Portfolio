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

// Fictional flights over real coastlines. Every path enters and leaves beyond
// the frame, so a continuous loop never makes an aircraft jump into view.
export const MAP = { width: 720, height: 378 };
export const SIDES = {
  allied: { label: "Allied", color: "#58b4ff" },
  other: { label: "Non-allied", color: "#ff7a66" },
  civilian: { label: "Civilian", color: "#c3cfde" },
};
export const regions = [
  {
    id: "hormuz",
    name: "Strait of Hormuz",
    places: [["Strait of Hormuz", 468, 171, "sea"], ["Persian Gulf", 252, 142, "sea"], ["Gulf of Oman", 582, 263, "sea"], ["Dubai", 410, 236, "city"], ["Doha", 234, 232, "city"], ["Abu Dhabi", 368, 275, "city"], ["Muscat", 558, 320, "city"], ["Bandar Abbas", 458, 132, "city"], ["Fujairah", 461, 240, "city"], ["Iran", 365, 74, "country"], ["U.A.E.", 393, 305, "country"], ["Oman", 492, 339, "country"]],
    tracks: [
      { id: "SIM 01", side: "allied", offset: 0.36, climb: [31000, 30800, 26000, 19000], path: [[780, 138], [482, 67], [189, 162], [232, -60]] },
      { id: "SIM 02", side: "other", offset: 0.63, climb: [16000, 22000, 26500, 27000], path: [[780, 51], [496, 186], [159, 56], [-60, 162]] },
      { id: "SIM 03", side: "allied", offset: 0.09, climb: [37000, 37000, 37000, 36500], path: [[780, 81], [434, 211], [225, 149], [-60, 192]] },
      { id: "SIM 04", side: "civilian", offset: 0.79, climb: [21000, 21000, 24000, 30000], path: [[780, 204], [453, 224], [160, 147], [-60, 189]] },
      { id: "SIM 05", side: "other", offset: 0.98, climb: [24000, 27500, 28000, 28000], path: [[780, 21], [522, 57], [173, 49], [232, -60]] },
    ],
  },
  {
    id: "redsea",
    name: "Red Sea",
    places: [["Red Sea", 261, 86, "sea"], ["Gulf of Aden", 539, 289, "sea"], ["Aden", 441, 271, "city"], ["Sanaa", 413, 184, "city"], ["Hodeidah", 372, 203, "city"], ["Massawa", 256, 175, "city"], ["Jizan", 358, 131, "city"], ["Yemen", 486, 175, "country"], ["Saudi Arabia", 426, 72, "country"], ["Eritrea", 204, 151, "country"], ["Ethiopia", 267, 278, "country"]],
    tracks: [
      { id: "SIM 01", side: "allied", offset: 0.63, climb: [31000, 30800, 26000, 19000], path: [[-60, 271], [216, 245], [426, 239], [385, 438]] },
      { id: "SIM 02", side: "other", offset: 0.64, climb: [16000, 22000, 26500, 27000], path: [[121, -60], [280, 203], [549, 79], [780, 40]] },
      { id: "SIM 03", side: "allied", offset: 0.38, climb: [37000, 37000, 37000, 36500], path: [[-60, 203], [209, 146], [566, 175], [780, 195]] },
      { id: "SIM 04", side: "civilian", offset: 0.9, climb: [21000, 21000, 24000, 30000], path: [[-60, 267], [249, 265], [570, 197], [780, 82]] },
      { id: "SIM 05", side: "other", offset: 0.27, climb: [24000, 27500, 28000, 28000], path: [[-60, 151], [137, 150], [428, 56], [780, 255]] },
    ],
  },
  {
    id: "eastmed",
    name: "East Mediterranean",
    places: [["Mediterranean Sea", 246, 195, "sea"], ["Limassol", 438, 133, "city"], ["Beirut", 555, 178, "city"], ["Haifa", 532, 241, "city"], ["Alexandria", 289, 332, "city"], ["Damascus", 593, 200, "city"], ["Tel Aviv", 521, 282, "city"], ["Cyprus", 441, 106, "country"], ["Egypt", 350, 349, "country"], ["Syria", 627, 120, "country"]],
    tracks: [
      { id: "SIM 01", side: "allied", offset: 0.83, climb: [16000, 22000, 26500, 27000], path: [[780, 89], [542, 269], [136, 93], [-60, 47]] },
      { id: "SIM 02", side: "other", offset: 0.72, climb: [37000, 37000, 37000, 36500], path: [[586, -60], [595, 108], [254, 50], [-60, 82]] },
      { id: "SIM 03", side: "allied", offset: 0.48, climb: [21000, 21000, 24000, 30000], path: [[780, 164], [437, 51], [178, 142], [-60, 260]] },
      { id: "SIM 04", side: "civilian", offset: 0.26, climb: [24000, 27500, 28000, 28000], path: [[780, 57], [557, 255], [264, 74], [-60, 97]] },
      { id: "SIM 05", side: "other", offset: 0.96, climb: [31000, 30800, 26000, 19000], path: [[780, 47], [476, 224], [139, 212], [-60, 201]] },
    ],
  },
  {
    id: "eastcoast",
    name: "U.S. East Coast",
    places: [["Atlantic Ocean", 474, 232, "sea"], ["New York", 347, 99, "city"], ["Washington", 245, 176, "city"], ["Norfolk", 270, 264, "city"], ["Boston", 445, 27, "city"], ["Philadelphia", 308, 131, "city"], ["Raleigh", 191, 310, "city"]],
    tracks: [
      { id: "SIM 01", side: "allied", offset: 0.05, climb: [21000, 21000, 24000, 30000], path: [[-60, 282], [205, 266], [598, 132], [780, 213]] },
      { id: "SIM 02", side: "other", offset: 0.93, climb: [24000, 27500, 28000, 28000], path: [[-60, 64], [177, 184], [509, 220], [780, 67]] },
      { id: "SIM 03", side: "allied", offset: 0.45, climb: [31000, 30800, 26000, 19000], path: [[-60, 256], [160, 75], [434, 182], [780, 37]] },
      { id: "SIM 04", side: "civilian", offset: 0.26, climb: [16000, 22000, 26500, 27000], path: [[184, 438], [279, 249], [451, 175], [780, 82]] },
      { id: "SIM 05", side: "other", offset: 0.68, climb: [37000, 37000, 37000, 36500], path: [[-60, 94], [293, 171], [570, 123], [780, 173]] },
    ],
  },
];
// Smaller background traffic, repeatable for each region. Also fictional.
export function traffic(region, count = 14) {
  let n = [...region.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const next = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: count }, (_, i) => {
    const east = next() < 0.5,
      a = 20 + next() * 330,
      b = 20 + next() * 330,
      bend = (next() - 0.5) * 120;
    const path = [[-30, a], [210, a + (b - a) * 0.33 + bend], [470, a + (b - a) * 0.66 + bend], [750, b]];
    return {
      side: i % 7 === 0 ? "other" : i % 4 === 1 ? "allied" : "civilian",
      offset: (i + next()) / count,
      path: east ? path : path.reverse(),
    };
  });
}
export function flightAt(track, time) {
  const t = (((time + track.offset) % 1) + 1) % 1,
    u = 1 - t;
  const [a, b, c, d] = track.path;
  const at = (i) =>
    u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i];
  const slope = (i) =>
    3 * u * u * (b[i] - a[i]) + 6 * u * t * (c[i] - b[i]) + 3 * t * t * (d[i] - c[i]);
  return {
    t,
    x: at(0),
    y: at(1),
    heading: (Math.atan2(slope(1), slope(0)) * 180) / Math.PI + 90,
  };
}
// Smooth interpolation between four sample heights, in feet.
export function flightHeight(track, t) {
  const p = Math.max(0, Math.min(1, t)) * (track.climb.length - 1);
  const i = Math.min(track.climb.length - 2, Math.floor(p)),
    f = p - i;
  return (
    track.climb[i] + (track.climb[i + 1] - track.climb[i]) * f * f * (3 - 2 * f)
  );
}
export function flightPhase(track, t) {
  const change = flightHeight(track, t + 0.02) - flightHeight(track, t - 0.02);
  return change > 25 ? "Climbing" : change < -25 ? "Descending" : "Level";
}
