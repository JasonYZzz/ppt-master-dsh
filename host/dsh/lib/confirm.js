/**
 * `ppt_master_dsh_confirm`: show the active confirmation stage as a card and return the
 * receipt once the user submits. One tool call drives every card round
 * (gallery pages, a rejected submit). Each round is a blocking ask without a
 * call id, so DSH's card registry creates a fresh card for every round —
 * a card keyed by one call id would keep its first-round questions and trap
 * the loop on stale nonces. "稍后继续" is the user's own click, or a closed
 * card, and ends the tool call with a pending result.
 */
import { newNonce, questionId, receiptId } from "./id.js";

const CATALOG_LIMIT = 12;
const MAX_ROUNDS = 80;

const TITLES = {
  1: {
    zh: "确认沟通契约与模板",
    "zh-TW": "確認溝通契約與範本",
    en: "Confirm the communication contract and template choice",
    ja: "コミュニケーション契約とテンプレートの確認",
  },
  2: {
    zh: "确认演示方案",
    "zh-TW": "確認簡報方案",
    en: "Confirm the presentation plan",
    ja: "プレゼンテーション案の確認",
  },
};
const RESUME = {
  1: "用户选择了稍后继续。用户回来说“继续”时，再次调用 ppt_master_dsh_confirm(project)；卡片会从当前阶段接着显示。",
  2: "用户选择了稍后继续。用户回来说“继续”时，再次调用 ppt_master_dsh_confirm(project)；卡片会从当前阶段接着显示。",
};
const STALE = {
  zh: "这张卡片已过期，请在最新一张卡片上操作。",
  "zh-TW": "這張卡片已過期，請在最新一張卡片上操作。",
  en: "This card is out of date. Use the most recent card.",
  ja: "このカードは期限切れです。最新のカードで操作してください。",
};

function title(stage, lang) {
  return (TITLES[stage] || TITLES[2])[lang] || TITLES[stage]?.en || TITLES[2].en;
}

export async function runConfirm(deps, { project }) {
  const { bridge, ask, meta } = deps;
  let view = await bridge.invoke({ cmd: "confirm.view", project });
  const stage = view.stage;
  const pending = (extra = {}) => ({ status: "pending", stage, resume: RESUME[stage], ...extra });

  let panel = null;
  let draft = {};
  let notice = null;
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const nonce = newNonce();
    const detail = {
      v: 1,
      view: "confirm",
      nonce,
      lang: view.lang,
      session: meta.session,
      project,
      projectName: view.project_name,
      stage,
      model: view.model,
      revision: view.revision,
      draft,
      panel,
      error: notice,
      projectionOk: view.projection_ok,
      projectionError: view.projection_error,
    };
    // A blocking ask: the card stands until the user answers or closes it.
    const reply = await ask(
      { id: questionId(project, "confirm", nonce), question: title(stage, view.lang), detail },
    );
    notice = null;
    if (!reply || reply.action === "later") return pending();
    if (reply.action === "note") return pending({ user_note: reply.text });
    if (reply.nonce !== nonce) {
      notice = STALE[view.lang] || STALE.en;
      continue;
    }
    if (reply.draft && typeof reply.draft === "object") draft = reply.draft;

    if (reply.action === "catalog") {
      const page = await bridge.invoke({
        cmd: "catalog.covers",
        project,
        kind: String(reply.kind || "all"),
        query: String(reply.query || ""),
        offset: Math.max(0, Number(reply.offset) || 0),
        limit: CATALOG_LIMIT,
      });
      panel = {
        kind: page.kind,
        query: page.query,
        offset: page.offset,
        limit: page.limit,
        total: page.total,
        items: page.items,
      };
      continue;
    }
    if (reply.action === "back") {
      panel = null;
      continue;
    }
    if (reply.action === "submit") {
      try {
        const out = await bridge.invoke({
          cmd: "confirm.submit",
          project,
          stage,
          revision: view.revision,
          selection: reply.selection && typeof reply.selection === "object" ? reply.selection : {},
          via: "host",
          cwd: meta.cwd,
          evidence: {
            receipt: receiptId(meta.session.id, meta.callId, nonce),
            host: "dsh",
            surface: `card:confirm:stage${stage}`,
          },
        });
        return {
          status: "confirmed",
          stage,
          via: "host",
          result: out.result,
          template_selection: out.template_selection,
          confirmation: out.confirmation,
          next: out.next,
        };
      } catch (error) {
        if (error.code === "stale_view") {
          view = await bridge.invoke({ cmd: "confirm.view", project });
          if (view.stage !== stage) throw error;
          panel = null;
          draft = {};
          notice = STALE[view.lang] || STALE.en;
          continue;
        }
        if (!error.refused) throw error;
        notice = error.message; // the server's own words, shown on the card
        continue;
      }
    }
    // Unknown action: re-ask the same card unchanged.
  }
  return pending({ reason: "too_many_rounds" });
}
