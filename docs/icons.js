// Small marks for the three outside profiles. Each link keeps a spoken name.
const marks = {
  linkedin: [24, '<path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.55V9h3.57v11.45zM22.23 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/>'],
  github: [16, '<path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>'],
  tableau: [24, '<g fill="none" stroke="currentColor" stroke-linecap="square"><path stroke-width="1.7" d="M12 8.1v7.8M8.1 12h7.8"/><path stroke-width="1.4" d="M5.6 3.7v5M3.1 6.2h5M18.4 3.7v5M15.9 6.2h5M5.6 15.3v5M3.1 17.8h5M18.4 15.3v5M15.9 17.8h5"/><path stroke-width="1.1" d="M12 1.2v3.2M10.4 2.8h3.2M12 19.6v3.2M10.4 21.2h3.2M2 10.6v2.8M.9 12h2.2M22 10.6v2.8M20.9 12h2.2"/></g>'],
  pointer: [24, '<path fill="currentColor" d="M5 2.6 19.6 11.4 12.9 12.9 16.7 20 13.6 21.6 9.9 14.5 5 19.2z"/>'],
  play: [24, '<path fill="currentColor" d="M8 5.5v13l11-6.5z"/>'],
  pause: [24, '<path fill="currentColor" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>'],
};
export const icon = (name, size = 22) =>
  `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 ${marks[name][0]} ${marks[name][0]}" aria-hidden="true" focusable="false">${marks[name][1]}</svg>`;
// <a data-icon="github">GitHub</a> becomes an icon with the same accessible name.
export function drawIcons(root = document) {
  for (const link of root.querySelectorAll("[data-icon]:not(.drawn)")) {
    const name = link.textContent.trim();
    link.classList.add("drawn");
    if (link.hasAttribute("data-label")) {
      link.insertAdjacentHTML("afterbegin", icon(link.dataset.icon, 20));
      continue;
    }
    link.setAttribute("aria-label", name);
    link.title = name;
    link.innerHTML = icon(link.dataset.icon);
  }
}
