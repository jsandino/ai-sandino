# Prerequisites

Tools to install locally. Nothing in this repo installs system tools for you;
scripts report what is missing and stop.

## Everyone

| Tool | Version | Install (macOS) |
|---|---|---|
| Node.js | 24.x (pinned in `.nvmrc`; CI uses the same file) | `nvm install && nvm use` (reads `.nvmrc`), or [nodejs.org](https://nodejs.org) |
| make | any | Ships with Xcode Command Line Tools: `xcode-select --install` |
| GitHub CLI (`gh`) | any, signed in | `brew install gh && gh auth login`; used by `make merged` |
| Google Chrome | current | Needed by `make lighthouse`; set `CHROME_PATH` if it's installed somewhere unusual |

Then run `make ci` to install the project's dependencies and git hooks.

## PDF guides only

Needed to rebuild a companion PDF (`make pdf`, or the pre-commit hook when
guide source changes). If you only work on the site, you can skip these.

| Tool | Used for | Install (macOS) |
|---|---|---|
| pandoc | Markdown → LaTeX → PDF | `brew install pandoc` |
| xelatex (MacTeX) | Typesetting engine | `brew install --cask mactex-no-gui`, then restart the shell so `/Library/TeX/texbin` is on `PATH` |
| mmdc (Mermaid CLI) | Pre-rendering Mermaid diagrams | `npm install -g @mermaid-js/mermaid-cli` (it bundles headless Chromium; set `PUPPETEER_EXECUTABLE_PATH` if Chromium fails to launch) |

Check everything is on `PATH`:

```bash
pandoc --version && xelatex --version && mmdc --version
```

## Stage 2 loop only

Needed to build the loop's sandbox (`make sandbox`) and, later, to run the
loop. If you don't run the loop, you can skip this.

| Tool | Version | Install (macOS) |
|---|---|---|
| Docker Sandboxes (`sbx`) | v0.57.0 (pinned; see [`development.md`](development.md#sandbox-host-sbx)) | `brew install docker/tap/sbx`, then `sbx login` |

Requirements: macOS 14 (Sonoma) or later on Apple silicon, Homebrew, and a
Docker account (free for local sandboxes; Docker Desktop is not needed).
`make sandbox` also uses Node on the host (listed under **Everyone**) to
read `sbx diagnose`'s report.
Everything after installing (settings, secrets, network policy, the bot
account) is in [`development.md`](development.md#stage-2-loop-setup).

Check it's installed and signed in:

```bash
sbx version && sbx diagnose | grep Authentication
```
