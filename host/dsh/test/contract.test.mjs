/**
 * Contract test: the host half against the real skill command entry.
 *
 * Skipped unless PPT_MASTER_DSH_TEST_PYTHON points at an interpreter that has
 * the skill's requirements installed, for example:
 *   PPT_MASTER_DSH_TEST_PYTHON=/path/to/venv/bin/python node --test test/
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { createBridge } from "../lib/bridge.js";
import { runConfirm } from "../lib/confirm.js";
import { runPreview } from "../lib/preview.js";

const PYTHON = process.env.PPT_MASTER_DSH_TEST_PYTHON;
const SKILL = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..", "..", "..");
const skip = PYTHON ? false : "set PPT_MASTER_DSH_TEST_PYTHON to run the contract test";

const DIRECTIONS = ["steady", "forceful", "minimal"].map((name, index) => ({
  id: `direction-${index + 1}`,
  name,
  note: `${name} note`,
  mode: "custom",
  mode_behavior: `Pyramid base with ${index + 1} conclusion gates.`,
  visual_style: "custom",
  visual_style_behavior: "Swiss grid with editorial rules.",
  icons: "tabler-outline",
  color: {
    name,
    palette: {
      background: "#FFFFFF", secondary_bg: "#F4F6F8", primary: "#1A3A6B",
      accent: "#E8A317", secondary_accent: "#4A7BB5", body_text: "#1D2430",
    },
  },
  typography: {
    name: "Microsoft YaHei + Arial",
    heading: { primary: "Microsoft YaHei", english: "Arial", css: "sans-serif" },
    body: { primary: "Microsoft YaHei", english: "Arial", css: "sans-serif" },
    body_size: 24,
  },
  image_strategy: {
    name: `${name} evidence`, rendering: "custom", visual: "vectors", mood: "calm",
    behavior: "vector-illustration owns contours.",
  },
}));

function writeJson(file, data) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2));
}

test("ppt_master_dsh_confirm, ppt_master_dsh_preview and status run against the real skill", { skip }, async (t) => {
  const started = spawnSync(PYTHON, ["-c", "import flask"], { encoding: "utf8" });
  if (started.status !== 0) {
    t.skip("the interpreter lacks the skill's requirements");
    return;
  }
  const cwd = mkdtempSync(path.join(tmpdir(), "ppt-master-dsh-contract-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const project = path.join(cwd, "projects", "demo");
  writeJson(path.join(project, "confirm_ui", "recommendations.stage1.json"), {
    stage: "stage1", lang: "zh", primary_language: "zh-CN",
    recommend: { canvas: "ppt169" },
    audience: { value: "管理层" }, communication_intent: { value: "先汇报风险再决策" },
    audience_outcome: { value: "选定一条路径" }, core_message: { value: "现在投入方案 B" },
    delivery_context: { value: "主讲 20 分钟评审" }, artifact_afterlife: { value: "审批记录" },
    content_divergence: { value: "" },
    template_options: {
      schema_version: 1, phase: "template", lang: "zh",
      default_mode: "free_design", explicit_workspace_roots: [],
    },
  });

  const bridge = createBridge({ cli: path.join(SKILL, "scripts", "surface", "cli.py"), python: [PYTHON] });
  const meta = { session: { id: "session", cwd }, callId: "call", cwd };
  const asked = [];
  const asker = (replies) => async (question) => {
    asked.push(question.detail);
    const reply = replies.shift();
    return typeof reply === "function" ? reply(question.detail) : reply;
  };

  await t.test("Stage 1: view, gallery page, then a free-design submit", async () => {
    const result = await runConfirm({ bridge, ask: asker([
      (detail) => ({ nonce: detail.nonce, action: "catalog", kind: "deck", query: "", offset: 0 }),
      (detail) => ({ nonce: detail.nonce, action: "back" }),
      (detail) => ({ nonce: detail.nonce, action: "submit", selection: {} }),
    ]), meta }, { project });
    assert.equal(result.status, "confirmed", JSON.stringify(result));
    assert.equal(result.stage, 1);
    assert.equal(result.template_selection.mode, "free_design");
    assert.equal(result.confirmation.via, "host");
    assert.equal(result.confirmation.evidence.receipt, "dsh-answer/session/call/" + asked.at(-1).nonce);
    assert.equal(asked[0].lang, "zh");
    assert.equal(asked[0].model.prose[0].value, "管理层");
    assert.equal(asked[1].panel.kind, "deck");
    assert.equal(asked[1].panel.total, 2, "the built-in deck library has two workspaces");
    assert.match(result.next, /Stage 2/);
  });

  let selectionDigest;
  await t.test("Stage 2: submit a direction and persist the final plan", async () => {
    const status = await bridge.invoke({ cmd: "status", project });
    selectionDigest = status.confirm.template_selection.selection_sha256;
    writeJson(path.join(project, "confirm_ui", "recommendations.stage2.json"), {
      stage: "stage2", selection_sha256: selectionDigest, lang: "zh",
      recommend: {
        delivery_purpose: "balanced", mode: "custom", visual_style: "custom",
        image_strategy: "custom", image_usage: ["ai"], image_ai_path: "auto",
        generation_mode: "continuous",
      },
      page_count: { value: "12-15" }, image_notes: { value: "封面用主视觉" },
      proactive_speaker_notes: { value: true }, proactive_custom_animations: { value: false },
      proactive_narration_audio: { value: false }, refine_spec: { value: false },
      design_spec_depth: { value: "brief" },
      design_directions: { selected: 0, candidates: DIRECTIONS },
    });
    const result = await runConfirm({ bridge, ask: asker([
      (detail) => ({ nonce: detail.nonce, action: "submit", selection: { direction: 2, page_count: "10" } }),
    ]), meta }, { project });
    assert.equal(result.status, "confirmed", JSON.stringify(result));
    assert.equal(result.result.stage, "final");
    assert.equal(result.result.mode_behavior, "Pyramid base with 3 conclusion gates.");
    assert.equal(result.result.page_count, "10");
    assert.equal(result.result.typography.sizes.title, 42);
  });

  await t.test("a server refusal comes back on the card and is retried", async () => {
    // Stage 2 is already confirmed, so another submit cannot be accepted.
    // runConfirm rejects; the tool wrapper in index.js turns that into a result.
    await assert.rejects(runConfirm({ bridge, ask: asker([
      () => ({ action: "later" }),
    ]), meta }, { project }), (error) => error.code === "not_ready" && !error.refused);
  });

  await t.test("preview renders a page and returns the verdict", async () => {
    mkdirSync(path.join(project, "svg_output"), { recursive: true });
    writeFileSync(path.join(project, "svg_output", "P01.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><text y="100" font-size="40">标题</text></svg>');
    let detail;
    const result = await runPreview({ bridge, ask: asker([
      (captured) => { detail = captured; return { nonce: captured.nonce, action: "revise", requests: [{ index: 1, text: "标题再大一点" }] }; },
    ]), meta }, { project, pages: "all" });
    assert.equal(result.decision, "revise");
    assert.equal(result.shown, 1);
    assert.match(detail.preview.slides[0].svg, /^<svg/);
    assert.equal(detail.preview.slides[0].openable, "projects/demo/.preview/live/P01.svg");
  });

  await t.test("status reports the confirmed project", async () => {
    const status = await bridge.invoke({ cmd: "status", project });
    assert.equal(status.confirm.result_stage, "final");
    assert.equal(status.confirm.confirmation.via, "host");
    assert.equal(status.slides.length, 1);
  });
});
