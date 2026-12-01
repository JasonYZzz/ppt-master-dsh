import assert from "node:assert/strict";
import { test } from "node:test";

import { createAsker, metaFor } from "../lib/ask.js";

const exec = {
  agent: { session: { id: "session-1" } },
  callId: "call-7",
  signal: new AbortController().signal,
};

function fakeCtx(answer) {
  const calls = [];
  return {
    calls,
    userQuestions: {
      ask: async (request) => {
        calls.push({ api: "ask", request });
        return answer;
      },
      askTimed: async (request, callId, timeoutMs) => {
        calls.push({ api: "askTimed", request, callId, timeoutMs });
        return answer;
      },
    },
  };
}

const question = { id: "ppt-master-dsh:abc:confirm:nonce-1", question: "确认", detail: { nonce: "nonce-1" } };

test("a card answer is parsed and its detail is serialized as one JSON string", async () => {
  const ctx = fakeCtx({ answers: [{ id: question.id, selected: [], custom: '{"nonce":"nonce-1","action":"submit"}' }] });
  const ask = createAsker(ctx, exec, "session-1");
  const reply = await ask(question);
  assert.equal(reply.action, "submit");
  const sent = ctx.calls[0].request.questions[0];
  assert.equal(sent.detail, '{"nonce":"nonce-1"}');
  assert.equal(ctx.calls[0].api, "ask", "no budget means a plain blocking ask");
});

test("a budget uses askTimed with the owning call id and a pending result becomes null", async () => {
  const ctx = fakeCtx({ pending: true, callId: "call-7" });
  const ask = createAsker(ctx, exec, "session-1");
  const reply = await ask(question, { timeoutMs: 90_000 });
  assert.equal(reply, null);
  assert.equal(ctx.calls[0].api, "askTimed");
  assert.equal(ctx.calls[0].callId, "call-7");
  assert.equal(ctx.calls[0].timeoutMs, 90_000);
  assert.equal(ctx.calls[0].request.agent, exec.agent);
});

test("free text typed into the stock composer becomes a note", async () => {
  const ctx = fakeCtx({ answers: [{ id: question.id, selected: [], custom: "第三页标题太长" }] });
  const ask = createAsker(ctx, exec, "session-1");
  assert.deepEqual(await ask(question), { action: "note", text: "第三页标题太长" });
});

test("an unanswered or skipped question becomes later", async () => {
  for (const answer of [{ answers: [] }, { answers: [{ id: question.id, selected: [] }] }]) {
    const ask = createAsker(fakeCtx(answer), exec, "session-1");
    assert.deepEqual(await ask(question), { action: "later" });
  }
});

test("a closed card or a cancelled turn becomes later; other errors propagate", async () => {
  const closed = fakeCtx(null);
  closed.userQuestions.ask = async () => {
    throw Object.assign(new Error("the user cancelled ask_user_question"), { code: "ASK_CANCELLED", name: "UserQuestionError" });
  };
  assert.deepEqual(await createAsker(closed, exec, "session-1")(question), { action: "later" });

  const aborted = fakeCtx(null);
  aborted.userQuestions.askTimed = async () => {
    throw Object.assign(new Error("aborted"), { code: "ASK_ABORTED", name: "UserQuestionError" });
  };
  assert.deepEqual(await createAsker(aborted, exec, "session-1")(question, { timeoutMs: 1_000 }), { action: "later" });

  const noUi = fakeCtx(null);
  noUi.userQuestions.ask = async () => {
    throw Object.assign(new Error("no provider"), { code: "NO_PROVIDER", name: "UserQuestionError" });
  };
  await assert.rejects(
    () => createAsker(noUi, exec, "session-1")(question),
    (error) => error.code === "NO_PROVIDER",
  );
});

test("the card's own countdown running out is a timeout, not a failure", async () => {
  // The carrier rejects with ASK_TIMED_OUT when nobody answers before the deadline.
  const timedOut = fakeCtx(null);
  timedOut.userQuestions.askTimed = async () => {
    throw Object.assign(new Error("ask_user_question timed out"), { code: "ASK_TIMED_OUT", name: "UserQuestionError" });
  };
  assert.equal(await createAsker(timedOut, exec, "session-1")(question, { timeoutMs: 90_000 }), null);
});

test("metaFor carries the session, call and workspace", () => {
  assert.deepEqual(metaFor("/p", "/work", exec), {
    session: { id: "session-1", cwd: "/work" },
    callId: "call-7",
    cwd: "/work",
  });
});
