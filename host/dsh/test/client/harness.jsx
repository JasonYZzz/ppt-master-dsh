/**
 * Test harness for the built client module.
 *
 * It stands in for the DSH client loader facade (`window.__ModuleLoader__`,
 * the queue shape bootInjections injects), supplies React from node_modules,
 * registers the slot with a fake `ctx`, and exposes `window.__harness` so a
 * browser test can mount cards with a detail object, read back the answers
 * they send, and script the host services a card depends on.
 */
import React from "react";
import { createRoot } from "react-dom/client";
import jsxRuntime from "react/jsx-runtime";

const answers = [];
const opened = [];
const engaged = [];
let registration = null;
let module = null;
let root = null;

// Scriptable host services. `sidebar` decides how openResource answers:
//   resolve      returns undefined (the real service's success shape)
//   sync-throw   throws synchronously (the real service's failure shape)
//   async-reject returns a promise that rejects (a future async service)
// `answerDelay` holds an answer open for that many ms so a test can click
// again while a send is in flight; `answerFail` rejects the next answer.
const services = {
  sidebar: "resolve",
  answerDelay: 0,
  answerFail: false,
  countdown: undefined,
};

const ctx = {
  sidebarRight: {
    openResource(address) {
      if (services.sidebar === "sync-throw") throw new Error('sidebarRight: no registered tab type claims "' + address + '"');
      if (services.sidebar === "async-reject") return Promise.reject(new Error("viewer unavailable"));
      opened.push(address); // what actually opened, as the user would see it
      return Promise.resolve();
    },
  },
  slots: {
    inject(_name, register) {
      register();
    },
    register(options, Component) {
      registration = { options, Component };
      return () => {};
    },
  },
};

const load = (name) => {
  if (name === "react") return React;
  if (name === "react/jsx-runtime") return jsxRuntime;
  throw new Error(`the harness has no module named ${name}`);
};

const script = document.createElement("script");
script.src = "../../client.js";
script.onload = () => {
  module = window.__ModuleLoader__.last.factory(load);
  module.apply(ctx);
  root = createRoot(document.getElementById("root"));
  window.__harness.ready = true;
};
window.__ModuleLoader__ = {
  last: null,
  load(definition) {
    this.last = definition;
  },
};

// The carrier's live state, as the stock question card reads it. Like the
// real carrier, the snapshot object only changes when the state does: a
// fresh object per call would loop useSyncExternalStore.
let lastSnapshotKey = null;
let lastSnapshot = null;
function snapshotFor(detail) {
  const current = services.countdown ?? null;
  const key = current === null ? "idle" : `${current.remainingMs}/${current.running}`;
  if (key !== lastSnapshotKey) {
    lastSnapshotKey = key;
    lastSnapshot = current === null
      ? { countdown: undefined, waitState: "counting", closed: false }
      : { countdown: current, waitState: current.running ? "counting" : "editing", closed: false };
  }
  return lastSnapshot;
}

function pendingFor(detail, questionId) {
  return {
    kind: "question",
    questions: [{
      id: questionId || `ppt-master-dsh:harness:${detail.view}:${detail.nonce}`,
      question: "harness",
      detail: JSON.stringify(detail),
    }],
    getSnapshot: () => snapshotFor(detail),
    subscribe: () => () => {},
    engage: () => {
      engaged.push(detail.nonce);
      if (services.countdown) services.countdown = { ...services.countdown, running: false };
    },    takeTime: () => {
      services.countdown = undefined;
    },
    answer: async (payload) => {
      if (services.answerDelay) await new Promise((resolve) => setTimeout(resolve, services.answerDelay));
      if (services.answerFail) {
        services.answerFail = false;
        throw new Error("pending question settlement failed");
      }
      answers.push(payload);
    },
  };
}

window.__harness = {
  ready: false,
  answers,
  opened,
  engaged,
  services,
  select(pendingInteraction) {
    return Boolean(registration.options.select({ pendingInteraction }));
  },
  inject: () => module?.inject,
  /** Mount the card for a detail object; resolves once that card is on screen. */
  mount(detail, questionId) {
    root.render(React.createElement(registration.Component, {
      key: questionId || detail.nonce,
      matched: pendingFor(detail, questionId),
    }));
  },
  unmount() {
    root.render(null);
  },
};

document.body.appendChild(script);
