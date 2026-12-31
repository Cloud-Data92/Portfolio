import {
  any,
  feeds,
  pick,
  range,
  stamp,
  draw,
  group,
  sum,
  pct,
  ratio,
} from "./core.js";
const faults = [
  "Balanced swap",
  "Mixed defects",
  "Duplicates",
  "Missing",
  "Out of order",
  "Late arrivals",
  "Schema drift",
  "Null key",
  "Clock skew",
  "Stale partition",
  "Clean",
];
export const pipeline = {
  name: "Pipeline reliability",
  question: "Can a batch balance and still be wrong?",
  tag: "Reconciliation",
  stack: "SQL · Python · DuckDB",
  intro:
    "A matching count can hide missing orders. Compare event IDs before releasing a batch to reporting.",
  user: "Analytics engineer deciding whether to publish a daily refresh.",
  grain:
    "One expected event per order. Replays share a key. Each unexpected target ID gets its own exception.",
  flow: ["API manifest", "Staging", "Validated events", "Full key comparison"],
  notes:
    "The API manifest is complete. All times are UTC. The curated cutoff is 21:00. A packet over 60 minutes late is flagged even if it arrived before cutoff. Negative lag means clock skew. Prior-day records simulate a cached partition. The swap preserves amount and count. A stable transport trace links malformed packets back to their source.",
  dictionary: {
    manifest: "Expected ID, feed, UTC event time and amount in cents.",
    packets:
      "Trace ID, received key, schema version, event and arrival clocks, target cutoff and selected layer.",
    coverage:
      "Expected IDs present at the selected layer ÷ manifest IDs. Distinct counts exclude nulls.",
    lag: "Longest observed arrival delay in minutes. A stale event retains its prior-day timestamp.",
    tolerance:
      "Maximum affected keys allowed across missing, unexpected, duplicate, invalid and timing defects.",
  },
  controls: [
    pick("mode", "Failure mode", faults),
    { key: "date", label: "Batch date", value: "2025-12-12", date: true },
    pick("source", "Source", [any, ...feeds]),
    pick("layer", "Target", ["Curated", "Staging"]),
    range("dup", "Replay rate", 6, 40),
    range("miss", "Loss / swap rate", 5, 40),
    range("lag", "Added latency", 240, 900, " min", 0, 15),
    range("tol", "Tolerance", 0, 30, " IDs"),
  ],
  baseline: { mode: "Clean" },
  run: runPipeline,
};
function runPipeline(all, c) {
  const source = all.filter(
    (x) => x.date === c.date && (c.source === any || x.feed === c.source),
  );
  const manifest = [],
    packets = [],
    rows = [];
  const mode = c.mode,
    has = (name) => mode === name || mode === "Mixed defects";
  for (const x of source) {
    const { id, date, minute: m, feed } = x,
      event_at = stamp(date, m),
      cents = 500 + (x.seed % 9800);
    manifest.push({ id, feed, event_at, cents });
    const swap = mode === "Balanced swap" && draw(x) < c.miss / 100;
    const stale =
      has("Stale partition") &&
      feed === (c.source === any ? "Payments" : c.source);
    if (!stale && has("Missing") && draw(x) < c.miss / 100) continue;
    const hit = (name) => has(name) && draw(x, 2) < 0.16;
    const key = stale
      ? "OLD-" + id
      : swap
        ? "X-" + id
        : hit("Null key")
          ? null
          : id;
    const version = has("Schema drift") && draw(x, 3) < 0.12 ? 2 : 1;
    const latency =
      has("Late arrivals") && draw(x, 4) < 0.18
        ? c.lag
        : hit("Out of order")
          ? 35
          : 0;
    const event = stamp(
      date,
      m + (stale ? -1440 : has("Clock skew") && draw(x, 5) < 0.14 ? 120 : 0),
    );
    const copies = has("Duplicates") && draw(x, 6) < c.dup / 100 ? 2 : 1;
    for (let i = 0; i < copies; i++) {
      const arrival = stamp(date, m + 1 + (x.seed % 3) + latency + i);
      packets.push({
        trace: id,
        key,
        feed,
        cents,
        version,
        event_at: event,
        arrival,
        cutoff: stamp(date, 1260),
        layer: c.layer,
      });
    }
  }
  const byTrace = new Map(group(packets, "trace")),
    valid = (p) =>
      p.key &&
      p.version === 1 &&
      p.arrival <= p.cutoff &&
      p.event_at <= p.arrival;
  const staged = c.layer === "Staging",
    eligible = packets.filter((p) => staged || valid(p));
  const target = new Map(eligible.map((p) => [p.key, p]));
  const lag = (p) => (Date.parse(p.arrival) - Date.parse(p.event_at)) / 60000;
  const ordered = new Set();
  for (const [, batch] of group(packets, "feed")) {
    let last = "";
    for (const p of batch
      .slice()
      .sort((a, b) => a.arrival.localeCompare(b.arrival))) {
      if (p.event_at < last) ordered.add(p.trace);
      else last = p.event_at;
    }
  }
  for (const x of manifest) {
    const ps = byTrace.get(x.id) || [],
      p = ps[0],
      why = [];
    if (!target.has(x.id)) why.push("Missing");
    if (ps.length > 1) why.push("Replay");
    if (p) {
      if (!p.key) why.push("Null key");
      if (p.version !== 1) why.push("Schema drift");
      if (lag(p) < 0) why.push("Clock skew");
      if (p.event_at.slice(0, 10) < c.date) why.push("Stale partition");
      else if (lag(p) > 60 || p.arrival > p.cutoff) why.push("Late arrival");
      if (ordered.has(x.id) && lag(p) > 3) why.push("Out of order");
    }
    rows.push({
      id: x.id,
      feed: x.feed,
      expected: 1,
      present: +target.has(x.id),
      copies: ps.length,
      lag: p ? lag(p) : null,
      reason: why.join(" · ") || "Matched",
      trace: x.id,
      event_at: x.event_at,
      arrival: p?.arrival ?? null,
      cents: x.cents,
      issue: !!why.length,
    });
  }
  for (const [key, p] of target)
    if (key && key !== p.trace)
      rows.push({
        id: key,
        feed: p.feed,
        expected: 0,
        present: 1,
        copies: 1,
        lag: lag(p),
        reason: "Unexpected",
        trace: p.trace,
        event_at: p.event_at,
        arrival: p.arrival,
        cents: p.cents,
        issue: true,
      });
  const bad = rows.filter((r) => r.issue).length,
    unique = new Set(packets.map((p) => p.key).filter(Boolean)).size,
    dups = sum(
      rows.filter((r) => r.expected),
      (r) => Math.max(0, r.copies - 1),
    );
  const count = staged ? packets.length : target.size,
    delta = count - source.length,
    missing = rows.filter((r) => !r.present).length,
    extra = rows.length - source.length;
  const rejected = packets.filter((p) => !valid(p)).length;
  const severity = bad > c.tol ? "Hold" : bad ? "Watch" : "Pass";
  const chart = group(rows, "feed").map(([name, a]) => [
    name,
    sum(a, "expected"),
    sum(a, (x) => x.expected * x.present),
  ]);
  return {
    rows,
    tables: { manifest, packets },
    chart,
    severity,
    metrics: [
      ["Ingested", packets.length],
      ["Distinct IDs", unique],
      ["Affected IDs", bad],
      ["Target − source", delta],
      ["Rejected", rejected],
      ["Replay rate", pct(ratio(dups, packets.length))],
      ["Max lag", Math.max(0, ...packets.map(lag)) + " min"],
      ["Key coverage", pct(ratio(source.length - missing, source.length))],
    ],
    naive: source.length + " → " + count + " rows",
    correct: missing + " missing · " + extra + " unexpected",
    why: "Counts allow replacements to cancel losses. Match both directions, quarantine invalid packets and rank retries by arrival. Staging includes rejected packets.",
    action:
      severity === "Hold"
        ? "Hold the refresh. Trace the affected IDs, backfill the source slice and rerun the key checks."
        : bad
          ? "Within tolerance. Log the remaining exceptions before release."
          : "Release this batch. All expected keys passed.",
    matrix: [
      ["Count parity", delta === 0],
      ["Required fields & cutoff", !rejected],
      ["Unique packets", !dups],
      ["Key coverage", !missing && !extra],
      ["Within tolerance", bad <= c.tol],
    ],
  };
}
