// Background for the news map: place names, shipping lanes, and made-up
// activity and traffic. Nothing here is a real report or a real position.
export const WORLD = { w: 900, h: 887 };
const up = (d) => 1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * d * Math.PI) / 180));
const SCALE = WORLD.w / ((52 * Math.PI) / 180);
// Miller projection, matching assets/trouble-areas.svg (20 to 72 east, 6 to 52 north).
export const project = (lon, lat) => [((lon - 20) / 52) * WORLD.w, (up(52) - up(lat)) * SCALE];

const countries = [
  ["Iran", 54.6, 29.3], ["Saudi Arabia", 47.6, 24.1], ["U.A.E.", 54.6, 23.7], ["Oman", 57.3, 22.2], ["Qatar", 51.2, 24.75],
  ["Yemen", 46.2, 15.2], ["Eritrea", 38.2, 15.7], ["Djibouti", 42.35, 11.75], ["Ethiopia", 39.6, 12.3], ["Somalia", 46.6, 10],
  ["Turkey", 33.5, 38.7], ["Syria", 38.2, 35.1], ["Iraq", 42.9, 33.2], ["Jordan", 36.7, 31], ["Egypt", 30.2, 29.4],
  ["Ukraine", 33, 47.6], ["Russia", 40.6, 46.4], ["Georgia", 43.4, 42.2], ["Romania", 26.6, 45.2], ["Bulgaria", 25.6, 42.7], ["Greece", 22.4, 39.4],
];
const seas = [
  ["Persian Gulf", 53.4, 26], ["Gulf of Oman", 58.9, 24.9], ["Red Sea", 38.7, 19.3], ["Gulf of Aden", 48.4, 12.4],
  ["Mediterranean Sea", 29.6, 33.8], ["Black Sea", 34.4, 43.2], ["Arabian Sea", 62, 18],
];
const cities = [
  ["Dubai", 55.27, 25.2], ["Doha", 51.53, 25.28], ["Abu Dhabi", 54.37, 24.47], ["Muscat", 58.4, 23.6], ["Bandar Abbas", 56.27, 27.18], ["Bushehr", 50.84, 28.97], ["Fujairah", 56.34, 25.12],
  ["Sanaa", 44.2, 15.35], ["Hodeidah", 42.95, 14.8], ["Aden", 45.03, 12.8], ["Massawa", 39.45, 15.6], ["Jizan", 42.55, 16.9],
  ["Beirut", 35.5, 33.9], ["Haifa", 35, 32.8], ["Alexandria", 29.9, 31.2], ["Limassol", 33.03, 34.68], ["Cairo", 31.24, 30.05], ["Damascus", 36.3, 33.5], ["Antalya", 30.7, 36.9],
  ["Istanbul", 28.98, 41.02], ["Odesa", 30.72, 46.48], ["Sevastopol", 33.52, 44.6], ["Novorossiysk", 37.77, 44.72], ["Batumi", 41.64, 41.65], ["Constanta", 28.65, 44.17], ["Trabzon", 39.72, 41],
];
const lanes = [
  [[48.6, 29.6], [50.4, 28], [52.4, 26.6], [54.6, 25.95], [56.1, 26.45], [56.7, 26.1], [57.4, 25.2], [59.6, 24.3], [63, 22]],
  [[32.55, 29.9], [33.9, 27.7], [36.4, 23.8], [38.8, 19.6], [40.9, 16.2], [42.6, 13.7], [43.35, 12.6], [44.6, 12], [48, 12.6], [52.5, 13.6]],
  [[32.3, 31.4], [30, 32.4], [26, 33.9], [21, 35.6]],
  [[32.3, 31.4], [33.9, 33], [34.9, 34.6], [35.6, 36.2]],
  [[29.15, 41.3], [31.4, 42.6], [35, 43.8], [37.6, 44.5]],
  [[29.15, 41.3], [29.9, 43.3], [30.8, 46.2]],
  [[29.15, 41.3], [33, 42.5], [38, 42.1], [41.5, 41.75]],
];
// Shaded watch areas: longitude, latitude, width in degrees.
const zones = [[56.3, 26.3, 3.4], [43.2, 13.2, 3.6], [35.2, 33.3, 3.2], [37.7, 44.5, 3.6], [31, 46, 3]];
// Small repeatable generator, so every visit shows the same sample activity.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const levels = ["High", "Elevated", "Watch"];
// Clusters thin out away from ports and straits, like a real feed would.
export function activity() {
  const next = random(2026);
  const centers = [
    [56.2, 26.4, 44, 0.9], [54.9, 25.2, 26, 0.9], [51.6, 25.6, 19, 0.8], [50.4, 27.4, 15, 1.1],
    [43.2, 12.9, 31, 0.7], [42.6, 14.9, 24, 0.9], [45, 12.6, 14, 1], [39.6, 17.3, 12, 1.2],
    [35.3, 33.4, 41, 0.75], [33.1, 34.9, 15, 0.8], [32.4, 31.2, 15, 0.8], [36.2, 36.1, 14, 0.9],
    [37.6, 44.6, 31, 0.9], [30.9, 46.2, 26, 0.9], [33.9, 45, 22, 1], [41.4, 41.9, 10, 0.8], [29.2, 41.3, 10, 0.6],
    [58.6, 24.4, 12, 1.1], [48.4, 29.4, 9, 0.8], [47.6, 12.6, 9, 1.4], [30.4, 31.4, 9, 0.9], [34.6, 36.5, 9, 0.9], [36.4, 46.4, 14, 1.1], [31.6, 42, 8, 1.5],
  ];
  const out = levels.map(() => []);
  for (const [lon, lat, n, spread] of centers)
    for (let i = 0; i < n; i++) {
      const far = Math.sqrt(-2 * Math.log(1 - next() * 0.97)) * spread * 0.55,
        turn = next() * Math.PI * 2;
      const roll = next() + far * 0.28;
      out[roll < 0.55 ? 0 : roll < 0.95 ? 1 : 2].push(
        project(lon + Math.cos(turn) * far, lat + Math.sin(turn) * far * 0.8),
      );
    }
  return out;
}
const along = (points, t) => {
  const reach = [0];
  for (let i = 1; i < points.length; i++)
    reach[i] = reach[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  const at = t * reach.at(-1),
    i = Math.max(1, reach.findIndex((r) => r >= at)),
    f = (at - reach[i - 1]) / (reach[i] - reach[i - 1]);
  const [a, b] = [points[i - 1], points[i]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI + 90];
};
const routes = lanes.map((lane) => lane.map(([lon, lat]) => project(lon, lat)));
const FLEET = [6, 7, 3, 2, 3, 2, 3]; // ships on each lane
const flights = [
  [[49, 24.6], [60, 28.2]], [[58.6, 23.4], [50.2, 30]], [[47, 13.9], [38, 18.6]], [[38.5, 12.4], [47, 17.4]],
  [[27, 36.2], [38, 32]], [[36.6, 37.6], [29.6, 30.6]], [[27, 44.9], [41, 42.9]], [[40.4, 46.6], [30.6, 41.6]],
].map((ends) => ends.map(([lon, lat]) => project(lon, lat)));
const SHIP = "M0-8 3.2-3V6.5H-3.2V-3Z";
const PLANE = "M0-9 1.5-2.5 8.5 2V3.7L1.5 2V6L3.7 8.2V9.2L0 8.2-3.7 9.2V8.2L-1.5 6V2L-8.5 3.7V2L-1.5-2.5Z";

// Draws every layer once. Returns hooks to keep labels one size and move traffic.
export function initMapLife(layer) {
  const text = (kind) => ([name, lon, lat]) => {
    const [x, y] = project(lon, lat);
    return `<g data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" class="${kind}">${kind === "city" ? '<circle r="2.4"/><text x="7" y="4">' : '<text text-anchor="middle">'}${name}</text></g>`;
  };
  const dot = ([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`;
  const ships = routes.flatMap((route, r) =>
    Array.from({ length: FLEET[r] }, (_, i) => ({ route, at: (i + 0.35) / FLEET[r], way: i % 2 ? -1 : 1, kind: "ship" })),
  );
  const planes = flights.map((route, i) => ({ route, at: (i * 0.37 + 0.2) % 1, way: 1, kind: "plane" }));
  const traffic = [...ships, ...planes];
  layer.innerHTML = `<g class="zones">${zones.map(([lon, lat, wide]) => { const [x, y] = project(lon, lat); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${((wide / 104) * WORLD.w).toFixed(1)}"/>`; }).join("")}</g>
<g class="lanes">${routes.map((r) => `<path d="M${r.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}"/>`).join("")}</g>
<g class="activity">${activity().map((points, i) => `<path data-level="${i}" d="${points.map(dot).join("")}"/>`).join("")}</g>
<g class="traffic">${traffic.map((t) => `<g class="${t.kind}"><path d="${t.kind === "ship" ? SHIP : PLANE}"/></g>`).join("")}</g>
<g class="names">${countries.map(text("country")).join("")}${seas.map(text("sea")).join("")}${cities.map(text("city")).join("")}</g>`;
  const names = [...layer.querySelector(".names").children],
    marks = [...layer.querySelector(".traffic").children];
  const dots = layer.querySelector(".activity");
  let k = 1;
  function place() {
    traffic.forEach((t, i) => {
      const [x, y, turn] = along(t.route, t.way > 0 ? t.at : 1 - t.at);
      marks[i].setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(4)}) rotate(${(turn + (t.way < 0 ? 180 : 0)).toFixed(1)})`);
    });
  }
  return {
    size(next) {
      k = next;
      dots.style.setProperty("--k", k);
      for (const g of names) g.setAttribute("transform", `translate(${g.dataset.x} ${g.dataset.y}) scale(${k})`);
      place();
    },
    // Hide a place name while a story marker sits on top of it.
    clear(points, k) {
      for (const g of names) {
        const { x, y } = g.dataset;
        g.classList.toggle("covered", points.some((p) => Math.abs(p.y - y) < 21 * k && p.x - x > -24 * k && p.x - x < 62 * k));
      }
    },
    move(ms) {
      for (const t of traffic) t.at = (t.at + ms / (t.kind === "ship" ? 190000 : 60000)) % 1;
      place();
    },
  };
}
