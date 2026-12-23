.PHONY: help ci install dev-install uninstall dev build format format-check lint lint-fix typecheck linkcheck lighthouse test test-unit test-e2e test-count browsers pdf-check pdf clean sandbox sandbox-check loop test-loop review merged

help: ## List all targets
	@bash scripts/make-help.sh Makefile

# --- Dependencies ---------------------------------------------------------

ci: ## Install dependencies exactly as locked (same as CI)
	npm ci

install: ## Add a runtime dependency: make install PKG=<name>
	@bash scripts/deps.sh install $(PKG)

dev-install: ## Add a dev dependency: make dev-install PKG=<name>
	@bash scripts/deps.sh dev-install $(PKG)

uninstall: ## Remove a dependency: make uninstall PKG=<name>
	@bash scripts/deps.sh uninstall $(PKG)

# --- Site -----------------------------------------------------------------

dev: ## Start the local dev server
	npm run dev

build: ## Build the production site into dist/
	npm run build

# --- Checks (CI runs these on every PR) ------------------------------------

format: ## Format code and config with Prettier (rewrites files)
	@bash scripts/format.sh write

format-check: ## Fail if any file is not formatted (CI)
	@bash scripts/format.sh check

lint: ## Fail on any ESLint error or warning (CI)
	@bash scripts/lint.sh check

lint-fix: ## Apply ESLint's automatic fixes (rewrites files)
	@bash scripts/lint.sh fix

typecheck: ## Fail on any astro check error or warning (strict TypeScript)
	@bash scripts/typecheck.sh

linkcheck: ## Check internal links and anchors in dist/ and the repo's Markdown
	@bash scripts/linkcheck.sh

lighthouse: ## Audit dist/ with Lighthouse CI against the score thresholds
	@bash scripts/lighthouse.sh

test: ## Run the unit tests, then the end-to-end tests (needs dist/)
	@bash scripts/test-unit.sh
	@bash scripts/test-e2e.sh

test-unit: ## Run the Vitest unit tests in tests/unit/
	@bash scripts/test-unit.sh

test-e2e: ## Run the Playwright + axe tests in tests/e2e/ against dist/ [GREP=<pattern>]
	@GREP="$(GREP)" bash scripts/test-e2e.sh

test-count: ## Print how many tests the files in tests/ define (counts the calls, runs nothing)
	@bash scripts/test-count.sh

browsers: ## Install the Chromium headless shell the e2e tests use
	@bash scripts/browsers.sh

pdf-check: ## Fail if any guide breaks the content rules or changed after its PDF was rebuilt
	@bash scripts/check-pdf-fresh.sh

# --- PDF guide --------------------------------------------------------------

pdf: ## Rebuild every guide's public/<guide>.pdf [GUIDE=<guide>]
	@bash scripts/build-pdf.sh $(GUIDE)

clean: ## Remove build/ intermediates (keeps the committed PDF)
	rm -rf build

# --- Stage 2 loop -----------------------------------------------------------

sandbox: ## Build the sbx template the Stage 2 loop runs in (needs sbx)
	@bash scripts/sandbox.sh

sandbox-check: ## Check the Stage 2 sandbox boundary in a fresh sandbox (needs sbx; about US$0.01)
	@bash scripts/sandbox-check.sh

loop: ## Run the Stage 2 loop on a Ready brief, from main; opens a PR: BRIEF=<name>.md [MAX_ITER= ITER_USD= MAX_USD=]
	@bash scripts/loop.sh $(BRIEF)

test-loop: BRIEF ?= tests/loop/smoke.md
test-loop: ## Test the loop itself from this branch; no push, no PR; costs API spend, not in make test [BRIEF=<path>, default the smoke test]
	@bash scripts/loop.sh --test $(BRIEF)

review: ## Check out a PR, build it and serve it locally (bot PRs get no Cloudflare preview): PR=<n>
	@bash scripts/review.sh $(PR)

# --- Git --------------------------------------------------------------------

merged: ## After a PR merges: switch to main, pull, delete the branch [BRANCH=<name>]
	@bash scripts/merged.sh $(BRANCH)
