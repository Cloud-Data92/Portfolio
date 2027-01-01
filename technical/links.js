// Preserve saved portfolio URLs without accepting a redirect destination.
function followLegacyLink() {
  const page = document.body.dataset.page;
  const anchor = location.hash.slice(1);
  const known = anchors[page].includes(anchor);
  if (page === "" && !known) return;
  const target = new URL(page, "https://matthewcicco.com/");
  const key = new URLSearchParams(location.search).get("case");
  if (page === "lab/" && cases.includes(key)) target.searchParams.set("case", key);
  if (known) target.hash = anchor === "sql" ? "method" : anchor;
  location.replace(target.href);
}
followLegacyLink();
window.addEventListener("hashchange", followLegacyLink);
