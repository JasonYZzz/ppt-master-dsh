import { React } from "./host.js";
import { answer, envelope } from "./protocol.js";
import { editedKeys, effectivePaletteSource, stageInitial } from "../lib/confirmModel.js";
import { clearDraft, draftKey, readDraft, writeDraft } from "./draft.js";
import { format, joinList, kindName, strings } from "./i18n.js";
import { Button, CardShell, Choices, Check, Notice, Section, TextField, Toggle, focusSoon, useRoving } from "./ui.jsx";
import { BasisGallery } from "./BasisGallery.jsx";
import { Gallery, galleryBar, kindOfKey } from "./Gallery.jsx";
import { SamplePage } from "./SamplePage.jsx";

import { quickStyleIds, ImageIntent, StyleStudio } from "./DesignStudio.jsx";


// Stage 1 answers one question; three fields carry it, the rest is on demand.
const STAGE1_CORE = ["audience", "communication_intent", "core_message"];
const PROSE_LABEL = {
  audience: "fieldAudience", communication_intent: "fieldIntent", audience_outcome: "fieldOutcome",
  core_message: "fieldCore", delivery_context: "fieldContext", artifact_afterlife: "fieldAfterlife",
  content_divergence: "fieldDivergence",
};
const KEY_LABEL = {
  canvas: "fieldCanvas", template: "fieldTemplate", direction: "fieldDirection", page_count: "fieldPages",
  delivery_purpose: "fieldPurpose", image_usage: "fieldImages", image_notes: "fieldImageNotes",
  image_ai_path: "fieldAiPath", generation_mode: "fieldMode", refine_spec: "fieldRefine",
  design_spec_depth: "fieldDepth", proactive_speaker_notes: "fieldNotes",
  proactive_custom_animations: "fieldAnimations", proactive_narration_audio: "fieldNarration",
  template_application: "fieldApplication", preferred_visual_style: "deckStyle",
};
const TEMPLATE_WORDS = /template|workspace|模板|範本|テンプレート/i;

function keyLabel(t, key) {
  const [name, field] = key.split(".");
  if (name === "prose") return t[PROSE_LABEL[field]] || field;
  return t[KEY_LABEL[name]] || name;
}

/** What the card shows on its first mount: the host's draft, else what this browser staged, else the recommendation. */
function startDraft(detail, model) {
  const echoed = detail.draft;
  if (echoed && typeof echoed === "object" && Object.keys(echoed).length) return echoed;
  const stored = readDraft(draftKey(detail));
  if (stored) return stored;
  return stageInitial(detail.stage, model);
}

/**
 * One confirmation card. Stage 1 answers “这份稿要达成什么目标？”, Stage 2
 * “用什么方式呈现？”. Each shows the few fields that answer its question
 * and folds the rest away without ever resetting it. One primary action sits
 * in the bar: confirm. “保存并稍后继续” is the way out, and the host writes
 * the typed fields into the project before the call ends.
 */
export function ConfirmCard({ detail, pending, question }) {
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
    const firstStyle = model.visual_styles?.find(item => item.id === draft.preferred_visual_style)
      || model.visual_styles?.find(item => item.id === quickStyleIds[0]) || model.visual_styles?.[0];
    if (!firstStyle || (draft.template?.mode === "templates" && (!projectKey || featured.some(item => item.key === projectKey)))) {
      return projectKey || featured[0]?.key || "";
    }
    return "visual:" + firstStyle.id;
  });
  const styleMode = basis?.startsWith("visual:") || false;
  const [styleList, setStyleList] = React.useState(false);
  const styles = React.useMemo(() => (model.visual_styles || []).map(item => ({
    ...item, key: "visual:" + item.id, summary: item.desc,
  })), [model.visual_styles]);
  const featuredStyles = quickStyleIds.map(id => styles.find(item => item.id === id)).filter(Boolean);
  const [extraStyleId, setExtraStyleId] = React.useState(draft.preferred_visual_style || "");
  const extraStyle = styles.find(item => item.id === extraStyleId) || (!featuredStyles.length && styles[0]);
  if (extraStyle && !featuredStyles.includes(extraStyle)) featuredStyles.push(extraStyle);
  const [preview, setPreview] = React.useState(null);
  const shell = React.useRef(null);
  const listPosition = React.useRef(null);
  const selectionKeys = draft.template?.selection_keys || [];
  const totalTemplates = Object.values(model.template?.counts || {}).reduce((a, b) => a + b, 0)
    + (model.template?.explicit?.length || 0);
  const focusInCard = selector => focusSoon(() => shell.current?.querySelector(selector));
  function openStyles() {
    setExtraStyleId(draft.preferred_visual_style || "");
    setStyleList(false);
    setBasis(styles.find(item => item.id === draft.preferred_visual_style)?.key || featuredStyles[0]?.key || styles[0]?.key);
    focusInCard("[data-center=true]");
  }
  function openProjects() {
    setStyleList(false);
    if (selectionKeys.some(k => !featured.some(item => item.key === k))) {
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
      const { top, key, trigger } = listPosition.current;
      card.scrollTop = top;
      const selector = detail.panel ? `[data-ppt-master-dsh-template="${CSS.escape(key)}"]`
        : trigger?.hasAttribute("data-featured-details") ? "[data-featured-details]" : "[data-center=true]";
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
    if (sending.current) return; // a second click during a send changes nothing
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

  // One workspace per kind: selecting one of a kind replaces its predecessor.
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
        labels: { ...draft.template.labels, [item.key]: label },
      },
    });
  }

  function clearTemplateKind(kind) {
    const keys = selectionKeys.filter(existing => kindOfKey(existing) !== kind);
    update({
      template: {
        ...draft.template,
        mode: keys.length ? "templates" : "free_design",
        selection_keys: keys,
      },
    });
  }

  function submitStage1() {
    const template = draft.template || { mode: "free_design", selection_keys: [] };
    const selection = {
      canvas: draft.canvas,
      prose: {},
      ...(draft.preferred_visual_style ? { preferred_visual_style: draft.preferred_visual_style } : {}),
      template: {
        mode: template.mode,
        selection_keys: template.mode === "templates" ? [...(template.selection_keys || [])] : [],
      },
    };
    for (const field of model.prose || []) {
      if (field.locked) continue;
      const value = draft.prose?.[field.key] ?? "";
      if (value !== (field.value ?? "")) selection.prose[field.key] = value;
    }
    if (selection.template.mode === "templates" && !selection.template.selection_keys.length) {
      // The reason goes where the choice is, and focus follows it: the user
      // never has to scroll back up to learn why nothing happened.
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
      image_usage: [...(draft.image_usage || [])],
      image_notes: draft.image_notes ?? "",
      proactive_speaker_notes: Boolean(draft.proactive_speaker_notes),
      proactive_custom_animations: Boolean(draft.proactive_custom_animations),
      proactive_narration_audio: Boolean(draft.proactive_narration_audio),
      generation_mode: draft.generation_mode,
      refine_spec: Boolean(draft.refine_spec),
      design_spec_depth: lockedDepth ? "complete" : (draft.design_spec_depth ?? "brief"),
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

  // ---- what the card says -----------------------------------------------------
  const kicker = isStage1 ? labels.stage_anchors : labels.stage_final_plan;
  const title = isStage1 ? t.stage1Question : t.stage2Question;
  const split = !isStage1 && draft.generation_mode === "split";
  const submitLabel = isStage1 ? t.confirmStage1 : split ? t.confirmStage2Split : t.confirmStage2;
  const blocked = busy || detail.projectionOk === false || Boolean(draft.review_image_notes);
  // A refusal about the template belongs on the template block; any other
  // refusal is shown next to the action that caused it.
  const serverError = detail.error || null;
  const templateError = serverError && detail.errorKind === "rejected" && TEMPLATE_WORDS.test(serverError)
    ? serverError : null;
  const nearAction = serverError && !templateError ? serverError : null;
  const restored = detail.restored;

  const navigate = (fields) => send({ ...fields, draft }, "navigate");
  const fieldNames = (keys) => joinList(lang, (keys || []).map((name) => keyLabel(t, name)));
  const saveLater = (
    <Button disabled={busy} onClick={() => send({ action: "save" }, "save")} busy={busyAction === "save"} busyLabel={t.sendingSave}
      data-ppt-master-dsh-save>
      {t.saveLater}
    </Button>
  );
  const primary = (
    <Button primary onClick={isStage1 ? submitStage1 : submitStage2} disabled={blocked}
      busy={busyAction === "submit"} busyLabel={t.sendingSubmit} data-ppt-master-dsh-submit>
      {submitLabel}
    </Button>
  );
  const leave = detail.errorKind === "save_failed" || detail.errorKind === "save_conflict" ? (
    <Button disabled={busy} onClick={() => send({ action: "later" }, "later")} data-ppt-master-dsh-leave>{t.leaveNoSave}</Button>
  ) : null;

  const briefStyle = isStage1 && model.visual_styles?.find(item => item.id === draft.preferred_visual_style);
  const formBar = detail.panel
    ? galleryBar({ detail, t, labels, draft, busy, onNavigate: navigate })
    : {
      status: !isStage1 && model.design_version >= 2
        ? [model.visual_styles.find(item => item.id === draft.visual_style_override)?.label || model.directions.candidates[draft.direction]?.name,
          draft.page_count, draft.image_usage.includes("ai") && draft.ai_requirement === "required"
            ? t.requiredAi + " × " + draft.required_assets.length : ""].filter(Boolean).join(" · ")
        : [briefStyle?.label, ...selectionKeys.map(k => draft.template?.labels?.[k] || k.split(":").at(-1)), edited.length ? format(t.editedCount, { count: edited.length }) : t.recommendKept].filter(Boolean).join(" · "),
      statusId: "pptmdsh-confirm-status",
      label: t.settingsLabel,
      actions: [leave, saveLater, primary],
    };

  const browse = kind => navigate({
    action: "catalog", kind, offset: 0, query: "",
    origin: `quick:${basis}`,
  });
  const allTemplates = <Button className="ppt-master-dsh-link" disabled={busy} onClick={() => browse("all")}
    data-ppt-master-dsh-focus={(detail.focus === "template:all" || detail.focus?.startsWith("quick:")) ? "" : undefined}>
    {t.allTemplates} ({totalTemplates})
  </Button>;
  const switchList = () => {
    setStyleList(!styleList);
    focusInCard(styleList ? "[data-all-styles]" : "[data-style-id]");
  };
  const styleCatalog = <Button className="ppt-master-dsh-link" data-all-styles disabled={busy} onClick={switchList}>
    {styleList ? t.back : t.allStyles + " (" + styles.length + ")"}
  </Button>;
  let bar = preview || styleList ? null : formBar;
  if (busyAction === "navigate" && bar) bar = { ...bar, status: t.opening };

  function escape(event) {
    if (event.key !== "Escape" || event.nativeEvent.isComposing || busy || (!preview && !styleList && !detail.panel)) return;
    event.preventDefault();
    event.stopPropagation();
    if (preview) closePreview();
    else if (detail.panel) navigate({ action: "back", restore: true });
    else if (styleList) switchList();
  }

  const errorNode = nearAction || failure ? (
    <Notice tone="error" title={t.errorTitleConfirm} focusRef={errorRef} data-ppt-master-dsh-error>
      <p data-ppt-master-dsh-focus tabIndex={-1}>{nearAction || failure}</p>
    </Notice>
  ) : null;

  const restoredBanner = restored ? (
    <Notice tone="status" data-ppt-master-dsh-restored>
      <p data-ppt-master-dsh-focus={detail.focus === "resume" ? "" : undefined} tabIndex={-1}>
        {t.restoredDraft}
        {" "}
        {fieldNames(restored.edited)}
      </p>
      {restored.changedRecommendation && restored.changed?.length ? (
        <p>
          {restored.conflicts?.length ? t.conflictsHint : t.recommendationChanged}
          {" "}
          {fieldNames(restored.conflicts?.length ? restored.conflicts : restored.changed)}
          {restored.conflicts?.length ? "" : `。${t.unchangedHint}`}
        </p>
      ) : null}
    </Notice>
  ) : null;

  return (
    <CardShell
      detail={detail}
      view="confirm"
      cardRef={shell} onKeyDown={escape}
      kicker={preview || styleList || detail.panel ? null : kicker}
      title={preview ? (styleMode && !detail.panel ? t.styleSample : t.previewTemplate) : detail.panel ? t.basisTitle : styleList ? t.allStyles : title}
      meta={preview || styleList || detail.panel ? null : detail.projectName}
      headerExtra={preview ? <Button onClick={closePreview}>{detail.panel ? t.backResults : t.back}</Button> : styleList ? styleCatalog : null}
      error={errorNode}
      bar={bar}
    >
      {!preview && !styleList && !detail.panel && restoredBanner}
      {detail.projectionOk === false ? (
        <Notice tone="warn">
          <p>{t.projectionBroken}</p>
          <p className="ppt-master-dsh-mono">{detail.projectionError}</p>
        </Notice>
      ) : null}

      {preview && styleMode && !detail.panel ? <section className="ppt-master-dsh-detail">
        {preview.cover && <img src={preview.cover} alt={preview.label}/>}
        <h3>{preview.label}</h3><p>{preview.desc}</p>
        <Button primary disabled={busy || draft.preferred_visual_style === preview.id} onClick={() => applyStyle(preview.id)}>
          {draft.preferred_visual_style === preview.id ? t.selected : t.useStyle}
        </Button>
      </section> : styleMode && styleList ? <div className="ppt-master-dsh-brief-styles">
        {styles.map(item => <button key={item.key} type="button" className="ppt-master-dsh-style-choice" data-style-id={item.id}
          onClick={() => { setExtraStyleId(item.id); setBasis(item.key); setStyleList(false); focusInCard("[data-center=true]"); }}>
          {item.cover && <img src={item.cover} alt="" loading="lazy"/>}
          <span><strong>{item.label}</strong>{item.id === draft.preferred_visual_style && <small>{t.selected}</small>}</span>
        </button>)}
      </div> : detail.panel || preview ? (
        <Gallery detail={detail} t={t} draft={draft} busy={busy} onSelect={selectTemplate} onNavigate={navigate}
          preview={preview} showPreview={showPreview} closePreview={closePreview} />
      ) : isStage1 ? (
        <Stage1 model={model} labels={labels} t={t} draft={draft} busy={busy} update={update}
          invalid={invalid || templateError} templateRef={templateRef} briefStyle={briefStyle}
          onSelectTemplate={selectTemplate} onClearKind={clearTemplateKind}
          useFree={() => {
            update({ template: { ...draft.template, mode: "free_design", selection_keys: [], labels: {} } });
            setInvalid(null);
            if (styles.length) openStyles();
          }}>
          <div className="ppt-master-dsh-row-between">
            <div className="ppt-master-dsh-picker-modes" role="group" aria-label={t.designChoice}>
              {styles.length > 0 && <Button small pressed={styleMode} disabled={busy} onClick={openStyles}>{t.styleSample}</Button>}
              <Button small data-project-mode pressed={!styleMode} disabled={busy} onClick={openProjects}
                data-ppt-master-dsh-focus={detail.focus?.startsWith("template:") ? "" : undefined}>{t.basisTitle}</Button>
            </div>
            {styleMode ? styleCatalog : allTemplates}
          </div>
          <p className="ppt-master-dsh-mode-help">{styleMode ? t.styleHelp : t.workspaceHelp}</p>
          <BasisGallery t={t} focusActive={openQuick} items={styleMode ? featuredStyles : featured}
            styleMode={styleMode} selectedStyle={draft.preferred_visual_style} onClearStyle={() => applyStyle("")}
            activeKey={basis} setActive={setBasis} template={draft.template} busy={busy}
            onSelect={styleMode ? item => applyStyle(item.id) : selectTemplate} onDetails={showPreview}/>
        </Stage1>
      ) : (
        <Stage2 model={model} labels={labels} t={t} draft={draft} busy={busy} update={update} />
      )}
    </CardShell>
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
  const summary = [usesTemplates ? (selectedKeys.length ? format(t.templateSelectedSummary, { count: selectedKeys.length }) : t.chooseWorkspace)
    : t.freeBasis, briefStyle?.label].filter(Boolean).join(" · ");
  const proseField = (field) => (
    <TextField
      key={field.key}
      inputId={`ppt-master-dsh-prose-${field.key}`}
      name={field.key}
      label={field.label}
      value={draft.prose?.[field.key] ?? ""}
      placeholder={field.placeholder}
      rows={3}
      locked={field.locked}
      disabled={busy}
      onChange={(value) => update({ prose: { ...draft.prose, [field.key]: value } })}
    />
  );

  return (
    <>
      {core.filter(field => field.key === "core_message").map(proseField)}
      <section className="ppt-master-dsh-sec" ref={templateRef} data-ppt-master-dsh-template aria-labelledby="pptmdsh-template-title">
        <h3 className="ppt-master-dsh-sec-title" id="pptmdsh-template-title">
          {t.designChoice}
          {" "}
          <span className="ppt-master-dsh-badge" data-ppt-master-dsh-template-summary>{summary}</span>
        </h3>
        {invalid ? (
          <Notice tone="error" focusRef={templateErrorRef} data-ppt-master-dsh-template-error>
            <p data-ppt-master-dsh-focus tabIndex={-1}>{invalid}</p>
          </Notice>
        ) : null}
        {usesTemplates && <div className="ppt-master-dsh-row">
          <Button small disabled={busy} data-use-free onClick={useFree}>{t.useFree}</Button>
          {selectedKeys.length > 0 && <small>{format(t.freeReplaces, { count: selectedKeys.length })}</small>}
        </div>}
        {selectedKeys.map(key => <div className="ppt-master-dsh-row-between ppt-master-dsh-picked" key={key}
          data-ppt-master-dsh-selected-kind={kindOfKey(key)}>
          <span>{name(kindOfKey(key))} · <strong>{template.labels?.[key] || key.split(":").at(-1)}</strong></span>
          <Button small disabled={busy} onClick={() => onClearKind(kindOfKey(key))}
            aria-label={t.removeAsset + " · " + name(kindOfKey(key))}>{t.removeAsset}</Button>
        </div>)}
        {explicit.length > 0 && <>
          <p className="ppt-master-dsh-hint">{labels.template_explicit_hint}</p>
          {explicit.map(item => <Toggle
            key={item.key}
            id={`ppt-master-dsh-explicit-${item.key.replace(/[^A-Za-z0-9_-]/g, "_")}`}
            label={`${item.label} · ${name(item.kind)} (${labels.template_source_explicit})`}
            desc={item.path}
            checked={selectedKeys.includes(item.key)}
            disabled={busy}
            onChange={checked => checked ? onSelectTemplate(item) : onClearKind(item.kind)}
          />)}
        </>}
        {children}
      </section>

      <Section title={t.goalSection}>
        {core.filter(field => field.key !== "core_message").map(proseField)}
      </Section>

      <Section collapsible summary={t.moreSettings} hint={t.moreSettingsHint}>
        {extra.map(proseField)}
        <div className="ppt-master-dsh-field">
          <span className="ppt-master-dsh-field-label" id="pptmdsh-canvas-label">{labels.sec_canvas}</span>
          <Choices
            label={labels.sec_canvas}
            options={model.canvas?.options || []}
            value={draft.canvas}
            onChange={(canvas) => update({ canvas })}
            disabled={busy}
          />
        </div>
      </Section>
    </>
  );
}

function DirectionCards({ candidates, value, onChange, disabled, label, t, imageUsage, labels }) {
  const refs = React.useRef([]);
  const active = Math.max(0, candidates.findIndex((candidate) => candidate.index === value));
  const onKey = useRoving(candidates.length, active, (index) => onChange(candidates[index].index), refs);
  return (
    <div className="ppt-master-dsh-directions" role="radiogroup" aria-label={label} onKeyDown={onKey} data-ppt-master-dsh-directions>
      {candidates.map((candidate, index) => {
        const checked = value === candidate.index;
        return (
          <button
            type="button"
            role="radio"
            aria-checked={checked}
            key={candidate.index}
            ref={(node) => { refs.current[index] = node; }}
            className="ppt-master-dsh-card ppt-master-dsh-direction"
            disabled={disabled}
            tabIndex={checked ? 0 : -1}
            title={labels.direction_apply_hint}
            data-ppt-master-dsh-direction={candidate.index}
            onClick={() => onChange(candidate.index)}
          >
            <span className="ppt-master-dsh-row-between">
              <span className="ppt-master-dsh-card-name">{candidate.name}</span>
              <span className="ppt-master-dsh-row">
                {candidate.recommended ? <span className="ppt-master-dsh-badge">{labels.recommended}</span> : null}
                <Check />
              </span>
            </span>
            <span className="ppt-master-dsh-sample-wrap">
              <SamplePage candidate={candidate} t={t} imageUsage={imageUsage} />
              <span className="ppt-master-dsh-sample-caption">{t.layoutSample}</span>
            </span>
            <Swatches palette={candidate.palette} />
            <span className="ppt-master-dsh-card-note">{candidate.note}</span>
          </button>
        );
      })}
    </div>
  );
}

function Stage2({ model, labels, t, draft, busy, update }) {
  const lockedDepth = draft.generation_mode === "split" || draft.refine_spec;
  const usesAi = (draft.image_usage || []).includes("ai");

  // "none" is exclusive, as on the page.
  function setImageUsage(next, extra = {}) {
    const previous = draft.image_usage || [];
    const usage = extra.ai_requirement !== undefined ? next : previous.includes("none") ? next.filter((id) => id !== "none")
      : next.includes("none") ? ["none"] : next;
    const patch = { image_usage: usage, ...extra };
    if (draft.image_notes_origin === "user" && draft.image_notes?.trim()
      && (!previous.every(id => usage.includes(id)) || !usage.every(id => previous.includes(id)) || extra.ai_requirement !== undefined && extra.ai_requirement !== draft.ai_requirement)) {
      patch.review_image_notes = true;
    }
    if (model.design_version >= 2 && draft.image_notes_origin !== "user") {
      const original = model.image.usage || [];
      patch.image_notes = original.length === usage.length && usage.every(id => original.includes(id))
        ? model.image.notes : "";
    }
    update(patch);
  }

  return (
    <>
      {model.design_version >= 2 && <>
        <StyleStudio {...{model, draft, update, t, busy}} />
        <ImageIntent {...{model, draft, update, t, busy}} setUsage={setImageUsage} />
        {draft.review_image_notes && <Notice tone="warn">
          <TextField label={labels.image_usage_notes} value={draft.image_notes} disabled={busy}
            onChange={value => update({image_notes:value})}/>
          <Button small disabled={busy} onClick={() => update({review_image_notes:false})}>{t.confirmImageNotes}</Button>
        </Notice>}
      </>}
      <Section collapsible={model.design_version >= 2} title={t.directionsLabel} hint={t.directionsHint}>
        <DirectionCards
          candidates={model.directions?.candidates || []}
          value={draft.direction}
          onChange={(direction) => update({ direction, ...(model.directions.candidates[direction]?.locked_rendering ? { rendering_override: "" } : {}) })}
          disabled={busy}
          label={labels.sec_design_directions}
          t={t}
          imageUsage={draft.image_usage}
          labels={labels}
        />
      </Section>

      <Section>
        {model.delivery_purpose?.visible ? (
          <div className="ppt-master-dsh-field">
            <span className="ppt-master-dsh-field-label">{labels.delivery_purpose}</span>
            <Choices
              label={labels.delivery_purpose}
              options={model.delivery_purpose.options || []}
              value={draft.delivery_purpose}
              onChange={(value) => update({ delivery_purpose: value })}
              disabled={busy}
              stacked
            />
          </div>
        ) : null}
        <TextField
          inputId="ppt-master-dsh-page-count"
          label={labels.sec_pages}
          value={draft.page_count ?? ""}
          placeholder={labels.placeholder_pages}
          disabled={busy}
          onChange={(value) => update({ page_count: value })}
        />
      </Section>

      <Section collapsible summary={t.productionOptions} hint={t.productionOptionsHint}>
        <h3 className="ppt-master-dsh-sec-title">{labels.sec_images}</h3>
        <Choices
          multiple
          label={labels.sec_images}
          options={model.image?.options || []}
          value={draft.image_usage || []}
          onChange={setImageUsage}
          disabled={busy}
        />
        {usesAi ? (
          <div className="ppt-master-dsh-field">
            <span className="ppt-master-dsh-field-label">{labels.image_ai_path}</span>
            <Choices
              label={labels.image_ai_path}
              options={model.image?.ai_path?.options || []}
              value={draft.image_ai_path}
              onChange={(value) => update({ image_ai_path: value })}
              disabled={busy}
              stacked
            />
          </div>
        ) : null}
        <TextField
          inputId="ppt-master-dsh-image-notes"
          label={labels.image_usage_notes}
          value={draft.image_notes ?? ""}
          placeholder={labels.image_usage_notes_placeholder}
          rows={2}
          disabled={busy}
          onChange={(value) => update({ image_notes: value, ...(model.design_version >= 2 ? { image_notes_origin: "user" } : {}) })}
        />

        <h3 className="ppt-master-dsh-sec-title">{labels.sec_mode}</h3>
        <div className="ppt-master-dsh-field">
          <Choices
            stacked
            label={labels.sec_mode}
            options={model.production?.generation_mode?.options || []}
            value={draft.generation_mode}
            onChange={(value) => update({ generation_mode: value })}
            disabled={busy}
          />
          {draft.generation_mode === "split" ? <p className="ppt-master-dsh-hint" data-ppt-master-dsh-split-note>{t.splitNote}</p> : null}
        </div>
        <div className="ppt-master-dsh-field">
          <span className="ppt-master-dsh-field-label">{labels.sec_refine}</span>
          <Toggle
            id="ppt-master-dsh-refine"
            label={draft.refine_spec ? labels.refine_on_desc : labels.refine_off_desc}
            checked={Boolean(draft.refine_spec)}
            disabled={busy}
            onChange={(value) => update({ refine_spec: value })}
          />
        </div>
        <div className="ppt-master-dsh-field">
          <span className="ppt-master-dsh-field-label">{labels.sec_design_spec_depth}</span>
          <div>
            <Choices
              stacked
              label={labels.sec_design_spec_depth}
              options={model.production?.design_spec_depth?.options || []}
              value={lockedDepth ? "complete" : draft.design_spec_depth}
              onChange={(value) => update({ design_spec_depth: value })}
              disabled={busy || lockedDepth}
            />
            {lockedDepth ? <p className="ppt-master-dsh-hint">{labels.design_spec_depth_locked}</p> : null}
          </div>
        </div>

        <h3 className="ppt-master-dsh-sec-title">{labels.sec_proactive_execution}</h3>
        <p className="ppt-master-dsh-hint">{labels.proactive_execution_hint}</p>
        <Toggle id="ppt-master-dsh-notes" label={labels.proactive_speaker_notes} desc={labels.proactive_speaker_notes_desc}
          checked={Boolean(draft.proactive_speaker_notes)} disabled={busy}
          onChange={(value) => update({ proactive_speaker_notes: value })} />
        <Toggle id="ppt-master-dsh-animations" label={labels.proactive_custom_animations} desc={labels.proactive_custom_animations_desc}
          checked={Boolean(draft.proactive_custom_animations)} disabled={busy}
          onChange={(value) => update({ proactive_custom_animations: value })} />
        <Toggle id="ppt-master-dsh-narration" label={labels.proactive_narration_audio} desc={labels.proactive_narration_audio_desc}
          checked={Boolean(draft.proactive_narration_audio)} disabled={busy}
          onChange={(value) => update({ proactive_narration_audio: value })} />

        {model.template_application?.visible ? (
          <>
            <h3 className="ppt-master-dsh-sec-title">{labels.sec_template_application}</h3>
            <p className="ppt-master-dsh-hint">{labels.template_application_hint}</p>
            <TextField
              inputId="ppt-master-dsh-template-application"
              label={labels.sec_template_application}
              value={draft.template_application ?? ""}
              placeholder={labels.placeholder_template_application}
              rows={3}
              disabled={busy}
              onChange={(value) => update({ template_application: value })}
            />
          </>
        ) : null}
      </Section>
    </>
  );
}

function Swatches({ palette }) {
  const entries = Object.entries(palette || {}).filter(([, hex]) => typeof hex === "string" && hex);
  return (
    <div className="ppt-master-dsh-swatches" aria-hidden="true">
      {entries.map(([role, hex]) => (
        <span key={role} className="ppt-master-dsh-swatch" style={{ backgroundColor: hex }} />
      ))}
    </div>
  );
}
