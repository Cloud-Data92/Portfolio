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
  const evidence = changes[0];
  section.innerHTML = `<div class="wrap insight">
 <div class="insight-copy">
 <div class="kicker">Pipeline reliability &nbsp; / &nbsp; Synthetic replay</div>
 <h2>${count} rows.<br><span>${changes.length} missing IDs.</span></h2>
 <p>Both tables have the same row count and total ${amounts[0]}. Matching event IDs reveals ${changes.length} substitutions.</p>
 <div class="batch-links"><a href="lab/?case=pipeline">Inspect the batch <span>→</span></a>
 <a href="lab/?case=pipeline#sql">SQL &amp; method <span>→</span></a></div>
 </div>
 <div class="insight-figure">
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
     return `<rect x="${x}" y="${y}" width="9" height="9" rx="2" class="${mismatch ? "different" : ""}"><title>${i ? p.target.id : p.source.id}</title></rect>`;
   })
   .join("")}</svg><div class="matrix-key" data-key="${i}"></div></div>`,
   )
   .join("")}</div>
 <div class="trace" aria-live="polite"></div>
 </div></div>`;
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
