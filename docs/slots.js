import { sum } from "./lab/core.js";

// Fictional stores on real state lines. Each store belongs to a ZIP group, and
// each group to a market. Every total below is added up from the stores.
export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const slotStatus = {
  over: "Oversold",
  near: "Nearly sold out",
  under: "Undersold",
  ok: "On track",
};
export const statusOf = (booked, slots) =>
  booked > slots
    ? "over"
    : booked >= 0.92 * slots
      ? "near"
      : booked <= 0.75 * slots
        ? "under"
        : "ok";

// Repeatable value from 0 to 1 for a set of keys.
function roll(...keys) {
  let n = 2166136261;
  for (const c of keys.join("|")) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
const around = (size, ...keys) => (roll(...keys) - 0.5) * 2 * size;

function total(parts) {
  const am = [sum(parts, (p) => p.am[0]), sum(parts, (p) => p.am[1])],
    pm = [sum(parts, (p) => p.pm[0]), sum(parts, (p) => p.pm[1])];
  const booked = am[0] + pm[0],
    slots = am[1] + pm[1];
  return { am, pm, booked, slots, status: statusOf(booked, slots) };
}
export function slotDay(map, day, demand) {
  return map.markets.map((market) => {
    const groups = market.groups.map((group) => {
      const pull =
        0.86 +
        [-0.03, -0.01, 0, 0.01, 0.04, 0.06, 0.01][day] +
        around(0.15, market.name) +
        around(0.07, market.name, day) +
        around(0.13, group.zip) +
        around(0.06, group.zip, day);
      const stores = group.stores.map(([id]) => {
        const window = (name) => {
          const slots = 6 + Math.floor(roll(id, name) * 9);
          const share = pull + around(0.1, id, name, day);
          return [Math.round(slots * share * (1 + demand / 100)), slots];
        };
        const am = window("AM"),
          pm = window("PM");
        return { id, ...total([{ am, pm }]) };
      });
      return { zip: group.zip, state: group.state, stores, ...total(stores) };
    });
    return { name: market.name, groups, ...total(groups) };
  });
}

// Weekly view. Flatbed and box are counted separately for each store, then added.
export const dates = days.map((_, i) => "Dec " + (i + 1));
export const metrics = {
  sold: {
    label: "Slots sold",
    note: "Booked slots ÷ available slots",
    parts: ["booked", "slots"],
    tone: (x) => (x > 1 ? "over" : x >= 0.92 ? "near" : x <= 0.75 ? "under" : "ok"),
  },
  hours: {
    label: "Hours used",
    note: "Planned truck hours ÷ available hours",
    parts: ["used", "hours"],
    tone: (x) => (x > 1 ? "over" : x >= 0.9 ? "near" : x <= 0.7 ? "under" : "ok"),
  },
  ontime: {
    label: "On time",
    note: "On-time deliveries ÷ completed deliveries",
    parts: ["onTime", "done"],
    tone: (x) => (x < 0.9 ? "over" : x < 0.94 ? "near" : "ok"),
  },
};
const fields = ["booked", "slots", "used", "hours", "onTime", "done"];
const add = (parts) =>
  Object.fromEntries(fields.map((k) => [k, sum(parts, (p) => p[k])]));
export function truck(store, day, type) {
  const share = 0.35 + 0.3 * roll(store.id, "flatbed");
  const flatSlots = Math.round(store.slots * share);
  const flatBooked = Math.round(
    store.booked * Math.min(0.9, share + around(0.05, store.id, day, "mix")),
  );
  const slots = type === "Flatbed" ? flatSlots : store.slots - flatSlots,
    booked = type === "Flatbed" ? flatBooked : store.booked - flatBooked;
  const done = Math.min(booked, slots);
  const late =
    0.03 +
    0.3 * Math.max(0, booked / slots - 0.96) +
    0.05 * roll(store.id, day, type, "late");
  return {
    booked,
    slots,
    used: booked * (0.69 + around(0.07, store.id, day, type)),
    hours: slots * 0.75,
    done,
    onTime: done - Math.min(done, done * late),
  };
}
export function slotWeek(map, demand, network = "All") {
  const types = network === "All" ? ["Flatbed", "Box"] : [network];
  const byDay = days.map((_, day) => slotDay(map, day, demand));
  return map.markets.map((market, i) => {
    const groups = market.groups.map((group, j) => {
      const week = byDay.map((all, day) =>
        add(
          all[i].groups[j].stores.flatMap((s) => types.map((t) => truck(s, day, t))),
        ),
      );
      return { zip: group.zip, state: group.state, week, total: add(week) };
    });
    const week = days.map((_, day) => add(groups.map((g) => g.week[day])));
    return { name: market.name, groups, week, total: add(week) };
  });
}

const LAST = 5;
const count = (n) => n.toLocaleString("en-US");
const meter = ({ booked, slots }, top) =>
  `<i class="meter" aria-hidden="true" style="--slots:${(100 * slots) / top}%;--booked:${(100 * Math.min(booked, slots)) / top}%;--extra:${(100 * Math.max(0, booked - slots)) / top}%"><s></s><u></u><em></em></i>`;

export function initSlots(root, map, { bar, sequence }) {
  let day = 0,
    layer = "market",
    market = null,
    group = null,
    filter = null,
    metric = "sold",
    network = "All",
    opened = new Set(),
    view = [0, 0, map.width, map.height],
    frame = null;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  root.innerHTML =
    bar("Delivery slots", "Interactive demo · fictional stores") +
    `<div class="slot-tools"><div class="week-tools" hidden><div class="layer" role="group" aria-label="Metric">${Object.entries(metrics).map(([k, m]) => `<button type="button" data-metric="${k}">${m.label}</button>`).join("")}</div><label>Trucks <select><option value="All">Flatbed + box</option><option>Flatbed</option><option>Box</option></select></label></div>
<div class="chips" role="group" aria-label="Filter by status">${["over", "near", "under"].map((k) => `<button type="button" data-status="${k}"><i aria-hidden="true"></i>${slotStatus[k]} <b></b></button>`).join("")}</div>
<div class="layer" role="group" aria-label="View"><button type="button" data-layer="market">Markets</button><button type="button" data-layer="zip">ZIP groups</button><button type="button" data-layer="week">Weekly chart</button></div></div>
<div class="slot-body"><svg class="us-map" viewBox="${view.join(" ")}" role="img">
<g class="areas">${map.markets.map((m, i) => `<g data-market="${i}"><path class="market" d="${m.path}"/>${m.groups.map((g, j) => `<path class="zip" data-zip="${j}" d="${g.path}"/>`).join("")}</g>`).join("")}</g>
<path class="state-lines" d="${map.states}"/>
<g class="borders">${map.markets.map((m) => `<path d="${m.path}"/>`).join("")}</g>
<g class="stores">${map.markets.map((m, i) => `<g data-market="${i}">${m.groups.map((g, j) => `<g data-zip="${j}">${g.stores.map(([, x, y]) => `<path class="ring" d="M${x} ${y}h0"/><path class="dot" d="M${x} ${y}h0"/>`).join("")}</g>`).join("")}</g>`).join("")}</g>
<g class="zip-labels"></g></svg>
<div class="slot-list"><div class="slot-head"><button type="button" class="back" hidden>← Back</button><b></b><span></span></div><ol tabindex="0" aria-label="Booked and available slots"></ol></div></div>
<div class="week-view" hidden><div class="week-scroll" tabindex="0" role="region" aria-label="Weekly chart by market"><table><thead><tr><th scope="col">Market</th>${days.map((d, i) => `<th scope="col">${d.slice(0, 3)}<small>${dates[i]}</small></th>`).join("")}<th scope="col">Week</th></tr></thead><tbody></tbody></table></div><p class="demo-note"></p></div>
<div class="slot-controls"><div class="weekdays" role="group" aria-label="Select day">${days.map((d) => `<button type="button" aria-label="${d}">${d.slice(0, 3)}</button>`).join("")}</div>
<label class="demand">Demand <input type="range" min="-20" max="30" value="0" aria-label="Demand change in percent"><output></output></label></div>
<p class="impact" aria-live="polite"></p>`;
  const $ = (q) => root.querySelector(q),
    $$ = (q) => [...root.querySelectorAll(q)];
  const svg = $(".us-map"),
    list = $(".slot-list ol"),
    slider = $(".demand input"),
    back = $(".back"),
    chips = $$(".chips button"),
    areas = $$(".areas > g"),
    dots = $$(".stores > g"),
    dayButtons = $$(".weekdays button"),
    layers = $$("[data-layer]"),
    metricButtons = $$("[data-metric]");

  function target() {
    if (market === null) return [0, 0, map.width, map.height];
    const [x0, y0, x1, y1] = map.markets[market].box;
    const ratio = map.width / map.height;
    const w = Math.max((x1 - x0) * 1.16, (y1 - y0) * 1.16 * ratio, 110),
      h = w / ratio;
    return [(x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h];
  }
  function zoom() {
    const from = view,
      to = target(),
      start = performance.now();
    cancelAnimationFrame(frame);
    const step = (now) => {
      const p = motion.matches ? 1 : Math.min(1, Math.max(0, now - start) / 620);
      const e = 1 - (1 - p) ** 3;
      view = from.map((v, i) => v + (to[i] - v) * e);
      svg.setAttribute("viewBox", view.map((v) => v.toFixed(2)).join(" "));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    step(start + (motion.matches ? 620 : 0));
    if (!motion.matches) frame = requestAnimationFrame(step);
    // Label ZIP groups only when there is room to read them.
    const size = (to[2] / (svg.getBoundingClientRect().width || 420)) * 13;
    $(".zip-labels").innerHTML =
      market === null
        ? ""
        : map.markets[market].groups
            .map(({ zip, stores }) => {
              const x = sum(stores, (s) => s[1]) / stores.length,
                y = Math.min(...stores.map((s) => s[2])) - size * 0.75;
              return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" style="font-size:${size.toFixed(2)}px;stroke-width:${(size * 0.28).toFixed(2)}px">${zip}</text>`;
            })
            .join("");
  }
  function cells({ week, total }) {
    const { parts, tone } = metrics[metric];
    return [...week, total]
      .map((day, i) => {
        // Color by the number on screen, so equal values always match.
        const percent = Math.round((100 * day[parts[0]]) / day[parts[1]]);
        return `<td data-status="${tone(percent / 100)}"${i === 7 ? ' class="total"' : ""}>${percent}<span>%</span></td>`;
      })
      .join("");
  }
  function drawWeek() {
    const all = slotWeek(map, Number(slider.value), network);
    const [a, b] = metrics[metric].parts;
    metricButtons.forEach((x) => x.setAttribute("aria-pressed", x.dataset.metric === metric));
    $(".week-tools select").value = network;
    $(".week-view .demo-note").textContent = metrics[metric].note + ". Open a market to see its ZIP groups.";
    const low = metric === "ontime" ? 1 : -1;
    $(".week-view tbody").innerHTML = all
      .map((m, i) => ({ m, i }))
      .sort((x, y) => low * (x.m.total[a] / x.m.total[b] - y.m.total[a] / y.m.total[b]))
      .map(({ m, i }) => {
        const open = opened.has(i);
        return (
          `<tr><th scope="row"><button type="button" data-open="${i}" aria-expanded="${open}"><i aria-hidden="true"></i>${m.name}</button></th>${cells(m)}</tr>` +
          (open
            ? m.groups
                .map((g) => `<tr class="sub"><th scope="row">ZIP ${g.zip}<small>${g.state}</small></th>${cells(g)}</tr>`)
                .join("")
            : "")
        );
      })
      .join("");
  }
  function draw() {
    const weekly = layer === "week";
    // Hold the map's height while the chart is open, so the page never jumps.
    if (!weekly) root.style.height = "";
    else if (!root.classList.contains("weekly"))
      root.style.height = root.getBoundingClientRect().height + "px";
    $(".slot-body").hidden = $(".chips").hidden = $(".weekdays").hidden = weekly;
    $(".week-view").hidden = $(".week-tools").hidden = !weekly;
    root.classList.toggle("weekly", weekly);
    if (weekly) drawWeek();
    const all = slotDay(map, day, Number(slider.value));
    const scope = market === null ? all : all[market].groups;
    const groups = market === null ? all.flatMap((m) => m.groups) : scope;
    const match = (x) => !filter || x.status === filter;
    dayButtons.forEach((b, i) => b.setAttribute("aria-pressed", i === day));
    layers.forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.layer === (market === null || weekly ? layer : "zip")),
    );
    for (const chip of chips) {
      const { status } = chip.dataset;
      chip.querySelector("b").textContent = groups.filter((g) => g.status === status).length;
      chip.setAttribute("aria-pressed", filter === status);
    }
    const label = (slider.value > 0 ? "+" : "") + slider.value + "%";
    $("output").textContent = label;
    slider.setAttribute("aria-valuetext", label);
    const over = (list) => list.filter((g) => g.status === "over").length;
    const usual = slotDay(map, day, 0);
    const before = over(market === null ? usual.flatMap((m) => m.groups) : usual[market].groups);
    const place = market === null ? "nationwide" : "in " + map.markets[market].name;
    $(".impact").hidden = weekly;
    $(".impact").innerHTML =
      Number(slider.value) === 0
        ? `<b>${before} of ${groups.length}</b> ZIP groups are oversold ${place}. Move demand to see what changes.`
        : `At ${label} demand, <b>${over(groups)} of ${groups.length}</b> ZIP groups are oversold ${place}, ${over(groups) === before ? "the same as" : (over(groups) > before ? "up" : "down") + " from"} ${before}.`;
    svg.classList.toggle("by-zip", layer === "zip" || market !== null);
    svg.classList.toggle("zoomed", market !== null);
    all.forEach((m, i) => {
      const away = market !== null && market !== i;
      const area = areas[i];
      area.classList.toggle("away", away);
      dots[i].classList.toggle("away", away);
      area.children[0].dataset.status = m.status;
      m.groups.forEach((g, j) => {
        const shape = area.children[j + 1];
        shape.dataset.status = g.status;
        const hidden = !match(g) || (market === i && group !== null && group !== j);
        shape.classList.toggle("faded", hidden);
        shape.classList.toggle("chosen", market === i && group === j);
        const marks = dots[i].children[j];
        marks.classList.toggle("faded", hidden);
      });
    });
    const where = market === null ? null : all[market];
    const zip = group === null ? null : where.groups[group];
    const now = zip ?? where ?? total(all);
    back.hidden = market === null;
    $(".slot-head b").textContent = zip
      ? "ZIP " + zip.zip
      : where
        ? where.name
        : "All markets";
    $(".slot-head span").textContent =
      `${count(now.booked)} booked / ${count(now.slots)} slots`;
    svg.setAttribute(
      "aria-label",
      `${days[day]}. ${$(".slot-head b").textContent}: ${$(".slot-head span").textContent}. ${groups.filter((g) => g.status === "over").length} ZIP groups oversold.`,
    );
    const rows = (zip ? zip.stores : scope).map((item, i) => ({ item, i }));
    const shown = rows
      .filter(({ item }) => zip || !filter || (market === null ? item.groups.some(match) : match(item)))
      .sort((a, b) => b.item.booked / b.item.slots - a.item.booked / a.item.slots);
    const top = Math.max(...rows.map(({ item }) => Math.max(item.booked, item.slots)));
    list.innerHTML =
      shown
        .map(({ item, i }) => {
          const name = zip
            ? "Store " + item.id
            : where
              ? `ZIP ${item.zip}<small>${item.state}</small>`
              : item.name;
          const inner = `<span class="name" data-status="${item.status}"><i aria-hidden="true"></i>${name}</span> ${meter(item, top)}<span class="amount">${count(item.booked)} / ${count(item.slots)}</span>`;
          return zip
            ? `<li class="store">${inner}<small>AM ${item.am.join(" / ")} · PM ${item.pm.join(" / ")}</small></li>`
            : `<li><button type="button" data-row="${i}" aria-label="${where ? `ZIP ${item.zip} ${item.state}` : item.name} ${count(item.booked)} / ${count(item.slots)} slots booked, ${slotStatus[item.status]}">${inner}</button></li>`;
        })
        .join("") || `<li class="none">None on this day</li>`;
  }
  // The short tour: map, ZIP groups, more demand, one market, then the chart.
  const tour = [
    [0, "market"],
    [4, "zip"],
    [4, "zip", false, 15],
    [5, "zip", true],
    [5, "week", true],
    [5, "market"],
  ];
  const busiest = () => {
    const all = slotDay(map, day, Number(slider.value)).map((m) => m.booked / m.slots);
    return all.indexOf(Math.max(...all));
  };
  let auto = true;
  const seek = sequence(root, LAST, 2500, (i) => {
    if (!auto) return;
    const [d, l, closer, demand = 0] = tour[i];
    slider.value = demand;
    day = d;
    layer = l;
    filter = group = null;
    const next = closer && l === "zip" ? busiest() : null;
    opened = new Set(closer && l === "week" ? [busiest()] : []);
    const moved = next !== market;
    market = next;
    draw();
    if (moved) zoom();
  });
  root.querySelector(".play").addEventListener("click", () => (auto = true), true);
  function change(update, move = false) {
    auto = false;
    seek(LAST);
    update();
    draw();
    if (move) {
      zoom();
      list.scrollTop = 0;
    }
  }
  const open = (i) => change(() => ((market = i), (group = null)), true);
  dayButtons.forEach((b, i) => (b.onclick = () => change(() => (day = i))));
  layers.forEach((b) => {
    b.onclick = () =>
      change(() => {
        layer = b.dataset.layer;
        if (layer !== "zip") market = group = null;
      }, true);
  });
  chips.forEach((chip) => {
    chip.onclick = () =>
      change(() => {
        filter = filter === chip.dataset.status ? null : chip.dataset.status;
        if (filter) layer = "zip";
      });
  });
  addEventListener("resize", () => (root.style.height = ""), { passive: true });
  slider.oninput = () => change(() => {});
  metricButtons.forEach((b) => (b.onclick = () => change(() => (metric = b.dataset.metric))));
  $(".week-tools select").onchange = (e) => change(() => (network = e.target.value));
  $(".week-view tbody").onclick = (e) => {
    const button = e.target.closest("[data-open]");
    if (!button) return;
    const i = Number(button.dataset.open);
    change(() => (opened.has(i) ? opened.delete(i) : opened.add(i)));
    $(`[data-open="${i}"]`).focus({ preventScroll: true });
  };
  back.onclick = () => {
    change(() => (group !== null ? (group = null) : (market = null)), true);
    (back.hidden ? list : back).focus({ preventScroll: true });
  };
  list.onclick = (e) => {
    const row = e.target.closest("[data-row]");
    if (!row) return;
    const i = Number(row.dataset.row);
    market === null ? open(i) : change(() => (group = i), true);
    back.focus({ preventScroll: true });
  };
  svg.onclick = (e) => {
    const area = e.target.closest("[data-market]");
    if (!area) return;
    const i = Number(area.dataset.market);
    if (market !== i) return open(i);
    const zip = e.target.closest("[data-zip]");
    if (zip) change(() => (group = group === Number(zip.dataset.zip) ? null : Number(zip.dataset.zip)));
  };
}
