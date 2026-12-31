import {
  draw,
  pick,
  range,
  period,
  area,
  vendor,
  scoped,
  group,
  sum,
  money,
  ratio,
  pct,
  any,
  vendors,
} from "./core.js";
export const risk = {
  name: "Risk signals",
  tag: "Investigation",
  stack: "SQL · Entity matching",
  question: "How does the risk threshold change the review queue?",
  intro:
    "Test potential fraud triage without treating a flag as proof. Change identity matching and measure review burden.",
  user: "An operations reviewer checking synthetic fulfillment anomalies.",
  grain:
    "One fulfillment per order. A hidden simulation draw injects cases for review. It does not identify fraud.",
  flow: ["Order", "Driver tokens", "Reason flags", "Review queue"],
  notes:
    "The artificial reference label is an injected pattern, not a verified real outcome. Legitimate shift transfers, shared routes and peak bursts create false positives. Weights are illustrative. No personal information is used.",
  dictionary: {
    signals:
      "Binary timing, repeat, driver and burst flags with synthetic injected label. Alias records resolve to the assigned driver.",
    score:
      "Sum of enabled factor weights. Flag when score meets or exceeds threshold.",
    precision:
      "Injected cases flagged ÷ flagged. Recall uses all injected cases as denominator.",
  },
  controls: [
    range("threshold", "Threshold", 50, 120, " pts"),
    range("timing", "Odd timing", 25, 40, " pts"),
    range("repeat", "Repeat issues", 25, 40, " pts"),
    range("driver", "Driver mismatch", 35, 40, " pts"),
    range("burst", "Activity burst", 15, 40, " pts"),
    area,
    ...period,
  ],
  baseline: { threshold: 70 },
  run(all, c) {
    const signals = [],
      rows = [];
    for (const x of scoped(all, c)) {
      const injected = draw(x, 22) < 0.045;
      const timing = +(draw(x, 23) < (injected ? 0.72 : 0.09)),
        repeat = +(draw(x, 24) < (injected ? 0.8 : 0.07)),
        burst = +(draw(x, 25) < (injected ? 0.68 : 0.12));
      const assigned = "D-" + (x.seed % 997),
        observed =
          draw(x, 26) < (injected ? 0.7 : 0.04)
            ? "D-X"
            : draw(x, 27) < 0.18
              ? "ALT-" + assigned
              : assigned;
      const driver = +(observed.replace("ALT-", "") !== assigned);
      const score =
        timing * c.timing +
        repeat * c.repeat +
        burst * c.burst +
        driver * c.driver;
      const naive = score + (observed !== assigned && !driver ? c.driver : 0);
      const reason =
        [
          timing && "Timing",
          repeat && "Repeat",
          driver && "Driver",
          burst && "Burst",
        ]
          .filter(Boolean)
          .join(" · ") || "No signal";
      signals.push({
        id: x.id,
        timing,
        repeat,
        burst,
        assigned,
        observed,
        injected,
        w_time: c.timing,
        w_repeat: c.repeat,
        w_burst: c.burst,
        w_driver: c.driver,
        threshold: c.threshold,
      });
      rows.push({
        id: x.id,
        score,
        naive,
        reason,
        injected,
        assigned,
        observed,
        alternative: burst
          ? "Peak shift"
          : driver
            ? "Route handoff"
            : "Clock sync or retry",
        issue: score >= c.threshold,
      });
    }
    rows.sort((a, b) => b.score - a.score);
    const count = (flag, truth) =>
      rows.filter((x) => x.issue === flag && x.injected === truth).length;
    const tp = count(true, true),
      fp = count(true, false),
      tn = count(false, false),
      fn = count(false, true),
      old = rows.filter((x) => x.naive >= c.threshold).length;
    return {
      rows,
      tables: { signals },
      chart: ["0–19", "20–39", "40–59", "60–79", "80–99", "100+"].map(
        (k, i) => [
          k,
          rows.filter((r) => Math.min(5, Math.floor(r.score / 20)) === i)
            .length,
        ],
      ),
      matrix: [
        ["True positives", tp],
        ["False positives", fp],
        ["True negatives", tn],
        ["False negatives", fn],
      ],
      metrics: [
        ["Flagged", tp + fp],
        ["Review share", pct(ratio(tp + fp, rows.length))],
        ["Precision", tp + fp ? pct(tp / (tp + fp)) : "—"],
        ["Recall", tp + fn ? pct(tp / (tp + fn)) : "—"],
      ],
      naive: old + " raw matches flagged",
      correct: tp + fp + " after alias matching",
      why: "An alternate identifier can refer to the same driver. Compare normalized tokens before adding mismatch points. Metrics use synthetic injected patterns only.",
      action:
        "Check route handoffs and shift timing before escalation. " +
        fp +
        " flagged records lack the injected pattern. No score proves fraud.",
    };
  },
};
export const billing = {
  name: "Billing reconciliation",
  tag: "Cost assurance",
  stack: "SQL · Temporal joins",
  question: "Where do billed charges diverge from agreed rates?",
  intro:
    "Reconcile each fulfillment to signed invoice lines and the applicable rate. Investigate gross discrepancies before netting.",
  user: "Vendor operations analyst reviewing invoice exceptions.",
  grain:
    "One expected charge per fulfillment. Multiple charge or credit lines may settle one order.",
  flow: [
    "Fulfillments",
    "Effective rate card",
    "Invoice lines",
    "Order tie-out",
  ],
  notes:
    "Synthetic USD cents. Base rates increase $1 on December 15. Add 25¢ per mile and $1.25 for South. Aging is days from service through December 29. Duplicate charges carry separate line IDs. Credits are negative. A missing charge is always an exception.",
  dictionary: {
    cards:
      "One row per vendor and effective date. Latest applicable date wins.",
    lines:
      "Invoice line ID, fulfillment ID, source and signed cents. Credits offset charges.",
    variance:
      "Billed minus expected. Review value sums absolute differences outside tolerance. Overcharges are positive variances only.",
  },
  controls: [
    range("tol", "Tolerance", 2, 100, " ¢"),
    range("error", "Error frequency", 15, 50),
    pick("version", "Rate card", ["Effective date", "Freeze v1", "Force v2"]),
    area,
    vendor,
    ...period,
  ],
  baseline: { error: 0, version: "Effective date" },
  run(all, c) {
    const cards = vendors.flatMap((vendor, i) =>
      [0, 1].map((v) => ({
        vendor,
        effective: v ? "2025-12-15" : "2025-12-01",
        base: 700 + i * 100 + v * 100,
      })),
    );
    const jobs = [],
      lines = [],
      rows = [];
    for (const x of scoped(all, c)) {
      const { id, vendor, miles, date, region } = x;
      const effective =
        c.version === "Freeze v1"
          ? "2025-12-01"
          : c.version === "Force v2"
            ? "2025-12-15"
            : date;
      const base = cards
        .filter((r) => r.vendor === vendor && r.effective <= effective)
        .at(-1).base;
      const zone = region === "South" ? 125 : 0,
        expected = base + miles * 25 + zone;
      const actualRate =
        700 +
        100 * vendors.indexOf(vendor) +
        100 * (x.day >= 14) +
        miles * 25 +
        zone;
      const type = draw(x) < c.error / 100 ? x.seed % 5 : -1,
        source = x.seed % 2 ? "Batch" : "API";
      const amounts =
        type === 0
          ? []
          : type === 1
            ? [actualRate, actualRate]
            : type === 2
              ? [actualRate + 350]
              : type === 3
                ? [actualRate + 350, -350]
                : type === 4
                  ? [actualRate + 1]
                  : [actualRate];
      jobs.push({ id, vendor, date, effective, miles, zone, tol: c.tol });
      amounts.forEach((amount, i) =>
        lines.push({ id, line_id: "INV-" + id + "-" + i, amount, source }),
      );
      const billed = amounts.reduce((a, b) => a + b, 0),
        variance = billed - expected,
        issue = !amounts.length || Math.abs(variance) > c.tol;
      const reason = !amounts.length
        ? "Missing"
        : type === 1
          ? "Duplicate"
          : issue
            ? "Rate variance"
            : type === 3
              ? "Credited"
              : "Within tolerance";
      rows.push({
        id,
        vendor,
        expected,
        billed,
        variance,
        reason,
        source,
        period: date.slice(5, 8) + (x.day < 14 ? "01–14" : "15–28"),
        age: 28 - x.day,
        miles,
        zone,
        base,
        lines: amounts.length,
        issue,
      });
    }
    rows.sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
    const bad = rows.filter((x) => x.issue),
      up = sum(rows, (x) => Math.max(x.variance, 0)),
      down = sum(rows, (x) => Math.min(x.variance, 0)),
      b = sum(rows, "billed"),
      e = sum(rows, "expected");
    return {
      rows,
      tables: { jobs, lines, cards },
      bridge: [
        ["Expected", e],
        ["Above rate", up],
        ["Below rate", down],
        ["Billed", b],
      ],
      metrics: [
        ["Exceptions", bad.length],
        ["Under review", money(sum(bad, (x) => Math.abs(x.variance)))],
        ["Reconciled", money(b - sum(bad, "billed"))],
        ["Oldest open", Math.max(0, ...bad.map((x) => x.age)) + " days"],
      ],
      naive: money(sum(rows, (x) => x.expected * x.lines * 2)) + " expected",
      correct: money(e) + " expected",
      why: "Joining every invoice line to both card versions repeats the expected charge and loses missing invoices. Select one effective rate, sum signed lines and left join at fulfillment grain.",
      action: bad.length
        ? "Start with " +
          bad[0].id +
          " at " +
          bad[0].vendor +
          ". Verify the rate and any pending credits before disputing."
        : "No out-of-tolerance items. Keep credit matching active.",
    };
  },
};
export const commerce = {
  name: "Contribution margin",
  tag: "Commerce",
  stack: "SQL · Unit economics",
  question: "How much revenue is left after variable costs?",
  intro:
    "Trace order value through discounts, refunds and variable cost. Compare product economics across acquisition cohorts.",
  user: "Commerce analyst deciding where to invest acquisition spend.",
  grain:
    "One unit and one acquisition per order. First-purchase week defines the cohort.",
  flow: ["Orders", "Discounts & returns", "Variable costs", "Contribution"],
  notes:
    "Synthetic USD cents. Returns reverse the full discounted sale. Product cost is 42% of list and is not recovered. Paid acquisition and fulfillment are per order. Negative rows represent costs to examine. This model excludes fixed overhead and repeat purchases.",
  dictionary: {
    sales:
      "One row per order, gross list price, discounts, refund and four variable cost columns in cents.",
    net: "Gross less discounts and refunds.",
    contribution:
      "Net less product, freight, fulfillment and acquisition. Margin divides by net sales. Baseline keeps the selected period and segment.",
  },
  controls: [
    range("mix", "Paid channel mix", 55),
    range("returns", "Returns", 10, 60),
    range("discount", "Discount", 12, 50),
    range("freight", "Freight inflation", 20),
    range("cac", "Paid acquisition", 17, 45, " USD"),
    pick("segment", "Segment", [any, "Home", "Lighting", "Textiles"]),
    ...period,
  ],
  baseline: { mix: 35, returns: 5, discount: 5, freight: 0, cac: 10 },
  run(all, c) {
    const sales = [],
      rows = [];
    for (const x of scoped(all, c)) {
      const { id, sku, date } = x,
        segment = ["Home", "Lighting", "Textiles"][sku % 3];
      if (c.segment !== any && c.segment !== segment) continue;
      const product = ["Shelf", "Lamp", "Throw", "Desk", "Sconce", "Rug"][sku],
        gross = [4800, 9200, 6500, 11500, 3600, 7800][sku];
      const paid = draw(x, 32) < c.mix / 100,
        discount = Math.round((gross * c.discount) / 100);
      const refund = draw(x, 33) < c.returns / 100 ? gross - discount : 0,
        acquisition = paid ? 100 * c.cac : 0;
      const freight = Math.round((450 + 12 * x.miles) * (1 + c.freight / 100)),
        fulfillment = 325,
        cost = Math.round(0.42 * gross);
      const net = gross - discount - refund,
        contribution = net - freight - cost - acquisition - fulfillment;
      const input = {
        id,
        date,
        product,
        segment,
        channel: paid ? "Paid" : "Direct",
        cohort: "Week " + (1 + Math.floor(x.day / 7)),
        gross,
        discount,
        refund,
        cost,
        freight,
        fulfillment,
        acquisition,
      };
      sales.push(input);
      rows.push({
        ...input,
        net,
        contribution,
        reason: refund
          ? "Returned"
          : contribution < 0
            ? "Below cost"
            : "Positive",
        issue: contribution < 0,
      });
    }
    const t = (k) => sum(rows, k),
      n = t("net"),
      m = t("contribution");
    return {
      rows,
      tables: { sales },
      bridge: [
        ["Gross", t("gross")],
        ["Discounts", -t("discount")],
        ["Refunds", -t("refund")],
        ["Product", -t("cost")],
        ["Freight", -t("freight")],
        ["Fulfillment", -t("fulfillment")],
        ["Acquisition", -t("acquisition")],
        ["Contribution", m],
      ],
      metrics: [
        ["Net revenue", money(n)],
        ["Contribution margin", n ? pct(m / n) : "—"],
        [
          "Return rate",
          pct(ratio(rows.filter((x) => x.refund).length, rows.length)),
        ],
        ["Per order", money(ratio(m, rows.length))],
      ],
      matrix: [
        ["Unique orders", rows.length === new Set(rows.map((x) => x.id)).size],
        ["Net sales tie", n === t("gross") - t("discount") - t("refund")],
        ["Valid refunds", rows.every((x) => x.net >= 0)],
      ],
      naive: money(t("gross") - t("cost")) + " before deductions",
      correct: money(m) + " contribution",
      why: "List price less product cost ignores concessions, returns and channel costs. Deduct each exactly once, even when a refund leaves no revenue.",
      action:
        "Compare paid and direct contribution per order before increasing spend. Drill into returned products separately.",
    };
  },
};
