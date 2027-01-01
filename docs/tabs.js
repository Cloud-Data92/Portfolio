// Standard tabs: arrow keys move, and only the open panel is shown.
// Phones start with every panel closed, and a second tap closes one again.
export function initTabs(root) {
  const phone = matchMedia("(max-width: 740px)");
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const show = (i, focus) => {
    tabs.forEach((tab, j) => {
      tab.setAttribute("aria-selected", i === j);
      tab.tabIndex = i === j || (i < 0 && j === 0) ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = i !== j;
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((tab, i) => {
    tab.type = "button";
    tab.onclick = () => show(phone.matches && tab.getAttribute("aria-selected") === "true" ? -1 : i);
    tab.onkeydown = (e) => {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!move) return;
      e.preventDefault();
      show((i + move + tabs.length) % tabs.length, true);
    };
  });
  show(phone.matches ? -1 : 0);
}
