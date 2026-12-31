PYTHON ?= python3
.PHONY: generate test build preview
generate:
	$(PYTHON) scripts/generate.py
	$(PYTHON) scripts/events.py
	$(PYTHON) -m warehouse.run
test:
	node --test tests/*.mjs
	$(PYTHON) tests/validate.py
	$(PYTHON) -m warehouse.run --check
	$(PYTHON) -m unittest discover tests
build: generate test
	git diff --exit-code -- docs/lab/ledger.json docs/lab/replay.json docs/lab/events.json
preview:
	$(PYTHON) -m http.server 8742 --bind 127.0.0.1 --directory docs

.PHONY: cloudflare
cloudflare:
	$(PYTHON) scripts/cloudflare.py
