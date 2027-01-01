import { sum, group, pct, money, ratio } from "./core.js";
const blue = "#2460de",
  teal = "#058273",
  orange = "#be541b";
export function line(r) {
  const xs = r.rows.filter((x) => x.expected);
  const labels = Array.from({ length: 14 }, (_, i) => i + 6);
  const counts = labels.map((h) =>
    xs.filter((x) => +x.event_at.slice(11, 13) === h),
  );
  const top = Math.max(
    4,
    Math.ceil(Math.max(...counts.map((a) => a.length)) / 4) * 4,
  );
  const y = (v) => 139 - (110 * v) / top,
    x = (i) => 32 + i * 25;
  const path = (f) =>
    counts.map((a, i) => (i ? "L" : "M") + x(i) + " " + y(f(a))).join(" ");
  const source = path((a) => a.length),
    matched = path((a) => sum(a, "present"));
  return `<div class="legend"><i></i>Source events<i class="green"></i>Matched IDs</div><svg viewBox="0 0 380 170" role="img" aria-label="Hourly source and matched event counts in UTC"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#528bfd" stop-opacity=".29"/><stop offset="1" stop-color="#528bfd" stop-opacity=".02"/></linearGradient></defs>
 ${[0, 1, 2, 3, 4].map((i) => `<path d="M32 ${y((top * i) / 4)}h325" stroke="#dbe4ed" stroke-dasharray="3 3"/><text x="23" y="${y((top * i) / 4) + 4}" text-anchor="end">${(top * i) / 4}</text>`).join("")}
 <path d="${source} L357 139H32Z" fill="url(#fill)"/><path d="${source}" fill="none" stroke="${blue}" stroke-width="2.5"/><path d="${matched}" fill="none" stroke="${teal}" stroke-width="2" stroke-dasharray="5 3"/>
 ${counts.map((a, i) => `<g><circle cx="${x(i)}" cy="${y(a.length)}" r="3" fill="${blue}" stroke="white"/><rect x="${x(i) - 12}" width="24" height="145" fill="transparent"><title>${i + 6}:00 UTC · ${a.length} expected · ${sum(a, "present")} matched</title></rect>${i % 3 === 0 ? `<text x="${x(i)}" y="160" text-anchor="middle">${String(i + 6).padStart(2, "0")}:00</text>` : ""}</g>`).join("")}</svg>`;
}
export const polygons = [
  "25,32 56,15 100,20 129,8 134,44 117,66 68,62 54,74 32,64",
  "129,8 191,19 216,11 239,23 223,67 180,73 149,62 117,66 134,44",
  "239,23 268,27 289,15 348,38 340,58 306,72 270,61 223,67",
  "32,64 54,74 68,62 117,66 142,88 131,127 93,121 67,132 38,112 18,99",
  "117,66 149,62 180,73 223,67 239,87 219,118 182,129 148,120 131,127 142,88",
  "223,67 270,61 306,72 340,58 363,92 345,109 316,110 270,132 219,118 239,87",
  "67,132 93,121 131,127 148,120 157,161 119,180 92,166 48,162",
  "148,120 182,129 219,118 270,132 246,173 191,183 157,161",
  "270,132 316,110 345,109 354,122 323,146 307,175 275,162 246,173",
];
export const pos = [
  [79, 43],
  [180, 44],
  [282, 44],
  [81, 96],
  [184, 97],
  [289, 92],
  [107, 147],
  [201, 152],
  [294, 142],
];
export function mapView(r) {
  return `<div class="legend">Slot gap <i class="green"></i>0<i></i>1–4<i class="amber"></i>5+</div><svg viewBox="0 0 380 192" role="img" aria-label="Fictional network, north at top. Shortfall by market">
 ${polygons
   .map((p, i) => {
     const a = r.chart.find((v) => v[4] === i),
       [x, y] = pos[i],
       gap = a?.[3],
       color = !a
         ? "#e8eef4"
         : gap >= 10
           ? "#ffad73"
           : gap >= 5
             ? "#ffcfaa"
             : gap >= 3
               ? "#93bafa"
               : gap
                 ? "#cadffd"
                 : "#9de1d1";
     return `<g><title>${a ? a[0] + " · " + a[1] + " orders · " + a[2] + " slots · gap " + gap : "Filtered out"}</title><polygon points="${p}" fill="${color}" stroke="white" stroke-width="2"/>${a ? `<text x="${x}" y="${y - 3}" text-anchor="middle" style="fill:#112945;font-weight:600">${a[0]}</text><text x="${x}" y="${y + 11}" text-anchor="middle" style="fill:#112945;font-weight:750">${gap}</text>` : ""}</g>`;
   })
   .join("")}</svg>`;
}
export function timeline(r, id, mini = false) {
  const row =
    r.rows.find((x) => x.id === id) || r.rows.find((x) => x.issue) || r.rows[0];
  const events = r.tables.receipts
    .filter((e) => e.id === row.id)
    .sort((a, b) => a.received.localeCompare(b.received));
  return `<div class="timeline ${mini ? "mini" : ""}">${mini ? "" : `<p><b>${row.id}</b> · Receipt order · UTC</p>`}${events.map((e) => `<div class="event ${e.reason === "RETRY" ? "warn" : e.state === "Delivered" ? "ok" : ""}"><time>${e.received.slice(11, 16)}</time><b>${e.state}</b><span>${e.reason === "RETRY" ? "Replay" : e.sender}</span>${mini ? "" : `<small>${e.code} · event ${e.happened.slice(11, 16)} ${e.reason}</small>`}</div>`).join("")}</div>`;
}
export function bars(xs, fmt = String) {
  const max = Math.max(1, ...xs.map((x) => Math.abs(x[1])));
  return `<div class="bars">${xs.map(([k, v]) => `<div title="${k} · ${fmt(v)}"><span>${k}</span><div><i style="width:${(100 * Math.abs(v)) / max}%;background:${v < 0 ? orange : blue}"></i></div><b>${fmt(v)}</b></div>`).join("")}</div>`;
}
export function waterfall(xs, fmt = String) {
  let total = 0,
    lo = 0,
    hi = 0;
  const parts = xs.map(([k, v], i) => {
    const a = i === xs.length - 1 ? 0 : total;
    total = a + v;
    lo = Math.min(lo, total);
    hi = Math.max(hi, total);
    return [k, v, Math.min(a, total)];
  });
  const size = hi - lo || 1;
  return `<div class="bars">${parts.map(([k, v, a], i) => `<div><span>${k}</span><div><i style="margin-left:${(100 * (a - lo)) / size}%;width:${(100 * Math.abs(v)) / size}%;background:${i === parts.length - 1 ? teal : v < 0 ? orange : blue}"></i></div><b>${fmt(v)}</b></div>`).join("")}</div>`;
}
export function preview(k, r) {
  if (k === "pipeline") return line(r);
  if (k === "webhook") return timeline(r, null, true);
  if (k === "capacity") return mapView(r);
  return k === "risk" ? bars(r.chart) : waterfall(r.bridge, money);
}
