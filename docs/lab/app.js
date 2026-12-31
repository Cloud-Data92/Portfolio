import { dashboardLinks, related } from "./links.js";
import { shell, read, fail } from "./shell.js";
import { cases } from "./catalog.js";
import { ledger, defaults, group, sum, pct, money, ratio } from "./core.js";
import { preview, bars, waterfall, timeline } from "./plots.js";
shell("../");
const $ = (s) => document.querySelector(s),
  main = $("main"),
  params = new URLSearchParams(location.search);
const key =
  Object.hasOwn(cases, params.get("case")) || params.get("case") === "warehouse"
    ? params.get("case")
    : "pipeline";
const warehouse = key === "warehouse",
  s = cases[key];
let c,
  data,
  r,
  base,
  sql,
  steps,
  step = 0,
  selected,
  scope = "Exceptions",
  q = "",
  sort = "",
  asc = true,
  page = 0,
  history = [],
  fileRows = {};
const esc = (x) =>
  String(x ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const pretty = (x) =>
  String(x)
    .replaceAll("_", " ")
    .replace(/^./, (a) => a.toUpperCase());
const fmt = (k, v) =>
  typeof v === "number" &&
  [
    "amount",
    "cost",
    "expected_cents",
    "amount_cents",
    "variance",
    "billed",
    "contribution",
    "net",
    "gross",
    "base",
    "freight",
    "fulfillment",
    "refund",
    "discount",
    "acquisition",
    "zone",
    "cents",
    ...(key === "billing" ? ["expected"] : []),
  ].includes(k)
    ? money(v)
    : esc(v);
const option = (k, v, sel) =>
  `<option value="${esc(k)}" ${sel === k ? "selected" : ""}>${esc(v)}</option>`;
const select = (id, options, sel) =>
  `<select aria-label="${pretty(id)}" id="${id}">${options.map((v) => option(v, v, sel)).join("")}</select>`;
const panel = (title, content, sub = "") =>
  `<section class="panel"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}${content}</section>`;
const table = (headers, rows) =>
  `<div class="scroll" tabindex="0"><table><thead><tr>${headers.map((x) => `<th scope="col">${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const download = (name, caption) =>
  `<button data-file="${name}">${caption} ↓</button>`;
const definitions = (o) =>
  `<dl>${Object.entries(o)
    .map(([k, v]) => `<dt>${pretty(k)}</dt><dd>${fmt(k, v)}</dd>`)
    .join("")}</dl>`;
function shellTop(title, question, intro) {
  document.title = title + " | Matthew Cicco";
  return `<div class="toolbar top"><a href="../#lab">← Scenario Lab</a><select aria-label="Choose a scenario" id="scenario">${Object.entries(
    { ...cases, warehouse: { name: "Warehouse replay" } },
  )
    .map(([k, v]) => option(k, v.name, key))
    .join("")}</select></div>
 <div class="sectionhead"><div><div class="eyebrow">${title} &nbsp; / &nbsp; Synthetic data</div><h1>${question}</h1><p>${intro}</p>${related[key] ? `<div class="vizlinks"><b>Related Tableau workbooks · separate data</b>${dashboardLinks(key)}</div>` : key === "risk" ? '<div class="vizlinks"><a href="triage.html">Related case · Transaction triage →</a></div>' : ""}</div></div>`;
}
function controls() {
  return `<aside class="controls"><div class="toolbar"><h2>Scenario</h2><button id="reset">Reset</button></div>${s.controls.map(({ key: k, label, options, date, min, max, step, unit }) => `<label>${label}${options ? `<select data-k="${k}">${options.map((x) => option(x, x, c[k])).join("")}</select>` : date ? `<input data-k="${k}" type="date" min="2025-12-01" max="2025-12-28" value="${c[k]}">` : `<output>${c[k]}${unit}</output><input data-k="${k}" type="range" value="${c[k]}" min="${min}" max="${max}" step="${step}">`}</label>`).join("")}
 <small>Independent simulation · UTC<br>Baseline keeps your filters.</small></aside>`;
}
function metrics(values, b = []) {
  return `<div class="metrics" aria-live="polite">${values.map(([name, value], i) => `<div><span>${name}</span><strong>${typeof value === "number" ? value.toLocaleString("en-US") : value}</strong>${b[i] ? `<small>Base &nbsp;${b[i][1]}</small>` : ""}</div>`).join("")}</div>`;
}
function decision(a, b, why, action, state) {
  return `<section class="decision"><div class="pairs"><div><small>Naive logic</small><h3>${a}</h3></div><div><small>Corrected logic</small><h3>${b}</h3></div></div><p>${why}</p><div class="rec"><b>${state || "Next step"}</b> ${action}</div></section>`;
}
function sqlBlock() {
  const code = esc(sql).replace(
    /(--[^\n]*|\b(?:select|with|as|from|join|and|order by|where|create|qualify|partition by|case|when|then|end|group by|union|anti|left|over|view|desc|filter|merge|using|on)\b)/gi,
    (m) =>
      `<span class="${m.startsWith("--") ? "comment" : "keyword"}">${m}</span>`,
  );
  return `<section class="panel" id="sql" tabindex="-1"><div class="toolbar"><h2>SQL evidence</h2><button id="copy">Copy SQL</button></div>${key === "pipeline" ? '<p>Match the expected IDs to accepted events in both directions. The first anti join finds missing IDs. Reversing it finds unexpected IDs even when totals match. <a href="../lineage.html#pipeline">Metric definitions →</a></p>' : ""}<p>Validated locally in DuckDB. BigQuery and Snowflake have not been run. ${warehouse ? "Recorded local run." : "Controls recalculate in JavaScript."}</p><pre tabindex="0"><code>${code}</code></pre><a href="sql/${key}.sql" download>Download query ↓</a></section>`;
}
function charts() {
  let left = "",
    right = "",
    more = "";
  if (key === "pipeline") {
    left = panel(
      "Event coverage by hour",
      preview(key, r),
      "Source time · UTC",
    );
    right = panel(
      "Source reconciliation",
      table(
        ["Source", "Expected", "Found", "Coverage"],
        r.chart.map(([k, n, a]) => [k, n, a, pct(ratio(a, n))]),
      ),
      "Expected IDs found in " + c.layer.toLowerCase(),
    );
  }
  if (key === "webhook") {
    const row =
      r.rows.find((x) => x.id === selected) ||
      r.rows.find((x) => x.issue) ||
      r.rows[0];
    selected = row.id;
    left = panel(
      "Event timeline",
      select(
        "delivery",
        r.rows.map((x) => x.id),
        selected,
      ) + timeline(r, selected),
    );
    right = panel(
      "Source of truth",
      `<h3 class="result">${row.canonical} · ${row.authority}</h3><p>${row.reason} · ${c.rule}</p>` +
        table(
          ["Received UTC", "Raw", "Canonical", "Reason"],
          r.tables.receipts
            .filter((x) => x.id === selected)
            .sort((a, b) => a.received.localeCompare(b.received))
            .map((e) => [
              e.received.slice(5, 16).replace("T", " "),
              e.code,
              e.state,
              e.reason || "—",
            ]),
        ),
    );
  }
  if (key === "capacity") {
    left = panel(
      "Market shortfall",
      preview(key, r),
      "Usable slots needed · fictional geography",
    );
    right = panel(
      "Capacity waterfall",
      waterfall(r.bridge),
      "Booked to eligible slots",
    );
    more = panel(
      "Demand and coverage",
      table(
        [
          "Market",
          "Forecast",
          "Slots",
          "Gap",
          "Week 4 actual",
          "Week 4 forecast",
        ],
        r.chart.map(([k, f, a, g]) => {
          const v = r.rows.filter((x) => x.market === k);
          return [k, f, a, g, sum(v, "actual"), sum(v, "backtest")];
        }),
      ),
      "Week 5 scenario compared with a historical holdout",
    );
  }
  if (key === "risk") {
    left = panel(
      "Score distribution",
      bars(r.chart),
      "Score band · fulfillment count",
    );
    right = panel(
      "Synthetic confusion matrix",
      table(
        ["Injected pattern", "Flagged", "Below threshold"],
        [
          ["Yes", r.matrix[0][1], r.matrix[3][1]],
          ["No", r.matrix[1][1], r.matrix[2][1]],
        ],
      ),
      "Simulated labels only. A flag is a request for review.",
    );
  }
  if (key === "billing") {
    left = panel(
      "Charge waterfall",
      preview(key, r),
      "Signed invoice reconciliation · USD",
    );
    right = panel(
      "Review concentration",
      select("dimension", ["vendor", "source", "reason", "period"], "vendor") +
        '<div id="groups"></div>',
      "Absolute amount by group",
    );
  }
  if (key === "commerce") {
    left = panel(
      "Contribution waterfall",
      preview(key, r),
      "List sales to contribution · USD",
    );
    right = panel(
      "Contribution per order",
      select("dimension", ["channel", "cohort", "product"], "channel") +
        '<div id="groups"></div>',
      "Current vs baseline · USD",
    );
    more = panel(
      "Growth drivers",
      table(
        ["Measure", "Baseline", "Scenario", "Change"],
        [
          "gross",
          "discount",
          "refund",
          "net",
          "cost",
          "freight",
          "fulfillment",
          "acquisition",
          "contribution",
        ].map((k) => {
          let a = sum(base.rows, k),
            b = sum(r.rows, k);
          return [pretty(k), money(a), money(b), money(b - a)];
        }),
      ),
      "Costs are positive deductions. Sales and contribution are subtotals.",
    );
  }
  return `<div class="twocol">${left + right}</div>${more}`;
}
function distribution() {
  if (!$("#dimension")) return;
  const k = $("#dimension").value,
    billing = key === "billing";
  const groups = group(billing ? r.rows.filter((x) => x.issue) : r.rows, k);
  $("#groups").innerHTML = table(
    billing
      ? ["Group", "Open", "Review"]
      : ["Group", "Orders", "Current", "Base"],
    groups.map(([name, v]) => {
      const b = base.rows.filter((x) => x[k] === name);
      return billing
        ? [name, v.length, money(sum(v, (x) => Math.abs(x.variance)))]
        : [
            name,
            v.length,
            money(sum(v, "contribution") / v.length),
            b.length ? money(sum(b, "contribution") / b.length) : "—",
          ];
    }),
  );
}
function evidence() {
  const keys = {
    pipeline: ["feed", "expected", "present", "copies", "lag", "reason"],
    webhook: ["vendor", "latest", "canonical", "reason"],
    capacity: ["market", "slot", "forecast", "available", "gap"],
    risk: ["score", "naive", "injected", "reason"],
    billing: ["vendor", "expected", "billed", "variance", "age", "reason"],
    commerce: ["product", "channel", "net", "contribution", "reason"],
  }[key];
  const columns = ["id", ...keys];
  let a = r.rows.filter(
    (x) =>
      (scope === "All records" || x.issue) &&
      columns.some((k) => String(x[k]).toLowerCase().includes(q.toLowerCase())),
  );
  if (sort)
    a.sort(
      (x, y) =>
        (asc ? 1 : -1) *
        (typeof x[sort] === "number"
          ? x[sort] - y[sort]
          : String(x[sort]).localeCompare(String(y[sort]))),
    );
  let last = Math.max(0, Math.ceil(a.length / 8) - 1);
  page = Math.min(page, last);
  $("#records").innerHTML =
    (a.length
      ? `<div class="scroll" tabindex="0"><table><thead><tr>${columns.map((k) => `<th scope="col"><button data-sort="${k}">${pretty({ lag: "Lag (min)", age: "Age (d)", id: "ID" }[k] || k)} ${sort === k ? (asc ? "↑" : "↓") : "↕"}</button></th>`).join("")}</tr></thead><tbody>${a
          .slice(page * 8, page * 8 + 8)
          .map(
            (x) =>
              `<tr>${columns.map((k) => `<td>${k === "id" ? `<button class="id" data-id="${x.id}">${x.id}</button>` : fmt(k, x[k])}</td>`).join("")}</tr>`,
          )
          .join("")}</tbody></table></div>`
      : "<p>No matching rows. Clear search or show all records.</p>") +
    `<div class="toolbar"><small>${a.length} rows · page ${page + 1} of ${last + 1}</small><div class="links"><button id="prev" ${page === 0 ? "disabled" : ""}>Previous</button><button id="next" ${page === last ? "disabled" : ""}>Next</button></div></div>`;
}
function details(id) {
  const x = r.rows.find((x) => x.id === id);
  const related = Object.entries(r.tables)
    .map(([name, t]) => {
      const rows = t.filter(
        (y) =>
          y.id === (x.trace || x.id) ||
          y.trace === (x.trace || x.id) ||
          (name === "cards" && y.vendor === x.vendor),
      );
      return rows.length
        ? `<h3>${pretty(name)}</h3>` + rows.map(definitions).join("")
        : "";
    })
    .join("");
  $("dialog").innerHTML =
    `<form method="dialog"><div class="toolbar"><h2>${id}</h2><button>Close ×</button></div></form><p>${x.reason} · Synthetic data · USD / UTC</p>${definitions(x) + related}`;
  $("dialog").showModal();
}
function redraw() {
  if (key === "pipeline") {
    for (const [k, modes] of Object.entries({
      dup: ["Duplicates"],
      miss: ["Missing", "Balanced swap"],
      lag: ["Late arrivals"],
    })) {
      const input = $('[data-k="' + k + '"]');
      input.disabled = c.mode !== "Mixed defects" && !modes.includes(c.mode);
      input.parentElement.hidden = input.disabled;
    }
  }
  const area = $("#results");
  if (
    (c.start && c.start > c.end) ||
    s.controls.some(
      (x) => x.date && (c[x.key] < "2025-12-01" || c[x.key] > "2025-12-28"),
    )
  ) {
    area.innerHTML =
      '<p role="alert">Choose an ordered range within December 1–28, 2025.</p>';
    return;
  }
  r = s.run(data, c);
  base = s.run(data, { ...c, ...s.baseline });
  if (!r.rows.length) {
    area.innerHTML =
      "<p>No records match these filters. Try a wider range.</p>";
    return;
  }
  fileRows = {
    ...r.tables,
    results: r.rows,
    exceptions: r.rows.filter((x) => x.issue),
  };
  const matrix =
    r.matrix && key !== "risk"
      ? panel(
          "Validation checks",
          table(
            ["Rule", "Outcome"],
            r.matrix.map(([k, v]) => [k, v ? "Pass" : "Fail"]),
          ),
        )
      : "";
  area.innerHTML =
    metrics(r.metrics, base.metrics) +
    charts() +
    decision(r.naive, r.correct, r.why, r.action, r.severity) +
    `<section class="panel" id="evidence"><h2>${key === "risk" ? "Investigation queue" : "Record evidence"}</h2><p>Choose an ID to inspect the source. Monetary values are USD. Exports retain cents.</p><div class="actions">${select("scope", ["Exceptions", "All records"], scope)}<input type="search" value="${esc(q)}" aria-label="Search records" placeholder="Search records" id="search">${download("exceptions", "Exceptions CSV")}</div><div id="records"></div>
 <div class="actions">${Object.keys(fileRows)
   .filter((k) => k !== "exceptions")
   .map((k) => download(k, pretty(k) + " CSV"))
   .join("")}</div></section>` +
    matrix +
    panel(
      "Lineage & definitions",
      `<div class="flow">${s.flow.join(" → ")}</div><p>${s.user} ${s.grain}</p><p>${s.notes}</p>${definitions(s.dictionary)}<p>Baseline overrides · ${Object.entries(
        s.baseline,
      )
        .map(([k, v]) => k + " = " + v)
        .join(" · ")}</p><a href="../lineage.html#${key}">KPI lineage →</a>`,
    ) +
    sqlBlock() +
    panel(
      "Session audit",
      `<p>Changes in this tab · newest first</p><ol>${history.map((v) => "<li>" + esc(v) + "</li>").join("")}</ol>`,
    );
  distribution();
  evidence();
}
function scenario() {
  main.innerHTML =
    shellTop(s.name, s.question, s.intro) +
    `<div class="workspace">${controls()}<div id="results"></div></div>`;
  redraw();
}
function replay() {
  const a = steps[step],
    first = steps[0],
    unresolved = a.orders - a.delivered;
  const audit = a.audit.map(
    ([run, source, rows, checksum, status, rejects]) => ({
      run,
      source,
      rows,
      csv_sha256: checksum,
      status,
      rejects,
    }),
  );
  fileRows = {
    audit,
    trace: a.trace.map(
      ([id, status, received, event_id, event_time, ingestion_time]) => ({
        id,
        status,
        received,
        event_id,
        event_time,
        ingestion_time,
      }),
    ),
  };
  main.innerHTML =
    shellTop(
      "Warehouse replay",
      "Can a failed load be replayed safely?",
      "Step through a recorded DuckDB run. A late webhook batch changes the report after the first refresh.",
    ) +
    `<div class="replay"><div class="steps">${steps.map((x, i) => `<button data-step="${i}" aria-pressed="${i === step}">0${i + 1} &nbsp; ${x.title}</button>`).join("")}</div>
 <div class="toolbar"><b class="tag ${unresolved ? "warntext" : "pass"}">${unresolved ? "Alert · " + unresolved + " unresolved" : "Delivery totals reconciled"}</b><button class="btn" data-step="${(step + 1) % 4}">${["Attempt late load", "Retry load", "Replay same batch", "Start over"][step]} →</button></div>` +
    metrics([
      ["Source orders", a.orders],
      ["Delivered", a.delivered],
      ["Completion", pct(a.delivered / a.orders)],
      ["Unique facts", a.facts],
      ["Raw receipts", a.raw],
      ["Quarantined", a.rejected],
      ["New facts vs first", a.facts - first.facts],
      ["Run", a.run],
    ]) +
    `<div class="twocol">${panel("Delivered orders", bars(steps.slice(0, step + 1).map((x) => [x.title, x.delivered])), "One final business status per order")}${panel("Load decision", "<p>" + ["Hold reporting. Delivery proof and corrections are due in the next batch.", "The event merge was interrupted before snapshots loaded. The transaction rolled back. Read the failed attempt below, then retry both files.", "Late proofs fill the gaps. Newer revisions replace cancellations. The first batch’s malformed IDs stay quarantined.", "Both files ran again. Receipt and fact keys prevented any additional rows. The audit keeps both attempts."][step] + '</p><div class="flow">RAW → STAGING → ANALYTICS</div>')}</div>` +
    decision(
      a.naive + " by arrival",
      a.delivered + " by event time",
      "Ingestion time determines when to process a file. Rank revisions within an event, then use business time to choose the final event.",
      unresolved
        ? "Wait for a complete commit."
        : "Publish the corrected status totals. Keep malformed receipts separate.",
    ) +
    panel(
      "Source trace",
      table(
        [
          "Order",
          "Business status",
          "Last receipt",
          "Event",
          "Occurred UTC",
          "Ingested UTC",
        ],
        a.trace,
      ) + download("trace", "Trace CSV"),
      "O-000017 arrives late. O-000029 is corrected. O-000031 gets an older shipment message.",
    ) +
    panel(
      "Load audit",
      table(
        ["File", "Rows", "Result", "Rejected", "Paired CSV SHA-256 prefix"],
        audit.map((x) => [
          x.source,
          x.rows,
          x.status,
          x.rejects,
          x.csv_sha256.slice(0, 12),
        ]),
      ) + download("audit", "Audit CSV"),
      "Attempted rows · actual load timestamps are stored in raw.load_audit. Export includes full paired CSV digests. Parquet digests stay in the local audit.",
    ) +
    panel(
      "Reproduce the run",
      '<p>Run <code>make generate</code> locally to recreate the timestamped synthetic files and DuckDB database. This page reads their test evidence. Snowflake and dbt are personal projects. Snowflake SQL has not been executed.</p><a href="../lineage.html#warehouse">Trace each KPI to source →</a>',
    ) +
    sqlBlock() +
    "</div>";
}
function exportCsv(k) {
  const rows = fileRows[k],
    fields = Object.keys(rows[0] || r?.rows[0] || {});
  const encode = (x) => '"' + String(x ?? "").replaceAll('"', '""') + '"';
  const content = [
    fields.join(","),
    ...rows.map((x) => fields.map((f) => encode(x[f])).join(",")),
  ].join("\r\n");
  const a = document.createElement("a");
  a.download = "synthetic-" + key + "-" + k + ".csv";
  a.href = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function log(text) {
  history.unshift(new Date().toISOString().slice(11, 19) + " UTC · " + text);
}
main.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "scenario") {
    location.search = "?case=" + t.value;
    return;
  }
  if (t.dataset.k) {
    c[t.dataset.k] = t.type === "range" ? +t.value : t.value;
    log(t.dataset.k + " = " + t.value);
    page = 0;
    selected = null;
    redraw();
  }
  if (t.id === "dimension") distribution();
  if (t.id === "scope") {
    scope = t.value;
    page = 0;
    evidence();
  }
  if (t.id === "delivery") {
    selected = t.value;
    redraw();
    $("#delivery").focus({ preventScroll: true });
  }
});
main.addEventListener("input", (e) => {
  const t = e.target;
  if (t.type === "range")
    t.previousElementSibling.textContent =
      t.value + s.controls.find((x) => x.key === t.dataset.k).unit;
  if (t.id === "search") {
    q = t.value;
    page = 0;
    evidence();
  }
});
main.addEventListener("click", async (e) => {
  const t = e.target.closest("button");
  if (!t) return;
  const d = t.dataset;
  if (d.step !== undefined) {
    step = +d.step;
    replay();
    $(".steps [aria-pressed=true]").focus({ preventScroll: true });
  }
  if (d.file) exportCsv(d.file);
  if (d.id) details(d.id);
  if (d.sort) {
    asc = sort !== d.sort || !asc;
    sort = d.sort;
    page = 0;
    evidence();
    $('[data-sort="' + sort + '"]').focus({ preventScroll: true });
  }
  if (t.id === "prev" || t.id === "next") {
    page += t.id === "prev" ? -1 : 1;
    evidence();
  }
  if (t.id === "reset") {
    c = defaults(s);
    q = "";
    sort = "";
    scope = "Exceptions";
    page = 0;
    selected = null;
    log("Reset");
    scenario();
    $("#reset").focus({ preventScroll: true });
  }
  if (t.id === "copy") {
    try {
      await navigator.clipboard.writeText(sql);
      t.textContent = "Copied";
    } catch {
      t.textContent = "Select SQL to copy";
    }
  }
});
try {
  sql = await read("sql/" + key + ".sql");
  if (warehouse) {
    steps = await read("replay.json", "json");
    replay();
  } else {
    data = ledger(await read("ledger.json", "json"));
    c = defaults(s);
    log("Loaded defaults");
    scenario();
  }
  if (location.hash === "#sql") {
    await document.fonts.ready;
    $("#sql").focus({ preventScroll: true });
    $("#sql").scrollIntoView();
  }
} catch (e) {
  fail(e);
}
