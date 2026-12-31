export const vendors = ["Kiteway", "Juniper Run", "Ochre Post"],
  feeds = ["Orders", "Dispatch", "Payments"],
  regions = ["North", "Central", "South"];
export const sum = (xs, k) =>
  xs.reduce((a, x) => a + (typeof k === "function" ? k(x) : x[k]), 0);
export const group = (xs, k) =>
  Object.entries(
    Object.groupBy(xs, (x) => (typeof k === "function" ? k(x) : x[k])),
  );
export const ratio = (x, y) => (y ? x / y : 0);
export const pad = (n) => String(n).padStart(2, "0");
export const stamp = (date, m) =>
  new Date(Date.parse(date + "T00:00Z") + 60000 * m).toISOString();
export const pct = (x) => (100 * x).toFixed(1) + "%";
export const money = (x) =>
  (x < 0 ? "−" : "") +
  "$" +
  (Math.abs(x) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const any = "All";
export function ledger(d) {
  return d.rows.map(([day, z, m, s, v, sku, miles], i) => ({
    id: "O-" + String(i + 1).padStart(6, "0"),
    day,
    date: d.dates[day],
    market: d.markets[z],
    z,
    region: regions[Math.floor(z / 3)],
    minute: m,
    seed: s,
    vendor: vendors[v],
    sku,
    miles,
    feed: feeds[s % 3],
  }));
}
// Independent deterministic draws per phenomenon, stable through filtering and sorting.
export function draw(x, k = 1) {
  let n = (x.seed + Math.imul(k, 2654435761)) | 0;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export const scoped = (xs, c) =>
  xs.filter(
    (x) =>
      (!c.region || c.region === any || c.region === x.region) &&
      (!c.vendor || c.vendor === any || c.vendor === x.vendor) &&
      (!c.start || x.date >= c.start) &&
      (!c.end || x.date <= c.end),
  );
export const pick = (key, label, options, value = options[0]) => ({
  key,
  label,
  options,
  value,
});
export const range = (
  key,
  label,
  value,
  max = 100,
  unit = "%",
  min = 0,
  step = 1,
) => ({ key, label, value, min, max, unit, step });
export const area = pick("region", "Region", [any, ...regions]),
  vendor = pick("vendor", "Vendor", [any, ...vendors]);
export const period = [
  { key: "start", label: "From", value: "2025-12-01", date: true },
  { key: "end", label: "Through", value: "2025-12-28", date: true },
];
export const defaults = (spec) =>
  Object.fromEntries(spec.controls.map((x) => [x.key, x.value]));
