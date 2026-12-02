/**
 * `ppt_master_dsh_preview`: render pages as self-contained SVGs, show them in a
 * card, and return the user's verdict. One tool serves three previews, named
 * by `purpose` so that the card and the workflow agree on what is at stake:
 *
 *   stage      an early look while production runs; a budget ends the wait by
 *              itself and nobody answering means "carry on"
 *   final      the whole-deck review before export; it waits, nothing but an
 *              explicit approval of the complete deck sets `export_allowed`,
 *              and every other way out leaves the review pending
 *   delivered  the exported deck; the card opens it, feedback starts a new
 *              revision round, and ending the view exports nothing again
 *
 * A call that omits `purpose` is read from its arguments the way it always
 * was: `delivered` shows the deck, a budget paces a stage preview, anything
 * else is the final review.
 */
import path from "node:path";
import { newNonce, questionId, receiptId, scopeHash } from "./id.js";
import { ToolError } from "./paths.js";

const MAX_PAGES = 24;
// One question detail carries every page; keep the whole card under a size a
// conversation transport serves quickly. Pages beyond the budget keep their
// sidebar address so nothing becomes unreachable.
const MAX_TOTAL_BYTES = 2_500_000;
// A card whose answers cannot be trusted gets that many fresh cards before
// the call gives up and leaves the review pending.
const MAX_REASKS = 3;
const MAX_DRAFT_REQUESTS = 50;

export const PURPOSES = ["stage", "final", "delivered"];

const TITLES = {
  stage: { zh: "预览演示页面", "zh-TW": "預覽簡報頁面", en: "Preview the slides", ja: "スライドのプレビュー" },
  final: { zh: "审阅整份演示稿", "zh-TW": "審閱整份簡報", en: "Review the whole deck", ja: "スライド全体を確認" },
  delivered: { zh: "成稿已导出", "zh-TW": "成稿已匯出", en: "The deck is exported", ja: "完成稿を書き出しました" },
};

const REFUSALS = {
  bad_requests: "修改要求没有送到：格式不对。内容还在卡片上，请重试。",
  target_mismatch: "修改要求没有送到：目标页与文件名对不上。请核对每条修改的目标页后再提交。",
  page_outside_batch: "修改要求没有送到：有一条修改指向这张卡片以外的页。请改成当前批次里的页，或选“整份稿子”。",
  last_batch: "这已经是最后一批。请提交修改要求，或批准整稿。",
  unknown_action: "这张卡片没有识别刚才的操作，请再试一次。",
  stale: "刚才的操作来自一张旧卡片，请在这张卡片上重新操作。",
  save_failed: "草稿没有保存成功，内容还在卡片上。可以重试，或选择不保存、稍后继续。",
  save_conflict: "另一个会话也保存了这个项目的审阅草稿。再点一次“保存并稍后继续”会改用这张卡片上的内容；想保留那边的草稿，请不要保存。",
};

/**
 * The preview a call asks for. An explicit `purpose` wins; otherwise the
 * arguments decide, exactly as the tool behaved before `purpose` existed.
 */
export function resolvePurpose(args = {}) {
  const named = typeof args.purpose === "string" ? args.purpose.trim() : "";
  if (PURPOSES.includes(named)) {
    if (named === "delivered" && !deliveredOf(args)) {
      throw new ToolError("bad_request", "purpose 是 delivered 时，必须用 delivered 指向已导出的 PPTX。");
    }
    return named;
  }
  if (named) throw new ToolError("bad_request", `purpose 必须是 ${PURPOSES.join("、")} 之一，或省略。`);
  if (deliveredOf(args)) return "delivered";
  if (Number(args.budget_s) > 0) return "stage";
  return "final";
}

function deliveredOf(args) {
  return typeof args.delivered === "string" && args.delivered.trim() ? args.delivered.trim() : null;
}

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
      range(Math.max(1, lo), Math.min(total, hi)).forEach((index) => out.add(index));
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

/**
 * Turn what a card sent into the requests the workflow may act on, or name
 * why it cannot. A page target must be one this card showed and its file must
 * be the roster's file for that page; a whole-deck request carries no file.
 * The host cannot see text a card never sent, so it never guesses a target.
 */
export function normalizeRequests(raw, { batch, roster }) {
  if (raw === undefined || raw === null) return { ok: true, requests: [] };
  if (!Array.isArray(raw)) return { ok: false, reason: "bad_requests" };
  const shown = new Set(batch);
  const requests = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { ok: false, reason: "bad_requests" };
    const text = typeof item.text === "string" ? item.text.trim() : "";
    if (!text) continue; // an empty line is not a request and never blocks an approval
    const file = typeof item.file === "string" && item.file ? item.file : null;
    if (item.index === undefined || item.index === null) {
      if (file) return { ok: false, reason: "target_mismatch" };
      requests.push({ index: null, file: null, text });
      continue;
    }
    if (!Number.isInteger(item.index) || !shown.has(item.index)) return { ok: false, reason: "page_outside_batch" };
    const expected = roster.get(item.index) ?? null;
    if (file && file !== expected) return { ok: false, reason: "target_mismatch" };
    requests.push({ index: item.index, file: expected, text });
  }
  return { ok: true, requests };
}

/** Requests kept exactly as typed, for a draft: only the shape is made safe. */
function draftRequests(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_DRAFT_REQUESTS)
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      index: Number.isInteger(item.index) ? item.index : null,
      file: typeof item.file === "string" ? item.file.slice(0, 255) : null,
      text: typeof item.text === "string" ? item.text.slice(0, 20_000) : "",
    }));
}

function pendingCount(requests) {
  return requests.filter((item) => typeof item.text === "string" && item.text.trim()).length;
}

/**
 * Apply a saved review draft to this call. The draft belongs to this call when
 * it was saved for the same purpose and the same pages; anything else is left
 * alone. Pages that changed since the draft was saved are reported so the card
 * can ask the user to check them before the requests are sent.
 */
export function restoreReview(stored, { purpose, requested, slides }) {
  const fresh = { version: null, start: 0, page: requested[0], requests: [], diff: null };
  const draft = stored && typeof stored === "object" && stored.draft;
  if (!draft || typeof draft !== "object") return fresh;
  if (draft.purpose !== purpose || !Array.isArray(draft.requested)) return fresh;
  if (draft.requested.length !== requested.length || draft.requested.some((page, i) => page !== requested[i])) {
    return { ...fresh, ignored: "other_pages" };
  }
  const roster = new Map(slides.map((slide, position) => [slide.index ?? position + 1, slide]));
  const changed = [];
  const removed = [];
  for (const entry of Array.isArray(draft.signature) ? draft.signature : []) {
    const now = roster.get(entry?.index);
    if (!now) removed.push(entry.index);
    else if (now.file !== entry.file || Number(now.mtime) !== Number(entry.mtime)) changed.push(entry.index);
  }
  const requests = draftRequests(draft.requests);
  const flagged = requests.filter((item) => item.index != null
    && (changed.includes(item.index) || removed.includes(item.index))).length;
  const start = Number.isInteger(draft.start)
    ? Math.min(Math.max(0, draft.start), requested.length - 1)
    : 0;
  const page = requested.includes(draft.page) ? draft.page : requested[start];
  return {
    version: Number.isInteger(stored.version) ? stored.version : null,
    start,
    page,
    requests,
    diff: changed.length || removed.length ? { changed, removed, flagged } : null,
  };
}

export async function runPreview(deps, args) {
  if (args.publish === undefined) return runCards(deps, args);
  if (resolvePurpose(args) !== "final" || (args.pages ?? "all") !== "all") {
    throw new ToolError("bad_request", "批准并交付需要 purpose=final 和全稿页范围 all。");
  }
  const review = await runCards(deps, args);
  if (!review.export_allowed) return review;
  const publication = await deps.bridge.invoke({
    cmd: "delivery.publish", project: args.project, revision: review.revision, publish: args.publish,
  }, { timeoutMs: 900_000, signal: deps.meta.signal });
  const delivered = await runCards(deps, {
    project: args.project, purpose: "delivered", delivered: publication.path,
  });
  return { ...delivered, publication };
}

async function runCards(deps, args) {
  const { bridge, ask, meta } = deps;
  const { project } = args;
  const purpose = resolvePurpose(args);
  // Only a stage preview is paced. The final review and the delivered view
  // wait: a wait that ended by itself would read as a decision nobody made.
  const budgetSeconds = purpose === "stage" ? Math.max(0, Number(args.budget_s) || 0) : 0;
  const delivered = deliveredOf(args);
  const pages = args.pages ?? "all";

  const listing = await bridge.invoke({ cmd: "preview.slides", project, purpose,
    ...(args.publish === undefined ? {} : { publish: args.publish }) });
  const slides = listing.slides || [];
  const empty = (reason) => ({
    status: "empty", decision: "none", purpose, reason, continue: purpose === "stage", export_allowed: false,
    shown: 0, total: slides.length, failed: [],
  });
  if (!slides.length) {
    return { ...empty("no_pages"), note: "svg_output/ 里还没有页面。先完成至少一页再调用 ppt_master_dsh_preview。" };
  }
  const requested = parsePages(pages, slides.length);
  if (!requested.length) return empty("no_matching_pages");
  if (args.publish !== undefined && listing.approved && listing.revision) {
    return { export_allowed: true, revision: listing.revision };
  }

  const roster = new Map(slides.map((slide, position) => [slide.index ?? position + 1, slide.file]));
  const byPage = new Map(slides.map((slide, position) => [slide.index ?? position + 1, slide]));
  // A review draft belongs to one preview: its purpose and its exact pages.
  const key = scopeHash(`${purpose}:${requested.join(",")}`);
  const restore = restoreReview(listing.review_drafts?.[key] || null, { purpose, requested, slides });
  if (purpose === "final" && listing.revision && listing.review_drafts?.[key]?.draft?.revision !== listing.revision) {
    restore.start = 0;
  }
  const failed = [];
  const state = {
    page: restore.page,
    requests: restore.requests,
    error: null,
    focus: restore.requests.length || restore.diff ? "resume" : null,
    baseVersion: restore.version,
  };
  let shown = 0;
  let reasks = 0;

  // A resumed review skips earlier cards, but their pages must still be
  // previewable before a whole-deck approval can permit export.
  if (purpose === "final") {
    for (let offset = 0; offset < restore.start; offset += MAX_PAGES) {
      const preceding = requested.slice(offset, Math.min(offset + MAX_PAGES, restore.start));
      const rendered = await renderBatch(bridge, project, meta.cwd, preceding.map((index) => byPage.get(index)), failed);
      shown += rendered.filter((slide) => slide.svg).length;
    }
  }

  for (let offset = restore.start; offset < requested.length; offset += MAX_PAGES) {
    const batch = requested.slice(offset, offset + MAX_PAGES);
    const more = offset + batch.length < requested.length;
    const batchBudget = offset === restore.start ? budgetSeconds : 0;
    const rendered = await renderBatch(
      bridge, project, meta.cwd, batch.map((index) => byPage.get(index)), failed,
    );
    shown += rendered.filter((slide) => slide.svg).length;
    const base = {
      purpose, shown, total: slides.length, failed,
      batch: { from: batch[0], to: batch[batch.length - 1], of: requested.length },
      delivered: delivered ? { path: path.resolve(meta.cwd, delivered), openable: openable(meta.cwd, delivered) } : null,
    };
    const coversDeck = requested.length === slides.length;
    const signature = batch.map((index) => ({
      index, file: roster.get(index) ?? null, mtime: byPage.get(index)?.mtime ?? null,
    }));

    // One card round. An answer the host cannot act on is answered with a
    // fresh card for the same batch, carrying the typed requests back.
    for (;;) {
      const nonce = newNonce();
      const detail = {
        v: 1, view: "preview", nonce, lang: "zh", session: meta.session, project,
        projectName: path.basename(project),
        focus: state.focus,
        preview: {
          confirmedStyle: listing.confirmed_style || null,
          assets: listing.assets || [], purpose, slides: rendered, failed, more, total: slides.length, requested: pages,
          batch: base.batch, signature,
          budget_s: batchBudget,
          delivered: base.delivered,
          draft: state.requests.length || restore.diff ? {
            page: state.page, requests: state.requests, diff: restore.diff, version: restore.version,
          } : null,
          error: state.error,
          errorKind: state.errorKind || null,
          errorDetail: state.note || null,
        },
      };
      const reply = await ask(
        { id: questionId(project, "preview", nonce), question: TITLES[purpose].zh, detail },
        { timeoutMs: batchBudget * 1000 },
      );
      const verdict = await settle(reply, nonce, {
        purpose, more, coversDeck, requested, batch, roster, failed,
        state, offset, baseVersion: restore.version,
        save: () => saveReview(bridge, project, meta, key, {
          revision: listing.revision, purpose, requested, start: offset, signature, page: state.page, requests: state.requests,
        }, state),
        approve: async () => {
          if (!listing.revision) throw new Error("终审版本不可用，请更新配套技能");
          await bridge.invoke({ cmd: "preview.approve", project, revision: listing.revision,
            pages: requested, review_id: listing.review_id, receipt: receiptId(meta.session?.id, meta.callId, nonce) });
        },
        consume: (every) => clearReview(bridge, project, { key, version: restore.version, every }),
      });
      if (verdict.type === "next") break;
      if (verdict.type !== "reask") return compact({
        ...verdict.result, ...base,
        ...(args.publish && verdict.result.export_allowed ? { revision: listing.revision } : {}),
      });
      state.error = REFUSALS[verdict.reason] || null;
      state.errorKind = verdict.reason || null;
      state.note = verdict.note || null;
      if (verdict.requests) state.requests = verdict.requests;
      if (verdict.page) state.page = verdict.page;
      state.focus = "error";
      reasks += 1;
      if (reasks >= MAX_REASKS) {
        return compact({
          status: "paused", decision: "none", purpose, reason: "untrusted_answers", continue: false,
          export_allowed: false, review: "pending", draft_saved: false, ...base,
        });
      }
    }
  }
  // Unreachable: a batch always settles the call.
  return { status: "paused", decision: "none", purpose, reason: "no_batch", continue: false, export_allowed: false };
}

/** Drop the keys a result leaves out on purpose, so the model never reads `"revision": undefined`. */
function compact(result) {
  return Object.fromEntries(Object.entries(result).filter(([, value]) => value !== undefined));
}

/**
 * Read one answer into what happens next. `type` is `reask` when the card
 * must be shown again; anything else ends the call or moves to the next batch.
 */
async function settle(reply, nonce, context) {
  const { purpose, more, coversDeck, requested, batch, roster, failed, state } = context;
  // The card also offers repair actions for failed pages from earlier batches.
  const normalize = (raw) => normalizeRequests(raw, { batch: [...batch, ...failed.map((page) => page.index)], roster });
  const base = { decision: "none", purpose, export_allowed: false };
  const paused = (reason) => ({ type: "paused", result: {
    ...base, status: "paused", reason, continue: false, draft_saved: false,
    review: purpose === "final" ? "pending" : undefined,
  } });

  // Nobody answered: a stage preview carries on; a review stays pending.
  if (!reply) {
    return purpose === "stage"
      ? { type: "skipped", result: { ...base, status: "skipped", reason: "timeout", continue: true } }
      : { type: "paused", result: { ...base, status: "paused", reason: "timeout", continue: false, review: "pending", draft_saved: false } };
  }
  // Free text typed into the stock composer carries no nonce by nature; it
  // names no page, so it is a whole-deck request.
  if (reply.action === "note" && reply.text) {
    await context.consume();
    return { type: "revise", result: {
      ...base, status: "reviewed", decision: "revise", reason: "note", continue: false,
      requests: [{ index: null, file: null, text: String(reply.text) }],
    } };
  }
  // A closed card is reported as "later" without a nonce: nothing was
  // typed on it, so there is nothing a nonce could vouch for.
  if (reply.action === "later") return paused("paused");
  if (reply.nonce !== nonce) return { type: "reask", reason: "stale" };

  if (reply.action === "save") {
    const draft = reply.draft && typeof reply.draft === "object" ? reply.draft : {};
    const page = Number.isInteger(draft.page) ? draft.page : state.page;
    state.page = requested.includes(page) ? page : state.page;
    if (Array.isArray(draft.requests)) state.requests = draftRequests(draft.requests);
    const saved = await context.save();
    if (saved.ok) {
      return { type: "paused", result: {
        ...base, status: "paused", reason: "paused", continue: false, draft_saved: true,
        review: purpose === "final" ? "pending" : undefined,
        resume: { page: state.page, pending_requests: pendingCount(state.requests) },
      } };
    }
    return { type: "reask", reason: saved.conflict ? "save_conflict" : "save_failed", note: saved.message };
  }
  switch (reply.action) {
    case "close":
      return purpose === "delivered"
        ? { type: "closed", result: { ...base, status: "closed", reason: "ended", continue: false, next: "none" } }
        : paused("paused");
    case "skip":
      return purpose === "stage"
        ? { type: "skipped", result: { ...base, status: "skipped", reason: "skipped", continue: true } }
        : paused("paused");
    case "next":
      return more ? { type: "next" } : { type: "reask", reason: "last_batch" };
    case "approve": {
      const check = normalize(reply.requests);
      if (!check.ok) return { type: "reask", reason: check.reason, requests: state.requests };
      // Pending requests are never approved away: an approve that carries
      // them is read as the revision the user was writing.
      if (check.requests.length) return revise(check.requests);
      if (more || failed.length) {
        return { type: "incomplete", result: {
          ...base, status: "incomplete", reason: "incomplete_preview", continue: false,
        } };
      }
      // A whole-deck approval in the final review closes every review draft:
      // nothing is left to review. Any other verdict consumes only its own.
      if (purpose === "final" && coversDeck) {
        try {
          await context.approve();
        } catch (error) {
          return { type: "incomplete", result: { ...base, status: "incomplete", reason: "review", note: error.message, continue: false } };
        }
      }
      await context.consume(purpose === "final" && coversDeck);
      return { type: "approve", result: {
        decision: "approve", purpose,
        status: "reviewed", scope: coversDeck ? "all" : "selected", covers_deck: coversDeck,
        reviewed_pages: requested,
        // Only the final review of the complete deck, approved in so many
        // words, hands the workflow permission to export.
        export_allowed: purpose === "final" && coversDeck,
        continue: purpose !== "final",
        next: purpose === "final" && coversDeck ? "export" : "continue",
      } };
    }
    case "revise": {
      const check = normalize(reply.requests);
      if (!check.ok) return { type: "reask", reason: check.reason, requests: state.requests };
      if (!check.requests.length) {
        // The card offers no empty revision; one that arrives anyway is no decision.
        return purpose === "stage"
          ? { type: "skipped", result: { ...base, status: "skipped", reason: "empty_revision", continue: true } }
          : paused("empty_revision");
      }
      return revise(check.requests);
    }
    default:
      return { type: "reask", reason: "unknown_action" };
  }

  async function revise(requests) {
    await context.consume();
    return { type: "revise", result: {
      ...base, status: "reviewed", decision: "revise", requests, continue: false,
      reason: "requests",
      review: purpose === "final" ? "pending" : undefined,
      revision: purpose === "delivered" ? "new_round" : undefined,
    } };
  }
}

async function saveReview(bridge, project, meta, key, draft, state) {
  try {
    const out = await bridge.invoke({
      cmd: "draft.write", project, kind: "review", key,
      draft, base_version: state.baseVersion, session: meta.session?.id,
    });
    state.baseVersion = out.version;
    return { ok: true, version: out.version };
  } catch (error) {
    if (error.code === "draft_conflict") {
      // The next save replaces the other session's draft, but only after the
      // user has been told and saves again.
      const current = error.details?.current;
      state.baseVersion = Number.isInteger(current?.version) ? current.version : null;
      return { ok: false, conflict: true, message: error.message };
    }
    return { ok: false, message: error.message };
  }
}

async function clearReview(bridge, project, { key, version, every = false }) {
  try {
    await bridge.invoke({
      cmd: "draft.clear", project, kind: "review",
      ...(every ? { all: true } : { key, base_version: version }),
    });
  } catch {
    // The verdict stands whether or not the consumed draft could be removed.
  }
}

async function renderBatch(bridge, project, cwd, batch, failed) {
  const valid = batch.filter((slide) => slide.ok);
  // A failed page keeps its page number: the card names it and offers a fix.
  failed.push(...batch.filter((slide) => !slide.ok).map(({ index, file, error }) => ({ index, file, error })));
  if (!valid.length) return [];
  const { slides: rendered } = await bridge.invoke({
    cmd: "preview.slide", project, names: valid.map((slide) => slide.file),
    max_dimension: 1280, write: true, cwd,
  });
  const indexes = new Map(valid.map((slide) => [slide.file, slide.index]));
  let remaining = MAX_TOTAL_BYTES;
  for (const slide of rendered) {
    slide.index = indexes.get(slide.file);
    if (!slide.svg) failed.push({ index: slide.index, file: slide.file, error: slide.error || "Preview unavailable" });
    const bytes = Number(slide.bytes) || Buffer.byteLength(slide.svg || "", "utf8");
    if (slide.svg && bytes > remaining) {
      slide.omitted = true;
      if (!slide.openable) {
        failed.push({ index: slide.index, file: slide.file, error: "Preview exceeds the card budget and has no sidebar resource" });
      }
      slide.svg = null;
    } else {
      remaining -= bytes;
    }
  }

  return rendered;
}
