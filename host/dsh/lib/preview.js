/**
 * `ppt_preview`: render pages as self-contained SVGs, show them in a card,
 * and return the user's verdict. With a time budget the wait ends by itself,
 * which is how the early gate stays non-blocking.
 */
import path from "node:path";
import { newNonce, questionId } from "./id.js";

const MAX_PAGES = 24;
const PREVIEW_TITLE = {
  zh: "预览演示页面",
  "zh-TW": "預覽簡報頁面",
  en: "Preview the slides",
  ja: "スライドのプレビュー",
};

/**
 * Parse "all" | "1-5" | "3,7" | "6" into sorted unique 1-based page numbers.
 */
export function parsePages(spec, total) {
  if (spec === undefined || spec === null || String(spec).trim() === "" || String(spec).trim() === "all") {
    return range(1, total);
  }
  const out = new Set();
  for (const part of String(spec).split(/[\s,;]+/).filter(Boolean)) {
    const span = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (span) {
      const [lo, hi] = [Number(span[1]), Number(span[2])].sort((a, b) => a - b);
      range(lo, hi).forEach((index) => out.add(index));
      continue;
    }
    if (/^\d+$/.test(part)) out.add(Number(part));
  }
  return [...out].filter((index) => index >= 1 && index <= total).sort((a, b) => a - b);
}

function range(lo, hi) {
  const out = [];
  for (let index = lo; index <= hi; index += 1) out.push(index);
  return out;
}

function openable(cwd, target) {
  if (!target) return null;
  const relative = path.relative(cwd, path.resolve(cwd, target));
  return relative.startsWith("..") || path.isAbsolute(relative)
    ? null
    : relative.split(path.sep).join("/");
}

export async function runPreview(deps, args) {
  const { bridge, ask, meta } = deps;
  const { project } = args;
  const pages = args.pages ?? "all";
  const budgetSeconds = Math.max(0, Number(args.budget_s) || 0);
  const delivered = typeof args.delivered === "string" && args.delivered.trim()
    ? args.delivered.trim()
    : null;

  const listing = await bridge.invoke({ cmd: "preview.slides", project });
  const slides = listing.slides || [];
  if (!slides.length) {
    return {
      status: "empty",
      decision: "none",
      shown: 0,
      total: 0,
      note: "svg_output/ 里还没有页面。先完成至少一页再调用 ppt_preview。",
    };
  }
  const failed = slides
    .filter((slide) => !slide.ok)
    .map((slide) => ({ file: slide.file, error: slide.error }));
  const wanted = parsePages(pages, slides.length)
    .filter((index) => slides[index - 1].ok)
    .map((index) => slides[index - 1].file)
    .slice(0, MAX_PAGES);
  const rendered = wanted.length
    ? (await bridge.invoke({
      cmd: "preview.slide",
      project,
      names: wanted,
      max_dimension: 1280,
      write: true,
      cwd: meta.cwd,
    })).slides
    : [];

  const nonce = newNonce();
  const detail = {
    v: 1,
    view: "preview",
    nonce,
    session: meta.session,
    project,
    projectName: listing.project ? path.basename(listing.project) : path.basename(project),
    preview: {
      slides: rendered,
      failed,
      total: listing.total,
      requested: pages,
      budget_s: budgetSeconds,
      delivered: delivered
        ? { path: path.resolve(meta.cwd, delivered), openable: openable(meta.cwd, delivered) }
        : null,
    },
  };
  const reply = await ask(
    { id: questionId(project, "preview", nonce), question: PREVIEW_TITLE.zh, detail },
    { timeoutMs: budgetSeconds > 0 ? budgetSeconds * 1000 : 0 },
  );

  const base = {
    shown: rendered.filter((slide) => slide.svg).length,
    total: listing.total,
    failed,
  };
  if (!reply) return { status: "shown", decision: "none", reason: "timeout", continue: true, ...base };
  // Free text typed into the stock composer carries no nonce by nature.
  if ((reply.nonce !== nonce && reply.action !== "note") || reply.action === "later") {
    return { status: "shown", decision: "none", reason: "later", continue: true, ...base };
  }
  if (reply.action === "approve") {
    return { status: "reviewed", decision: "approve", ...base };
  }
  const requests = (Array.isArray(reply.requests) ? reply.requests : [])
    .filter((item) => item && typeof item.text === "string" && item.text.trim())
    .map((item) => ({
      index: Number.isInteger(item.index) ? item.index : null,
      file: typeof item.file === "string" ? item.file : null,
      text: item.text.trim(),
    }));
  if (reply.action === "revise" && requests.length) {
    return { status: "reviewed", decision: "revise", requests, ...base };
  }
  if (reply.action === "note" && reply.text) {
    return {
      status: "reviewed",
      decision: "revise",
      requests: [{ index: null, file: null, text: reply.text }],
      ...base,
    };
  }
  return { status: "shown", decision: "none", reason: "empty_revision", continue: true, ...base };
}
