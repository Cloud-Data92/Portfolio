import { read } from "./lab/shell.js";
export async function initProjects() {
  const section = document.querySelector("#projects");
  if (!section) return;
  const $ = (selector) => section.querySelector(selector);
  const buttons = (name) =>
    section.querySelectorAll("button[data-" + name + "]");
  const [runs, replay] = await Promise.all([
    read("events.json", "json"),
    read("replay.json", "json"),
  ]);
  const format = new Intl.NumberFormat("en-US");
  function renderAlerts(value) {
    const { trace, stored } = runs[value][0];
    const count = (kind) => trace.filter((row) => row[5] === kind).length;
    $("#mini-alert-count").textContent = count("Preview");
    $("#mini-alert-final").textContent = count("Preview");
    $("#mini-suppressed").textContent =
      count("Cooldown") +
      " cooldown · " +
      count("Duplicate") +
      " duplicate IDs";
    $(".event-flow").setAttribute(
      "aria-label",
      trace.length +
        " receipts, " +
        stored +
        " unique events, " +
        count("Preview") +
        " alerts",
    );
    buttons("cooldown").forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.cooldown === value),
      ),
    );
  }
  function renderRecovery(value) {
    const run = replay[Number(value)];
    $("#mini-delivered").textContent = format.format(run.delivered);
    $("#mini-facts").textContent = format.format(run.facts) + " unique facts";
    $("#mini-progress").style.width = (100 * run.delivered) / run.orders + "%";
    $("#mini-recovery-label").textContent = {
      1: "Failed batch rolled back",
      2: "Retry committed",
      3: "Replay verified · no new facts",
    }[value];
    buttons("stage").forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.stage === value),
      ),
    );
  }
  buttons("cooldown").forEach((b) =>
    b.addEventListener("click", () => renderAlerts(b.dataset.cooldown)),
  );
  buttons("stage").forEach((b) =>
    b.addEventListener("click", () => renderRecovery(b.dataset.stage)),
  );
  renderAlerts("4");
  renderRecovery("1");
  section.dataset.ready = "true";
}
