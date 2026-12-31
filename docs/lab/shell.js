import { portfolio } from "./links.js";
export const tableau =
    "https://public.tableau.com/app/profile/matthew.cicco/vizzes",
  contra = "https://contra.com/matthew_cicco_mxlifhdf",
  upwork = "https://www.upwork.com/freelancers/~01495b873f02e58223";
export function shell(root = "") {
  document.querySelector("header").innerHTML =
    `<div class="wrap nav"><a href="${root || "./"}" class="brand"><svg width="34" height="36" viewBox="0 0 34 36" aria-hidden="true"><path fill="#1845b2" d="M1 23l16-9 16 9-16 9Z"/><path fill="#3676ef" stroke="white" stroke-width="1.6" d="M0 17l17-9.6L34 17l-17 9.6Z"/><path fill="#2963e7" stroke="white" stroke-width="1.6" d="M0 10l17-9.6L34 10l-17 9.6Z"/></svg> Matthew Cicco<span class="brand-suffix">Analytics</span></a><nav><a href="${root}#lab">Scenario Lab</a><a href="${root}#archive">Tableau</a><a href="${root}#experience">Experience</a><a href="${root}#services">Services</a></nav><a href="${root}#contact" class="btn dark">Get in touch <span>↗</span></a></div>`;
  document.querySelector("footer").innerHTML =
    `<div class="wrap" id="contact"><div><h2>Have a data problem?</h2><p>Tell me what decision depends on the numbers and where they disagree.</p></div><div class="links"><a href="${contra}">Contra ↗</a><a href="${upwork}">Upwork ↗</a><a href="https://www.linkedin.com/in/matthew-cicco/">LinkedIn ↗</a><a href="${portfolio}">GitHub Pages portfolio ↗</a></div></div>`;
}
export async function read(url, format = "text") {
  const response = await fetch(new URL(url, import.meta.url));
  if (!response.ok) throw Error(response.status);
  return response[format]();
}
export function fail(e) {
  console.error(e);
  document.querySelector("main").innerHTML =
    '<p role="alert">Could not load the lab. Serve the site over HTTP and try again. <a href="">Reload</a></p>';
}
