/**
 * The question envelope shared with lib/confirm.js and lib/preview.js.
 *
 * A question is ours when its id starts with `ppt-master-dsh:` and its detail is
 * the JSON object the host half wrote. Every answer echoes the nonce of the
 * card it was written on, so a stale card can never act for a newer one.
 */
export const PREFIX = "ppt-master-dsh:";

export function parseDetail(pendingInteraction) {
  if (!pendingInteraction || pendingInteraction.kind !== "question") return null;
  const question = pendingInteraction.questions && pendingInteraction.questions[0];
  if (!question || typeof question.id !== "string" || !question.id.startsWith(PREFIX)) return null;
  if (typeof question.detail !== "string" || !question.detail.startsWith('{"v":1')) return null;
  try {
    const detail = JSON.parse(question.detail);
    return detail && detail.v === 1 && typeof detail.nonce === "string" ? { question, detail } : null;
  } catch {
    return null;
  }
}

export function envelope(detail, fields) {
  return { nonce: detail.nonce, ...fields };
}

export function answer(pending, question, fields) {
  return pending.answer({
    answers: [{ id: question.id, selected: [], custom: JSON.stringify(fields) }],
  });
}

/** Address of a workspace-relative file for the DSH document viewer. */
export function resourceAddress(sessionId, relative) {
  return typeof relative === "string" && relative
    ? `dsh-resource://file/session/${encodeURIComponent(sessionId)}/${relative.split("/").map(encodeURIComponent).join("/")}`
    : null;
}
