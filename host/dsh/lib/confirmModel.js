/**
 * The initial card draft of a confirmation stage, and the three-way merge a
 * saved draft goes through when its recommendation has changed since.
 *
 * Pure data with no host imports: the Node loop (lib/confirm.js) and the
 * browser card (src/ConfirmCard.jsx) both build the same initial draft, so
 * what the host saves as a baseline is exactly what the card showed.
 */

export function stage1Initial(model) {
  const template = model.template || {};
  const preselected = [...(template.preselected_keys || [])];
  return {
    ...(model.visual_styles ? { preferred_visual_style: "" } : {}),
    prose: Object.fromEntries((model.prose || []).map((field) => [field.key, field.value ?? ""])),
    canvas: model.canvas?.value ?? "",
    template: {
      mode: template.mode ?? "free_design",
      selection_keys: preselected,
      labels: Object.fromEntries(preselected.map(key => [
        key, template.featured?.find(item => item.key === key)?.label || template.explicit?.find(item => item.key === key)?.label || key.split(":").at(-1),
      ])),
    },
  };
}

export function stage2Initial(model) {
  const production = model.production || {};
  const preferred = model.preferred_visual_style || "";
  return {
    ...(model.design_version >= 3 ? { palette_source: preferred ? "sample" : "" } : {}),
    ...(model.design_version >= 2 ? {
      review_image_notes: false, visual_style_override: preferred, rendering_override: "", ai_requirement: "allowed",
      required_assets: [], image_notes_origin: "recommended",
    } : {}),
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

export function effectivePaletteSource(model, draft) {
  if (!draft.visual_style_override || !draft.palette_source) return "";
  return model.directions.candidates[draft.direction]?.keep_palette ? "direction" : draft.palette_source;
}

export function stageInitial(stage, model) {
  return stage === 1 ? stage1Initial(model) : stage2Initial(model);
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Draft keys whose value differs from the baseline. Prose is compared one
 * field at a time, as `prose.<field>`.
 */
export function editedKeys(fields, baseline) {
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

/**
 * Merge a saved draft onto a fresh initial draft.
 *
 * Only what the user edited is carried over; a field nobody touched keeps
 * the new recommendation. `changed` names the fields whose recommendation
 * moved since the draft was saved and `conflicts` those the user also edited,
 * which the card asks the user to check before submitting.
 */
export function mergeDraft(saved, initial) {
  const fields = saved?.fields;
  if (!fields || typeof fields !== "object") return { fields: initial, edited: [], changed: [], conflicts: [] };
  const baseline = saved.baseline && typeof saved.baseline === "object" ? saved.baseline : {};
  const edited = editedKeys(fields, baseline);
  const changed = editedKeys(initial, baseline);
  const conflicts = edited.filter((key) => changed.includes(key));
  const merged = { ...initial, prose: { ...(initial.prose || {}) } };
  for (const key of edited) {
    if (key.startsWith("prose.")) {
      const name = key.slice("prose.".length);
      if (name in (initial.prose || {})) merged.prose[name] = fields.prose?.[name];
    } else if (key in initial) {
      merged[key] = fields[key];
    }
  }
  if (!initial.prose) delete merged.prose;
  if ("image_notes_origin" in initial && !("image_notes_origin" in fields) && edited.includes("image_notes")) {
    merged.image_notes_origin = "user";
  }
  return { fields: merged, edited, changed, conflicts };
}

/**
 * What the card shows as edited but its submit left out or changed.
 *
 * The host cannot see text a card never sends, but it does hold the draft
 * the card echoed back: every prose field the user changed on the card must
 * reach the selection with the same words, and a template mode of
 * `templates` must carry the keys the draft shows. Anything else is a card
 * that dropped the user's typing, and the submit is refused for a retry.
 */
export function droppedEdits(selection, draft, model, stage) {
  const chosen = selection && typeof selection === "object" ? selection : {};
  const fields = draft && typeof draft === "object" ? draft : {};
  const lost = [];
  if (stage === 1) {
    const prose = chosen.prose && typeof chosen.prose === "object" ? chosen.prose : {};
    for (const field of model?.prose || []) {
      if (field.locked) continue;
      const shown = fields.prose?.[field.key];
      const recommended = field.value ?? "";
      if (shown === undefined || shown === recommended) continue; // untouched on the card
      if ((prose[field.key] ?? recommended) !== shown) lost.push(`prose.${field.key}`);
    }
    if ((fields.preferred_visual_style || "") !== (chosen.preferred_visual_style || "")) lost.push("preferred_visual_style");
    const template = fields.template;
    if (template?.mode === "templates") {
      const wanted = [...(template.selection_keys || [])].sort();
      const sent = [...(chosen.template?.selection_keys || [])].sort();
      if (chosen.template?.mode !== "templates" || JSON.stringify(wanted) !== JSON.stringify(sent)) {
        lost.push("template");
      }
    }
  }
  if (stage === 2 && model?.design_version >= 2) {
    const keys = ["image_usage", "image_notes", "image_notes_origin", "visual_style_override"];
    if (model.design_version >= 3 && (chosen.palette_source || fields.palette_source) &&
        effectivePaletteSource(model, fields) !== chosen.palette_source) lost.push("palette_source");
    if (fields.image_usage?.includes("ai")) {
      keys.push("ai_requirement", "rendering_override");
      if (fields.ai_requirement === "required") keys.push("required_assets");
    }
    for (const key of keys) {
      if (key in fields && !same(fields[key], chosen[key])) lost.push(key);
    }
    if (fields.review_image_notes) lost.push("image_notes");
  }
  return lost;
}
