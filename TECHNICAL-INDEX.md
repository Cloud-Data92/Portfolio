# Release guide

[Matthew Cicco’s portfolio](https://matthewcicco.com/) runs on Workers Static Assets. The [GitHub Pages index](https://cloud-data92.github.io/Portfolio/) keeps the original résumé URL. Both builds use this repository.

## GitHub Pages

After validation on main, Actions runs `python3 scripts/pages.py` and publishes only `build/pages/`. The project list comes from the README table. The index links to the repository and the portfolio. It has no analytics app or form.

Legacy About, lineage, lab, events and triage pages forward to fixed destinations. Scripts preserve known section IDs and catalog cases, map the old query section to methodology and ignore arbitrary destinations. The index stays open for unknown fragments. Static links work without JavaScript. Public images retain their paths.

To test locally, build the index with Python 3.12 and Node 22+, then run `python3 -m http.server 8875 --bind 127.0.0.1 --directory build/pages`. In production verify the exact Pages URL, `#trade-log`, `lab/?case=warehouse` and the flagship footer link back. To restore the previous Pages release, use a reviewed revert of the technical migration commit on main. The pre-launch site is preserved at [c8fc648](https://github.com/Cloud-Data92/Portfolio/commit/c8fc648dd1e5254a567a241ac5f3fe90779e4675).

## Flagship

The flagship has a separate manual release. Use a clean reviewed checkout with the local prerequisites and authenticated Wrangler 4. Confirm the target account and inspect the generated assets before deploying.

```sh
make build
SITE_ORIGIN=https://matthewcicco.com CONTACT_MODE=draft python3 scripts/cloudflare.py
wrangler deploy --dry-run -c worker/flagship.jsonc
wrangler deploy -c worker/flagship.jsonc
```

The separate static www redirect needs a release only if its rules change. Check `build/www/_redirects` and use `wrangler deploy -c worker/www.jsonc`. Verify TLS and the redirect for a lab URL with a query string. Confirm response headers, a real 404, the six demos and contact draft behavior. Revert a bad release with the previous verified version of the affected Worker.

The contact backend is excluded from both builds. Keep the draft and LinkedIn fallback until a separate authorized setup verifies the recipient, challenge, isolation, rate limits and an end-to-end synthetic inbox receipt. See the [mail checklist](worker/README.md).
