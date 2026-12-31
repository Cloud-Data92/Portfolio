import {
  area,
  pick,
  range,
  scoped,
  group,
  sum,
  ratio,
  pct,
  money,
} from "./core.js";
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const capacity = {
  name: "Capacity planning",
  tag: "Network planning",
  stack: "SQL · Python · Forecasting",
  question: "Where will available slots fall short?",
  intro:
    "Demand can fit across the network while a single market runs short. Allocate slots by market and service window.",
  user: "Network planner setting supply commitments for the next week.",
  grain:
    "One fictional market × service window for the selected weekday. Each slot serves one order.",
  flow: [
    "Four weekly actuals",
    "Demand forecast",
    "Eligible slots",
    "Allocation",
  ],
  notes:
    "Use weeks 1–3 to backtest week 4. Forecast week 5 from all four weekdays, then apply uplift. Core slots cost $8 per completion at 95% acceptance and 3% cancellation. Flex costs $12 at 82% and 6%. Flex only covers markets inside its radius. Round expected supply down. Slots cannot move across windows. This rule ignores routing, correlation and intraday variability.",
  dictionary: {
    history:
      "Actual order counts for each of four matching weekdays, split at 13:00 UTC.",
    plan: "Booked core and flex slots after mix and supply shock, eligibility radius in miles, target and uplift percentages.",
    gap: "Positive shortfall against rounded-up service target, summed locally.",
    utilization:
      "Expected completions ÷ eligible slots. Risk is unserved forecast share. Cost excludes idle slots.",
    WAPE: "Sum of absolute holdout errors ÷ actual week 4 volume. Unaffected by future shocks.",
  },
  controls: [
    pick("weekday", "Day of week", days, "Saturday"),
    area,
    range("uplift", "Demand uplift", 16, 70, "%", -20),
    range("cut", "Supply reduction", 8, 70),
    range("mix", "Core allocation", 65),
    range("target", "Service target", 95, 100, "%", 70),
    range("radius", "Flex radius", 18, 30, " mi", 1),
    pick("window", "Window", ["All", "AM", "PM"]),
    pick("peak", "Peak event", ["None", "Central +30%"]),
  ],
  baseline: { uplift: 0, cut: 0, radius: 30, peak: "None" },
  run(all, c) {
    const history = [],
      plan = [],
      rows = [];
    const matches = scoped(all, c).filter(
      (x) => x.day % 7 === days.indexOf(c.weekday),
    );
    for (const [market, xs] of group(matches, "market")) {
      for (const slot of c.window === "All" ? ["AM", "PM"] : [c.window]) {
        const { z, region } = xs[0],
          id = "M0" + (z + 1) + "-" + slot;
        const actual = [0, 1, 2, 3].map(
          (week) =>
            xs.filter(
              (x) =>
                Math.floor(x.day / 7) === week &&
                x.minute < 780 === (slot === "AM"),
            ).length,
        );
        actual.forEach((orders, i) =>
          history.push({ id, week: i + 1, orders }),
        );
        const avg = actual.reduce((a, b) => a + b, 0) / 4,
          backtest = Math.round((avg * 4 - actual[3]) / 3);
        const uplift =
          c.uplift + (c.peak !== "None" && region === "Central" ? 30 : 0);
        const forecast = Math.round((avg * (100 + uplift)) / 100),
          goal = Math.ceil((forecast * c.target) / 100);
        const booked = Math.round(
          (avg *
            [1.72, 1.33, 1.48, 1.24, 1.12, 1.52, 1.63, 1.35, 1.55][z] *
            (100 - c.cut)) /
            100,
        );
        const core = Math.round((booked * c.mix) / 100),
          flex = booked - core,
          distance = [21, 12, 9, 14, 5, 18, 24, 8, 17][z];
        plan.push({
          id,
          market,
          slot,
          uplift,
          core,
          flex,
          distance,
          radius: c.radius,
          target: c.target,
        });
        const regular = Math.floor((core * 95 * 97) / 10000),
          reserve =
            distance <= c.radius ? Math.floor((flex * 82 * 94) / 10000) : 0;
        const available = regular + reserve,
          completed = Math.min(available, forecast),
          assigned = Math.min(regular, completed),
          gap = Math.max(0, goal - available);
        const cost = assigned * 800 + (completed - assigned) * 1200;
        rows.push({
          id,
          market,
          slot,
          forecast,
          available,
          gap,
          reason: gap ? "Below target" : "Covered",
          region,
          z,
          goal,
          booked,
          core,
          flex,
          distance,
          regular,
          reserve,
          completed,
          cost,
          actual: actual[3],
          backtest,
          issue: gap > 0,
        });
      }
    }
    const total = (k) => sum(rows, k),
      f = total("forecast"),
      a = total("available"),
      n = total("completed"),
      g = total("gap");
    const chart = group(rows, "market").map(([k, v]) => [
      k,
      sum(v, "forecast"),
      sum(v, "available"),
      sum(v, "gap"),
      v[0].z,
    ]);
    return {
      tables: { history, plan },
      rows,
      chart,
      bridge: [
        ["Booked", total("booked")],
        ["Outside radius", -total((x) => (x.distance > c.radius ? x.flex : 0))],
        [
          "Declines & cancels",
          a - total((x) => x.core + (x.distance <= c.radius ? x.flex : 0)),
        ],
        ["Eligible", a],
      ],
      metrics: [
        ["Forecast orders", f],
        ["Available slots", a],
        ["Target gap", g],
        ["At risk", pct(ratio(f - n, f))],
        ["Utilization", a ? pct(n / a) : "—"],
        [
          "Holdout WAPE",
          pct(
            ratio(
              total((x) => Math.abs(x.backtest - x.actual)),
              total("actual"),
            ),
          ),
        ],
        ["Cost / completion", n ? money(total("cost") / n) : "—"],
        ["Expected served", n],
      ],
      naive: Math.max(0, Math.ceil((f * c.target) / 100) - a) + " pooled gap",
      correct: g + " slots short locally",
      why: "A spare morning slot cannot fill an evening order in another market. Round the target up per window and assign cheaper accepted core slots before flex.",
      action: g
        ? "Start with " +
          rows.slice().sort((x, y) => y.gap - x.gap)[0].market +
          ". Secure " +
          g +
          " additional usable slots across the flagged windows or reduce the promise."
        : "Target covered. Test a smaller flex radius before releasing commitments.",
    };
  },
};
