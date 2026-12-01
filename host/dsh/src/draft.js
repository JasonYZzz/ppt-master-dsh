/**
 * In-memory form drafts. Every card round is a new question, so the component
 * remounts; this keeps what the user typed across gallery pages and a
 * rejected submit. The host half also echoes the draft back in the next
 * detail, which covers the same need without the store.
 */
const drafts = new Map();

export const draftKey = (detail) => `${detail.session?.id}|${detail.project}|${detail.view}|${detail.stage ?? ""}|${detail.revision ?? ""}`;

export function readDraft(key) {
  return drafts.get(key) || null;
}

export function writeDraft(key, draft) {
  drafts.set(key, draft);
}
