# @dongbi-ai/ppt-master-dsh

The DSH plugin for the `ppt-master-dsh` skill. It shows the Strategist confirmation and the Executor preview as cards inside the conversation, so nothing starts a local server and nobody opens a browser page.

```
conversation card ──answer──▶ index.js (tools) ──JSON over stdio──▶ scripts/surface/cli.py
                                                                    │
                                                    confirm_ui/server.py validation
                                                                    │
                                                     result.json + confirmation.json
```

The skill owns every decision: [`scripts/docs/host-dsh.md`](../../scripts/docs/host-dsh.md) is the contract, and [`references/host-playbooks.md`](../../references/host-playbooks.md) §1 is what the model follows.

## Layout

| Path | Role |
|---|---|
| `index.js` | Node half: registers `ppt_master_dsh_confirm`, `ppt_master_dsh_preview`, `ppt_master_dsh_surface_status` |
| `lib/locate.js` | Finds the interpreter and the skill the way the skill's own commands do |
| `lib/bridge.js` | Runs one command; maps refusals, missing dependencies, and unusable interpreters |
| `lib/confirm.js`, `lib/preview.js` | The question loops that drive every card round inside one tool call |
| `lib/ask.js` | `ctx.userQuestions` wrapper: timed wait, nonce envelope, free-text fallback |
| `src/` | Browser half: `ConfirmCard`, `Gallery`, `PreviewCard`, styles, chrome strings |
| `client.js` | Built module; DSH serves this file as `exports["./client"]` |
| `build.mjs` | esbuild: `src/index.js` to one classic script that registers itself through `window.__ModuleLoader` |
| `test/` | Node tests, the contract test against the real skill, and the browser regression |

## Install

1. Install the skill where DSH discovers it: `~/.dsh/skills/ppt-master-dsh` (or `$DSH_SKILL_DIR/ppt-master-dsh`). A symlink to a checkout works.
2. Lay the skill's own environment beside `SKILL.md` — the plugin and the skill's commands both pick it up automatically:

   ```bash
   cd /path/to/ppt-master-dsh
   python3 -m venv .venv
   .venv/bin/pip install -r requirements.txt   # Windows: .venv\Scripts\pip
   ```

   Without a `.venv`, the plugin falls back to `PPT_MASTER_DSH_PYTHON`, the DSH primary runtime's Python, then PATH `python3`; set `python` in the profile patch to pin one.
3. Install the plugin into the profile. From a checkout:

   ```bash
   dsh plugin --profile web add /path/to/ppt-master-dsh/host/dsh
   ```

   or add it as a dependency and enable it in `cordis.patch.yml`. The bundle's own patch inserts the entry `ppt-master-dsh`.

   For macOS Desktop, package the plugin with `npm pack` from `host/dsh`, keep the tarball at a persistent path, and install it into the initialized `~/.dsh/profiles/desktop` using the pnpm bundled with DeepSeek Harness. Add the package name to that profile’s existing `dsh.profile.bundles` array and reopen Desktop. The CLI example above targets the Web profile.

   On macOS verify native extension imports with `.venv/bin/python -c "import lxml.etree, PIL.Image, pymupdf, pptx"`. If macOS reports a signing Team ID mismatch, create the skill environment with a standalone CPython installation. Document conversion and narrated exports also need Pandoc and ffprobe respectively on the skill process PATH.

4. Allow the three tools for the preset. In DBMind, add `ppt_master_dsh_confirm`, `ppt_master_dsh_preview`, and `ppt_master_dsh_surface_status` to the Gateway `allowedTools` and include the plugin's `./client` module in the web build (`examples/web/scripts/build.mjs`), as the existing `db-ppt` extension does.

Optional configuration, in the profile patch:

```yaml
- insert:
    - id: ppt-master-dsh
      name: '@dongbi-ai/ppt-master-dsh'
      config:
        python: /opt/venv/bin/python
        skillDir: /opt/skills/ppt-master-dsh
        coverLibrary: /opt/ppt-templates/workspaces
        allowProjectsOutsideWorkspace: false
```

## Develop

```bash
npm install                 # esbuild for the build; react for the test harness only
npm run build               # writes client.js
npm test                    # host half
PPT_MASTER_DSH_TEST_PYTHON=/path/to/venv/bin/python npm test   # adds the contract test
/path/to/venv/bin/python test/client/cards_test.py           # cards in Chrome
```

`client.js` is committed so an install needs no build step. Rebuild it after changing `src/`.

## What is verified where

| Claim | Verified by |
|---|---|
| The cards render, answer, page, resume, and refuse | `test/client/cards_test.py`, Chrome against real view models |
| The host half drives every round and never submits a stale card | `test/loops.test.mjs` |
| The tools work against the real skill | `test/contract.test.mjs` |
| A self-contained SVG renders in the card | The same browser test |
| Local macOS Desktop 0.2.2-rc.5 | The installed 0.1.1 bundle was exercised in Electron with db-ppt 2.4.0 present. The smoke run covered a rejected stale card, template selection, final confirmation, page-specific revision, editable export, and both pages opening in the Office sidebar. |
| DBMind Web and other operating systems | Run the same acceptance flow on each target deployment. |
