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

// Distinct source formats converge on a single normalized story key.
export const sources = ["Harbor RSS", "Civic JSON", "Park RSS"];
const reports = [
  [0, 0, "Rail timetable updated", "Transit"],
  [7, 1, "Library extends weekend hours", "Community"],
  [9, 1, "RAIL timetable updated!", "Transit"],
  [15, 2, "Coastal path reopens", "Parks"],
  [17, 2, "Garden tours added", "Parks"],
  [23, 2, "Library extends weekend hours.", "Community"],
  [30, 0, "Ferry schedule revised", "Transit", 95],
  [36, 1, "Street market moves indoors", "Community"],
  [44, 0, "New shuttle stop opens", "Transit"],
  [46, 1, "Museum opens a new wing", "Community"],
  [52, 2, "Boardwalk repairs complete", "Parks"],
  [56, 0, "New shuttle stop opens.", "Transit"],
  [69, 1, "Community garden signups open", "Community"],
  [75, 2, "Wetland walk opens", "Parks"],
  [78, 2, "Bird count begins Saturday", "Parks"],
  [90, 0, "Extra ferry added for festival", "Transit"],
];
export const newsEvents = reports.map(
  ([at, source, title, kind, age = 1], i) => {
    const published = 120 + at - age;
    const payload =
      source === 1
        ? { headline: title, created: published }
        : { title, pubDate: clock(published) };
    return {
      tick: i + 1,
      at: 120 + at,
      source: sources[source],
      kind,
      payload,
    };
  },
);
export function newsState(n) {
  const seen = new Map(),
    sent = new Map();
  return newsEvents.slice(0, n).map(({ payload, ...event }) => {
    const title = payload.title ?? payload.headline;
    const published =
      payload.created ??
      payload.pubDate
        .split(":")
        .slice(1)
        .reduce((s, v) => s * 60 + Number(v), 0);
    const key = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    const age = event.at - published,
      previous = seen.get(key),
      gap = event.at - sent.get(event.source);
    let status = "Preview",
      detail = "Fresh story. Ready for local preview.";
    if (age > 60) {
      status = "Stale";
      detail = age + " seconds old. The freshness limit is 60 seconds.";
    } else if (previous) {
      status = "Duplicate";
      detail =
        "Same normalized headline as receipt " +
        pad(previous) +
        ". A second alert is suppressed.";
    } else {
      seen.set(key, event.tick);
      if (gap < 6) {
        status = "Throttled";
        detail =
          "Only " +
          gap +
          " seconds since this source’s last preview. The cooldown is 6 seconds.";
      } else sent.set(event.source, event.at);
    }
    return { ...event, title, published, key, status, detail };
  });
}
// Invented civilian paths in screen space. Every path enters and leaves beyond
// the frame, so a continuous loop never makes an aircraft jump into view.
export const MAP = { width: 720, height: 378 };
export const flightTracks = [
  {
    id: "DEMO 01",
    color: "#1455c8",
    path: [[-60, 300], [190, 292], [380, 96], [790, 52]],
    offset: 0.34,
    climb: [6200, 9400, 11800, 12000],
  },
  {
    id: "DEMO 02",
    color: "#b3480c",
    path: [[780, 268], [560, 214], [430, 318], [-60, 168]],
    offset: 0.18,
    climb: [12400, 11900, 8600, 4100],
  },
  {
    id: "DEMO 03",
    color: "#0b7565",
    path: [[96, -60], [150, 150], [420, 20], [780, 196]],
    offset: 0.6,
    climb: [8800, 9000, 9000, 9000],
  },
];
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
