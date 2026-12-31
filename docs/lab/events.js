import { shell, read, fail } from "./shell.js";
import { bars } from "./plots.js";
shell("../");
const $ = (s) => document.querySelector(s);
try {
  const runs = await read("events.json", "json");
  let replay = false;
  function draw() {
    const { trace, stored } = runs[$("#cool").value][Number(replay)];
    const count = (label) => trace.filter((r) => r[5] === label).length;
    const added = trace.length - count("Missing ID") - count("Duplicate");
    $("#stage").textContent = replay
      ? "Second pass · SQLite reopened"
      : "First pass · empty history";
    $("#run").textContent = replay
      ? "Return to first pass"
      : "Replay saved batch →";
    $("#counts").innerHTML =
      '<div class="metrics">' +
      [
        ["Received", trace.length],
        ["Valid IDs", trace.length - count("Missing ID")],
        ["New writes", added],
        ["Stored total", stored],
        ["Alert previews", count("Preview")],
      ]
        .map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`)
        .join("") +
      "</div>";
    $("#chart").innerHTML = bars(
      ["Missing ID", "Duplicate", "Info only", "Cooldown", "Preview"].map(
        (k) => [k, count(k)],
      ),
    );
    const previews = trace.filter((r) => r[5] === "Preview");
    $("#alert").replaceChildren();
    for (const [time, , id, desk] of previews) {
      const item = document.createElement("div");
      item.className = "route";
      item.textContent =
        time +
        " UTC  ·  #" +
        desk.toLowerCase() +
        "  ·  High priority bulletin " +
        id;
      $("#alert").append(item);
    }
    if (!previews.length)
      $("#alert").textContent =
        "No new alerts. The stored IDs prevent a second notification, even after restart.";
    $("tbody").replaceChildren();
    for (const row of trace) {
      const tr = $("tbody").insertRow();
      row.slice(0, 6).forEach((value, i) => {
        const cell = tr.insertCell();
        if (i === 0) {
          const details = document.createElement("details"),
            summary = document.createElement("summary"),
            code = document.createElement("code");
          summary.textContent = value;
          code.textContent = row[6];
          details.append(summary, code);
          cell.append(details);
        } else cell.textContent = value || "—";
      });
    }
  }
  $("#run").disabled = false;
  $("#run").onclick = () => {
    replay = !replay;
    draw();
  };
  $("#cool").onchange = draw;
  draw();
} catch (e) {
  fail(e);
}
