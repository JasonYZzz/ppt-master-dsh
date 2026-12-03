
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
    ...model.visual_styles ? { preferred_visual_style: "" } : {},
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
  const preferred = model.preferred_visual_style || "";
  return {
    ...model.design_version >= 3 ? { palette_source: preferred ? "sample" : "" } : {},
    ...model.design_version >= 2 ? {
      review_image_notes: false,
      visual_style_override: preferred,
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
    designChoice: "\u8BBE\u8BA1\u9009\u62E9",
    useStyle: "\u91C7\u7528\u6B64\u98CE\u683C",
    clearProjects: "\u79FB\u9664\u9879\u76EE\u6A21\u677F",
    projectPalette: "\u7EC4\u5408\u4F7F\u7528\u65F6\uFF0C\u6574\u7A3F\u98CE\u683C\u6CBF\u7528\u9879\u76EE\u65B9\u6848\u7684\u914D\u8272\u3002",
    basisTitle: "\u9879\u76EE\u6A21\u677F",
    noProjectTemplate: "\u672A\u6307\u5B9A",
    editBasis: "\u6A21\u677F\u901F\u9009",
    freeBasis: "\u81EA\u7531\u8BBE\u8BA1",
    styleHelp: "\u6837\u5F20\u7528\u4E8E\u9009\u62E9\u89C6\u89C9\u504F\u597D\u3002\u4E5F\u53EF\u4EE5\u8DF3\u8FC7\uFF0C\u5728\u4E0B\u4E00\u8F6E\u6BD4\u8F83\u5B8C\u6574\u8BBE\u8BA1\u65B9\u6848\u3002",
    workspaceHelp: "\u590D\u7528\u5DF2\u6709\u54C1\u724C\u3001\u7248\u5F0F\u6216\u6574\u5957\u7A3F\u3002\u6D4F\u89C8\u5C01\u9762\u53EA\u9884\u89C8\uFF0C\u9009\u7528\u540E\u624D\u52A0\u5165\u9700\u6C42\u3002",
    chooseWorkspace: "\u5F85\u9009\u62E9\u9879\u76EE\u6A21\u677F",
    useFree: "\u91C7\u7528\u81EA\u7531\u8BBE\u8BA1",
    noCover: "\u6682\u65E0\u5C01\u9762",
    viewDetails: "\u67E5\u770B\u8BE6\u60C5",
    prevTemplate: "\u4E0A\u4E00\u4E2A\u6A21\u677F",
    nextTemplate: "\u4E0B\u4E00\u4E2A\u6A21\u677F",
    emptyFeatured: "\u5F53\u524D\u9879\u76EE\u6682\u65E0\u53EF\u7528\u6A21\u677F\uFF0C\u53EF\u91C7\u7528\u81EA\u7531\u8BBE\u8BA1\u3002",
    freeReplaces: "\u91C7\u7528\u540E\u5C06\u79FB\u9664\u8349\u7A3F\u4E2D\u7684 {count} \u4E2A\u6A21\u677F\u3002",
    backBrief: "\u8FD4\u56DE\u9700\u6C42",
    catalogTitle: "\u9009\u62E9\u6A21\u677F",
    previewTemplate: "\u6A21\u677F\u9884\u89C8",
    chooseTemplate: "\u9009\u7528\u6B64\u6A21\u677F",
    previousTemplate: "\u9009\u7528\u540E\u5C06\u66FF\u6362\u540C\u7C7B\u7684{name}\u3002",
    currentDraft: "\u5F53\u524D\u9700\u6C42\u8349\u7A3F",
    backResults: "\u8FD4\u56DE\u7ED3\u679C",
    styleSample: "\u98CE\u683C\u6837\u5F20",
    coverPage: "\u5C01\u9762",
    bodyPage: "\u6B63\u6587",
    samplePalette: "\u6837\u5F20\u914D\u8272",
    keepPalette: "\u4FDD\u7559\u65B9\u6848\u914D\u8272",
    deckStyle: "\u6574\u7A3F\u89C6\u89C9\u98CE\u683C",
    enlargeSample: "\u653E\u5927\u6837\u5F20",
    hideSample: "\u6536\u8D77\u6837\u5F20",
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
    confirmStage1: "\u786E\u8BA4\u9700\u6C42",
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
    designChoice: "\u8A2D\u8A08\u9078\u64C7",
    useStyle: "\u63A1\u7528\u6B64\u98A8\u683C",
    clearProjects: "\u79FB\u9664\u5C08\u6848\u7BC4\u672C",
    projectPalette: "\u7D44\u5408\u4F7F\u7528\u6642\uFF0C\u6574\u7A3F\u98A8\u683C\u6CBF\u7528\u5C08\u6848\u65B9\u6848\u7684\u914D\u8272\u3002",
    basisTitle: "\u5C08\u6848\u7BC4\u672C",
    noProjectTemplate: "\u672A\u6307\u5B9A",
    editBasis: "\u7BC4\u672C\u901F\u9078",
    freeBasis: "\u81EA\u7531\u8A2D\u8A08",
    styleHelp: "\u4F9D\u672C\u6B21\u5167\u5BB9\u6392\u7248\u3002\u53EF\u5148\u9078\u504F\u597D\uFF0C\u6216\u7559\u5230\u4E0B\u4E00\u8F2A\u6BD4\u8F03\u5B8C\u6574\u8A2D\u8A08\u65B9\u6848\u3002",
    workspaceHelp: "\u91CD\u7528\u54C1\u724C\u3001\u7248\u5F0F\u6216\u6574\u5957\u7BC4\u672C\u3002\u9078\u7528\u5F8C\u624D\u52A0\u5165\u9700\u6C42\u3002",
    chooseWorkspace: "\u5F85\u9078\u64C7\u5C08\u6848\u7BC4\u672C",
    useFree: "\u63A1\u7528\u81EA\u7531\u8A2D\u8A08",
    noCover: "\u66AB\u7121\u5C01\u9762",
    viewDetails: "\u67E5\u770B\u8A73\u60C5",
    prevTemplate: "\u4E0A\u4E00\u500B\u7BC4\u672C",
    nextTemplate: "\u4E0B\u4E00\u500B\u7BC4\u672C",
    emptyFeatured: "\u76EE\u524D\u5C08\u6848\u6C92\u6709\u53EF\u7528\u7BC4\u672C\uFF0C\u53EF\u63A1\u7528\u81EA\u7531\u8A2D\u8A08\u3002",
    freeReplaces: "\u63A1\u7528\u5F8C\u5C07\u79FB\u9664\u8349\u7A3F\u4E2D\u7684 {count} \u500B\u7BC4\u672C\u3002",
    backBrief: "\u8FD4\u56DE\u9700\u6C42",
    catalogTitle: "\u9078\u64C7\u7BC4\u672C",
    previewTemplate: "\u7BC4\u672C\u9810\u89BD",
    chooseTemplate: "\u9078\u7528\u6B64\u7BC4\u672C",
    previousTemplate: "\u9078\u7528\u5F8C\u5C07\u53D6\u4EE3\u540C\u985E\u7684{name}\u3002",
    currentDraft: "\u76EE\u524D\u9700\u6C42\u8349\u7A3F",
    backResults: "\u8FD4\u56DE\u7D50\u679C",
    styleSample: "\u98A8\u683C\u6A23\u5F35",
    coverPage: "\u5C01\u9762",
    bodyPage: "\u6B63\u6587",
    samplePalette: "\u6A23\u5F35\u914D\u8272",
    keepPalette: "\u4FDD\u7559\u65B9\u6848\u914D\u8272",
    deckStyle: "\u6574\u7A3F\u8996\u89BA\u98A8\u683C",
    enlargeSample: "\u653E\u5927\u6A23\u5F35",
    hideSample: "\u6536\u8D77\u6A23\u5F35",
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
    confirmStage1: "\u78BA\u8A8D\u9700\u6C42",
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
    designChoice: "Design choice",
    useStyle: "Use this style",
    clearProjects: "Remove project templates",
    projectPalette: "When combined, the style uses the project plan\u2019s palette.",
    basisTitle: "Project templates",
    noProjectTemplate: "None selected",
    editBasis: "Quick template picker",
    freeBasis: "Free design",
    styleHelp: "Choose an optional look now, or compare complete design directions in the next round.",
    workspaceHelp: "Reuse a brand, layout or deck. Browse to preview, then choose a template to add it to the brief.",
    chooseWorkspace: "Choose a project template",
    useFree: "Use free design",
    noCover: "No cover",
    viewDetails: "View details",
    prevTemplate: "Previous template",
    nextTemplate: "Next template",
    emptyFeatured: "No templates are available for this project. You can use free design.",
    freeReplaces: "This will remove {count} templates from the draft.",
    backBrief: "Back to brief",
    catalogTitle: "Choose templates",
    previewTemplate: "Template preview",
    chooseTemplate: "Select this template",
    previousTemplate: "Replaces {name} in this category.",
    currentDraft: "Current draft",
    backResults: "Back to results",
    styleSample: "Style sample",
    coverPage: "Cover",
    bodyPage: "Content",
    samplePalette: "Sample colors",
    keepPalette: "Keep direction colors",
    deckStyle: "Deck style",
    enlargeSample: "Enlarge sample",
    hideSample: "Hide sample",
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
    confirmStage1: "Confirm the brief",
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
    designChoice: "\u30C7\u30B6\u30A4\u30F3\u9078\u629E",
    useStyle: "\u3053\u306E\u30B9\u30BF\u30A4\u30EB\u3092\u4F7F\u3046",
    clearProjects: "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u89E3\u9664",
    projectPalette: "\u4F75\u7528\u6642\u306F\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u914D\u8272\u304C\u9069\u7528\u3055\u308C\u307E\u3059\u3002",
    basisTitle: "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8",
    noProjectTemplate: "\u672A\u6307\u5B9A",
    editBasis: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u9078\u3076",
    freeBasis: "\u81EA\u7531\u8A2D\u8A08",
    styleHelp: "\u597D\u307F\u306E\u30B9\u30BF\u30A4\u30EB\u3092\u6307\u5B9A\u3067\u304D\u307E\u3059\u3002\u6B21\u306E\u6BB5\u968E\u3067\u5168\u4F53\u306E\u30C7\u30B6\u30A4\u30F3\u6848\u3092\u6BD4\u8F03\u3067\u304D\u307E\u3059\u3002",
    workspaceHelp: "\u30D6\u30E9\u30F3\u30C9\u3001\u30EC\u30A4\u30A2\u30A6\u30C8\u3001\u30C7\u30C3\u30AD\u3092\u518D\u5229\u7528\u3067\u304D\u307E\u3059\u3002\u63A1\u7528\u3059\u308B\u3068\u8981\u4EF6\u306B\u8FFD\u52A0\u3055\u308C\u307E\u3059\u3002",
    chooseWorkspace: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u9078\u629E\u3057\u3066\u304F\u3060\u3055\u3044",
    useFree: "\u81EA\u7531\u8A2D\u8A08\u3092\u4F7F\u3046",
    noCover: "\u8868\u7D19\u306A\u3057",
    viewDetails: "\u8A73\u7D30\u3092\u898B\u308B",
    prevTemplate: "\u524D\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8",
    nextTemplate: "\u6B21\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8",
    emptyFeatured: "\u5229\u7528\u3067\u304D\u308B\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u304C\u3042\u308A\u307E\u305B\u3093\u3002\u81EA\u7531\u8A2D\u8A08\u3092\u9078\u3079\u307E\u3059\u3002",
    freeReplaces: "\u4E0B\u66F8\u304D\u304B\u3089 {count} \u4EF6\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u5916\u3057\u307E\u3059\u3002",
    backBrief: "\u8981\u4EF6\u306B\u623B\u308B",
    catalogTitle: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u9078\u629E",
    previewTemplate: "\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u306E\u30D7\u30EC\u30D3\u30E5\u30FC",
    chooseTemplate: "\u3053\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3092\u9078\u3076",
    previousTemplate: "\u540C\u3058\u5206\u985E\u306E{name}\u3092\u7F6E\u304D\u63DB\u3048\u307E\u3059\u3002",
    currentDraft: "\u73FE\u5728\u306E\u4E0B\u66F8\u304D",
    backResults: "\u7D50\u679C\u306B\u623B\u308B",
    styleSample: "\u30B9\u30BF\u30A4\u30EB\u898B\u672C",
    coverPage: "\u8868\u7D19",
    bodyPage: "\u672C\u6587",
    samplePalette: "\u898B\u672C\u306E\u914D\u8272",
    keepPalette: "\u63D0\u6848\u306E\u914D\u8272\u3092\u7DAD\u6301",
    deckStyle: "\u5168\u4F53\u30B9\u30BF\u30A4\u30EB",
    enlargeSample: "\u898B\u672C\u3092\u62E1\u5927",
    hideSample: "\u898B\u672C\u3092\u9589\u3058\u308B",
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
    confirmStage1: "\u8981\u4EF6\u3092\u78BA\u8A8D",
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

/* Template covers keep their own colors inside the neutral card frame. */
.ppt-master-dsh .ppt-master-dsh-link{background:transparent;border-color:transparent;font-weight:600}
.ppt-master-dsh-fan{position:relative;height:clamp(160px,36cqw,240px);isolation:isolate;background:linear-gradient(var(--bg),var(--stage),var(--bg))}
.ppt-master-dsh-fan button{position:absolute;top:18px;left:50%;width:clamp(160px,37cqw,260px);aspect-ratio:16/10;
padding:0;background:var(--stage);color:var(--text);font:inherit;border:1px solid var(--edge);border-radius:10px;overflow:hidden;cursor:pointer;
box-shadow:0 7px 14px #00000018;transform:translateX(calc(-50% + var(--d)*clamp(35px,13cqw,94px))) translateY(var(--rise)) rotate(var(--angle)) scale(var(--scale));
transition:transform 190ms cubic-bezier(.2,.7,.2,1)}
.ppt-master-dsh-fan img{display:block;width:100%;height:100%;object-fit:contain}
.ppt-master-dsh-cover-missing{display:grid;align-content:center;justify-items:center;gap:5px;height:100%;padding:12px;overflow-wrap:anywhere}
.ppt-master-dsh-cover-missing>span,.ppt-master-dsh-free p{font-size:var(--caption);color:var(--muted)}
.ppt-master-dsh-switcher{display:flex;align-items:center;justify-content:center;gap:14px;color:var(--muted);font-variant-numeric:tabular-nums}
.ppt-master-dsh-switcher .ppt-master-dsh-btn{font-size:1.3em}
.ppt-master-dsh-basis-info{margin:18px 4px;overflow-wrap:anywhere}
.ppt-master-dsh-basis-info .ppt-master-dsh-row{margin-top:12px}
.ppt-master-dsh-basis-info h3,.ppt-master-dsh-detail h3{font-size:var(--title);font-weight:600}
.ppt-master-dsh-basis-info p,.ppt-master-dsh-detail p{color:var(--muted);margin-top:4px}
.ppt-master-dsh-free{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;border-top:1px solid var(--line);padding:12px 4px 0}
.ppt-master-dsh-bar-status small{display:block;font-size:var(--caption);font-weight:400;color:var(--muted)}
.ppt-master-dsh-picked{border-bottom:1px solid var(--line);padding:8px 0;overflow-wrap:anywhere}
.ppt-master-dsh-detail{display:grid;gap:8px;justify-items:start;overflow-wrap:anywhere}
.ppt-master-dsh-detail img{display:block;width:100%;height:clamp(125px,32cqw,250px);object-fit:contain;background:var(--stage);border-radius:8px}
@container pptmdsh (max-width:398px){
.ppt-master-dsh-fan button{width:min(76%,225px)}
.ppt-master-dsh-fan{height:170px}
.ppt-master-dsh-fan button:not([data-center=true]){display:none}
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
.ppt-master-dsh-style-index{display:flex;justify-content:center;flex-wrap:wrap;gap:4px}
.ppt-master-dsh-style-index .ppt-master-dsh-btn{border-color:transparent;background:transparent;color:var(--muted)}
.ppt-master-dsh-style-index .ppt-master-dsh-btn[aria-pressed=true]{background:var(--hover);border-color:var(--edge);color:var(--text)}
.ppt-master-dsh .ppt-master-dsh-mode-help{color:var(--muted);font-size:var(--caption);margin:2px 0 6px}
.ppt-master-dsh-sec:has(.ppt-master-dsh-basis) .ppt-master-dsh-fan{height:clamp(156px,29cqw,195px)}
.ppt-master-dsh-sec:has(.ppt-master-dsh-basis) .ppt-master-dsh-fan button{width:clamp(160px,31cqw,215px);top:9px}
.ppt-master-dsh-sec .ppt-master-dsh-basis-info{margin:8px 0}
.ppt-master-dsh-picker-modes{display:inline-flex;gap:3px;padding:3px;margin-bottom:10px;border-radius:10px;background:var(--hover)}
.ppt-master-dsh-picker-modes .ppt-master-dsh-btn{background:transparent;border-color:transparent}
.ppt-master-dsh-picker-modes .ppt-master-dsh-btn[aria-pressed=true]{background:var(--bg);border-color:var(--edge);color:var(--text);font-weight:600;box-shadow:0 1px 3px #00000012}
.ppt-master-dsh-brief-styles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:8px 0}
.ppt-master-dsh-style-choice{display:grid;align-content:start;gap:6px;padding:4px;border:1px solid transparent;border-radius:9px;color:var(--text);background:transparent;font:inherit;text-align:start;cursor:pointer}
.ppt-master-dsh-style-choice:hover:enabled{background:var(--hover)}
.ppt-master-dsh-style-choice[aria-pressed=true]{border-color:var(--accent);background:var(--selected-wash)}
.ppt-master-dsh-style-choice img{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;border-radius:5px;background:var(--stage)}
.ppt-master-dsh-style-choice>span{display:flex;align-items:baseline;justify-content:space-between;gap:4px;flex-wrap:wrap;overflow-wrap:anywhere;padding:0 3px}
.ppt-master-dsh-style-choice small{font-size:var(--caption);color:var(--muted)}
@container pptmdsh (max-width:540px){.ppt-master-dsh-brief-styles{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}}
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
.ppt-master-dsh-fan [data-center=true],.ppt-master-dsh-tile[data-selected=true]{outline:2px solid Highlight}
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
.ppt-master-dsh .ppt-master-dsh-btn:is([aria-pressed],.ppt-master-dsh-link){border:2px solid var(--text);transition:none}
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
      preview.cover ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("img", { src: preview.cover, alt: format(t.coverAlt, { label: preview.label }) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: t.noCover }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: kindName(t, preview.kind) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h3", { children: preview.label }),
      preview.summary && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: preview.summary }),
      old && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: format(t.previousTemplate, { name: draft.template.labels?.[old] || old.split(":").at(-1) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Button, { primary: true, disabled: busy || selectedKeys.includes(preview.key), "data-choose-template": true, onClick: () => {
        onSelect(preview);
        closePreview();
      }, children: selectedKeys.includes(preview.key) ? t.selected : t.chooseTemplate })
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

// src/BasisGallery.jsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function BasisGallery({ items, focusActive, activeKey, setActive, template, styleMode, selectedStyle, onClearStyle, busy, t, onSelect, onDetails }) {
  const centerButton = React.useRef(null);
  const keys = template?.selection_keys || [];
  const index = Math.max(0, items.findIndex((item) => item.key === activeKey));
  const active = items[index];
  const selected = active && (styleMode ? selectedStyle === active.id : keys.includes(active.key));
  const previous = !styleMode && active && keys.find((key) => kindOfKey(key) === active.kind && key !== active.key);
  const step = (delta) => setActive(items[(index + delta + items.length) % items.length].key);
  function move(event) {
    if (busy || items.length < 2) return;
    if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
    else if (event.key === "Home") setActive(items[0].key);
    else if (event.key === "End") setActive(items.at(-1).key);
    else return;
    event.preventDefault();
    const group = event.currentTarget;
    if (group.classList.contains("ppt-master-dsh-style-index")) {
      requestAnimationFrame(() => group.querySelector("[aria-pressed=true]")?.focus());
    } else if (group.contains(centerButton.current)) {
      requestAnimationFrame(() => centerButton.current?.focus());
    }
  }
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "ppt-master-dsh-basis", children: [
    active ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ppt-master-dsh-fan", role: "group", "aria-label": t.catalogTitle, onKeyDown: move, children: items.map((item, i) => {
        const half = Math.floor(items.length / 2);
        const delta = (i - index + items.length + half) % items.length - half;
        const distance = Math.abs(delta);
        const center = i === index;
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "button",
          {
            ref: center ? centerButton : void 0,
            type: "button",
            disabled: busy,
            tabIndex: center ? 0 : -1,
            "data-ppt-master-dsh-focus": focusActive && center ? "" : void 0,
            "data-featured-key": item.key,
            "data-center": center,
            "aria-current": center ? "true" : void 0,
            "aria-label": styleMode ? item.label : item.label + " \xB7 " + kindName(t, item.kind),
            style: {
              "--d": delta,
              "--angle": delta * 6 + "deg",
              "--rise": distance * 10 + "px",
              "--scale": 1 - distance * 0.065,
              zIndex: items.length - distance
            },
            onClick: () => center ? onDetails(item) : setActive(item.key),
            children: item.cover ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("img", { src: item.cover, alt: "", draggable: "false" }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "ppt-master-dsh-cover-missing", children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("strong", { children: item.label }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t.noCover })
            ] })
          },
          item.key
        );
      }) }),
      styleMode && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ppt-master-dsh-style-index", role: "group", "aria-label": t.styleSample, onKeyDown: move, children: items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        Button,
        {
          small: true,
          pressed: active.id === item.id,
          disabled: busy,
          onClick: () => setActive(item.key),
          children: item.label
        },
        item.id
      )) }),
      !styleMode && items.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-switcher", onKeyDown: move, children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { disabled: busy, "aria-label": t.prevTemplate, onClick: () => step(-1), children: "\u2039" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { children: [
          index + 1,
          " / ",
          items.length
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { disabled: busy, "aria-label": t.nextTemplate, onClick: () => step(1), children: "\u203A" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-basis-info", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { "aria-live": "polite", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h3", { children: active.label }),
          !styleMode && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: kindName(t, active.kind) }),
          active.summary && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: active.summary }),
          keys.length > 0 && (styleMode || selectedStyle) && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: t.projectPalette }),
          previous && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: format(t.previousTemplate, { name: template.labels?.[previous] || previous.split(":").at(-1) }) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ppt-master-dsh-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { primary: true, disabled: busy || selected, onClick: () => {
            onSelect(active);
            centerButton.current?.focus({ preventScroll: true });
          }, children: selected ? t.selected : styleMode ? t.useStyle : t.chooseTemplate }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { disabled: busy, "data-featured-details": true, onClick: () => onDetails(active), children: styleMode ? t.enlargeSample : t.viewDetails })
        ] })
      ] })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "ppt-master-dsh-hint", children: t.emptyFeatured }),
    styleMode && selectedStyle && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Button, { small: true, disabled: busy, onClick: onClearStyle, children: t.followDirection })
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
var quickStyleIds = ["pixel-art", "dark-tech", "ink-wash", "glassmorphism"];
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
  const shortlist = quickStyleIds.map((id) => entries.find((item) => item.id === id)).filter(Boolean);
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
  template_application: "fieldApplication",
  preferred_visual_style: "deckStyle"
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
  const featured = model.template?.featured || [];
  const openQuick = detail.focus?.startsWith("quick-open:");
  const returnKey = openQuick ? detail.focus.slice(11) : detail.focus?.startsWith("quick:") ? detail.focus.slice(6) : null;
  const [basis, setBasis] = React.useState(() => {
    if (returnKey !== null) return returnKey;
    const projectKey = draft.template?.selection_keys?.[0];
    const firstStyle = model.visual_styles?.find((item) => item.id === draft.preferred_visual_style) || model.visual_styles?.find((item) => item.id === quickStyleIds[0]) || model.visual_styles?.[0];
    if (!firstStyle || draft.template?.mode === "templates" && (!projectKey || featured.some((item) => item.key === projectKey))) {
      return projectKey || featured[0]?.key || "";
    }
    return "visual:" + firstStyle.id;
  });
  const styleMode = basis?.startsWith("visual:") || false;
  const [styleList, setStyleList] = React.useState(false);
  const styles = React.useMemo(() => (model.visual_styles || []).map((item) => ({
    ...item,
    key: "visual:" + item.id,
    summary: item.desc
  })), [model.visual_styles]);
  const featuredStyles = quickStyleIds.map((id) => styles.find((item) => item.id === id)).filter(Boolean);
  const [extraStyleId, setExtraStyleId] = React.useState(draft.preferred_visual_style || "");
  const extraStyle = styles.find((item) => item.id === extraStyleId) || !featuredStyles.length && styles[0];
  if (extraStyle && !featuredStyles.includes(extraStyle)) featuredStyles.push(extraStyle);
  const [preview, setPreview] = React.useState(null);
  const shell = React.useRef(null);
  const listPosition = React.useRef(null);
  const selectionKeys = draft.template?.selection_keys || [];
  const totalTemplates = Object.values(model.template?.counts || {}).reduce((a, b) => a + b, 0) + (model.template?.explicit?.length || 0);
  const focusInCard = (selector) => focusSoon(() => shell.current?.querySelector(selector));
  function openStyles() {
    setExtraStyleId(draft.preferred_visual_style || "");
    setStyleList(false);
    setBasis(styles.find((item) => item.id === draft.preferred_visual_style)?.key || featuredStyles[0]?.key || styles[0]?.key);
    focusInCard("[data-center=true]");
  }
  function openProjects() {
    setStyleList(false);
    if (selectionKeys.some((k) => !featured.some((item) => item.key === k))) {
      navigate({ action: "featured" });
      return;
    }
    setBasis(selectionKeys[0] || featured[0]?.key || "");
    focusInCard(featured.length ? "[data-center=true]" : "[data-project-mode]");
  }
  function applyStyle(id) {
    update({ preferred_visual_style: id });
    setPreview(null);
    setStyleList(false);
  }
  function showPreview(item) {
    listPosition.current = { top: shell.current.scrollTop, trigger: document.activeElement, key: item.key };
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
      const { top, key: key2, trigger } = listPosition.current;
      card.scrollTop = top;
      const selector = detail.panel ? `[data-ppt-master-dsh-template="${CSS.escape(key2)}"]` : trigger?.hasAttribute("data-featured-details") ? "[data-featured-details]" : "[data-center=true]";
      card.querySelector(selector)?.focus({ preventScroll: true });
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
    setInvalid(null);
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
      ...draft.preferred_visual_style ? { preferred_visual_style: draft.preferred_visual_style } : {},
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
  const briefStyle = isStage1 && model.visual_styles?.find((item) => item.id === draft.preferred_visual_style);
  const formBar = detail.panel ? galleryBar({ detail, t, labels, draft, busy, onNavigate: navigate }) : {
    status: !isStage1 && model.design_version >= 2 ? [
      model.visual_styles.find((item) => item.id === draft.visual_style_override)?.label || model.directions.candidates[draft.direction]?.name,
      draft.page_count,
      draft.image_usage.includes("ai") && draft.ai_requirement === "required" ? t.requiredAi + " \xD7 " + draft.required_assets.length : ""
    ].filter(Boolean).join(" \xB7 ") : [briefStyle?.label, ...selectionKeys.map((k) => draft.template?.labels?.[k] || k.split(":").at(-1)), edited.length ? format(t.editedCount, { count: edited.length }) : t.recommendKept].filter(Boolean).join(" \xB7 "),
    statusId: "pptmdsh-confirm-status",
    label: t.settingsLabel,
    actions: [leave, saveLater, primary]
  };
  const browse = (kind) => navigate({
    action: "catalog",
    kind,
    offset: 0,
    query: "",
    origin: `quick:${basis}`
  });
  const allTemplates = /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    Button,
    {
      className: "ppt-master-dsh-link",
      disabled: busy,
      onClick: () => browse("all"),
      "data-ppt-master-dsh-focus": detail.focus === "template:all" || detail.focus?.startsWith("quick:") ? "" : void 0,
      children: [
        t.allTemplates,
        " (",
        totalTemplates,
        ")"
      ]
    }
  );
  const switchList = () => {
    setStyleList(!styleList);
    focusInCard(styleList ? "[data-all-styles]" : "[data-style-id]");
  };
  const styleCatalog = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { className: "ppt-master-dsh-link", "data-all-styles": true, disabled: busy, onClick: switchList, children: styleList ? t.back : t.allStyles + " (" + styles.length + ")" });
  let bar = preview || styleList ? null : formBar;
  if (busyAction === "navigate" && bar) bar = { ...bar, status: t.opening };
  function escape(event) {
    if (event.key !== "Escape" || event.nativeEvent.isComposing || busy || !preview && !styleList && !detail.panel) return;
    event.preventDefault();
    event.stopPropagation();
    if (preview) closePreview();
    else if (detail.panel) navigate({ action: "back", restore: true });
    else if (styleList) switchList();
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
      kicker: preview || styleList || detail.panel ? null : kicker,
      title: preview ? styleMode && !detail.panel ? t.styleSample : t.previewTemplate : detail.panel ? t.basisTitle : styleList ? t.allStyles : title,
      meta: preview || styleList || detail.panel ? null : detail.projectName,
      headerExtra: preview ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { onClick: closePreview, children: detail.panel ? t.backResults : t.back }) : styleList ? styleCatalog : null,
      error: errorNode,
      bar,
      children: [
        !preview && !styleList && !detail.panel && restoredBanner,
        detail.projectionOk === false ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Notice, { tone: "warn", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: t.projectionBroken }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "ppt-master-dsh-mono", children: detail.projectionError })
        ] }) : null,
        preview && styleMode && !detail.panel ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "ppt-master-dsh-detail", children: [
          preview.cover && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("img", { src: preview.cover, alt: preview.label }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { children: preview.label }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: preview.desc }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { primary: true, disabled: busy || draft.preferred_visual_style === preview.id, onClick: () => applyStyle(preview.id), children: draft.preferred_visual_style === preview.id ? t.selected : t.useStyle })
        ] }) : styleMode && styleList ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "ppt-master-dsh-brief-styles", children: styles.map((item) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "button",
          {
            type: "button",
            className: "ppt-master-dsh-style-choice",
            "data-style-id": item.id,
            onClick: () => {
              setExtraStyleId(item.id);
              setBasis(item.key);
              setStyleList(false);
              focusInCard("[data-center=true]");
            },
            children: [
              item.cover && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("img", { src: item.cover, alt: "", loading: "lazy" }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: item.label }),
                item.id === draft.preferred_visual_style && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("small", { children: t.selected })
              ] })
            ]
          },
          item.key
        )) }) : detail.panel || preview ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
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
        ) : isStage1 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          Stage1,
          {
            model,
            labels,
            t,
            draft,
            busy,
            update,
            invalid: invalid || templateError,
            templateRef,
            briefStyle,
            onSelectTemplate: selectTemplate,
            onClearKind: clearTemplateKind,
            useFree: () => {
              update({ template: { ...draft.template, mode: "free_design", selection_keys: [], labels: {} } });
              setInvalid(null);
              if (styles.length) openStyles();
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-row-between", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-picker-modes", role: "group", "aria-label": t.designChoice, children: [
                  styles.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { small: true, pressed: styleMode, disabled: busy, onClick: openStyles, children: t.styleSample }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                    Button,
                    {
                      small: true,
                      "data-project-mode": true,
                      pressed: !styleMode,
                      disabled: busy,
                      onClick: openProjects,
                      "data-ppt-master-dsh-focus": detail.focus?.startsWith("template:") ? "" : void 0,
                      children: t.basisTitle
                    }
                  )
                ] }),
                styleMode ? styleCatalog : allTemplates
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "ppt-master-dsh-mode-help", children: styleMode ? t.styleHelp : t.workspaceHelp }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                BasisGallery,
                {
                  t,
                  focusActive: openQuick,
                  items: styleMode ? featuredStyles : featured,
                  styleMode,
                  selectedStyle: draft.preferred_visual_style,
                  onClearStyle: () => applyStyle(""),
                  activeKey: basis,
                  setActive: setBasis,
                  template: draft.template,
                  busy,
                  onSelect: styleMode ? (item) => applyStyle(item.id) : selectTemplate,
                  onDetails: showPreview
                }
              )
            ]
          }
        ) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Stage2, { model, labels, t, draft, busy, update })
      ]
    }
  );
}
function Stage1({ model, labels, t, draft, busy, update, invalid, templateRef, briefStyle, useFree, onSelectTemplate, onClearKind, children }) {
  const template = draft.template || { mode: "free_design", selection_keys: [], labels: {} };
  const explicit = model.template?.explicit || [];
  const selectedKeys = template.selection_keys || [];
  const usesTemplates = template.mode === "templates";
  const templateErrorRef = React.useRef(null);
  const name = (kind) => kindName(t, kind);
  const core = (model.prose || []).filter((field) => STAGE1_CORE.includes(field.key));
  const extra = (model.prose || []).filter((field) => !STAGE1_CORE.includes(field.key));
  const summary = [usesTemplates ? selectedKeys.length ? format(t.templateSelectedSummary, { count: selectedKeys.length }) : t.chooseWorkspace : t.freeBasis, briefStyle?.label].filter(Boolean).join(" \xB7 ");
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
    core.filter((field) => field.key === "core_message").map(proseField),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "ppt-master-dsh-sec", ref: templateRef, "data-ppt-master-dsh-template": true, "aria-labelledby": "pptmdsh-template-title", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("h3", { className: "ppt-master-dsh-sec-title", id: "pptmdsh-template-title", children: [
        t.designChoice,
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ppt-master-dsh-badge", "data-ppt-master-dsh-template-summary": true, children: summary })
      ] }),
      invalid ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Notice, { tone: "error", focusRef: templateErrorRef, "data-ppt-master-dsh-template-error": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { "data-ppt-master-dsh-focus": true, tabIndex: -1, children: invalid }) }) : null,
      usesTemplates && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ppt-master-dsh-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Button, { small: true, disabled: busy, "data-use-free": true, onClick: useFree, children: t.useFree }),
        selectedKeys.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("small", { children: format(t.freeReplaces, { count: selectedKeys.length }) })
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
      ] }),
      children
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Section, { title: t.goalSection, children: core.filter((field) => field.key !== "core_message").map(proseField) }),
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

