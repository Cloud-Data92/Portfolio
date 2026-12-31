import { shell, read, fail } from "./shell.js";
import { ledger, money } from "./core.js";
import { assess, transactions } from "./triage-model.js";
shell("../");
const $ = (s) => document.querySelector(s);
function init(data) {
  let chosen = 0;
  const limit = $("#limit");
  const samples = $("#samples");
  samples.innerHTML = data
    .map(
      ({ id, title }) =>
        `<button type="button"><span>${id}</span> ${title} <b></b></button>`,
    )
    .join("");
  const buttons = [...samples.children];
  function show() {
    const cutoff = Number(limit.value);
    $("#level").value = cutoff + " points";
    const scores = data.map((tx) => assess(tx, cutoff));
    const reviewed = scores.filter((r) => r.review).length;
    const held = scores.filter((r) => r.score === null).length;
    $(".summary").textContent =
      `${reviewed} for review · ${held} to repair · ${data.length - reviewed - held} below`;
    buttons.forEach((button, i) => {
      const r = scores[i];
      button.setAttribute("aria-pressed", String(i === chosen));
      button.querySelector("b").textContent =
        r.score === null ? "Fix" : r.score;
      button.dataset.review = String(r.review);
      button.setAttribute(
        "aria-description",
        r.score === null ? "Unscored. Repair ID." : "Points. " + r.route,
      );
    });
    const tx = data[chosen],
      r = scores[chosen];
    const intro = `<div class="kicker">Evidence &nbsp; / &nbsp; ${tx.id}</div><h2>${tx.title}</h2>
   <p>${money(tx.amount)} purchase · ${money(tx.typical)} typical</p>`;
    if (r.score === null) {
      $(".factors").innerHTML =
        intro +
        `<strong>Repair ID</strong><p>One of ${tx.receipts.length} receipts has no attempt ID. The number of distinct attempts is unknown.</p><div class="handoff"><b>Data quality review</b><p>Recover the ID from the source and replay the receipts before scoring. A missing key adds no risk points.</p></div>`;
      return;
    }
    const action = r.review
      ? "Compare the original receipts with account history. Check for a new device or an authorized large purchase before escalating."
      : "Keep the evidence. No manual review is requested at this threshold.";
    $(".factors").innerHTML =
      intro +
      `
    <div class="score"><strong>${r.score}<small> / 100</small></strong><b>${r.route}</b></div>
    <div class="meter" aria-hidden="true"><div style="width:${r.score}%"></div><i style="left:${cutoff}%"></i></div>
    <ul>${r.factors.map(([label, weight, trigger]) => `<li>${label}<b>${trigger ? "+" + weight : "0 / " + weight}</b></li>`).join("")}</ul>
    <p>${tx.receipts.length} receipt${tx.receipts.length === 1 ? "" : "s"} · ${r.count} distinct attempt${r.count === 1 ? "" : "s"}</p>
    <div class="handoff"><b>${r.duplicates ? "False positive check" : "Next step"}</b>
    <p>${r.duplicates ? "Two repeated receipts share the original attempt ID. Counting all three would add 35 points in error. " : ""}${action}</p></div>`;
  }
  buttons.forEach(
    (button, i) =>
      (button.onclick = () => {
        chosen = i;
        show();
      }),
  );
  limit.oninput = show;
  show();
}
try {
  init(transactions(ledger(await read("ledger.json", "json"))));
} catch (e) {
  fail(e);
}
