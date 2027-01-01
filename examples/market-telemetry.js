import {
  pad,
  clock,
  marketState,
  setWriter,
  marketEvents,
} from "../docs/replays.js";

import { player } from "../docs/systems.js";

export function initMarket(root) {
  const $ = (s) => root.querySelector("#m-" + s);
  const text = (id, t) => ($(id).textContent = t);
  let schedule = new Map();
  const chart = $("chart");
  chart.addEventListener("click", (e) => {
    const rect = chart.getBoundingClientRect();
    const value = (((e.clientX - rect.left) * 620) / rect.width - 48) / 558;
    replay.inspect(
      1 +
        Math.round(Math.max(0, Math.min(1, value)) * (marketEvents.length - 1)),
    );
  });
  const x = (t) => 48 + ((t - 1) * 558) / (marketEvents.length - 1);
  const y = (v) => 192 - v * 0.344;
  const path = (points) => points.map((p) => p.join(",")).join(" ");
  function render(n) {
    const { rows, accepted, queue, late, duplicates, p95 } = marketState(
      n,
      schedule,
    );
    const row = rows.at(-1);
    $("queue").dataset.pending = String(queue.length > 0);
    text("normalized", n - late - duplicates);
    text("p95", p95 + " ms");
    text("summary", "(" + duplicates + " repeated · " + late + " late)");
    text("time", clock(row.tick));
    text("writer", row.writer ? "Hold writes" : "Resume writes");
    $("writer").setAttribute("aria-pressed", String(!row.writer));
    text(
      "instruction",
      !row.writer
        ? "Writer paused · " +
            queue.length +
            " waiting. Resume to process up to two per tick."
        : queue.length
          ? "Writer draining · " +
            queue.length +
            " waiting. Advance to process the next records."
          : "Queue clear. Hold writes to simulate a backlog.",
    );
    text("received", n);
    text("persisted", accepted.length);
    text("queue", queue.length);
    text("excluded", late + duplicates);
    text("latency", row.latency + " ms");
    text("peak", "Peak " + Math.max(...rows.map((r) => r.latency)) + " ms");
    text(
      "health",
      (row.latency > 250 ? "Slow response" : "Responding") +
        " · Writer " +
        (row.writer ? "ready" : "paused"),
    );
    text("index", accepted.at(-1)?.value.toFixed(1) ?? "No writes");
    const pts = rows.map((r) => [x(r.tick), y(r.latency)]);
    // All chart and history markup comes from the fixed numeric fixtures.
    chart.innerHTML = `
  <defs><linearGradient id="latency-fill" x2="0%" y2="100%"><stop stop-color="#74d6ff" stop-opacity=".35"/><stop offset="1" stop-color="#74d6ff" stop-opacity=".02"/></linearGradient></defs>
  ${[0, 125, 250, 375, 500].map((v) => `<text x="34" y="${y(v) + 5}" text-anchor="end">${v}</text><path d="M48 ${y(v)}H606" stroke="${v === 250 ? "#c79861" : "#29445b"}" stroke-dasharray="${v === 250 ? "5 5" : "0"}"/>`).join("")}
  ${[1, 6, 12, 18, 24, 30, 36].map((t) => `<text x="${x(t)}" y="219" text-anchor="middle">${pad(t)}</text>`).join("")}
  <polygon points="48,192 ${path(pts)} ${x(n)},192" fill="url(#latency-fill)"/>
  <polyline points="${path(pts)}" fill="none" stroke="#7cdfff" stroke-width="3" stroke-linejoin="round"/>
  <path d="M${x(n)} 10V192" stroke="#b5deeb" stroke-dasharray="3 4"/>
  ${rows.map((r) => `<circle cx="${x(r.tick)}" cy="${y(r.latency)}" r="${r.tick === n ? 6 : 3.5}" fill="${r.latency > 250 ? "#ffcd82" : "#8deaff"}"><title>Receipt ${r.tick} · ${r.latency} ms</title></circle>`).join("")}`;
    chart.setAttribute(
      "aria-label",
      "API response time by receipt, " +
        n +
        " of 36. Latest " +
        row.latency +
        " milliseconds. Dashed line marks 250 milliseconds.",
    );
    const trend = accepted.map((r) => [x(r.tick), 54 - (r.value - 100) * 15]);
    $("trend").innerHTML = !trend.length
      ? ""
      : `<polyline points="${path(trend)}" fill="none" stroke="#70e2bd" stroke-width="3"/><circle cx="${trend.at(-1)[0]}" cy="${trend.at(-1)[1]}" r="4" fill="#70e2bd"/>`;
    text("badge", row.status);
    $("badge").dataset.outcome = row.status;
    const reason = {
      Stored:
        "Written in arrival order. The stored index includes this sample.",
      Duplicate: "This ID was already received. No second write was queued.",
      Late: "Four seconds old at receipt. Held outside the two-second window.",
      Queued: row.writer
        ? "Older records were written first. This sample is waiting."
        : "Writer paused. The API still accepts new records.",
    };
    $("record").innerHTML =
      `<strong>${row.id}</strong><div>Created ${clock(row.created)} · Received ${clock(row.tick)}</div><p>${reason[row.status]}</p>`;
    $("log").innerHTML = rows
      .slice(-4)
      .reverse()
      .map(
        (r) =>
          `<button data-tick="${r.tick}"><span>${pad(r.tick)} · ${r.id}</span><b data-outcome="${r.status}">${r.status}</b><span>${r.latency} ms</span></button>`,
      )
      .join("");
  }
  $("reset").addEventListener("click", () => schedule.clear());
  const replay = player(root, "m", marketEvents.length, 16, render);
  $("writer").onclick = () => {
    replay.pause();
    schedule = setWriter(
      schedule,
      +$("seek").value,
      $("writer").getAttribute("aria-pressed") === "true",
    );
    replay.redraw();
  };
  root.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tick]");
    if (!btn) return;
    const fromLog = $("log").contains(btn);
    replay.inspect(+btn.dataset.tick);
    if (fromLog) $("log").firstElementChild.focus({ preventScroll: true });
  });
}
