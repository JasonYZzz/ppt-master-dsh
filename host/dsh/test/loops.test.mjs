import assert from "node:assert/strict";
import { test } from "node:test";

import { runConfirm } from "../lib/confirm.js";
import { editedKeys, mergeDraft, stage1Initial, stage2Initial } from "../lib/confirmModel.js";
import { scopeHash } from "../lib/id.js";
import {
  normalizeRequests, parsePages, resolvePurpose, restoreReview, runPreview,
} from "../lib/preview.js";

const META = { session: { id: "s1", cwd: "/work" }, callId: "c1", cwd: "/work" };
const PROJECT = "/work/projects/demo";

function bridge(handlers) {
  const calls = [];
  return {
    calls,
    async invoke(request) {
      calls.push(request);
      const handler = handlers[request.cmd];
      if (!handler) throw new Error(`unexpected command ${request.cmd}`);
      return handler(request);
    },
  };
}

/** An ask scripted with replies; it records every detail it was asked with. */
function scripted(replies) {
  const asked = [];
  let index = 0;
  const ask = async ({ id, detail }, options) => {
    asked.push({ id, detail, options });
    const reply = replies[index];
    index += 1;
    return typeof reply === "function" ? reply(detail) : reply;
  };
  return { ask, asked };
}

const VIEW = {
  stage: 1,
  lang: "zh",
  project_name: "demo",
  projection_ok: true,
  projection_error: null,
  revision: "rev-1",
  model: {
    prose: [
      { key: "audience", value: "管理层" },
      { key: "core_message", value: "现在投入方案 B" },
    ],
    canvas: { value: "ppt169" },
    template: { mode: "free_design", preselected_keys: [] },
  },
  draft: null,
};
const HANDLERS = {
  "confirm.view": async () => VIEW,
  "catalog.covers": async (request) => ({
    kind: request.kind, query: request.query, offset: request.offset,
    limit: request.limit, total: 2,
    items: [{ key: `library:${request.kind}:a`, cover: "data:image/jpeg;base64,AA" }],
  }),
  "confirm.submit": async (request) => ({
    result: { stage: request.stage === 1 ? "stage1" : "final", core: "ok" },
    template_selection: request.stage === 1 ? { mode: request.selection?.template?.mode ?? "free_design" } : null,
    confirmation: { via: request.via, evidence: request.evidence },
    next: "next",
  }),
};

const answer = (detail, fields) => ({ nonce: detail.nonce, ...fields });

// --- confirmation ------------------------------------------------------------

test("ppt_master_dsh_confirm returns the receipt and binds it to this card round", async () => {
  const b = bridge(HANDLERS);
  const { ask } = scripted([(detail) => answer(detail, {
    action: "submit",
    selection: { template: { mode: "free_design", selection_keys: [] }, prose: { audience: "leaders" } },
    draft: { prose: { audience: "leaders" } },
  })]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "confirmed");
  assert.equal(result.stage, 1);
  assert.equal(result.result.core, "ok");
  const submit = b.calls.find((call) => call.cmd === "confirm.submit");
  assert.equal(submit.via, "host");
  assert.equal(submit.evidence.host, "dsh");
  assert.equal(submit.evidence.surface, "card:confirm:stage1");
  assert.match(submit.evidence.receipt, /^dsh-answer\/s1\/c1\/[0-9a-f-]{36}$/);
});

test("gallery pages and a rejected submit stay inside one tool call", async () => {
  const b = bridge({
    ...HANDLERS,
    "confirm.submit": async (request) => {
      if (request.selection.reject) {
        throw Object.assign(new Error("Choose at most one workspace per kind."), { refused: true });
      }
      return HANDLERS["confirm.submit"](request);
    },
  });
  const { ask, asked } = scripted([
    (detail) => answer(detail, { action: "catalog", kind: "deck", query: "", offset: 0, draft: { prose: { audience: "kept" } } }),
    (detail) => answer(detail, { action: "back", draft: { prose: { audience: "kept" } } }),
    (detail) => answer(detail, { action: "submit", selection: { reject: true, prose: { audience: "kept" } } }),
    (detail) => answer(detail, { action: "submit", selection: { prose: { audience: "kept" } } }),
  ]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "confirmed");

  assert.equal(asked[0].detail.panel, null);
  assert.deepEqual(asked[0].detail.draft, {}, "the first card builds its own draft from the recommendation");
  assert.equal(asked[1].detail.panel.kind, "deck");
  assert.equal(asked[1].detail.panel.items[0].cover.startsWith("data:image/jpeg"), true);
  assert.equal(asked[1].detail.draft.prose.audience, "kept", "the draft survives a new question");
  assert.equal(asked[2].detail.panel, null, "back closes the gallery");
  assert.equal(asked[2].detail.error, null);
  assert.equal(asked[2].detail.focus, "template:deck", "coming back lands on the template row the user left");
  assert.equal(asked[3].detail.error, "Choose at most one workspace per kind.", "the server's words come back on the card");
  assert.equal(asked[3].detail.errorKind, "rejected");
  assert.equal(asked[3].detail.focus, "error");
  assert.ok(asked.every((item) => item.id.startsWith(`ppt-master-dsh:${asked[0].id.split(":")[1]}:confirm:`)));
  assert.equal(new Set(asked.map((item) => item.detail.nonce)).size, 4, "every round has its own nonce");
  assert.equal(asked[0].detail.projectionOk, true);
});

test("later, a plain note, a timeout and a stale card all end without a receipt or a saved draft", async () => {
  const cases = [
    { reply: (d) => answer(d, { action: "later" }), expect: { status: "pending" } },
    { reply: { action: "note", text: "第二页再活泼一点" }, expect: { status: "pending", user_note: "第二页再活泼一点" } },
    { reply: null, expect: { status: "pending" } },
  ];
  for (const item of cases) {
    const b = bridge(HANDLERS);
    const result = await runConfirm({ bridge: b, ask: scripted([item.reply]).ask, meta: META }, { project: PROJECT });
    const expected = { stage: 1, resume: result.resume, draft_saved: false, ...item.expect };
    assert.deepEqual(result, expected);
    assert.equal(b.calls.some((call) => call.cmd === "confirm.submit" || call.cmd === "draft.write"), false);
  }

  const { ask, asked } = scripted([
    (detail) => answer({ nonce: "an-old-nonce" }, { action: "submit", selection: {} }),
    (detail) => answer(detail, { action: "later" }),
  ]);
  const b = bridge(HANDLERS);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "pending");
  assert.match(asked[1].detail.error, /过期/);
  assert.equal(b.calls.some((call) => call.cmd === "confirm.submit"), false, "a stale answer never submits");
});

test("a card that cannot be projected still shows, flagged for the page fallback", async () => {
  const b = bridge({ "confirm.view": async () => ({ ...VIEW, projection_ok: false, projection_error: "legacy" }) });
  const { ask, asked } = scripted([(detail) => answer(detail, { action: "later" })]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "pending");
  assert.equal(asked[0].detail.projectionOk, false);
  assert.equal(asked[0].detail.projectionError, "legacy");
});

test("保存并稍后继续 writes the typed fields with the recommendation as baseline, then ends the call", async () => {
  const b = bridge({ ...HANDLERS, "draft.write": async (request) => ({ version: 1, saved_at: "t" }) });
  const typed = { prose: { audience: "一线团队", core_message: "现在投入方案 B" }, canvas: "ppt169", template: { mode: "free_design", selection_keys: [], labels: {} } };
  const { ask, asked } = scripted([(detail) => answer(detail, { action: "save", draft: typed })]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "pending");
  assert.equal(result.draft_saved, true);
  assert.match(result.resume, /草稿/);

  const write = b.calls.find((call) => call.cmd === "draft.write");
  assert.equal(write.kind, "confirm");
  assert.equal(write.base_version, null, "the card never saw a draft");
  assert.equal(write.session, "s1");
  assert.equal(write.draft.stage, 1);
  assert.equal(write.draft.revision, "rev-1");
  assert.deepEqual(write.draft.fields, typed);
  assert.deepEqual(write.draft.baseline, stage1Initial(VIEW.model), "the baseline is what the card showed");
  assert.equal(b.calls.some((call) => call.cmd === "confirm.submit"), false, "a draft is never a receipt");
  assert.equal(asked.length, 1, "a successful save ends the call without another card");
});

test("a save that fails keeps the content on a fresh card and a retry succeeds", async () => {
  let attempts = 0;
  const b = bridge({
    ...HANDLERS,
    "draft.write": async () => {
      attempts += 1;
      if (attempts === 1) throw Object.assign(new Error("disk full"), { code: "io_error" });
      return { version: 1, saved_at: "t" };
    },
  });
  const typed = { ...stage1Initial(VIEW.model), prose: { audience: "一线团队", core_message: "x" } };
  const { ask, asked } = scripted([
    (detail) => answer(detail, { action: "save", draft: typed }),
    (detail) => answer(detail, { action: "save" }),
  ]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.draft_saved, true);
  const again = asked[1].detail;
  assert.match(again.error, /没有保存成功/);
  assert.equal(again.errorKind, "save_failed");
  assert.equal(again.focus, "error");
  assert.deepEqual(again.draft, typed, "the typed fields come back on the retry card");
  assert.notEqual(again.nonce, asked[0].detail.nonce);
});

test("a draft from another session is merged onto the current recommendation and names what moved", async () => {
  const baseline = stage1Initial(VIEW.model);
  const view = {
    ...VIEW,
    revision: "rev-2",
    draft: {
      kind: "confirm", version: 4, saved_at: "t", session: "other",
      draft: {
        stage: 1, revision: "rev-1",
        fields: { ...baseline, prose: { ...baseline.prose, audience: "一线团队" }, canvas: "a4" },
        baseline,
      },
    },
  };
  // The recommendation for core_message moved on since the draft was saved.
  view.model = { ...VIEW.model, prose: [{ key: "audience", value: "管理层" }, { key: "core_message", value: "改为方案 C" }] };
  const b = bridge({ ...HANDLERS, "confirm.view": async () => view });
  const { ask, asked } = scripted([(detail) => answer(detail, {
    action: "submit", selection: { prose: { audience: "一线团队" }, canvas: "a4" },
  })]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "confirmed");
  const first = asked[0].detail;
  assert.equal(first.draft.prose.audience, "一线团队", "what the user edited is carried over");
  assert.equal(first.draft.canvas, "a4");
  assert.equal(first.draft.prose.core_message, "改为方案 C", "an untouched field keeps the new recommendation");
  assert.deepEqual(first.restored.edited, ["prose.audience", "canvas"]);
  assert.deepEqual(first.restored.changed, ["prose.core_message"], "the moved recommendation is named");
  assert.deepEqual(first.restored.conflicts, []);
  assert.equal(first.restored.changedRecommendation, true);
  assert.equal(first.focus, "resume");
  const submit = b.calls.find((call) => call.cmd === "confirm.submit");
  assert.equal(submit.revision, "rev-2", "the submit pins the current recommendation");
});

test("a field the user edited whose recommendation also moved is flagged as a conflict", () => {
  const baseline = { prose: { a: "rec", b: "rec" }, canvas: "ppt169" };
  const saved = { fields: { prose: { a: "mine", b: "rec" }, canvas: "ppt169" }, baseline };
  const initial = { prose: { a: "new rec", b: "rec" }, canvas: "ppt169" };
  const merged = mergeDraft(saved, initial);
  assert.deepEqual(merged.edited, ["prose.a"]);
  assert.deepEqual(merged.changed, ["prose.a"]);
  assert.deepEqual(merged.conflicts, ["prose.a"]);
  assert.equal(merged.fields.prose.a, "mine", "the user's words win, once they have checked");
  assert.deepEqual(editedKeys(saved.fields, baseline), ["prose.a"]);
  // A recommendation that moved on a field nobody touched stays the recommendation.
  const untouched = mergeDraft({ fields: { prose: { a: "rec", b: "rec" }, canvas: "ppt169" }, baseline }, initial);
  assert.deepEqual(untouched.edited, []);
  assert.equal(untouched.fields.prose.a, "new rec");
});

test("a save that collides with another session's draft is refused once, then replaces it on request", async () => {
  const writes = [];
  const b = bridge({
    ...HANDLERS,
    "draft.write": async (request) => {
      writes.push(request.base_version);
      if (writes.length === 1) {
        throw Object.assign(new Error("另一个会话保存了更新的草稿，这次没有覆盖它。"), {
          code: "draft_conflict", details: { current: { version: 7, draft: {} } },
        });
      }
      return { version: 8, saved_at: "t" };
    },
  });
  const { ask, asked } = scripted([
    (detail) => answer(detail, { action: "save" }),
    (detail) => answer(detail, { action: "save" }),
  ]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.draft_saved, true);
  assert.deepEqual(writes, [null, 7], "the retry is anchored to the draft that won");
  assert.equal(asked[1].detail.errorKind, "save_conflict");
  assert.match(asked[1].detail.error, /另一个会话/);
});

test("a draft saved for a stage that already moved on is cleared, not applied", async () => {
  const view = {
    ...VIEW, stage: 2, revision: "rev-9",
    draft: { kind: "confirm", version: 2, saved_at: "t", session: "s1", draft: { stage: 1, revision: "x", fields: { prose: { audience: "old" } }, baseline: {} } },
  };
  const b = bridge({ ...HANDLERS, "confirm.view": async () => view, "draft.clear": async () => ({ cleared: true }) });
  const { ask, asked } = scripted([(detail) => answer(detail, { action: "later" })]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.stage, 2);
  assert.equal(asked[0].detail.restored, null);
  assert.deepEqual(asked[0].detail.draft, {}, "the stage-2 card builds its draft from its own recommendation");
  assert.equal(b.calls.some((call) => call.cmd === "draft.clear"), true, "the receipt wins over the old draft");
});

test("cancel in the gallery puts back the selection from before the gallery", async () => {
  const entered = { ...stage1Initial(VIEW.model), template: { mode: "templates", selection_keys: ["library:brand:old"], labels: { "library:brand:old": "old" } } };
  const picked = { ...entered, template: { ...entered.template, selection_keys: ["library:deck:a"], labels: { "library:deck:a": "a" } } };
  const { ask, asked } = scripted([
    (detail) => answer(detail, { action: "catalog", kind: "deck", query: "", offset: 0, draft: entered }),
    (detail) => answer(detail, { action: "back", restore: true, draft: picked }),
    (detail) => answer(detail, { action: "catalog", kind: "deck", query: "", offset: 0, draft: entered }),
    (detail) => answer(detail, { action: "back", draft: picked }),
    (detail) => answer(detail, { action: "later" }),
  ]);
  const b = bridge(HANDLERS);
  await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.deepEqual(asked[2].detail.draft.template.selection_keys, ["library:brand:old"], "cancel restores the entry selection");
  assert.deepEqual(asked[4].detail.draft.template.selection_keys, ["library:deck:a"], "use keeps the gallery pick");
});

test("a changed recommendation mid-card keeps the user's edits and discards the rest", async () => {
  let current = VIEW;
  let submits = 0;
  const b = bridge({
    ...HANDLERS,
    "confirm.view": async () => current,
    "confirm.submit": async () => {
      submits += 1;
      if (submits === 1) {
        // The recommendation file is rewritten between the view and the submit.
        current = { ...VIEW, revision: "rev-2", model: { ...VIEW.model, canvas: { value: "ppt43" } } };
        throw Object.assign(new Error("The recommendation changed."), { code: "stale_view", status: 409 });
      }
      return HANDLERS["confirm.submit"]({ stage: 1, selection: {} });
    },
  });
  const typed = { ...stage1Initial(VIEW.model), prose: { audience: "一线团队", core_message: "现在投入方案 B" } };
  const { ask, asked } = scripted([
    (detail) => answer(detail, { action: "submit", selection: { prose: { audience: "一线团队" } }, draft: typed }),
    (detail) => answer(detail, { action: "submit", selection: { prose: { audience: "一线团队" } } }),
  ]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "confirmed");
  assert.equal(asked[0].detail.revision, "rev-1");
  const again = asked[1].detail;
  assert.equal(again.revision, "rev-2");
  assert.equal(again.draft.prose.audience, "一线团队", "the typed field survives the change");
  assert.equal(again.draft.canvas, "ppt43", "an untouched field takes the new recommendation");
  assert.deepEqual(again.restored.changed, ["canvas"]);
  assert.equal(again.restored.changedRecommendation, true);
  assert.match(again.error, /过期/);
});

test("a submit that leaves out what the card shows as edited is refused, and a full one goes through", async () => {
  const typed = { ...stage1Initial(VIEW.model), prose: { audience: "一线团队", core_message: "现在投入方案 B" } };
  const templated = {
    ...stage1Initial(VIEW.model),
    template: { mode: "templates", selection_keys: ["library:deck:a"], labels: { "library:deck:a": "a" } },
  };
  const { ask, asked } = scripted([
    // Dropped prose: the card shows an edited audience but sends nothing for it.
    (d) => answer(d, { action: "submit", selection: {}, draft: typed }),
    // Changed prose: the card sends other words than it shows.
    (d) => answer(d, { action: "submit", selection: { prose: { audience: "别的" } }, draft: typed }),
    // A template choice the submit does not carry.
    (d) => answer(d, { action: "submit", selection: { prose: { audience: "一线团队" } }, draft: templated }),
    // Complete.
    (d) => answer(d, { action: "submit", selection: { prose: { audience: "一线团队" }, template: { mode: "templates", selection_keys: ["library:deck:a"] } }, draft: templated }),
  ]);
  const b = bridge(HANDLERS);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "confirmed");
  assert.equal(b.calls.filter((call) => call.cmd === "confirm.submit").length, 1, "only the complete submit reaches the skill");
  assert.equal(asked[1].detail.errorKind, "dropped");
  assert.match(asked[1].detail.error, /不一致/);
  assert.deepEqual(asked[1].detail.draft, typed, "the typed words stay on the card");
  assert.equal(asked[3].detail.errorKind, "dropped");
  // An untouched field may be omitted: the skill fills it from the recommendation.
  assert.equal(asked[3].detail.draft.prose.core_message, "现在投入方案 B");
});

test("parsePages understands all, ranges, lists and bounds", () => {
  assert.deepEqual(parsePages("all", 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(parsePages(undefined, 3), [1, 2, 3]);
  assert.deepEqual(parsePages("1-3", 10), [1, 2, 3]);
  assert.deepEqual(parsePages("5-3", 10), [3, 4, 5]);
  assert.deepEqual(parsePages("3, 1;7", 5), [1, 3]);
  assert.deepEqual(parsePages("9", 5), []);
  assert.deepEqual(parsePages("2,2,4", 10), [2, 4]);
});

// --- preview: purpose ---------------------------------------------------------

test("resolvePurpose names the preview from purpose, or from the arguments as before", () => {
  assert.equal(resolvePurpose({ purpose: "stage" }), "stage");
  assert.equal(resolvePurpose({ purpose: "final" }), "final");
  assert.equal(resolvePurpose({ purpose: "delivered", delivered: "a.pptx" }), "delivered");
  assert.equal(resolvePurpose({ delivered: "a.pptx" }), "delivered", "a delivered deck shows the deck");
  assert.equal(resolvePurpose({ budget_s: 90 }), "stage", "a budget paces a stage preview");
  assert.equal(resolvePurpose({ budget_s: 90, pages: "1-5" }), "stage");
  assert.equal(resolvePurpose({}), "final", "waiting without a budget is the final review");
  assert.equal(resolvePurpose({ pages: "3,7" }), "final");
  assert.throws(() => resolvePurpose({ purpose: "nope" }), /purpose/);
  assert.throws(() => resolvePurpose({ purpose: "delivered" }), /delivered/, "the delivered view needs a deck");
});

// --- preview: rendering and verdicts ------------------------------------------

const DRAFTS = {
  "preview.approve": async () => ({ approved: true }),
  "draft.write": async () => ({ version: 1, saved_at: "t" }),
  "draft.clear": async () => ({ cleared: true }),
};
const SLIDES = {
  ...DRAFTS,
  "preview.slides": async () => ({
    project: PROJECT,
    total: 4,
    slides: [
      { index: 1, file: "P01.svg", ok: true, mtime: 1 },
      { index: 2, file: "P02.svg", ok: false, error: "XML parse error", mtime: 1 },
      { index: 3, file: "P03.svg", ok: true, mtime: 1 },
      { index: 4, file: "P04.svg", ok: true, mtime: 1 },
    ],
    review_drafts: {},
  }),
  "preview.slide": async (request) => ({
    slides: request.names.map((file) => ({ file, svg: `<svg>${file}</svg>`, openable: `projects/demo/.preview/live/${file}` })),
  }),
};
const clean = () => bridge({
  ...DRAFTS,
  "preview.slide": SLIDES["preview.slide"],
  "preview.slides": async () => ({
    revision: "fixture-revision", total: 4,
    slides: [1, 2, 3, 4].map((index) => ({ index, file: `P0${index}.svg`, ok: true, mtime: 1 })),
    review_drafts: {},
  }),
});

test("ppt_master_dsh_preview renders the requested pages, skips broken ones and reports a verdict", async () => {
  const b = bridge(SLIDES);
  const { ask, asked } = scripted([(detail) => answer(detail, {
    action: "revise",
    requests: [{ index: 3, file: "P03.svg", text: "标题太长" }, { text: "" }],
  })]);
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, pages: "1-3", purpose: "final" });
  assert.deepEqual(result, {
    status: "reviewed",
    decision: "revise",
    purpose: "final",
    reason: "requests",
    requests: [{ index: 3, file: "P03.svg", text: "标题太长" }],
    continue: false,
    review: "pending",
    export_allowed: false,
    shown: 2,
    total: 4,
    failed: [{ index: 2, file: "P02.svg", error: "XML parse error" }],
    batch: { from: 1, to: 3, of: 3 },
    delivered: null,
  });
  const detail = asked[0].detail;
  assert.equal(detail.view, "preview");
  assert.equal(detail.preview.purpose, "final");
  assert.deepEqual(detail.preview.slides.map((slide) => slide.file), ["P01.svg", "P03.svg"]);
  assert.equal(detail.preview.slides[1].index, 3, "the roster position survives");
  assert.equal(detail.preview.budget_s, 0);
  assert.equal(b.calls.find((call) => call.cmd === "preview.slide").write, true);
});

test("a budget paces only a stage preview; a timeout there means continue", async () => {
  const b = bridge(SLIDES);
  const ask = async (_question, options) => {
    assert.equal(options.timeoutMs, 90_000);
    return null;
  };
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, pages: "1-5", budget_s: 90 });
  assert.deepEqual(result, {
    status: "skipped", decision: "none", purpose: "stage", reason: "timeout", continue: true,
    export_allowed: false, shown: 3, total: 4, failed: [{ index: 2, file: "P02.svg", error: "XML parse error" }],
    batch: { from: 1, to: 4, of: 4 }, delivered: null,
  });

  // The final review ignores a budget: nothing may end its wait by itself.
  const waiting = async (_question, options) => {
    assert.equal(options.timeoutMs, 0);
    return { action: "later" };
  };
  const paused = await runPreview({ bridge: b, ask: waiting, meta: META }, { project: PROJECT, purpose: "final", budget_s: 90 });
  assert.equal(paused.purpose, "final");
  assert.equal(paused.export_allowed, false);
});

test("the final review approves only the complete deck, and never while requests are pending", async () => {
  const b = clean();
  // An approve that still carries requests is the revision the user was writing.
  let result = await runPreview({ bridge: b, ask: scripted([(d) => answer(d, {
    action: "approve", requests: [{ index: 2, file: "P02.svg", text: "放大标题" }],
  })]).ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.equal(result.decision, "revise", "pending requests are never approved away");
  assert.deepEqual(result.requests, [{ index: 2, file: "P02.svg", text: "放大标题" }]);
  assert.equal(result.export_allowed, false);

  result = await runPreview({ bridge: b, ask: scripted([(d) => answer(d, { action: "approve" })]).ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.deepEqual(result, {
    status: "reviewed", decision: "approve", purpose: "final", scope: "all", covers_deck: true,
    reviewed_pages: [1, 2, 3, 4], export_allowed: true, continue: false, next: "export",
    shown: 4, total: 4, failed: [], batch: { from: 1, to: 4, of: 4 }, delivered: null,
  });
});

test("a publish review goes directly from whole-deck approval to the delivered card", async () => {
  const baseBridge = clean();
  const published = [];
  const publication = { path: "/work/projects/demo/exports/approved.pptx" };
  const bridge = { invoke(request) {
    if (request.cmd !== "delivery.publish") return baseBridge.invoke(request);
    published.push(request);
    return publication;
  } };
  const { ask, asked } = scripted([
    (detail) => answer(detail, { action: "approve" }),
    (detail) => answer(detail, { action: "close" }),
  ]);
  const args = { project: PROJECT, purpose: "final", publish: { speaker_notes: true } };
  const result = await runPreview({ bridge, ask, meta: META }, args);
  assert.deepEqual(asked.map(q => q.detail.preview.purpose), ["final", "delivered"]);
  assert.deepEqual(result.publication, publication);
  assert.equal(published[0].revision, "fixture-revision");
  assert.equal(result.status, "closed");
  await runPreview({ bridge, ask: scripted([(d) => answer(d, { action: "later" })]).ask, meta: META }, args);
  assert.equal(published.length, 1);
});

test("a subset approval, a stage preview that covers every page, and a broken page never allow export", async () => {
  const subset = await runPreview({ bridge: clean(), ask: scripted([(d) => answer(d, { action: "approve" })]).ask, meta: META }, { project: PROJECT, purpose: "final", pages: "3,4" });
  assert.deepEqual([subset.scope, subset.covers_deck, subset.export_allowed, subset.reviewed_pages], ["selected", false, false, [3, 4]]);

  const stage = await runPreview({ bridge: clean(), ask: scripted([(d) => answer(d, { action: "approve" })]).ask, meta: META }, { project: PROJECT, purpose: "stage" });
  assert.deepEqual([stage.scope, stage.export_allowed, stage.continue], ["all", false, true], "purpose and coverage are judged separately");

  const broken = await runPreview({ bridge: bridge(SLIDES), ask: scripted([(d) => answer(d, { action: "approve" })]).ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.deepEqual([broken.status, broken.decision, broken.export_allowed], ["incomplete", "none", false]);
  assert.deepEqual(broken.failed.map((slide) => slide.file), ["P02.svg"]);
});

test("free text, a pause, a close and an empty revision all leave the final review pending", async () => {
  const run = (reply) => runPreview({ bridge: clean(), ask: scripted([typeof reply === "function" ? reply : () => reply]).ask, meta: META }, { project: PROJECT, purpose: "final" });
  let result = await run({ action: "note", text: "第 4 页换成柱状图" });
  assert.deepEqual(result.requests, [{ index: null, file: null, text: "第 4 页换成柱状图" }], "free text names no page");
  assert.equal(result.export_allowed, false);

  for (const reply of [{ action: "later" }, { action: "skip" }, { action: "close" }]) {
    result = await run(reply);
    assert.deepEqual([result.status, result.decision, result.continue, result.export_allowed, result.review, result.draft_saved],
      ["paused", "none", false, false, "pending", false], JSON.stringify(reply));
  }

  result = await run((d) => answer(d, { action: "revise", requests: [] }));
  assert.deepEqual([result.status, result.decision, result.reason, result.export_allowed], ["paused", "none", "empty_revision", false], "an empty revision is no decision");

  result = await run((d) => answer({ nonce: "stale" }, { action: "approve" }));
  assert.equal(result.decision, "none", "a stale card cannot approve");
  assert.equal(result.export_allowed, false);
});

test("a stale answer gets a fresh card with a notice; after a few, the review stays pending", async () => {
  const { ask, asked } = scripted([
    (d) => answer({ nonce: "old" }, { action: "approve" }),
    (d) => answer({ nonce: "older" }, { action: "approve" }),
    (d) => answer({ nonce: "oldest" }, { action: "approve" }),
    (d) => assert.fail("the loop stops re-asking"),
  ]);
  const result = await runPreview({ bridge: clean(), ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.deepEqual([result.status, result.reason, result.export_allowed, result.review], ["paused", "untrusted_answers", false, "pending"]);
  assert.equal(asked.length, 3);
  assert.match(asked[1].detail.preview.error, /旧卡片/);
  assert.equal(asked[1].detail.focus, "error");
});

test("a request the host cannot trust is refused, and the typed text comes back on a fresh card", async () => {
  const cases = [
    { requests: [{ index: 9, file: "P09.svg", text: "页外" }], error: /当前批次/ },
    { requests: [{ index: 2, file: "P03.svg", text: "页号与文件不符" }], error: /对不上/ },
    { requests: [{ index: null, file: "P02.svg", text: "整稿却带文件" }], error: /对不上/ },
    { requests: "not a list", error: /格式/ },
    { requests: [{ index: 1.5, text: "页号不是整数" }], error: /当前批次/ },
  ];
  for (const item of cases) {
    const { ask, asked } = scripted([
      (d) => answer(d, { action: "revise", requests: item.requests }),
      (d) => answer(d, { action: "revise", requests: [{ index: 2, file: "P02.svg", text: "放大标题" }] }),
    ]);
    const result = await runPreview({ bridge: clean(), ask, meta: META }, { project: PROJECT, purpose: "final" });
    assert.equal(result.decision, "revise", JSON.stringify(item.requests));
    assert.deepEqual(result.requests, [{ index: 2, file: "P02.svg", text: "放大标题" }]);
    const again = asked[1].detail.preview;
    assert.match(again.error, item.error, JSON.stringify(item.requests));
    assert.equal(asked[1].detail.focus, "error");
    assert.equal(result.export_allowed, false);
  }
  assert.deepEqual(normalizeRequests(undefined, { batch: [1], roster: new Map() }), { ok: true, requests: [] });
  // The host fills the file the roster knows for a page the card named.
  assert.deepEqual(
    normalizeRequests([{ index: 2, text: " x " }], { batch: [1, 2], roster: new Map([[2, "P02.svg"]]) }),
    { ok: true, requests: [{ index: 2, file: "P02.svg", text: "x" }] },
  );
});

test("a page-specific request keeps its own page and file whatever page the card is showing", async () => {
  const b = clean();
  const { ask } = scripted([(d) => answer(d, {
    action: "revise",
    draft: { page: 4 },
    requests: [{ index: 2, file: "P02.svg", text: "放大标题" }, { index: null, file: null, text: "整份稿子配色再暖一点" }],
  })]);
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.deepEqual(result.requests, [
    { index: 2, file: "P02.svg", text: "放大标题" },
    { index: null, file: null, text: "整份稿子配色再暖一点" },
  ], "an explicit whole-deck request still passes");
});

test("a delivered deck is openable relative to the workspace and its view ends without exporting", async () => {
  const { ask, asked } = scripted([(d) => answer(d, { action: "close" })]);
  const result = await runPreview({ bridge: clean(), ask, meta: META }, { project: PROJECT, purpose: "delivered", delivered: "projects/demo/exports/deck.pptx" });
  assert.deepEqual(asked[0].detail.preview.delivered, {
    path: "/work/projects/demo/exports/deck.pptx",
    openable: "projects/demo/exports/deck.pptx",
  });
  assert.equal(asked[0].detail.preview.purpose, "delivered");
  assert.deepEqual([result.status, result.decision, result.next, result.export_allowed], ["closed", "none", "none", false]);

  // Feedback on a delivered deck starts a new revision round.
  const feedback = await runPreview({ bridge: clean(), ask: scripted([(d) => answer(d, {
    action: "revise", requests: [{ index: 3, file: "P03.svg", text: "数字改成最新口径" }],
  })]).ask, meta: META }, { project: PROJECT, delivered: "projects/demo/exports/deck.pptx" });
  assert.equal(feedback.purpose, "delivered", "omitting purpose reads delivered from the deck");
  assert.deepEqual([feedback.decision, feedback.revision, feedback.export_allowed], ["revise", "new_round", false]);
  // Approving the delivered view is not a review of the deck.
  const approved = await runPreview({ bridge: clean(), ask: scripted([(d) => answer(d, { action: "approve" })]).ask, meta: META }, { project: PROJECT, delivered: "x.pptx" });
  assert.deepEqual([approved.decision, approved.export_allowed], ["approve", false]);
});

test("an empty deck never asks", async () => {
  const b = bridge({ "preview.slides": async () => ({ total: 0, slides: [] }) });
  const { ask } = scripted([() => assert.fail("must not ask")]);
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "empty");
  assert.equal(result.export_allowed, false);
});

test("pages past the payload budget keep their address and drop their svg", async () => {
  const big = "<svg>".padEnd(1_600_000, "x") + "</svg>";
  const b = bridge({
    ...SLIDES,
    "preview.slide": async (request) => ({
      slides: request.names.map((file) => ({
        file,
        svg: big,
        bytes: Buffer.byteLength(big, "utf8"),
        openable: `projects/demo/.preview/live/${file}`,
      })),
    }),
  });
  const { ask, asked } = scripted([(d) => answer(d, { action: "approve" })]);
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, purpose: "final", pages: "1,3,4" });
  assert.equal(result.decision, "approve");
  const slides = asked[0].detail.preview.slides;
  assert.equal(slides[0].omitted, undefined, "the first page still embeds");
  assert.equal(slides[1].omitted, true, "the second page is over budget");
  assert.equal(slides[1].svg, null);
  assert.equal(slides[2].omitted, true);
  assert.equal(slides[1].openable, "projects/demo/.preview/live/P03.svg", "the sidebar address survives");
});

function deckOf(count) {
  const roster = Array.from({ length: count }, (_, i) => ({ file: "P" + (i + 1) + ".svg", index: i + 1, ok: true, mtime: 100 + i }));
  return bridge({
    ...DRAFTS,
    "preview.slide": SLIDES["preview.slide"],
    "preview.slides": async () => ({ revision: "fixture-revision", total: roster.length, slides: roster, review_drafts: {} }),
  });
}

test("24 pages fit one card; 25 need a second, and only the last batch can be approved", async () => {
  // 24 pages: one card, approve, done.
  let { ask, asked } = scripted([(d) => answer(d, { action: "approve" })]);
  let result = await runPreview({ bridge: deckOf(24), ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.equal(asked.length, 1);
  assert.equal(asked[0].detail.preview.more, false);
  assert.equal(result.export_allowed, true);

  // 25 pages: the first card offers next; an approve there is not a whole-deck approval.
  const b = deckOf(25);
  ({ ask, asked } = scripted([(d) => answer(d, { action: "approve" })]));
  result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.deepEqual([result.status, result.export_allowed], ["incomplete", false]);

  // "next" on the first card, approve on the last: the roster position of page 25 survives.
  ({ ask, asked } = scripted([(d) => answer(d, { action: "next" }), (d) => answer(d, { action: "approve" })]));
  result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.equal(asked[0].detail.preview.more, true);
  assert.equal(asked[0].detail.preview.batch.of, 25);
  assert.equal(asked[1].detail.preview.slides[0].index, 25);
  assert.equal(asked[1].detail.preview.slides[0].file, "P25.svg");
  assert.deepEqual([asked[1].detail.preview.batch.from, asked[1].detail.preview.batch.to], [25, 25]);
  assert.equal(result.scope, "all");
  assert.equal(result.shown, 25);
  assert.deepEqual(result.reviewed_pages, Array.from({ length: 25 }, (_, i) => i + 1));
  assert.equal(result.export_allowed, true);

  // "next" on the last batch is refused: it is not an approval.
  ({ ask, asked } = scripted([(d) => answer(d, { action: "next" }), (d) => answer(d, { action: "approve" })]));
  result = await runPreview({ bridge: deckOf(3), ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.match(asked[1].detail.preview.error, /最后一批/);
  assert.equal(result.decision, "approve");
});

test("a subset preview keeps its roster positions", async () => {
  const subset = scripted([(d) => answer(d, { action: "approve" })]);
  const part = await runPreview({ bridge: deckOf(25), ask: subset.ask, meta: META }, { project: PROJECT, pages: "3,7" });
  assert.deepEqual(subset.asked[0].detail.preview.slides.map((s) => s.index), [3, 7]);
  assert.equal(part.scope, "selected");
});

// --- preview: drafts ----------------------------------------------------------

const draftKey = (purpose, requested) => scopeHash(`${purpose}:${requested.join(",")}`);

test("保存并稍后继续 on a review stores the batch, page and requests; a later call resumes there", async () => {
  const b = deckOf(25);
  const saved = { page: 25, requests: [{ index: 25, file: "P25.svg", text: "放大标题" }] };
  // Reach the second batch, then pause there.
  const two = scripted([
    (d) => answer(d, { action: "next" }),
    (d) => answer(d, { action: "save", draft: saved }),
  ]);
  const result = await runPreview({ bridge: b, ask: two.ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.deepEqual([result.status, result.draft_saved, result.export_allowed, result.review, result.resume],
    ["paused", true, false, "pending", { page: 25, pending_requests: 1 }]);

  const write = b.calls.find((call) => call.cmd === "draft.write");
  assert.equal(write.kind, "review");
  assert.equal(write.key, draftKey("final", Array.from({ length: 25 }, (_, i) => i + 1)));
  assert.equal(write.base_version, null);
  assert.equal(write.draft.purpose, "final");
  assert.equal(write.draft.start, 24, "the saved batch is where the next call opens");
  assert.equal(write.draft.page, 25);
  assert.equal(write.draft.signature.length, 1);
  assert.deepEqual(write.draft.signature[0], { index: 25, file: "P25.svg", mtime: 124 });

  // A fresh session with the same purpose and pages resumes on the saved batch.
  const stored = { kind: "review", version: 3, saved_at: "t", session: "other", draft: write.draft };
  const b2 = bridge({
    ...SLIDES,
    "preview.slides": async () => ({
      total: 25,
      slides: Array.from({ length: 25 }, (_, i) => ({ file: `P${i + 1}.svg`, index: i + 1, ok: true, mtime: 100 + i })),
      review_drafts: { [write.key]: stored },
    }),
  });
  const again = scripted([(d) => answer(d, { action: "revise", requests: [{ index: 25, file: "P25.svg", text: "放大标题" }] })]);
  const outcome = await runPreview({ bridge: b2, ask: again.ask, meta: { ...META, session: { id: "s2", cwd: "/work" } } }, { project: PROJECT, purpose: "final" });
  assert.equal(outcome.decision, "revise");
  assert.equal(again.asked.length, 1, "no first-batch card: the review opens on the saved batch");
  const detail = again.asked[0].detail;
  assert.deepEqual([detail.preview.batch.from, detail.preview.batch.to], [25, 25]);
  assert.equal(detail.preview.draft.page, 25);
  assert.deepEqual(detail.preview.draft.requests, [{ index: 25, file: "P25.svg", text: "放大标题" }]);
  assert.equal(detail.preview.draft.diff, null, "nothing changed since the draft");
  assert.equal(detail.focus, "resume");
  assert.equal(detail.preview.budget_s, 0);

  // Sending the restored requests consumes the draft.
  const cleared = b2.calls.find((call) => call.cmd === "draft.clear");
  assert.deepEqual([cleared.key, cleared.base_version, cleared.all], [write.key, 3, undefined]);
});

test("resuming the last batch still blocks approval and permits repair of an earlier failed page", async () => {
  const requested = Array.from({ length: 25 }, (_, i) => i + 1);
  const stored = { version: 1, draft: { purpose: "final", requested, start: 24, page: 25, requests: [] } };
  const b = bridge({
    ...SLIDES,
    "preview.slides": async () => ({
      slides: requested.map((index) => ({
        file: `P${index}.svg`, index, ok: index !== 3, error: index === 3 ? "invalid SVG" : undefined,
      })),
      review_drafts: { [draftKey("final", requested)]: stored },
    }),
  });
  const approve = scripted([(d) => answer(d, { action: "approve" })]);
  const args = { project: PROJECT, purpose: "final" };
  const blocked = await runPreview({ bridge: b, ask: approve.ask, meta: META }, args);
  assert.equal(approve.asked[0].detail.preview.batch.from, 25);
  assert.equal(blocked.status, "incomplete");
  assert.equal(blocked.export_allowed, false);
  assert.deepEqual(blocked.failed.map((page) => page.index), [3]);

  const requests = [{ index: 3, file: "P3.svg", text: "修复预览" }];
  const repair = scripted([(d) => answer(d, { action: "revise", requests })]);
  const revision = await runPreview({ bridge: b, ask: repair.ask, meta: META }, args);
  assert.equal(revision.decision, "revise");
  assert.deepEqual(revision.requests, requests);
});

test("a page redone since the draft was saved is flagged for checking, not silently reused", () => {
  const slides = [
    { index: 1, file: "P01.svg", mtime: 1 }, { index: 2, file: "P02.svg", mtime: 5 }, { index: 3, file: "P03.svg", mtime: 1 },
  ];
  const requested = [1, 2, 3];
  const stored = { version: 1, draft: {
    purpose: "final", requested, start: 0, page: 2,
    requests: [{ index: 2, file: "P02.svg", text: "old wording" }, { index: 1, file: "P01.svg", text: "fine" }],
    signature: [{ index: 1, file: "P01.svg", mtime: 1 }, { index: 2, file: "P02.svg", mtime: 2 }, { index: 4, file: "P04.svg", mtime: 1 }],
  } };
  const restored = restoreReview(stored, { purpose: "final", requested, slides });
  assert.deepEqual(restored.diff, { changed: [2], removed: [4], flagged: 1 });
  assert.equal(restored.page, 2);
  assert.equal(restored.version, 1);

  // Another purpose, or other pages, is not this preview's draft.
  assert.deepEqual(restoreReview(stored, { purpose: "stage", requested, slides }).requests, []);
  assert.deepEqual(restoreReview(stored, { purpose: "final", requested: [1, 2], slides }).requests, []);
  assert.equal(restoreReview(null, { purpose: "final", requested, slides }).requests.length, 0);
  // A page that no longer exists falls back to the batch start.
  const moved = restoreReview({ ...stored, draft: { ...stored.draft, page: 4 } }, { purpose: "final", requested, slides });
  assert.equal(moved.page, 1);
});

test("a failed or colliding draft save keeps the requests on the card for a retry", async () => {
  let attempts = 0;
  const b = bridge({
    ...SLIDES,
    "preview.slides": async () => ({ ...await SLIDES["preview.slides"](), review_drafts: {} }),
    "draft.write": async (request) => {
      attempts += 1;
      if (attempts === 1) throw Object.assign(new Error("disk full"), { code: "io_error" });
      if (attempts === 2) {
        throw Object.assign(new Error("另一个会话保存了更新的草稿，这次没有覆盖它。"), {
          code: "draft_conflict", details: { current: { version: 5, draft: {} } },
        });
      }
      return { version: 6, saved_at: "t" };
    },
  });
  const requests = [{ index: 3, file: "P03.svg", text: "放大标题" }];
  const { ask, asked } = scripted([
    (d) => answer(d, { action: "save", draft: { page: 3, requests } }),
    (d) => answer(d, { action: "save" }),
    (d) => answer(d, { action: "save" }),
  ]);
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.deepEqual([result.status, result.draft_saved, result.export_allowed], ["paused", true, false]);
  assert.equal(attempts, 3);
  assert.match(asked[1].detail.preview.error, /没有保存成功/);
  assert.match(asked[1].detail.preview.errorDetail, /disk full/);
  assert.deepEqual(asked[1].detail.preview.draft.requests, requests, "the typed requests come back");
  assert.equal(asked[1].detail.preview.draft.page, 3);
  assert.match(asked[2].detail.preview.error, /另一个会话/);
  const versions = b.calls.filter((call) => call.cmd === "draft.write").map((call) => call.base_version);
  assert.deepEqual(versions, [null, null, 5], "the retry after a conflict is anchored to the draft that won");
});

test("a whole-deck approval closes every review draft; a skipped stage preview keeps its own", async () => {
  const b = deckOf(4);
  await runPreview({ bridge: b, ask: scripted([(d) => answer(d, { action: "approve" })]).ask, meta: META }, { project: PROJECT, purpose: "final" });
  assert.deepEqual(b.calls.find((call) => call.cmd === "draft.clear"), { cmd: "draft.clear", project: PROJECT, kind: "review", all: true });

  const skipped = deckOf(4);
  await runPreview({ bridge: skipped, ask: scripted([(d) => answer(d, { action: "skip" })]).ask, meta: META }, { project: PROJECT, purpose: "stage" });
  assert.deepEqual([skipped.calls.some((call) => call.cmd === "draft.clear"), skipped.calls.some((call) => call.cmd === "draft.write")], [false, false]);
});

test("a stage preview distinguishes skipping from pausing", async () => {
  const run = (reply, extra = {}) => runPreview({ bridge: clean(), ask: scripted([typeof reply === "function" ? reply : () => reply]).ask, meta: META }, { project: PROJECT, purpose: "stage", ...extra });
  let result = await run((d) => answer(d, { action: "skip" }));
  assert.deepEqual([result.status, result.reason, result.continue, result.export_allowed], ["skipped", "skipped", true, false]);
  // A closed card is "later" without a nonce; it is a pause, never a skip.
  result = await run({ action: "later" });
  assert.deepEqual([result.status, result.reason, result.continue, result.export_allowed, result.draft_saved], ["paused", "paused", false, false, false], "a pause stops the work");
  result = await run((d) => answer(d, { action: "save", draft: { page: 1, requests: [{ index: 1, file: "P01.svg", text: "x" }] } }));
  assert.deepEqual([result.status, result.draft_saved, result.continue], ["paused", true, false]);
  assert.equal(result.review, undefined, "a stage preview is not a review");
  result = await run((d) => answer(d, { action: "close" }));
  assert.equal(result.status, "paused");
});

test("stage2Initial and stage1Initial build the same defaults the page would submit untouched", () => {
  assert.deepEqual(stage2Initial({}), {
    direction: 0, delivery_purpose: "balanced", page_count: "", image_usage: [], image_notes: "", image_ai_path: "",
    proactive_speaker_notes: true, proactive_custom_animations: false, proactive_narration_audio: false,
    generation_mode: "continuous", refine_spec: false, design_spec_depth: "brief", template_application: "",
  });
  assert.deepEqual(stage1Initial({ template: { mode: "templates", preselected_keys: ["library:deck:a"] } }), {
    prose: {}, canvas: "",
    template: { mode: "templates", selection_keys: ["library:deck:a"], labels: { "library:deck:a": "a" } },
  });
});

test("catalog retry preserves the successful page, entry selection and original direction", async () => {
  const initial = stage1Initial(VIEW.model);
  const picked = { ...initial, template: { mode: "templates", selection_keys: ["library:deck:a"] } };
  let attempts = 0;
  const b = bridge({
    ...HANDLERS,
    "catalog.covers": request => {
      if (++attempts === 2) throw new Error("Catalog unavailable");
      return HANDLERS["catalog.covers"](request);
    },
  });
  const { ask, asked } = scripted([
    d => answer(d, { action: "catalog", kind: "deck", origin: "quick:library:deck:a", draft: initial }),
    d => answer(d, { action: "catalog", kind: "brand", draft: picked, query: "a" }),
    d => answer(d, { action: "catalog", ...d.panel.retry, draft: picked }),
    d => answer(d, { action: "back", restore: true, draft: picked }),
    d => answer(d, { action: "later" }),
  ]);
  await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(asked[2].detail.errorKind, "catalog_failed");
  assert.equal(asked[2].detail.panel.kind, "deck");
  assert.equal(asked[3].detail.panel.kind, "brand");
  assert.equal(asked[3].detail.panel.retry, undefined);
  assert.deepEqual(asked[4].detail.draft.template, initial.template);
  assert.equal(asked[4].detail.focus, "quick:library:deck:a");
});

test("quick picker refresh uses saved keys and returns real candidates without changing the draft", async () => {
  const key = "library:local:style:review";
  const draft = { ...stage1Initial(VIEW.model), template: { mode: "templates", selection_keys: [key] } };
  const items = [{ key, label: "Review", kind: "style", cover: null }];
  const b = bridge({ ...HANDLERS, "catalog.covers": () => ({ items }) });
  const { ask, asked } = scripted([
    d => answer(d, { action: "featured", draft }),
    d => answer(d, { action: "later" }),
  ]);
  await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.deepEqual(b.calls.find(call => call.cmd === "catalog.covers"),
    { cmd: "catalog.covers", project: PROJECT, lang: asked[0].detail.lang, kind: "featured", selected_keys: [key] });
  assert.equal(asked[1].detail.focus, `quick-open:${key}`);
  assert.deepEqual(asked[1].detail.model.template.featured, items);
  assert.deepEqual(asked[1].detail.draft, draft);
});
