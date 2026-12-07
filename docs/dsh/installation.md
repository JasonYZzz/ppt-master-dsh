# ppt-master-dsh

The DSH plugin for the `ppt-master-dsh` skill. Its conversation cards cover requirements, template and design selection, slide review, and opening the delivered PowerPoint. The plugin invokes the skill through a local command over stdio.

```
conversation card ──answer──▶ index.js (tools) ──JSON over stdio──▶ scripts/surface/cli.py
                                                                    │
                                                    confirm_ui/server.py validation
                                                                    │
                                                     result.json + confirmation.json
```

The skill owns every decision: [`docs/dsh/host-contract.md`](host-contract.md) is the contract, and [`references/host-playbooks.md`](../../references/host-playbooks.md) §1 is what the model follows.

## Layout

| Path | Role |
|---|---|
| `index.js` | Node half: registers `ppt_master_dsh_confirm`, `ppt_master_dsh_preview`, `ppt_master_dsh_surface_status` |
| `lib/locate.js` | Finds the interpreter and the skill the way the skill's own commands do |
| `lib/bridge.js` | Runs one command; maps refusals, missing dependencies, and unusable interpreters |
| `lib/confirm.js`, `lib/preview.js` | The question loops that drive every card round inside one tool call, including saving and restoring drafts |
| `lib/confirmModel.js` | The initial card draft of a stage and the three-way merge of a saved draft; shared with the browser half |
| `lib/ask.js` | `ctx.userQuestions` wrapper: timed wait, nonce envelope, free-text fallback |
| `src/` | React cards, template and style galleries, `DesignStudio`, `SamplePage`, styling, and localized strings |
| `client.js` | Built module; DSH serves this file as `exports["./client"]` |
| `build.mjs` | esbuild: `src/index.js` to one classic script that registers itself through `window.__ModuleLoader__` |
| `test/` | Node tests, the contract test against the real skill, the browser regression, and the card measurements |

## Install

### Public package

In DSH, open **Plugins → Add plugin** and paste the [v0.2.3 package URL](https://github.com/JasonYZzz/ppt-master-dsh/releases/download/v0.2.3/ppt-master-dsh-0.2.3.tgz). For a local Web profile, run `dsh plugin --profile web add https://github.com/JasonYZzz/ppt-master-dsh/releases/download/v0.2.3/ppt-master-dsh-0.2.3.tgz`. You can also enable Custom plugin indexes and add `https://jasonyzzz.github.io/ppt-master-dsh/index.json` in **Plugins → Discover**. The tested host version is `0.2.2-rc.5`. Enable PPT Master DSH in the installed plugins list.

Install standalone Python 3.12, then invoke `/ppt-master-dsh` in a new DSH session and ask it to initialize PPT Master DSH. Run the printed setup command or authorize the session to do so. Setup creates a private environment under `$DSH_HOME/ppt-master-dsh/runtime/<version>` (default `~/.dsh`). Retry the command after resolving a failed pip download. Custom profiles can supply a preconfigured interpreter using `python` below. For a project confirmed with a previous template catalog, set `skillDir` to the original skill checkout so the plugin can validate the original receipt.

Try the five-slide [Kimi Slides product design brief](../../examples/first-deck.md) in a workspace with a DSH model configured. The public archive includes generic templates. For a private Web installation with the full checkout catalog, run `python3 tools/pack-dsh-release.py --local-catalog dist/local-web` and install that tarball into the Web profile. Import or register your own brand and deck templates separately. For local builds, run `python3 tools/pack-dsh-release.py` from the repository root after installing the locked Node dependencies. Install the `.tgz` under `dist/` to test the bundled skill.

### Source checkout

1. Install the skill at `~/.dsh/skills/ppt-master-dsh` or `$DSH_SKILL_DIR/ppt-master-dsh`. A symlink to a checkout works. Use the skill and plugin from the same checkout for upgrades and rollbacks.
2. Lay the skill's own environment beside `SKILL.md` — the plugin and the skill's commands both pick it up automatically:

   ```bash
   cd /path/to/ppt-master-dsh
   python3 -m venv .venv
   .venv/bin/pip install -r requirements.txt   # Windows: .venv\Scripts\pip
   ```

   The plugin checks the profile's `python` setting first, then `PPT_MASTER_DSH_PYTHON`, the skill's `.venv`, the DSH primary runtime, and the Python executables on `PATH`.
3. Install the plugin into the profile. From a checkout:

   ```bash
   dsh plugin --profile web add /path/to/ppt-master-dsh/host/dsh
   ```

   or add it as a dependency and enable it in `cordis.patch.yml`. The bundle's own patch inserts the entry `ppt-master-dsh`.

   For macOS Desktop, package the plugin with `npm pack` from `host/dsh`, keep the tarball at a persistent path, and install it into the initialized `~/.dsh/profiles/desktop` using the pnpm bundled with DeepSeek Harness. Add the package name to that profile’s existing `dsh.profile.bundles` array and reopen Desktop. The CLI example above targets the Web profile.

   On macOS verify native extension imports with `.venv/bin/python -c "import lxml.etree, PIL.Image, pymupdf, pptx"`. If macOS reports a signing Team ID mismatch, create the skill environment with a standalone CPython installation. Document conversion and narrated exports also need Pandoc and ffprobe respectively on the skill process PATH.

4. Allow the three tools for the preset. For custom hosts with a tool allowlist, enable `ppt_master_dsh_confirm`, `ppt_master_dsh_preview`, and `ppt_master_dsh_surface_status`. Load the plugin’s `./client` export to display its cards.

Optional configuration, in the profile patch:

```yaml
- insert:
    - id: ppt-master-dsh
      name: 'ppt-master-dsh'
      config:
        python: /opt/venv/bin/python
        skillDir: /opt/skills/ppt-master-dsh
        coverLibrary: /opt/ppt-templates/workspaces
        allowProjectsOutsideWorkspace: false
```

## Develop

Run these commands from `host/dsh/`.

```bash
npm ci                      # install locked build and test dependencies
npm run build               # writes client.js
npm test                    # host half
PPT_MASTER_DSH_TEST_PYTHON=/path/to/venv/bin/python npm test   # adds the contract test
/path/to/venv/bin/python test/client/cards_test.py           # cards in Chrome
/path/to/venv/bin/python test/client/measure_cards.py         # card heights and first-screen primary action
```

Install Python Playwright and Chrome or Playwright Chromium for the browser checks. The package ships the tracked `client.js`. Rebuild and commit it after changing `src/` or `lib/confirmModel.js`.

## What is verified where

| Claim | Verified by |
|---|---|
| The cards render, answer, page, pause, save, restore, and refuse | `test/client/cards_test.py`, Chrome against real view models, driven by real clicks and key presses |
| A request typed on page 2 is sent for page 2, its file, and the words as typed | The same browser test |
| A pending request blocks “下一批” and “批准整稿”; a double click sends once; a failed send keeps the words | The same browser test |
| Text, primary button, and error reach 4.5:1 and the focus ring 3:1, light and dark, including the footer over the worst backdrop | The same browser test |
| Reduce transparency, increase contrast, and reduce motion fall back as specified; 360 / 520 / 720 px cards and the largest host font size keep the primary action on the first screen | The same browser test |
| The host half drives every round, never submits a stale card, refuses a request it cannot trust, and only flags `export_allowed` for an explicit whole-deck approval | `test/loops.test.mjs` |
| A draft saved in one session is restored in another and closed by the receipt | `test/contract.test.mjs` against the real skill |
| The tools work against the real skill | `test/contract.test.mjs` |
| A self-contained SVG renders in the card | The same browser test |
| Required images and revision-bound export | `scripts/tests/test_dsh_delivery.py` and the recorded macOS Desktop 0.2.0 smoke run. See the [desktop acceptance record](../design/DSH桌面第二期升级实施计划.md). |
| Custom Web deployments | Run the desktop acceptance flow in each target environment. |
