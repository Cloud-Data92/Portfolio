import { initSlots } from "./slots.js";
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
    if (step === last) {
      if (requested) root.dispatchEvent(new Event("tourend"));
      requested = false;
    }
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
const bar = (label, note = "Interactive demo · sample data") =>
  `<div class="demo-bar"><span><b>${label}</b><small>${note}</small></span><button type="button" class="play">Play</button></div>`;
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
  const names = { Duplicate: "duplicate charges", "Rate variance": "rate mismatches", Missing: "missing invoices" };
  const most = Math.max(...auditInvoices(rows).groups.map((g) => Math.abs(g.variance)));
  root.innerHTML =
    bar("Invoice audit") +
    `<p class="scope" aria-live="polite"><b class="count"></b> <span></span></p><div class="totals"><div><small>Charged</small><b></b></div><div><small>Expected charges</small><b></b></div><div class="net"><small>Difference</small><b></b></div></div>
<div class="filter-line"><span>Choose an exception</span><label>Carrier <select>${[any, ...vendors].map((v) => `<option>${v}</option>`).join("")}</select></label></div>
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
      `${view.list.length.toLocaleString("en-US")} ${names[type] ?? "exceptions"}`;
    root.querySelector(".scope span").textContent = carrier === any ? "across all carriers" : `from ${carrier}`;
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

export function initCases(data, cases, defaults) {
  const run = (k) => cases[k].run(data, defaults(cases[k]));
  invoices(document.querySelector("#bill-demo"), run("billing").rows);
  records(document.querySelector("#risk-demo"), run("risk").tables.signals);
}
export const initSlotDemo = (map) =>
  initSlots(document.querySelector("#slot-demo"), map, { bar, sequence });
