import { money, sum } from "./lab/core.js";

// Join by transport trace, never by the key whose integrity is under test.
export function compareBatch(rows) {
  const source = rows.filter((row) => row.expected);
  const target = rows.filter((row) => row.present);
  const byTrace = new Map(target.map((row) => [row.trace, row]));
  const pairs = source.map((row) => ({
    source: row,
    target: byTrace.get(row.trace),
  }));
  const changes = pairs.filter((p) => p.source.id !== p.target?.id);
  return { source, target, pairs, changes };
}

export function initStory(section, rows) {
  const { source, target, pairs, changes } = compareBatch(rows);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const count = source.length;
  const amounts = [source, target].map((a) => money(sum(a, "cents")));
  let evidence = changes[0];
  section.querySelector("#batch-question").innerHTML = `
 <div class="insight-copy">
 <div class="kicker">Data quality &nbsp; / &nbsp; Synthetic batch</div>
 <h2>${count} rows.<br><span>${changes.length} missing IDs.</span></h2>
 <p>Both tables have ${count} events worth ${amounts[0]}. The totals agree. Matching each event to its source reveals ${changes.length} replaced IDs.</p>
 <p class="batch-decision"><b>Decision</b> Hold this batch for review before refreshing the dashboard.</p>
 <div class="batch-links"><a href="lab/?case=pipeline">Inspect the batch <span>→</span></a>
 <a href="lineage.html#pipeline">How it works <span>→</span></a></div>
 </div>`;
  section.querySelector("#batch-result").innerHTML =
    `<div class="insight-figure">
 <div class="insight-tools"><div class="switch" role="group" aria-label="Batch comparison"><button aria-pressed="false">Row counts</button><button aria-pressed="true">Match IDs</button></div><button class="again" aria-label="Replay comparison">↻ &nbsp; Replay</button></div>
 <div class="matrices">${["Source", "Target"]
   .map(
     (
       title,
       i,
     ) => `<div><div class="matrix-label">${title} <b>${i ? target.length : count}</b></div>
 <svg class="matrix" viewBox="0 0 216 144" role="img" aria-label="${title} · ${count} rows · ${changes.length} ${i ? "unexpected" : "missing from target"}">${pairs
   .map((p, index) => {
     const x = (index % 18) * 12 + 1,
       y = Math.floor(index / 18) * 12 + 1;
     const mismatch = p.source.id !== p.target.id;
     return `<rect x="${x}" y="${y}" width="9" height="9" rx="2" data-row="${index}" class="${mismatch ? "different" : ""}"><title>${i ? p.target.id : p.source.id}</title></rect>`;
   })
   .join("")}</svg><div class="matrix-key" data-key="${i}"></div></div>`,
   )
   .join("")}</div>
 <div class="trace" aria-live="polite"></div><div class="batch-tools">SQL · DuckDB · Python &nbsp; / &nbsp; <a href="#archive">Tableau dashboards →</a></div>
 </div>`;
  const [totals, ids] = section.querySelectorAll(".switch button");
  const keys = section.querySelectorAll(".matrix-key");
  const trace = section.querySelector(".trace");
  const again = section.querySelector(".again");
  let timer;
  const setMode = (matched) => {
    clearTimeout(timer);
    section.classList.toggle("checking", matched);
    totals.setAttribute("aria-pressed", String(!matched));
    ids.setAttribute("aria-pressed", String(matched));
    keys[0].textContent = matched
      ? changes.length + " missing from target"
      : amounts[0];
    keys[1].textContent = matched ? changes.length + " unexpected" : amounts[1];
    trace.textContent = matched
      ? `Example · ${evidence.source.id} → ${evidence.target.id} · ${money(evidence.source.cents)}`
      : "Count and value checks pass. Each square represents one row.";
  };
  let played = false;
  function replay() {
    played = true;
    if (reduced.matches) {
      setMode(true);
      return;
    }
    setMode(false);
    timer = setTimeout(() => setMode(true), 1550);
  }
  totals.onclick = () => {
    played = true;
    setMode(false);
  };
  ids.onclick = () => {
    played = true;
    setMode(true);
  };
  again.onclick = replay;
  initLineage(
    document.querySelector("#lineage-teaser"),
    pairs,
    changes,
    (pair, inspect) => {
      evidence = pair;
      if (inspect) {
        played = true;
        setMode(true);
        section
          .querySelectorAll(".traced")
          .forEach((node) => node.classList.remove("traced"));
        section
          .querySelectorAll('[data-row="' + pairs.indexOf(pair) + '"]')
          .forEach((node) => node.classList.add("traced"));
      }
    },
  );
  const auto = !reduced.matches && "IntersectionObserver" in window;
  setMode(!auto);
  reduced.addEventListener("change", () => {
    played = true;
    setMode(true);
  });
  if (auto) {
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.55) {
          if (!played) replay();
          watch.disconnect();
        }
      },
      { threshold: 0.55 },
    );
    watch.observe(section.querySelector(".insight-figure"));
  }
}

// Both views use the exact same trace pairs. Ribbon widths encode event counts.
function initLineage(root, pairs, changes, select) {
  if (!root) return;
  const groups = [...new Set(pairs.map((p) => p.source.feed))].map((name) => {
    const rows = pairs.filter((p) => p.source.feed === name);
    const changed = rows.filter((p) => p.source.id !== p.target.id).length;
    return { name, counts: [rows.length - changed, changed] };
  });
  const outcomes = [pairs.length - changes.length, changes.length];
  const flow = root.querySelector("#feed-flow");
  const scale = 132 / pairs.length;
  const targets = [14, 14 + scale * outcomes[0] + 48];
  let start = 7;
  const ribbons = [];
  const labels = groups.map(({ name, counts }) => {
    const total = counts[0] + counts[1],
      mid = start + (scale * total) / 2;
    counts.forEach((count, i) => {
      if (!count) return;
      const end = targets[i],
        width = count * scale;
      ribbons.push(
        `<path class="ribbon-${i}" d="M0 ${start} C90 ${start} 110 ${end} 200 ${end} v${width} C110 ${end + width} 90 ${start + width} 0 ${start + width}Z"/>`,
      );
      targets[i] += width;
      start += width;
    });
    start += 28;
    return `<div style="top:${mid / 2}%">${name}<b>${total}</b></div>`;
  });
  flow.innerHTML = `<div class="feed-labels">${labels.join("")}</div>
 <svg viewBox="0 0 200 200" aria-hidden="true" preserveAspectRatio="none">${ribbons.join("")}</svg>
 <div class="feed-labels"><div style="top:36%">Matched<b>${outcomes[0]}</b></div><div style="top:89%">Changed<b>${outcomes[1]}</b></div></div>`;
  flow.setAttribute(
    "aria-label",
    groups.map((g) => g.name + " " + (g.counts[0] + g.counts[1])).join(", ") +
      ". " +
      outcomes[0] +
      " IDs matched and " +
      outcomes[1] +
      " changed.",
  );
  const inspector = root.querySelector(".teaser-inspect");
  if (!changes.length) return;
  inspector.hidden = false;
  let index = 0;
  function show(offset) {
    index = (index + offset + changes.length) % changes.length;
    const row = changes[index];
    root.querySelector("#trace-count").textContent =
      index + 1 + " / " + changes.length;
    const view = root.querySelector(".trace-values");
    view.replaceChildren();
    for (const [label, value] of [
      ["Source", row.source.id],
      ["Target", row.target.id],
      ["Amount", money(row.source.cents)],
    ]) {
      const cell = document.createElement("div"),
        b = document.createElement("b");
      b.textContent = value;
      cell.append(label, b);
      view.append(cell);
    }
    select(row, offset !== 0);
  }
  const [prev, next] = inspector.querySelectorAll("button");
  prev.onclick = () => show(-1);
  next.onclick = () => show(1);
  show(0);
}
