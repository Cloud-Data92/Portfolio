// The map: land, borders, aircraft, ships, event markers and signals, drawn on one canvas.
export const COLOR = { al: "#4da3ff", no: "#ff4b4e", ne: "#d9bd62", civ: "#9fb0bd", st: "#ff7043", ir: "#ffd54a", bl: "#c9d3db", si: "#f46bd0", ot: "#9ccc65", heat: "#ffe45c", quake: "#45d6c4", gps: "#b18cff" };
// Which key row an event belongs to: strikes in Iran, strikes elsewhere, explosions, sirens, or something else.
// An event as it was known at a moment: "sirens" first, and "strike" only once somebody reported one.
export const asOf = (e, q) => (q?.kind && q.kind !== e.kind ? { ...e, kind: q.kind } : e);
export const layerOf = (e) => (e.kind === "strike" ? (e.iran ? "st" : "ir") : { blast: "bl", alert: "si" }[e.kind] || "ot");
// Orange inside Iran, yellow elsewhere, pink for sirens. Filled means a strike, hollow means explosions or sirens.
export const colorOf = (e) => (e.kind === "alert" ? COLOR.si : e.kind === "other" ? COLOR.ot : e.iran ? COLOR.st : COLOR.ir);
const SAYS = { strike: "strike", blast: "blasts heard", alert: "sirens / intercepts" };
export const VIEWS = { region: ["Region", [21.5, 39.6, 33, 62]], israel: ["Israel", [29.3, 33.9, 32.6, 37.4]], iran: ["Iran", [25, 39.9, 43.8, 62.5]], gulf: ["Gulf", [22.6, 30.6, 46.5, 59]], iraq: ["Iraq and Syria", [29.8, 37.6, 36, 48]], yemen: ["Yemen and Red Sea", [11.5, 21.5, 36, 51]] };
const TONE = { Iran: "#202a34", Israel: "#26323e", Iraq: "#1a232c", "Saudi Arabia": "#182029", Turkey: "#19222a", Syria: "#1d262f", Jordan: "#1b242d", Kuwait: "#1f2932", Qatar: "#1e2831", Bahrain: "#1f2932", "United Arab Emirates": "#1c252e", Oman: "#1a222b", Yemen: "#1c252d", Afghanistan: "#1a222a", Pakistan: "#1c242c", Turkmenistan: "#19212a", Azerbaijan: "#1c252e", Armenia: "#19222a", Georgia: "#1b242c", Egypt: "#1b242c", Lebanon: "#202a34" };
const WATER = [["Persian Gulf", 27.2, 51.2, 24], ["Strait of Hormuz", 26.35, 56.55, 110], ["Gulf of Oman", 24.7, 58.9, 30], ["Red Sea", 20.6, 38.4, 14], ["Gulf of Aden", 12.6, 47.6, 18], ["Arabian Sea", 17.5, 60.5, 14], ["Caspian Sea", 39.4, 51, 18], ["Mediterranean Sea", 33.4, 31.6, 18], ["Black Sea", 42.6, 36, 14], ["Gulf of Aqaba", 28.7, 34.75, 110], ["Lake Urmia", 37.65, 45.4, 120]];
const geo1 = (map) => map.geo.more;
const EDGE = [11.15, 45.85, 22.15, 71.85];
const FONT = '-apple-system,"SF Pro Text","Helvetica Neue",Inter,Arial,sans-serif';
const my = (a) => (Math.log(Math.tan(Math.PI / 4 + (a * Math.PI) / 360)) * 180) / Math.PI;
const iy = (y) => (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90;
const rad = Math.PI / 180;
export const km = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin(((b.la - a.la) * rad) / 2) ** 2 + Math.cos(a.la * rad) * Math.cos(b.la * rad) * Math.sin(((b.lo - a.lo) * rad) / 2) ** 2));
const heading = (a, b) => Math.atan2((b[1] - a[1]) * Math.cos(a[0] * rad), b[0] - a[0]) / rad;
const JET = [[0, -1.4], [0.22, -0.5], [1.15, 0.55], [0.3, 0.5], [0.45, 1.1], [0, 0.85], [-0.45, 1.1], [-0.3, 0.5], [-1.15, 0.55], [-0.22, -0.5]];
const LINER = [[0, -1.2], [0.16, -0.8], [0.16, -0.25], [1, 0.3], [1, 0.5], [0.16, 0.25], [0.12, 0.8], [0.4, 1.05], [0.4, 1.2], [0, 1.1], [-0.4, 1.2], [-0.4, 1.05], [-0.12, 0.8], [-0.16, 0.25], [-1, 0.5], [-1, 0.3], [-0.16, -0.25], [-0.16, -0.8]];
// Position of an aircraft at a moment, from the points it reported. Between two points a few minutes apart it moves in a
// straight line. After 25 minutes of silence it stays at its last known position, and after three hours it's gone.
export function plane(a, t) {
  const P = a.pts; if (!P.length || t < P[0][0]) return null;
  let i = P.findIndex((p) => p[0] > t); if (i < 0) i = P.length;
  const p = P[i - 1], q = P[i], r = P[i - 2] || q || p, still = { la: p[1], lo: p[2], h: a.h ?? heading(P[i - 2] ? [r[1], r[2]] : [p[1], p[2]], P[i - 2] ? [p[1], p[2]] : [r[1], r[2]]), alt: p[3], seen: p[0] };
  if (q && q[0] - p[0] <= 1500) { const f = (t - p[0]) / (q[0] - p[0] || 1); return { la: p[1] + (q[1] - p[1]) * f, lo: p[2] + (q[2] - p[2]) * f, h: heading([p[1], p[2]], [q[1], q[2]]), alt: Math.round(p[3] + (q[3] - p[3]) * f), seen: t }; }
  return t - p[0] > 10800 ? null : { ...still, lost: t - p[0] > (a.gone ? 240 : 1500) };
}
const trail = (a, t, back) => { const out = []; for (let s = back; s >= 0; s -= 150) { const p = plane(a, t - s); if (p) out.push([p.la, p.lo]); } return out; };

// Roads, built-up areas and sea depth. Each layer is built once as a shape and then only moved and scaled, so it stays quick.
export function unpack(d) {
  const draw = (lines, close, from = 0) => { const p = new Path2D(); for (const l of lines) { let x = l[from], y = l[from + 1]; p.moveTo(x / 1000, -my(y / 1000)); for (let i = from + 2; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; p.lineTo(x / 1000, -my(y / 1000)); } if (close) p.closePath(); } return p; };
  return { roads: d.roads.map((r) => draw(r)), deep: d.deep.map((r) => draw(r, true)), urban: [draw(d.urban.filter((u) => u[0] <= 60), true, 1), draw(d.urban.filter((u) => u[0] > 60), true, 1)], airports: d.airports, ports: d.ports };
}

export class WorldMap {
  constructor(canvas, geo, data, state) {
    Object.assign(this, { cv: canvas, g: canvas.getContext("2d"), geo, data, T: data.now, sel: null, hide: new Set(), pad: () => [0, 0, 0, 0], c: [25, 47], z: 20, hits: [], box: VIEWS.region[1], ...state });
    if (!this.still) { new ResizeObserver(() => this.size()).observe(canvas); this.input(); }
    this.size();
  }
  size() {
    const W = this.width || this.cv.clientWidth, H = this.height || this.cv.clientHeight, R = this.width ? 2 : Math.min(2, devicePixelRatio || 1);
    if (!W || !H) return;
    Object.assign(this, { W, H, R }); this.cv.width = W * R; this.cv.height = H * R;
    if (!this.moved) [this.c, this.z] = this.fit(this.box);
    this.draw();
  }
  fit([s, n, w, e]) {
    const [t, r, b, l] = this.pad(), z = Math.min((this.W - l - r) / (e - w), (this.H - t - b) / (my(n) - my(s)));
    return [[iy((my(s) + my(n)) / 2 + (t - b) / 2 / z), (w + e) / 2 + (r - l) / 2 / z], z];
  }
  fly(box, ms = 1100) {
    this.box = box; this.moved = false; cancelAnimationFrame(this.raf);
    const [c, z] = this.fit(box), c0 = this.c, z0 = this.z, start = performance.now();
    if (!ms || matchMedia("(prefers-reduced-motion: reduce)").matches) { this.c = c; this.z = z; return this.draw(); }
    const step = (now) => {
      const k = Math.min(1, (now - start) / ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
      this.z = z0 * (z / z0) ** e; this.c = [iy(my(c0[0]) + (my(c[0]) - my(c0[0])) * e), c0[1] + (c[1] - c0[1]) * e];
      this.draw(); if (k < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  near(o, d = 3.4) { this.fly([o.la - d * 0.62, o.la + d * 0.62, o.lo - d, o.lo + d]); }
  zoom(f, x = this.W / 2, y = this.H / 2) {
    const la = my(this.c[0]) - (y - this.H / 2) / this.z, lo = this.c[1] + (x - this.W / 2) / this.z;
    this.z = Math.min(420, this.z * f); this.moved = true;
    this.c = [iy(la + (y - this.H / 2) / this.z), lo - (x - this.W / 2) / this.z]; this.draw();
  }
  // Keep the map in view, but let its edges slide under the panels so everything stays reachable.
  hold() {
    const { W, H } = this, [s, n, w, e] = EDGE, [t, r, b, l] = this.pad();
    this.z = Math.max(this.z, (W - l - r) / (e - w), (H - t - b) / (my(n) - my(s)));
    const { z } = this, mid = (low, high) => (low > high ? () => (low + high) / 2 : (v) => Math.min(high, Math.max(low, v)));
    this.c = [iy(mid(my(s) + (H / 2 - b) / z, my(n) - (H / 2 - t) / z)(my(this.c[0]))), mid(w + (W / 2 - l) / z, e - (W / 2 - r) / z)(this.c[1])];
  }
  xy(la, lo) { return [(lo - this.c[1]) * this.z + this.W / 2, (my(this.c[0]) - my(la)) * this.z + this.H / 2]; }
  at(x, y) { return this.hits.map((h) => [Math.hypot(h[0] - x, h[1] - y) - h[2], h]).filter((h) => h[0] < 7).sort((a, b) => a[0] - b[0])[0]?.[1]; }
  input() {
    const cv = this.cv, P = new Map(); let gone = 0, gap = 0;
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.offsetX, e.offsetY]); gone = gap = 0; cancelAnimationFrame(this.raf); };
    cv.onpointermove = (e) => {
      const p = P.get(e.pointerId);
      if (!p) { cv.style.cursor = this.at(e.offsetX, e.offsetY) ? "pointer" : "grab"; return; }
      const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; gone += Math.abs(dx) + Math.abs(dy); P.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (P.size === 1) { if (gone < 5) return; this.moved = true; this.onmove?.(); this.c = [iy(my(this.c[0]) + dy / this.z), this.c[1] - dx / this.z]; this.draw(); }
      else { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; }
    };
    cv.onpointerup = cv.onpointercancel = (e) => { P.delete(e.pointerId); gap = 0; if (gone < 8 && e.type === "pointerup") { const h = this.at(e.offsetX, e.offsetY); if (h) this.onpick?.(h[3], h[4]); } };
    // On the page, plain scrolling keeps scrolling the page. Hold Control or Command to zoom. Full screen zooms freely.
    cv.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey && !this.free) return; e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.offsetX, e.offsetY); }, { passive: false });
  }
  path(rings, close) { const g = this.g, { W, H } = this; g.beginPath(); for (const r of rings) { if (!close) { const [a, b] = [this.xy(r[0][1], r[0][0]), this.xy(r.at(-1)[1], r.at(-1)[0])]; if (Math.max(a[0], b[0]) < -80 || Math.min(a[0], b[0]) > W + 80 || Math.max(a[1], b[1]) < -80 || Math.min(a[1], b[1]) > H + 80) continue; } for (let i = 0; i < r.length; i++) { const [x, y] = this.xy(r[i][1], r[i][0]); i ? g.lineTo(x, y) : g.moveTo(x, y); } if (close) g.closePath(); } }
  // The land only changes when the view does, so it is kept as a picture between frames.
  land() {
    const key = [this.W, this.H, this.R, this.z, ...this.c].join();
    if (key === this.key) return this.g.drawImage(this.base, 0, 0, this.W, this.H);
    const { g, geo, W, H, z } = this;
    g.fillStyle = "#070d14"; g.fillRect(0, 0, W, H); g.lineJoin = "round";
    if (geo.more) { g.fillStyle = "#0b1722"; g.fillRect(0, 0, W, H); g.save(); g.setTransform(this.R * z, 0, 0, this.R * z, this.R * (W / 2 - this.c[1] * z), this.R * (H / 2 + my(this.c[0]) * z)); geo.more.deep.forEach((d, i) => { g.fillStyle = ["#081019", "#050a10"][i]; g.fill(d, "evenodd"); }); g.restore(); } // shallow, past 200 m, past 1,000 m
    // Lighter water near the coast, so the shoreline reads at a glance.
    for (const [w, c] of [[z > 55 ? 26 : 13, "#0d1b28"], [z > 55 ? 12 : 6, "#102331"]]) { g.lineWidth = w; g.strokeStyle = c; for (const l of geo.land) { this.path(l.r, true); g.stroke(); } }
    // Neighbors get slightly different shades, so borders show without bright lines.
    for (const l of geo.land) { this.path(l.r, true); g.fillStyle = TONE[l.n] || "#171f27"; g.fill("evenodd"); }
    const more = geo.more, layer = (fn) => { g.save(); g.setTransform(this.R * z, 0, 0, this.R * z, this.R * (W / 2 - this.c[1] * z), this.R * (H / 2 + my(this.c[0]) * z)); fn((shape, px, c) => { g.lineWidth = px / z; g.strokeStyle = c; g.stroke(shape); }, (shape, c) => { g.fillStyle = c; g.fill(shape, "evenodd"); }); g.restore(); };
    if (more) layer((line, area) => {
      const up = Math.min(1, Math.max(0, (z - 18) / 60)), h = (v) => Math.round(v).toString(16).padStart(2, "0");
      area(more.urban[0], "#7d90a0" + h(70 + up * 50)); if (z > 32) area(more.urban[1], "#7d90a0" + h(55 + up * 50));
      if (z > 75) line(more.roads[2], 0.7, "#57697799"); if (z > 34) line(more.roads[1], 0.6 + up * 0.5, "#5f7383" + h(90 + up * 90)); line(more.roads[0], 0.7 + up * 0.8, "#7b8f9f" + h(75 + up * 110));
    });
    const near = Math.min(1, Math.max(0, (z - 25) / 45)), hex = (v) => Math.round(v).toString(16).padStart(2, "0");
    g.lineWidth = 0.8 + near * 0.3; g.strokeStyle = "#5b7285" + hex(70 + near * 75); this.path(geo.admin); g.stroke();
    g.strokeStyle = "#3f86ad" + hex(110 + near * 80); g.lineWidth = 0.9 + near * 0.6; this.path(geo.rivers); g.stroke();
    this.path(geo.lakes, true); g.fillStyle = "#0b1a26"; g.fill(); g.strokeStyle = "#35627d"; g.lineWidth = 0.9; g.stroke();
    for (const l of geo.land) { const k = l.n === "Iran" || l.n === "Israel"; g.strokeStyle = k ? "#8ba0b1" : "#5a6d7c"; g.lineWidth = k ? 1.5 : 1; this.path(l.r, true); g.stroke(); }
    // Every known city gets a dot. Names are added later, where there is room.
    for (const c of geo.cities) { if (c[3] > (z > 130 ? 10 : z > 55 ? 8 : z > 30 ? 7 : 4)) continue; const [x, y] = this.xy(c[1], c[2]), r = c[3] < 3 ? 1.9 : c[3] < 6 ? 1.5 : 1.1; if (x < 0 || y < 0 || x > W || y > H) continue; g.fillStyle = c[3] < 6 ? "#9fb1be" : "#6c7f8d"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    const st = z > 150 ? 1 : z > 55 ? 2 : 5; g.strokeStyle = "#8fa3b312"; g.fillStyle = "#5d6e7c"; g.font = `11px ${FONT}`; g.beginPath();
    for (let o = 20; o < 74; o += st) { const [x] = this.xy(30, o); if (x > 0 && x < W) { g.moveTo(x, 0); g.lineTo(x, H); } }
    for (let a = 10; a < 48; a += st) { const [, y] = this.xy(a, 40); if (y > 0 && y < H) { g.moveTo(0, y); g.lineTo(W, y); } } g.stroke();
const [L, B] = this.xy(EDGE[0], EDGE[2]), [Rt, Tp] = this.xy(EDGE[1], EDGE[3]), bg = "#070b10"; // fade out where the map data ends
    for (const [x0, y0, x1, y1, box] of [[L, 0, L + 60, 0, [0, 0, L + 60, H]], [Rt, 0, Rt - 60, 0, [Rt - 60, 0, W - Rt + 60, H]], [0, Tp, 0, Tp + 60, [0, 0, W, Tp + 60]], [0, B, 0, B - 60, [0, B - 60, W, H - B + 60]]]) { if (box[2] <= 60 && box[0] === 0 || box[2] <= 60 && box[0] > 0 || box[3] <= 60) continue; const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, bg); f.addColorStop(1, bg + "00"); g.fillStyle = f; g.fillRect(...box); }
    if (!this.still) { this.base ||= document.createElement("canvas"); this.base.width = W * this.R; this.base.height = H * this.R; this.base.getContext("2d").drawImage(this.cv, 0, 0); this.key = key; }
  }
  // Distance, top left. Measured at the middle of the view.
  ruler() {
    const g = this.g, lat = this.c[0], one = this.xy(lat, 45)[0], mile = (this.xy(lat, 46)[0] - one) / (69.17 * Math.cos((lat * Math.PI) / 180)), n = [500, 250, 200, 100, 50, 25, 10, 5].find((m) => m * mile < 130) || 5, w = n * mile, x = 14, y = 14;
    g.save(); g.fillStyle = "#0a0e13cc"; g.fillRect(x - 6, y - 7, Math.max(w, 92) + 12, 32); g.strokeStyle = "#b6c3ce"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y - 2); g.lineTo(x, y + 3); g.lineTo(x + w, y + 3); g.lineTo(x + w, y - 2); g.stroke();
    g.fillStyle = "#b6c3ce"; g.textAlign = "left"; g.textBaseline = "middle"; g.font = `400 12px ${FONT}`; g.fillText(`${n} mi, ${Math.round(n * 1.609)} km`, x, y + 14); g.restore();
  }
  shape(S, x, y, h, s, c, hollow) {
    const g = this.g; g.save(); g.translate(x, y); g.rotate((h || 0) * rad); g.beginPath(); S.forEach((p, i) => (i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s))); g.closePath();
    if (hollow) { g.setLineDash([3, 2]); g.strokeStyle = c; g.lineWidth = 1.2; g.stroke(); } else { g.strokeStyle = "#05080b"; g.lineWidth = 2; g.stroke(); g.fillStyle = c; g.fill(); } g.restore();
  }
  free4(b) { if (this.used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) return false; this.used.push(b); return true; }
  tag(x, y, a, b, c, o, force) {
    const g = this.g; g.font = `650 12.5px ${FONT}`; let w = g.measureText(a).width; g.font = `400 12px ${FONT}`; if (b) w = Math.max(w, g.measureText(b).width);
    w += 12; const h = b ? 34 : 20;
    const S = [[o + 5, -h / 2], [-o - 5 - w, -h / 2], [-w / 2, -o - h - 5], [-w / 2, o + 5], [o + 3, -o - h], [o + 3, o], [-o - w - 3, o], [-o - w - 3, -o - h], [o + 30, -o - h - 24], [o + 30, o + 24], [-o - w - 30, o + 24], [-o - w - 30, -o - h - 24]];
    const inside = ([dx, dy]) => x + dx > 3 && x + dx + w < this.W - 3 && y + dy > 3 && y + dy + h < this.H - 3;
    let i = S.findIndex((d) => inside(d) && this.free4([x + d[0], y + d[1], x + d[0] + w, y + d[1] + h]));
    if (i < 0) { if (!force) return; i = Math.max(0, S.findIndex(inside)); }
    const [dx, dy] = S[i], X = x + dx, Y = y + dy;
    if (i > 7) { g.strokeStyle = c + "99"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(dx > 0 ? X : X + w, Y + h / 2); g.stroke(); }
    g.fillStyle = "#0a0e13e6"; g.fillRect(X, Y, w, h); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = c; g.font = `650 12.5px ${FONT}`; g.fillText(a, X + 6, Y + 14);
    if (b) { g.fillStyle = "#b6c3ce"; g.font = `400 12px ${FONT}`; g.fillText(b, X + 6, Y + 28); }
  }
  mark(x, y, e, q) {
    const g = this.g, c = colorOf(asOf(e, q)), solid = asOf(e, q).kind === "strike" || (e.kind === "other" && !q.change), r = 5 + Math.min(8, Math.sqrt(q.sources) * 2.2), age = this.T - q.posts.at(-1).t;
    if (solid) { const h = g.createRadialGradient(x, y, 0, x, y, r * 3.2); h.addColorStop(0, c + "66"); h.addColorStop(1, c + "00"); g.fillStyle = h; g.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4); }
    if (age < 420 && !this.still) { const k = age / 420; g.globalAlpha = 1 - k; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + 6 + k * 34, 0, 7); g.stroke(); g.globalAlpha = 1; }
    g.strokeStyle = g.fillStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - r * 0.66); g.lineTo(x + r * 0.66, y); g.lineTo(x, y + r * 0.66); g.lineTo(x - r * 0.66, y); g.closePath(); solid ? g.fill() : g.stroke();
    const b = r + 4, t = b * 0.5; g.lineWidth = 1.5; g.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + i * b, y + j * (b - t)); g.lineTo(x + i * b, y + j * b); g.lineTo(x + i * (b - t), y + j * b); } g.stroke(); return b;
  }
  draw() {
    if (!this.W) return;
    this.hold();
    const { g, W, H, z, T, data, hide } = this, on = (k) => !hide.has(k); g.setTransform(this.R, 0, 0, this.R, 0, 0); this.hits = []; this.used = this.blocked ? this.blocked() : []; if (!this.still) this.used.push([0, 0, 155, 44]);
    this.land();
    const big = Math.min(1.45, Math.max(0.85, Math.sqrt(z / 26))), out = (x, y, m = 12) => x < -m || x > W + m || y < -m || y > H + m;
    if (on("sf")) { // the latest wave stays bright, and earlier ones from the last three hours stay as faint dots
      const W3 = data.sirens.filter((s) => s.t <= T && s.end > T - 10800), last = Math.max(0, ...W3.map((s) => Math.min(T, s.end))), near = z > 60;
      for (const now of [false, true]) for (const s of W3.filter((s) => s.end >= last - 1200 === now)) { g.fillStyle = COLOR.si; for (const p of s.pts) { const [x, y] = this.xy(...p); if (x < -9 || x > W + 9 || y < -9 || y > H + 9) continue; if (now) { g.globalAlpha = 0.2; g.beginPath(); g.arc(x, y, near ? 9 : 5, 0, 7); g.fill(); } g.globalAlpha = now ? 0.9 : 0.28; g.beginPath(); g.arc(x, y, now ? (near ? 2.6 : 1.6) : near ? 2 : 1.2, 0, 7); g.fill(); } }
      g.globalAlpha = 1;
    }
    if (on("heat") && T >= data.heat.pass) for (const p of data.heat.pts) { const [x, y] = this.xy(...p); g.fillStyle = COLOR.heat; g.fillRect(x - 3, y - 3, 6, 6); }
    if (on("quakes")) for (const [la, lo, m, t] of data.quakes) { if (T < t) continue; const [x, y] = this.xy(la, lo); if (out(x, y)) continue; g.strokeStyle = COLOR.quake; g.lineWidth = 1.6; g.beginPath(); [[-10, 0], [-5, 0], [-2, -8], [3, 8], [5, 0], [10, 0]].forEach((p, i) => (i ? g.lineTo(x + p[0], y + p[1]) : g.moveTo(x + p[0], y + p[1]))); g.stroke(); this.tag(x, y, "M" + m.toFixed(1), "", COLOR.quake, 9); }
    const air = data.ac.map((a) => [a, plane(a, T)]).filter(([a, p]) => p && on((a.mil ? "m" : "c") + a.s) && (!p.lost || on("lost"))).sort(([a], [b]) => a.mil - b.mil), labels = [];
    for (const [a, p] of air) {
      const me = this.sel?.ac === a, c = a.s === "ne" && !a.mil ? COLOR.civ : COLOR[a.s]; if (!on("trails") && !me) continue;
      const P = trail(a, T, me ? 7200 : a.mil ? 2700 : 1500).map((q) => this.xy(...q)); if (P.length < 2 || P.every(([x, y]) => out(x, y))) continue;
      for (let i = 1; i < P.length; i++) { g.globalAlpha = (me ? 1 : a.mil ? 0.8 : 0.45) * (i / P.length) * (p.lost ? 0.5 : 1); g.strokeStyle = c; g.lineWidth = me || a.mil ? 2 : 1.2; g.beginPath(); g.moveTo(...P[i - 1]); g.lineTo(...P[i]); g.stroke(); } g.globalAlpha = 1;
    }
    for (const [a, p] of air) {
      const [x, y] = this.xy(p.la, p.lo); if (out(x, y)) continue; const c = a.s === "ne" && !a.mil ? COLOR.civ : COLOR[a.s], s = (a.mil ? 9 : 5.8) * big, me = this.sel?.ac === a;
      if (on("gps") && !p.lost && a.gps) { g.strokeStyle = COLOR.gps; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, s + 5, 0, 7); g.stroke(); }
      if (a.mil && a.s === "no") { g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, s + 7, 0, 7); g.stroke(); }
      g.globalAlpha = p.lost ? 0.75 : 1; this.shape(a.mil ? JET : LINER, x, y, p.h, s, c, p.lost); g.globalAlpha = 1; this.hits.push([x, y, s + 3, "ac", a]);
      if (me) { g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, s + 11, 0, 7); g.stroke(); }
      if (me || (a.mil && (!this.still || this.width))) labels.push([x, y, a, p, c, s, me]);
    }
    if (data.recorded && !this.still) { g.font = `600 12px ${FONT}`; g.textAlign = "right"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffd59acc"; g.fillText(`Real recording, ${data.recorded}, ${this.time(T)} ET`, W - 10, H - 10); } // part of the picture, so a screenshot says it too
    const ev = []; for (const e of data.events) { const q = this.known(e, T); if (!q.posts.length || !on(layerOf(asOf(e, q)))) continue; const [x, y] = this.xy(e.la, e.lo); if (out(x, y, 30)) continue; ev.push([e, q, x, y]); }
    if (this.sel && this.around) { const o = this.sel.ev || plane(this.sel.ac, T); if (o) { const [x, y] = this.xy(o.la, o.lo); g.setLineDash([5, 4]); g.strokeStyle = "#c9d6e099"; g.lineWidth = 1.2; for (const r of this.around(this.sel)) { const [u, v] = this.xy(r.la, r.lo); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); } g.setLineDash([]); } }
    for (const m of ev) { const b = this.mark(m[2], m[3], m[0], m[1]); m.push(b); this.used.push([m[2] - b, m[3] - b, m[2] + b, m[3] + b]); this.hits.push([m[2], m[3], b + 3, "ev", m[0]]); if (this.sel?.ev === m[0]) { g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(m[2], m[3], b + 7, 0, 7); g.stroke(); } }
    const tagPlane = ([x, y, a, p, c, s, me]) => this.tag(x, y, a.n, p.lost ? "last seen " + this.time(p.seen) : `${a.type || a.from || ""}${p.alt ? ", " + p.alt.toLocaleString() + " ft" : ""}`, c, s + (a.s === "no" ? 8 : 3), me);
    labels.filter((l) => l[6]).forEach(tagPlane);
    for (const [e, q, x, y, b] of ev.sort((a, c) => (this.sel?.ev === c[0]) - (this.sel?.ev === a[0]) || c[1].sources - a[1].sources)) this.tag(x, y, e.area, `${SAYS[asOf(e, q).kind] || e.name.charAt(0).toLowerCase() + e.name.slice(1).replace(/^ps /, "PS ")}, ${q.change ? "changed " + this.time(q.change.t) : q.news ? q.news + (q.news > 1 ? " outlets" : " outlet") : "unconfirmed"}`.replace("gPS", "GPS"), colorOf(e), b + 2, this.sel?.ev === e);
    labels.filter((l) => !l[6]).forEach(tagPlane);
    g.textBaseline = "middle"; const names = new Set(ev.map((m) => m[0].area.split(" ")[0]));
    for (const c of (this.cities ||= [...this.geo.cities].sort((a, b) => b[4] - a[4] || a[3] - b[3]))) { if (c[3] > (z > 130 ? 10 : z > 65 ? 8 : z > 45 ? 7 : z > 30 ? 5 : 3) || names.has(c[0].split(" ")[0])) continue; const [x, y] = this.xy(c[1], c[2]); if (out(x, y, -12)) continue; g.font = `${c[4] ? 600 : 400} ${c[3] < 6 ? 12 : 11.5}px ${FONT}`; const w = g.measureText(c[0]).width; if (!this.free4([x - 3, y - 8, x + w + 9, y + 8])) continue; g.fillStyle = c[4] ? "#c3d0da" : c[3] < 6 ? "#98aab7" : "#7b8d9a"; g.textAlign = "left"; g.strokeStyle = "#0d141bcc"; g.lineWidth = 3; g.strokeText(c[0], x + 6, y); g.fillText(c[0], x + 6, y); }
    if (geo1(this) && z > 42) {
      // Airports by their code, then ports. Only where there's room.
      g.textAlign = "left"; g.font = `500 11.5px ${FONT}`;
      for (const [, code, la, lo, rank] of geo1(this).airports) { if (rank > (z > 90 ? 9 : z > 60 ? 7 : 5)) continue; const [x, y] = this.xy(la, lo), w = g.measureText(code).width; if (out(x, y, -12) || x + w + 12 > W || !this.free4([x - 6, y - 7, x + w + 11, y + 7])) continue; g.strokeStyle = "#86b6d2"; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, 4, 0, 7); g.moveTo(x - 2.6, y + 2.6); g.lineTo(x + 2.6, y - 2.6); g.stroke(); g.fillStyle = "#86b6d2"; g.fillText(code, x + 8, y); }
      if (z > 70) for (const [name, la, lo] of geo1(this).ports) { const [x, y] = this.xy(la, lo), t = name + " port", w = g.measureText(t).width; if (out(x, y, -12) || x + w + 12 > W || !this.free4([x - 5, y - 7, x + w + 10, y + 7])) continue; g.fillStyle = "#6fa39b"; g.fillRect(x - 3, y - 3, 6, 6); g.fillText(t, x + 8, y); }
    }
    g.textAlign = "center"; g.letterSpacing = "1px"; g.font = `italic 400 12px ${FONT}`; // seas and straits
    for (const [n, la, lo, from] of WATER) { if (z < from) continue; const [x, y] = this.xy(la, lo), w = g.measureText(n).width; if (!out(x, y, -40) && this.free4([x - w / 2, y - 8, x + w / 2, y + 8])) { g.fillStyle = "#5f93b3"; g.fillText(n, x, y); } }
    g.letterSpacing = "0px"; if (!this.still) this.ruler();
    g.textAlign = "center"; for (const n of this.geo.names) { if (n[3] < (z > 60 ? 1 : 6)) continue; const [x, y] = this.xy(n[1], n[2]), t = n[0].toUpperCase(); g.font = `600 12px ${FONT}`; g.letterSpacing = "3px"; const w = g.measureText(t).width; if (!out(x, y, -30) && this.free4([x - w / 2, y - 9, x + w / 2, y + 9])) { g.fillStyle = "#5b6d7c"; g.fillText(t, x, y); } g.letterSpacing = "0px"; }
  }
}
