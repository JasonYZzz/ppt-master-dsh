# Repository Guidelines

## Project Structure

- `SKILL.md` is the DeepSeek Harness (DSH) skill entry point. `workflows/` defines the presentation workflow, and `references/` contains host playbooks and design guidance. Start at `docs/README.md` for the technical guides and design records.
- `scripts/` contains the Python tools for source conversion, slide validation, and editable PPTX export. `scripts/surface/cli.py` is the plugin’s JSON-over-stdio entry point. See `docs/dsh/host-contract.md` for the contract.
- `host/dsh/` contains the plugin. Its host adapter lives in `index.js` and `lib/`, and its React cards live in `src/`. Tests live in `scripts/tests/` and `host/dsh/test/`.
- `templates/` contains reusable slide assets. `assets/template-covers/` contains bundled template previews.

## Setup and Development

Run these commands from the repository root.

- `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt` sets up the Python runtime.
- `npm --prefix host/dsh ci` installs the locked plugin dependencies.
- `npm --prefix host/dsh run build` bundles the card client with esbuild. Commit the rebuilt `host/dsh/client.js` after changing `src/` or `lib/confirmModel.js` inside the plugin.

## Coding Style

Use four spaces and `snake_case` for Python functions and modules. Use two spaces and ES module imports in plugin code. Use `camelCase` for JavaScript functions and `PascalCase` for React components, such as `PreviewCard.jsx`. Keep CLI stdout to one JSON response line and send diagnostics to stderr.

## Testing

- `tools/regression.sh` runs the attribution check, Python `unittest` discovery, plugin build, and Node tests with the Python contract check.
- `PATTERN=test_surface_cli.py PLUGIN=0 tools/regression.sh` runs a focused Python check. Name Python test files `test_*.py` and Node test files `*.test.mjs`. `npm --prefix host/dsh test` runs the plugin tests directly.
- `CARDS_TEST=1 tools/regression.sh` adds the browser regression. It requires Python Playwright and Chrome or Chromium.

## Commits and Pull Requests

Use short, imperative commit subjects, for example `Add the DSH plugin host half`. In PRs, describe the behavior change, link any related issue, and report the checks you ran. Include screenshots for card changes. Keep credentials in the ignored `.env` file and generated project files under `projects/`.
