---
description: How this skill's interactive steps run on hosts that offer a richer surface than the system browser. Read only the section for the current host.
---

# Host Playbooks

Each playbook says how the Strategist confirmation and the Executor preview run on one host. **Match the current host by its tool list, never by asking the user.** Take the first row whose detection holds. Without a match, the workflow's page and chat branches apply exactly as written.

| Host | Detect by | Playbook |
|---|---|---|
| DSH with the `@dongbi-ai/ppt-master-dsh` plugin | The tool list contains `ppt_master_dsh_confirm` | §1 |
| Any other host | — | None. Use the page branch or the chat branch in [`confirm-surface.md`](./confirm-surface.md) |

## 1. DSH with the plugin

On this host the confirmation and the preview are cards inside the conversation. **Do not start `confirm_ui/server.py` or `svg_editor/server.py`, do not run `--wait-only`, do not open a browser, and do not post the page's URL handoff.** The receipts are the files the page writes, produced by the same server validation; `confirm_ui/confirmation.json` records that the channel was a host card.

### Step 3–4: confirmation

1. Author `recommendations.stage1.json` with `template_options` exactly as the page branch requires.
2. Call `ppt_master_dsh_confirm({ project })`. One call drives every card round — gallery pages, a rejected submit — so wait for it to return.
3. `status: "confirmed"`, `stage: 1`: use the returned `result` and `template_selection` exactly as the page branch uses those files. Read them once; do not reopen the files. Install the selected roots when `template_selection.mode` is `templates`, otherwise close free design. Author `recommendations.stage2.json` with `selection_sha256` copied from the returned `template_selection`.
4. Call `ppt_master_dsh_confirm({ project })` again. `status: "confirmed"`, `stage: 2`: consume `result` once into `design_spec.md` under the existing gate and never reopen `result.json`.
5. `status: "pending"`: the user chose to continue later. End the turn. When they return, call `ppt_master_dsh_confirm({ project })` again; the card resumes at the current stage. A `user_note` carries what they typed instead: honor it.
6. `status: "error"`: read `error.code`. `not_ready`, `rejected`, and `selection` name a recommendation or selection problem in `error.message` — fix the owning file and call again. When `fallback` is `"page"`, the skill, its Python, or the project cannot be reached: follow the page branch instead.

Never confirm for the user, never assemble a confirmation payload, and never write `result.json`: the skill writes every receipt after validating it.

### Step 6: preview

- Do not start the live-preview editor.
- After the early gate, or whenever the user asks to see pages, call `ppt_master_dsh_preview({ project, pages: "1-5", budget_s: 90 })`. `decision: "none"` means nobody responded within the budget: continue without waiting. `revise` carries per-page `requests`: apply them to the named pages, then preview again. `approve` continues.
- After the final quality gate call `ppt_master_dsh_preview({ project, pages: "all" })`; it waits for the user. Long decks span multiple cards. Continue to export after whole-deck approval (`scope: "all"`); for an incomplete preview repair the reported pages, then request all pages again.
- After export call `ppt_master_dsh_preview({ project, pages: "all", delivered: "<exported .pptx>" })`. The card can open the deck. Its in-card thumbnails come from SVG. To inspect the exported PowerPoint layout, use **Open delivered deck** in the Office sidebar. If the user reports a wrapping or spacing difference there, revise the owning page and re-export.

### Revisions and recovery

A `revise` list is a Revision Round: apply each request to its page, then continue the round's gates and export. When the user asks to look again, call `ppt_master_dsh_preview`.

After a restart, or in a fresh chat, call `ppt_master_dsh_surface_status({ project })` first. It reports the confirmation stage, whether a result is already confirmed, template installation, the pages, and the exports. Continue at the owning step from that answer.

### Settings the card does not carry

The Stage-2 card carries the design direction, reading mode, page count, image sources, and the production options. Per-field settings — per-role HEX, font sizes, icon library, generated-image presets, custom behaviors — are not on the card. When the user asks for one in chat, apply it as the chat branch would, or let them use the Confirm UI page.

## Adding a playbook

A new host needs its own adapter; the skill side is one command entry, [`host-dsh.md`](../scripts/docs/host-dsh.md). Keep three invariants: the model never builds the confirmation payload, every receipt comes from the skill's validation, and the page branch stays the documented fallback.
