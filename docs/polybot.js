// A fixed, reconstructed paper-only series. Each point summarizes a rolling
// window, not an individual wager. It is separate from the generated rounds.

const ROLL = [
    [58, 58.8, "Feb 24"],
    [60, 59, "Feb 24"],
    [62, 58.9, "Feb 24"],
    [68, 59.5, "Feb 24"],
    [72, 59.9, "Feb 24"],
    [74, 60.2, "Feb 24"],
    [75, 59.9, "Feb 24"],
    [77, 59.6, "Feb 25"],
    [81, 60.1, "Feb 25"],
    [81, 60.5, "Feb 25"],
    [79, 60.8, "Feb 25"],
    [77, 60.2, "Feb 25"],
    [76, 59.8, "Feb 25"],
    [76, 59.4, "Feb 25"],
    [75, 59.2, "Feb 25"],
    [73, 58.9, "Feb 25"],
    [71, 58.8, "Feb 25"],
    [69, 57.9, "Feb 25"],
    [70, 58.2, "Feb 25"],
    [70, 58.8, "Feb 25"],
    [67, 58.4, "Feb 26"],
    [65, 58.2, "Feb 26"],
    [63, 57.5, "Feb 26"],
    [63, 57.6, "Feb 26"],
    [66, 57.9, "Feb 26"],
    [69, 57.9, "Feb 26"],
    [65, 57.7, "Feb 26"],
    [66, 57.5, "Feb 26"],
    [67, 57.9, "Feb 26"],
    [68, 58.6, "Feb 26"],
    [66, 59.4, "Feb 26"],
    [66, 60, "Feb 26"],
    [66, 59.9, "Feb 26"],
    [67, 60, "Feb 26"],
    [72, 60.7, "Feb 26"],
    [72, 60.8, "Feb 27"],
    [70, 61.2, "Feb 27"],
    [70, 61, "Feb 27"],
    [71, 60.4, "Feb 27"],
    [72, 60.7, "Feb 27"],
    [71, 60.3, "Feb 27"],
    [73, 60.8, "Feb 27"],
    [74, 60.9, "Feb 27"],
    [76, 60.3, "Feb 27"],
    [75, 60.7, "Feb 27"],
    [77, 60.8, "Feb 27"],
    [74, 60.7, "Feb 27"],
    [74, 60.5, "Feb 27"],
    [75, 60.7, "Feb 27"],
    [80, 60.6, "Feb 28"],
    [76, 60.8, "Feb 28"],
    [73, 60.5, "Feb 28"],
    [71, 60.1, "Feb 28"],
    [68, 59.5, "Feb 28"],
    [64, 59, "Feb 28"],
    [64, 58.3, "Feb 28"],
    [64, 58.1, "Feb 28"],
    [64, 58.2, "Feb 28"],
    [68, 57.7, "Feb 28"],
    [69, 57.7, "Feb 28"],
    [64, 57.7, "Feb 28"],
    [64, 57.5, "Feb 28"],
    [65, 57.8, "Feb 28"],
    [65, 58.7, "Feb 28"],
    [68, 58.9, "Feb 28"],
    [72, 58.9, "Feb 28"],
    [76, 58.9, "Feb 28"],
    [77, 59.2, "Feb 28"],
    [77, 59, "Feb 28"],
    [76, 58.6, "Mar 1"],
    [73, 58.2, "Mar 1"],
    [73, 58.1, "Mar 1"],
    [75, 57.7, "Mar 1"],
    [73, 57.9, "Mar 1"],
    [73, 57.5, "Mar 1"],
    [73, 56.7, "Mar 1"],
    [74, 57, "Mar 1"],
    [71, 57, "Mar 1"],
    [68, 56.6, "Mar 1"],
    [66, 56.3, "Mar 1"],
    [64, 55.9, "Mar 1"],
    [65, 55.8, "Mar 1"],
    [64, 55.4, "Mar 1"],
    [63, 55.5, "Mar 1"],
    [61, 55.1, "Mar 1"],
    [62, 55.2, "Mar 1"],
    [64, 54.7, "Mar 1"],
    [64, 54.5, "Mar 1"],
    [65, 53.9, "Mar 1"],
    [62, 53.7, "Mar 1"],
    [67, 53.8, "Mar 2"],
    [65, 53.9, "Mar 2"],
    [69, 55, "Mar 2"],
    [69, 55.5, "Mar 2"],
    [69, 55.9, "Mar 2"],
    [68, 56.3, "Mar 2"],
    [67, 56.5, "Mar 2"],
    [69, 57.3, "Mar 2"],
    [69, 57.1, "Mar 2"],
    [68, 58.2, "Mar 2"],
    [68, 58.6, "Mar 2"],
    [70, 59.1, "Mar 2"],
    [72, 59.2, "Mar 2"],
    [70, 60, "Mar 2"],
    [71, 60, "Mar 2"],
    [72, 59.8, "Mar 2"],
    [70, 59.9, "Mar 2"],
    [66, 59.5, "Mar 2"],
    [69, 59.7, "Mar 2"],
    [67, 59.8, "Mar 2"],
    [64, 59.3, "Mar 2"],
    [63, 59.6, "Mar 2"],
    [62, 58.8, "Mar 2"],
    [60, 59, "Mar 2"],
    [56, 59.5, "Mar 3"],
    [58, 59.4, "Mar 3"],
    [60, 58.7, "Mar 3"],
    [60, 58.2, "Mar 3"],
    [58, 57.7, "Mar 3"],
    [56, 57.2, "Mar 3"],
    [59, 57, "Mar 3"],
    [57, 56.6, "Mar 4"],
    [60, 56.6, "Mar 4"],
    [60, 56.2, "Mar 4"],
    [62, 56.1, "Mar 4"],
    [61, 55.6, "Mar 4"],
    [60, 55, "Mar 4"],
    [60, 54, "Mar 4"],
    [58, 54.1, "Mar 5"],
    [57, 54.3, "Mar 5"],
    [56, 54.4, "Mar 5"],
    [57, 54.2, "Mar 5"],
    [57, 54.5, "Mar 5"],
    [61, 54.5, "Mar 5"],
    [59, 54.7, "Mar 5"],
    [58, 54.8, "Mar 5"],
    [55, 54.5, "Mar 5"],
    [55, 54.3, "Mar 5"],
    [55, 54.4, "Mar 5"],
    [56, 54.7, "Mar 5"],
    [58, 55.2, "Mar 5"],
    [58, 55.1, "Mar 5"],
    [56, 55, "Mar 5"],
    [56, 55.2, "Mar 5"],
    [55, 55.2, "Mar 5"],
    [54, 55.6, "Mar 5"],
    [54, 55.2, "Mar 5"],
    [56, 55.1, "Mar 5"],
    [53, 54.7, "Mar 5"],
    [53, 54.5, "Mar 5"],
    [53, 54.3, "Mar 5"],
    [52, 54, "Mar 6"],
    [45, 53.9, "Mar 6"],
    [48, 54.1, "Mar 6"],
    [47, 54.1, "Mar 6"],
    [47, 53.9, "Mar 6"],
    [50, 54, "Mar 6"],
    [45, 53.4, "Mar 6"],
    [46, 53.2, "Mar 7"],
    [44, 53.5, "Mar 7"],
    [43, 53.6, "Mar 7"],
    [45, 53.8, "Mar 7"],
    [49, 53.9, "Mar 7"],
    [49, 53.9, "Mar 7"],
    [51, 53.9, "Mar 7"],
    [50, 54.1, "Mar 7"],
    [50, 54, "Mar 7"],
    [47, 53.7, "Mar 7"],
    [48, 53.5, "Mar 8"],
    [50, 53.6, "Mar 8"],
    [50, 54, "Mar 8"],
    [47, 54.2, "Mar 8"],
    [53, 54.6, "Mar 8"],
    [53, 54.6, "Mar 8"],
    [52, 54.5, "Mar 8"],
    [49, 54.8, "Mar 8"],
    [53, 54.4, "Mar 8"],
    [55, 54.3, "Mar 8"],
    [53, 54.1, "Mar 8"],
    [56, 54.3, "Mar 9"],
    [54, 54.6, "Mar 9"],
    [51, 54.9, "Mar 9"],
    [56, 55.3, "Mar 9"],
    [60, 55.4, "Mar 9"],
    [60, 55, "Mar 9"],
    [59, 55, "Mar 9"],
    [58, 54.8, "Mar 9"],
    [58, 54.9, "Mar 9"],
    [58, 55.5, "Mar 9"],
    [59, 55.9, "Mar 10"],
    [62, 56.1, "Mar 10"],
    [64, 56, "Mar 10"],
    [63, 55.9, "Mar 10"],
    [64, 55.5, "Mar 10"],
    [63, 55.1, "Mar 10"],
    [63, 54.6, "Mar 11"],
    [64, 54.2, "Mar 11"],
    [64, 54.3, "Mar 11"],
    [61, 55, "Mar 11"],
    [61, 55, "Mar 11"],
    [60, 55.3, "Mar 12"],
    [58, 54.8, "Mar 12"],
    [56, 55, "Mar 12"],
    [55, 55.4, "Mar 12"],
  ],
  SEEDS = { own: [1, 4, 147, 10, 7, 73], copy: [6, 17, 12, 30, 38, 31] };
const NS = "http://www.w3.org/2000/svg",
  SG = 5.2,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const SAY = {
  own: "The bot started with the market’s odds and adjusted them using the last minute of Bitcoin movement. It looked for a gap of at least 2¢.",
  copy: "The bot compared a trader’s price with the price it saw a few seconds later. It skipped the round if the difference exceeded 8¢.",
  res: "In the reconstruction, the bot marked 68% of settled paper bets as wins through March 2, at an average price of 58.5¢. After March 2 it marked 55% as wins, at 54.8¢.",
};
const FOOT = {
  own: "Simulated rounds with synthetic prices and odds. I simplified the rules, including the early exit, to show different outcomes.",
  copy: "Simulated rounds with fictional traders and synthetic prices. No orders are sent.",
  res: "Paper trades only. No real money. The reconstruction reports 1,731 settled paper bets from February 22 to March 15, 2026. The bot judged its own wins and losses. I haven’t independently verified those results.",
};
const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const cdf = (x) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(x)),
    d = 0.3989423 * Math.exp((-x * x) / 2),
    p =
      d *
      t *
      (0.3193815 +
        t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
};
// Build one five-minute round: price path, market odds, the bot's odds, and the events that follow.
export function buildRound(mode, seed) {
  const r = rng(seed),
    g = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28318 * r()),
    d = [0],
    q = [0.5],
    b = [0.5];
  let m = 0;
  for (let t = 1; t <= 300; t++) {
    m = 0.96 * m + 0.04 * g() * 1.1;
    d.push(d[t - 1] + SG * (g() * 0.8 + m));
    const L = Math.max(0, t - 7);
    q.push(
      clamp(
        q[t - 1] * 0.7 + 0.3 * cdf(d[L] / (SG * Math.sqrt(301 - L))),
        0.03,
        0.97,
      ),
    );
    const ret = (k) => d[t] - d[Math.max(0, t - k)],
      f = t / 300,
      w =
        f < 0.33
          ? [0.1, 0.2, 0.3, 0.4]
          : f < 0.66
            ? [0.2, 0.3, 0.3, 0.2]
            : [0.35, 0.3, 0.25, 0.1],
      z =
        (ret(5) * w[0] + ret(15) * w[1] + ret(30) * w[2] + ret(60) * w[3]) /
        (SG * 60),
      ms = 0.35 + 0.25 * f,
      md = 0.08 + 0.06 * f;
    let p =
      1 /
      (1 + Math.exp(-(Math.log(q[t] / (1 - q[t])) + clamp(2.5 * z, -ms, ms))));
    p = q[t] + clamp(p - q[t], -md, md);
    b.push(b[t - 1] * 0.75 + p * 0.25);
  }
  const ev = [],
    c = (x) => Math.round(x * 100),
    pr = (s, t) => c(s ? q[t] : 1 - q[t]);
  let pos = null,
    hold = 0,
    bad = 0,
    trade = null;
  if (mode == "copy") {
    const t = 20 + Math.floor(r() * 80),
      s = d[t] - d[Math.max(0, t - 20)] > 0 ? 1 : 0,
      who = Math.floor(r() * 3),
      lag = 5 + Math.floor(r() * 26);
    trade = { t, s, who, p: pr(s, t), seen: t + lag };
  }
  for (let t = 1; t < 300; t++) {
    if (!pos && mode == "own") {
      const s = b[t] > q[t] ? 1 : 0,
        gap = Math.abs(b[t] - q[t]) * 100,
        price = pr(s, t);
      hold = t >= 8 && gap >= 2 && price >= 35 && price <= 70 ? hold + 1 : 0;
      if (hold >= 4 && t < 150) {
        pos = { s, p: price, t };
        ev.push({
          t,
          k: "buy",
          a: `Paper buy · ${s ? "Up" : "Down"} at ${price}¢`,
          b: `The bot thinks it's worth ${c(s ? b[t] : 1 - b[t])}¢.`,
        });
      } else if (t == 150) {
        ev.push({
          t,
          k: "skip",
          a: "Skipped this round",
          b: "The gap never held, and it's now too late to enter.",
        });
        pos = { none: 1 };
      }
    }
    if (trade && t == trade.t)
      ev.push({
        t,
        k: "seen",
        a: `Trader ${"ABC"[trade.who]} bought ${trade.s ? "Up" : "Down"} at ${trade.p}¢`,
        b: "Checking the price before following.",
      });
    if (trade && t == trade.seen) {
      const p = pr(trade.s, t),
        df = Math.abs(p - trade.p);
      if (df > 8) {
        pos = { none: 1 };
        ev.push({
          t,
          k: "skip",
          a: `Skipped · now ${p}¢`,
          b: `That's ${df}¢ away from what they paid. The limit is 8¢.`,
        });
      } else {
        pos = { s: trade.s, p, t };
        ev.push({
          t,
          k: "buy",
          a: `Copied · ${trade.s ? "Up" : "Down"} at ${p}¢`,
          b: df
            ? `${df}¢ away from what they paid, so within the limit.`
            : "Same price they paid.",
        });
      }
    }
    if (
      mode == "own" &&
      pos &&
      !pos.none &&
      !pos.out &&
      t > pos.t + 25 &&
      t < 255
    ) {
      bad = (pos.s ? b[t] : 1 - b[t]) < 0.17 ? bad + 1 : 0;
      if (bad >= 6) {
        pos.out = pr(pos.s, t);
        ev.push({
          t,
          k: "sell",
          a: `Sold early at ${pos.out}¢`,
          b: "The odds had turned against it.",
        });
      }
    }
  }
  const up = d[300] > 0;
  let o = "Skipped",
    a = `Bitcoin finished ${up ? "higher" : "lower"}`,
    bt = "No bet this round.";
  if (pos && !pos.none) {
    if (pos.out) {
      o = "Sold early";
      bt = `Bought at ${pos.p}¢, sold at ${pos.out}¢.`;
    } else {
      const w = up == !!pos.s;
      o = w ? "Won" : "Lost";
      a += w ? ", so it won" : ", so it lost";
      bt = w
        ? `The paper position finished on the correct side.`
        : `The paper position finished on the wrong side.`;
    }
  }
  ev.push({ t: 300, k: "end", a, b: bt });
  return { d, q, b, ev, pos, o, trade, mode };
}
export function initPolyBot(root) {
  const $ = (id) => root.querySelector("#pb-" + id);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  let visible = false,
    requested = !motion.matches,
    frame = null;

  let v = "own",
    R,
    t = 0,
    wait = 0,
    idx = { own: 0, copy: 0 },
    past = { own: [], copy: [] },
    shown = 0,
    on = false,
    last = null,
    rp = 0;
  const el = (s, n, a, x) => {
    const e = document.createElementNS(NS, n);
    for (const k in a) e.setAttribute(k, a[k]);
    if (x != null) e.textContent = x;
    s.append(e);
    return e;
  };
  const mmss = (s) =>
    Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  function round() {
    R = buildRound(v, SEEDS[v][idx[v] % SEEDS[v].length]);
    t = 0;
    shown = 0;
    wait = 0.5;
    $("log").replaceChildren();
    setState("Watching", "A new five-minute round has started.");
  }
  function setState(a, b) {
    const B = document.createElement("b");
    B.textContent = a;
    $("st").replaceChildren(B, b);
  }
  function traders() {
    const f = document.createDocumentFragment();
    for (let i = 0; i < 3; i++) {
      const h = R.trade && t >= R.trade.t && R.trade.who == i,
        e = document.createElement("div");
      e.className = "who" + (h ? " on" : "");
      const x = document.createElement("span"),
        y = document.createElement("span");
      x.textContent = "Trader " + "ABC"[i];
      y.textContent = h
        ? `${R.trade.s ? "▲ Up" : "▼ Down"} at ${R.trade.p}¢`
        : "Watching";
      e.append(x, y);
      f.append(e);
    }
    $("copy").replaceChildren(f);
  }
  function pastRow() {
    $("past").replaceChildren(
      ...(past[v].length
        ? ["Last rounds", ...past[v].slice(-8)]
        : ["Last rounds will show here"]
      ).map((x) => {
        const s = document.createElement("span");
        s.textContent = x;
        return s;
      }),
    );
  }
  function draw() {
    const i = Math.min(300, Math.floor(t)),
      s = $("ch"),
      W = s.clientWidth,
      H = s.clientHeight,
      dd = R.d[i],
      hi = Math.max(30, ...R.d) + 12,
      lo = Math.min(-30, ...R.d) - 12,
      X = (k) => (k / 300) * (W - 4) + 2,
      Y = (z) => 8 + ((hi - z) / (hi - lo)) * (H - 34);
    s.setAttribute("viewBox", `0 0 ${W} ${H}`);
    s.replaceChildren();
    el(s, "line", {
      x1: 0,
      x2: W,
      y1: Y(0),
      y2: Y(0),
      stroke: "#5b6e8c",
      "stroke-dasharray": "4 4",
    });
    el(
      s,
      "text",
      { x: W, y: Y(0) - 6, "text-anchor": "end" },
      "Starting price",
    );
    for (let k = 0; k <= 5; k++)
      el(
        s,
        "text",
        {
          x: X(k * 60),
          y: H - 2,
          "text-anchor": k ? (k == 5 ? "end" : "middle") : "start",
        },
        k + " min",
      );
    const P = [];
    for (let k = 0; k <= i; k++)
      P.push(X(k).toFixed(1) + "," + Y(R.d[k]).toFixed(1));
    el(s, "polyline", {
      points: P.join(" "),
      fill: "none",
      stroke: "#638fff",
      "stroke-width": 2,
      "stroke-linejoin": "round",
    });
    el(s, "circle", {
      cx: X(i),
      cy: Y(dd),
      r: 4,
      fill: "#638fff",
      stroke: "#172235",
      "stroke-width": 2,
    });
    for (const e of R.ev)
      if ((e.k == "buy" || e.k == "sell") && e.t <= i) {
        const x = X(e.t),
          y = Y(R.d[e.t]);
        el(s, "circle", {
          cx: x,
          cy: y,
          r: 6,
          fill: "#172235",
          stroke: "#f2f6fc",
          "stroke-width": 2,
        });
        el(
          s,
          "text",
          {
            x: x + (x > W - 70 ? -11 : 11),
            y: y + (R.d[Math.min(300, e.t + 25)] > R.d[e.t] ? 20 : -10),
            class: "k",
            "text-anchor": x > W - 70 ? "end" : "start",
          },
          e.k == "buy" ? "Buy" : "Sell",
        );
      }
    $("px").textContent = (dd < 0 ? "−$" : "+$") + Math.abs(Math.round(dd));
    $("tl").textContent = mmss(300 - i);
    const q = Math.round(R.q[i] * 100),
      b = Math.round(R.b[i] * 100);
    $("ou").lastChild.textContent = q + "¢";
    $("od").lastChild.textContent = 100 - q + "¢";
    const h =
      R.pos &&
      !R.pos.none &&
      i >= R.pos.t &&
      !(R.pos.out && R.ev.find((e) => e.k == "sell").t <= i);
    $("ou").className = h && R.pos.s ? "held" : "";
    $("od").className = h && !R.pos.s ? "held" : "";
    if (v == "own") {
      $("mb").style.width = q + "%";
      $("bb").style.width = b + "%";
      $("mv").textContent = q + "%";
      $("bv").textContent = b + "%";
    } else traders();
    while (shown < R.ev.length && R.ev[shown].t <= i) {
      const e = R.ev[shown++];
      setState(e.a, e.b);
      const li = document.createElement("li");
      [mmss(300 - e.t), e.a].forEach((x) => {
        const z = document.createElement("span");
        z.textContent = x;
        li.append(z);
      });
      $("log").prepend(li);
      wait = e.k == "end" ? 2.6 : 1.5;
      if (e.k == "end") {
        past[v].push(R.o);
        if (past[v].length > 8) past[v].shift();
        pastRow();
      }
    }
  }
  function drawRes() {
    const s = $("rc"),
      W = s.clientWidth,
      H = s.clientHeight,
      n = ROLL.length,
      Y = (z) => 8 + ((85 - z) / 50) * (H - 34),
      X = (k) => 34 + (k / (n - 1)) * (W - 40);
    s.setAttribute("viewBox", `0 0 ${W} ${H}`);
    s.replaceChildren();
    for (let g = 40; g <= 80; g += 10) {
      el(s, "line", { x1: 34, x2: W, y1: Y(g), y2: Y(g), stroke: "#2b3a52" });
      el(s, "text", { x: 0, y: Y(g) + 4 }, g + "%");
    }
    let lx = -99,
      ld = "";
    ROLL.forEach((q, k) => {
      if (q[2] != ld) {
        ld = q[2];
        if (X(k) - lx > 70 && X(k) < W - 105) {
          lx = X(k);
          el(s, "text", { x: lx, y: H - 4 }, ld);
        }
      }
    });
    el(s, "text", { x: W - 3, y: H - 4, "text-anchor": "end" }, ROLL.at(-1)[2]);
    const V = ROLL.slice(0, Math.max(2, Math.ceil(rp * n)));
    for (const [j, c] of [
      [1, "#f08a4b"],
      [0, "#638fff"],
    ]) {
      el(s, "polyline", {
        points: V.map(
          (q, k) => X(k).toFixed(1) + "," + Y(q[j]).toFixed(1),
        ).join(" "),
        fill: "none",
        stroke: c,
        "stroke-width": 2,
        "stroke-linejoin": "round",
      });
      const k = V.length - 1;
      el(s, "circle", {
        cx: X(k),
        cy: Y(V[k][j]),
        r: 4,
        fill: c,
        stroke: "#172235",
        "stroke-width": 2,
      });
    }
  }
  function tick(n) {
    if (!on) return;
    const dt = last === null ? 0 : clamp((n - last) / 1e3, 0, 0.25);
    last = n;
    if (v == "res") {
      rp = Math.min(1, rp + dt / 7);
      drawRes();
      if (rp >= 1) {
        requested = false;
        return sync();
      }
    } else if (wait > 0) wait -= dt;
    else if (t >= 300) {
      idx[v]++;
      round();
      draw();
    } else {
      const ne = R.ev[shown];
      t = Math.min(t + dt * 22, ne ? ne.t : 300);
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function view(x) {
    v = x;
    $("panel").setAttribute("aria-labelledby", "pb-tab-" + v);
    const live = x != "res";
    tabs.forEach((b) => {
      b.setAttribute("aria-selected", b.dataset.v == x);
      b.tabIndex = b.dataset.v == x ? 0 : -1;
    });
    $("live").hidden = $("past").hidden = !live;
    $("res").hidden = live;
    $("own").hidden = x != "own";
    $("copy").hidden = x != "copy";
    $("say").textContent = SAY[x];
    $("foot").textContent = FOOT[x];
    if (live) {
      round();
      pastRow();
      draw();
    } else {
      rp = requested ? 0 : 1;
      drawRes();
    }
    $("go").textContent = on ? "Pause" : rp >= 1 && !live ? "Replay" : "Play";
  }

  // A manual pause survives scrolling, focus changes and tab changes.
  // Always cancel the previous frame before starting a new clock.
  function sync() {
    cancelAnimationFrame(frame);
    frame = null;
    last = null;
    on = visible && !document.hidden && requested;
    if (on) {
      if (v === "res" && rp >= 1) rp = 0;
      frame = requestAnimationFrame(tick);
    }
    $("go").textContent = on
      ? "Pause"
      : v === "res" && rp >= 1
        ? "Replay"
        : "Play";
  }
  tabs.forEach((tab, i) => {
    tab.id = "pb-tab-" + tab.dataset.v;
    tab.setAttribute("aria-controls", "pb-panel");
    tab.onclick = () => {
      if (tab.dataset.v === v) return;
      view(tab.dataset.v);
      sync();
    };
    tab.onkeydown = (e) => {
      const next = {
        ArrowRight: (i + 1) % tabs.length,
        ArrowLeft: (i + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    };
  });
  $("go").onclick = () => {
    requested = !on;
    sync();
  };
  motion.addEventListener("change", () => {
    requested = false;
    sync();
    if (v === "res") {
      rp = 1;
      drawRes();
      sync();
    }
  });
  document.addEventListener("visibilitychange", sync);
  view("own");
  new ResizeObserver(() => (v === "res" ? drawRes() : draw())).observe(
    $("panel"),
  );
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { rootMargin: "-72px 0px 0px 0px" },
    ).observe(root.querySelector(".app"));
  } else {
    visible = true;
    requested = false;
    sync();
  }
}
