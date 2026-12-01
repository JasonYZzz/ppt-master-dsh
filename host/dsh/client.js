
window.__ModuleLoader__.load({
  id: "@dongbi-ai/ppt-master-dsh",
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;

var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.js
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  openResource: () => openResource
});
module.exports = __toCommonJS(index_exports);

// src/host.js
var React = __toESM(require("react"), 1);

// src/protocol.js
var PREFIX = "ppt-master-dsh:";
function parseDetail(pendingInteraction) {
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
function envelope(detail, fields) {
  return { nonce: detail.nonce, ...fields };
}
function answer(pending, question, fields) {
  return pending.answer({
    answers: [{ id: question.id, selected: [], custom: JSON.stringify(fields) }]
  });
}
function resourceAddress(sessionId, relative) {
  return typeof relative === "string" && relative ? `dsh-resource://file/session/${encodeURIComponent(sessionId)}/${relative.split("/").map(encodeURIComponent).join("/")}` : null;
}

// src/sidebar.js
var sidebarRight = null;
function bindSidebar(service) {
  sidebarRight = service || null;
}
function openResource(address) {
  if (!sidebarRight || !address) return false;
  try {
    const result = sidebarRight.openResource(address);
    if (result && typeof result.catch === "function") result.catch(() => {
    });
    return true;
  } catch {
    return false;
  }
}

// src/draft.js
var drafts = /* @__PURE__ */ new Map();
var draftKey = (detail) => `${detail.session?.id}|${detail.project}|${detail.view}|${detail.stage ?? ""}|${detail.revision ?? ""}`;
function readDraft(key) {
  return drafts.get(key) || null;
}
function writeDraft(key, draft) {
  drafts.set(key, draft);
}

// src/i18n.js
var STRINGS = {
  zh: {
    countdownHint: "\u7EA6 {seconds} \u79D2\u540E\u81EA\u52A8\u7EE7\u7EED",
    pausedHint: "\u5012\u8BA1\u65F6\u5DF2\u6682\u505C\uFF0C\u6162\u6162\u6539",
    takeTime: "\u4E0D\u518D\u81EA\u52A8\u7EE7\u7EED",
    omittedNote: "\u8FD9\u4E00\u9875\u7684\u9884\u89C8\u592A\u5927\uFF0C\u6CA1\u6709\u5185\u5D4C\u5230\u5361\u7247\u91CC\u3002\u70B9\u201C\u5728\u4FA7\u680F\u6253\u5F00\u201D\u67E5\u770B\u5B8C\u6574\u9875\u9762\u3002",
    allKinds: "\u5168\u90E8",
    title: "\u9884\u89C8\u6F14\u793A\u9875\u9762",
    nothingToShow: "\u6CA1\u6709\u53EF\u663E\u793A\u7684\u9875\u9762\u3002",
    failedToOpen: "\u65E0\u6CD5\u5728\u4FA7\u680F\u6253\u5F00\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002",
    requestTarget: "\u8981\u4FEE\u6539\u7684\u9875",
    later: "\u7A0D\u540E\u7EE7\u7EED",
    back: "\u8FD4\u56DE",
    pageOf: "\u5171 {total} \u9875",
    page: "\u7B2C {index} \u9875",
    openSidebar: "\u5728\u4FA7\u680F\u6253\u5F00",
    openDelivered: "\u6253\u5F00\u6210\u7A3F",
    approve: "\u6CA1\u6709\u95EE\u9898\uFF0C\u7EE7\u7EED",
    revise: "\u63D0\u4EA4\u4FEE\u6539\u8981\u6C42",
    addRequest: "\u6DFB\u52A0\u4E00\u6761\u4FEE\u6539",
    requestPlaceholder: "\u8FD9\u4E00\u9875\u8981\u600E\u4E48\u6539\uFF0C\u4F8B\u5982\uFF1A\u6807\u9898\u592A\u957F\uFF0C\u6539\u6210\u201C\u4E09\u5B63\u5EA6\u98CE\u9669\u201D",
    requestFor: "\u7B2C {index} \u9875",
    wholeDeck: "\u6574\u4EFD\u7A3F\u5B50",
    warnings: "\u63D0\u793A",
    failedSlides: "\u8FD9\u4E9B\u9875\u9762\u6682\u65F6\u65E0\u6CD5\u663E\u793A",
    budgetHint: "{seconds} \u79D2\u5185\u6CA1\u6709\u56DE\u5E94\u4F1A\u81EA\u52A8\u7EE7\u7EED\u3002",
    advancedHint: "\u9010\u5B57\u6BB5\u7684\u7CBE\u7EC6\u8BBE\u7F6E\u4E0D\u5728\u5361\u7247\u91CC\u3002\u9700\u8981\u7684\u8BDD\u70B9\u201C\u7A0D\u540E\u7EE7\u7EED\u201D\uFF0C\u5728\u5BF9\u8BDD\u91CC\u8BF4\u660E\u3002",
    projectionBroken: "\u8FD9\u4EFD\u63A8\u8350\u6587\u4EF6\u7528\u7684\u662F\u65E7\u683C\u5F0F\uFF0C\u5361\u7247\u65E0\u6CD5\u4EE3\u4E3A\u63D0\u4EA4\u3002\u8BF7\u70B9\u201C\u7A0D\u540E\u7EE7\u7EED\u201D\uFF0C\u5728\u5BF9\u8BDD\u91CC\u6539\u7528\u786E\u8BA4\u9875\u9762\u3002",
    selectKind: "\u9009\u62E9{kind}",
    changeKind: "\u66F4\u6362{kind}",
    selected: "\u5DF2\u9009",
    search: "\u641C\u7D22\u6A21\u677F",
    prev: "\u4E0A\u4E00\u9875",
    next: "\u4E0B\u4E00\u9875",
    empty: "\u6CA1\u6709\u5339\u914D\u7684\u6A21\u677F",
    coverAlt: "{label} \u7684\u5C01\u9762",
    sending: "\u63D0\u4EA4\u4E2D\u2026",
    failedToSend: "\u6CA1\u6709\u53D1\u9001\u6210\u529F\uFF0C\u8BF7\u518D\u8BD5\u4E00\u6B21\u3002",
    loading: "\u6B63\u5728\u52A0\u8F7D\u9884\u89C8\u2026"
  },
  "zh-TW": {
    countdownHint: "\u7D04 {seconds} \u79D2\u5F8C\u81EA\u52D5\u7E7C\u7E8C",
    pausedHint: "\u5012\u6578\u5DF2\u66AB\u505C\uFF0C\u6162\u6162\u6539",
    takeTime: "\u4E0D\u518D\u81EA\u52D5\u7E7C\u7E8C",
    omittedNote: "\u9019\u4E00\u9801\u7684\u9810\u89BD\u592A\u5927\uFF0C\u672A\u5167\u5D4C\u5230\u5361\u7247\u88E1\u3002\u9EDE\u300C\u5728\u5074\u6B04\u958B\u555F\u300D\u67E5\u770B\u5B8C\u6574\u9801\u9762\u3002",
    allKinds: "\u5168\u90E8",
    title: "\u9810\u89BD\u7C21\u5831\u9801\u9762",
    nothingToShow: "\u6C92\u6709\u53EF\u986F\u793A\u7684\u9801\u9762\u3002",
    failedToOpen: "\u7121\u6CD5\u5728\u5074\u6B04\u958B\u555F\uFF0C\u8ACB\u7A0D\u5F8C\u518D\u8A66\u3002",
    requestTarget: "\u8981\u4FEE\u6539\u7684\u9801",
    later: "\u7A0D\u5F8C\u7E7C\u7E8C",
    back: "\u8FD4\u56DE",
    pageOf: "\u5171 {total} \u9801",
    page: "\u7B2C {index} \u9801",
    openSidebar: "\u5728\u5074\u6B04\u958B\u555F",
    openDelivered: "\u958B\u555F\u6210\u7A3F",
    approve: "\u6C92\u6709\u554F\u984C\uFF0C\u7E7C\u7E8C",
    revise: "\u63D0\u4EA4\u4FEE\u6539\u8981\u6C42",
    addRequest: "\u65B0\u589E\u4E00\u689D\u4FEE\u6539",
    requestPlaceholder: "\u9019\u4E00\u9801\u8981\u600E\u9EBC\u6539\uFF0C\u4F8B\u5982\uFF1A\u6A19\u984C\u592A\u9577\uFF0C\u6539\u6210\u300C\u7B2C\u4E09\u5B63\u98A8\u96AA\u300D",
    requestFor: "\u7B2C {index} \u9801",
    wholeDeck: "\u6574\u4EFD\u7A3F\u5B50",
    warnings: "\u63D0\u793A",
    failedSlides: "\u9019\u4E9B\u9801\u9762\u66AB\u6642\u7121\u6CD5\u986F\u793A",
    budgetHint: "{seconds} \u79D2\u5167\u6C92\u6709\u56DE\u61C9\u6703\u81EA\u52D5\u7E7C\u7E8C\u3002",
    advancedHint: "\u9010\u6B04\u4F4D\u7684\u7CBE\u7D30\u8A2D\u5B9A\u4E0D\u5728\u5361\u7247\u88E1\u3002\u9700\u8981\u7684\u8A71\u9EDE\u300C\u7A0D\u5F8C\u7E7C\u7E8C\u300D\uFF0C\u5728\u5C0D\u8A71\u88E1\u8AAA\u660E\u3002",
    projectionBroken: "\u9019\u4EFD\u63A8\u85A6\u6A94\u6848\u7528\u7684\u662F\u820A\u683C\u5F0F\uFF0C\u5361\u7247\u7121\u6CD5\u4EE3\u70BA\u63D0\u4EA4\u3002\u8ACB\u9EDE\u300C\u7A0D\u5F8C\u7E7C\u7E8C\u300D\uFF0C\u5728\u5C0D\u8A71\u88E1\u6539\u7528\u78BA\u8A8D\u9801\u9762\u3002",
    selectKind: "\u9078\u64C7{kind}",
    changeKind: "\u66F4\u63DB{kind}",
    selected: "\u5DF2\u9078",
    search: "\u641C\u5C0B\u7BC4\u672C",
    prev: "\u4E0A\u4E00\u9801",
    next: "\u4E0B\u4E00\u9801",
    empty: "\u6C92\u6709\u7B26\u5408\u7684\u7BC4\u672C",
    coverAlt: "{label} \u7684\u5C01\u9762",
    sending: "\u63D0\u4EA4\u4E2D\u2026",
    failedToSend: "\u6C92\u6709\u50B3\u9001\u6210\u529F\uFF0C\u8ACB\u518D\u8A66\u4E00\u6B21\u3002",
    loading: "\u6B63\u5728\u8F09\u5165\u9810\u89BD\u2026"
  },
  en: {
    countdownHint: "Continues in ~{seconds} s",
    pausedHint: "Countdown paused \u2014 take your time",
    takeTime: "Stop the countdown",
    omittedNote: "This page's preview is too large to embed here. Use \u201COpen in sidebar\u201D to see it in full.",
    allKinds: "All kinds",
    title: "Preview the slides",
    nothingToShow: "There is no page to show yet.",
    failedToOpen: "Could not open the sidebar viewer. Try again later.",
    requestTarget: "Page to change",
    later: "Continue later",
    back: "Back",
    pageOf: "{total} pages",
    page: "Page {index}",
    openSidebar: "Open in sidebar",
    openDelivered: "Open the deck",
    approve: "Looks good, continue",
    revise: "Send change requests",
    addRequest: "Add a change request",
    requestPlaceholder: "What should change on this page, e.g. shorten the title",
    requestFor: "Page {index}",
    wholeDeck: "Whole deck",
    warnings: "Notes",
    failedSlides: "These pages cannot be shown yet",
    budgetHint: "Continues automatically after {seconds} s without a response.",
    advancedHint: "Fine per-field settings are not on this card. Choose \u201CContinue later\u201D and describe them in the chat.",
    projectionBroken: "This recommendation uses a legacy shape, so the card cannot submit it. Choose \u201CContinue later\u201D and use the Confirm UI page in the chat.",
    selectKind: "Choose {kind}",
    changeKind: "Change {kind}",
    selected: "Selected",
    search: "Search templates",
    prev: "Previous",
    next: "Next",
    empty: "No matching templates",
    coverAlt: "Cover of {label}",
    sending: "Sending\u2026",
    failedToSend: "Could not send. Try again.",
    loading: "Loading preview\u2026"
  },
  ja: {
    countdownHint: "\u7D04{seconds}\u79D2\u5F8C\u306B\u81EA\u52D5\u7D9A\u884C",
    pausedHint: "\u30AB\u30A6\u30F3\u30C8\u30C0\u30A6\u30F3\u306F\u4E00\u6642\u505C\u6B62\u4E2D\u3067\u3059\u3002\u3054\u3086\u3063\u304F\u308A\u3069\u3046\u305E",
    takeTime: "\u81EA\u52D5\u7D9A\u884C\u3057\u306A\u3044",
    omittedNote: "\u3053\u306E\u30DA\u30FC\u30B8\u306E\u30D7\u30EC\u30D3\u30E5\u30FC\u306F\u5927\u304D\u3059\u304E\u308B\u305F\u3081\u57CB\u3081\u8FBC\u307E\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u300C\u30B5\u30A4\u30C9\u30D0\u30FC\u3067\u958B\u304F\u300D\u3067\u5168\u4F53\u3092\u8868\u793A\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    allKinds: "\u3059\u3079\u3066",
    title: "\u30B9\u30E9\u30A4\u30C9\u306E\u30D7\u30EC\u30D3\u30E5\u30FC",
    nothingToShow: "\u8868\u793A\u3067\u304D\u308B\u30DA\u30FC\u30B8\u304C\u3042\u308A\u307E\u305B\u3093\u3002",
    failedToOpen: "\u30B5\u30A4\u30C9\u30D0\u30FC\u3067\u958B\u3051\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u5F8C\u3067\u3082\u3046\u4E00\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002",
    requestTarget: "\u4FEE\u6B63\u3059\u308B\u30DA\u30FC\u30B8",
    later: "\u3042\u3068\u3067\u7D9A\u3051\u308B",
    back: "\u623B\u308B",
    pageOf: "\u5168 {total} \u30DA\u30FC\u30B8",
    page: "{index} \u30DA\u30FC\u30B8",
    openSidebar: "\u30B5\u30A4\u30C9\u30D0\u30FC\u3067\u958B\u304F",
    openDelivered: "\u5B8C\u6210\u7A3F\u3092\u958B\u304F",
    approve: "\u554F\u984C\u306A\u3044\u306E\u3067\u7D9A\u3051\u308B",
    revise: "\u4FEE\u6B63\u4F9D\u983C\u3092\u9001\u308B",
    addRequest: "\u4FEE\u6B63\u3092\u8FFD\u52A0",
    requestPlaceholder: "\u3053\u306E\u30DA\u30FC\u30B8\u306E\u4FEE\u6B63\u5185\u5BB9\uFF08\u4F8B\uFF1A\u30BF\u30A4\u30C8\u30EB\u3092\u77ED\u304F\u3059\u308B\uFF09",
    requestFor: "{index} \u30DA\u30FC\u30B8",
    wholeDeck: "\u30B9\u30E9\u30A4\u30C9\u5168\u4F53",
    warnings: "\u30E1\u30E2",
    failedSlides: "\u3053\u306E\u30DA\u30FC\u30B8\u306F\u307E\u3060\u8868\u793A\u3067\u304D\u307E\u305B\u3093",
    budgetHint: "{seconds} \u79D2\u4EE5\u5185\u306B\u5FDC\u7B54\u304C\u306A\u3044\u5834\u5408\u306F\u81EA\u52D5\u7684\u306B\u7D9A\u884C\u3057\u307E\u3059\u3002",
    advancedHint: "\u9805\u76EE\u3054\u3068\u306E\u7D30\u304B\u3044\u8A2D\u5B9A\u306F\u3053\u306E\u30AB\u30FC\u30C9\u306B\u306F\u3042\u308A\u307E\u305B\u3093\u3002\u300C\u3042\u3068\u3067\u7D9A\u3051\u308B\u300D\u3092\u9078\u3073\u3001\u30C1\u30E3\u30C3\u30C8\u3067\u4F1D\u3048\u3066\u304F\u3060\u3055\u3044\u3002",
    projectionBroken: "\u3053\u306E\u63A8\u5968\u30D5\u30A1\u30A4\u30EB\u306F\u65E7\u5F62\u5F0F\u306E\u305F\u3081\u3001\u30AB\u30FC\u30C9\u304B\u3089\u306F\u9001\u4FE1\u3067\u304D\u307E\u305B\u3093\u3002\u300C\u3042\u3068\u3067\u7D9A\u3051\u308B\u300D\u3092\u9078\u3073\u3001\u30C1\u30E3\u30C3\u30C8\u3067\u78BA\u8A8D\u30DA\u30FC\u30B8\u3092\u4F7F\u3063\u3066\u304F\u3060\u3055\u3044\u3002",
    selectKind: "{kind}\u3092\u9078\u3076",
    changeKind: "{kind}\u3092\u5909\u66F4",
    selected: "\u9078\u629E\u4E2D",
    search: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u691C\u7D22",
    prev: "\u524D\u3078",
    next: "\u6B21\u3078",
    empty: "\u8A72\u5F53\u3059\u308B\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u304C\u3042\u308A\u307E\u305B\u3093",
    coverAlt: "{label} \u306E\u8868\u7D19",
    sending: "\u9001\u4FE1\u4E2D\u2026",
    failedToSend: "\u9001\u4FE1\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u3082\u3046\u4E00\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002",
    loading: "\u30D7\u30EC\u30D3\u30E5\u30FC\u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026"
  }
};
function strings(lang) {
  return STRINGS[lang] || STRINGS.zh;
}
function format(template, values) {
  return template.replace(/\{(\w+)\}/g, (_match, key) => String(values[key] ?? ""));
}

// src/styles.js
var CSS = `
.ppt-master-dsh{--bg:var(--dsw-alias-bg-layer-1,#ffffff);--text:var(--dsw-alias-label-primary,#1b1f24);
--muted:var(--dsw-alias-label-secondary,#5b6470);--line:var(--dsw-alias-border-l2,#d9dee5);
--line-strong:var(--dsw-alias-border-l4,#b8c0cc);--accent:var(--dsw-alias-brand-primary,#242a33);
--on-accent:var(--dsw-alias-label-primary-inverted,#ffffff);--accent-hover:var(--dsw-alias-button-primary-hover,#3c4656);
--hover:var(--dsw-alias-interactive-bg-hover,#f1f3f6);
--selected:var(--dsw-alias-button-ghost-active-fill,#e8ecf2);--warn:var(--dsw-alias-state-warn-primary,#8a5300);
--error:var(--dsw-alias-state-error-primary,#b3261e);
box-sizing:border-box;width:100%;max-height:min(80vh,880px);overflow:auto;padding:14px 16px 16px;margin:0;
border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--text);
font-size:14px;line-height:1.55;font-family:inherit;text-align:start;direction:ltr}
.ppt-master-dsh *,.ppt-master-dsh *::before,.ppt-master-dsh *::after{box-sizing:border-box}
.ppt-master-dsh h2,.ppt-master-dsh h3,.ppt-master-dsh p,.ppt-master-dsh ul,.ppt-master-dsh figure{margin:0}
.ppt-master-dsh-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:10px}
.ppt-master-dsh-h h2{font-size:17px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}
.ppt-master-dsh-h p{color:var(--muted);font-size:12px;margin-top:2px}
.ppt-master-dsh-sec{padding:12px 0;border-top:1px solid var(--line)}
.ppt-master-dsh-sec:first-of-type{border-top:0;padding-top:4px}
.ppt-master-dsh-sec-title{font-size:13px;font-weight:600;margin-bottom:8px}
.ppt-master-dsh-hint{color:var(--muted);font-size:12px;margin:-4px 0 8px}
.ppt-master-dsh-field{display:grid;grid-template-columns:minmax(120px,32%) 1fr;gap:10px;align-items:start;margin-bottom:8px}
.ppt-master-dsh-field-label{font-size:13px;color:var(--text);padding-top:7px;overflow-wrap:anywhere}
.ppt-master-dsh-input,.ppt-master-dsh-ta{width:100%;font:inherit;font-size:13px;color:var(--text);background:var(--bg);
border:1px solid var(--line-strong);border-radius:8px;padding:6px 9px}
.ppt-master-dsh-ta{resize:vertical;min-height:60px}
.ppt-master-dsh-input:disabled,.ppt-master-dsh-ta:disabled{color:var(--muted);background:var(--hover)}
.ppt-master-dsh-input::placeholder,.ppt-master-dsh-ta::placeholder{color:var(--muted)}
.ppt-master-dsh :is(button,input,textarea,select):focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.ppt-master-dsh-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ppt-master-dsh-row-between{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.ppt-master-dsh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:5px 12px;
font:inherit;font-size:13px;color:var(--text);background:var(--bg);border:1px solid var(--line-strong);
border-radius:8px;cursor:pointer;white-space:nowrap}
.ppt-master-dsh-btn:hover:enabled{background:var(--hover)}
.ppt-master-dsh-btn:disabled{cursor:default;opacity:.55}
.ppt-master-dsh-btn[aria-pressed=true]{background:var(--selected);border-color:var(--accent)}
.ppt-master-dsh-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}
.ppt-master-dsh-btn-primary:hover:enabled{background:var(--accent-hover)}
.ppt-master-dsh-chip{border-radius:999px}
.ppt-master-dsh-choice{display:flex;flex-direction:column;align-items:flex-start;text-align:start;min-height:44px;padding:6px 12px;max-width:100%}
.ppt-master-dsh-choice small{color:var(--muted);font-size:12px;white-space:normal}
.ppt-master-dsh-choice[aria-pressed=true] small{color:var(--text)}
.ppt-master-dsh-options{display:flex;flex-direction:column;gap:6px;width:100%}
.ppt-master-dsh-option{display:flex;flex-direction:column;align-items:flex-start;text-align:start;min-height:40px;padding:7px 12px;max-width:100%;border-radius:10px}
.ppt-master-dsh-option small{color:var(--muted);font-size:12px;white-space:normal}
.ppt-master-dsh-option-label{font-weight:500}
.ppt-master-dsh-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
.ppt-master-dsh-card{display:flex;flex-direction:column;gap:6px;padding:10px 12px;text-align:start;font:inherit;color:var(--text);
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer;min-width:0}
.ppt-master-dsh-card:hover:enabled{background:var(--hover)}
.ppt-master-dsh-card[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.ppt-master-dsh-card-name{font-weight:600;font-size:14px;overflow-wrap:anywhere}
.ppt-master-dsh-card-note{color:var(--muted);font-size:12px;overflow-wrap:anywhere}
.ppt-master-dsh-badge{display:inline-block;padding:0 7px;border-radius:999px;font-size:11px;line-height:18px;
background:var(--selected);color:var(--text)}
.ppt-master-dsh-swatches{display:flex;gap:4px;flex-wrap:wrap}
.ppt-master-dsh-swatch{width:22px;height:22px;border-radius:6px;border:1px solid var(--line-strong)}
.ppt-master-dsh-sample{font-size:15px;overflow-wrap:anywhere}
.ppt-master-dsh-toggle{display:flex;gap:10px;align-items:flex-start;padding:7px 0;cursor:pointer}
.ppt-master-dsh-toggle input{margin-top:3px;accent-color:var(--accent)}
.ppt-master-dsh-toggle div{display:flex;flex-direction:column}
.ppt-master-dsh-toggle small{color:var(--muted)}
.ppt-master-dsh-note{padding:8px 11px;border-radius:8px;font-size:13px;margin:8px 0;border:1px solid var(--line);background:var(--hover)}
.ppt-master-dsh-note-warn{color:var(--warn);border-color:currentColor;background:transparent}
.ppt-master-dsh-note-error{color:var(--error);border-color:currentColor;background:transparent}
.ppt-master-dsh-note ul{padding-left:18px}
.ppt-master-dsh-foot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center;
padding-top:12px;margin-top:4px;border-top:1px solid var(--line)}
.ppt-master-dsh-foot .ppt-master-dsh-spacer{flex:1 1 auto}
.ppt-master-dsh-film{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}
.ppt-master-dsh-thumb{padding:4px;border:1px solid var(--line-strong);border-radius:8px;background:var(--hover);cursor:pointer;min-width:0}
.ppt-master-dsh-thumb[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.ppt-master-dsh-thumb img{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:contain;background:#fff;border-radius:4px}
.ppt-master-dsh-thumb span{display:block;font-size:11px;color:var(--muted);margin-top:3px}
.ppt-master-dsh-stage{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:10px 0}
.ppt-master-dsh-stage img{display:block;width:100%;height:auto;max-height:46vh;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:8px}
.ppt-master-dsh-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.ppt-master-dsh-tile{display:flex;flex-direction:column;gap:6px;padding:8px;min-width:0;font:inherit;color:var(--text);text-align:start;
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer}
.ppt-master-dsh-tile:hover:enabled{background:var(--hover)}
.ppt-master-dsh-tile[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.ppt-master-dsh-tile img,.ppt-master-dsh-tile .ppt-master-dsh-ph{display:block;width:100%;aspect-ratio:800/567;object-fit:cover;border-radius:6px;background:#fff}
.ppt-master-dsh-tile .ppt-master-dsh-ph{background:var(--hover);display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:20px;font-weight:600}
.ppt-master-dsh-tile strong,.ppt-master-dsh-tile span{font-size:12px;overflow-wrap:anywhere}
.ppt-master-dsh-tile span{color:var(--muted)}
.ppt-master-dsh-req{display:grid;grid-template-columns:112px minmax(0,1fr);gap:8px;margin-bottom:6px}
.ppt-master-dsh-req select{font:inherit;font-size:13px;color:var(--text);background:var(--bg);border:1px solid var(--line-strong);border-radius:8px;padding:6px}
.ppt-master-dsh-mono{font-variant-numeric:tabular-nums;color:var(--muted);font-size:12px}
@media (max-width:520px){.ppt-master-dsh-field{grid-template-columns:1fr}.ppt-master-dsh-field-label{padding-top:0}}
`;

// src/ui.jsx
var import_jsx_runtime = require("react/jsx-runtime");
function Button({ primary, pressed, onClick, disabled, children, title, className, ...rest }) {
  const classes = ["ppt-master-dsh-btn"];
  if (primary) classes.push("ppt-master-dsh-btn-primary");
  if (className) classes.push(className);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "button",
    {
      type: "button",
      ...rest,
      className: classes.join(" "),
      "aria-pressed": pressed === void 0 ? void 0 : pressed ? "true" : "false",
      onClick,
      disabled,
      title,
      children
    }
  );
}
function Section({ title, hint, children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: "ppt-master-dsh-sec", children: [
    title ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: "ppt-master-dsh-sec-title", children: title }) : null,
    hint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "ppt-master-dsh-hint", children: hint }) : null,
    children
  ] });
}
function TextField({ label, value, onChange, placeholder, rows, locked, hint, inputId }) {
  const area = Boolean(rows);
  const control = area ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "textarea",
    {
      id: inputId,
      className: "ppt-master-dsh-ta",
      rows,
      value: value ?? "",
      placeholder,
      disabled: locked,
      onChange: (event) => onChange?.(event.target.value)
    }
  ) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "input",
    {
      id: inputId,
      className: "ppt-master-dsh-input",
      value: value ?? "",
      placeholder,
      disabled: locked,
      onChange: (event) => onChange?.(event.target.value)
    }
  );
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ppt-master-dsh-field", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "ppt-master-dsh-field-label", htmlFor: inputId, children: label }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
      control,
      hint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "ppt-master-dsh-hint", children: hint }) : null
    ] })
  ] });
}
function Choices({ options, value, onChange, multiple, disabled, stacked }) {
  const selected = multiple ? value || [] : [value];
  const toggle = (id) => {
    if (multiple) {
      const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
      onChange?.(next);
      return;
    }
    onChange?.(id);
  };
  const items = (options || []).map((option) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    Button,
    {
      pressed: selected.includes(option.id),
      disabled,
      className: stacked ? "ppt-master-dsh-option" : "ppt-master-dsh-chip ppt-master-dsh-choice",
      title: option.desc || void 0,
      onClick: () => toggle(option.id),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ppt-master-dsh-option-label", children: option.label }),
        option.desc ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: option.desc }) : null
      ]
    },
    option.id
  ));
  return stacked ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-options", role: multiple ? "group" : "radiogroup", children: items }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-row", role: multiple ? "group" : "radiogroup", children: items });
}
function Toggle({ label, desc, checked, onChange, disabled }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ppt-master-dsh-toggle", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "input",
      {
        type: "checkbox",
        checked: Boolean(checked),
        disabled,
        onChange: (event) => onChange?.(event.target.checked)
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label }),
      desc ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: desc }) : null
    ] })
  ] });
}
function Swatches({ palette }) {
  const entries = Object.entries(palette || {}).filter(([, hex]) => typeof hex === "string" && hex);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-swatches", "aria-label": "palette", children: entries.map(([role, hex]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ppt-master-dsh-swatch", style: { backgroundColor: hex }, title: `${role} ${hex}` }, role)) });
}
function Notice({ tone, children }) {
  const classes = ["ppt-master-dsh-note"];
  if (tone === "warn") classes.push("ppt-master-dsh-note-warn");
  if (tone === "error") classes.push("ppt-master-dsh-note-error");
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: classes.join(" "), role: tone === "error" ? "alert" : void 0, children });
}

// src/Gallery.jsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var KINDS = ["brand", "style", "layout", "deck"];
function kindOfKey(key) {
  const parts = String(key).split(":");
  if (parts[0] === "library") return parts.length === 4 ? parts[2] : parts[1];
  return parts.at(-1);
}
function Gallery({ detail, t, labels, draft, busy, onSelect, onNavigate }) {
  const panel = detail.panel || {};
  const items = panel.items || [];
  const [query, setQuery] = React.useState(panel.query || "");
  const selectedKeys = draft.template?.selection_keys || [];
  const kindName = (kind) => labels[`template_kind_${kind}`] || kind;
  const go = (kind, nextQuery, offset) => onNavigate({ action: "catalog", kind, query: nextQuery, offset });
  const back = () => onNavigate({ action: "back" });
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { "data-ppt-master-dsh-view": "gallery", "data-ppt-master-dsh-kind": panel.kind, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ppt-master-dsh-row-between", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ppt-master-dsh-row", role: "tablist", "aria-label": labels.sec_template_choice, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { pressed: panel.kind === "all", disabled: busy, onClick: () => go("all", "", 0), children: t.allKinds }),
        KINDS.map((kind) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          Button,
          {
            pressed: panel.kind === kind,
            disabled: busy,
            onClick: () => go(kind, "", 0),
            "data-ppt-master-dsh-kind-tab": kind,
            children: kindName(kind)
          },
          kind
        ))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { disabled: busy, onClick: back, children: t.back })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("form", { className: "ppt-master-dsh-row", "data-ppt-master-dsh-search": true, onSubmit: (event) => {
      event.preventDefault();
      go(panel.kind, query, 0);
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "input",
        {
          className: "ppt-master-dsh-input",
          "aria-label": t.search,
          placeholder: t.search,
          value: query,
          disabled: busy,
          onChange: (event) => setQuery(event.target.value)
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "submit", className: "ppt-master-dsh-btn", disabled: busy, children: t.search })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("p", { className: "ppt-master-dsh-mono", "data-ppt-master-dsh-range": true, children: [
      items.length ? `${panel.offset + 1}\u2013${panel.offset + items.length}` : "0",
      " / ",
      panel.total,
      selectedKeys.length ? ` \xB7 ${t.selected} ${selectedKeys.length}` : ""
    ] }),
    items.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ppt-master-dsh-gallery", children: items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        type: "button",
        className: "ppt-master-dsh-tile",
        "aria-pressed": selectedKeys.includes(item.key),
        disabled: busy,
        "data-ppt-master-dsh-template": item.key,
        onClick: () => onSelect(item),
        children: [
          item.cover ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("img", { src: item.cover, alt: format(t.coverAlt, { label: item.label }), loading: "lazy" }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ppt-master-dsh-ph", "aria-hidden": "true", children: (item.label || "?").slice(0, 1) }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: item.label }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: kindName(item.kind) })
        ]
      },
      item.key
    )) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Notice, { children: t.empty }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ppt-master-dsh-row-between", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ppt-master-dsh-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { disabled: busy || !panel.offset, onClick: () => go(panel.kind, panel.query, Math.max(0, panel.offset - panel.limit)), children: t.prev }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          Button,
          {
            disabled: busy || panel.offset + items.length >= panel.total,
            onClick: () => go(panel.kind, panel.query, panel.offset + panel.limit),
            children: t.next
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { primary: true, disabled: busy, onClick: back, children: t.back })
    ] })
  ] });
}

// src/ConfirmCard.jsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var KINDS2 = ["brand", "style", "layout", "deck"];
function stage1Initial(model) {
  const template = model.template || {};
  const preselected = [...template.preselected_keys || []];
  return {
    prose: Object.fromEntries((model.prose || []).map((field) => [field.key, field.value ?? ""])),
    canvas: model.canvas?.value ?? "",
    template: {
      mode: template.mode ?? "free_design",
      selection_keys: preselected,
      labels: Object.fromEntries(preselected.map((key) => [key, key.split(":").at(-1)]))
    }
  };
}
function stage2Initial(model) {
  const production = model.production || {};
  return {
    direction: model.directions?.selected ?? 0,
    delivery_purpose: model.delivery_purpose?.value ?? "balanced",
    page_count: model.page_count?.value ?? "",
    image_usage: [...model.image?.usage || []],
    image_notes: model.image?.notes ?? "",
    image_ai_path: model.image?.ai_path?.value ?? "",
    proactive_speaker_notes: production.proactive_speaker_notes ?? true,
    proactive_custom_animations: production.proactive_custom_animations ?? false,
    proactive_narration_audio: production.proactive_narration_audio ?? false,
    generation_mode: production.generation_mode?.value ?? "continuous",
    refine_spec: production.refine_spec ?? false,
    design_spec_depth: production.design_spec_depth?.value ?? "brief",
    template_application: model.template_application?.value ?? ""
  };
}
function startDraft(detail, model) {
  const echoed = detail.draft;
  if (echoed && typeof echoed === "object" && Object.keys(echoed).length) return echoed;
  const stored = readDraft(draftKey(detail));
  if (stored) return stored;
  return detail.stage === 1 ? stage1Initial(model) : stage2Initial(model);
}
function ConfirmCard({ detail, pending, question }) {
  const t = strings(detail.lang);
  const model = detail.model || {};
  const labels = model.labels || {};
  const key = draftKey(detail);
  const [draft, setDraft] = React.useState(() => startDraft(detail, model));
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState(null);
  const [invalid, setInvalid] = React.useState(null);
  React.useEffect(() => {
    writeDraft(key, draft);
  }, [key, draft]);
  const update = (patch) => setDraft((previous) => ({ ...previous, ...patch }));
  async function send(fields) {
    setBusy(true);
    setFailure(null);
    setInvalid(null);
    try {
      await answer(pending, question, envelope(detail, fields));
    } catch (error) {
      setFailure(error?.message || t.failedToSend);
      setBusy(false);
    }
  }
  function selectTemplate(item) {
    const kind = item.kind || kindOfKey(item.key);
    const kept = (draft.template.selection_keys || []).filter((existing) => kindOfKey(existing) !== kind);
    update({
      template: {
        ...draft.template,
        selection_keys: [...kept, item.key],
        labels: { ...draft.template.labels, [item.key]: item.label || item.id || kind }
      }
    });
  }
  function clearTemplateKind(kind) {
    update({
      template: {
        ...draft.template,
        selection_keys: (draft.template.selection_keys || []).filter((existing) => kindOfKey(existing) !== kind)
      }
    });
  }
  function submitStage1() {
    const template = draft.template || { mode: "free_design", selection_keys: [] };
    const selection = {
      canvas: draft.canvas,
      prose: {},
      template: {
        mode: template.mode,
        selection_keys: template.mode === "templates" ? [...template.selection_keys || []] : []
      }
    };
    for (const field of model.prose || []) {
      if (field.locked) continue;
      const value = draft.prose?.[field.key] ?? "";
      if (value !== (field.value ?? "")) selection.prose[field.key] = value;
    }
    if (selection.template.mode === "templates" && !selection.template.selection_keys.length) {
      setInvalid(labels.template_selection_required);
      return;
    }
    send({ action: "submit", selection, draft });
  }
  function submitStage2() {
    const lockedDepth = draft.generation_mode === "split" || draft.refine_spec;
    const selection = {
      direction: draft.direction,
      page_count: draft.page_count ?? "",
      image_usage: [...draft.image_usage || []],
      image_notes: draft.image_notes ?? "",
      proactive_speaker_notes: Boolean(draft.proactive_speaker_notes),
      proactive_custom_animations: Boolean(draft.proactive_custom_animations),
      proactive_narration_audio: Boolean(draft.proactive_narration_audio),
      generation_mode: draft.generation_mode,
      refine_spec: Boolean(draft.refine_spec),
      design_spec_depth: lockedDepth ? "complete" : draft.design_spec_depth ?? "brief"
    };
    if (model.delivery_purpose?.visible) selection.delivery_purpose = draft.delivery_purpose;
    if (selection.image_usage.includes("ai")) selection.image_ai_path = draft.image_ai_path;
    if (model.template_application?.visible) selection.template_application = draft.template_application ?? "";
    send({ action: "submit", selection, draft });
  }
  const isStage1 = detail.stage === 1;
  const submitLabel = isStage1 ? labels.btn_confirm_contract : labels.btn_confirm_final_plan;
  const blocked = busy || detail.projectionOk === false;
  const later = /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { onClick: () => send({ action: "later" }), disabled: busy, children: t.later });
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh", lang: detail.lang, "data-ppt-master-dsh-view": "confirm", "data-ppt-master-dsh-stage": detail.stage, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("style", { children: CSS }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("header", { className: "ppt-master-dsh-h", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h2", { children: isStage1 ? labels.stage_anchors : labels.stage_final_plan }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: detail.projectName })
      ] }),
      detail.panel ? null : later
    ] }),
    detail.projectionOk === false ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Notice, { tone: "warn", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: t.projectionBroken }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "ppt-master-dsh-mono", children: detail.projectionError })
    ] }) : null,
    detail.error ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Notice, { tone: "error", children: detail.error }) : null,
    invalid ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Notice, { tone: "error", children: invalid }) : null,
    failure ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Notice, { tone: "error", children: failure }) : null,
    detail.panel ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      Gallery,
      {
        detail,
        t,
        labels,
        draft,
        busy,
        onSelect: selectTemplate,
        onNavigate: (fields) => send({ ...fields, draft })
      }
    ) : isStage1 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      Stage1,
      {
        model,
        labels,
        t,
        draft,
        busy,
        update,
        onSelectKind: (kind) => send({ action: "catalog", kind, query: "", offset: 0, draft }),
        onSelectTemplate: selectTemplate,
        onClearKind: clearTemplateKind
      }
    ) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stage2, { model, labels, t, draft, busy, update }),
    detail.panel ? null : /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("footer", { className: "ppt-master-dsh-foot", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-spacer" }),
      later,
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { primary: true, onClick: isStage1 ? submitStage1 : submitStage2, disabled: blocked, children: busy ? t.sending : submitLabel })
    ] })
  ] });
}
function Stage1({ model, labels, t, draft, busy, update, onSelectKind, onSelectTemplate, onClearKind }) {
  const template = draft.template || { mode: "free_design", selection_keys: [], labels: {} };
  const explicit = model.template?.explicit || [];
  const selectedKeys = template.selection_keys || [];
  const usesTemplates = template.mode === "templates";
  const setMode = (mode) => update({
    template: { ...template, mode, selection_keys: mode === "templates" ? selectedKeys : [] }
  });
  const kindName = (kind) => labels[`template_kind_${kind}`] || kind;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
    (model.prose || []).map((field) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Section, { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      TextField,
      {
        inputId: `ppt-master-dsh-prose-${field.key}`,
        label: field.label,
        value: draft.prose?.[field.key] ?? "",
        placeholder: field.placeholder,
        rows: 3,
        locked: field.locked,
        onChange: (value) => update({ prose: { ...draft.prose, [field.key]: value } })
      }
    ) }, field.key)),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Section, { title: labels.sec_canvas, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      Choices,
      {
        options: model.canvas?.options || [],
        value: draft.canvas,
        onChange: (canvas) => update({ canvas }),
        disabled: busy
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { title: labels.sec_template_choice, hint: labels.template_choice_hint, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-grid", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "button",
          {
            type: "button",
            className: "ppt-master-dsh-card",
            "aria-pressed": !usesTemplates,
            disabled: busy,
            onClick: () => setMode("free_design"),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-card-name", children: labels.template_free_title }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-card-note", children: labels.template_free_desc })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "button",
          {
            type: "button",
            className: "ppt-master-dsh-card",
            "aria-pressed": usesTemplates,
            disabled: busy,
            onClick: () => setMode("templates"),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-card-name", children: labels.template_use_title }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-card-note", children: labels.template_use_desc })
            ]
          }
        )
      ] }),
      usesTemplates ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-stage", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "ppt-master-dsh-hint", children: labels.template_library_hint }),
        KINDS2.map((kind) => {
          const key = selectedKeys.find((item) => kindOfKey(item) === kind);
          const name = kindName(kind);
          return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-row-between", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { "data-ppt-master-dsh-selected-kind": kind, children: [
              name,
              key ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "ppt-master-dsh-badge", children: [
                t.selected,
                " \xB7 ",
                template.labels?.[key] || key.split(":").at(-1)
              ] }) : null
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "ppt-master-dsh-row", children: [
              key ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { small: true, disabled: busy, onClick: () => onClearKind(kind), children: labels.template_select_none }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { small: true, disabled: busy, onClick: () => onSelectKind(kind), "data-ppt-master-dsh-pick": kind, children: format(key ? t.changeKind : t.selectKind, { kind: name }) })
            ] })
          ] }, kind);
        }),
        explicit.length ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "ppt-master-dsh-hint", children: labels.template_explicit_hint }),
          explicit.map((item) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            Toggle,
            {
              label: `${item.label} \xB7 ${kindName(item.kind)} (${labels.template_source_explicit})`,
              desc: item.path,
              checked: selectedKeys.includes(item.key),
              disabled: busy,
              onChange: (checked) => checked ? onSelectTemplate({ key: item.key, kind: item.kind, label: item.label }) : onClearKind(item.kind)
            },
            item.key
          ))
        ] }) : null
      ] }) : null
    ] })
  ] });
}
function Stage2({ model, labels, t, draft, busy, update }) {
  const lockedDepth = draft.generation_mode === "split" || draft.refine_spec;
  const usesAi = (draft.image_usage || []).includes("ai");
  function setImageUsage(next) {
    const previous = draft.image_usage || [];
    const usage = previous.includes("none") ? next.filter((id) => id !== "none") : next.includes("none") ? ["none"] : next;
    update({ image_usage: usage });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Section, { title: labels.sec_design_directions, hint: labels.design_directions_hint, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ppt-master-dsh-grid", children: (model.directions?.candidates || []).map((candidate) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
      "button",
      {
        type: "button",
        className: "ppt-master-dsh-card",
        "aria-pressed": draft.direction === candidate.index,
        disabled: busy,
        title: labels.direction_apply_hint,
        "data-ppt-master-dsh-direction": candidate.index,
        onClick: () => update({ direction: candidate.index }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "ppt-master-dsh-row-between", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-card-name", children: candidate.name }),
            candidate.recommended ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-badge", children: labels.recommended }) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Swatches, { palette: candidate.palette }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-sample", style: {
            fontFamily: candidate.typography?.heading_css || "sans-serif",
            fontSize: "17px",
            fontWeight: "600"
          }, children: labels.preview_big_title || candidate.typography?.heading || "" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-card-note", children: candidate.note })
        ]
      },
      candidate.index
    )) }) }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { children: [
      model.delivery_purpose?.visible ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.delivery_purpose }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          Choices,
          {
            options: model.delivery_purpose.options || [],
            value: draft.delivery_purpose,
            onChange: (value) => update({ delivery_purpose: value }),
            disabled: busy,
            stacked: true
          }
        )
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        TextField,
        {
          inputId: "ppt-master-dsh-page-count",
          label: labels.sec_pages,
          value: draft.page_count ?? "",
          placeholder: labels.placeholder_pages,
          onChange: (value) => update({ page_count: value })
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { title: labels.sec_images, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        Choices,
        {
          multiple: true,
          options: model.image?.options || [],
          value: draft.image_usage || [],
          onChange: setImageUsage,
          disabled: busy
        }
      ),
      usesAi ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.image_ai_path }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          Choices,
          {
            options: model.image?.ai_path?.options || [],
            value: draft.image_ai_path,
            onChange: (value) => update({ image_ai_path: value }),
            disabled: busy,
            stacked: true
          }
        )
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        TextField,
        {
          inputId: "ppt-master-dsh-image-notes",
          label: labels.image_usage_notes,
          value: draft.image_notes ?? "",
          placeholder: labels.image_usage_notes_placeholder,
          rows: 2,
          onChange: (value) => update({ image_notes: value })
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { title: labels.sec_mode, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.sec_mode }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          Choices,
          {
            stacked: true,
            options: model.production?.generation_mode?.options || [],
            value: draft.generation_mode,
            onChange: (value) => update({ generation_mode: value }),
            disabled: busy
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.sec_refine }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          Toggle,
          {
            label: draft.refine_spec ? labels.refine_on_desc : labels.refine_off_desc,
            checked: Boolean(draft.refine_spec),
            disabled: busy,
            onChange: (value) => update({ refine_spec: value })
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.sec_design_spec_depth }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            Choices,
            {
              stacked: true,
              options: model.production?.design_spec_depth?.options || [],
              value: lockedDepth ? "complete" : draft.design_spec_depth,
              onChange: (value) => update({ design_spec_depth: value }),
              disabled: busy || lockedDepth
            }
          ),
          lockedDepth ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "ppt-master-dsh-hint", children: labels.design_spec_depth_locked }) : null
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { title: labels.sec_proactive_execution, hint: labels.proactive_execution_hint, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        Toggle,
        {
          label: labels.proactive_speaker_notes,
          desc: labels.proactive_speaker_notes_desc,
          checked: Boolean(draft.proactive_speaker_notes),
          disabled: busy,
          onChange: (value) => update({ proactive_speaker_notes: value })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        Toggle,
        {
          label: labels.proactive_custom_animations,
          desc: labels.proactive_custom_animations_desc,
          checked: Boolean(draft.proactive_custom_animations),
          disabled: busy,
          onChange: (value) => update({ proactive_custom_animations: value })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        Toggle,
        {
          label: labels.proactive_narration_audio,
          desc: labels.proactive_narration_audio_desc,
          checked: Boolean(draft.proactive_narration_audio),
          disabled: busy,
          onChange: (value) => update({ proactive_narration_audio: value })
        }
      )
    ] }),
    model.template_application?.visible ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Section, { title: labels.sec_template_application, hint: labels.template_application_hint, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      "textarea",
      {
        id: "ppt-master-dsh-template-application",
        className: "ppt-master-dsh-ta",
        rows: 3,
        value: draft.template_application ?? "",
        placeholder: labels.placeholder_template_application,
        onChange: (event) => update({ template_application: event.target.value })
      }
    ) }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Notice, { children: t.advancedHint })
  ] });
}

// src/PreviewCard.jsx
var import_jsx_runtime4 = require("react/jsx-runtime");
function useSvgUrl(svg) {
  const [url, setUrl] = React.useState(null);
  React.useEffect(() => {
    if (!svg) {
      setUrl(null);
      return void 0;
    }
    const objectUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [svg]);
  return url;
}
var IDLE_SNAPSHOT = { countdown: void 0, waitState: "counting", closed: false };
var subscribeNoop = () => () => {
};
function useCardSnapshot(pending) {
  const subscribe = pending?.subscribe ?? subscribeNoop;
  const getSnapshot = pending?.getSnapshot ?? (() => IDLE_SNAPSHOT);
  return React.useSyncExternalStore(subscribe, getSnapshot, () => IDLE_SNAPSHOT);
}
function PreviewCard({ detail, pending, question }) {
  const t = strings(detail.lang);
  const preview = detail.preview || {};
  const slides = preview.slides || [];
  const failed = preview.failed || [];
  const [selected, setSelected] = React.useState(0);
  const [requests, setRequests] = React.useState([]);
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState(null);
  const current = slides[Math.min(selected, slides.length - 1)];
  const url = useSvgUrl(current?.svg);
  const sessionId = detail.session?.id;
  const snapshot = useCardSnapshot(pending);
  const countdown = snapshot?.countdown;
  const held = countdown !== void 0 && snapshot.waitState !== "counting" && snapshot.waitState !== "continued";
  async function send(fields) {
    setBusy(true);
    setFailure(null);
    try {
      await answer(pending, question, envelope(detail, fields));
    } catch (error) {
      setFailure(error?.message || t.failedToSend);
      setBusy(false);
    }
  }
  function open(relative) {
    const address = resourceAddress(sessionId, relative);
    if (!address || !openResource(address)) setFailure(t.failedToOpen);
  }
  function updateRequest(index, patch) {
    setRequests((previous) => previous.map((item, position) => position === index ? { ...item, ...patch } : item));
  }
  const engage = () => pending?.engage?.();
  const takeTime = () => pending?.takeTime?.();
  const fileOf = (index) => slides.find((slide, position) => (slide.index ?? position + 1) === index)?.file ?? null;
  const warnings = slides.flatMap((slide, position) => (slide.warnings || []).map((warning) => ({
    position,
    text: [warning.icon ? `icon ${warning.icon}` : "", warning.image ? `image ${warning.image}` : "", warning.reason].filter(Boolean).join(": ")
  })));
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ppt-master-dsh", lang: detail.lang, "data-ppt-master-dsh-view": "preview", children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("style", { children: CSS }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("header", { className: "ppt-master-dsh-h", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h2", { children: t.title }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { children: [
          detail.projectName,
          " \xB7 ",
          format(t.pageOf, { total: preview.total ?? slides.length }),
          countdown !== void 0 ? ` \xB7 ${held ? t.pausedHint : format(t.countdownHint, { seconds: Math.ceil(countdown.remainingMs / 1e3) })}` : preview.budget_s ? ` \xB7 ${format(t.budgetHint, { seconds: preview.budget_s })}` : ""
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ppt-master-dsh-row", children: [
        countdown !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Button, { small: true, disabled: busy, onClick: takeTime, children: t.takeTime }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Button, { onClick: () => send({ action: "later" }), disabled: busy, children: t.later })
      ] })
    ] }),
    failure ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Notice, { tone: "error", children: failure }) : null,
    slides.length ? null : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Notice, { tone: "warn", children: t.nothingToShow }),
    failed.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Notice, { tone: "warn", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { children: t.failedSlides }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("ul", { children: failed.map((slide) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("li", { children: [
        slide.file,
        " \u2014 ",
        slide.error
      ] }, slide.file)) })
    ] }) : null,
    slides.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ppt-master-dsh-film", role: "list", children: slides.map((slide, position) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "button",
        {
          type: "button",
          role: "listitem",
          className: "ppt-master-dsh-thumb",
          "aria-pressed": position === Math.min(selected, slides.length - 1),
          "aria-label": format(t.page, { index: slide.index ?? position + 1 }),
          "data-ppt-master-dsh-slide": slide.file,
          onClick: () => setSelected(position),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SlideImage, { svg: slide.svg }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: format(t.page, { index: slide.index ?? position + 1 }) })
          ]
        },
        slide.file
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ppt-master-dsh-stage", "data-ppt-master-dsh-stage-current": current.file, children: [
        current.omitted ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Notice, { tone: "warn", children: t.omittedNote }) : null,
        url ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("img", { src: url, alt: format(t.page, { index: current.index ?? selected + 1 }) }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "ppt-master-dsh-mono", children: t.loading }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ppt-master-dsh-row", children: [
          current.openable ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Button, { disabled: busy, onClick: () => open(current.openable), children: t.openSidebar }) : null,
          preview.delivered?.openable ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Button, { primary: true, disabled: busy, onClick: () => open(preview.delivered.openable), children: t.openDelivered }) : null
        ] })
      ] })
    ] }) : null,
    warnings.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Notice, { tone: "warn", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { children: t.warnings }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("ul", { children: warnings.map((warning, position) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("li", { children: [
        format(t.page, { index: slides[warning.position]?.index ?? warning.position + 1 }),
        ": ",
        warning.text
      ] }, `${warning.position}-${position}`)) })
    ] }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "ppt-master-dsh-sec", "data-ppt-master-dsh-requests": true, children: [
      requests.map((request, index) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ppt-master-dsh-req", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
          "select",
          {
            "aria-label": t.requestTarget,
            value: request.index ?? "",
            disabled: busy,
            onFocus: engage,
            onChange: (event) => updateRequest(index, {
              index: event.target.value === "" ? null : Number(event.target.value)
            }),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "", children: t.wholeDeck }),
              slides.map((slide, position) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: slide.index ?? position + 1, children: format(t.page, { index: slide.index ?? position + 1 }) }, slide.file))
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "textarea",
          {
            className: "ppt-master-dsh-ta",
            rows: 2,
            placeholder: t.requestPlaceholder,
            value: request.text,
            disabled: busy,
            onFocus: engage,
            onChange: (event) => updateRequest(index, { text: event.target.value })
          }
        )
      ] }, index)),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Button, { small: true, disabled: busy, onClick: () => setRequests((previous) => [...previous, { index: null, text: "" }]), children: t.addRequest })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("footer", { className: "ppt-master-dsh-foot", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "ppt-master-dsh-spacer" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Button, { onClick: () => send({ action: "later" }), disabled: busy, children: t.later }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        Button,
        {
          disabled: busy || !requests.some((request) => request.text.trim()),
          onClick: () => send({
            action: "revise",
            requests: requests.filter((request) => request.text.trim()).map((request) => ({
              index: request.index,
              file: request.index == null ? null : fileOf(request.index),
              text: request.text.trim()
            }))
          }),
          children: busy ? t.sending : t.revise
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Button, { primary: true, disabled: busy || (preview.more ? requests.some((item) => item.text.trim()) : !slides.length || failed.length > 0), onClick: () => send({ action: preview.more ? "next" : "approve" }), "data-ppt-master-dsh-approve": true, children: busy ? t.sending : preview.more ? t.next : t.approve })
    ] })
  ] });
}
function SlideImage({ svg }) {
  const url = useSvgUrl(svg);
  return url ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("img", { src: url, alt: "", loading: "lazy" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "ppt-master-dsh-ph", style: { aspectRatio: "16/10" } });
}

// src/index.js
var inject = ["slots", "sidebarRight"];
function apply(ctx) {
  bindSidebar(ctx.sidebarRight);
  ctx.slots.inject("conversation.composer", () => ctx.slots.register(
    {
      name: "conversation.composer",
      // After the stock composer and db-ppt's gallery, both of which decline
      // our question ids; the first non-null selection wins.
      priority: -90,
      select: ({ pendingInteraction }) => parseDetail(pendingInteraction) ? pendingInteraction : null
    },
    (props) => {
      const pending = props.matched;
      const question = pending.questions[0];
      const detail = JSON.parse(question.detail);
      const card = detail.view === "preview" ? PreviewCard : ConfirmCard;
      return React.createElement(card, { key: question.id, detail, pending, question });
    }
  ));
}

    return { inject: module.exports.inject, apply: module.exports.apply };
  },
});

