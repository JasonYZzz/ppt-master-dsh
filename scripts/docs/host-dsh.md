# Host Surfaces — the DSH plugin contract

`@dongbi-ai/ppt-master-dsh` shows the Strategist confirmation and the Executor preview as cards inside a DSH conversation. The skill side is one command entry, `scripts/surface/cli.py`; the plugin is a thin adapter around it. Nothing here starts a server.

Three invariants hold on every host:

1. **The model never builds a confirmation payload.** It calls a tool. `surface/selection.py` projects the user's compact selection onto the recommendation's defaults.
2. **Every receipt comes from the skill's validation.** `apply_confirmation` in `confirm_ui/server.py` is the function `POST /api/confirm` always used; the page and the cards share it.
3. **The page branch stays the documented fallback.** When the plugin cannot serve a project, the model follows `workflows/generate-pptx.md` as written.

Model-facing procedure: [`references/host-playbooks.md`](../../references/host-playbooks.md) §1.

## Command protocol

One JSON request on stdin (or as the first argument), one JSON line on stdout, diagnostics on stderr. A DSH card pins the revision returned by `confirm.view` and sends it back to `confirm.submit`. A changed recommendation returns `stale_view`; the host discards the previous draft and presents the new recommendation.

| Exit code | Meaning |
|---|---|
| 0 | Served: `{"ok": true, "data": …}` |
| 3 | Refused: `{"ok": false, "error": {"code", "message", "status"}}` |
| 1 | Unexpected failure (the error object is still written) |

`python3 scripts/surface/cli.py --protocol` prints the protocol version.

| Command | Request | Returns |
|---|---|---|
| `confirm.view` | `project`, `lang?` | The active stage (`1` or `2`) and its view model |
| `confirm.submit` | `project`, `stage`, `selection`, `via`, `evidence?`, `cwd?` | `result`, `template_selection`, `confirmation`, `next` |
| `catalog.covers` | `project`, `kind`, `query`, `offset`, `limit` | One page of Stage-1 candidates with inline covers |
| `preview.slides` | `project` | The pages under `svg_output/` with their parse state |
| `preview.slide` | `project`, `names[]`, `max_dimension?`, `write?`, `cwd?` | A self-contained SVG per page |
| `status` | `project` | Confirmation, installation, pages, exports |

`project` is any directory; the plugin restricts it to the session workspace. Error codes a caller branches on: `bad_request`, `unknown_command`, `not_found`, `not_ready` (the server's own gate refused a recommendation or stage), `selection` (the selection cannot be projected), `rejected` (the server refused a payload; `message` is its wording).

`via` accepts `host`, `chat`, and `delegated`. The page owns `ui`.

## Compact selection

A card captures only what the user chose. Every omitted field takes the value the Confirm UI page initializes from the recommendation for an untouched form.

Stage 1:

```json
{
  "canvas": "ppt169",
  "prose": {"core_message": "Only fields the user edited"},
  "template": {"mode": "templates", "selection_keys": ["library:deck:中国电信"]}
}
```

Stage 2:

```json
{
  "direction": 1,
  "delivery_purpose": "balanced",
  "page_count": "12-15",
  "image_usage": ["ai", "provided"],
  "image_notes": "Cover and chapter pages use AI key visuals.",
  "image_ai_path": "auto",
  "proactive_speaker_notes": true,
  "proactive_custom_animations": false,
  "proactive_narration_audio": false,
  "generation_mode": "continuous",
  "refine_spec": false,
  "design_spec_depth": "brief",
  "template_application": "Optional, templates mode only"
}
```

Unknown fields are refused. `generation_mode: "split"` or `refine_spec: true` forces `design_spec_depth: "complete"`, as on the page.

**Scope.** The projection serves the canonical recommendation shape that the server's Stage-2 gate already requires ([`confirm_ui.md`](./confirm_ui.md)): exactly three complete `design_directions` candidates and `recommend.*` ids. A legacy shape is refused with a message, never guessed. The equivalence is pinned by `tests/test_selection_projection.py`, which drives the real page in a browser and compares what it persists with what the projection persists.

## Receipts and provenance

`confirm.submit` writes the same files the page writes, plus one sidecar:

| File | Writer | Content |
|---|---|---|
| `confirm_ui/result.json` | `apply_confirmation` | The confirmed values, unchanged in shape |
| `confirm_ui/template_selection.json` | `apply_confirmation` | Stage 1's server-resolved roots |
| `confirm_ui/confirmation.json` | `apply_confirmation` | How the confirmation arrived |

```json
{
  "schema_version": 1,
  "via": "host",
  "evidence": {
    "receipt": "dsh-answer/<session>/<callId>/<nonce>",
    "host": "dsh",
    "surface": "card:confirm:stage2"
  },
  "stage": "final",
  "status": "confirmed",
  "stage1_sha256": "…",
  "selection_sha256": "…",
  "result_sha256": "…",
  "confirmed_at": "2026-11-30T12:00:00"
}
```

`via` is a function argument, never payload data: a submitter cannot stamp its own provenance, and the HTTP route always records `ui`.

## View model

`confirm.view` returns what a card needs for the active stage.

- **Stage 1**: the seven prose fields with their recommended values and `locked` flags, the canvas options, and the template block — the default mode, per-kind candidate counts, supplied roots, and preselected keys.
- **Stage 2**: the three design directions (name, note, six-role palette, typography, generated-image direction, custom behaviors), the reading modes, page count, image sources and AI path, and the production options.
- **`labels`**: the page's own translations, read at runtime from the page's `MESSAGES` table, in the four UI languages. A card shows the same words the page shows.

`projection_ok: false` with `projection_error` means the card can display but cannot submit; the card then offers only the page fallback.

## Covers

`catalog.covers` serves one page of the Stage-1 catalog. A cover is resolved from `PPT_MASTER_DSH_COVER_LIBRARY` (a root laid out `<kind>/<id>/cover.webp`), then from the workspace's own `exports/*_cover.webp`; otherwise the item carries `cover: null` and the card draws a placeholder. Covers are downscaled to 400 px wide JPEG data URLs. They never enter `options_sha256`.

## Preview

`preview.slide` returns each page as one self-contained SVG: icons inlined and raster images embedded as data URIs, downscaled so a page stays under 400 KB. It reuses the live-preview editor's own materialization, so the card shows what the editor would show. Vector and Office-embedded images cannot be embedded for an `<img>` and are reported in `warnings`.

With `write: true` and a `cwd`, the preview is also published under `<project>/.preview/live/` and each page returns `openable`, a workspace-relative path the card turns into a `dsh-resource://file/session/<session>/<path>` address for the DSH document viewer. The authored page under `svg_output/` is never rewritten.

## Plugin

Source: [`host/dsh`](../../host/dsh). `index.js` is the Node half; `src/` is bundled by `build.mjs` into `client.js`.

| Tool | Returns |
|---|---|
| `ppt_master_dsh_confirm({ project })` | `confirmed` with `result` (and `template_selection` for Stage 1), `pending`, or `error` |
| `ppt_master_dsh_preview({ project, pages?, budget_s?, delivered? })` | `approve`, `revise` with `requests`, `none` with a reason, or `empty` |
| `ppt_master_dsh_surface_status({ project })` | The project's confirmation, installation, pages, and exports |

Configuration, in the profile patch:

| Key | Default |
|---|---|
| `python` | `PPT_MASTER_DSH_PYTHON`, then the skill’s `.venv` interpreter when present, then the DSH primary runtime's Python (`DSH_PRIMARY_RUNTIME`), then the runtime's `python3` (`python` on Windows); the WindowsApps stub is skipped |
| `skillDir` | `PPT_MASTER_DSH_SKILL_DIR`, then `<DSH_SKILL_DIR>/ppt-master-dsh`, then `~/.dsh/skills/ppt-master-dsh` |
| `coverLibrary` | `PPT_MASTER_DSH_COVER_LIBRARY`, then the bundled `assets/template-covers` directory |
| `allowProjectsOutsideWorkspace` | `false` |

One tool call drives every card round through `ctx.userQuestions`: gallery pages, a rejected submit. Each round is a blocking question without a call id, so DSH's card registry creates a fresh card per round; an answer must echo its card's nonce, so a stale card can never act for a newer one. The user's “稍后继续”, a closed card, or a cancelled turn ends the call with a `pending` result.

`ppt_master_dsh_preview` is the one timed surface: `budget_s` asks through `askTimed` under the tool call's own id, so the wait can end by itself. Editing a change request freezes the countdown (the card calls the carrier's `engage`), like the stock question card. Pages whose combined payload exceeds the card's budget keep their sidebar address and drop only their inline SVG.

The card is registered on `conversation.composer` at priority -90 and selects only questions whose id starts with `ppt-master-dsh:` and whose `detail` is the host half's JSON envelope.

## Tests

```bash
tools/regression.sh                                   # integrity gate, skill tests, plugin tests
PPT_MASTER_DSH_TEST_PYTHON=<venv>/bin/python tools/regression.sh   # adds the Node ↔ Python contract test
CARDS_TEST=1 tools/regression.sh                      # adds the browser regression of the cards
```

| Suite | Covers |
|---|---|
| `tests/test_confirmation_provenance.py` | The extracted functions match the routes; provenance is recorded and cannot be forged |
| `tests/test_selection_projection.py` | Stage 1 and Stage 2 projection; page equivalence through a real browser |
| `tests/test_surface_cli.py` | Every command over stdio, including refusals |
| `host/dsh/test/*.test.mjs` | The host half: runtime lookup, path rules, bridge, ask, both loops, and the contract against the real skill |
| `host/dsh/test/client/cards_test.py` | The built cards in Chrome against real view models |

The host batches long reviews into cards of up to 24 pages. Next opens the following batch. Approve is available on the last batch if every requested page has a usable preview. The result includes the original one-based `reviewed_pages` and `scope` (`all` or `selected`). Fix failed pages before approving.
