# Host Surfaces — the DSH plugin contract

`ppt-master-dsh` shows the Strategist confirmation and the Executor preview as cards inside a DSH conversation. The skill side is one command entry, `scripts/surface/cli.py`; the plugin is a thin adapter around it. Nothing here starts a server.

Three invariants hold on every host:

1. **The model never builds a confirmation payload.** It calls a tool. `surface/selection.py` projects the user's compact selection onto the recommendation's defaults.
2. **Every receipt comes from the skill's validation.** `apply_confirmation` in `confirm_ui/server.py` is the function `POST /api/confirm` always used; the page and the cards share it.
3. **The page branch stays the documented fallback.** When the plugin cannot serve a project, the model follows `workflows/generate-pptx.md` as written.

Model-facing procedure: [`references/host-playbooks.md`](../../references/host-playbooks.md) §1.

## Command protocol

One JSON request on stdin (or as the first argument), one JSON line on stdout, diagnostics on stderr. A DSH card sends the revision from `confirm.view` to `confirm.submit`. A changed recommendation returns `stale_view`. The host reopens the card with the new recommendation and reconciles edited fields against their previous defaults.

| Exit code | Meaning |
|---|---|
| 0 | Served: `{"ok": true, "data": …}` |
| 3 | Refused: `{"ok": false, "error": {"code", "message", "status"}}` |
| 1 | Unexpected failure (the error object is still written) |

`python3 scripts/surface/cli.py --protocol` prints the protocol version.

| Command | Request | Returns |
|---|---|---|
| `confirm.view` | `project`, `lang?` | The active stage (`1` or `2`), its view model, and `draft`: the saved host draft for that stage, or `null` |
| `confirm.submit` | `project`, `stage`, `selection`, `via?`, `evidence?`, `revision?`, `design_version?` | `result`, `template_selection`, `confirmation`, `next`; closes the confirm draft |
| `catalog.covers` | `project`, `kind`, `query`, `offset`, `limit`, optional `selected_keys` and `lang` | Stage-1 candidates with inline covers |
| `preview.slides` | `project`, `purpose?` | Slide parse states, required-image statuses, and saved review drafts. With `purpose: "final"` and slides present, starts a review and returns `revision` and `review_id` |
| `preview.slide` | `project`, `names[]`, `max_dimension?`, `write?`, `cwd?` | A self-contained SVG per page |
| `preview.approve` | `project`, `revision`, `receipt`, `pages`, `review_id` | Records approval for the reviewed project revision and full page list |
| `delivery.publish` | `project`, `revision`, `publish` | Runs native export for the approved revision, or returns its matching successful publication. Returns the PPTX path, report path and postflight status. |
| `assets.claim` | `project`, `filename` | A claim for a required image and a `dispatch` flag. Call the provider only when the flag is true |
| `assets.finish` | `project`, `filename`, `claim`, `source` or `error`, optional `provider_task` | Settles the claim using the project-local provider output or the provider error |
| `draft.read` | `project`, `kind`, `key?` | One stored draft document, or `null` |
| `draft.write` | `project`, `kind`, `key?`, `draft`, `base_version?`, `session?` | `{version, saved_at}`; refuses a stale version |
| `draft.clear` | `project`, `kind`, `key?`, `base_version?`, `all?` | `{cleared}` |
| `status` | `project` | Confirmation, drafts, installation, pages, required image placement, exports |

`project` is any directory; the plugin restricts it to the session workspace. Error codes a caller branches on: `bad_request`, `unknown_command`, `not_found`, `not_ready` (the server's own gate refused a recommendation or stage), `selection` (the selection cannot be projected), `rejected` (the server refused a payload; `message` is its wording), `stale_view` (the recommendation changed since the view), `draft_conflict` (status 409; `details.current` carries the document that is stored).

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
  "visual_style_override": "ink-wash",
  "delivery_purpose": "balanced",
  "page_count": "12-15",
  "image_usage": ["ai", "provided"],
  "ai_requirement": "required",
  "required_assets": [{"id": "ai-cover", "page": 1, "purpose": "Cover illustration"}],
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

Use catalog IDs for `visual_style_override` and `rendering_override`. With AI enabled, `ai_requirement` can be `allowed` or `required`. Required assets use unique `ai-…` IDs, one-based page numbers, and a purpose. The skill assigns `<id>.png` as the filename. `image_notes_origin` can be `recommended` or `user`. When sources change, the skill clears obsolete recommended notes and keeps user notes. Stage 2 advertises `design_version: 3`. A tile selection may include `palette_source` (`sample` or `direction`). The sample supplies the six slide roles. Direction mode keeps the candidate colors for production. The style picker always displays the original preset image. Installed templates and explicitly designated colors retain the direction palette. With a source set, an enabled AI source inherits the catalog paired rendering unless its direction marks an explicit preference. A rendering preset overrides that default, and `rendering_override: "direction"` selects the original strategy. Omitting `palette_source` preserves the previous independent choices. A client with an older version that attempts to submit a saved draft containing new required-image or style overrides receives `version_mismatch`.

Unknown fields are refused. `generation_mode: "split"` or `refine_spec: true` forces `design_spec_depth: "complete"`, as on the page.

**Scope.** The projection serves the canonical recommendation shape that the server's Stage-2 gate already requires ([`confirm_ui.md`](../tools/confirm_ui.md)): exactly three complete `design_directions` candidates and `recommend.*` ids. A legacy shape is refused with a message, never guessed. The equivalence is pinned by `tests/test_selection_projection.py`, which drives the real page in a browser and compares what it persists with what the projection persists.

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
- **Stage 2** includes the three design directions, visual style and rendering catalogs with samples, reading modes, page count, image sources and AI path, and production options.
- **`labels`**: the page's own translations, read at runtime from the page's `MESSAGES` table, in the four UI languages. A card shows the same words the page shows.

`projection_ok: false` with `projection_error` means the card can display but cannot submit; the card then offers only the page fallback.

## Covers

Stage 1 exposes localized visual style samples in `model.visual_styles`. A brief may submit an optional `preferred_visual_style` catalog ID alongside its workspace selection. Stage 2 inherits that preference as its initial visual style. An explicit `visual_style_override` replaces it, and an empty string restores the selected direction. The sample palette applies by default subject to existing template and color constraints.

`catalog.covers` serves one page of the Stage-1 catalog. With `kind: featured`, the response contains up to five real candidates, prioritizing `selected_keys` and project-specified roots before filling across categories. The initial confirmation model carries the same preview data under `template.featured`. A cover is resolved from the workspace's own `exports/*_cover.webp`, then from the matching `PPT_MASTER_DSH_COVER_LIBRARY` entry (a root laid out `<kind>/<id>/cover.webp`); a local workspace sharing a built-in ID uses only its own cover. Details display this original `cover`. The optional `poster` field carries the curated 4:5 gallery artwork from the built-in candidate’s `poster.webp`. The gallery prefers it when the workspace has no cover override. The category's `posters.json` supplies Chinese display names, use cases, and searchable cover subjects. Local and explicit candidates keep their own identities. Unavailable images use null and the corresponding view shows a placeholder. Covers are downscaled to 400 px wide JPEG data URLs. They never enter `options_sha256`.

## Preview

`preview.slide` returns each page as one self-contained SVG: icons inlined and raster images embedded as data URIs, downscaled so a page stays under 400 KB. It reuses the live-preview editor's own materialization, so the card shows what the editor would show. Vector and Office-embedded images cannot be embedded for an `<img>` and are reported in `warnings`.

With `write: true` and a `cwd`, the preview is also published under `<project>/.preview/live/` and each page returns `openable`, a workspace-relative path the card turns into a `dsh-resource://file/session/<session>/<path>` address for the DSH document viewer. The authored page under `svg_output/` is never rewritten.

## Required images and export

Required images must appear as AI rows in the design spec and in the prompt manifest. A host image request uses `assets.claim` before contacting the provider and `assets.finish` after success or failure. The job ledger lives in `confirm_ui/host_image_jobs.json`. `status` and `preview.slides` report the required assets, including whether their files are referenced on the designated slides.

Final approval records the whole-deck review in `confirm_ui/final_review.json` against the reviewed project revision. For DSH-managed projects, PPTX export checks that revision before export and checks it again before publishing the editable deck. It verifies required image relationships on the corresponding PPTX pages before publishing.

## Drafts

What a user types on a card and has not submitted yet is a draft. It lives under `<project>/.surface-drafts/`, apart from every receipt under `confirm_ui/`: only the server's validation writes a receipt, and a draft is never read as a decision.

| Kind | Key | Holds |
|---|---|---|
| `confirm` | one per project | The stage, the recommendation `revision`, the typed `fields`, and the `baseline` (the recommendation's own values when the draft was saved) |
| `review` | one per preview: a hash of its purpose and page set | The purpose, the requested pages, the batch offset, the current page, the requests, and a `signature` of the batch pages (file and mtime) |

Every write carries `base_version`, the version its writer last saw (`null` when it saw no draft). Any other stored version is a `draft_conflict` that returns the current document, so an older session can never overwrite a newer draft; the user is told and may save again against the version that won. `confirm.submit` closes the confirm draft with the receipt, whichever channel carried the submit. A preview verdict consumes the draft of its own key, and a whole-deck approval in the final review closes every review draft.

A draft is applied only where it belongs. A confirm draft is merged onto the current recommendation: the fields the user edited are carried over, an untouched field keeps the new recommendation, and the fields whose recommendation moved since — above all those the user also edited — are named on the card for checking. A review draft applies to the same purpose and the same pages only; pages that were redrawn or removed since it was saved are reported in `diff`, and the requests on them are flagged for checking before they are sent.

## Plugin

Source: [`host/dsh`](../../host/dsh). `index.js` is the Node half; `src/` is bundled by `build.mjs` into `client.js`.

| Tool | Returns |
|---|---|
| `ppt_master_dsh_confirm({ project })` | `confirmed` with `result` (and `template_selection` for Stage 1), or `pending` with `draft_saved` |
| `ppt_master_dsh_preview({ project, purpose?, pages?, budget_s?, delivered? })` | `reviewed` (`approve` or `revise` with `requests`), `skipped`, `paused`, `incomplete`, `closed`, or `empty`; always `export_allowed` |
| `ppt_master_dsh_surface_status({ project })` | The project's confirmation, drafts, installation, pages, exports, and a `resume` hint per draft |

Configuration, in the profile patch:

| Key | Default |
|---|---|
| `python` | `PPT_MASTER_DSH_PYTHON`, then the skill’s `.venv` interpreter when present, then the DSH primary runtime's Python (`DSH_PRIMARY_RUNTIME`), then the runtime's `python3` (`python` on Windows); the WindowsApps stub is skipped |
| `skillDir` | `PPT_MASTER_DSH_SKILL_DIR`, then `<DSH_SKILL_DIR>/ppt-master-dsh`, then `~/.dsh/skills/ppt-master-dsh` |
| `coverLibrary` | `PPT_MASTER_DSH_COVER_LIBRARY`, then the bundled `assets/template-covers` directory |
| `allowProjectsOutsideWorkspace` | `false` |

One tool call drives every card round through `ctx.userQuestions`: gallery pages, a rejected submit. Each round is a blocking question without a call id, so DSH's card registry creates a fresh card per round; an answer must echo its card's nonce, so a stale card can never act for a newer one. “保存并稍后继续”, a closed card, or a cancelled turn ends the call with a `pending` result; only a successful `draft.write` sets `draft_saved`.

### The preview contract

`purpose` names what a preview is for, and the card and the result follow it. A call that omits it is read from its arguments as before: `delivered` shows the deck, a budget paces a stage preview, anything else is the final review.

| purpose | Waits | Ways out | Result |
|---|---|---|---|
| `stage` | `budget_s`, then by itself | “继续制作” (`skip`), nobody answering, “保存并稍后继续”, closing | `skipped` with `continue: true`; or `paused` with `continue: false` |
| `final` | for the user | “提交修改要求”, “下一批”, “批准整稿”, “保存并稍后继续”, closing | `reviewed`, `paused` (`review: "pending"`), or `incomplete` |
| `delivered` | for the user | “打开 PPTX 成稿” (no result), “反馈问题”, “结束查看” | `reviewed` with `revision: "new_round"`, or `closed` with `next: "none"` |

With the paired skill and plugin, `export_allowed` becomes `true` when the user explicitly approves the last batch of a usable whole-deck final preview and `preview.approve` records approval for that revision. An answer carrying change requests is processed as a revision request.

For an ordinary export, pass `publish` to the whole-deck final preview. It requires
`speaker_notes` and accepts `native_charts_and_tables` and `display_sized_images` as booleans.
The adapter publishes after approval and opens the delivered card before returning
its decision and `publication`. A retry can consume an existing approval for identical
inputs. Stage and subset previews cannot publish. Review-only callers retain the CLI
export path for advanced flags. Status also returns the handoff for a current approval.

Each request carries the roster page number (`index`), the file (`file`), and the words as typed (`text`); a whole-deck request carries `null` for both. The host refuses a request whose page is not one the card showed, whose file disagrees with the roster, or a whole-deck request that names a file, and returns the typed requests on a fresh card with the reason. `failed` entries carry the page number so a broken page can be repaired where it is named.

`ppt_master_dsh_preview` is the one timed surface: `budget_s` asks through `askTimed` under the tool call's own id, so the wait can end by itself. Editing a change request freezes the countdown (the card calls the carrier's `engage`), like the stock question card. The carrier's own countdown running out (`ASK_TIMED_OUT`) is read as a timeout, not as a failure of the host. Pages whose combined payload exceeds the card's budget keep their sidebar address and drop only their inline SVG.

The card is registered on `conversation.composer` at priority -90 and selects only questions whose id starts with `ppt-master-dsh:` and whose `detail` is the host half's JSON envelope.

### Material

The card follows the host: its colours come only from `--dsw-alias-*` tokens, its type size from `--dsh-content-font-size`, its font from `--dsh-font-family-text`. It is solid by default. The one floating footer of a card earns a translucent surface only at runtime, when the engine supports `backdrop-filter`, the user has not asked for less transparency or more contrast, and the host exposes a theme (DSH sets `color-scheme` on the root and `data-ds-theme-source` from its theme boot script). A host whose preferences cannot be read keeps the solid surface. The footer keeps 92% of the content surface: measured over a black, white, or saturated page passing under it, the caption on it stays above 4.5:1. `prefers-reduced-transparency` and `prefers-contrast` fall back to solid in CSS as well, so the preference is honoured even where the tier logic never runs; `prefers-reduced-motion` removes transitions. Layout follows the card's own width through container queries (three design directions side by side from 634 px, a vertical list below; single-column fields and requests, and the gallery's categories as a selector, under 520 px; tighter padding under 360 px); without container queries the grids wrap on their own.

## Tests

```bash
tools/regression.sh                       # integrity, Python, plugin build, Node and contract tests
CARDS_TEST=1 tools/regression.sh            # add Playwright browser checks
```

| Suite | Covers |
|---|---|
| `tests/test_confirmation_provenance.py` | The extracted functions match the routes; provenance is recorded and cannot be forged |
| `tests/test_selection_projection.py` | Stage 1 and Stage 2 projection; page equivalence through a real browser |
| `tests/test_surface_cli.py` | Every command over stdio, including refusals; draft round trips, the version check, keyed review drafts |
| `tests/test_dsh_delivery.py` | Required image jobs and placement, review revisions, and guarded PPTX export |
| `host/dsh/test/*.test.mjs` | The host half: runtime lookup, path rules, bridge, ask, both loops, and the contract against the real skill (including a draft saved by one session and restored by another) |
| `host/dsh/test/client/cards_test.py` | The built cards in Chrome against real view models, driven by real clicks and key presses |
| `host/dsh/test/client/measure_cards.py` | Card heights and whether the primary action is on the first screen, for the design review's before/after |

The host batches long reviews into cards of up to 24 pages. Next opens the following batch. Approve is available on the last batch if every requested page has a usable preview. The result includes the original one-based `reviewed_pages` and `scope` (`all` or `selected`). Fix failed pages before approving.

`cards_test.py` is where the card's own behaviour is verified, since the host cannot see text a card never sends: a request typed on page 2 while the user browses to page 3 is sent for page 2, its file, and the words as typed; a pending request disables “下一批” and “批准整稿”; a double click sends once; a failed send keeps the words and the target; a request bound outside the batch is refused and comes back on a fresh card. It also checks contrast (text ≥ 4.5:1, focus ring ≥ 3:1, light and dark, and the footer over the worst backdrop), the accessibility preferences, the 360 / 520 / 720 px card widths, the host's largest content font size, and a keyboard-only walk from the thumbnail strip to “提交修改要求”.
