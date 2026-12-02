/**
 * Ask one card question and normalize whatever comes back.
 *
 * `ask` is injected so the loops can be tested without DSH. It returns
 * `null` when the wait expired or nobody answered, our parsed envelope when
 * the card answered, and `{ action: "note", text }` for free text a user
 * typed into the stock composer. A closed card or a cancelled turn becomes
 * `{ action: "later" }`; NO_PROVIDER and other failures propagate so the
 * tool wrapper can offer the page fallback.
 */
export function createAsker(ctx, exec, sessionId) {
  return async function ask({ id, question, detail }, { timeoutMs = 0 } = {}) {
    const request = {
      agent: exec.agent,
      signal: exec.signal,
      questions: [{ id, question, detail: JSON.stringify(detail) }],
    };
    let result;
    try {
      result = timeoutMs > 0
        ? await ctx.userQuestions.askTimed(request, exec.callId, timeoutMs)
        : await ctx.userQuestions.ask(request);
    } catch (error) {
      // The card's own countdown reached zero: nobody answered, which is a
      // timeout and not a failure of the host.
      if (error?.code === "ASK_TIMED_OUT") return null;
      if (error?.code === "ASK_CANCELLED" || error?.code === "ASK_ABORTED") {
        return { action: "later" }; // the card was closed or the turn cancelled
      }
      throw error;
    }
    if (!result || result.pending) return null;
    const item = (result.answers || []).find((answer) => answer.id === id);
    const custom = item && typeof item.custom === "string" ? item.custom.trim() : "";
    if (!custom) return { action: "later" }; // an explicit skip
    try {
      const parsed = JSON.parse(custom);
      if (parsed && typeof parsed === "object" && typeof parsed.nonce === "string") return parsed;
    } catch {
      // fall through: free text
    }
    return { action: "note", text: custom };
  };
}

/** Shared context every loop needs. */
export function metaFor(project, cwd, exec) {
  return {
    session: { id: String(exec.agent.session.id), cwd },
    callId: String(exec.callId),
    cwd,
  };
}
