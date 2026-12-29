.PHONY: reproduce verify site test guard
RESEARCH_ID ?= VP-2026-001
reproduce: ## Rerun a study from its frozen data and compare with the published results
	python3 scripts/reproduce.py $(RESEARCH_ID)
site:
	npm ci && npm run build
test:
	npm test && python3 -m unittest discover -s tests/pipeline -v
guard:
	scripts/guard.sh
