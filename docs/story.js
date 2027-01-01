import { polygons, pos } from "./lab/plots.js";
import { money, sum } from "./lab/core.js";

// Join by transport trace, never by the key whose integrity is under test.
export function compareBatch(rows) {
  const source = rows.filter((row) => row.expected);
  const target = rows.filter((row) => row.present);
  const byTrace = new Map(target.map((row) => [row.trace, row]));
  const pairs = source.map((row) => ({
    source: row,
    target: byTrace.get(row.trace),
  }));
  const changes = pairs.filter((p) => p.source.id !== p.target?.id);
  return { source, target, pairs, changes };
}

// One finite run per demo. A hidden tab or an offscreen demo keeps its place.
function sequence(root, last, ms, draw) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const button = root.querySelector(".play");
  let step = motion.matches ? last : 0,
    visible = false,
    requested = !motion.matches,
    timer;
  function render() {
    clearTimeout(timer);
    draw(step);
    if (step === last) requested = false;
    const running = requested && visible && !document.hidden;
    button.textContent = step === last ? "Replay" : running ? "Pause" : "Play";
    root.classList.toggle("running", running);
    if (running)
      timer = setTimeout(() => {
        step++;
        render();
      }, ms);
  }
  function seek(i) {
    requested = false;
    step = i;
    render();
  }
  button.onclick = () => {
    requested = !requested;
    if (step === last) step = 0;
    render();
  };
  motion.addEventListener("change", () => seek(last));
  document.addEventListener("visibilitychange", render);
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      render();
    },
    { rootMargin: "-85px 0px -10%" },
  ).observe(root);
  render();
  return seek;
}
const bar = (label) =>
  `<div class="demo-bar"><b>${label}</b><button class="play">Play</button></div>`;

export function billingExamples(rows) {
  const remaining = rows.slice();
  return [
    "Within tolerance",
    "Duplicate",
    "Within tolerance",
    "Rate variance",
    "Missing",
    "Within tolerance",
  ].map((reason) => {
    const i = remaining.findIndex(
      (r) => r.reason === reason && (r.issue || r.variance === 0),
    );
    if (i < 0) throw Error("Missing invoice example");
    return remaining.splice(i, 1)[0];
  });
}
function bills(root, rows) {
  const sample = billingExamples(rows);
  root.innerHTML =
    bar("Synthetic invoices") +
    `
 <div class="bill-head"><div>Invoice</div><div>Check</div><div>Delivery rate</div></div>
 <ol class="bill-list">${sample
   .map(
     (r) => `<li class="${r.issue ? "exception" : "ok"}">
 <div><small>${r.lines ? (r.lines === 2 ? "2 charges" : "1 charge") : "No invoice"}</small><b>${r.lines ? money(r.billed) : "—"}</b></div>
 <div class="match-line"><span>${r.issue ? r.reason : "Matched"}</span></div>
 <div><small>${r.id}</small><b>${money(r.expected)}</b></div></li>`,
   )
   .join("")}</ol>
 <div class="bill-total"><span>Absolute differences</span><strong></strong></div>`;
  const items = root.querySelectorAll("li");
  sequence(root, sample.length, 950, (i) => {
    items.forEach((li, j) => li.classList.toggle("checked", j < i));
    root.querySelector("strong").textContent = money(
      sum(sample.slice(0, i), (x) => Math.abs(x.variance)),
    );
  });
}

export function weekPlan(data, model, settings, uplift) {
  // Show the shortage against all demand. Do not pool AM and PM capacity.
  return [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ].map((weekday) => {
    const r = model.run(data, { ...settings, weekday, uplift, target: 100 });
    return { weekday, chart: r.chart, gap: sum(r.rows, "gap") };
  });
}
function slots(root, data, model, settings) {
  let week = weekPlan(data, model, settings, settings.uplift);
  root.innerHTML =
    bar("Synthetic markets") +
    `
 <div class="slot-status"><b></b><strong></strong></div>
 <svg class="slot-map" viewBox="10 4 362 184" role="img" aria-label="Shortage by market">
 ${polygons.map((p, i) => `<g><title></title><polygon points="${p}"/><text x="${pos[i][0]}" y="${pos[i][1] - 4}"></text><text x="${pos[i][0]}" y="${pos[i][1] + 11}"></text></g>`).join("")}</svg>
 <div class="weekdays" role="group" aria-label="Select day">${week.map((d) => `<button title="${d.weekday}">${d.weekday.slice(0, 3)}</button>`).join("")}</div>
 <label class="demand">Demand <input type="range" min="-20" max="70" value="${settings.uplift}" aria-label="Demand change in percent"><output></output></label>`;
  const days = root.querySelectorAll(".weekdays button"),
    groups = root.querySelectorAll("g");
  const slider = root.querySelector("input");
  let day;
  const seek = sequence(root, 6, 1650, (index) => {
    day = index;
    const { weekday, chart, gap } = week[index];
    days.forEach((d, i) => d.setAttribute("aria-pressed", i === day));
    root.querySelector(".slot-status b").textContent = weekday;
    root.querySelector("strong").textContent = gap
      ? gap + " slots short"
      : "Demand covered";
    const label = (slider.value > 0 ? "+" : "") + slider.value + "%";
    root.querySelector("output").textContent = label;
    slider.setAttribute("aria-valuetext", label);
    const description = [];
    for (const [name, forecast, supply, short, i] of chart) {
      const g = groups[i];
      g.classList.toggle("short", short > 0);
      const info =
        name +
        ": " +
        forecast +
        " orders, " +
        supply +
        " slots, " +
        short +
        " short across time slots";
      description.push(info);
      g.querySelector("title").textContent = info;
      g.querySelector("polygon").style.fill = short
        ? `hsl(28,97%,${Math.max(65, 92 - short * 2.8)}%)`
        : "#a2e4d8";
      g.children[2].textContent = name;
      g.children[3].textContent = short ? short + " short" : "✓";
    }
    root
      .querySelector("svg")
      .setAttribute("aria-label", description.join(". "));
  });
  days.forEach((b, i) => (b.onclick = () => seek(i)));
  slider.oninput = () => {
    week = weekPlan(data, model, settings, Number(slider.value));
    seek(day);
  };
}
function ids(root, rows) {
  const { source, target, pairs, changes } = compareBatch(rows);
  root.innerHTML =
    bar("Synthetic batch") +
    `
 <div class="id-switch" role="group" aria-label="Comparison method"><button>Row counts</button><button>Match IDs</button></div>
 <div class="dot-pair">${[source, target]
   .map(
     (list, i) => `<div>
 <div class="dot-heading">${i ? "Target" : "Source"} <b>${list.length}</b></div>
 <svg viewBox="0 0 216 144" role="img" aria-label="${list.length} rows with ${changes.length} different IDs">
 ${pairs.map((p, k) => `<rect x="${(k % 18) * 12 + 1}" y="${Math.floor(k / 18) * 12 + 1}" width="9" height="9" rx="2" class="${p.source.id === p.target.id ? "same" : "diff"}"><title>${i ? p.target.id : p.source.id}</title></rect>`).join("")}</svg>
 <b>${money(sum(list, "cents"))}</b></div>`,
   )
   .join("")}</div><div class="verdict"></div>`;
  const btns = root.querySelectorAll(".id-switch button");
  const seek = sequence(root, 1, 2900, (step) => {
    root.classList.toggle("compare", !!step);
    btns.forEach((b, i) => b.setAttribute("aria-pressed", i === step));
    root.querySelector(".verdict").textContent = step
      ? `${changes.length} source IDs missing · ${changes.length} unexpected IDs`
      : "Row counts and dollar totals match";
  });
  btns.forEach((b, i) => (b.onclick = () => seek(i)));
}
export function initWork(data, cases, defaults) {
  const run = (k) => cases[k].run(data, defaults(cases[k])).rows;
  bills(document.querySelector("#bill-demo"), run("billing"));
  slots(
    document.querySelector("#slot-demo"),
    data,
    cases.capacity,
    defaults(cases.capacity),
  );
  ids(document.querySelector("#id-demo"), run("pipeline"));
}
