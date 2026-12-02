---
description: How this skill's interactive steps run on hosts that offer a richer surface than the system browser. Read only the section for the current host.
---

# Host Playbooks

Each playbook says how the Strategist confirmation and the Executor preview run on one host. **Match the current host by its tool list, never by asking the user.** Take the first row whose detection holds. Without a match, the workflow's page and chat branches apply exactly as written.

| Host | Detect by | Playbook |
|---|---|---|
| DSH with the `ppt-master-dsh` plugin | The tool list contains `ppt_master_dsh_confirm` | §1 |
| Any other host | — | None. Use the page branch or the chat branch in [`confirm-surface.md`](./confirm-surface.md) |

## 1. DSH with the plugin

On this host the confirmation and the preview are cards inside the conversation. **Do not start `confirm_ui/server.py` or `svg_editor/server.py`, do not run `--wait-only`, do not open a browser, and do not post the page's URL handoff.** The receipts are the files the page writes, produced by the same server validation; `confirm_ui/confirmation.json` records that the channel was a host card.

### Step 3–4: confirmation

1. Author `recommendations.stage1.json` with `template_options` exactly as the page branch requires.
2. Call `ppt_master_dsh_confirm({ project })`. One call drives every card round — gallery pages, a rejected submit — so wait for it to return.
3. `status: "confirmed"`, `stage: 1`: use the returned `result` and `template_selection` exactly as the page branch uses those files. Read them once; do not reopen the files. Install the selected roots when `template_selection.mode` is `templates`, otherwise close free design. Author `recommendations.stage2.json` with `selection_sha256` copied from the returned `template_selection`.
4. Call `ppt_master_dsh_confirm({ project })` again. `status: "confirmed"`, `stage: 2`: consume `result` once into `design_spec.md` under the existing gate and never reopen `result.json`.
5. `status: "pending"`: the user left the card. End the turn. When they return, call `ppt_master_dsh_confirm({ project })` again; the card resumes at the current stage, and with `draft_saved: true` it brings back what they had typed (the card names any field whose recommendation changed since, for them to check). A `user_note` carries what they typed instead: honor it.
6. `status: "error"`: read `error.code`. `not_ready`, `rejected`, and `selection` name a recommendation or selection problem in `error.message` — fix the owning file and call again. When `fallback` is `"page"`, the skill, its Python, or the project cannot be reached: follow the page branch instead.

Never confirm for the user, never assemble a confirmation payload, and never write `result.json`: the skill writes every receipt after validating it.

### Step 4–5: confirmed design and required images

When preparing Stage 2 for the DSH card, carry a user-specified brand or palette into each
affected direction's six color roles and set `candidate.color.locked: true`. Likewise carry
an explicitly requested illustration treatment into `candidate.image_strategy` and set
`candidate.image_strategy.locked: true`. Ordinary suggestions need neither flag.
Installed templates retain their direction palette. For a free design, choosing a style tile
applies its sample colors unless the user keeps the direction palette. The receipt's
`color.palette` supplies the actual anchors in either case. Apply the visual material on
content pages even when the page includes no illustrations. For glass sample colors the
field transitions from background through secondary_bg to accent, with secondary_accent light,
translucent panels and bright edges. Check a cover and an ordinary text/data page against
the card sample before requesting final review.

An explicit `visual_style_override` comes from the user's style tile. Use the selected
style's material, light and depth throughout the SVGs and the confirmed rendering in
the image prompts. For glassmorphism, build the dark field and luminous
gradients with the confirmed color anchors, and use translucent, light-edged shapes on the pages.
Apply illustration rendering only to the illustration. Keep its paper texture or hatching inside
the image when the user selects that treatment separately. Consult the actual selected card sample
at `scripts/confirm_ui/static/style_previews/<id>.svg` for appearance and use supported
editable SVG primitives for the deck. The direction still supplies content structure.

If an installed template specifies a binding visual treatment that conflicts with an explicit preset, surface the specific conflict before authoring and obtain the applicable template or style choice. Read the selected visual style and rendering references. Carry the final style ID into the design spec and lock. Each `required_assets` entry is binding: keep its filename, target page and purpose. Write an AI row in §VIII and a prompt item with the same filename. Run project validation before dispatch. When entering Step 6, place that exact image on its target slide with `<image id="<asset.id>" href="../images/<filename>" .../>`. The page's editable titles and body stay native.

Follow the confirmed acquisition path. For host-native jobs under “生成并使用”, run the surface CLI with JSON on stdin, `{"cmd":"assets.claim","project":"<absolute project>","filename":"<filename>"}`. Only `dispatch:true` starts a new native tool call. Use the matching manifest prompt and aspect ratio with `generate_image`, omit provider/model unless specifically confirmed. Copy its output inside the project. Settle using `{"cmd":"assets.finish","project":"...","filename":"...","claim":"<claim>","source":"<project-relative output>","provider_task":"<tool call or task id>"}`; the engine verifies and writes the PNG and updates the manifest. On a definitive provider failure settle with `error` instead of `source`. An interrupted claim is resumable: inspect the original tool result before retrying, settle the existing claim with the recovered file or definitive failure. Never repeat a request with an unknown outcome. Path A continues through the existing API manifest runner. Check required files through surface status before final review.

### Step 6: preview

Every preview names its `purpose`. The card and the result follow it, and so does what you do next.

For ordinary delivery, complete notes, assets, final checks and preview preparation,
then use `purpose: "final", publish: { speaker_notes: true }` (set the boolean to the
confirmed plan). Approval opens the exported deck in the delivered card within the
same call. On interruption retry the call with the same options. Report the returned
`publication.path` and any material postflight warnings. Additional Office renders
and visual re-passes run only on explicit request. Use the review-only sequence below
when export needs additional CLI flags.

- **Stage preview — `ppt_master_dsh_preview({ project, purpose: "stage", pages: "1-5", budget_s: 90 })`** after the early gate, or whenever the user asks to see pages while production continues. `status: "skipped"` (`continue: true`) means the user chose “继续制作” or nobody responded within the budget: carry on without waiting. `decision: "revise"` carries per-page `requests`: apply them to the named pages, then preview again. `status: "paused"` (`continue: false`) means the user chose “保存并稍后继续” or closed the card: stop here and end the turn; their requests are saved when `draft_saved` is `true`.
- **Final review — `ppt_master_dsh_preview({ project, purpose: "final" })`** after the final quality gate and after notes, assets and animation inputs have reached their export form; it waits for the user. Long decks span several cards. `decision: "revise"`: apply the requests, rerun the round's gates, and request the review again. **Export only when `export_allowed` is `true`** — the whole deck was requested, this was the last batch, no page failed, and the user approved. Every other outcome leaves it `false`: `paused` (the review stays pending; the user can return and the same call restores their saved requests), `incomplete` (repair the pages in `failed`, then request the review again), and an approval of a subset. Never export on a pause, a close, or a subset approval.
- **Delivered view — `ppt_master_dsh_preview({ project, purpose: "delivered", delivered: "<exported .pptx>" })`** after export. The card opens the deck in the Office sidebar; its in-card previews come from SVG, and the card says so. `decision: "revise"` is feedback on the delivered deck: it starts a new revision round. `status: "closed"` means the user ended the view; it is not an approval and nothing is exported again. To inspect the exported PowerPoint layout, the user opens **打开 PPTX 成稿**; if they report a wrapping or spacing difference there, revise the owning page and re-export.

A call that omits `purpose` is read from its arguments: `delivered` shows the deck, `budget_s` makes a stage preview, anything else is the final review. Omitting it is supported for older callers; name it in new work.

### Revisions and recovery

A `revise` list is a Revision Round: apply each request to its page — `index` is the roster page number, `file` its file, `text` the user's words — then continue the round's gates. When the user asks to look again, call `ppt_master_dsh_preview` with the same purpose and pages.

After a restart, or in a fresh chat, call `ppt_master_dsh_surface_status({ project })` first. It reports the confirmation stage, whether a result is already confirmed, template installation, the pages, the exports, and every saved draft with a `resume` hint: a `confirm` draft is resumed by calling `ppt_master_dsh_confirm({ project })`; a `review` draft by calling `ppt_master_dsh_preview` with the same `purpose` and pages it was saved for. Continue at the owning step from that answer. A draft is never a decision: a review that was paused still needs its explicit approval before anything is exported.

### Settings the card does not carry

The Stage-2 card carries the design direction, reading mode, page count, image sources, and the production options. Per-field settings — per-role HEX, font sizes, icon library, custom behaviors — are not on the card. When the user asks for one in chat, apply it as the chat branch would, or let them use the Confirm UI page.

## Adding a playbook

A new host needs its own adapter. The [DSH host protocol](../docs/dsh/host-contract.md) documents the shared command entry. Keep three invariants: the model never builds the confirmation payload, every receipt comes from the skill's validation, and the page branch stays the documented fallback.
