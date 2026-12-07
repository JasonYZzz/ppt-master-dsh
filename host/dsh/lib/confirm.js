/**
 * `ppt_master_dsh_confirm`: show the active confirmation stage as a card and return the
 * receipt once the user submits. One tool call drives every card round
 * (gallery pages, a rejected submit). Each round is a blocking ask without a
 * call id, so DSH's card registry creates a fresh card for every round —
 * a card keyed by one call id would keep its first-round questions and trap
 * the loop on stale nonces.
 *
 * Leaving is "保存并稍后继续": the host writes what the user typed into the
 * project before the call ends, so another session can offer it back. Only
 * the server's successful submit writes a receipt; a draft never does.
 */
import { newNonce, questionId, receiptId } from "./id.js";
import { droppedEdits, stageInitial, mergeDraft } from "./confirmModel.js";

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
const RESUME_SAVED = (stage) => `用户保存了草稿并选择稍后继续。用户回来说“继续”时，再次调用 ppt_master_dsh_confirm(project)；卡片会恢复草稿并停在第 ${stage} 阶段。`;
const STALE = {
  zh: "这张卡片已过期，请在最新一张卡片上操作。",
  "zh-TW": "這張卡片已過期，請在最新一張卡片上操作。",
  en: "This card is out of date. Use the most recent card.",
  ja: "このカードは期限切れです。最新のカードで操作してください。",
};
const DROPPED = {
  zh: "提交内容与卡片上填写的不一致，这次没有提交。请核对后在这张卡片上重新提交。",
  "zh-TW": "提交內容與卡片上填寫的不一致，這次沒有提交。請核對後在這張卡片上重新提交。",
  en: "The submit did not match what is written on the card, so nothing was sent. Check the card and submit again.",
  ja: "送信内容がカードの入力と一致しないため、送信しませんでした。内容を確認してもう一度送信してください。",
};
const NOTICE = {
  save_failed: {
    zh: "草稿没有保存成功，填写的内容还在卡片上。可以重试，或选择不保存、稍后继续。",
    "zh-TW": "草稿沒有儲存成功，填寫的內容還在卡片上。可以重試，或選擇不儲存、稍後繼續。",
    en: "The draft was not saved. What you typed is still on this card: try again, or continue later without saving.",
    ja: "下書きを保存できませんでした。入力内容はこのカードに残っています。もう一度試すか、保存せずに後で続けてください。",
  },
  save_conflict: {
    zh: "另一个会话也保存了这个项目的草稿。再点一次“保存并稍后继续”会改用这张卡片上的内容；想保留那边的草稿，请不要保存。",
    "zh-TW": "另一個工作階段也儲存了這個專案的草稿。再點一次「儲存並稍後繼續」會改用這張卡片上的內容；想保留那邊的草稿，請不要儲存。",
    en: "Another session also saved a draft for this project. Choosing “Save and continue later” again keeps what is on this card; to keep the other draft, do not save.",
    ja: "別のセッションもこのプロジェクトの下書きを保存しました。もう一度「保存して後で続ける」を選ぶとこのカードの内容で上書きされます。相手の下書きを残すなら保存しないでください。",
  },
};

function title(stage, lang) {
  return (TITLES[stage] || TITLES[2])[lang] || TITLES[stage]?.en || TITLES[2].en;
}

function noticeText(kind, lang, fallback) {
  return NOTICE[kind]?.[lang] || NOTICE[kind]?.en || fallback || null;
}

export async function runConfirm(deps, { project }) {
  const { bridge, ask, meta } = deps;
  let view = await bridge.invoke({ cmd: "confirm.view", project });
  const stage = view.stage;
  const lang = view.lang;
  const pending = (extra = {}) => ({ status: "pending", stage, resume: RESUME[stage], ...extra });

  let panel = null;
  let draft = {};
  let notice = null;
  let noticeKind = null;
  let focus = null;
  let restored = null;
  let savedVersion = null;
  const initial = () => stageInitial(stage, view.model);

  // A draft saved by an earlier session comes back on the first card. When
  // the recommendation changed since, only what the user edited is applied
  // and the moved fields are named for the user to check.
  const stored = view.draft;
  const saved = stored && typeof stored === "object" ? stored.draft : null;
  if (saved && typeof saved === "object") {
    if (saved.stage !== stage) {
      // The stage moved on since this draft was saved: the receipt wins.
      await clearDraft(bridge, project);
    } else {
      savedVersion = Number.isInteger(stored.version) ? stored.version : null;
      const merged = mergeDraft({ fields: saved.fields, baseline: saved.baseline }, initial());
      draft = merged.fields;
      if (merged.edited.length) {
        restored = { ...merged, changedRecommendation: saved.revision !== view.revision };
        focus = "resume";
      }
    }
  }

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const nonce = newNonce();
    const detail = {
      v: 1,
      view: "confirm",
      nonce,
      lang,
      session: meta.session,
      project,
      projectName: view.project_name,
      stage,
      model: view.model,
      revision: view.revision,
      draft,
      panel,
      error: notice,
      errorKind: noticeKind,
      focus,
      restored,
      projectionOk: view.projection_ok,
      projectionError: view.projection_error,
    };
    // A blocking ask: the card stands until the user answers or closes it.
    const reply = await ask(
      { id: questionId(project, "confirm", nonce), question: title(stage, lang), detail },
    );
    notice = null;
    noticeKind = null;
    focus = null;
    if (!reply || reply.action === "later") return pending({ draft_saved: false });
    if (reply.action === "note") return pending({ user_note: reply.text, draft_saved: false });
    if (reply.nonce !== nonce) {
      notice = STALE[lang] || STALE.en;
      focus = "error";
      continue;
    }
    if (reply.draft && typeof reply.draft === "object") draft = reply.draft;

    if (reply.action === "featured" && stage === 1) {
      // A saved draft or a full-catalog pick can contain keys outside the initial five.
      try {
        const page = await bridge.invoke({ cmd: "catalog.covers", project, lang, kind: "featured",
          selected_keys: draft.template?.selection_keys || [] });
        const template = { ...view.model.template, featured: page.items };
        view = { ...view, model: { ...view.model, template } };
        focus = `quick-open:${page.items[0]?.key || ""}`;
      } catch (error) {
        notice = error.message || String(error);
        noticeKind = "catalog_failed";
        focus = "error";
      }
      continue;
    }
    if (reply.action === "catalog") {
      const request = {
        kind: String(reply.kind || "all"), query: String(reply.query || ""),
        offset: Math.max(0, Number(reply.offset) || 0), limit: CATALOG_LIMIT,
      };
      const entry = panel?.entry ?? draft.template ?? initial().template;
      const origin = panel?.origin || (typeof reply.origin === "string" && reply.origin) || `template:${request.kind}`;
      try {
        const page = await bridge.invoke({ cmd: "catalog.covers", project, lang, ...request });
        panel = { ...page, entry, origin };
        focus = "catalog";
      } catch (error) {
        panel = { ...(panel || { ...request, total: 0, items: [] }), entry, origin, retry: request };
        notice = error.message || String(error);
        noticeKind = "catalog_failed";
        focus = "error";
      }
      continue;
    }
    if (reply.action === "back") {
      if (reply.restore && panel?.entry) draft = { ...draft, template: panel.entry };
      // Coming back from the gallery lands on the template row the user left.
      focus = panel?.origin || "template:all";
      if (!reply.restore && (focus.startsWith("quick:") || focus.startsWith("basis:"))) focus = "template:edit";
      panel = null;
      continue;
    }
    if (reply.action === "save") {
      const outcome = await saveDraft(bridge, project, meta, {
        stage, revision: view.revision, fields: draft, baseline: initial(),
      }, { getVersion: () => savedVersion, setVersion: (version) => { savedVersion = version; } });
      if (outcome.ok) {
        return pending({ draft_saved: true, resume: RESUME_SAVED(stage) });
      }
      notice = noticeText(outcome.conflict ? "save_conflict" : "save_failed", lang, outcome.message);
      noticeKind = outcome.conflict ? "save_conflict" : "save_failed";
      focus = "error";
      continue;
    }
    if (reply.action === "submit") {
      // Re-read the draft at the door: a submit that dropped what the card
      // shows as edited never reaches the skill.
      const lost = droppedEdits(reply.selection, draft, view.model, stage);
      if (lost.length) {
        notice = DROPPED[lang] || DROPPED.en;
        noticeKind = "dropped";
        focus = "error";
        continue;
      }
      try {
        const out = await bridge.invoke({
          cmd: "confirm.submit",
          project,
          stage,
          revision: view.revision,
          ...(view.model.design_version ? { design_version: view.model.design_version } : {}),
          selection: reply.selection && typeof reply.selection === "object" ? reply.selection : {},
          via: "host",
          cwd: meta.cwd,
          evidence: {
            receipt: receiptId(meta.session.id, meta.callId, nonce),
            host: "dsh",
            surface: `card:confirm:stage${stage}`,
          },
        });
        // The skill closed the confirm draft with the receipt.
        savedVersion = null;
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
          const previous = initial();
          view = await bridge.invoke({ cmd: "confirm.view", project });
          if (view.stage !== stage) throw error;
          panel = null;
          const merged = mergeDraft({ fields: draft, baseline: previous }, initial());
          draft = merged.fields;
          restored = merged.edited.length ? { ...merged, changedRecommendation: true } : null;
          notice = STALE[view.lang] || STALE.en;
          focus = "error";
          continue;
        }
        if (!error.refused) throw error;
        notice = error.message; // the server's own words, shown on the card
        noticeKind = "rejected";
        focus = "error";
        continue;
      }
    }
    // Unknown action: re-ask the same card unchanged.
  }
  return pending({ reason: "too_many_rounds", draft_saved: false });
}

async function saveDraft(bridge, project, meta, draft, version) {
  try {
    const out = await bridge.invoke({
      cmd: "draft.write", project, kind: "confirm", draft,
      base_version: version.getVersion(), session: meta.session?.id,
    });
    version.setVersion(out.version);
    return { ok: true };
  } catch (error) {
    if (error.code === "draft_conflict") {
      // The next save replaces the other session's draft, but only after the
      // user has been told and saves again.
      const current = error.details?.current;
      version.setVersion(Number.isInteger(current?.version) ? current.version : null);
      return { ok: false, conflict: true, message: error.message };
    }
    return { ok: false, message: error.message };
  }
}

async function clearDraft(bridge, project) {
  try {
    await bridge.invoke({ cmd: "draft.clear", project, kind: "confirm" });
  } catch {
    // A draft left behind is ignored on the next view; it must not block the card.
  }
}
