
window.__ModuleLoader__.load({
  id: "ppt-master-dsh",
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
async function openResource(address) {
  if (!sidebarRight || !address) return { ok: false, reason: "unavailable" };
  try {
    const result = sidebarRight.openResource(address);
    if (result && typeof result.then === "function") await result;
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: reasonOf(error) };
  }
}
function reasonOf(error) {
  const message = error?.message ? String(error.message) : String(error);
  return message.replace(/^sidebarRight:\s*/, "") || "unknown";
}

// lib/confirmModel.js
function stage1Initial(model) {
  const template = model.template || {};
  const preselected = [...template.preselected_keys || []];
  return {
    prose: Object.fromEntries((model.prose || []).map((field) => [field.key, field.value ?? ""])),
    canvas: model.canvas?.value ?? "",
    template: {
      mode: template.mode ?? "free_design",
      selection_keys: preselected,
      labels: Object.fromEntries(preselected.map((key) => [
        key,
        template.explicit?.find((item) => item.key === key)?.label || key.split(":").at(-1)
      ]))
    }
  };
}
function stage2Initial(model) {
  const production = model.production || {};
  return {
    ...model.design_version >= 3 ? { palette_source: "" } : {},
    ...model.design_version >= 2 ? {
      review_image_notes: false,
      visual_style_override: "",
      rendering_override: "",
      ai_requirement: "allowed",
      required_assets: [],
      image_notes_origin: "recommended"
    } : {},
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
function effectivePaletteSource(model, draft) {
  if (!draft.visual_style_override || !draft.palette_source) return "";
  return model.directions.candidates[draft.direction]?.keep_palette ? "direction" : draft.palette_source;
}
function stageInitial(stage, model) {
  return stage === 1 ? stage1Initial(model) : stage2Initial(model);
}
var same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function editedKeys(fields, baseline) {
  const out = [];
  for (const [key, value] of Object.entries(fields || {})) {
    if (key === "prose") {
      for (const [name, text] of Object.entries(value || {})) {
        if (!same(text, baseline?.prose?.[name])) out.push(`prose.${name}`);
      }
      continue;
    }
    if (!same(value, baseline?.[key])) out.push(key);
  }
  return out;
}

// src/draft.js
var memory = /* @__PURE__ */ new Map();
var PREFIX2 = "ppt-master-dsh:draft:v1:";
var MAX_BYTES = 256 * 1024;
var MAX_AGE_MS = 30 * 24 * 3600 * 1e3;
function storage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}
var draftKey = (detail) => `${detail.session?.id}|${detail.project}|${detail.view}|${detail.stage ?? ""}|${detail.revision ?? ""}`;
var previewDraftKey = (detail, purpose, pages) => draftKey({
  ...detail,
  view: "preview",
  stage: purpose,
  revision: pages.join(",")
});
function readDraft(key) {
  if (memory.has(key)) return memory.get(key);
  const store2 = storage();
  if (!store2) return null;
  try {
    const raw = store2.getItem(PREFIX2 + key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || typeof entry.draft !== "object" || !entry.draft || Date.now() - Number(entry.at) > MAX_AGE_MS) {
      store2.removeItem(PREFIX2 + key);
      return null;
    }
    memory.set(key, entry.draft);
    return entry.draft;
  } catch {
    return null;
  }
}
function writeDraft(key, draft) {
  memory.set(key, draft);
  const store2 = storage();
  if (!store2) return;
  try {
    const raw = JSON.stringify({ at: Date.now(), draft });
    if (raw.length > MAX_BYTES) {
      store2.removeItem(PREFIX2 + key);
      return;
    }
    store2.setItem(PREFIX2 + key, raw);
  } catch {
  }
}
function clearDraft(key) {
  memory.delete(key);
  const store2 = storage();
  if (!store2) return;
  try {
    store2.removeItem(PREFIX2 + key);
  } catch {
  }
}

// src/i18n.js
var STRINGS = {
  zh: {
    basisTitle: "\u9009\u62E9\u8BBE\u8BA1\u57FA\u7840",
    editBasis: "\u66F4\u6539\u8BBE\u8BA1\u57FA\u7840",
    freeBasis: "\u81EA\u7531\u8BBE\u8BA1",
    useFree: "\u91C7\u7528\u81EA\u7531\u8BBE\u8BA1",
    browseBasis: "\u6D4F\u89C8{name}\uFF08{count}\uFF09",
    freeReplaces: "\u91C7\u7528\u540E\u5C06\u79FB\u9664\u8349\u7A3F\u4E2D\u7684 {count} \u4E2A\u6A21\u677F\u3002",
    backBrief: "\u8FD4\u56DE\u9700\u6C42",
    catalogTitle: "\u9009\u62E9\u6A21\u677F",
    previewTemplate: "\u6A21\u677F\u9884\u89C8",
    chooseTemplate: "\u9009\u7528\u6B64\u6A21\u677F",
    previousTemplate: "\u9009\u7528\u540E\u5C06\u66FF\u6362\u540C\u7C7B\u7684{name}\u3002",
    currentDraft: "\u5F53\u524D\u9700\u6C42\u8349\u7A3F",
    backResults: "\u8FD4\u56DE\u7ED3\u679C",
    basisDescriptions: {
      free: "\u6839\u636E\u5185\u5BB9\u8BBE\u8BA1\u6BCF\u4E00\u9875\uFF0C\u7A0D\u540E\u53EF\u5355\u72EC\u9009\u62E9\u6574\u7A3F\u98CE\u683C\u3002",
      brand: "\u6CBF\u7528\u54C1\u724C\u914D\u8272\u3001\u5B57\u4F53\u548C\u6807\u8BC6\uFF0C\u53EF\u642D\u914D\u9875\u9762\u7248\u5F0F\u3002",
      style: "\u590D\u7528\u5DF2\u6709\u5DE5\u4F5C\u533A\u7684\u89C6\u89C9\u89C4\u8303\uFF0C\u4FDD\u6301\u7CFB\u5217\u6F14\u793A\u7684\u4E00\u81F4\u6027\u3002",
      layout: "\u6CBF\u7528\u9875\u9762\u7ED3\u6784\uFF0C\u7EC4\u7EC7\u6807\u9898\u3001\u6B63\u6587\u3001\u56FE\u7247\u4E0E\u6570\u636E\u3002",
      deck: "\u53C2\u8003\u4E00\u6574\u5957\u6F14\u793A\uFF0C\u8BA9\u5C01\u9762\u3001\u5185\u9875\u548C\u6536\u5C3E\u4FDD\u6301\u4E00\u81F4\u3002"
    },
    styleSample: "\u98CE\u683C\u6837\u5F20",
    coverPage: "\u5C01\u9762",
    bodyPage: "\u6B63\u6587",
    samplePalette: "\u6837\u5F20\u914D\u8272",
    keepPalette: "\u4FDD\u7559\u65B9\u6848\u914D\u8272",
    deckStyle: "\u6574\u7A3F\u89C6\u89C9\u98CE\u683C",
    matchIllustration: "\u914D\u56FE\u4E5F\u7528\u8FD9\u4E2A\u98CE\u683C",
    collapseStyles: "\u6536\u8D77\u56FE\u5E93",
    allStyles: "\u5168\u90E8\u98CE\u683C",
    followDirection: "\u8DDF\u968F\u65B9\u6848",
    aiPictures: "AI\u914D\u56FE",
    assetStates: { "Pending": "\u5F85\u751F\u6210", "Claimed": "\u5DF2\u8BA4\u9886", "Generated": "\u6587\u4EF6\u5C31\u7EEA", "Placed": "\u5DF2\u7F6E\u5165", "Failed": "\u5931\u8D25", "Missing": "\u7F3A\u5C11\u6587\u4EF6" },
    confirmImageNotes: "\u5DF2\u6838\u5BF9\u914D\u56FE\u8981\u6C42",
    noAi: "\u4E0D\u4F7F\u7528AI\u56FE\u7247",
    optionalAi: "\u6309\u9700\u4F7F\u7528",
    requiredAi: "\u751F\u6210\u5E76\u4F7F\u7528",
    coverImage: "\u5C01\u9762\u6982\u5FF5\u56FE",
    targetPage: "\u76EE\u6807\u9875",
    imagePurpose: "\u7528\u9014",
    removeAsset: "\u79FB\u9664",
    addAsset: "\u6DFB\u52A0\u914D\u56FE",
    rendering: "\u63D2\u753B\u753B\u6CD5",
    allTemplates: "\u6D4F\u89C8\u5168\u90E8\u6A21\u677F",
    // preview chrome
    countdownHint: "\u7EA6 {seconds} \u79D2\u540E\u81EA\u52A8\u7EE7\u7EED",
    pausedHint: "\u5012\u8BA1\u65F6\u5DF2\u6682\u505C\uFF0C\u6162\u6162\u6539",
    takeTime: "\u4E0D\u518D\u81EA\u52A8\u7EE7\u7EED",
    omittedNote: "\u8FD9\u4E00\u9875\u7684\u9884\u89C8\u592A\u5927\uFF0C\u6CA1\u6709\u5185\u5D4C\u5230\u5361\u7247\u91CC\u3002\u70B9\u201C\u5728\u4FA7\u680F\u67E5\u770B\u8FD9\u9875 SVG\u201D\u67E5\u770B\u5B8C\u6574\u9875\u9762\u3002",
    allKinds: "\u5168\u90E8",
    title: "\u9884\u89C8\u6F14\u793A\u9875\u9762",
    nothingToShow: "\u6CA1\u6709\u53EF\u663E\u793A\u7684\u9875\u9762\u3002",
    failedToOpen: "\u6CA1\u6709\u6253\u5F00\u6210\u529F\u3002",
    retry: "\u91CD\u8BD5",
    fileAt: "\u6587\u4EF6\u4F4D\u7F6E\uFF1A{path}",
    opening: "\u6B63\u5728\u6253\u5F00\u2026",
    requestTarget: "\u4FEE\u6539\u5BF9\u8C61",
    later: "\u7A0D\u540E\u7EE7\u7EED",
    back: "\u8FD4\u56DE",
    pageOf: "\u5171 {total} \u9875",
    page: "\u7B2C {index} \u9875",
    openSidebar: "\u5728\u4FA7\u680F\u67E5\u770B\u8FD9\u9875 SVG",
    openDelivered: "\u6253\u5F00\u6210\u7A3F",
    approve: "\u6CA1\u6709\u95EE\u9898\uFF0C\u7EE7\u7EED",
    revise: "\u63D0\u4EA4\u4FEE\u6539\u8981\u6C42",
    addRequest: "\u6DFB\u52A0\u4E00\u6761\u4FEE\u6539",
    requestPlaceholder: "\u8981\u600E\u4E48\u6539\uFF0C\u4F8B\u5982\uFF1A\u6807\u9898\u592A\u957F\uFF0C\u6539\u6210\u201C\u4E09\u5B63\u5EA6\u98CE\u9669\u201D",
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
    loading: "\u6B63\u5728\u52A0\u8F7D\u9884\u89C8\u2026",
    // one contract for pausing, skipping, reviewing and delivering
    purposeStage: "\u9636\u6BB5\u9884\u89C8",
    purposeFinal: "\u6574\u7A3F\u7EC8\u5BA1",
    purposeDelivered: "\u6210\u7A3F\u67E5\u770B",
    titleFinal: "\u5BA1\u9605\u6574\u4EFD\u6F14\u793A\u7A3F",
    titleDelivered: "\u6210\u7A3F\u5DF2\u5BFC\u51FA",
    continueStage: "\u7EE7\u7EED\u5236\u4F5C",
    continueStageHint: "\u8DF3\u8FC7\u672C\u8F6E\u9884\u89C8\uFF0C\u76F4\u63A5\u7EE7\u7EED\u5236\u4F5C\u3002",
    approveFinal: "\u6279\u51C6\u6574\u7A3F\u5E76\u5BFC\u51FA",
    approveFinalHint: "\u6279\u51C6\u540E\u4F1A\u5BFC\u51FA\u6574\u4EFD\u6F14\u793A\u7A3F\u3002",
    nextBatch: "\u4E0B\u4E00\u6279",
    saveLater: "\u4FDD\u5B58\u5E76\u7A0D\u540E\u7EE7\u7EED",
    leaveNoSave: "\u4E0D\u4FDD\u5B58\uFF0C\u7A0D\u540E\u7EE7\u7EED",
    sendingRevise: "\u6B63\u5728\u63D0\u4EA4\u4FEE\u6539\u2026",
    sendingSave: "\u6B63\u5728\u4FDD\u5B58\u8349\u7A3F\u2026",
    sendingSubmit: "\u6B63\u5728\u63D0\u4EA4\u2026",
    pageOfBatch: "\u7B2C {from}\u2013{to} \u9875\uFF0C\u5171 {total} \u9875",
    pendingCount: "{count} \u6761\u4FEE\u6539\u5F85\u63D0\u4EA4",
    resolveFirst: "\u5148\u63D0\u4EA4\u6216\u5220\u9664\u4FEE\u6539\u610F\u89C1\uFF0C\u624D\u80FD\u6279\u51C6\u6216\u7FFB\u5230\u4E0B\u4E00\u6279\u3002",
    batchNote: "\u6700\u540E\u4E00\u6279\u5BA1\u5B8C\u624D\u80FD\u6279\u51C6\u6574\u7A3F\u3002",
    addForPage: "\u4FEE\u6539\u7B2C {index} \u9875",
    removeRequest: "\u5220\u9664\u8FD9\u6761\u4FEE\u6539",
    requestTextLabel: "\u4FEE\u6539\u8981\u6C42",
    requestTextFor: "\u7B2C {index} \u9875\u7684\u4FEE\u6539\u8981\u6C42",
    requestTextWhole: "\u6574\u4EFD\u7A3F\u5B50\u7684\u4FEE\u6539\u8981\u6C42",
    requestGroupFor: "\u7B2C {index} \u9875\u7684\u4FEE\u6539",
    requestGroupWhole: "\u6574\u4EFD\u7A3F\u5B50\u7684\u4FEE\u6539",
    requestsLabel: "\u4FEE\u6539\u610F\u89C1",
    thumbsLabel: "\u9875\u9762",
    stageLabel: "\u7B2C {index} \u9875\u9884\u89C8",
    restored: "\u5DF2\u6062\u590D\u4E0A\u6B21\u672A\u63D0\u4EA4\u7684 {count} \u6761\u4FEE\u6539\u3002",
    checkChanges: "\u6838\u5BF9\u53D8\u66F4",
    pageChanged: "\u8FD9\u4E9B\u9875\u9762\u5728\u4FDD\u5B58\u8349\u7A3F\u540E\u6709\u6539\u52A8\uFF0C\u5BF9\u5E94\u7684\u4FEE\u6539\u8BF7\u6838\u5BF9\u540E\u518D\u63D0\u4EA4\uFF1A",
    pageRemoved: "\u5DF2\u4E0D\u5B58\u5728\uFF1A",
    checkTag: "\u8BF7\u6838\u5BF9",
    errorTitle: "\u6CA1\u6709\u5B8C\u6210",
    openPptx: "\u6253\u5F00 PPTX \u6210\u7A3F",
    previewSource: "\u5361\u5185\u663E\u793A\u7684\u662F SVG \u9875\u9762\uFF0C\u4E0E\u6210\u7A3F PPTX \u7684\u6392\u7248\u53EF\u80FD\u6709\u7EC6\u5FAE\u5DEE\u5F02\u3002",
    pagesInDeck: "\u6210\u7A3F\u5171 {total} \u9875\u3002",
    feedback: "\u53CD\u9988\u95EE\u9898",
    endView: "\u7ED3\u675F\u67E5\u770B",
    feedbackHint: "\u5199\u4E0B\u8981\u6539\u7684\u5730\u65B9\uFF0C\u4F1A\u5F00\u59CB\u65B0\u4E00\u8F6E\u4FEE\u8BA2\u3002",
    fixPage: "\u8BF7\u4FEE\u590D\u7B2C {index} \u9875",
    fixRequest: "\u8FD9\u4E00\u9875\u65E0\u6CD5\u9884\u89C8\uFF08{error}\uFF09\uFF0C\u8BF7\u4FEE\u590D\u540E\u518D\u5BA1\u3002",
    brokenPages: "\u8FD9\u4E9B\u9875\u9762\u65E0\u6CD5\u663E\u793A\uFF0C\u4FEE\u597D\u540E\u624D\u80FD\u6279\u51C6\u6574\u7A3F\uFF1A",
    // confirmation chrome
    stage1Question: "\u8FD9\u4EFD\u7A3F\u8981\u8FBE\u6210\u4EC0\u4E48\u76EE\u6807\uFF1F",
    stage2Question: "\u7528\u4EC0\u4E48\u65B9\u5F0F\u5448\u73B0\uFF1F",
    confirmStage1: "\u786E\u8BA4\u9700\u6C42\u4E0E\u6A21\u677F",
    confirmStage2: "\u786E\u8BA4\u65B9\u6848\u5E76\u5F00\u59CB\u5236\u4F5C",
    confirmStage2Split: "\u786E\u8BA4\u65B9\u6848\u5E76\u5F00\u59CB\u89C4\u5212",
    goalSection: "\u6C9F\u901A\u76EE\u6807",
    moreSettings: "\u8865\u5145\u8BBE\u7F6E",
    moreSettingsHint: "\u6210\u529F\u6761\u4EF6\u3001\u4F7F\u7528\u573A\u666F\u3001\u540E\u7EED\u7528\u9014\u548C\u753B\u5E03",
    productionOptions: "\u5236\u4F5C\u9009\u9879",
    productionOptionsHint: "\u56FE\u7247\u6765\u6E90\u3001\u5236\u4F5C\u65B9\u5F0F\u3001\u89C4\u8303\u6DF1\u5EA6\u3001\u5907\u6CE8\u3001\u52A8\u753B\u548C\u65C1\u767D",
    templateTitle: "\u6A21\u677F",
    freeDesignSummary: "\u81EA\u7531\u8BBE\u8BA1\uFF0C\u4E0D\u5957\u7528\u6A21\u677F",
    templateSelectedSummary: "\u5DF2\u9009 {count} \u9879\u6A21\u677F",
    templateRequiredHere: "\u8BF7\u81F3\u5C11\u9009\u62E9\u4E00\u9879\u6A21\u677F\uFF0C\u6216\u6539\u7528\u81EA\u7531\u8BBE\u8BA1\u3002",
    restoredDraft: "\u5DF2\u6062\u590D\u4F60\u4E0A\u6B21\u586B\u5199\u7684\u5185\u5BB9\u3002",
    recommendationChanged: "\u63A8\u8350\u5728\u4F60\u4FDD\u5B58\u8349\u7A3F\u540E\u6709\u66F4\u65B0\uFF1A",
    conflictsHint: "\u4F60\u6539\u8FC7\u7684\u8FD9\u4E9B\u5B57\u6BB5\uFF0C\u63A8\u8350\u503C\u4E5F\u53D8\u4E86\uFF0C\u8BF7\u6838\u5BF9\uFF1A",
    unchangedHint: "\u6CA1\u6709\u6539\u52A8\u7684\u5B57\u6BB5\u5DF2\u6CBF\u7528\u65B0\u7684\u63A8\u8350\u503C\u3002",
    editedCount: "\u5DF2\u4FEE\u6539 {count} \u9879",
    recommendKept: "\u6CBF\u7528\u63A8\u8350\uFF0C\u53EF\u76F4\u63A5\u786E\u8BA4",
    directionsHint: "\u63A8\u8350\u7684\u65B9\u6848\u5DF2\u9ED8\u8BA4\u9009\u4E2D\u3002\u70B9\u9009\u5176\u4ED6\u65B9\u6848\u53EA\u6539\u53D8\u8FD9\u4E00\u9879\uFF0C\u5176\u4ED6\u8BBE\u7F6E\u4E0D\u53D8\u3002",
    layoutSample: "\u7248\u5F0F\u793A\u610F",
    splitNote: "\u5206\u6BB5\u5236\u4F5C\u4F1A\u5148\u5B8C\u6210\u89C4\u5212\uFF0C\u518D\u9010\u6BB5\u5236\u4F5C\u9875\u9762\u3002",
    sampleTitle: "\u4E09\u5B63\u5EA6\u4E1A\u52A1\u590D\u76D8",
    sampleSubtitle: "\u8FDB\u5C55\u3001\u98CE\u9669\u4E0E\u4E0B\u4E00\u6B65",
    samplePoints: ["\u6536\u5165\u540C\u6BD4\u589E\u957F 12%", "\u4E24\u4E2A\u91CD\u70B9\u9879\u76EE\u6309\u671F\u4EA4\u4ED8", "\u4E0B\u4E00\u9636\u6BB5\u805A\u7126\u65B9\u6848 B"],
    kindBrand: "\u54C1\u724C\u89C4\u8303",
    kindStyle: "\u98CE\u683C\u6A21\u677F",
    kindLayout: "\u9875\u9762\u7248\u5F0F",
    kindDeck: "\u6574\u5957\u6A21\u677F",
    kindLabel: "\u5206\u7C7B",
    useSelected: "\u4F7F\u7528\u6240\u9009\u6A21\u677F",
    cancel: "\u53D6\u6D88",
    clearSearch: "\u6E05\u9664\u641C\u7D22",
    selectedName: "\u5DF2\u9009\uFF1A{name}",
    noSelection: "\u8FD8\u6CA1\u6709\u9009\u62E9\u6A21\u677F",
    emptyWithQuery: "\u6CA1\u6709\u5339\u914D\u201C{query}\u201D\u7684\u6A21\u677F",
    directionsLabel: "\u8BBE\u8BA1\u65B9\u6848",
    settingsLabel: "\u8BBE\u7F6E",
    errorTitleConfirm: "\u6CA1\u6709\u63D0\u4EA4",
    fieldAudience: "\u53D7\u4F17",
    fieldIntent: "\u76EE\u6807",
    fieldOutcome: "\u6210\u529F\u6761\u4EF6",
    fieldCore: "\u6838\u5FC3\u7ED3\u8BBA",
    fieldContext: "\u4F7F\u7528\u573A\u666F",
    fieldAfterlife: "\u540E\u7EED\u7528\u9014",
    fieldDivergence: "\u5DEE\u5F02\u5316\u5185\u5BB9",
    fieldCanvas: "\u753B\u5E03",
    fieldTemplate: "\u6A21\u677F",
    fieldDirection: "\u8BBE\u8BA1\u65B9\u6848",
    fieldPages: "\u9875\u6570",
    fieldPurpose: "\u9605\u8BFB\u6A21\u5F0F",
    fieldImages: "\u56FE\u7247\u6765\u6E90",
    fieldImageNotes: "\u56FE\u7247\u8BF4\u660E",
    fieldAiPath: "AI \u751F\u6210\u8DEF\u5F84",
    fieldMode: "\u5236\u4F5C\u65B9\u5F0F",
    fieldRefine: "\u89C4\u5212\u7EC6\u5316",
    fieldDepth: "\u89C4\u8303\u6DF1\u5EA6",
    fieldNotes: "\u6F14\u8BB2\u5907\u6CE8",
    fieldAnimations: "\u81EA\u5B9A\u4E49\u52A8\u753B",
    fieldNarration: "\u65C1\u767D\u97F3\u9891",
    fieldApplication: "\u6A21\u677F\u5957\u7528\u8BF4\u660E"
  },
  "zh-TW": {
    basisTitle: "\u9078\u64C7\u8A2D\u8A08\u57FA\u790E",
    editBasis: "\u66F4\u6539\u8A2D\u8A08\u57FA\u790E",
    freeBasis: "\u81EA\u7531\u8A2D\u8A08",
    useFree: "\u63A1\u7528\u81EA\u7531\u8A2D\u8A08",
    browseBasis: "\u700F\u89BD{name}\uFF08{count}\uFF09",
    freeReplaces: "\u63A1\u7528\u5F8C\u5C07\u79FB\u9664\u8349\u7A3F\u4E2D\u7684 {count} \u500B\u7BC4\u672C\u3002",
    backBrief: "\u8FD4\u56DE\u9700\u6C42",
    catalogTitle: "\u9078\u64C7\u7BC4\u672C",
    previewTemplate: "\u7BC4\u672C\u9810\u89BD",
    chooseTemplate: "\u9078\u7528\u6B64\u7BC4\u672C",
    previousTemplate: "\u9078\u7528\u5F8C\u5C07\u53D6\u4EE3\u540C\u985E\u7684{name}\u3002",
    currentDraft: "\u76EE\u524D\u9700\u6C42\u8349\u7A3F",
    backResults: "\u8FD4\u56DE\u7D50\u679C",
    basisDescriptions: {
      free: "\u6839\u64DA\u5167\u5BB9\u8A2D\u8A08\u6BCF\u4E00\u9801\uFF0C\u7A0D\u5F8C\u53EF\u7368\u7ACB\u9078\u64C7\u6574\u7A3F\u98A8\u683C\u3002",
      brand: "\u6CBF\u7528\u54C1\u724C\u914D\u8272\u3001\u5B57\u578B\u8207\u8B58\u5225\uFF0C\u53EF\u642D\u914D\u9801\u9762\u7248\u5F0F\u3002",
      style: "\u6CBF\u7528\u5DE5\u4F5C\u5340\u7684\u8996\u89BA\u898F\u7BC4\uFF0C\u4FDD\u6301\u7CFB\u5217\u7C21\u5831\u7684\u4E00\u81F4\u6027\u3002",
      layout: "\u6CBF\u7528\u9801\u9762\u7D50\u69CB\uFF0C\u7D44\u7E54\u6A19\u984C\u3001\u5167\u6587\u3001\u5716\u7247\u8207\u6578\u64DA\u3002",
      deck: "\u53C3\u8003\u5B8C\u6574\u7C21\u5831\uFF0C\u8B93\u5C01\u9762\u3001\u5167\u9801\u8207\u7D50\u5C3E\u4FDD\u6301\u4E00\u81F4\u3002"
    },
    styleSample: "\u98A8\u683C\u6A23\u5F35",
    coverPage: "\u5C01\u9762",
    bodyPage: "\u6B63\u6587",
    samplePalette: "\u6A23\u5F35\u914D\u8272",
    keepPalette: "\u4FDD\u7559\u65B9\u6848\u914D\u8272",
    deckStyle: "\u6574\u7A3F\u8996\u89BA\u98A8\u683C",
    matchIllustration: "\u914D\u5716\u4E5F\u7528\u9019\u500B\u98A8\u683C",
    collapseStyles: "\u6536\u8D77\u5716\u5EAB",
    allStyles: "\u5168\u90E8\u98A8\u683C",
    followDirection: "\u8DDF\u96A8\u65B9\u6848",
    aiPictures: "AI\u914D\u5716",
    assetStates: { "Pending": "\u5F85\u751F\u6210", "Claimed": "\u5DF2\u8A8D\u9818", "Generated": "\u6A94\u6848\u5C31\u7DD2", "Placed": "\u5DF2\u7F6E\u5165", "Failed": "\u5931\u6557", "Missing": "\u7F3A\u5C11\u6A94\u6848" },
    confirmImageNotes: "\u5DF2\u6838\u5C0D\u914D\u5716\u8981\u6C42",
    noAi: "\u4E0D\u4F7F\u7528AI\u5716\u7247",
    optionalAi: "\u6309\u9700\u4F7F\u7528",
    requiredAi: "\u751F\u6210\u4E26\u4F7F\u7528",
    coverImage: "\u5C01\u9762\u6982\u5FF5\u5716",
    targetPage: "\u76EE\u6A19\u9801",
    imagePurpose: "\u7528\u9014",
    removeAsset: "\u79FB\u9664",
    addAsset: "\u65B0\u589E\u914D\u5716",
    rendering: "\u63D2\u756B\u756B\u6CD5",
    allTemplates: "\u700F\u89BD\u5168\u90E8\u7BC4\u672C",
    countdownHint: "\u7D04 {seconds} \u79D2\u5F8C\u81EA\u52D5\u7E7C\u7E8C",
    pausedHint: "\u5012\u6578\u5DF2\u66AB\u505C\uFF0C\u6162\u6162\u6539",
    takeTime: "\u4E0D\u518D\u81EA\u52D5\u7E7C\u7E8C",
    omittedNote: "\u9019\u4E00\u9801\u7684\u9810\u89BD\u592A\u5927\uFF0C\u672A\u5167\u5D4C\u5230\u5361\u7247\u88E1\u3002\u9EDE\u300C\u5728\u5074\u6B04\u67E5\u770B\u9019\u9801 SVG\u300D\u67E5\u770B\u5B8C\u6574\u9801\u9762\u3002",
    allKinds: "\u5168\u90E8",
    title: "\u9810\u89BD\u7C21\u5831\u9801\u9762",
    nothingToShow: "\u6C92\u6709\u53EF\u986F\u793A\u7684\u9801\u9762\u3002",
    failedToOpen: "\u6C92\u6709\u958B\u555F\u6210\u529F\u3002",
    retry: "\u91CD\u8A66",
    fileAt: "\u6A94\u6848\u4F4D\u7F6E\uFF1A{path}",
    opening: "\u6B63\u5728\u958B\u555F\u2026",
    requestTarget: "\u4FEE\u6539\u5C0D\u8C61",
    later: "\u7A0D\u5F8C\u7E7C\u7E8C",
    back: "\u8FD4\u56DE",
    pageOf: "\u5171 {total} \u9801",
    page: "\u7B2C {index} \u9801",
    openSidebar: "\u5728\u5074\u6B04\u67E5\u770B\u9019\u9801 SVG",
    openDelivered: "\u958B\u555F\u6210\u7A3F",
    approve: "\u6C92\u6709\u554F\u984C\uFF0C\u7E7C\u7E8C",
    revise: "\u9001\u51FA\u4FEE\u6539\u8981\u6C42",
    addRequest: "\u65B0\u589E\u4E00\u689D\u4FEE\u6539",
    requestPlaceholder: "\u8981\u600E\u9EBC\u6539\uFF0C\u4F8B\u5982\uFF1A\u6A19\u984C\u592A\u9577\uFF0C\u6539\u6210\u300C\u7B2C\u4E09\u5B63\u98A8\u96AA\u300D",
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
    sending: "\u9001\u51FA\u4E2D\u2026",
    failedToSend: "\u6C92\u6709\u50B3\u9001\u6210\u529F\uFF0C\u8ACB\u518D\u8A66\u4E00\u6B21\u3002",
    loading: "\u6B63\u5728\u8F09\u5165\u9810\u89BD\u2026",
    purposeStage: "\u968E\u6BB5\u9810\u89BD",
    purposeFinal: "\u6574\u7A3F\u7D42\u5BE9",
    purposeDelivered: "\u6210\u7A3F\u67E5\u770B",
    titleFinal: "\u5BE9\u95B1\u6574\u4EFD\u7C21\u5831",
    titleDelivered: "\u6210\u7A3F\u5DF2\u532F\u51FA",
    continueStage: "\u7E7C\u7E8C\u88FD\u4F5C",
    continueStageHint: "\u8DF3\u904E\u672C\u8F2A\u9810\u89BD\uFF0C\u76F4\u63A5\u7E7C\u7E8C\u88FD\u4F5C\u3002",
    approveFinal: "\u6279\u51C6\u6574\u7A3F\u5E76\u5BFC\u51FA",
    approveFinalHint: "\u6279\u51C6\u5F8C\u6703\u532F\u51FA\u6574\u4EFD\u7C21\u5831\u3002",
    nextBatch: "\u4E0B\u4E00\u6279",
    saveLater: "\u5132\u5B58\u4E26\u7A0D\u5F8C\u7E7C\u7E8C",
    leaveNoSave: "\u4E0D\u5132\u5B58\uFF0C\u7A0D\u5F8C\u7E7C\u7E8C",
    sendingRevise: "\u6B63\u5728\u9001\u51FA\u4FEE\u6539\u2026",
    sendingSave: "\u6B63\u5728\u5132\u5B58\u8349\u7A3F\u2026",
    sendingSubmit: "\u6B63\u5728\u9001\u51FA\u2026",
    pageOfBatch: "\u7B2C {from}\u2013{to} \u9801\uFF0C\u5171 {total} \u9801",
    pendingCount: "{count} \u689D\u4FEE\u6539\u5F85\u9001\u51FA",
    resolveFirst: "\u5148\u9001\u51FA\u6216\u522A\u9664\u4FEE\u6539\u610F\u898B\uFF0C\u624D\u80FD\u6279\u51C6\u6216\u7FFB\u5230\u4E0B\u4E00\u6279\u3002",
    batchNote: "\u6700\u5F8C\u4E00\u6279\u5BE9\u5B8C\u624D\u80FD\u6279\u51C6\u6574\u7A3F\u3002",
    addForPage: "\u4FEE\u6539\u7B2C {index} \u9801",
    removeRequest: "\u522A\u9664\u9019\u689D\u4FEE\u6539",
    requestTextLabel: "\u4FEE\u6539\u8981\u6C42",
    requestTextFor: "\u7B2C {index} \u9801\u7684\u4FEE\u6539\u8981\u6C42",
    requestTextWhole: "\u6574\u4EFD\u7A3F\u5B50\u7684\u4FEE\u6539\u8981\u6C42",
    requestGroupFor: "\u7B2C {index} \u9801\u7684\u4FEE\u6539",
    requestGroupWhole: "\u6574\u4EFD\u7A3F\u5B50\u7684\u4FEE\u6539",
    requestsLabel: "\u4FEE\u6539\u610F\u898B",
    thumbsLabel: "\u9801\u9762",
    stageLabel: "\u7B2C {index} \u9801\u9810\u89BD",
    restored: "\u5DF2\u6062\u5FA9\u4E0A\u6B21\u672A\u9001\u51FA\u7684 {count} \u689D\u4FEE\u6539\u3002",
    checkChanges: "\u6838\u5C0D\u8B8A\u66F4",
    pageChanged: "\u9019\u4E9B\u9801\u9762\u5728\u5132\u5B58\u8349\u7A3F\u5F8C\u6709\u6539\u52D5\uFF0C\u5C0D\u61C9\u7684\u4FEE\u6539\u8ACB\u6838\u5C0D\u5F8C\u518D\u9001\u51FA\uFF1A",
    pageRemoved: "\u5DF2\u4E0D\u5B58\u5728\uFF1A",
    checkTag: "\u8ACB\u6838\u5C0D",
    errorTitle: "\u6C92\u6709\u5B8C\u6210",
    openPptx: "\u958B\u555F PPTX \u6210\u7A3F",
    previewSource: "\u5361\u5167\u986F\u793A\u7684\u662F SVG \u9801\u9762\uFF0C\u8207\u6210\u7A3F PPTX \u7684\u6392\u7248\u53EF\u80FD\u6709\u7D30\u5FAE\u5DEE\u7570\u3002",
    pagesInDeck: "\u6210\u7A3F\u5171 {total} \u9801\u3002",
    feedback: "\u56DE\u994B\u554F\u984C",
    endView: "\u7D50\u675F\u67E5\u770B",
    feedbackHint: "\u5BEB\u4E0B\u8981\u6539\u7684\u5730\u65B9\uFF0C\u6703\u958B\u59CB\u65B0\u4E00\u8F2A\u4FEE\u8A02\u3002",
    fixPage: "\u8ACB\u4FEE\u5FA9\u7B2C {index} \u9801",
    fixRequest: "\u9019\u4E00\u9801\u7121\u6CD5\u9810\u89BD\uFF08{error}\uFF09\uFF0C\u8ACB\u4FEE\u5FA9\u5F8C\u518D\u5BE9\u3002",
    brokenPages: "\u9019\u4E9B\u9801\u9762\u7121\u6CD5\u986F\u793A\uFF0C\u4FEE\u597D\u5F8C\u624D\u80FD\u6279\u51C6\u6574\u7A3F\uFF1A",
    stage1Question: "\u9019\u4EFD\u7A3F\u8981\u9054\u6210\u4EC0\u9EBC\u76EE\u6A19\uFF1F",
    stage2Question: "\u7528\u4EC0\u9EBC\u65B9\u5F0F\u5448\u73FE\uFF1F",
    confirmStage1: "\u78BA\u8A8D\u9700\u6C42\u8207\u7BC4\u672C",
    confirmStage2: "\u78BA\u8A8D\u65B9\u6848\u4E26\u958B\u59CB\u88FD\u4F5C",
    confirmStage2Split: "\u78BA\u8A8D\u65B9\u6848\u4E26\u958B\u59CB\u898F\u5283",
    goalSection: "\u6E9D\u901A\u76EE\u6A19",
    moreSettings: "\u88DC\u5145\u8A2D\u5B9A",
    moreSettingsHint: "\u6210\u529F\u689D\u4EF6\u3001\u4F7F\u7528\u5834\u666F\u3001\u5F8C\u7E8C\u7528\u9014\u548C\u756B\u5E03",
    productionOptions: "\u88FD\u4F5C\u9078\u9805",
    productionOptionsHint: "\u5716\u7247\u4F86\u6E90\u3001\u88FD\u4F5C\u65B9\u5F0F\u3001\u898F\u7BC4\u6DF1\u5EA6\u3001\u5099\u8A3B\u3001\u52D5\u756B\u548C\u65C1\u767D",
    templateTitle: "\u7BC4\u672C",
    freeDesignSummary: "\u81EA\u7531\u8A2D\u8A08\uFF0C\u4E0D\u5957\u7528\u7BC4\u672C",
    templateSelectedSummary: "\u5DF2\u9078 {count} \u9805\u7BC4\u672C",
    templateRequiredHere: "\u8ACB\u81F3\u5C11\u9078\u64C7\u4E00\u9805\u7BC4\u672C\uFF0C\u6216\u6539\u7528\u81EA\u7531\u8A2D\u8A08\u3002",
    restoredDraft: "\u5DF2\u6062\u5FA9\u4F60\u4E0A\u6B21\u586B\u5BEB\u7684\u5167\u5BB9\u3002",
    recommendationChanged: "\u63A8\u85A6\u5728\u4F60\u5132\u5B58\u8349\u7A3F\u5F8C\u6709\u66F4\u65B0\uFF1A",
    conflictsHint: "\u4F60\u6539\u904E\u7684\u9019\u4E9B\u6B04\u4F4D\uFF0C\u63A8\u85A6\u503C\u4E5F\u8B8A\u4E86\uFF0C\u8ACB\u6838\u5C0D\uFF1A",
    unchangedHint: "\u6C92\u6709\u6539\u52D5\u7684\u6B04\u4F4D\u5DF2\u6CBF\u7528\u65B0\u7684\u63A8\u85A6\u503C\u3002",
    editedCount: "\u5DF2\u4FEE\u6539 {count} \u9805",
    recommendKept: "\u6CBF\u7528\u63A8\u85A6\uFF0C\u53EF\u76F4\u63A5\u78BA\u8A8D",
    directionsHint: "\u63A8\u85A6\u7684\u65B9\u6848\u5DF2\u9810\u8A2D\u9078\u4E2D\u3002\u9EDE\u9078\u5176\u4ED6\u65B9\u6848\u53EA\u6539\u8B8A\u9019\u4E00\u9805\uFF0C\u5176\u4ED6\u8A2D\u5B9A\u4E0D\u8B8A\u3002",
    layoutSample: "\u7248\u5F0F\u793A\u610F",
    splitNote: "\u5206\u6BB5\u88FD\u4F5C\u6703\u5148\u5B8C\u6210\u898F\u5283\uFF0C\u518D\u9010\u6BB5\u88FD\u4F5C\u9801\u9762\u3002",
    sampleTitle: "\u7B2C\u4E09\u5B63\u696D\u52D9\u5FA9\u76E4",
    sampleSubtitle: "\u9032\u5C55\u3001\u98A8\u96AA\u8207\u4E0B\u4E00\u6B65",
    samplePoints: ["\u6536\u5165\u5E74\u589E 12%", "\u5169\u500B\u91CD\u9EDE\u5C08\u6848\u5982\u671F\u4EA4\u4ED8", "\u4E0B\u4E00\u968E\u6BB5\u805A\u7126\u65B9\u6848 B"],
    kindBrand: "\u54C1\u724C\u898F\u7BC4",
    kindStyle: "\u98A8\u683C\u7BC4\u672C",
    kindLayout: "\u9801\u9762\u7248\u5F0F",
    kindDeck: "\u6574\u5957\u7BC4\u672C",
    kindLabel: "\u5206\u985E",
    useSelected: "\u4F7F\u7528\u6240\u9078\u7BC4\u672C",
    cancel: "\u53D6\u6D88",
    clearSearch: "\u6E05\u9664\u641C\u5C0B",
    selectedName: "\u5DF2\u9078\uFF1A{name}",
    noSelection: "\u9084\u6C92\u6709\u9078\u64C7\u7BC4\u672C",
    emptyWithQuery: "\u6C92\u6709\u7B26\u5408\u300C{query}\u300D\u7684\u7BC4\u672C",
    directionsLabel: "\u8A2D\u8A08\u65B9\u6848",
    settingsLabel: "\u8A2D\u5B9A",
    errorTitleConfirm: "\u6C92\u6709\u9001\u51FA",
    fieldAudience: "\u53D7\u773E",
    fieldIntent: "\u76EE\u6A19",
    fieldOutcome: "\u6210\u529F\u689D\u4EF6",
    fieldCore: "\u6838\u5FC3\u7D50\u8AD6",
    fieldContext: "\u4F7F\u7528\u5834\u666F",
    fieldAfterlife: "\u5F8C\u7E8C\u7528\u9014",
    fieldDivergence: "\u5DEE\u7570\u5316\u5167\u5BB9",
    fieldCanvas: "\u756B\u5E03",
    fieldTemplate: "\u7BC4\u672C",
    fieldDirection: "\u8A2D\u8A08\u65B9\u6848",
    fieldPages: "\u9801\u6578",
    fieldPurpose: "\u95B1\u8B80\u6A21\u5F0F",
    fieldImages: "\u5716\u7247\u4F86\u6E90",
    fieldImageNotes: "\u5716\u7247\u8AAA\u660E",
    fieldAiPath: "AI \u751F\u6210\u8DEF\u5F91",
    fieldMode: "\u88FD\u4F5C\u65B9\u5F0F",
    fieldRefine: "\u898F\u5283\u7D30\u5316",
    fieldDepth: "\u898F\u7BC4\u6DF1\u5EA6",
    fieldNotes: "\u6F14\u8B1B\u5099\u8A3B",
    fieldAnimations: "\u81EA\u8A02\u52D5\u756B",
    fieldNarration: "\u65C1\u767D\u97F3\u8A0A",
    fieldApplication: "\u7BC4\u672C\u5957\u7528\u8AAA\u660E"
  },
  en: {
    basisTitle: "Choose a design foundation",
    editBasis: "Change design foundation",
    freeBasis: "Free design",
    useFree: "Use free design",
    browseBasis: "Browse {name} ({count})",
    freeReplaces: "This will remove {count} templates from the draft.",
    backBrief: "Back to brief",
    catalogTitle: "Choose templates",
    previewTemplate: "Template preview",
    chooseTemplate: "Select this template",
    previousTemplate: "Replaces {name} in this category.",
    currentDraft: "Current draft",
    backResults: "Back to results",
    basisDescriptions: {
      free: "Design each slide around its content. Choose a deck style later.",
      brand: "Reuse brand colors, fonts and marks alongside page layouts.",
      style: "Carry the visual language of an existing workspace across a series.",
      layout: "Reuse page structures for titles, text, images and data.",
      deck: "Follow a complete deck from its cover to its closing page."
    },
    styleSample: "Style sample",
    coverPage: "Cover",
    bodyPage: "Content",
    samplePalette: "Sample colors",
    keepPalette: "Keep direction colors",
    deckStyle: "Deck style",
    matchIllustration: "Use this style for illustrations",
    collapseStyles: "Collapse gallery",
    allStyles: "All styles",
    followDirection: "Use direction default",
    aiPictures: "AI images",
    assetStates: { "Pending": "Pending", "Claimed": "Claimed", "Generated": "File ready", "Placed": "Placed", "Failed": "Failed", "Missing": "Missing file" },
    confirmImageNotes: "Confirm image instructions",
    noAi: "No AI images",
    optionalAi: "As needed",
    requiredAi: "Generate and use",
    coverImage: "Cover illustration",
    targetPage: "Slide",
    imagePurpose: "Purpose",
    removeAsset: "Remove",
    addAsset: "Add image",
    rendering: "Illustration style",
    allTemplates: "Browse templates",
    countdownHint: "Continues in ~{seconds} s",
    pausedHint: "Countdown paused \u2014 take your time",
    takeTime: "Stop the countdown",
    omittedNote: "This page's preview is too large to embed here. Use \u201CView this page (SVG) in the sidebar\u201D to see it in full.",
    allKinds: "All kinds",
    title: "Preview the slides",
    nothingToShow: "There is no page to show yet.",
    failedToOpen: "It did not open.",
    retry: "Retry",
    fileAt: "File: {path}",
    opening: "Opening\u2026",
    requestTarget: "Applies to",
    later: "Continue later",
    back: "Back",
    pageOf: "{total} pages",
    page: "Page {index}",
    openSidebar: "View this page (SVG) in the sidebar",
    openDelivered: "Open the deck",
    approve: "Looks good, continue",
    revise: "Send change requests",
    addRequest: "Add a change request",
    requestPlaceholder: "What should change, e.g. shorten the title",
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
    loading: "Loading preview\u2026",
    purposeStage: "Stage preview",
    purposeFinal: "Final review",
    purposeDelivered: "Delivered deck",
    titleFinal: "Review the whole deck",
    titleDelivered: "The deck is exported",
    continueStage: "Continue production",
    continueStageHint: "Skip this preview and carry on making the deck.",
    approveFinal: "Approve the whole deck",
    approveFinalHint: "Approving exports the whole deck.",
    nextBatch: "Next batch",
    saveLater: "Save and continue later",
    leaveNoSave: "Continue later without saving",
    sendingRevise: "Sending changes\u2026",
    sendingSave: "Saving draft\u2026",
    sendingSubmit: "Submitting\u2026",
    pageOfBatch: "Pages {from}\u2013{to} of {total}",
    pendingCount: "{count} change request(s) to send",
    resolveFirst: "Send or remove the change requests before approving or moving on.",
    batchNote: "The deck can be approved once the last batch is reviewed.",
    addForPage: "Change page {index}",
    removeRequest: "Remove this request",
    requestTextLabel: "Change",
    requestTextFor: "Change for page {index}",
    requestTextWhole: "Change for the whole deck",
    requestGroupFor: "Change for page {index}",
    requestGroupWhole: "Change for the whole deck",
    requestsLabel: "Change requests",
    thumbsLabel: "Pages",
    stageLabel: "Preview of page {index}",
    restored: "{count} unsent change request(s) from last time were restored.",
    checkChanges: "Check changes",
    pageChanged: "These pages changed after the draft was saved; check their requests before sending:",
    pageRemoved: "No longer present: ",
    checkTag: "Check",
    errorTitle: "Not completed",
    openPptx: "Open the PPTX deck",
    previewSource: "The card shows SVG pages; the exported PPTX may differ slightly in layout.",
    pagesInDeck: "The deck has {total} pages.",
    feedback: "Report a problem",
    endView: "Done viewing",
    feedbackHint: "Describe what to change; it starts a new revision round.",
    fixPage: "Fix page {index}",
    fixRequest: "This page cannot be previewed ({error}); please fix it before the next review.",
    brokenPages: "These pages cannot be shown; fix them before approving:",
    stage1Question: "What should this deck achieve?",
    stage2Question: "How should it be presented?",
    confirmStage1: "Confirm the brief and template",
    confirmStage2: "Confirm the plan and start production",
    confirmStage2Split: "Confirm the plan and start planning",
    goalSection: "Communication goal",
    moreSettings: "More settings",
    moreSettingsHint: "Success criteria, setting, afterlife and canvas",
    productionOptions: "Production options",
    productionOptionsHint: "Images, production mode, spec depth, notes, animation and narration",
    templateTitle: "Template",
    freeDesignSummary: "Free design, no template",
    templateSelectedSummary: "{count} template(s) selected",
    templateRequiredHere: "Choose at least one template, or use free design.",
    restoredDraft: "What you typed last time was restored.",
    recommendationChanged: "The recommendation changed after you saved the draft:",
    conflictsHint: "You edited these fields and their recommendation moved too; check them:",
    unchangedHint: "Fields you did not touch keep the new recommendation.",
    editedCount: "{count} changed",
    recommendKept: "Recommendation kept; ready to confirm",
    directionsHint: "The recommended direction is selected. Choosing another changes only this setting.",
    layoutSample: "Layout sketch",
    splitNote: "Split production completes the plan first, then builds the deck in segments.",
    sampleTitle: "Q3 business review",
    sampleSubtitle: "Progress, risks and next steps",
    samplePoints: ["Revenue up 12% year on year", "Two key projects delivered on time", "Next phase focuses on option B"],
    kindBrand: "Brand guidelines",
    kindStyle: "Style template",
    kindLayout: "Page layouts",
    kindDeck: "Full templates",
    kindLabel: "Kind",
    useSelected: "Use the selected template",
    cancel: "Cancel",
    clearSearch: "Clear search",
    selectedName: "Selected: {name}",
    noSelection: "No template selected yet",
    emptyWithQuery: "No template matches \u201C{query}\u201D",
    directionsLabel: "Design directions",
    settingsLabel: "Settings",
    errorTitleConfirm: "Not submitted",
    fieldAudience: "Audience",
    fieldIntent: "Goal",
    fieldOutcome: "Success criteria",
    fieldCore: "Core message",
    fieldContext: "Setting",
    fieldAfterlife: "Afterlife",
    fieldDivergence: "Divergent content",
    fieldCanvas: "Canvas",
    fieldTemplate: "Template",
    fieldDirection: "Design direction",
    fieldPages: "Page count",
    fieldPurpose: "Reading mode",
    fieldImages: "Image sources",
    fieldImageNotes: "Image notes",
    fieldAiPath: "AI image path",
    fieldMode: "Production mode",
    fieldRefine: "Refine the plan",
    fieldDepth: "Spec depth",
    fieldNotes: "Speaker notes",
    fieldAnimations: "Custom animation",
    fieldNarration: "Narration audio",
    fieldApplication: "Template application"
  },
  ja: {
    basisTitle: "\u30C7\u30B6\u30A4\u30F3\u306E\u57FA\u790E\u3092\u9078\u629E",
    editBasis: "\u30C7\u30B6\u30A4\u30F3\u306E\u57FA\u790E\u3092\u5909\u66F4",
    freeBasis: "\u81EA\u7531\u8A2D\u8A08",
    useFree: "\u81EA\u7531\u8A2D\u8A08\u3092\u4F7F\u3046",
    browseBasis: "{name}\u3092\u898B\u308B\uFF08{count}\uFF09",
    freeReplaces: "\u4E0B\u66F8\u304D\u304B\u3089 {count} \u4EF6\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u5916\u3057\u307E\u3059\u3002",
    backBrief: "\u8981\u4EF6\u306B\u623B\u308B",
    catalogTitle: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u9078\u629E",
    previewTemplate: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u306E\u30D7\u30EC\u30D3\u30E5\u30FC",
    chooseTemplate: "\u3053\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u9078\u3076",
    previousTemplate: "\u540C\u3058\u5206\u985E\u306E{name}\u3092\u7F6E\u304D\u63DB\u3048\u307E\u3059\u3002",
    currentDraft: "\u73FE\u5728\u306E\u4E0B\u66F8\u304D",
    backResults: "\u7D50\u679C\u306B\u623B\u308B",
    basisDescriptions: {
      free: "\u5185\u5BB9\u306B\u5408\u308F\u305B\u3066\u5404\u30DA\u30FC\u30B8\u3092\u8A2D\u8A08\u3057\u307E\u3059\u3002\u5168\u4F53\u306E\u30B9\u30BF\u30A4\u30EB\u306F\u5F8C\u3067\u9078\u3079\u307E\u3059\u3002",
      brand: "\u30D6\u30E9\u30F3\u30C9\u306E\u914D\u8272\u30FB\u66F8\u4F53\u30FB\u30ED\u30B4\u3092\u30EC\u30A4\u30A2\u30A6\u30C8\u3068\u7D44\u307F\u5408\u308F\u305B\u307E\u3059\u3002",
      style: "\u65E2\u5B58\u306E\u30C7\u30B6\u30A4\u30F3\u898F\u5247\u3092\u5F15\u304D\u7D99\u304E\u3001\u30B7\u30EA\u30FC\u30BA\u306E\u5370\u8C61\u3092\u7D71\u4E00\u3057\u307E\u3059\u3002",
      layout: "\u8868\u984C\u3001\u672C\u6587\u3001\u753B\u50CF\u3001\u30C7\u30FC\u30BF\u306E\u914D\u7F6E\u3092\u518D\u5229\u7528\u3057\u307E\u3059\u3002",
      deck: "\u8868\u7D19\u304B\u3089\u6700\u5F8C\u306E\u30DA\u30FC\u30B8\u307E\u3067\u4E00\u5F0F\u306E\u69CB\u6210\u3092\u5F15\u304D\u7D99\u304E\u307E\u3059\u3002"
    },
    styleSample: "\u30B9\u30BF\u30A4\u30EB\u898B\u672C",
    coverPage: "\u8868\u7D19",
    bodyPage: "\u672C\u6587",
    samplePalette: "\u898B\u672C\u306E\u914D\u8272",
    keepPalette: "\u63D0\u6848\u306E\u914D\u8272\u3092\u7DAD\u6301",
    deckStyle: "\u5168\u4F53\u30B9\u30BF\u30A4\u30EB",
    matchIllustration: "\u633F\u7D75\u306B\u3082\u3053\u306E\u30B9\u30BF\u30A4\u30EB\u3092\u9069\u7528",
    collapseStyles: "\u9589\u3058\u308B",
    allStyles: "\u3059\u3079\u3066\u306E\u30B9\u30BF\u30A4\u30EB",
    followDirection: "\u65B9\u6848\u306B\u5F93\u3046",
    aiPictures: "AI\u753B\u50CF",
    assetStates: { "Pending": "\u751F\u6210\u5F85\u3061", "Claimed": "\u53D7\u4ED8\u6E08\u307F", "Generated": "\u30D5\u30A1\u30A4\u30EB\u6E96\u5099\u5B8C\u4E86", "Placed": "\u914D\u7F6E\u6E08\u307F", "Failed": "\u5931\u6557", "Missing": "\u30D5\u30A1\u30A4\u30EB\u306A\u3057" },
    confirmImageNotes: "\u753B\u50CF\u306E\u6307\u793A\u3092\u78BA\u8A8D",
    noAi: "\u4F7F\u7528\u3057\u306A\u3044",
    optionalAi: "\u5FC5\u8981\u306B\u5FDC\u3058\u3066",
    requiredAi: "\u751F\u6210\u3057\u3066\u4F7F\u7528",
    coverImage: "\u8868\u7D19\u30A4\u30E9\u30B9\u30C8",
    targetPage: "\u5BFE\u8C61\u30DA\u30FC\u30B8",
    imagePurpose: "\u7528\u9014",
    removeAsset: "\u524A\u9664",
    addAsset: "\u753B\u50CF\u3092\u8FFD\u52A0",
    rendering: "\u63CF\u753B\u30B9\u30BF\u30A4\u30EB",
    allTemplates: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u4E00\u89A7",
    countdownHint: "\u7D04{seconds}\u79D2\u5F8C\u306B\u81EA\u52D5\u7D9A\u884C",
    pausedHint: "\u30AB\u30A6\u30F3\u30C8\u30C0\u30A6\u30F3\u306F\u4E00\u6642\u505C\u6B62\u4E2D\u3067\u3059\u3002\u3054\u3086\u3063\u304F\u308A\u3069\u3046\u305E",
    takeTime: "\u81EA\u52D5\u7D9A\u884C\u3057\u306A\u3044",
    omittedNote: "\u3053\u306E\u30DA\u30FC\u30B8\u306E\u30D7\u30EC\u30D3\u30E5\u30FC\u306F\u5927\u304D\u3059\u304E\u308B\u305F\u3081\u57CB\u3081\u8FBC\u307E\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u300C\u3053\u306E\u30DA\u30FC\u30B8\uFF08SVG\uFF09\u3092\u30B5\u30A4\u30C9\u30D0\u30FC\u3067\u898B\u308B\u300D\u3067\u5168\u4F53\u3092\u8868\u793A\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    allKinds: "\u3059\u3079\u3066",
    title: "\u30B9\u30E9\u30A4\u30C9\u306E\u30D7\u30EC\u30D3\u30E5\u30FC",
    nothingToShow: "\u8868\u793A\u3067\u304D\u308B\u30DA\u30FC\u30B8\u304C\u3042\u308A\u307E\u305B\u3093\u3002",
    failedToOpen: "\u958B\u3051\u307E\u305B\u3093\u3067\u3057\u305F\u3002",
    retry: "\u518D\u8A66\u884C",
    fileAt: "\u30D5\u30A1\u30A4\u30EB\uFF1A{path}",
    opening: "\u958B\u3044\u3066\u3044\u307E\u3059\u2026",
    requestTarget: "\u4FEE\u6B63\u5BFE\u8C61",
    later: "\u3042\u3068\u3067\u7D9A\u3051\u308B",
    back: "\u623B\u308B",
    pageOf: "\u5168 {total} \u30DA\u30FC\u30B8",
    page: "{index} \u30DA\u30FC\u30B8",
    openSidebar: "\u3053\u306E\u30DA\u30FC\u30B8\uFF08SVG\uFF09\u3092\u30B5\u30A4\u30C9\u30D0\u30FC\u3067\u898B\u308B",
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
    loading: "\u30D7\u30EC\u30D3\u30E5\u30FC\u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026",
    purposeStage: "\u6BB5\u968E\u30D7\u30EC\u30D3\u30E5\u30FC",
    purposeFinal: "\u6700\u7D42\u78BA\u8A8D",
    purposeDelivered: "\u5B8C\u6210\u7A3F\u306E\u78BA\u8A8D",
    titleFinal: "\u30B9\u30E9\u30A4\u30C9\u5168\u4F53\u3092\u78BA\u8A8D",
    titleDelivered: "\u5B8C\u6210\u7A3F\u3092\u66F8\u304D\u51FA\u3057\u307E\u3057\u305F",
    continueStage: "\u5236\u4F5C\u3092\u7D9A\u3051\u308B",
    continueStageHint: "\u3053\u306E\u30D7\u30EC\u30D3\u30E5\u30FC\u3092\u98DB\u3070\u3057\u3066\u5236\u4F5C\u3092\u7D9A\u3051\u307E\u3059\u3002",
    approveFinal: "\u5168\u4F53\u3092\u627F\u8A8D",
    approveFinalHint: "\u627F\u8A8D\u3059\u308B\u3068\u30B9\u30E9\u30A4\u30C9\u5168\u4F53\u3092\u66F8\u304D\u51FA\u3057\u307E\u3059\u3002",
    nextBatch: "\u6B21\u306E\u30D0\u30C3\u30C1",
    saveLater: "\u4FDD\u5B58\u3057\u3066\u3042\u3068\u3067\u7D9A\u3051\u308B",
    leaveNoSave: "\u4FDD\u5B58\u305B\u305A\u306B\u3042\u3068\u3067\u7D9A\u3051\u308B",
    sendingRevise: "\u4FEE\u6B63\u3092\u9001\u4FE1\u4E2D\u2026",
    sendingSave: "\u4E0B\u66F8\u304D\u3092\u4FDD\u5B58\u4E2D\u2026",
    sendingSubmit: "\u9001\u4FE1\u4E2D\u2026",
    pageOfBatch: "{total} \u30DA\u30FC\u30B8\u4E2D {from}\u2013{to} \u30DA\u30FC\u30B8",
    pendingCount: "{count} \u4EF6\u306E\u4FEE\u6B63\u4F9D\u983C\u3042\u308A",
    resolveFirst: "\u4FEE\u6B63\u4F9D\u983C\u3092\u9001\u308B\u304B\u524A\u9664\u3057\u3066\u304B\u3089\u3001\u627F\u8A8D\u307E\u305F\u306F\u6B21\u3078\u9032\u3093\u3067\u304F\u3060\u3055\u3044\u3002",
    batchNote: "\u6700\u5F8C\u306E\u30D0\u30C3\u30C1\u3092\u78BA\u8A8D\u3059\u308B\u3068\u5168\u4F53\u3092\u627F\u8A8D\u3067\u304D\u307E\u3059\u3002",
    addForPage: "{index} \u30DA\u30FC\u30B8\u3092\u4FEE\u6B63",
    removeRequest: "\u3053\u306E\u4FEE\u6B63\u3092\u524A\u9664",
    requestTextLabel: "\u4FEE\u6B63\u5185\u5BB9",
    requestTextFor: "{index} \u30DA\u30FC\u30B8\u306E\u4FEE\u6B63\u5185\u5BB9",
    requestTextWhole: "\u30B9\u30E9\u30A4\u30C9\u5168\u4F53\u306E\u4FEE\u6B63\u5185\u5BB9",
    requestGroupFor: "{index} \u30DA\u30FC\u30B8\u306E\u4FEE\u6B63",
    requestGroupWhole: "\u30B9\u30E9\u30A4\u30C9\u5168\u4F53\u306E\u4FEE\u6B63",
    requestsLabel: "\u4FEE\u6B63\u4F9D\u983C",
    thumbsLabel: "\u30DA\u30FC\u30B8",
    stageLabel: "{index} \u30DA\u30FC\u30B8\u306E\u30D7\u30EC\u30D3\u30E5\u30FC",
    restored: "\u524D\u56DE\u672A\u9001\u4FE1\u306E\u4FEE\u6B63\u4F9D\u983C {count} \u4EF6\u3092\u5FA9\u5143\u3057\u307E\u3057\u305F\u3002",
    checkChanges: "\u5909\u66F4\u3092\u78BA\u8A8D",
    pageChanged: "\u4E0B\u66F8\u304D\u306E\u4FDD\u5B58\u5F8C\u306B\u5909\u66F4\u3055\u308C\u305F\u30DA\u30FC\u30B8\u3067\u3059\u3002\u8A72\u5F53\u3059\u308B\u4FEE\u6B63\u5185\u5BB9\u3092\u78BA\u8A8D\u3057\u3066\u304B\u3089\u9001\u3063\u3066\u304F\u3060\u3055\u3044\uFF1A",
    pageRemoved: "\u73FE\u5728\u5B58\u5728\u3057\u306A\u3044\u30DA\u30FC\u30B8\uFF1A",
    checkTag: "\u8981\u78BA\u8A8D",
    errorTitle: "\u5B8C\u4E86\u3057\u307E\u305B\u3093\u3067\u3057\u305F",
    openPptx: "PPTX \u6210\u679C\u7A3F\u3092\u958B\u304F",
    previewSource: "\u30AB\u30FC\u30C9\u306B\u8868\u793A\u3055\u308C\u308B\u306E\u306F SVG \u30DA\u30FC\u30B8\u3067\u3059\u3002PPTX \u6210\u679C\u7A3F\u3068\u306F\u30EC\u30A4\u30A2\u30A6\u30C8\u304C\u591A\u5C11\u7570\u306A\u308B\u5834\u5408\u304C\u3042\u308A\u307E\u3059\u3002",
    pagesInDeck: "\u6210\u679C\u7A3F\u306F\u5168 {total} \u30DA\u30FC\u30B8\u3067\u3059\u3002",
    feedback: "\u554F\u984C\u3092\u5831\u544A",
    endView: "\u78BA\u8A8D\u3092\u7D42\u3048\u308B",
    feedbackHint: "\u76F4\u3059\u3079\u304D\u3068\u3053\u308D\u3092\u66F8\u304F\u3068\u3001\u65B0\u3057\u3044\u4FEE\u6B63\u30E9\u30A6\u30F3\u30C9\u304C\u59CB\u307E\u308A\u307E\u3059\u3002",
    fixPage: "{index} \u30DA\u30FC\u30B8\u3092\u4FEE\u6B63\u3057\u3066\u304F\u3060\u3055\u3044",
    fixRequest: "\u3053\u306E\u30DA\u30FC\u30B8\u306F\u30D7\u30EC\u30D3\u30E5\u30FC\u3067\u304D\u307E\u305B\u3093\uFF08{error}\uFF09\u3002\u4FEE\u6B63\u3057\u3066\u304B\u3089\u518D\u5EA6\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    brokenPages: "\u3053\u306E\u30DA\u30FC\u30B8\u306F\u8868\u793A\u3067\u304D\u307E\u305B\u3093\u3002\u76F4\u3057\u3066\u304B\u3089\u5168\u4F53\u3092\u627F\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\uFF1A",
    stage1Question: "\u3053\u306E\u8CC7\u6599\u306F\u4F55\u3092\u9054\u6210\u3059\u308B\uFF1F",
    stage2Question: "\u3069\u3093\u306A\u5F62\u3067\u4F1D\u3048\u308B\uFF1F",
    confirmStage1: "\u8981\u4EF6\u3068\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u78BA\u8A8D",
    confirmStage2: "\u6848\u3092\u78BA\u8A8D\u3057\u3066\u5236\u4F5C\u3092\u958B\u59CB",
    confirmStage2Split: "\u6848\u3092\u78BA\u8A8D\u3057\u3066\u8A08\u753B\u3092\u958B\u59CB",
    goalSection: "\u30B3\u30DF\u30E5\u30CB\u30B1\u30FC\u30B7\u30E7\u30F3\u76EE\u6A19",
    moreSettings: "\u8FFD\u52A0\u8A2D\u5B9A",
    moreSettingsHint: "\u6210\u529F\u6761\u4EF6\u3001\u4F7F\u7528\u5834\u9762\u3001\u5F8C\u65E5\u306E\u7528\u9014\u3001\u30AD\u30E3\u30F3\u30D0\u30B9",
    productionOptions: "\u5236\u4F5C\u30AA\u30D7\u30B7\u30E7\u30F3",
    productionOptionsHint: "\u753B\u50CF\u3001\u5236\u4F5C\u65B9\u5F0F\u3001\u4ED5\u69D8\u306E\u6DF1\u3055\u3001\u30E1\u30E2\u3001\u30A2\u30CB\u30E1\u30FC\u30B7\u30E7\u30F3\u3001\u30CA\u30EC\u30FC\u30B7\u30E7\u30F3",
    templateTitle: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8",
    freeDesignSummary: "\u30D5\u30EA\u30FC\u30C7\u30B6\u30A4\u30F3\uFF08\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u306A\u3057\uFF09",
    templateSelectedSummary: "{count} \u4EF6\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u9078\u629E\u4E2D",
    templateRequiredHere: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u30921\u3064\u4EE5\u4E0A\u9078\u3076\u304B\u3001\u30D5\u30EA\u30FC\u30C7\u30B6\u30A4\u30F3\u3092\u4F7F\u3063\u3066\u304F\u3060\u3055\u3044\u3002",
    restoredDraft: "\u524D\u56DE\u5165\u529B\u3057\u305F\u5185\u5BB9\u3092\u5FA9\u5143\u3057\u307E\u3057\u305F\u3002",
    recommendationChanged: "\u4E0B\u66F8\u304D\u306E\u4FDD\u5B58\u5F8C\u306B\u63A8\u5968\u5024\u304C\u66F4\u65B0\u3055\u308C\u307E\u3057\u305F\uFF1A",
    conflictsHint: "\u3042\u306A\u305F\u304C\u7DE8\u96C6\u3057\u305F\u9805\u76EE\u306F\u63A8\u5968\u5024\u3082\u5909\u308F\u3063\u3066\u3044\u307E\u3059\u3002\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\uFF1A",
    unchangedHint: "\u624B\u3092\u4ED8\u3051\u3066\u3044\u306A\u3044\u9805\u76EE\u306B\u306F\u65B0\u3057\u3044\u63A8\u5968\u5024\u304C\u4F7F\u308F\u308C\u307E\u3059\u3002",
    editedCount: "{count} \u9805\u76EE\u3092\u5909\u66F4",
    recommendKept: "\u63A8\u5968\u5024\u306E\u307E\u307E\u3002\u3053\u306E\u307E\u307E\u78BA\u8A8D\u3067\u304D\u307E\u3059",
    directionsHint: "\u63A8\u5968\u306E\u6848\u304C\u6700\u521D\u306B\u9078\u3070\u308C\u3066\u3044\u307E\u3059\u3002\u5225\u306E\u6848\u3092\u9078\u3076\u3068\u3053\u306E\u9805\u76EE\u3060\u3051\u304C\u5909\u308F\u308A\u307E\u3059\u3002",
    layoutSample: "\u30EC\u30A4\u30A2\u30A6\u30C8\u4F8B",
    splitNote: "\u5206\u5272\u5236\u4F5C\u3067\u306F\u307E\u305A\u8A08\u753B\u3092\u5B8C\u4E86\u3057\u3001\u305D\u306E\u5F8C\u30BB\u30B0\u30E1\u30F3\u30C8\u3054\u3068\u306B\u30DA\u30FC\u30B8\u3092\u4F5C\u308A\u307E\u3059\u3002",
    sampleTitle: "\u7B2C3\u56DB\u534A\u671F \u4E8B\u696D\u30EC\u30D3\u30E5\u30FC",
    sampleSubtitle: "\u9032\u6357\u30FB\u30EA\u30B9\u30AF\u30FB\u6B21\u306E\u65BD\u7B56",
    samplePoints: ["\u58F2\u4E0A\u306F\u524D\u5E74\u6BD412%\u5897", "\u4E3B\u8981\u30D7\u30ED\u30B8\u30A7\u30AF\u30C82\u4EF6\u3092\u671F\u65E5\u3069\u304A\u308A\u7D0D\u54C1", "\u6B21\u306E\u30D5\u30A7\u30FC\u30BA\u306F\u6848B\u306B\u6CE8\u529B"],
    kindBrand: "\u30D6\u30E9\u30F3\u30C9\u898F\u7BC4",
    kindStyle: "\u30B9\u30BF\u30A4\u30EB\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8",
    kindLayout: "\u30DA\u30FC\u30B8\u30EC\u30A4\u30A2\u30A6\u30C8",
    kindDeck: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u4E00\u5F0F",
    kindLabel: "\u5206\u985E",
    useSelected: "\u9078\u629E\u3057\u305F\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u4F7F\u3046",
    cancel: "\u30AD\u30E3\u30F3\u30BB\u30EB",
    clearSearch: "\u691C\u7D22\u3092\u6D88\u53BB",
    selectedName: "\u9078\u629E\u4E2D\uFF1A{name}",
    noSelection: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u672A\u9078\u629E",
    emptyWithQuery: "\u300C{query}\u300D\u306B\u4E00\u81F4\u3059\u308B\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u304C\u3042\u308A\u307E\u305B\u3093",
    directionsLabel: "\u30C7\u30B6\u30A4\u30F3\u6848",
    settingsLabel: "\u8A2D\u5B9A",
    errorTitleConfirm: "\u9001\u4FE1\u3057\u3066\u3044\u307E\u305B\u3093",
    fieldAudience: "\u8074\u8846",
    fieldIntent: "\u76EE\u6A19",
    fieldOutcome: "\u6210\u529F\u6761\u4EF6",
    fieldCore: "\u4E2D\u5FC3\u30E1\u30C3\u30BB\u30FC\u30B8",
    fieldContext: "\u4F7F\u7528\u5834\u9762",
    fieldAfterlife: "\u5F8C\u65E5\u306E\u7528\u9014",
    fieldDivergence: "\u5DEE\u5206\u30B3\u30F3\u30C6\u30F3\u30C4",
    fieldCanvas: "\u30AD\u30E3\u30F3\u30D0\u30B9",
    fieldTemplate: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8",
    fieldDirection: "\u30C7\u30B6\u30A4\u30F3\u6848",
    fieldPages: "\u30DA\u30FC\u30B8\u6570",
    fieldPurpose: "\u95B2\u8AAD\u30E2\u30FC\u30C9",
    fieldImages: "\u753B\u50CF\u30BD\u30FC\u30B9",
    fieldImageNotes: "\u753B\u50CF\u30E1\u30E2",
    fieldAiPath: "AI \u751F\u6210\u7D4C\u8DEF",
    fieldMode: "\u5236\u4F5C\u65B9\u5F0F",
    fieldRefine: "\u8A08\u753B\u306E\u7CBE\u7DFB\u5316",
    fieldDepth: "\u4ED5\u69D8\u306E\u6DF1\u3055",
    fieldNotes: "\u30B9\u30D4\u30FC\u30AB\u30FC\u30CE\u30FC\u30C8",
    fieldAnimations: "\u30AB\u30B9\u30BF\u30E0\u30A2\u30CB\u30E1\u30FC\u30B7\u30E7\u30F3",
    fieldNarration: "\u30CA\u30EC\u30FC\u30B7\u30E7\u30F3\u97F3\u58F0",
    fieldApplication: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u9069\u7528\u30E1\u30E2"
  }
};
function strings(lang) {
  return STRINGS[lang] || STRINGS.zh;
}
function format(template, values) {
  return template.replace(/\{(\w+)\}/g, (_match, key) => String(values[key] ?? ""));
}
function joinList(lang, items) {
  const list = items.map(String);
  if (!list.length) return "";
  if (lang === "zh" || lang === "zh-TW") return list.join("\u3001");
  if (lang === "ja") return list.join("\u30FB");
  return list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}
function kindName(t, kind) {
  return { brand: t.kindBrand, style: t.kindStyle, layout: t.kindLayout, deck: t.kindDeck }[kind] || kind;
}

// src/styles.js
var CSS2 = `
.ppt-master-dsh{
--bg:light-dark(#fff,#1e1e1e);--text:light-dark(#191919,#f5f5f5);
--muted:light-dark(#616161,#b5b5b5);--line:light-dark(#dedede,#383838);--line-strong:light-dark(#aaa,#777);
--accent:light-dark(#222,#eee);--on-accent:light-dark(#fff,#191919);--accent-hover:light-dark(#383838,#fff);
--hover:light-dark(#efefef,#303030);--selected:light-dark(#ededed,#2c2c2c);
--stage:light-dark(#f8f8f8,#242424);--bar:light-dark(#fafafa,#282828);
--warn:var(--text);--error:var(--text);--focus:var(--accent);
--edge:var(--line);--error-bg:transparent;--selected-wash:transparent;--bar-bg:var(--bar);
--fs:var(--dsh-content-font-size,14px);--font:var(--dsh-font-family-text,inherit);
--title:calc(var(--fs)*1.45);--caption:calc(var(--fs)*.86);
--radius:16px;--radius-in:10px;--pad:16px;--gap:16px;--control-h:36px;--control-gap:8px;--dur:140ms;
box-sizing:border-box;width:100%;max-height:min(80vh,880px);overflow:auto;overscroll-behavior:contain;
padding:var(--pad);margin:0;border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);color:var(--text);
font-family:var(--font);font-size:var(--fs);line-height:1.55;text-align:start;direction:ltr;
container-type:inline-size;container-name:pptmdsh;-webkit-text-size-adjust:100%}
body[data-ds-dark-theme] .ppt-master-dsh{color-scheme:dark}
.ppt-master-dsh *,.ppt-master-dsh *::before,.ppt-master-dsh *::after{box-sizing:border-box}
.ppt-master-dsh[data-ppt-master-dsh-material=glass]{--bar-bg:color-mix(in srgb,var(--bar) 92%,transparent)}
@supports (color:color-mix(in srgb,red 10%,transparent)){
.ppt-master-dsh{--edge:color-mix(in srgb,var(--text) 12%,transparent);
--error-bg:color-mix(in srgb,var(--error) 10%,transparent);--selected-wash:color-mix(in srgb,var(--accent) 8%,transparent)}}
.ppt-master-dsh h2,.ppt-master-dsh h3,.ppt-master-dsh p,.ppt-master-dsh ul,.ppt-master-dsh figure{margin:0}
.ppt-master-dsh :is(button,input,textarea,select,summary,[tabindex="-1"]):focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.ppt-master-dsh-hidden{visibility:hidden}

/* header: the task in the title, where this is in the line below it */
.ppt-master-dsh-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:var(--gap)}
.ppt-master-dsh-h-text{min-width:0}
.ppt-master-dsh-h h2{font-size:max(17px,var(--title));font-weight:600;line-height:1.3;overflow-wrap:anywhere}
.ppt-master-dsh-kicker{color:var(--muted);font-size:var(--caption);margin-bottom:2px}
.ppt-master-dsh-meta{color:var(--muted);font-size:var(--caption);margin-top:2px;overflow-wrap:anywhere}

/* sections and on-demand groups */
.ppt-master-dsh-sec{padding:12px 0;border-top:1px solid var(--line)}
.ppt-master-dsh-sec:first-of-type{border-top:0;padding-top:0}
.ppt-master-dsh-sec-title{font-size:var(--fs);font-weight:600;margin-bottom:8px}
.ppt-master-dsh-hint{color:var(--muted);font-size:var(--caption);margin:-2px 0 8px}
.ppt-master-dsh-details{border-top:1px solid var(--line)}
.ppt-master-dsh-summary{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:baseline;justify-content:space-between;
padding:12px 0;cursor:pointer;font-weight:600;font-size:var(--fs);list-style:none}
.ppt-master-dsh-summary::-webkit-details-marker{display:none}
.ppt-master-dsh-summary-text::before{content:"";display:inline-block;width:0;height:0;margin-right:8px;
border-left:5px solid var(--muted);border-top:4px solid transparent;border-bottom:4px solid transparent;transition:transform var(--dur)}
.ppt-master-dsh-details[open]>.ppt-master-dsh-summary .ppt-master-dsh-summary-text::before{transform:rotate(90deg)}
.ppt-master-dsh-summary .ppt-master-dsh-hint{margin:0;font-weight:400}
.ppt-master-dsh-details-body{padding:4px 0 12px}

/* inputs: always solid, labels that never disappear, errors next to the field */
.ppt-master-dsh-field{display:grid;grid-template-columns:minmax(120px,32%) 1fr;gap:10px;align-items:start;margin-bottom:10px}
.ppt-master-dsh-field-label{font-size:var(--fs);color:var(--text);padding-top:7px;overflow-wrap:anywhere}
.ppt-master-dsh-input,.ppt-master-dsh-ta{width:100%;font:inherit;font-size:var(--fs);color:var(--text);background:var(--bg);
border:1px solid var(--line-strong);border-radius:var(--radius-in);padding:6px 9px}
.ppt-master-dsh-ta{resize:vertical;min-height:60px}
.ppt-master-dsh-input:disabled,.ppt-master-dsh-ta:disabled{color:var(--muted);background:var(--hover)}
.ppt-master-dsh-input::placeholder,.ppt-master-dsh-ta::placeholder{color:var(--muted)}
.ppt-master-dsh-input-error{border-color:var(--error);border-width:2px}
.ppt-master-dsh-field-error{color:var(--error);font-size:var(--caption);margin-top:4px}

/* rows and buttons */
.ppt-master-dsh-row{display:flex;flex-wrap:wrap;gap:var(--control-gap);align-items:center}
.ppt-master-dsh-row-between{display:flex;flex-wrap:wrap;gap:var(--control-gap);align-items:center;justify-content:space-between}
.ppt-master-dsh-spacer{flex:1 1 auto}
.ppt-master-dsh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:var(--control-h);min-width:var(--control-h);
padding:5px 12px;font:inherit;font-size:var(--fs);line-height:1.3;color:var(--text);background:var(--bg);border:1px solid var(--line-strong);
border-radius:9px;cursor:pointer;white-space:normal;text-align:center;max-width:100%;overflow-wrap:anywhere;
transition:background-color var(--dur),border-color var(--dur),color var(--dur),filter var(--dur)}
.ppt-master-dsh-btn:hover:enabled{background:var(--hover)}
.ppt-master-dsh-btn:active:enabled{filter:brightness(.94)}
.ppt-master-dsh-btn:disabled{cursor:default;opacity:.5}
.ppt-master-dsh-btn[aria-pressed=true],.ppt-master-dsh-btn[aria-checked=true]{background:var(--selected);border-color:var(--accent)}
.ppt-master-dsh-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}
.ppt-master-dsh-btn-primary:hover:enabled{background:var(--accent-hover)}
.ppt-master-dsh-btn-small{min-height:28px;min-width:28px;padding:3px 9px;font-size:var(--caption)}
/* a button keeps its width while it is busy: both labels share one grid cell */
.ppt-master-dsh-label{display:grid}
.ppt-master-dsh-label>span{grid-area:1/1}
.ppt-master-dsh-chip{border-radius:999px}
.ppt-master-dsh-option{display:flex;flex-direction:column;align-items:flex-start;text-align:start;min-height:40px;padding:7px 12px;max-width:100%;border-radius:var(--radius-in)}
.ppt-master-dsh-option small,.ppt-master-dsh-chip small{color:var(--muted);font-size:var(--caption);white-space:normal}
.ppt-master-dsh-option-label{font-weight:500}
.ppt-master-dsh-options{display:flex;flex-direction:column;gap:6px;width:100%}

/* selectable cards: the frame and the check sit outside the image */
.ppt-master-dsh-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
.ppt-master-dsh-card{position:relative;display:flex;flex-direction:column;gap:6px;padding:10px 12px;text-align:start;font:inherit;color:var(--text);
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer;min-width:0;max-width:100%;
transition:background-color var(--dur),border-color var(--dur),box-shadow var(--dur)}
.ppt-master-dsh-card:hover:enabled{background:var(--hover)}
.ppt-master-dsh-card:active:enabled{filter:brightness(.97)}
.ppt-master-dsh-card[aria-checked=true],.ppt-master-dsh-card[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.ppt-master-dsh-card-name{font-weight:600;font-size:var(--fs);overflow-wrap:anywhere}
.ppt-master-dsh-card-note{color:var(--muted);font-size:var(--caption);overflow-wrap:anywhere}
.ppt-master-dsh-radio-card{padding-right:38px;text-align:start}
.ppt-master-dsh-radio-card>.ppt-master-dsh-check{position:absolute;top:10px;right:10px}
.ppt-master-dsh-radio-card[aria-checked=true]>.ppt-master-dsh-check{opacity:1}
.ppt-master-dsh-check{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:999px;
background:var(--accent);color:var(--on-accent);opacity:0;flex:none;transition:opacity var(--dur)}
.ppt-master-dsh-card[aria-checked=true] .ppt-master-dsh-check,.ppt-master-dsh-card[aria-pressed=true] .ppt-master-dsh-check,
.ppt-master-dsh-tile[data-selected=true] .ppt-master-dsh-check{opacity:1}
.ppt-master-dsh-badge{display:inline-flex;align-items:center;gap:4px;padding:0 7px;border-radius:999px;font-size:var(--caption);line-height:18px;
background:var(--selected);color:var(--text)}
.ppt-master-dsh-badge-flag{background:var(--error-bg);color:var(--error)}
.ppt-master-dsh-swatches{display:flex;gap:4px;flex-wrap:wrap}
.ppt-master-dsh-swatch{width:22px;height:22px;border-radius:6px;border:1px solid var(--line-strong)}
.ppt-master-dsh-toggle{display:flex;gap:10px;align-items:flex-start;padding:7px 0;cursor:pointer}
.ppt-master-dsh-toggle input{margin-top:3px;accent-color:var(--accent);width:16px;height:16px}
.ppt-master-dsh-toggle div{display:flex;flex-direction:column}
.ppt-master-dsh-toggle small{color:var(--muted)}

/* messages */
.ppt-master-dsh-note{padding:8px 11px;border-radius:var(--radius-in);font-size:var(--fs);margin:8px 0;border:1px solid var(--line);background:var(--hover)}
.ppt-master-dsh-note-warn{color:var(--warn);border-color:currentColor;background:transparent}
.ppt-master-dsh-note-error{color:var(--error);border-color:currentColor;background:var(--error-bg)}
.ppt-master-dsh-note-status{border-color:var(--accent);background:var(--selected-wash)}
.ppt-master-dsh-note-title{display:block;margin-bottom:2px}
.ppt-master-dsh-note-detail{color:var(--muted);font-size:var(--caption);margin-top:4px}
.ppt-master-dsh-note ul{padding-left:18px;margin:4px 0 0}
.ppt-master-dsh-mono{font-variant-numeric:tabular-nums;color:var(--muted);font-size:var(--caption);overflow-wrap:anywhere}

/* the one floating footer of a card: a failure's reason and the actions share it */
.ppt-master-dsh-footer{position:sticky;bottom:0;z-index:3;margin:var(--gap) 0 0;border-radius:12px;
background:var(--bar-bg);border:1px solid var(--edge);box-shadow:inset 0 1px light-dark(#ffffffd9,#ffffff0f),0 2px 6px #00000010}
.ppt-master-dsh-footer[data-under="1"]{border-color:var(--line-strong)}
.ppt-master-dsh-footer-error{padding:10px var(--pad) 0}
.ppt-master-dsh-footer-error .ppt-master-dsh-note{margin:0}
.ppt-master-dsh-bar{display:flex;flex-wrap:wrap;gap:var(--control-gap);align-items:center;justify-content:space-between;
padding:9px 12px}
.ppt-master-dsh[data-ppt-master-dsh-material=glass] .ppt-master-dsh-footer{
-webkit-backdrop-filter:grayscale(1) blur(12px);backdrop-filter:grayscale(1) blur(12px)}
.ppt-master-dsh-bar-status{color:var(--muted);font-size:var(--caption);min-width:0;overflow-wrap:anywhere}
.ppt-master-dsh-bar-actions{justify-content:flex-end;margin-left:auto}
.ppt-master-dsh-bar-actions .ppt-master-dsh-btn{flex:0 1 auto}

/* preview: page, thumbnails, requests */
.ppt-master-dsh-stage{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:0 0 12px}
.ppt-master-dsh-stage img{display:block;width:100%;height:auto;max-height:min(46vh,340px);object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:var(--radius-in)}
.ppt-master-dsh-film{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;margin-bottom:12px}
.ppt-master-dsh-thumb{display:flex;flex-direction:column;gap:3px;padding:4px;border:1px solid var(--line-strong);border-radius:var(--radius-in);
background:var(--bg);cursor:pointer;min-width:0;font:inherit;color:var(--text);transition:border-color var(--dur),box-shadow var(--dur)}
.ppt-master-dsh-thumb:hover:enabled{background:var(--hover)}
.ppt-master-dsh-thumb[aria-selected=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.ppt-master-dsh-thumb img,.ppt-master-dsh-thumb .ppt-master-dsh-ph{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:contain;background:#fff;border-radius:6px}
.ppt-master-dsh-thumb span{display:block;font-size:var(--caption);color:var(--muted)}
.ppt-master-dsh-requests{display:flex;flex-direction:column;gap:8px}
.ppt-master-dsh-req{display:grid;grid-template-columns:minmax(120px,150px) minmax(0,1fr) auto;gap:8px;align-items:start;padding:10px;
border:1px solid var(--line);border-radius:var(--radius-in);background:var(--bg)}
.ppt-master-dsh-req-flag{border-color:var(--error)}
.ppt-master-dsh-req-target,.ppt-master-dsh-req-text{display:flex;flex-direction:column;gap:3px;font-size:var(--caption);color:var(--muted);min-width:0}
.ppt-master-dsh-req select{font:inherit;font-size:var(--fs);color:var(--text);background:var(--bg);border:1px solid var(--line-strong);border-radius:var(--radius-in);padding:6px;max-width:100%}
.ppt-master-dsh-req textarea{font-size:var(--fs);color:var(--text)}
.ppt-master-dsh-ph{background:var(--hover);display:flex;align-items:center;justify-content:center;color:var(--muted);font-weight:600}
.ppt-master-dsh-file{display:block;font-size:var(--fs);overflow-wrap:anywhere}

/* Direction artwork stays in its original colors. Controls use the card palette. */
.ppt-master-dsh .ppt-master-dsh-link{background:transparent;border-color:transparent;font-weight:600}
.ppt-master-dsh-fan{position:relative;height:224px;isolation:isolate;background:linear-gradient(var(--bg),var(--stage),var(--bg))}
.ppt-master-dsh-fan img{position:absolute;top:19px;left:50%;width:146px;height:166px;border-radius:12px;cursor:pointer;
box-shadow:0 8px 15px #0000001c;transform:translateX(calc(-50% + var(--d)*clamp(40px,11cqw,76px))) translateY(var(--rise)) rotate(var(--angle)) scale(var(--scale));
transition:transform 190ms cubic-bezier(.2,.7,.2,1)}
.ppt-master-dsh-rail{display:flex;justify-content:center;flex-wrap:wrap;width:fit-content;max-width:100%;margin:auto;
background:var(--selected);border-radius:10px;padding:3px;gap:2px}
.ppt-master-dsh-rail .ppt-master-dsh-btn{min-width:0;min-height:34px;font-size:var(--fs);border:0;background:transparent;color:var(--muted);padding:5px 9px}
.ppt-master-dsh-rail .ppt-master-dsh-btn[aria-checked=true]{background:var(--bg);color:var(--text);font-weight:600;box-shadow:0 1px 3px #00000012}
.ppt-master-dsh-basis-info{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:28px 4px 20px}
.ppt-master-dsh-basis-info h3,.ppt-master-dsh-detail h3{font-size:var(--title);font-weight:600}
.ppt-master-dsh-basis-info p,.ppt-master-dsh-detail p{color:var(--muted);margin-top:4px}
.ppt-master-dsh-basis-info .ppt-master-dsh-btn{flex-shrink:0}
.ppt-master-dsh-bar-status small{display:block;font-size:var(--caption);font-weight:400;color:var(--muted)}
.ppt-master-dsh:has(.ppt-master-dsh-basis) .ppt-master-dsh-bar-status{color:var(--text);font-size:var(--fs);font-weight:600}
.ppt-master-dsh:has(.ppt-master-dsh-basis) .ppt-master-dsh-bar-actions .ppt-master-dsh-btn{background:transparent;border-color:transparent}
.ppt-master-dsh:has(.ppt-master-dsh-basis) .ppt-master-dsh-bar-actions .ppt-master-dsh-btn:hover{background:var(--hover)}
.ppt-master-dsh-picked{border-bottom:1px solid var(--line);padding:8px 0;overflow-wrap:anywhere}
.ppt-master-dsh-detail{display:grid;gap:8px;justify-items:start;overflow-wrap:anywhere}
.ppt-master-dsh-detail img{display:block;width:100%;height:clamp(125px,32cqw,250px);object-fit:contain;background:var(--stage);border-radius:8px}
@container pptmdsh (max-width:485px){
.ppt-master-dsh-fan{height:184px}.ppt-master-dsh-fan img{width:120px;height:139px}
.ppt-master-dsh-rail .ppt-master-dsh-btn{padding:5px}
}
@container pptmdsh (max-width:398px){
.ppt-master-dsh-fan{height:164px}.ppt-master-dsh-fan img:not([data-center=true]){visibility:hidden}
.ppt-master-dsh-basis-info{align-items:stretch;flex-direction:column}
}
/* gallery */
.ppt-master-dsh-toolbar{position:sticky;top:calc(-1 * var(--pad));z-index:2;display:flex;flex-wrap:wrap;gap:var(--control-gap);align-items:center;
margin:calc(-1 * var(--pad)) calc(-1 * var(--pad)) 0;padding:10px var(--pad);background:var(--bg);
border-bottom:1px solid transparent;transition:border-color var(--dur)}
.ppt-master-dsh[data-ppt-master-dsh-top-under="1"] .ppt-master-dsh-toolbar{border-bottom-color:var(--edge)}

.ppt-master-dsh-kind-select{display:inline-flex;align-items:center;gap:6px;font-size:var(--caption);color:var(--muted)}
.ppt-master-dsh-kind-select select{font:inherit;font-size:var(--fs);color:var(--text);background:var(--bg);border:1px solid var(--line-strong);border-radius:var(--radius-in);padding:4px 6px;max-width:100%}
.ppt-master-dsh-search{display:flex;flex:1 1 200px;gap:var(--control-gap);flex-wrap:wrap}
.ppt-master-dsh-search .ppt-master-dsh-input{flex:1 1 140px;min-width:0}
.ppt-master-dsh-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(144px,9em)),1fr));gap:10px;margin-top:12px}
.ppt-master-dsh-tile{position:relative;display:flex;flex-direction:column;gap:6px;padding:8px;min-width:0;font:inherit;color:var(--text);text-align:start;
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer;transition:background-color var(--dur),border-color var(--dur),box-shadow var(--dur)}
.ppt-master-dsh-tile:hover:enabled{background:var(--hover)}
.ppt-master-dsh-tile[aria-pressed=true],.ppt-master-dsh-tile[data-selected=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.ppt-master-dsh-tile img,.ppt-master-dsh-tile .ppt-master-dsh-ph{display:block;width:100%;aspect-ratio:16/10;object-fit:contain;border-radius:6px;background:#fff}
.ppt-master-dsh-tile .ppt-master-dsh-ph{background:var(--hover);font-size:20px}
.ppt-master-dsh-tile strong,.ppt-master-dsh-tile span{font-size:var(--caption);overflow-wrap:anywhere}
.ppt-master-dsh-tile>span:not(.ppt-master-dsh-check){color:var(--muted)}
.ppt-master-dsh-tile .ppt-master-dsh-check{position:absolute;top:14px;right:14px;box-shadow:0 0 0 2px var(--bg)}

/* design directions: the same sample page in three dresses */
.ppt-master-dsh-directions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.ppt-master-dsh-direction{padding:8px}
.ppt-master-dsh-sample-page{display:block;width:100%;height:auto;aspect-ratio:16/9;border-radius:6px;background:#fff;overflow:hidden}
.ppt-master-dsh-sample-caption{font-size:var(--caption);color:var(--muted)}
.ppt-master-dsh-direction .ppt-master-dsh-card-note{flex:1}

.ppt-master-dsh-paper{display:grid;place-items:center;gap:6px;margin:0 0 12px;padding:14px;background:var(--hover);border-radius:10px}
.ppt-master-dsh-paper>img,.ppt-master-dsh-paper>svg{display:block;width:min(100%,485px);aspect-ratio:16/9;object-fit:contain}
.ppt-master-dsh-paper>figcaption{color:var(--muted);font-size:var(--caption);justify-self:start}
.ppt-master-dsh-style-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr));gap:8px;margin:8px 0}
.ppt-master-dsh-style-grid .ppt-master-dsh-tile img{aspect-ratio:16/9;object-fit:contain}
.ppt-master-dsh-asset{display:grid;grid-template-columns:minmax(50px,1fr) minmax(100px,3fr) auto;gap:8px;align-items:end}
.ppt-master-dsh-asset label{min-width:0}
.ppt-master-dsh button[aria-pressed=true]{border-color:var(--accent)}
/* by the card's own width, not the window's. A container query measures the
   content box: the card's outer width minus its 16 px padding and 1 px
   border on each side (34 px in total). The three design directions sit side
   by side from 634 px outside, the review column included; below that they
   become a vertical list. Fields and requests go single-column and the
   gallery's categories fold into a selector under 520 px outside; 360 px
   tightens the padding. */
@container pptmdsh (max-width:599px){
.ppt-master-dsh-directions{grid-template-columns:minmax(0,1fr)}
.ppt-master-dsh-direction{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);grid-template-rows:auto auto 1fr;column-gap:10px;align-items:start}
.ppt-master-dsh-direction>.ppt-master-dsh-sample-wrap{grid-row:1/4}
.ppt-master-dsh-direction>.ppt-master-dsh-row-between{grid-column:2}
.ppt-master-dsh-direction>.ppt-master-dsh-card-note{grid-column:2}
.ppt-master-dsh-direction>.ppt-master-dsh-swatches{grid-column:2}
}
@container pptmdsh (max-width:485px){
.ppt-master-dsh-field{grid-template-columns:1fr}
.ppt-master-dsh-field-label{padding-top:0}
.ppt-master-dsh-req{grid-template-columns:1fr}
.ppt-master-dsh-kind-select{display:inline-flex}
.ppt-master-dsh-bar-status{flex-basis:100%}
.ppt-master-dsh-direction{display:flex}
.ppt-master-dsh-film{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}
}
@container pptmdsh (max-width:325px){
.ppt-master-dsh{--pad:12px;--gap:12px}
.ppt-master-dsh-bar-actions{width:100%}
.ppt-master-dsh-bar-actions .ppt-master-dsh-btn{flex:1 1 auto}
.ppt-master-dsh-sample-page{max-height:160px}
}

@media(forced-colors:active){
.ppt-master-dsh-rail [aria-checked=true],.ppt-master-dsh-tile[data-selected=true]{outline:2px solid Highlight}
}
/* the user's preferences win over the tier, with or without the JS */
@media (prefers-reduced-transparency:reduce),(forced-colors:active){
.ppt-master-dsh,.ppt-master-dsh[data-ppt-master-dsh-material=glass]{--bar-bg:var(--bg)}
.ppt-master-dsh[data-ppt-master-dsh-material] .ppt-master-dsh-footer{-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}
}
@media (prefers-contrast:more){
.ppt-master-dsh,.ppt-master-dsh[data-ppt-master-dsh-material=glass]{--bar-bg:var(--bg);--line-strong:var(--text);--line:var(--muted);--edge:var(--text)}
.ppt-master-dsh-btn,.ppt-master-dsh-input,.ppt-master-dsh-ta,.ppt-master-dsh-card,.ppt-master-dsh-tile,.ppt-master-dsh-thumb,
.ppt-master-dsh-req,.ppt-master-dsh-req select,.ppt-master-dsh-kind-select select{border-width:2px}
.ppt-master-dsh[data-ppt-master-dsh-material] .ppt-master-dsh-footer{-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}
}
@media (prefers-reduced-motion:reduce){
.ppt-master-dsh,.ppt-master-dsh *,.ppt-master-dsh *::before,.ppt-master-dsh *::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}
}
`;

// src/material.js
var QUERIES = {
  transparency: "(prefers-reduced-transparency: reduce)",
  contrast: "(prefers-contrast: more)"
};
function materialTier(win = globalThis) {
  if (!win.document || typeof win.matchMedia !== "function") return "solid";
  if (!supports(win, "backdrop-filter", "blur(1px)")) return "solid";
  if (win.matchMedia(QUERIES.transparency).matches) return "solid";
  if (win.matchMedia(QUERIES.contrast).matches) return "solid";
  return hostThemeKnown(win) ? "glass" : "solid";
}
function supports(win, property, value) {
  const css = win.CSS;
  if (!css || typeof css.supports !== "function") return false;
  return css.supports(property, value) || css.supports(`-webkit-${property}`, value);
}
function hostThemeKnown(win) {
  const root = win.document.documentElement;
  const body = win.document.body;
  if (root?.dataset?.dsThemeSource !== void 0) return true;
  if (body?.hasAttribute("data-ds-dark-theme")) return true;
  const scheme = win.getComputedStyle(root).colorScheme;
  return scheme === "light" || scheme === "dark";
}
var store = null;
function tierStore() {
  if (store) return store;
  const win = globalThis;
  let tier = materialTier(win);
  const listeners = /* @__PURE__ */ new Set();
  const recompute = () => {
    const next = materialTier(win);
    if (next === tier) return;
    tier = next;
    listeners.forEach((listener) => listener());
  };
  if (win.document && typeof win.matchMedia === "function") {
    for (const query of Object.values(QUERIES)) {
      win.matchMedia(query).addEventListener?.("change", recompute);
    }
    new win.MutationObserver(recompute).observe(win.document.documentElement, { attributes: true });
    if (win.document.body) new win.MutationObserver(recompute).observe(win.document.body, { attributes: true });
  }
  store = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => tier,
    getServerSnapshot: () => "solid"
  };
  return store;
}
function useMaterialTier() {
  const current = tierStore();
  return React.useSyncExternalStore(current.subscribe, current.getSnapshot, current.getServerSnapshot);
}

// src/ui.jsx
var import_jsx_runtime = require("react/jsx-runtime");
function Button({ primary, pressed, onClick, disabled, children, title, className, busy, busyLabel, buttonRef, ...rest }) {
  const classes = ["ppt-master-dsh-btn"];
  if (primary) classes.push("ppt-master-dsh-btn-primary");
  if (className) classes.push(className);
  const inner = busyLabel ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ppt-master-dsh-label", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: busy ? "ppt-master-dsh-hidden" : void 0, children }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: busy ? void 0 : "ppt-master-dsh-hidden", "aria-hidden": busy ? void 0 : "true", children: busyLabel })
  ] }) : children;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "button",
    {
      type: "button",
      ...rest,
      ref: buttonRef,
      className: classes.join(" "),
      "aria-pressed": pressed === void 0 ? void 0 : pressed ? "true" : "false",
      "aria-busy": busy || void 0,
      onClick,
      disabled,
      title,
      children: inner
    }
  );
}
function Section({ title, hint, children, collapsible, summary, defaultOpen = false, detailsRef }) {
  if (!collapsible) {
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: "ppt-master-dsh-sec", children: [
      title ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: "ppt-master-dsh-sec-title", children: title }) : null,
      hint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "ppt-master-dsh-hint", children: hint }) : null,
      children
    ] });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("details", { className: "ppt-master-dsh-details", open: defaultOpen, ref: detailsRef, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("summary", { className: "ppt-master-dsh-summary", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ppt-master-dsh-summary-text", children: summary || title }),
      hint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ppt-master-dsh-hint", children: hint }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-details-body", children })
  ] });
}
function TextField({
  label,
  value,
  onChange,
  placeholder,
  rows,
  locked,
  hint,
  inputId,
  disabled,
  error,
  onFocus,
  inputRef,
  name
}) {
  const area = Boolean(rows);
  const classes = ["ppt-master-dsh-input"];
  if (area) classes.push("ppt-master-dsh-ta");
  if (error) classes.push("ppt-master-dsh-input-error");
  const control = area ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "textarea",
    {
      id: inputId,
      name,
      className: classes.join(" "),
      rows,
      value: value ?? "",
      placeholder,
      disabled: disabled || locked,
      "aria-invalid": error ? "true" : void 0,
      "aria-describedby": error ? `${inputId}-error` : void 0,
      ref: inputRef,
      onFocus,
      onChange: (event) => onChange?.(event.target.value)
    }
  ) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "input",
    {
      id: inputId,
      name,
      className: classes.join(" "),
      value: value ?? "",
      placeholder,
      disabled: disabled || locked,
      "aria-invalid": error ? "true" : void 0,
      "aria-describedby": error ? `${inputId}-error` : void 0,
      ref: inputRef,
      onFocus,
      onChange: (event) => onChange?.(event.target.value)
    }
  );
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ppt-master-dsh-field", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "ppt-master-dsh-field-label", htmlFor: inputId, children: label }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
      control,
      error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "ppt-master-dsh-field-error", id: `${inputId}-error`, role: "alert", children: error }) : null,
      hint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "ppt-master-dsh-hint", children: hint }) : null
    ] })
  ] });
}
function useRoving(count, active, onMove, refs) {
  return (event) => {
    let next = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (active + 1) % count;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (active - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next === null || count === 0) return;
    event.preventDefault();
    onMove(next);
    refs.current[next]?.focus();
  };
}
function Choices({ options, value, onChange, multiple, disabled, stacked, cards, label }) {
  const list = options || [];
  const selected = multiple ? value || [] : [value];
  const refs = React.useRef([]);
  const current = list.findIndex((option) => selected.includes(option.id));
  const toggle = (id) => {
    if (multiple) {
      const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
      onChange?.(next);
      return;
    }
    onChange?.(id);
  };
  const onKey = useRoving(list.length, Math.max(0, current), (index) => onChange?.(list[index].id), refs);
  const items = list.map((option, index) => {
    const checked = selected.includes(option.id);
    const classes = [];
    if (cards) classes.push("ppt-master-dsh-card", "ppt-master-dsh-radio-card");
    else classes.push(stacked ? "ppt-master-dsh-option" : "ppt-master-dsh-chip");
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
      "button",
      {
        ref: (node) => {
          refs.current[index] = node;
        },
        type: "button",
        role: multiple ? void 0 : "radio",
        "aria-checked": multiple ? void 0 : checked ? "true" : "false",
        "aria-pressed": multiple ? checked ? "true" : "false" : void 0,
        tabIndex: multiple || checked ? 0 : -1,
        disabled,
        className: classes.join(" "),
        title: option.desc || void 0,
        "data-ppt-master-dsh-option": option.id,
        onClick: () => toggle(option.id),
        children: [
          cards ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {}) : null,
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: cards ? "ppt-master-dsh-card-name" : "ppt-master-dsh-option-label", children: option.label }),
          option.desc ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { className: cards ? "ppt-master-dsh-card-note" : void 0, children: option.desc }) : null
        ]
      },
      option.id
    );
  });
  const props = { "aria-label": label, onKeyDown: multiple ? void 0 : onKey };
  if (cards) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-grid", role: "radiogroup", ...props, children: items });
  return stacked ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-options", role: multiple ? "group" : "radiogroup", ...props, children: items }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-row", role: multiple ? "group" : "radiogroup", ...props, children: items });
}
function Toggle({ label, desc, checked, onChange, disabled, id }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ppt-master-dsh-toggle", htmlFor: id, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "input",
      {
        id,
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
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-swatches", "aria-hidden": "true", children: entries.map(([role, hex]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ppt-master-dsh-swatch", style: { backgroundColor: hex }, title: `${role} ${hex}` }, role)) });
}
function Check({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `ppt-master-dsh-check${className ? ` ${className}` : ""}`, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { viewBox: "0 0 16 16", width: "12", height: "12", focusable: "false", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 8.5l3.2 3.2L13 5", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round" }) }) });
}
function Notice({ tone, children, focusRef, title, ...rest }) {
  const classes = ["ppt-master-dsh-note"];
  if (tone === "warn") classes.push("ppt-master-dsh-note-warn");
  if (tone === "error") classes.push("ppt-master-dsh-note-error");
  if (tone === "status") classes.push("ppt-master-dsh-note-status");
  const focusable = Boolean(focusRef);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "div",
    {
      ...rest,
      className: classes.join(" "),
      role: tone === "error" ? "alert" : tone === "status" ? "status" : void 0,
      tabIndex: focusable ? -1 : void 0,
      ref: focusRef,
      children: [
        title && tone === "error" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { className: "ppt-master-dsh-note-title", children: title }) : null,
        children
      ]
    }
  );
}
function CardShell({ detail, view, kicker, title, meta, headerExtra, error, children, bar, cardRef, onKeyDown }) {
  const tier = useMaterialTier();
  const fallbackRef = React.useRef(null);
  const root = cardRef || fallbackRef;
  const errorRef = React.useRef(null);
  const [under, setUnder] = React.useState(false);
  const [topUnder, setTopUnder] = React.useState(false);
  const lang = detail.lang;
  const measure = React.useCallback(() => {
    const node = root.current;
    if (!node) return;
    setUnder(node.scrollTop + node.clientHeight < node.scrollHeight - 1);
    setTopUnder(node.scrollTop > 1);
  }, []);
  React.useEffect(() => {
    measure();
    if (!root.current || typeof ResizeObserver === "undefined") return void 0;
    const observer = new ResizeObserver(measure);
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [measure, children]);
  React.useEffect(() => {
    if (!detail.focus) return;
    const frame = requestAnimationFrame(() => {
      if (detail.focus === "error") {
        (errorRef.current?.querySelector("[data-ppt-master-dsh-focus]") || errorRef.current?.firstElementChild)?.focus();
        return;
      }
      root.current?.querySelector("[data-ppt-master-dsh-focus]")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [detail.focus]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "div",
    {
      className: "ppt-master-dsh",
      lang,
      "data-ppt-master-dsh-view": view,
      "data-ppt-master-dsh-stage": detail.stage,
      "data-ppt-master-dsh-material": tier,
      "data-ppt-master-dsh-top-under": topUnder ? "1" : "0",
      "data-ppt-master-dsh-nonce": detail.nonce,
      ref: root,
      onKeyDown,
      onScroll: measure,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("style", { children: CSS2 }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { className: "ppt-master-dsh-h", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ppt-master-dsh-h-text", children: [
            kicker ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "ppt-master-dsh-kicker", children: kicker }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { tabIndex: -1, children: title }),
            meta ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "ppt-master-dsh-meta", children: meta }) : null
          ] }),
          headerExtra ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-row", children: headerExtra }) : null
        ] }),
        children,
        (bar || error) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ppt-master-dsh-footer", "data-under": under ? "1" : "0", children: [
          error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { ref: errorRef, className: "ppt-master-dsh-footer-error", children: error }) : null,
          bar ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
            "div",
            {
              className: "ppt-master-dsh-bar",
              role: "group",
              "aria-label": bar.label,
              children: [
                bar.status ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ppt-master-dsh-bar-status", id: bar.statusId, children: bar.status }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ppt-master-dsh-spacer" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ppt-master-dsh-row ppt-master-dsh-bar-actions", children: bar.actions })
              ]
            }
          ) : null
        ] })
      ]
    }
  );
}
function focusSoon(target) {
  requestAnimationFrame(() => {
    const node = typeof target === "function" ? target() : target;
    node?.focus();
  });
}

// src/Gallery.jsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var KINDS = ["brand", "style", "layout", "deck"];
function kindOfKey(key) {
  const parts = String(key).split(":");
  if (parts[0] === "library") return parts.length === 4 ? parts[2] : parts[1];
  return parts.at(-1);
}
function Gallery({ detail, t, draft, busy, onSelect, onNavigate, preview, showPreview, closePreview }) {
  const panel = detail.panel || {};
  const items = panel.items || [];
  const [query, setQuery] = React.useState(panel.query || "");
  const selectedKeys = draft.template?.selection_keys || [];
  const kind = panel.kind || "all";
  const go = (nextKind, nextQuery, offset) => onNavigate({ action: "catalog", kind: nextKind, query: nextQuery, offset });
  const range = items.length ? `${panel.offset + 1}\u2013${panel.offset + items.length}` : "0";
  const kinds = [{ id: "all", label: t.allKinds }, ...KINDS.map((id) => ({ id, label: kindName(t, id) }))];
  const composing = React.useRef(false);
  if (preview) {
    const old = selectedKeys.find((key) => kindOfKey(key) === preview.kind && key !== preview.key);
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { className: "ppt-master-dsh-detail", children: [
      preview.cover && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("img", { src: preview.cover, alt: format(t.coverAlt, { label: preview.label }) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: kindName(t, preview.kind) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h3", { children: preview.label }),
      preview.summary && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: preview.summary }),
      old && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: format(t.previousTemplate, { name: draft.template.labels?.[old] || old.split(":").at(-1) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { primary: true, disabled: busy, "data-choose-template": true, onClick: () => {
        onSelect(preview);
        closePreview();
      }, children: t.chooseTemplate })
    ] });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { "data-ppt-master-dsh-view": "gallery", "data-ppt-master-dsh-kind": kind, "aria-busy": busy, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ppt-master-dsh-toolbar", "data-ppt-master-dsh-toolbar": true, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("label", { className: "ppt-master-dsh-kind-select", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("select", { "aria-label": t.kindLabel, "data-ppt-master-dsh-focus": detail.focus === "catalog" ? "" : void 0, value: kind, disabled: busy, onChange: (event) => go(event.target.value, panel.query, 0), "data-ppt-master-dsh-kind-select": true, children: kinds.map((item) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: item.id, children: item.label }, item.id)) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("form", { className: "ppt-master-dsh-search", "data-ppt-master-dsh-search": true, onSubmit: (event) => {
        event.preventDefault();
        if (!busy && !composing.current && query.trim() !== panel.query) go(kind, query.trim(), 0);
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "input",
          {
            type: "search",
            className: "ppt-master-dsh-input",
            "aria-label": t.search,
            placeholder: t.search,
            value: query,
            disabled: busy,
            onCompositionStart: () => {
              composing.current = true;
            },
            onCompositionEnd: () => {
              composing.current = false;
            },
            onKeyDown: (event) => {
              if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.preventDefault();
            },
            onChange: (event) => setQuery(event.target.value)
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "submit", className: "ppt-master-dsh-btn", disabled: busy || query.trim() === panel.query, children: t.search })
      ] })
    ] }),
    panel.retry && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { disabled: busy, onClick: () => onNavigate({ action: "catalog", ...panel.retry }), children: t.retry }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("p", { className: "ppt-master-dsh-mono", "data-ppt-master-dsh-range": true, children: [
      range,
      " / ",
      panel.total
    ] }),
    items.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ppt-master-dsh-gallery", "data-ppt-master-dsh-grid": true, children: items.map((item) => {
      const pressed = selectedKeys.includes(item.key);
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
        "button",
        {
          type: "button",
          className: "ppt-master-dsh-tile",
          "data-selected": pressed,
          "aria-label": `${item.label} \xB7 ${kindName(t, item.kind)}${pressed ? " \xB7 " + t.selected : ""}`,
          disabled: busy,
          "data-ppt-master-dsh-template": item.key,
          onClick: () => showPreview(item),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Check, {}),
            item.cover ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("img", { src: item.cover, alt: "", loading: "lazy" }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ppt-master-dsh-ph", "aria-hidden": "true", children: (item.label || "?").slice(0, 1) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: item.label }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { children: [
              kindName(t, item.kind),
              pressed && " \xB7 " + t.selected
            ] })
          ]
        },
        item.key
      );
    }) }) : panel.retry ? null : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(Notice, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: panel.query ? format(t.emptyWithQuery, { query: panel.query }) : t.empty }),
      panel.query ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { small: true, disabled: busy, onClick: () => {
        setQuery("");
        go(kind, "", 0);
      }, "data-ppt-master-dsh-clear-search": true, children: t.clearSearch }) }) : null
    ] }),
    panel.total > panel.limit && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ppt-master-dsh-row-between", "data-ppt-master-dsh-pager": true, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ppt-master-dsh-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { small: true, disabled: busy || !panel.offset, onClick: () => go(kind, panel.query, Math.max(0, panel.offset - panel.limit)), children: t.prev }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        Button,
        {
          small: true,
          disabled: busy || panel.offset + items.length >= panel.total,
          onClick: () => go(kind, panel.query, panel.offset + panel.limit),
          children: t.next
        }
      )
    ] }) })
  ] });
}
function galleryBar({ t, labels, draft, busy, onNavigate }) {
  const selectedNames = (draft.template?.selection_keys || []).map((key) => draft.template?.labels?.[key] || key.split(":").at(-1)).filter(Boolean);
  return {
    label: labels.sec_template_choice,
    status: selectedNames.length ? format(t.selectedName, { name: selectedNames.join(" \xB7 ") }) : t.noSelection,
    actions: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { disabled: busy, onClick: () => onNavigate({ action: "back", restore: true }), "data-ppt-master-dsh-cancel": true, children: t.cancel }, "cancel"),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { primary: true, disabled: busy || !selectedNames.length, onClick: () => onNavigate({ action: "back" }), "data-ppt-master-dsh-use-selected": true, children: t.useSelected }, "use")
    ]
  };
}

// src/posters/free.webp
var free_default = "data:image/webp;base64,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";

// src/posters/brand.webp
var brand_default = "data:image/webp;base64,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";

// src/posters/style.webp
var style_default = "data:image/webp;base64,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";

// src/posters/layout.webp
var layout_default = "data:image/webp;base64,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";

// src/posters/deck.webp
var deck_default = "data:image/webp;base64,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";

// src/BasisGallery.jsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var posters = { free: free_default, brand: brand_default, style: style_default, layout: layout_default, deck: deck_default };
var directions = ["free", ...KINDS];
function BasisGallery({ t, kind, setKind, counts, selectedCount, returnToBrowse, busy, onUseFree, onBrowse }) {
  const refs = React.useRef([]);
  const active = directions.indexOf(kind);
  function name(id) {
    if (id === "free") return t.freeBasis;
    return kindName(t, id);
  }
  const onArrow = useRoving(directions.length, active, (i) => setKind(directions[i]), refs);
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "ppt-master-dsh-basis", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ppt-master-dsh-fan", "aria-hidden": "true", children: directions.map((id, i) => {
      const delta = (i - active + 7) % 5 - 2;
      const distance = Math.abs(delta);
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "img",
        {
          src: posters[id],
          alt: "",
          draggable: "false",
          "data-center": delta === 0,
          style: {
            "--d": delta,
            "--angle": delta * 6 + "deg",
            "--rise": distance * 11 + "px",
            "--scale": 1 - distance * 0.055,
            zIndex: 3 - distance
          },
          onClick: () => {
            if (!busy) setKind(id);
          }
        },
        id
      );
    }) }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ppt-master-dsh-rail", role: "radiogroup", "aria-label": t.basisTitle, onKeyDown: onArrow, children: directions.map((id, i) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      Button,
      {
        role: "radio",
        "aria-checked": id === kind,
        tabIndex: id === kind ? 0 : -1,
        disabled: busy,
        buttonRef: (node) => {
          refs.current[i] = node;
        },
        onClick: () => setKind(id),
        children: name(id)
      },
      id
    )) }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-basis-info", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { "aria-live": "polite", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h3", { children: name(kind) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: t.basisDescriptions[kind] }),
        kind === "free" && selectedCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: format(t.freeReplaces, { count: selectedCount }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { primary: true, disabled: busy, "data-basis-browse": true, "data-ppt-master-dsh-focus": returnToBrowse ? "" : void 0, onClick: kind === "free" ? onUseFree : () => onBrowse(kind), children: kind === "free" ? t.useFree : format(t.browseBasis, { name: name(kind), count: counts?.[kind] || 0 }) })
    ] })
  ] });
}

// src/SamplePage.jsx
var import_jsx_runtime4 = require("react/jsx-runtime");
var W = 1280;
var H = 720;
var M = 72;
function pick(...values) {
  return values.find((value) => typeof value === "string" && value.trim()) || values.at(-1);
}
function SamplePage({ candidate, t, imageUsage }) {
  const palette = candidate?.palette || {};
  const bg = pick(palette.background, "#ffffff");
  const primary = pick(palette.primary, "#111111");
  const accent = pick(palette.accent, primary);
  const text = pick(palette.body_text, primary);
  const soft = pick(palette.secondary_bg, "#f2f3f5");
  const alt = pick(palette.secondary_accent, accent);
  const typography = candidate?.typography || {};
  const heading = typography.heading_css || "sans-serif";
  const body = typography.body_css || heading;
  const scale = Math.min(1.6, Math.max(0.7, (Number(typography.body_size) || 24) / 24));
  const deckUsesImages = Array.isArray(imageUsage) && imageUsage.length > 0 && !imageUsage.includes("none");
  const usesImages = deckUsesImages && candidate?.image_strategy?.rendering !== "none";
  const inner = W - 2 * M;
  const imageW = usesImages ? Math.round(inner * 0.42) : 0;
  const titleSize = Math.round(46 * scale);
  const subSize = Math.round(22 * scale);
  const pointSize = Math.round(20 * scale);
  const lineGap = Math.round(52 * scale);
  const titleY = M + titleSize;
  const subY = titleY + Math.round(40 * scale);
  const pointsTop = subY + Math.round(48 * scale);
  const points = (t.samplePoints || []).slice(0, usesImages ? 3 : 4);
  const imageX = W - M - imageW;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
    "svg",
    {
      className: "ppt-master-dsh-sample-page",
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": t.layoutSample,
      "data-ppt-master-dsh-sample": true,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("rect", { width: W, height: H, fill: bg }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("rect", { x: M, y: M, width: Math.round(64 * scale), height: Math.max(4, Math.round(6 * scale)), fill: accent }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("text", { x: M, y: titleY, fontFamily: heading, fontSize: titleSize, fontWeight: 700, fill: primary, children: t.sampleTitle }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("text", { x: M, y: subY, fontFamily: body, fontSize: subSize, fill: text, opacity: 0.8, children: t.sampleSubtitle }),
        points.map((point, index) => {
          const y = pointsTop + index * lineGap;
          return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("g", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("rect", { x: M, y: y - Math.round(12 * scale), width: Math.round(12 * scale), height: Math.round(12 * scale), fill: index === 0 ? accent : alt }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("text", { x: M + Math.round(28 * scale), y, fontFamily: body, fontSize: pointSize, fill: text, children: point })
          ] }, index);
        }),
        usesImages ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("g", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("rect", { x: imageX, y: M, width: imageW, height: H - 2 * M, rx: Math.round(12 * scale), fill: soft }),
          [0.38, 0.62, 0.5, 0.86].map((share, index) => {
            const barW = Math.round((imageW - 72) / 4);
            const barH = Math.round((H - 2 * M - 120) * share);
            const x = imageX + 36 + index * barW;
            return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              "rect",
              {
                x: x + 6,
                y: H - M - 56 - barH,
                width: barW - 16,
                height: barH,
                rx: 6,
                fill: index === 3 ? accent : alt,
                opacity: index === 3 ? 1 : 0.75
              },
              index
            );
          }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("line", { x1: imageX + 36, y1: H - M - 56, x2: imageX + imageW - 36, y2: H - M - 56, stroke: text, strokeOpacity: 0.35, strokeWidth: 2 })
        ] }) : null
      ]
    }
  );
}

// src/DesignStudio.jsx
var import_jsx_runtime5 = require("react/jsx-runtime");
function sampleImage(image, roles, palette) {
  if (!image || !roles || !palette) return image;
  const svg = atob(image.split(",")[1]).replace(
    /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi,
    (paint) => palette[roles[paint]] || paint
  );
  return "data:image/svg+xml;base64," + btoa(svg);
}
var featured = ["ink-wash", "pixel-art", "dark-tech", "swiss-minimal"];
function StyleStudio({ model, draft, update, t, busy }) {
  const [expanded, setExpanded] = React.useState(false);
  const [page, setPage] = React.useState("body");
  const entries = model.visual_styles || [];
  const selected = entries.find((item) => item.id === draft.visual_style_override);
  const direction = model.directions.candidates[draft.direction];
  const source = effectivePaletteSource(model, draft);
  const palette = source === "sample" ? selected?.palette : direction.palette;
  const preview = sampleImage(
    page === "cover" ? selected?.title_cover : selected?.cover,
    selected?.paint_roles,
    source === "direction" ? palette : null
  );
  const shortlist = featured.map((id) => entries.find((item) => item.id === id)).filter(Boolean);
  if (selected && !shortlist.includes(selected)) shortlist.unshift(selected);
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Section, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("figure", { className: "ppt-master-dsh-paper", children: [
      preview ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("img", { src: preview, alt: selected.label }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(SamplePage, { candidate: direction, t, imageUsage: draft.image_usage }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("figcaption", { children: [
        selected ? t.styleSample : t.layoutSample,
        " \xB7 ",
        selected?.label || direction?.name
      ] })
    ] }),
    selected && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "ppt-master-dsh-card-note", children: selected.desc }),
    selected?.title_cover && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ppt-master-dsh-row", children: [["cover", t.coverPage], ["body", t.bodyPage]].map(([id, label]) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Button, { small: true, pressed: page === id, onClick: () => setPage(id), children: label }, id)) }),
    selected && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Swatches, { palette }),
    selected?.palette && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ppt-master-dsh-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
        Button,
        {
          small: true,
          disabled: busy || direction.keep_palette,
          pressed: source === "sample",
          onClick: () => update({ palette_source: "sample" }),
          children: t.samplePalette
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
        Button,
        {
          small: true,
          disabled: busy,
          pressed: source !== "sample",
          onClick: () => update({ palette_source: "direction" }),
          children: t.keepPalette
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ppt-master-dsh-row-between", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("strong", { children: t.deckStyle }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Button, { small: true, disabled: busy, onClick: () => setExpanded(!expanded), "aria-expanded": expanded, children: expanded ? t.collapseStyles : t.allStyles + " (" + entries.length + ")" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ppt-master-dsh-style-grid", onKeyDown: (event) => {
      if (event.key === "Escape") {
        setExpanded(false);
        event.currentTarget.previousElementSibling?.querySelector("button")?.focus();
      }
    }, children: (expanded ? entries : shortlist).map((item) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
      "button",
      {
        type: "button",
        className: "ppt-master-dsh-tile",
        "aria-pressed": item.id === selected?.id,
        disabled: busy,
        onClick: () => update({ visual_style_override: item.id, ...item.palette ? { palette_source: draft.palette_source || "sample" } : {} }),
        children: [
          item.cover && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("img", { loading: "lazy", src: item.cover, alt: "" }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("strong", { children: [
            item.label,
            item.id === selected?.id && " \u2713"
          ] })
        ]
      },
      item.id
    )) }),
    selected && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Button, { small: true, disabled: busy, onClick: () => update({ visual_style_override: "", palette_source: "", ...draft.rendering_override === "direction" ? { rendering_override: "" } : {} }), children: t.followDirection })
  ] });
}
function ImageIntent({ model, draft, update, busy, t, setUsage }) {
  const usesAi = draft.image_usage.includes("ai");
  const mode = usesAi ? draft.ai_requirement : "off";
  const rows = draft.required_assets || [];
  const [showRenderings, setShowRenderings] = React.useState(false);
  const rendering = model.renderings.find((item) => item.id === draft.rendering_override);
  const direction = model.directions.candidates[draft.direction];
  const strategy = direction?.image_strategy;
  const selected = model.visual_styles.find((item) => item.id === draft.visual_style_override);
  const paired = model.renderings.find((item) => item.id === (selected?.rendering || selected?.id));
  const theme = effectivePaletteSource(model, draft);
  const automatic = theme && !direction.keep_rendering && !draft.rendering_override ? paired : null;
  const inherited = strategy?.name || model.renderings.find((item) => item.id === strategy?.rendering)?.label;
  const active = rendering?.id || automatic?.id || strategy?.rendering;
  function newAsset() {
    return { id: "ai-" + Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => v.toString(16).padStart(2, "0")).join(""), page: 1, purpose: t.coverImage };
  }
  function choose(value) {
    const sources = draft.image_usage.filter((id) => id !== "none" && id !== "ai");
    if (value !== "off") sources.unshift("ai");
    setUsage(sources.length ? sources : ["none"], {
      ai_requirement: value === "required" ? "required" : "allowed",
      required_assets: value === "required" && !rows.length ? [newAsset()] : rows
    });
  }
  function patch(index, change) {
    update({ required_assets: rows.map((row, i) => i === index ? { ...row, ...change } : row) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Section, { title: t.aiPictures, children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ppt-master-dsh-row", children: [["off", t.noAi], ["allowed", t.optionalAi], ["required", t.requiredAi]].map(([id, label]) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Button, { small: true, pressed: mode === id, disabled: busy, onClick: () => choose(id), children: label }, id)) }),
    mode === "required" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ppt-master-dsh-stage", children: [
      rows.map((row, index) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ppt-master-dsh-asset", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
          t.targetPage,
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            "input",
            {
              className: "ppt-master-dsh-input",
              type: "number",
              min: "1",
              disabled: busy,
              value: row.page || "",
              onChange: (e) => patch(index, { page: Number(e.target.value) })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
          t.imagePurpose,
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            "input",
            {
              className: "ppt-master-dsh-input",
              disabled: busy,
              value: row.purpose,
              onChange: (e) => patch(index, { purpose: e.target.value })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Button, { small: true, disabled: busy || rows.length === 1, onClick: () => update({ required_assets: rows.filter((_, i) => i !== index) }), children: t.removeAsset })
      ] }, row.id)),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Button, { small: true, disabled: busy, onClick: () => update({ required_assets: [...rows, newAsset()] }), children: t.addAsset })
    ] }),
    usesAi && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ppt-master-dsh-stage", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ppt-master-dsh-row-between", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("strong", { children: t.rendering }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
          Button,
          {
            small: true,
            disabled: busy || direction.locked_rendering,
            "aria-expanded": showRenderings,
            onClick: () => setShowRenderings(!showRenderings),
            children: rendering?.label || automatic?.label || inherited || t.followDirection
          }
        )
      ] }),
      paired && !direction.locked_rendering && paired.id !== active && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Button, { small: true, disabled: busy, onClick: () => update({ rendering_override: theme && !direction.keep_rendering ? "" : paired.id }), children: [
        t.matchIllustration,
        " \xB7 ",
        paired.label
      ] }),
      showRenderings && !direction.locked_rendering && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ppt-master-dsh-style-grid", children: model.renderings.map((item) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
          "button",
          {
            type: "button",
            className: "ppt-master-dsh-tile",
            disabled: busy,
            "aria-pressed": active === item.id,
            onClick: () => update({ rendering_override: item.id }),
            children: [
              item.cover && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("img", { src: item.cover, loading: "lazy", alt: "" }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("strong", { children: item.label })
            ]
          },
          item.id
        )) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Button, { small: true, disabled: busy, onClick: () => {
          update({ rendering_override: theme ? "direction" : "" });
          setShowRenderings(false);
        }, children: t.followDirection })
      ] })
    ] })
  ] });
}

// src/ConfirmCard.jsx
var import_jsx_runtime6 = require("react/jsx-runtime");
var STAGE1_CORE = ["audience", "communication_intent", "core_message"];
var PROSE_LABEL = {
  audience: "fieldAudience",
  communication_intent: "fieldIntent",
  audience_outcome: "fieldOutcome",
  core_message: "fieldCore",
  delivery_context: "fieldContext",
  artifact_afterlife: "fieldAfterlife",
  content_divergence: "fieldDivergence"
};
var KEY_LABEL = {
  canvas: "fieldCanvas",
  template: "fieldTemplate",
  direction: "fieldDirection",
  page_count: "fieldPages",
  delivery_purpose: "fieldPurpose",
  image_usage: "fieldImages",
  image_notes: "fieldImageNotes",
  image_ai_path: "fieldAiPath",
  generation_mode: "fieldMode",
  refine_spec: "fieldRefine",
  design_spec_depth: "fieldDepth",
  proactive_speaker_notes: "fieldNotes",
  proactive_custom_animations: "fieldAnimations",
  proactive_narration_audio: "fieldNarration",
  template_application: "fieldApplication"
};
var TEMPLATE_WORDS = /template|workspace|模板|範本|テンプレート/i;
function keyLabel(t, key) {
  const [name, field] = key.split(".");
  if (name === "prose") return t[PROSE_LABEL[field]] || field;
  return t[KEY_LABEL[name]] || name;
}
function startDraft(detail, model) {
  const echoed = detail.draft;
  if (echoed && typeof echoed === "object" && Object.keys(echoed).length) return echoed;
  const stored = readDraft(draftKey(detail));
  if (stored) return stored;
  return stageInitial(detail.stage, model);
}
function ConfirmCard({ detail, pending, question }) {
  const t = strings(detail.lang);
  const lang = detail.lang;
  const model = detail.model || {};
  const labels = model.labels || {};
  const key = draftKey(detail);
  const isStage1 = detail.stage === 1;
  const initial = stageInitial(detail.stage, model);
  const [draft, setDraft] = React.useState(() => startDraft(detail, model));
  const [busy, setBusy] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState(null);
  const [failure, setFailure] = React.useState(null);
  const [invalid, setInvalid] = React.useState(null);
  const sending = React.useRef(false);
  const templateRef = React.useRef(null);
  const errorRef = React.useRef(null);
  const [origin, originKind, originControl] = String(detail.focus || "").split(":");
  const [basis, setBasis] = React.useState(() => origin === "basis" && ["free", ...KINDS].includes(originKind) ? originKind : null);
  const [preview, setPreview] = React.useState(null);
  const shell = React.useRef(null);
  const listPosition = React.useRef(null);
  const selectionKeys = draft.template?.selection_keys || [];
  const totalTemplates = Object.values(model.template?.counts || {}).reduce((a, b) => a + b, 0) + (model.template?.explicit?.length || 0);
  const focusInCard = (selector) => focusSoon(() => shell.current?.querySelector(selector));
  function closeBasis() {
    setBasis(null);
    focusInCard("[data-basis-edit]");
  }
  function showPreview(item) {
    listPosition.current = { top: shell.current.scrollTop, key: item.key };
    setPreview(item);
  }
  function closePreview() {
    setPreview(null);
  }
  React.useLayoutEffect(() => {
    const card = shell.current;
    if (preview) {
      card.scrollTop = 0;
      card.querySelector(".ppt-master-dsh-h h2")?.focus({ preventScroll: true });
    } else if (listPosition.current) {
      const { top, key: key2 } = listPosition.current;
      card.scrollTop = top;
      card.querySelector(`[data-ppt-master-dsh-template="${CSS.escape(key2)}"]`)?.focus({ preventScroll: true });
      listPosition.current = null;
    }
  }, [preview]);
  const edited = editedKeys(draft, initial);
  React.useEffect(() => {
    if (detail.panel) return;
    if (edited.length) writeDraft(key, draft);
    else clearDraft(key);
  }, [key, draft, edited.length, detail.panel]);
  const update = (patch) => setDraft((previous) => ({ ...previous, ...patch }));
  async function send(fields, action) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setBusyAction(action || null);
    setFailure(null);
    setInvalid(null);
    try {
      await answer(pending, question, envelope(detail, { ...fields, draft }));
      clearDraft(key);
    } catch (error) {
      setFailure(error?.message || t.failedToSend);
      setBusy(false);
      setBusyAction(null);
      sending.current = false;
    }
  }
  function selectTemplate(item) {
    if (selectionKeys.includes(item.key)) return;
    const kind = item.kind || kindOfKey(item.key);
    const label = item.label || item.id || kind;
    const kept = (draft.template.selection_keys || []).filter((existing) => kindOfKey(existing) !== kind);
    update({
      template: {
        ...draft.template,
        mode: "templates",
        selection_keys: [...kept, item.key],
        labels: { ...draft.template.labels, [item.key]: label }
      }
    });
  }
  function clearTemplateKind(kind) {
    const keys = selectionKeys.filter((existing) => kindOfKey(existing) !== kind);
    update({
      template: {
        ...draft.template,
        mode: keys.length ? "templates" : "free_design",
        selection_keys: keys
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
      focusSoon(() => templateRef.current?.querySelector("[data-ppt-master-dsh-focus]"));
      templateRef.current?.scrollIntoView({ block: "center" });
      return;
    }
    send({ action: "submit", selection }, "submit");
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
    if (model.design_version >= 2) {
      const paletteSource = effectivePaletteSource(model, draft);
      if (paletteSource) selection.palette_source = paletteSource;
      selection.visual_style_override = draft.visual_style_override || "";
      selection.image_notes_origin = draft.image_notes_origin || "recommended";
      if (selection.image_usage.includes("ai")) {
        selection.rendering_override = draft.rendering_override || "";
        selection.ai_requirement = draft.ai_requirement || "allowed";
        if (selection.ai_requirement === "required") selection.required_assets = draft.required_assets;
      }
    }
    if (model.delivery_purpose?.visible) selection.delivery_purpose = draft.delivery_purpose;
    if (selection.image_usage.includes("ai")) selection.image_ai_path = draft.image_ai_path;
    if (model.template_application?.visible) selection.template_application = draft.template_application ?? "";
    send({ action: "submit", selection }, "submit");
  }
  const kicker = isStage1 ? labels.stage_anchors : labels.stage_final_plan;
  const title = isStage1 ? t.stage1Question : t.stage2Question;
  const split = !isStage1 && draft.generation_mode === "split";
  const submitLabel = isStage1 ? t.confirmStage1 : split ? t.confirmStage2Split : t.confirmStage2;
  const blocked = busy || detail.projectionOk === false || Boolean(draft.review_image_notes);
  const serverError = detail.error || null;
  const templateError = serverError && detail.errorKind === "rejected" && TEMPLATE_WORDS.test(serverError) ? serverError : null;
  const nearAction = serverError && !templateError ? serverError : null;
  const restored = detail.restored;
  const navigate = (fields) => send({ ...fields, draft }, "navigate");
  const fieldNames = (keys) => joinList(lang, (keys || []).map((name) => keyLabel(t, name)));
  const saveLater = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
    Button,
    {
      disabled: busy,
      onClick: () => send({ action: "save" }, "save"),
      busy: busyAction === "save",
      busyLabel: t.sendingSave,
      "data-ppt-master-dsh-save": true,
      children: t.saveLater
    }
  );
  const primary = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
    Button,
    {
      primary: true,
      onClick: isStage1 ? submitStage1 : submitStage2,
      disabled: blocked,
      busy: busyAction === "submit",
      busyLabel: t.sendingSubmit,
      "data-ppt-master-dsh-submit": true,
      children: submitLabel
    }
  );
  const leave = detail.errorKind === "save_failed" || detail.errorKind === "save_conflict" ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { disabled: busy, onClick: () => send({ action: "later" }, "later"), "data-ppt-master-dsh-leave": true, children: t.leaveNoSave }) : null;
  const formBar = detail.panel ? galleryBar({ detail, t, labels, draft, busy, onNavigate: navigate }) : {
    status: !isStage1 && model.design_version >= 2 ? [
      model.visual_styles.find((item) => item.id === draft.visual_style_override)?.label || model.directions.candidates[draft.direction]?.name,
      draft.page_count,
      draft.image_usage.includes("ai") && draft.ai_requirement === "required" ? t.requiredAi + " \xD7 " + draft.required_assets.length : ""
    ].filter(Boolean).join(" \xB7 ") : edited.length ? format(t.editedCount, { count: edited.length }) : t.recommendKept,
    statusId: "pptmdsh-confirm-status",
    label: t.settingsLabel,
    actions: [leave, saveLater, primary]
  };
  const browse = (kind) => navigate({
    action: "catalog",
    kind,
    offset: 0,
    query: "",
    origin: basis ? `basis:${basis}:${kind === "all" ? "all" : "browse"}` : "template:all"
  });
  const allTemplates = /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    Button,
    {
      className: "ppt-master-dsh-link",
      disabled: busy,
      onClick: () => browse("all"),
      "data-ppt-master-dsh-focus": ["template:all", `basis:${basis}:all`].includes(detail.focus) ? "" : void 0,
      children: [
        t.allTemplates,
        " (",
        totalTemplates,
        ")"
      ]
    }
  );
  let bar = formBar;
  if (basis && !detail.panel) {
    bar = {
      label: t.currentDraft,
      status: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("small", { children: t.currentDraft }),
        selectionKeys.length ? selectionKeys.map((k) => draft.template.labels?.[k] || k.split(":").at(-1)).join(" \xB7 ") : t.freeBasis
      ] }),
      actions: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { onClick: closeBasis, disabled: busy, children: t.backBrief })
    };
  } else if (preview) {
    bar = null;
  }
  if (busyAction === "navigate" && bar) bar = { ...bar, status: t.opening };
  function escape(event) {
    if (event.key !== "Escape" || event.nativeEvent.isComposing || busy || !basis && !detail.panel) return;
    event.preventDefault();
    event.stopPropagation();
    if (preview) closePreview();
    else if (detail.panel) navigate({ action: "back", restore: true });
    else closeBasis();
  }
  const errorNode = nearAction || failure ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Notice, { tone: "error", title: t.errorTitleConfirm, focusRef: errorRef, "data-ppt-master-dsh-error": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { "data-ppt-master-dsh-focus": true, tabIndex: -1, children: nearAction || failure }) }) : null;
  const restoredBanner = restored ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Notice, { tone: "status", "data-ppt-master-dsh-restored": true, children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { "data-ppt-master-dsh-focus": detail.focus === "resume" ? "" : void 0, tabIndex: -1, children: [
      t.restoredDraft,
      " ",
      fieldNames(restored.edited)
    ] }),
    restored.changedRecommendation && restored.changed?.length ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { children: [
      restored.conflicts?.length ? t.conflictsHint : t.recommendationChanged,
      " ",
      fieldNames(restored.conflicts?.length ? restored.conflicts : restored.changed),
      restored.conflicts?.length ? "" : `\u3002${t.unchangedHint}`
    ] }) : null
  ] }) : null;
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    CardShell,
    {
      detail,
      view: "confirm",
      cardRef: shell,
      onKeyDown: escape,
      kicker: basis || detail.panel ? null : kicker,
      title: preview ? t.previewTemplate : detail.panel ? t.catalogTitle : basis ? t.basisTitle : title,
      meta: basis || detail.panel ? null : detail.projectName,
      headerExtra: preview ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { onClick: closePreview, children: t.backResults }) : basis && !detail.panel ? allTemplates : null,
      error: errorNode,
      bar,
      children: [
        !basis && !detail.panel && restoredBanner,
        detail.projectionOk === false ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Notice, { tone: "warn", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: t.projectionBroken }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "ppt-master-dsh-mono", children: detail.projectionError })
        ] }) : null,
        detail.panel ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Gallery,
          {
            detail,
            t,
            draft,
            busy,
            onSelect: selectTemplate,
            onNavigate: navigate,
            preview,
            showPreview,
            closePreview
          }
        ) : basis ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          BasisGallery,
          {
            t,
            kind: basis,
            setKind: setBasis,
            counts: model.template?.counts,
            selectedCount: selectionKeys.length,
            returnToBrowse: originControl === "browse",
            busy,
            onBrowse: browse,
            onUseFree: () => {
              update({ template: { ...draft.template, mode: "free_design", selection_keys: [], labels: {} } });
              closeBasis();
            }
          }
        ) : isStage1 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Stage1,
          {
            model,
            labels,
            t,
            draft,
            busy,
            update,
            invalid: invalid || templateError,
            focusKind: String(detail.focus || "").startsWith("template:") ? detail.focus.slice("template:".length) : null,
            templateRef,
            allTemplates,
            onEdit: () => {
              const kind = kindOfKey(selectionKeys[0] || "");
              setBasis(KINDS.includes(kind) ? kind : "free");
              focusInCard(".ppt-master-dsh-rail [aria-checked=true]");
            },
            onSelectTemplate: selectTemplate,
            onClearKind: clearTemplateKind
          }
        ) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Stage2, { model, labels, t, draft, busy, update })
      ]
    }
  );
}
function Stage1({ model, labels, t, draft, busy, update, invalid, focusKind, templateRef, allTemplates, onEdit, onSelectTemplate, onClearKind }) {
  const template = draft.template || { mode: "free_design", selection_keys: [], labels: {} };
  const explicit = model.template?.explicit || [];
  const selectedKeys = template.selection_keys || [];
  const usesTemplates = template.mode === "templates";
  const templateErrorRef = React.useRef(null);
  const name = (kind) => kindName(t, kind);
  const core = (model.prose || []).filter((field) => STAGE1_CORE.includes(field.key));
  const extra = (model.prose || []).filter((field) => !STAGE1_CORE.includes(field.key));
  const summary = usesTemplates ? selectedKeys.length ? format(t.templateSelectedSummary, { count: selectedKeys.length }) : t.noSelection : t.freeDesignSummary;
  const proseField = (field) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
    TextField,
    {
      inputId: `ppt-master-dsh-prose-${field.key}`,
      name: field.key,
      label: field.label,
      value: draft.prose?.[field.key] ?? "",
      placeholder: field.placeholder,
      rows: 3,
      locked: field.locked,
      disabled: busy,
      onChange: (value) => update({ prose: { ...draft.prose, [field.key]: value } })
    },
    field.key
  );
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "ppt-master-dsh-sec", ref: templateRef, "data-ppt-master-dsh-template": true, "aria-labelledby": "pptmdsh-template-title", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("h3", { className: "ppt-master-dsh-sec-title", id: "pptmdsh-template-title", children: [
        t.basisTitle,
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-badge", "data-ppt-master-dsh-template-summary": true, children: summary })
      ] }),
      invalid ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Notice, { tone: "error", focusRef: templateErrorRef, "data-ppt-master-dsh-template-error": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { "data-ppt-master-dsh-focus": true, tabIndex: -1, children: invalid }) }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Button,
          {
            onClick: onEdit,
            disabled: busy,
            "data-basis-edit": true,
            "data-ppt-master-dsh-focus": focusKind && focusKind !== "all" ? "" : void 0,
            children: t.editBasis
          }
        ),
        allTemplates
      ] }),
      selectedKeys.map((key) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
        "div",
        {
          className: "ppt-master-dsh-row-between ppt-master-dsh-picked",
          "data-ppt-master-dsh-selected-kind": kindOfKey(key),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
              name(kindOfKey(key)),
              " \xB7 ",
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: template.labels?.[key] || key.split(":").at(-1) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
              Button,
              {
                small: true,
                disabled: busy,
                onClick: () => onClearKind(kindOfKey(key)),
                "aria-label": t.removeAsset + " \xB7 " + name(kindOfKey(key)),
                children: t.removeAsset
              }
            )
          ]
        },
        key
      )),
      explicit.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "ppt-master-dsh-hint", children: labels.template_explicit_hint }),
        explicit.map((item) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Toggle,
          {
            id: `ppt-master-dsh-explicit-${item.key.replace(/[^A-Za-z0-9_-]/g, "_")}`,
            label: `${item.label} \xB7 ${name(item.kind)} (${labels.template_source_explicit})`,
            desc: item.path,
            checked: selectedKeys.includes(item.key),
            disabled: busy,
            onChange: (checked) => checked ? onSelectTemplate(item) : onClearKind(item.kind)
          },
          item.key
        ))
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Section, { title: t.goalSection, children: core.map(proseField) }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Section, { collapsible: true, summary: t.moreSettings, hint: t.moreSettingsHint, children: [
      extra.map(proseField),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-field-label", id: "pptmdsh-canvas-label", children: labels.sec_canvas }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Choices,
          {
            label: labels.sec_canvas,
            options: model.canvas?.options || [],
            value: draft.canvas,
            onChange: (canvas) => update({ canvas }),
            disabled: busy
          }
        )
      ] })
    ] })
  ] });
}
function DirectionCards({ candidates, value, onChange, disabled, label, t, imageUsage, labels }) {
  const refs = React.useRef([]);
  const active = Math.max(0, candidates.findIndex((candidate) => candidate.index === value));
  const onKey = useRoving(candidates.length, active, (index) => onChange(candidates[index].index), refs);
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "ppt-master-dsh-directions", role: "radiogroup", "aria-label": label, onKeyDown: onKey, "data-ppt-master-dsh-directions": true, children: candidates.map((candidate, index) => {
    const checked = value === candidate.index;
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
      "button",
      {
        type: "button",
        role: "radio",
        "aria-checked": checked,
        ref: (node) => {
          refs.current[index] = node;
        },
        className: "ppt-master-dsh-card ppt-master-dsh-direction",
        disabled,
        tabIndex: checked ? 0 : -1,
        title: labels.direction_apply_hint,
        "data-ppt-master-dsh-direction": candidate.index,
        onClick: () => onChange(candidate.index),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "ppt-master-dsh-row-between", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-card-name", children: candidate.name }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "ppt-master-dsh-row", children: [
              candidate.recommended ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-badge", children: labels.recommended }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Check, {})
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "ppt-master-dsh-sample-wrap", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(SamplePage, { candidate, t, imageUsage }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-sample-caption", children: t.layoutSample })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Swatches2, { palette: candidate.palette }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-card-note", children: candidate.note })
        ]
      },
      candidate.index
    );
  }) });
}
function Stage2({ model, labels, t, draft, busy, update }) {
  const lockedDepth = draft.generation_mode === "split" || draft.refine_spec;
  const usesAi = (draft.image_usage || []).includes("ai");
  function setImageUsage(next, extra = {}) {
    const previous = draft.image_usage || [];
    const usage = extra.ai_requirement !== void 0 ? next : previous.includes("none") ? next.filter((id) => id !== "none") : next.includes("none") ? ["none"] : next;
    const patch = { image_usage: usage, ...extra };
    if (draft.image_notes_origin === "user" && draft.image_notes?.trim() && (!previous.every((id) => usage.includes(id)) || !usage.every((id) => previous.includes(id)) || extra.ai_requirement !== void 0 && extra.ai_requirement !== draft.ai_requirement)) {
      patch.review_image_notes = true;
    }
    if (model.design_version >= 2 && draft.image_notes_origin !== "user") {
      const original = model.image.usage || [];
      patch.image_notes = original.length === usage.length && usage.every((id) => original.includes(id)) ? model.image.notes : "";
    }
    update(patch);
  }
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
    model.design_version >= 2 && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(StyleStudio, { ...{ model, draft, update, t, busy } }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ImageIntent, { ...{ model, draft, update, t, busy }, setUsage: setImageUsage }),
      draft.review_image_notes && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Notice, { tone: "warn", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          TextField,
          {
            label: labels.image_usage_notes,
            value: draft.image_notes,
            disabled: busy,
            onChange: (value) => update({ image_notes: value })
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { small: true, disabled: busy, onClick: () => update({ review_image_notes: false }), children: t.confirmImageNotes })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Section, { collapsible: model.design_version >= 2, title: t.directionsLabel, hint: t.directionsHint, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      DirectionCards,
      {
        candidates: model.directions?.candidates || [],
        value: draft.direction,
        onChange: (direction) => update({ direction, ...model.directions.candidates[direction]?.locked_rendering ? { rendering_override: "" } : {} }),
        disabled: busy,
        label: labels.sec_design_directions,
        t,
        imageUsage: draft.image_usage,
        labels
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Section, { children: [
      model.delivery_purpose?.visible ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.delivery_purpose }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Choices,
          {
            label: labels.delivery_purpose,
            options: model.delivery_purpose.options || [],
            value: draft.delivery_purpose,
            onChange: (value) => update({ delivery_purpose: value }),
            disabled: busy,
            stacked: true
          }
        )
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        TextField,
        {
          inputId: "ppt-master-dsh-page-count",
          label: labels.sec_pages,
          value: draft.page_count ?? "",
          placeholder: labels.placeholder_pages,
          disabled: busy,
          onChange: (value) => update({ page_count: value })
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Section, { collapsible: true, summary: t.productionOptions, hint: t.productionOptionsHint, children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "ppt-master-dsh-sec-title", children: labels.sec_images }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        Choices,
        {
          multiple: true,
          label: labels.sec_images,
          options: model.image?.options || [],
          value: draft.image_usage || [],
          onChange: setImageUsage,
          disabled: busy
        }
      ),
      usesAi ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.image_ai_path }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Choices,
          {
            label: labels.image_ai_path,
            options: model.image?.ai_path?.options || [],
            value: draft.image_ai_path,
            onChange: (value) => update({ image_ai_path: value }),
            disabled: busy,
            stacked: true
          }
        )
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        TextField,
        {
          inputId: "ppt-master-dsh-image-notes",
          label: labels.image_usage_notes,
          value: draft.image_notes ?? "",
          placeholder: labels.image_usage_notes_placeholder,
          rows: 2,
          disabled: busy,
          onChange: (value) => update({ image_notes: value, ...model.design_version >= 2 ? { image_notes_origin: "user" } : {} })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "ppt-master-dsh-sec-title", children: labels.sec_mode }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Choices,
          {
            stacked: true,
            label: labels.sec_mode,
            options: model.production?.generation_mode?.options || [],
            value: draft.generation_mode,
            onChange: (value) => update({ generation_mode: value }),
            disabled: busy
          }
        ),
        draft.generation_mode === "split" ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "ppt-master-dsh-hint", "data-ppt-master-dsh-split-note": true, children: t.splitNote }) : null
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.sec_refine }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Toggle,
          {
            id: "ppt-master-dsh-refine",
            label: draft.refine_spec ? labels.refine_on_desc : labels.refine_off_desc,
            checked: Boolean(draft.refine_spec),
            disabled: busy,
            onChange: (value) => update({ refine_spec: value })
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-field-label", children: labels.sec_design_spec_depth }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
            Choices,
            {
              stacked: true,
              label: labels.sec_design_spec_depth,
              options: model.production?.design_spec_depth?.options || [],
              value: lockedDepth ? "complete" : draft.design_spec_depth,
              onChange: (value) => update({ design_spec_depth: value }),
              disabled: busy || lockedDepth
            }
          ),
          lockedDepth ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "ppt-master-dsh-hint", children: labels.design_spec_depth_locked }) : null
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "ppt-master-dsh-sec-title", children: labels.sec_proactive_execution }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "ppt-master-dsh-hint", children: labels.proactive_execution_hint }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        Toggle,
        {
          id: "ppt-master-dsh-notes",
          label: labels.proactive_speaker_notes,
          desc: labels.proactive_speaker_notes_desc,
          checked: Boolean(draft.proactive_speaker_notes),
          disabled: busy,
          onChange: (value) => update({ proactive_speaker_notes: value })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        Toggle,
        {
          id: "ppt-master-dsh-animations",
          label: labels.proactive_custom_animations,
          desc: labels.proactive_custom_animations_desc,
          checked: Boolean(draft.proactive_custom_animations),
          disabled: busy,
          onChange: (value) => update({ proactive_custom_animations: value })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        Toggle,
        {
          id: "ppt-master-dsh-narration",
          label: labels.proactive_narration_audio,
          desc: labels.proactive_narration_audio_desc,
          checked: Boolean(draft.proactive_narration_audio),
          disabled: busy,
          onChange: (value) => update({ proactive_narration_audio: value })
        }
      ),
      model.template_application?.visible ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "ppt-master-dsh-sec-title", children: labels.sec_template_application }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "ppt-master-dsh-hint", children: labels.template_application_hint }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          TextField,
          {
            inputId: "ppt-master-dsh-template-application",
            label: labels.sec_template_application,
            value: draft.template_application ?? "",
            placeholder: labels.placeholder_template_application,
            rows: 3,
            disabled: busy,
            onChange: (value) => update({ template_application: value })
          }
        )
      ] }) : null
    ] })
  ] });
}
function Swatches2({ palette }) {
  const entries = Object.entries(palette || {}).filter(([, hex]) => typeof hex === "string" && hex);
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "ppt-master-dsh-swatches", "aria-hidden": "true", children: entries.map(([role, hex]) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-swatch", style: { backgroundColor: hex } }, role)) });
}

// src/PreviewCard.jsx
var import_jsx_runtime7 = require("react/jsx-runtime");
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
var PURPOSE_TITLE = { stage: "title", final: "titleFinal", delivered: "titleDelivered" };
var PURPOSE_LABEL = { stage: "purposeStage", final: "purposeFinal", delivered: "purposeDelivered" };
var same2 = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
var pageNo = (slide, position) => slide.index ?? position + 1;
function PreviewCard({ detail, pending, question }) {
  const t = strings(detail.lang);
  const lang = detail.lang;
  const preview = detail.preview || {};
  const purpose = PURPOSE_TITLE[preview.purpose] ? preview.purpose : "final";
  const slides = preview.slides || [];
  const failed = preview.failed || [];
  const delivered = preview.delivered || null;
  const restored = preview.draft || null;
  const diff = restored?.diff || null;
  const batch = preview.batch || {
    from: slides.length ? pageNo(slides[0], 0) : 0,
    to: slides.length ? pageNo(slides[slides.length - 1], slides.length - 1) : 0,
    of: slides.length
  };
  const uid = `pptmdsh-${String(detail.nonce).slice(0, 8)}`;
  const key = previewDraftKey(detail, purpose, slides.map((slide, position) => pageNo(slide, position)));
  const sessionId = detail.session?.id;
  const [start] = React.useState(() => {
    if (restored?.requests?.length) return { page: restored.page, requests: restored.requests, source: "project" };
    const local = readDraft(key);
    if (local?.requests?.length) {
      return {
        page: local.page,
        requests: local.requests,
        source: same2(local.signature, preview.signature) ? "local" : "local-stale"
      };
    }
    return { page: restored?.page, requests: [], source: null };
  });
  const pageAt = (index) => slides.findIndex((slide, position) => pageNo(slide, position) === index);
  const [selected, setSelected] = React.useState(() => {
    const at = pageAt(start.page);
    return at > 0 ? at : 0;
  });
  const [requests, setRequests] = React.useState(start.requests);
  const [busy, setBusy] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState(null);
  const [failure, setFailure] = React.useState(null);
  const [opening, setOpening] = React.useState(null);
  const [openError, setOpenError] = React.useState(null);
  const sending = React.useRef(false);
  const addRef = React.useRef(null);
  const errorRef = React.useRef(null);
  const tabRefs = React.useRef([]);
  const textRefs = React.useRef([]);
  const current = slides[Math.min(selected, slides.length - 1)];
  const currentIndex = current ? pageNo(current, selected) : null;
  const url = useSvgUrl(current?.svg);
  const snapshot = useCardSnapshot(pending);
  const countdown = snapshot?.countdown ?? void 0;
  const held = countdown !== void 0 && snapshot.waitState !== "counting" && snapshot.waitState !== "continued";
  const live = requests.filter((request) => request.text.trim());
  const flaggedPages = /* @__PURE__ */ new Set([...diff?.changed || [], ...diff?.removed || []]);
  const isFlagged = (request) => Boolean(start.source === "local-stale" && request.index != null) || request.index != null && flaggedPages.has(request.index);
  const firstFlagged = requests.findIndex((request) => isFlagged(request));
  React.useEffect(() => {
    if (requests.length) writeDraft(key, { page: currentIndex, requests, signature: preview.signature });
    else clearDraft(key);
  }, [key, requests, currentIndex, preview.signature]);
  async function send(fields, action) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setBusyAction(action || null);
    setFailure(null);
    try {
      await answer(pending, question, envelope(detail, fields));
      clearDraft(key);
    } catch (error) {
      setFailure(error?.message || t.failedToSend);
      setBusy(false);
      setBusyAction(null);
      sending.current = false;
    }
  }
  async function open(address, target) {
    setOpening(target);
    setOpenError(null);
    const result = address ? await openResource(address) : { ok: false, reason: "unavailable" };
    setOpening(null);
    if (!result.ok) setOpenError({ target, reason: result.reason });
  }
  const engage = () => pending?.engage?.();
  const takeTime = () => pending?.takeTime?.();
  function addRequest() {
    engage();
    const bound = { index: currentIndex, file: current?.file ?? null };
    setRequests((previous) => [...previous, { ...bound, text: "" }]);
    const at = requests.length;
    focusSoon(() => textRefs.current[at] ?? addRef.current);
  }
  function removeRequest(index) {
    setRequests((previous) => previous.filter((_item, position) => position !== index));
    focusSoon(addRef.current);
  }
  function updateRequest(index, patch) {
    setRequests((previous) => previous.map((item, position) => position === index ? { ...item, ...patch } : item));
  }
  function payloadRequests() {
    return requests.filter((request) => request.text.trim()).map((request) => ({ index: request.index ?? null, file: request.file ?? null, text: request.text.trim() }));
  }
  function fixPage(page) {
    const repair = { index: page.index ?? null, file: page.file ?? null, text: format(t.fixRequest, { error: page.error }) };
    send({ action: "revise", requests: [...payloadRequests(), repair] }, "revise");
  }
  const onTabKey = useRoving(slides.length, Math.min(selected, Math.max(0, slides.length - 1)), (next) => {
    setSelected(next);
  }, tabRefs);
  const warnings = slides.flatMap((slide, position) => (slide.warnings || []).map((warning) => ({
    position,
    text: [warning.icon ? `icon ${warning.icon}` : "", warning.image ? `image ${warning.image}` : "", warning.reason].filter(Boolean).join(": ")
  })));
  const fileName = delivered ? (delivered.openable || delivered.path || "").split("/").at(-1) : null;
  const meta = purpose === "delivered" ? [detail.projectName, fileName].filter(Boolean).join(" \xB7 ") : `${detail.projectName} \xB7 ${format(t.pageOf, { total: preview.total ?? slides.length })}`;
  const statusId = `${uid}-status`;
  const blockedBy = { "aria-describedby": statusId };
  const statusText = live.length ? `${format(t.pendingCount, { count: live.length })} \xB7 ${t.resolveFirst}` : purpose === "delivered" ? format(t.pagesInDeck, { total: preview.total ?? slides.length }) : format(t.pageOfBatch, { from: batch.from, to: batch.to, total: preview.total ?? slides.length }) + (preview.more ? ` \xB7 ${t.batchNote}` : purpose === "final" ? ` \xB7 ${t.approveFinalHint}` : "");
  const save = /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
    Button,
    {
      disabled: busy,
      onClick: () => send({ action: "save", draft: { page: currentIndex, requests } }, "save"),
      busy: busyAction === "save",
      busyLabel: t.sendingSave,
      "data-ppt-master-dsh-save": true,
      children: t.saveLater
    },
    "save"
  );
  const revise = (primary) => requests.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
    Button,
    {
      primary,
      disabled: busy || !live.length,
      onClick: () => send({ action: "revise", requests: payloadRequests() }, "revise"),
      busy: busyAction === "revise",
      busyLabel: t.sendingRevise,
      "data-ppt-master-dsh-revise": true,
      children: t.revise
    },
    "revise"
  ) : null;
  const forward = (label, action, fields, extraDisabled = false) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
    Button,
    {
      primary: !live.length,
      disabled: busy || Boolean(live.length) || extraDisabled,
      onClick: () => send(fields, action),
      busy: busyAction === action,
      busyLabel: t.sendingSubmit,
      ...blockedBy,
      "data-ppt-master-dsh-approve": true,
      children: label
    },
    action
  );
  let actions;
  if (purpose === "delivered") {
    actions = [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Button, { disabled: busy, onClick: () => send({ action: "close" }, "close"), "data-ppt-master-dsh-close": true, children: t.endView }, "close"),
      requests.length ? null : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Button, { disabled: busy || !slides.length, onClick: addRequest, "data-ppt-master-dsh-feedback": true, children: t.feedback }, "feedback"),
      revise(true),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        Button,
        {
          primary: !live.length,
          disabled: busy || !delivered?.openable,
          onClick: () => open(resourceAddress(sessionId, delivered?.openable), "deck"),
          busy: opening === "deck",
          busyLabel: t.opening,
          "data-ppt-master-dsh-open-deck": true,
          children: t.openPptx
        },
        "open"
      )
    ];
  } else if (purpose === "stage") {
    actions = [save, revise(Boolean(live.length)), forward(t.continueStage, "skip", { action: "skip" })];
  } else {
    actions = [
      save,
      revise(Boolean(live.length)),
      preview.more ? forward(t.nextBatch, "next", { action: "next" }) : forward(t.approveFinal, "approve", { action: "approve" }, failed.length > 0 || !slides.length || preview.assets?.some((asset) => asset.status !== "Placed"))
    ];
  }
  if (preview.errorKind === "save_failed" || preview.errorKind === "save_conflict") {
    actions = [/* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Button, { disabled: busy, onClick: () => send({ action: "later" }, "later"), children: t.leaveNoSave }, "leave"), ...actions];
  }
  const restoredBanner = start.source && requests.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(Notice, { tone: "status", children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { "data-ppt-master-dsh-focus": firstFlagged < 0 && detail.focus === "resume" ? "" : void 0, tabIndex: -1, children: format(t.restored, { count: requests.filter((request) => request.text.trim()).length }) }),
    diff?.changed?.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("p", { children: [
      t.pageChanged,
      " ",
      joinList(lang, diff.changed.map((index) => format(t.page, { index })))
    ] }) : null,
    diff?.removed?.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("p", { children: [
      t.pageRemoved,
      " ",
      joinList(lang, diff.removed.map((index) => format(t.page, { index })))
    ] }) : null,
    firstFlagged >= 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      Button,
      {
        small: true,
        onClick: () => focusSoon(() => textRefs.current[firstFlagged]),
        "data-ppt-master-dsh-focus": detail.focus === "resume" ? "" : void 0,
        children: t.checkChanges
      }
    ) }) : null
  ] }) : null;
  const errorNode = preview.error ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(Notice, { tone: "error", title: t.errorTitle, focusRef: errorRef, children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { "data-ppt-master-dsh-focus": true, tabIndex: -1, children: preview.error }),
    preview.errorDetail ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "ppt-master-dsh-note-detail", children: preview.errorDetail }) : null
  ] }) : failure ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Notice, { tone: "error", title: t.errorTitle, focusRef: errorRef, children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { "data-ppt-master-dsh-focus": true, tabIndex: -1, children: failure }) }) : openError?.target === "deck" ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(Notice, { tone: "error", title: t.failedToOpen, focusRef: errorRef, children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { "data-ppt-master-dsh-focus": true, tabIndex: -1, children: openError.reason }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "ppt-master-dsh-mono", children: format(t.fileAt, { path: delivered?.path || "" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Button, { small: true, onClick: () => open(resourceAddress(sessionId, delivered?.openable), "deck"), "data-ppt-master-dsh-retry": true, children: t.retry }) })
  ] }) : null;
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
    CardShell,
    {
      detail,
      view: "preview",
      kicker: t[PURPOSE_LABEL[purpose]],
      title: t[PURPOSE_TITLE[purpose]],
      meta,
      error: errorNode,
      bar: { status: statusText, statusId, label: t[PURPOSE_LABEL[purpose]], actions },
      headerExtra: countdown !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ppt-master-dsh-mono", "data-ppt-master-dsh-countdown": true, children: held ? t.pausedHint : format(t.countdownHint, { seconds: Math.ceil(countdown.remainingMs / 1e3) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Button, { small: true, disabled: busy, onClick: takeTime, children: t.takeTime })
      ] }) : preview.budget_s ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ppt-master-dsh-mono", children: format(t.budgetHint, { seconds: preview.budget_s }) }) : null,
      children: [
        restoredBanner,
        purpose === "final" && preview.confirmedStyle && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("details", { className: "ppt-master-dsh-details", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("summary", { className: "ppt-master-dsh-summary", children: [
            t.styleSample,
            " \xB7 ",
            preview.confirmedStyle.label
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("figure", { className: "ppt-master-dsh-paper", children: [
            preview.confirmedStyle.cover && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("img", { src: preview.confirmedStyle.cover, alt: preview.confirmedStyle.label }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("figcaption", { children: preview.confirmedStyle.desc })
          ] })
        ] }),
        preview.assets?.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { "aria-label": t.aiPictures, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: t.aiPictures }),
          preview.assets.map((asset) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("p", { children: [
            format(t.page, { index: asset.page }),
            " \xB7 ",
            asset.purpose,
            " \xB7 ",
            t.assetStates?.[asset.status] || asset.status
          ] }, asset.id))
        ] }),
        slides.length ? null : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Notice, { tone: "warn", children: t.nothingToShow }),
        delivered && purpose === "delivered" ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "ppt-master-dsh-file", "data-ppt-master-dsh-file": true, children: delivered.path }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Notice, { children: t.previewSource })
        ] }) : null,
        failed.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(Notice, { tone: "warn", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: purpose === "final" ? t.brokenPages : t.failedSlides }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("ul", { children: failed.map((page) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("li", { children: [
            page.index ? `${format(t.page, { index: page.index })} \xB7 ` : "",
            page.file,
            " \u2014 ",
            page.error,
            purpose === "final" ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
              " ",
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Button, { small: true, disabled: busy, onClick: () => fixPage(page), "data-ppt-master-dsh-fix": page.file, children: page.index ? format(t.fixPage, { index: page.index }) : t.feedback })
            ] }) : null
          ] }, page.file)) })
        ] }) : null,
        slides.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "div",
            {
              className: "ppt-master-dsh-stage",
              role: "tabpanel",
              id: `${uid}-panel`,
              "aria-labelledby": `${uid}-tab-${selected}`,
              "data-ppt-master-dsh-stage-current": current.file,
              children: [
                current.omitted ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Notice, { tone: "warn", children: t.omittedNote }) : null,
                url ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("img", { src: url, alt: format(t.page, { index: currentIndex }) }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "ppt-master-dsh-mono", children: t.loading }),
                current.openable ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ppt-master-dsh-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                    Button,
                    {
                      small: true,
                      disabled: busy,
                      onClick: () => open(resourceAddress(sessionId, current.openable), "page"),
                      busy: opening === "page",
                      busyLabel: t.opening,
                      "data-ppt-master-dsh-open-page": true,
                      children: t.openSidebar
                    }
                  ),
                  openError?.target === "page" ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "ppt-master-dsh-mono", role: "alert", children: [
                      t.failedToOpen,
                      " ",
                      openError.reason
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Button, { small: true, onClick: () => open(resourceAddress(sessionId, current.openable), "page"), "data-ppt-master-dsh-retry": true, children: t.retry })
                  ] }) : null
                ] }) : null
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ppt-master-dsh-film", role: "tablist", "aria-label": t.thumbsLabel, onKeyDown: onTabKey, "data-ppt-master-dsh-thumbs": true, children: slides.map((slide, position) => {
            const index = pageNo(slide, position);
            return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
              "button",
              {
                type: "button",
                role: "tab",
                id: `${uid}-tab-${position}`,
                ref: (node) => {
                  tabRefs.current[position] = node;
                },
                className: "ppt-master-dsh-thumb",
                "aria-selected": position === selected,
                "aria-controls": `${uid}-panel`,
                tabIndex: position === selected ? 0 : -1,
                "aria-label": format(t.page, { index }),
                "data-ppt-master-dsh-slide": slide.file,
                onClick: () => setSelected(position),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(SlideImage, { svg: slide.svg }),
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: format(t.page, { index }) })
                ]
              },
              slide.file
            );
          }) })
        ] }) : null,
        warnings.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(Notice, { tone: "warn", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: t.warnings }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("ul", { children: warnings.map((warning, position) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("li", { children: [
            format(t.page, { index: pageNo(slides[warning.position], warning.position) }),
            ": ",
            warning.text
          ] }, `${warning.position}-${position}`)) })
        ] }) : null,
        purpose === "delivered" && !requests.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "ppt-master-dsh-hint", children: t.feedbackHint }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: "ppt-master-dsh-requests", "aria-label": t.requestsLabel, "data-ppt-master-dsh-requests": true, children: [
          requests.map((request, index) => {
            const page = request.index == null ? null : request.index;
            const textLabel = page == null ? t.requestTextWhole : format(t.requestTextFor, { index: page });
            const flag = isFlagged(request);
            return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
              "div",
              {
                className: `ppt-master-dsh-req${flag ? " ppt-master-dsh-req-flag" : ""}`,
                role: "group",
                "aria-label": page == null ? t.requestGroupWhole : format(t.requestGroupFor, { index: page }),
                "data-ppt-master-dsh-request": index,
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { className: "ppt-master-dsh-req-target", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: t.requestTarget }),
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
                      "select",
                      {
                        value: page ?? "",
                        disabled: busy,
                        onFocus: engage,
                        onChange: (event) => updateRequest(index, {
                          index: event.target.value === "" ? null : Number(event.target.value),
                          file: event.target.value === "" ? null : fileOf(event.target.value)
                        }),
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: "", children: t.wholeDeck }),
                          slides.map((slide, position) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: pageNo(slide, position), children: format(t.page, { index: pageNo(slide, position) }) }, slide.file))
                        ]
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { className: "ppt-master-dsh-req-text", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: textLabel }),
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                      "textarea",
                      {
                        className: "ppt-master-dsh-ta",
                        rows: 2,
                        placeholder: t.requestPlaceholder,
                        value: request.text,
                        disabled: busy,
                        ref: (node) => {
                          textRefs.current[index] = node;
                        },
                        onFocus: engage,
                        onChange: (event) => updateRequest(index, { text: event.target.value })
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                    Button,
                    {
                      small: true,
                      disabled: busy,
                      onClick: () => removeRequest(index),
                      "aria-label": t.removeRequest,
                      "data-ppt-master-dsh-remove": true,
                      children: "\xD7"
                    }
                  ),
                  flag ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ppt-master-dsh-badge ppt-master-dsh-badge-flag", children: t.checkTag }) : null
                ]
              },
              index
            );
          }),
          purpose !== "delivered" || requests.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ppt-master-dsh-row", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Button, { small: true, disabled: busy || !slides.length, onClick: addRequest, buttonRef: addRef, "data-ppt-master-dsh-add": true, children: currentIndex ? format(t.addForPage, { index: currentIndex }) : t.addRequest }) }) : null
        ] })
      ]
    }
  );
  function fileOf(index) {
    return slides.find((slide, position) => pageNo(slide, position) === index)?.file ?? null;
  }
}
function SlideImage({ svg }) {
  const url = useSvgUrl(svg);
  return url ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("img", { src: url, alt: "", loading: "lazy" }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ppt-master-dsh-ph", style: { aspectRatio: "16/10" } });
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

