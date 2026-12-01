import assert from "node:assert/strict";
import { test } from "node:test";

import { runConfirm } from "../lib/confirm.js";
import { parsePages, runPreview } from "../lib/preview.js";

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
  const ask = async ({ id, detail }) => {
    asked.push({ id, detail });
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
  model: { prose: [] },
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

test("ppt_master_dsh_confirm returns the receipt and binds it to this card round", async () => {
  const b = bridge(HANDLERS);
  const { ask } = scripted([(detail) => answer(detail, {
    action: "submit",
    selection: { template: { mode: "free_design", selection_keys: [] } },
    draft: { audience: "leaders" },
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
    (detail) => answer(detail, { action: "catalog", kind: "deck", query: "", offset: 0, draft: { audience: "kept" } }),
    (detail) => answer(detail, { action: "back", draft: { audience: "kept" } }),
    (detail) => answer(detail, { action: "submit", selection: { reject: true } }),
    (detail) => answer(detail, { action: "submit", selection: {} }),
  ]);
  const result = await runConfirm({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "confirmed");

  assert.equal(asked[0].detail.panel, null);
  assert.equal(asked[0].detail.draft.audience, undefined);
  assert.equal(asked[1].detail.panel.kind, "deck");
  assert.equal(asked[1].detail.panel.items[0].cover.startsWith("data:image/jpeg"), true);
  assert.equal(asked[1].detail.draft.audience, "kept", "the draft survives a new question");
  assert.equal(asked[2].detail.panel, null, "back closes the gallery");
  assert.equal(asked[2].detail.error, null);
  assert.equal(asked[3].detail.error, "Choose at most one workspace per kind.", "the server's words come back on the card");
  assert.ok(asked.every((item) => item.id.startsWith(`ppt-master-dsh:${asked[0].id.split(":")[1]}:confirm:`)));
  assert.equal(new Set(asked.map((item) => item.detail.nonce)).size, 4, "every round has its own nonce");
  assert.equal(asked[0].detail.projectionOk, true);
});

test("later, a plain note, a timeout and a stale card all end without a receipt", async () => {
  const cases = [
    { reply: (d) => answer(d, { action: "later" }), expect: { status: "pending" } },
    { reply: { action: "note", text: "第二页再活泼一点" }, expect: { status: "pending", user_note: "第二页再活泼一点" } },
    { reply: null, expect: { status: "pending" } },
  ];
  for (const item of cases) {
    const b = bridge(HANDLERS);
    const result = await runConfirm({ bridge: b, ask: scripted([item.reply]).ask, meta: META }, { project: PROJECT });
    const expected = { stage: 1, resume: result.resume, ...item.expect };
    assert.deepEqual(result, expected);
    assert.equal(b.calls.some((call) => call.cmd === "confirm.submit"), false);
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

test("parsePages understands all, ranges, lists and bounds", () => {
  assert.deepEqual(parsePages("all", 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(parsePages(undefined, 3), [1, 2, 3]);
  assert.deepEqual(parsePages("1-3", 10), [1, 2, 3]);
  assert.deepEqual(parsePages("5-3", 10), [3, 4, 5]);
  assert.deepEqual(parsePages("3, 1;7", 5), [1, 3]);
  assert.deepEqual(parsePages("9", 5), []);
  assert.deepEqual(parsePages("2,2,4", 10), [2, 4]);
});

const SLIDES = {
  "preview.slides": async () => ({
    project: "/work/projects/demo",
    total: 4,
    slides: [
      { index: 1, file: "P01.svg", ok: true },
      { index: 2, file: "P02.svg", ok: false, error: "XML parse error" },
      { index: 3, file: "P03.svg", ok: true },
      { index: 4, file: "P04.svg", ok: true },
    ],
  }),
  "preview.slide": async (request) => ({
    slides: request.names.map((file) => ({ file, svg: `<svg>${file}</svg>`, openable: `projects/demo/.preview/live/${file}` })),
  }),
};

test("ppt_master_dsh_preview renders the requested pages, skips broken ones and reports a verdict", async () => {
  const b = bridge(SLIDES);
  const { ask, asked } = scripted([(detail) => answer(detail, {
    action: "revise",
    requests: [{ index: 3, file: "P03.svg", text: "标题太长" }, { text: "" }],
  })]);
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, pages: "1-3" });
  assert.deepEqual(result, {
    status: "reviewed",
    decision: "revise",
    requests: [{ index: 3, file: "P03.svg", text: "标题太长" }],
    shown: 2,
    total: 4,
    failed: [{ file: "P02.svg", error: "XML parse error" }],
  });
  const detail = asked[0].detail;
  assert.equal(detail.view, "preview");
  assert.deepEqual(detail.preview.slides.map((slide) => slide.file), ["P01.svg", "P03.svg"]);
  assert.equal(detail.preview.budget_s, 0);
  assert.equal(b.calls.find((call) => call.cmd === "preview.slide").write, true);
});

test("a budget turns into a timed wait and a timeout means continue", async () => {
  const b = bridge(SLIDES);
  const ask = async (_question, options) => {
    assert.equal(options.timeoutMs, 90_000);
    return null;
  };
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, pages: "1-5", budget_s: 90 });
  assert.deepEqual(result, {
    status: "shown", decision: "none", reason: "timeout", continue: true,
    shown: 3, total: 4, failed: [{ file: "P02.svg", error: "XML parse error" }],
  });
});

test("approve, free text, later and an empty revision", async () => {
  const run = (reply) => runPreview(
    { bridge: bridge(SLIDES), ask: scripted([typeof reply === "function" ? reply : () => reply]).ask, meta: META },
    { project: PROJECT, delivered: "projects/demo/exports/deck.pptx" },
  );
  let result = await run((d) => answer(d, { action: "approve" }));
  assert.equal(result.status, "incomplete");

  result = await run({ action: "note", text: "第 4 页换成柱状图" });
  assert.deepEqual(result.requests, [{ index: null, file: null, text: "第 4 页换成柱状图" }]);

  result = await run((d) => answer(d, { action: "revise", requests: [] }));
  assert.deepEqual([result.decision, result.reason], ["none", "empty_revision"]);

  result = await run((d) => answer({ nonce: "stale" }, { action: "approve" }));
  assert.equal(result.decision, "none", "a stale card cannot approve");
});

test("a delivered deck becomes openable relative to the workspace", async () => {
  const { ask, asked } = scripted([(d) => answer(d, { action: "approve" })]);
  await runPreview({ bridge: bridge(SLIDES), ask, meta: META }, { project: PROJECT, delivered: "projects/demo/exports/deck.pptx" });
  assert.deepEqual(asked[0].detail.preview.delivered, {
    path: "/work/projects/demo/exports/deck.pptx",
    openable: "projects/demo/exports/deck.pptx",
  });
});

test("an empty deck never asks", async () => {
  const b = bridge({ "preview.slides": async () => ({ total: 0, slides: [] }) });
  const { ask } = scripted([() => assert.fail("must not ask")]);
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT });
  assert.equal(result.status, "empty");
});

test("pages past the payload budget keep their address and drop their svg", async () => {
  const big = "<svg>".padEnd(1_600_000, "x") + "</svg>";
  const b = bridge({
    "preview.slides": SLIDES["preview.slides"],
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
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, pages: "1,3,4" });
  assert.equal(result.decision, "approve");
  const slides = asked[0].detail.preview.slides;
  assert.equal(slides[0].omitted, undefined, "the first page still embeds");
  assert.equal(slides[1].omitted, true, "the second page is over budget");
  assert.equal(slides[1].svg, null);
  assert.equal(slides[2].omitted, true);
  assert.equal(slides[1].openable, "projects/demo/.preview/live/P03.svg", "the sidebar address survives");
});

test("all 25 pages require a second card and preserve roster positions", async () => {
  const roster = Array.from({ length: 25 }, (_, i) => ({ file: "P" + (i + 1) + ".svg", index: i + 1, ok: true }));
  const b = bridge({ ...SLIDES, "preview.slides": async () => ({ total: roster.length, slides: roster }) });
  const { ask, asked } = scripted([
    (d) => answer(d, { action: "next" }),
    (d) => answer(d, { action: "approve" }),
  ]);
  const result = await runPreview({ bridge: b, ask, meta: META }, { project: PROJECT, pages: "all" });
  assert.equal(asked[0].detail.preview.more, true);
  assert.equal(asked[1].detail.preview.slides[0].index, 25);
  assert.equal(result.scope, "all");
  assert.equal(result.shown, 25);
  assert.deepEqual(result.reviewed_pages, roster.map((s) => s.index));
  const subset = scripted([(d) => answer(d, { action: "approve" })]);
  const part = await runPreview({ bridge: b, ask: subset.ask, meta: META }, { project: PROJECT, pages: "3,7" });
  assert.deepEqual(subset.asked[0].detail.preview.slides.map((s) => s.index), [3, 7]);
  assert.equal(part.scope, "selected");
});
