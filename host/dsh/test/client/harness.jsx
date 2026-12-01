/**
 * Test harness for the built client module.
 *
 * It stands in for the DSH client loader facade (`window.__ModuleLoader__`,
 * the queue shape bootInjections injects), supplies React from node_modules,
 * registers the slot with a fake `ctx`, and exposes `window.__harness` so a
 * browser test can mount cards with a detail object and read back the
 * answers they send.
 */
import React from "react";
import { createRoot } from "react-dom/client";
import jsxRuntime from "react/jsx-runtime";

const answers = [];
const opened = [];
let registration = null;
let module = null;
let root = null;

const ctx = {
  sidebarRight: {
    openResource(address) {
      opened.push(address);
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

function pendingFor(detail, questionId) {
  return {
    kind: "question",
    questions: [{
      id: questionId || `ppt-master-dsh:harness:${detail.view}:${detail.nonce}`,
      question: "harness",
      detail: JSON.stringify(detail),
    }],
    answer: async (payload) => {
      answers.push(payload);
    },
  };
}

window.__harness = {
  ready: false,
  answers,
  opened,
  /** What the composer chain would select for a pending interaction. */
  select(pendingInteraction) {
    return Boolean(registration.options.select({ pendingInteraction }));
  },
  inject: () => module?.inject,
  /** Mount the card for a detail object. */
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
