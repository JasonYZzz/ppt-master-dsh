// Verifies the built client.js against DSH's real loader facade shape.
// The facade is copied verbatim from dsh-client-modules bootInjections
// (0.2.2-rc.5): a queue with load/create, where load pushes registrations.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const bundle = path.join(__dirname, "..", "client.js");
const REACT = path.join(__dirname, "..", "node_modules", "react");
const src = fs.readFileSync(bundle, "utf8");

const pendingQueue = [];
const window = {
  __ModuleLoader__: {
    mode: "queue",
    pendingQueue,
    load(registration) {
      pendingQueue.push(registration);
    },
  },
};
vm.runInNewContext(src, { window });
if (pendingQueue.length !== 1) {
  console.log("FAIL: registrations under the real facade:", JSON.stringify(pendingQueue.map((r) => r.id)));
  process.exit(1);
}
const registration = pendingQueue[0];
assert.equal(registration.id, require("../package.json").name);
console.log("[1] registered under window.__ModuleLoader__:", registration.id);

const React = require(REACT);
const load = (name) => {
  if (name === "react") return React;
  if (name === "react/jsx-runtime") return require(path.join(REACT, "jsx-runtime.js"));
  throw new Error(`no module named ${name}`);
};
const mod = registration.factory(load);
console.log("[2] factory returns inject:", JSON.stringify(mod.inject), "apply:", typeof mod.apply);

const calls = { inject: [], register: [] };
const opened = [];
const ctx = {
  sidebarRight: { openResource: (address) => void opened.push(address) },
  slots: {
    inject: (name, register) => { calls.inject.push(name); register(); },
    register: (options, Component) => { calls.register.push({ options, Component }); return () => {}; },
  },
};
mod.apply(ctx);
const reg = calls.register[0];
console.log("[3] slot:", reg.options.name, "priority:", reg.options.priority);

const isElement = (value) => value && String(value.$$typeof) === "Symbol(react.transitional.element)";
const detail = { v: 1, view: "confirm", nonce: "n1", lang: "zh", stage: 2, model: {}, draft: {}, panel: null };
const ours = {
  kind: "question",
  questions: [{ id: "ppt-master-dsh:p:c:n1", question: "q", detail: JSON.stringify(detail) }],
  answer: async () => {},
  subscribe: () => () => {},
  getSnapshot: () => ({ countdown: undefined, waitState: "counting", closed: false }),
};
const foreign = [
  { name: "stock question", make: () => ({ kind: "question", questions: [{ id: "ask_1", question: "q", options: [] }] }) },
  { name: "sibling db-ppt", make: () => ({ kind: "question", questions: [{ id: "db-ppt:g", question: "q", detail: '{"view":"gallery"}' }] }) },
  { name: "foreign detail", make: () => ({ ...ours, questions: [{ ...ours.questions[0], id: "other:x" }] }) },
  { name: "legacy detail", make: () => ({ ...ours, questions: [{ ...ours.questions[0], detail: "{}" }] }) },
];
let failed = false;
if (!reg.options.select({ pendingInteraction: ours })) { console.log("FAIL: our card not selected"); failed = true; }
for (const item of foreign) {
  if (reg.options.select({ pendingInteraction: item.make() })) {
    console.log("FAIL: wrongly selected", item.name); failed = true;
  }
}
const element = reg.Component({ matched: ours });
if (!isElement(element)) { console.log("FAIL: render is not a React element"); failed = true; }
const previewDetail = { v: 1, view: "preview", nonce: "n2", lang: "zh", project: "p", preview: { slides: [], failed: [], total: 0, budget_s: 0, delivered: null }, session: { id: "s1" } };
const previewElement = reg.Component({ matched: { ...ours, questions: [{ ...ours.questions[0], detail: JSON.stringify(previewDetail) }] } });
if (!isElement(previewElement) || previewElement.type.name !== "PreviewCard") {
  console.log("FAIL: preview card not routed:", previewElement.type && previewElement.type.name); failed = true;
}
console.log(failed ? "[4] FAILED" : "[4] composer selection and React rendering passed");
process.exit(failed ? 1 : 0);
