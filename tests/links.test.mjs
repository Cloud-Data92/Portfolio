import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { portfolio, dashboards, dashboardURL, dashboardLinks } from "../docs/lab/links.js";
test("The flagship and GitHub introduction are distinct and every Tableau destination has a preview", () => {
  const readme = readFileSync("README.md", "utf8");
  assert.equal(portfolio, "https://cloud-data92.github.io/Portfolio/");
  assert(readme.includes("[Portfolio](https://matthewcicco.com/)"));
  assert(readme.includes("[About Matthew](" + portfolio + ")"));
  const urls = Object.keys(dashboards).map(dashboardURL);
  assert.equal(new Set(urls).size, 5);
  const workbooks = urls.map((url) => new URL(url).pathname.split("/").at(-2));
  assert.equal(new Set(workbooks).size, 4);
  for (const [key, [, , image]] of Object.entries(dashboards)) {
    const url = new URL(dashboardURL(key));
    assert.equal(url.origin, "https://public.tableau.com");
    assert.match(url.pathname, /^\/app\/profile\/matthew\.cicco\/viz\/[^/]+\/[^/]+$/);
    assert(readme.includes(url.href));
    assert(existsSync("docs/assets/" + image + ".png"));
  }
  assert(dashboardLinks("webhook").includes("/Deliverystatuscheck/Deliverystatus"));
  assert.equal(dashboardLinks("pipeline"), "");
});
