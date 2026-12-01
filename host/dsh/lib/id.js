/**
 * Project-scoped identifiers shared by the host half and the card.
 */
import { createHash, randomUUID } from "node:crypto";

export const QUESTION_PREFIX = "ppt-master-dsh:";

export function projectHash(project) {
  return createHash("sha256").update(String(project)).digest("hex").slice(0, 12);
}

export function newNonce() {
  return randomUUID();
}

export function questionId(project, view, nonce) {
  return `${QUESTION_PREFIX}${projectHash(project)}:${view}:${nonce}`;
}

export function receiptId(sessionId, callId, nonce) {
  return `dsh-answer/${sessionId}/${callId}/${nonce}`;
}
