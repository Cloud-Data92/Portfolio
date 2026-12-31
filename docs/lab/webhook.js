import { pick, range, draw, stamp, group, area, scoped } from "./core.js";
const statuses = {
  NEW: "Ordered",
  PACKED: "Shipped",
  ALLOC: "Assigned",
  ROUTE: "En route",
  POD: "Delivered",
  VOID: "Canceled",
  SWITCH: "Reassigned",
};
const rank = {
  NEW: 1,
  PACKED: 2,
  ALLOC: 3,
  SWITCH: 4,
  ROUTE: 5,
  POD: 6,
  VOID: 7,
};
export const webhook = {
  name: "Webhook integration",
  tag: "Event processing",
  stack: "SQL · Webhooks · Python",
  question: "Which status is correct when updates arrive out of order?",
  intro:
    "A dispatch replay can reopen a completed delivery. Follow the messages and test which system should win.",
  user: "Integration analyst investigating inconsistent order and delivery records.",
  grain:
    "One source order per ID. Event identity combines order, sender and event key. Vendor references can repeat.",
  flow: [
    "Order register",
    "Webhook receipts",
    "Deduplicated scans",
    "Canonical delivery",
  ],
  notes:
    "All timestamps are UTC, including next-day arrivals. Window is minutes after order creation. Terminal-first ranks cancellation over proof of delivery, then route, mode change, assignment, shipment and order. Event time trusts the most recent business clock instead. Only received messages count. An order without a shipment remains unmatched.",
  dictionary: {
    orders:
      "Internal ID, scoped vendor reference, expected synthetic driver token and evaluation rule.",
    receipts:
      "Raw code, normalized state, priority, reason, driver token, event time and receipt time. Retries reuse the event key.",
    exception:
      "Status disagreement, missing shipment, cancellation, conflict, shared reference or driver mismatch. NO_SHOW and NS mean the same thing. RETRY is transport noise.",
    replay:
      "A delayed second copy of ROUTE with the same event key. Driver checks apply to delivery proof.",
  },
  controls: [
    pick("mode", "Sequence", [
      "Dispatch replay",
      "Delayed proof",
      "Status conflict",
      "Cancellation",
      "Mode change",
      "Shared reference",
      "Driver mismatch",
      "Missing shipment",
      "Clean",
    ]),
    range("severity", "Affected share", 35),
    range("window", "Observe through", 240, 420, " min", 15, 15),
    pick("rule", "Status rule", ["Terminal first", "Event time"]),
    { key: "date", label: "Order date", value: "2025-12-12", date: true },
    area,
  ],
  baseline: { mode: "Clean" },
  run(all, c) {
    const orders = [],
      receipts = [],
      rows = [];
    const xs = scoped(all, c).filter((x) => x.date === c.date);
    for (const [i, x] of xs.entries()) {
      const { id, vendor, date, minute: m } = x,
        driver = "D-" + (x.seed % 997);
      const mode = draw(x) < c.severity / 100 ? c.mode : "Clean";
      const ref = mode === "Shared reference" ? "V-001" : "V" + id;
      orders.push({ id, vendor, ref, driver, rule: c.rule });
      function event(sender, code, t, delay = 1, reason = "", token = driver) {
        if (t + delay > c.window) return;
        receipts.push({
          id,
          sender,
          event_id: id + "-" + code,
          code,
          state: statuses[code],
          priority: rank[code],
          happened: stamp(date, m + t),
          received: stamp(date, m + t + delay),
          reason,
          token,
        });
      }
      event("Atlas", "NEW", 0);
      if (mode === "Missing shipment") continue;
      event("Parcel", "PACKED", 10);
      event("Relay", "ALLOC", 25);
      if (mode === "Mode change")
        event("Atlas", "SWITCH", 36, 1, "VAN_TO_BIKE");
      event("Relay", "ROUTE", 45);
      if (mode !== "Cancellation")
        event(
          "Relay",
          "POD",
          102,
          mode === "Delayed proof" ? 180 : 2,
          "",
          mode === "Driver mismatch" ? "D-X" : driver,
        );
      if (mode === "Cancellation" || mode === "Status conflict")
        event("Atlas", "VOID", 95, 20, i % 2 ? "NO_SHOW" : "NS");
      if (mode === "Dispatch replay") event("Relay", "ROUTE", 45, 150, "RETRY");
    }
    const refs = new Map(group(orders, "ref")),
      streams = new Map(group(receipts, "id"));
    for (const o of orders) {
      const es = streams
        .get(o.id)
        .sort((a, b) => a.received.localeCompare(b.received));
      const dedup = [
        ...new Map(
          es
            .slice()
            .reverse()
            .map((e) => [e.sender + e.event_id, e]),
        ).values(),
      ];
      const winner = dedup.sort(
        (a, b) =>
          (c.rule === "Terminal first" ? b.priority - a.priority : 0) ||
          b.happened.localeCompare(a.happened),
      )[0];
      const last = es.at(-1),
        reasons = [];
      const matched = es.some((e) => e.code === "PACKED");
      if (!matched) reasons.push("No shipment");
      if (last.state !== winner.state) reasons.push("Status regression");
      if (refs.get(o.ref).length > 1) reasons.push("Shared reference");
      if (es.some((e) => e.token !== o.driver)) reasons.push("Driver mismatch");
      if (es.some((e) => e.code === "VOID"))
        reasons.push(
          es.some((e) => e.code === "POD") ? "Conflicting closure" : "No show",
        );
      rows.push({
        id: o.id,
        vendor: o.vendor,
        latest: last.state,
        canonical: winner.state,
        reason: reasons.join(" · ") || "Consistent",
        authority: winner.sender,
        ref: o.ref,
        expected_driver: o.driver,
        matched,
        no_show: +es.some((e) => ["NS", "NO_SHOW"].includes(e.reason)),
        issue: !!reasons.length,
      });
    }
    const regress = rows.filter((x) => x.latest !== x.canonical).length,
      matched = rows.filter((x) => x.matched).length;
    const mapped = receipts.filter((e) =>
      ["NO_SHOW", "NS"].includes(e.reason),
    ).length;
    return {
      rows,
      tables: { orders, receipts },
      mapping: statuses,
      chart: group(rows, "canonical").map(([k, v]) => [k, v.length]),
      metrics: [
        ["Orders", rows.length],
        ["Shipments linked", matched],
        ["Status changes", regress],
        [
          "Replays",
          receipts.length - new Set(receipts.map((e) => e.event_id)).size,
        ],
        ["Raw reason flags", receipts.filter((e) => e.reason).length],
        ["No-show cases", mapped],
        ["Unmatched", rows.length - matched],
        ["Review queue", rows.filter((x) => x.issue).length],
      ],
      naive:
        rows.filter((x) => ["Delivered", "Canceled"].includes(x.latest))
          .length + " closed by receipt",
      correct:
        rows.filter((x) => ["Delivered", "Canceled"].includes(x.canonical))
          .length + " closed by rule",
      why: "Receipt order measures transport delays. Deduplicate by sender and event, then apply the selected business rule. NS and NO_SHOW roll up together. Exclude retries and mode switches from no-show counts.",
      action: regress
        ? "Block status regressions. Inspect the highlighted message and replay it against the canonical record."
        : matched < rows.length
          ? "Request missing shipment events. Check the observation window first."
          : rows.some((r) => r.issue)
            ? "Route identity and cancellation exceptions to operations."
            : "No open conflicts in this window. Check again after late scans arrive.",
    };
  },
};
