import { portfolio } from "./links.js";
import { drawIcons } from "../icons.js";
export const tableau =
    "https://public.tableau.com/app/profile/matthew.cicco/vizzes",
  contra = "https://contra.com/matthew_cicco_mxlifhdf",
  upwork = "https://www.upwork.com/freelancers/~01495b873f02e58223";
export function shell(root = "") {
  const main = document.querySelector("main");
  if (!main.id) main.id = "content";
  main.tabIndex = -1;
  const skip = document.createElement("a");
  skip.className = "skip";
  skip.href = "#" + main.id;
  skip.textContent = "Skip to content";
  document.body.prepend(skip);
  document.querySelector("header").innerHTML =
    `<div class="wrap nav"><a href="${root || "./"}" class="brand"><svg width="34" height="36" viewBox="0 0 34 36" aria-hidden="true"><path fill="#1845b2" d="M1 23l16-9 16 9-16 9Z"/><path fill="#3676ef" stroke="white" stroke-width="1.6" d="M0 17l17-9.6L34 17l-17 9.6Z"/><path fill="#2963e7" stroke="white" stroke-width="1.6" d="M0 10l17-9.6L34 10l-17 9.6Z"/></svg> Matthew Cicco</a><nav><a href="${root}#work">Work</a><a href="${root}#projects">Projects</a><a href="${root}#about">About</a></nav><a href="${root}#contact" class="btn dark">Contact</a></div>`;
  document.querySelector("footer").innerHTML =
    `<div class="wrap"><a href="${root || "./"}" class="signature">Matthew Cicco</a><div class="links icons"><a data-icon="linkedin" href="https://www.linkedin.com/in/matthew-cicco/">LinkedIn</a><a data-icon="github" href="${portfolio}">GitHub</a><a data-icon="tableau" href="${tableau}">Tableau Public</a></div></div>`;
  drawIcons();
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
