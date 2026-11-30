# @dongbi-ai/db-ppt-master-dsh

The DSH plugin for the `db-ppt-master` skill. It shows the Strategist confirmation and the Executor preview as cards inside the conversation, so nothing starts a local server and nobody opens a browser page.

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
| `index.js` | Node half: registers `ppt_confirm`, `ppt_preview`, `ppt_surface_status` |
| `lib/locate.js` | Finds the interpreter and the skill the way the skill's own commands do |
| `lib/bridge.js` | Runs one command; maps refusals, missing dependencies, and unusable interpreters |
| `lib/confirm.js`, `lib/preview.js` | The question loops that drive every card round inside one tool call |
| `lib/ask.js` | `ctx.userQuestions` wrapper: timed wait, nonce envelope, free-text fallback |
| `src/` | Browser half: `ConfirmCard`, `Gallery`, `PreviewCard`, styles, chrome strings |
| `client.js` | Built module; DSH serves this file as `exports["./client"]` |
| `build.mjs` | esbuild: `src/index.js` to one classic script that registers itself through `window.__ModuleLoader` |
| `test/` | Node tests, the contract test against the real skill, and the browser regression |

## Install

1. Install the skill where DSH discovers it: `~/.dsh/skills/db-ppt-master` (or `$DSH_SKILL_DIR/db-ppt-master`).
2. Give the runtime a Python with the skill's requirements: `pip install -r requirements.txt`. The plugin uses the runtime's `python3` (`python` on Windows) unless `python` is configured.
3. Install the plugin into the profile. From a checkout:

   ```bash
   dsh plugin add /path/to/db-ppt-master/host/dsh
   ```

   or add it as a dependency and enable it in `cordis.patch.yml`. The bundle's own patch inserts the entry `db-ppt-master`.

4. Allow the three tools for the preset. In DBMind, add `ppt_confirm`, `ppt_preview`, and `ppt_surface_status` to the Gateway `allowedTools` and include the plugin's `./client` module in the web build (`examples/web/scripts/build.mjs`), as the existing `db-ppt` extension does.

Optional configuration, in the profile patch:

```yaml
- insert:
    - id: db-ppt-master
      name: '@dongbi-ai/db-ppt-master-dsh'
      config:
        python: /opt/venv/bin/python
        skillDir: /opt/skills/db-ppt-master
        coverLibrary: /opt/ppt-templates/workspaces
        allowProjectsOutsideWorkspace: false
```

## Develop

```bash
npm install                 # esbuild for the build; react for the test harness only
npm run build               # writes client.js
npm test                    # host half
DB_PPT_MASTER_TEST_PYTHON=/path/to/venv/bin/python npm test   # adds the contract test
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
| The same inside DSH Desktop, DBMind Web, and the document viewer | Not verified here; see the first-week list in the implementation plan |
