import { React } from "./host.js";
import { answer, envelope } from "./protocol.js";
import { draftKey, readDraft, writeDraft } from "./draft.js";
import { format, strings } from "./i18n.js";
import { CSS } from "./styles.js";
import { Button, Choices, Notice, Section, Swatches, TextField, Toggle } from "./ui.jsx";
import { Gallery, kindOfKey } from "./Gallery.jsx";

const KINDS = ["brand", "style", "layout", "deck"];

function stage1Initial(model) {
  const template = model.template || {};
  const preselected = [...(template.preselected_keys || [])];
  return {
    prose: Object.fromEntries((model.prose || []).map((field) => [field.key, field.value ?? ""])),
    canvas: model.canvas?.value ?? "",
    template: {
      mode: template.mode ?? "free_design",
      selection_keys: preselected,
      labels: Object.fromEntries(preselected.map((key) => [key, key.split(":").at(-1)])),
    },
  };
}

function stage2Initial(model) {
  const production = model.production || {};
  return {
    direction: model.directions?.selected ?? 0,
    delivery_purpose: model.delivery_purpose?.value ?? "balanced",
    page_count: model.page_count?.value ?? "",
    image_usage: [...(model.image?.usage || [])],
    image_notes: model.image?.notes ?? "",
    image_ai_path: model.image?.ai_path?.value ?? "",
    proactive_speaker_notes: production.proactive_speaker_notes ?? true,
    proactive_custom_animations: production.proactive_custom_animations ?? false,
    proactive_narration_audio: production.proactive_narration_audio ?? false,
    generation_mode: production.generation_mode?.value ?? "continuous",
    refine_spec: production.refine_spec ?? false,
    design_spec_depth: production.design_spec_depth?.value ?? "brief",
    template_application: model.template_application?.value ?? "",
  };
}

/** The host echoes the draft on every new question; the store covers reloads of the same card. */
function startDraft(detail, model) {
  const echoed = detail.draft;
  if (echoed && typeof echoed === "object" && Object.keys(echoed).length) return echoed;
  const stored = readDraft(draftKey(detail));
  if (stored) return stored;
  return detail.stage === 1 ? stage1Initial(model) : stage2Initial(model);
}

export function ConfirmCard({ detail, pending, question }) {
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

  // One workspace per kind: selecting one of a kind replaces its predecessor.
  function selectTemplate(item) {
    const kind = item.kind || kindOfKey(item.key);
    const kept = (draft.template.selection_keys || []).filter((existing) => kindOfKey(existing) !== kind);
    update({
      template: {
        ...draft.template,
        selection_keys: [...kept, item.key],
        labels: { ...draft.template.labels, [item.key]: item.label || item.id || kind },
      },
    });
  }

  function clearTemplateKind(kind) {
    update({
      template: {
        ...draft.template,
        selection_keys: (draft.template.selection_keys || []).filter((existing) => kindOfKey(existing) !== kind),
      },
    });
  }

  function submitStage1() {
    const template = draft.template || { mode: "free_design", selection_keys: [] };
    const selection = {
      canvas: draft.canvas,
      prose: {},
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
      image_usage: [...(draft.image_usage || [])],
      image_notes: draft.image_notes ?? "",
      proactive_speaker_notes: Boolean(draft.proactive_speaker_notes),
      proactive_custom_animations: Boolean(draft.proactive_custom_animations),
      proactive_narration_audio: Boolean(draft.proactive_narration_audio),
      generation_mode: draft.generation_mode,
      refine_spec: Boolean(draft.refine_spec),
      design_spec_depth: lockedDepth ? "complete" : (draft.design_spec_depth ?? "brief"),
    };
    if (model.delivery_purpose?.visible) selection.delivery_purpose = draft.delivery_purpose;
    if (selection.image_usage.includes("ai")) selection.image_ai_path = draft.image_ai_path;
    if (model.template_application?.visible) selection.template_application = draft.template_application ?? "";
    send({ action: "submit", selection, draft });
  }

  const isStage1 = detail.stage === 1;
  const submitLabel = isStage1 ? labels.btn_confirm_contract : labels.btn_confirm_final_plan;
  const blocked = busy || detail.projectionOk === false;
  const later = <Button onClick={() => send({ action: "later" })} disabled={busy}>{t.later}</Button>;

  return (
    <div className="ppt-master-dsh" lang={detail.lang} data-ppt-master-dsh-view="confirm" data-ppt-master-dsh-stage={detail.stage}>
      <style>{CSS}</style>
      <header className="ppt-master-dsh-h">
        <div>
          <h2>{isStage1 ? labels.stage_anchors : labels.stage_final_plan}</h2>
          <p>{detail.projectName}</p>
        </div>
        {detail.panel ? null : later}
      </header>

      {detail.projectionOk === false ? (
        <Notice tone="warn">
          <p>{t.projectionBroken}</p>
          <p className="ppt-master-dsh-mono">{detail.projectionError}</p>
        </Notice>
      ) : null}
      {detail.error ? <Notice tone="error">{detail.error}</Notice> : null}
      {invalid ? <Notice tone="error">{invalid}</Notice> : null}
      {failure ? <Notice tone="error">{failure}</Notice> : null}

      {detail.panel ? (
        <Gallery
          detail={detail}
          t={t}
          labels={labels}
          draft={draft}
          busy={busy}
          onSelect={selectTemplate}
          onNavigate={(fields) => send({ ...fields, draft })}
        />
      ) : isStage1 ? (
        <Stage1
          model={model} labels={labels} t={t} draft={draft} busy={busy} update={update}
          onSelectKind={(kind) => send({ action: "catalog", kind, query: "", offset: 0, draft })}
          onSelectTemplate={selectTemplate}
          onClearKind={clearTemplateKind}
        />
      ) : (
        <Stage2 model={model} labels={labels} t={t} draft={draft} busy={busy} update={update} />
      )}

      {detail.panel ? null : (
        <footer className="ppt-master-dsh-foot">
          <span className="ppt-master-dsh-spacer" />
          {later}
          <Button primary onClick={isStage1 ? submitStage1 : submitStage2} disabled={blocked}>
            {busy ? t.sending : submitLabel}
          </Button>
        </footer>
      )}
    </div>
  );
}

function Stage1({ model, labels, t, draft, busy, update, onSelectKind, onSelectTemplate, onClearKind }) {
  const template = draft.template || { mode: "free_design", selection_keys: [], labels: {} };
  const explicit = model.template?.explicit || [];
  const selectedKeys = template.selection_keys || [];
  const usesTemplates = template.mode === "templates";
  const setMode = (mode) => update({
    template: { ...template, mode, selection_keys: mode === "templates" ? selectedKeys : [] },
  });
  const kindName = (kind) => labels[`template_kind_${kind}`] || kind;

  return (
    <>
      {(model.prose || []).map((field) => (
        <Section key={field.key}>
          <TextField
            inputId={`ppt-master-dsh-prose-${field.key}`}
            label={field.label}
            value={draft.prose?.[field.key] ?? ""}
            placeholder={field.placeholder}
            rows={3}
            locked={field.locked}
            onChange={(value) => update({ prose: { ...draft.prose, [field.key]: value } })}
          />
        </Section>
      ))}

      <Section title={labels.sec_canvas}>
        <Choices
          options={model.canvas?.options || []}
          value={draft.canvas}
          onChange={(canvas) => update({ canvas })}
          disabled={busy}
        />
      </Section>

      <Section title={labels.sec_template_choice} hint={labels.template_choice_hint}>
        <div className="ppt-master-dsh-grid">
          <button type="button" className="ppt-master-dsh-card" aria-pressed={!usesTemplates} disabled={busy}
            onClick={() => setMode("free_design")}>
            <span className="ppt-master-dsh-card-name">{labels.template_free_title}</span>
            <span className="ppt-master-dsh-card-note">{labels.template_free_desc}</span>
          </button>
          <button type="button" className="ppt-master-dsh-card" aria-pressed={usesTemplates} disabled={busy}
            onClick={() => setMode("templates")}>
            <span className="ppt-master-dsh-card-name">{labels.template_use_title}</span>
            <span className="ppt-master-dsh-card-note">{labels.template_use_desc}</span>
          </button>
        </div>
        {usesTemplates ? (
          <div className="ppt-master-dsh-stage">
            <p className="ppt-master-dsh-hint">{labels.template_library_hint}</p>
            {KINDS.map((kind) => {
              const key = selectedKeys.find((item) => kindOfKey(item) === kind);
              const name = kindName(kind);
              return (
                <div className="ppt-master-dsh-row-between" key={kind}>
                  <span data-ppt-master-dsh-selected-kind={kind}>
                    {name}
                    {key ? (
                      <span className="ppt-master-dsh-badge">
                        {t.selected} · {template.labels?.[key] || key.split(":").at(-1)}
                      </span>
                    ) : null}
                  </span>
                  <span className="ppt-master-dsh-row">
                    {key ? (
                      <Button small disabled={busy} onClick={() => onClearKind(kind)}>
                        {labels.template_select_none}
                      </Button>
                    ) : null}
                    <Button small disabled={busy} onClick={() => onSelectKind(kind)} data-ppt-master-dsh-pick={kind}>
                      {format(key ? t.changeKind : t.selectKind, { kind: name })}
                    </Button>
                  </span>
                </div>
              );
            })}
            {explicit.length ? (
              <>
                <p className="ppt-master-dsh-hint">{labels.template_explicit_hint}</p>
                {explicit.map((item) => (
                  <Toggle
                    key={item.key}
                    label={`${item.label} · ${kindName(item.kind)} (${labels.template_source_explicit})`}
                    desc={item.path}
                    checked={selectedKeys.includes(item.key)}
                    disabled={busy}
                    onChange={(checked) => (checked
                      ? onSelectTemplate({ key: item.key, kind: item.kind, label: item.label })
                      : onClearKind(item.kind))}
                  />
                ))}
              </>
            ) : null}
          </div>
        ) : null}
      </Section>
    </>
  );
}

function Stage2({ model, labels, t, draft, busy, update }) {
  const lockedDepth = draft.generation_mode === "split" || draft.refine_spec;
  const usesAi = (draft.image_usage || []).includes("ai");

  // "none" is exclusive, as on the page.
  function setImageUsage(next) {
    const previous = draft.image_usage || [];
    const usage = previous.includes("none") ? next.filter((id) => id !== "none")
      : next.includes("none") ? ["none"] : next;
    update({ image_usage: usage });
  }

  return (
    <>
      <Section title={labels.sec_design_directions} hint={labels.design_directions_hint}>
        <div className="ppt-master-dsh-grid">
          {(model.directions?.candidates || []).map((candidate) => (
            <button
              type="button"
              key={candidate.index}
              className="ppt-master-dsh-card"
              aria-pressed={draft.direction === candidate.index}
              disabled={busy}
              title={labels.direction_apply_hint}
              data-ppt-master-dsh-direction={candidate.index}
              onClick={() => update({ direction: candidate.index })}
            >
              <span className="ppt-master-dsh-row-between">
                <span className="ppt-master-dsh-card-name">{candidate.name}</span>
                {candidate.recommended ? <span className="ppt-master-dsh-badge">{labels.recommended}</span> : null}
              </span>
              <Swatches palette={candidate.palette} />
              <span className="ppt-master-dsh-sample" style={{
                fontFamily: candidate.typography?.heading_css || "sans-serif",
                fontSize: "17px",
                fontWeight: "600",
              }}>
                {labels.preview_big_title || candidate.typography?.heading || ""}
              </span>
              <span className="ppt-master-dsh-card-note">{candidate.note}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section>
        {model.delivery_purpose?.visible ? (
          <div className="ppt-master-dsh-field">
            <span className="ppt-master-dsh-field-label">{labels.delivery_purpose}</span>
            <Choices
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
          onChange={(value) => update({ page_count: value })}
        />
      </Section>

      <Section title={labels.sec_images}>
        <Choices
          multiple
          options={model.image?.options || []}
          value={draft.image_usage || []}
          onChange={setImageUsage}
          disabled={busy}
        />
        {usesAi ? (
          <div className="ppt-master-dsh-field">
            <span className="ppt-master-dsh-field-label">{labels.image_ai_path}</span>
            <Choices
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
          onChange={(value) => update({ image_notes: value })}
        />
      </Section>

      <Section title={labels.sec_mode}>
        <div className="ppt-master-dsh-field">
          <span className="ppt-master-dsh-field-label">{labels.sec_mode}</span>
          <Choices
            stacked
            options={model.production?.generation_mode?.options || []}
            value={draft.generation_mode}
            onChange={(value) => update({ generation_mode: value })}
            disabled={busy}
          />
        </div>
        <div className="ppt-master-dsh-field">
          <span className="ppt-master-dsh-field-label">{labels.sec_refine}</span>
          <Toggle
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
              options={model.production?.design_spec_depth?.options || []}
              value={lockedDepth ? "complete" : draft.design_spec_depth}
              onChange={(value) => update({ design_spec_depth: value })}
              disabled={busy || lockedDepth}
            />
            {lockedDepth ? <p className="ppt-master-dsh-hint">{labels.design_spec_depth_locked}</p> : null}
          </div>
        </div>
      </Section>

      <Section title={labels.sec_proactive_execution} hint={labels.proactive_execution_hint}>
        <Toggle label={labels.proactive_speaker_notes} desc={labels.proactive_speaker_notes_desc}
          checked={Boolean(draft.proactive_speaker_notes)} disabled={busy}
          onChange={(value) => update({ proactive_speaker_notes: value })} />
        <Toggle label={labels.proactive_custom_animations} desc={labels.proactive_custom_animations_desc}
          checked={Boolean(draft.proactive_custom_animations)} disabled={busy}
          onChange={(value) => update({ proactive_custom_animations: value })} />
        <Toggle label={labels.proactive_narration_audio} desc={labels.proactive_narration_audio_desc}
          checked={Boolean(draft.proactive_narration_audio)} disabled={busy}
          onChange={(value) => update({ proactive_narration_audio: value })} />
      </Section>

      {model.template_application?.visible ? (
        <Section title={labels.sec_template_application} hint={labels.template_application_hint}>
          <textarea
            id="ppt-master-dsh-template-application"
            className="ppt-master-dsh-ta"
            rows={3}
            value={draft.template_application ?? ""}
            placeholder={labels.placeholder_template_application}
            onChange={(event) => update({ template_application: event.target.value })}
          />
        </Section>
      ) : null}

      <Notice>{t.advancedHint}</Notice>
    </>
  );
}
