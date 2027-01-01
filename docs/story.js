import { polygons, pos } from "./lab/plots.js";
import { any, money, sum, vendors } from "./lab/core.js";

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
  `<div class="demo-bar"><span><b>${label}</b><small>Interactive demo · sample data</small></span><button type="button" class="play">Play</button></div>`;
const signed = (cents) => (cents > 0 ? "+" : "") + money(cents);

// Invoice audit. Every exception is a delivery whose charge and contract rate disagree.
export const exceptionTypes = [
  ["Duplicate", "Duplicate charge", "Duplicate"],
  ["Rate variance", "Rate mismatch", "Rate"],
  ["Missing", "Missing invoice", "Missing"],
];
export function auditInvoices(rows, { carrier = any, type = any } = {}) {
  const inCarrier = rows.filter((r) => carrier === any || r.vendor === carrier);
  const exceptions = inCarrier.filter((r) => r.issue);
  const groups = exceptionTypes.map(([reason, label]) => {
    const list = exceptions.filter((r) => r.reason === reason);
    return { reason, label, count: list.length, variance: sum(list, "variance") };
  });
  const list = exceptions.filter((r) => type === any || r.reason === type);
  return {
    groups,
    list,
    charged: sum(list, "billed"),
    contract: sum(list, "expected"),
    variance: sum(list, "variance"),
  };
}
function invoices(root, rows) {
  let carrier = any,
    type = any;
  const order = [...exceptionTypes.map(([reason]) => reason), any];
  const most = Math.max(...auditInvoices(rows).groups.map((g) => Math.abs(g.variance)));
  root.innerHTML =
    bar("Invoice audit") +
    `<div class="totals"><div><small>Charged</small><b></b></div><div><small>Expected charges</small><b></b></div><div class="net"><small>Difference</small><b></b></div></div>
<div class="filter-line"><b class="count" aria-live="polite"></b><label>Carrier <select>${[any, ...vendors].map((v) => `<option>${v}</option>`).join("")}</select></label></div>
<div class="types" role="group" aria-label="Filter by exception">${exceptionTypes
      .map(
        ([, label]) =>
          `<button type="button"><span>${label}</span><i aria-hidden="true"><u></u></i><b></b><em></em></button>`,
      )
      .join("")}</div>
<table><thead><tr><th scope="col">Delivery</th><th scope="col">Charged</th><th scope="col">Contract</th><th scope="col">Difference</th></tr></thead><tbody></tbody></table>`;
  const totals = root.querySelectorAll(".totals b"),
    buttons = [...root.querySelectorAll(".types button")];
  function draw() {
    const view = auditInvoices(rows, { carrier, type });
    totals[0].textContent = money(view.charged);
    totals[1].textContent = money(view.contract);
    totals[2].textContent = signed(view.variance);
    root.querySelector(".count").textContent =
      `${view.list.length.toLocaleString("en-US")} to review`;
    view.groups.forEach((group, i) => {
      const button = buttons[i];
      button.setAttribute("aria-pressed", type === group.reason);
      button.classList.toggle("faded", type !== any && type !== group.reason);
      button.querySelector("u").style.width =
        (100 * Math.abs(group.variance)) / most + "%";
      button.querySelector("u").className = group.variance < 0 ? "low" : "";
      button.querySelector("b").textContent = group.count;
      button.querySelector("em").textContent = signed(group.variance);
    });
    root.querySelector("tbody").innerHTML = view.list
      .slice(0, 4)
      .map(
        (r) =>
          `<tr><th scope="row">${r.id}<small>${exceptionTypes.find(([reason]) => reason === r.reason)[2]}</small></th><td>${r.lines ? money(r.billed) : "None"}</td><td>${money(r.expected)}</td><td class="${r.variance < 0 ? "low" : "high"}">${signed(r.variance)}</td></tr>`,
      )
      .join("");
  }
  const last = order.length - 1;
  const seek = sequence(root, last, 2100, (i) => {
    type = order[i];
    draw();
  });
  buttons.forEach((button, i) => {
    button.onclick = () => seek(type === order[i] ? last : i);
  });
  root.querySelector("select").onchange = (e) => {
    carrier = e.target.value;
    seek(order.indexOf(type));
  };
}

// Slot reporting. AM and PM stay separate because a spare morning slot cannot
// cover an oversold evening.
export const slotStatus = {
  over: "Oversold",
  near: "Nearly sold out",
  under: "Undersold",
  ok: "On track",
};
const week = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export function slotWeek(data, model, settings, uplift) {
  return week.map((weekday) => {
    const { rows } = model.run(data, { ...settings, weekday, uplift, target: 100 });
    const markets = Object.values(Object.groupBy(rows, (r) => r.z)).map((windows) => {
      const booked = sum(windows, "forecast"),
        available = sum(windows, "available"),
        over = sum(windows, (r) => Math.max(0, r.forecast - r.available));
      const share = booked / available;
      return {
        name: windows[0].market,
        z: windows[0].z,
        booked,
        available,
        over,
        status: over ? "over" : share >= 0.9 ? "near" : share <= 0.8 ? "under" : "ok",
        windows: windows.map((r) => ({
          slot: r.slot,
          booked: r.forecast,
          available: r.available,
        })),
      };
    });
    return { weekday, markets };
  });
}
function slots(root, data, model, settings) {
  const start = -12;
  let plan = slotWeek(data, model, settings, start),
    day = 0,
    chosen = null,
    filter = null;
  root.innerHTML =
    bar("Delivery slots") +
    `<div class="chips" role="group" aria-label="Filter markets by status">${["over", "near", "under"].map((k) => `<button type="button" data-status="${k}"><i aria-hidden="true"></i>${slotStatus[k]} <b></b></button>`).join("")}</div>
 <svg class="slot-map" viewBox="10 4 362 184" role="group" aria-label="Markets">
 ${polygons.map((p, i) => `<g role="button" tabindex="0"><polygon points="${p}"/><text x="${pos[i][0]}" y="${pos[i][1] - 4}"></text><text x="${pos[i][0]}" y="${pos[i][1] + 11}"></text></g>`).join("")}</svg>
 <div class="slot-detail"><div><b></b><span></span></div>${["AM", "PM"].map((w) => `<div class="window"><small>${w}</small><i aria-hidden="true"><u></u></i><span></span></div>`).join("")}</div>
 <div class="weekdays" role="group" aria-label="Select day">${week.map((d) => `<button type="button" aria-label="${d}">${d.slice(0, 3)}</button>`).join("")}</div>
 <label class="demand">Demand <input type="range" min="-20" max="40" value="${start}" aria-label="Demand change in percent"><output></output></label>`;
  const days = root.querySelectorAll(".weekdays button"),
    groups = [...root.querySelectorAll("g")],
    chips = [...root.querySelectorAll(".chips button")],
    slider = root.querySelector("input");
  function draw() {
    const { weekday, markets } = plan[day];
    days.forEach((d, i) => d.setAttribute("aria-pressed", i === day));
    const label = (slider.value > 0 ? "+" : "") + slider.value + "%";
    root.querySelector("output").textContent = label;
    slider.setAttribute("aria-valuetext", label);
    for (const chip of chips) {
      const { status } = chip.dataset;
      chip.querySelector("b").textContent = markets.filter(
        (m) => m.status === status,
      ).length;
      chip.setAttribute("aria-pressed", filter === status);
    }
    const shown = markets.filter((m) => !filter || m.status === filter);
    const current =
      shown.find((m) => m.z === chosen) ??
      shown.toSorted((a, b) => b.booked / b.available - a.booked / a.available)[0] ??
      markets[0];
    for (const m of markets) {
      const g = groups[m.z];
      const note =
        m.status === "over"
          ? m.over + " over"
          : m.status === "ok"
            ? "On track"
            : m.available > m.booked
              ? m.available - m.booked + " left"
              : "Full";
      g.dataset.status = m.status;
      g.classList.toggle("faded", !shown.includes(m));
      g.setAttribute("aria-pressed", m === current);
      g.setAttribute(
        "aria-label",
        `${m.name}, ${slotStatus[m.status]}: ${m.booked} booked, ${m.available} available`,
      );
      g.children[1].textContent = m.name;
      g.children[2].textContent = note;
    }
    root.querySelector(".slot-detail b").textContent = current.name;
    root.querySelector(".slot-detail div span").textContent =
      `${weekday} · ${slotStatus[current.status]}`;
    const top = Math.max(...current.windows.flatMap((w) => [w.booked, w.available]));
    root.querySelectorAll(".window").forEach((el, i) => {
      const w = current.windows[i];
      el.querySelector("i").style.width = (100 * w.available) / top + "%";
      el.querySelector("u").style.width = (100 * w.booked) / w.available + "%";
      el.style.setProperty("--full", (100 * w.available) / Math.max(w.booked, w.available) + "%");
      el.querySelector("span").textContent = `${w.booked} booked / ${w.available} slots`;
    });
  }
  const seek = sequence(root, 6, 1650, (i) => {
    day = i;
    draw();
  });
  days.forEach((b, i) => (b.onclick = () => seek(i)));
  chips.forEach((chip) => {
    chip.onclick = () => {
      filter = filter === chip.dataset.status ? null : chip.dataset.status;
      chosen = null;
      seek(day);
    };
  });
  groups.forEach((g, i) => {
    const pick = () => {
      chosen = i;
      if (filter && plan[day].markets.find((m) => m.z === i).status !== filter)
        filter = null;
      seek(day);
    };
    g.onclick = pick;
    g.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick();
      }
    };
  });
  slider.oninput = () => {
    plan = slotWeek(data, model, settings, Number(slider.value));
    seek(day);
  };
}

// Record audit. Count signals, then remove ID mismatches that are only a
// different format of the same ID. The weights in the lab are illustrative too.
export const signalNames = ["Odd timing", "Repeat event", "ID mismatch", "Activity spike"];
export function auditRecords(signals, needed) {
  const review = [],
    cleared = [];
  for (const s of signals) {
    const other = s.observed !== s.assigned;
    const mismatch = other && s.observed.replace("ALT-", "") !== s.assigned;
    const flags = [s.timing, s.repeat, +mismatch, s.burst];
    const count = sum(flags, (x) => x);
    const row = { id: s.id.replace("O-", "R-"), flags, count, sameId: other && !mismatch };
    if (count >= needed) review.push(row);
    else if (row.sameId && count + 1 >= needed) cleared.push(row);
  }
  return { review, cleared };
}
// Show different combinations first, so a short list is not five copies.
export function variety(rows, size) {
  const byPattern = Object.values(
    Object.groupBy(rows, (r) => r.flags.join("") + r.sameId),
  ).sort((a, b) => b[0].count - a[0].count);
  const list = [];
  for (let depth = 0; list.length < Math.min(size, rows.length); depth++)
    for (const pattern of byPattern)
      if (pattern[depth] && list.length < size) list.push(pattern[depth]);
  return list.sort((a, b) => b.count - a.count);
}
function records(root, signals) {
  let needed = 2,
    tab = "review";
  root.innerHTML =
    bar("Record audit") +
    `<div class="needed" role="group" aria-label="Signals needed to flag a record"><span>Signals needed</span>${[1, 2, 3].map((n) => `<button type="button">${n}</button>`).join("")}</div>
<div class="tabs" role="group" aria-label="Review status"><button type="button" data-tab="review"><b></b><span>Needs review</span></button><button type="button" data-tab="cleared"><b></b><span>Cleared: same ID, different format</span></button></div>
<table><thead><tr><th scope="col">Record</th>${signalNames.map((n) => `<th scope="col">${n}</th>`).join("")}</tr></thead><tbody></tbody></table>
<p class="demo-note">A flag means “check this.” It isn’t proof of fraud.</p>`;
  const levels = [...root.querySelectorAll(".needed button")],
    tabs = [...root.querySelectorAll(".tabs button")];
  function draw() {
    const view = auditRecords(signals, needed);
    levels.forEach((b, i) => b.setAttribute("aria-pressed", i + 1 === needed));
    for (const b of tabs) {
      b.setAttribute("aria-pressed", b.dataset.tab === tab);
      b.querySelector("b").textContent = view[b.dataset.tab].length.toLocaleString("en-US");
    }
    root.querySelector("tbody").innerHTML = variety(view[tab], 5)
      .map(
        (r) =>
          `<tr><th scope="row">${r.id}</th>${r.flags
            .map((on, i) => {
              const same = i === 2 && r.sameId;
              return `<td><i class="${on ? "on" : same ? "same" : ""}" aria-hidden="true"></i><span class="sr">${on ? "Yes" : same ? "Same ID" : "No"}</span></td>`;
            })
            .join("")}</tr>`,
      )
      .join("");
  }
  const steps = [
    [1, "review"],
    [2, "review"],
    [2, "cleared"],
    [3, "review"],
    [2, "review"],
  ];
  const seek = sequence(root, steps.length - 1, 2000, (i) => {
    [needed, tab] = steps[i];
    draw();
  });
  const choose = (change) => {
    seek(steps.length - 1);
    change();
    draw();
  };
  levels.forEach((b, i) => (b.onclick = () => {
    const keep = tab;
    choose(() => ([needed, tab] = [i + 1, keep]));
  }));
  tabs.forEach((b) => (b.onclick = () => {
    const keep = needed;
    choose(() => ([needed, tab] = [keep, b.dataset.tab]));
  }));
}

export function initWork(data, cases, defaults) {
  const run = (k) => cases[k].run(data, defaults(cases[k]));
  invoices(document.querySelector("#bill-demo"), run("billing").rows);
  slots(
    document.querySelector("#slot-demo"),
    data,
    cases.capacity,
    defaults(cases.capacity),
  );
  records(document.querySelector("#risk-demo"), run("risk").tables.signals);
}
