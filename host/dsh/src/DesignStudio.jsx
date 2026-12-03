import { React } from "./host.js";
import { Button, Section, Swatches } from "./ui.jsx";
import { SamplePage } from "./SamplePage.jsx";

import { effectivePaletteSource } from "../lib/confirmModel.js";

function sampleImage(image, roles, palette) {
  if (!image || !roles || !palette) return image;
  const svg = atob(image.split(",")[1]).replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi,
    paint => palette[roles[paint]] || paint);
  return "data:image/svg+xml;base64," + btoa(svg);
}

const featured = ["pixel-art", "dark-tech", "ink-wash", "glassmorphism"];

export function BriefStylePicker({ entries, value, onChange, busy, t }) {
  const [expanded, setExpanded] = React.useState(false);
  const toggle = React.useRef(null);
  const [enlarged, setEnlarged] = React.useState(false);
  const selected = entries.find(item => item.id === value);
  const quick = featured.map(id => entries.find(item => item.id === id)).filter(Boolean);
  const others = entries.filter(item => !quick.includes(item));
  const visible = expanded ? [...quick, ...others] : selected && others.includes(selected) ? [...quick, selected] : quick;
  return <section className="ppt-master-dsh-sec" data-brief-styles aria-labelledby="pptmdsh-brief-styles">
    <div className="ppt-master-dsh-row-between">
      <h3 className="ppt-master-dsh-sec-title" id="pptmdsh-brief-styles">{t.deckStyle}</h3>
      {others.length > 0 && <button className="ppt-master-dsh-btn ppt-master-dsh-link" type="button" ref={toggle}
        disabled={busy} aria-expanded={expanded} aria-controls="pptmdsh-style-options" onClick={() => setExpanded(!expanded)}>
        {expanded ? t.collapseStyles : t.allStyles + " (" + entries.length + ")"}
      </button>}
    </div>
    <div className="ppt-master-dsh-brief-styles" id="pptmdsh-style-options" onKeyDown={event => {
      if (expanded && event.key === "Escape") { setExpanded(false); toggle.current?.focus(); }
    }}>
      {visible.map(item => <button type="button" key={item.id} data-style-id={item.id}
        className="ppt-master-dsh-style-choice" aria-pressed={value === item.id} disabled={busy}
        onClick={() => onChange(item.id)}>
        {item.cover && <img src={item.cover} alt="" loading={quick.includes(item) ? "eager" : "lazy"} />}
        <span><strong>{item.label}</strong>{value === item.id && <small>{t.selected}</small>}</span>
      </button>)}
    </div>
    {selected && <>
      <div className="ppt-master-dsh-row-between ppt-master-dsh-style-current">
        <p role="status">{selected.desc}</p>
        <span className="ppt-master-dsh-row">
          {selected.cover && <Button small aria-expanded={enlarged} onClick={() => setEnlarged(!enlarged)}>
            {enlarged ? t.hideSample : t.enlargeSample}
          </Button>}
          <Button small disabled={busy} onClick={() => { onChange(""); setEnlarged(false); toggle.current?.focus(); }}>{t.followDirection}</Button>
        </span>
      </div>
      {enlarged && selected.cover && <figure className="ppt-master-dsh-paper"><img src={selected.cover} alt={selected.label + " · " + t.styleSample} /></figure>}
    </>}
  </section>;
}

export function StyleStudio({ model, draft, update, t, busy }) {
  const [expanded, setExpanded] = React.useState(false);
  const [page, setPage] = React.useState("body");
  const entries = model.visual_styles || [];
  const selected = entries.find(item => item.id === draft.visual_style_override);
  const direction = model.directions.candidates[draft.direction];
  const source = effectivePaletteSource(model, draft);
  const palette = source === "sample" ? selected?.palette : direction.palette;
  const preview = sampleImage(page === "cover" ? selected?.title_cover : selected?.cover,
    selected?.paint_roles, source === "direction" ? palette : null);
  const shortlist = featured.map(id => entries.find(item => item.id === id)).filter(Boolean);
  if (selected && !shortlist.includes(selected)) shortlist.unshift(selected);
  return <Section>
    <figure className="ppt-master-dsh-paper">
      {preview ? <img src={preview} alt={selected.label} /> :
        <SamplePage candidate={direction} t={t} imageUsage={draft.image_usage} />}
      <figcaption>{selected ? t.styleSample : t.layoutSample} · {selected?.label || direction?.name}</figcaption>
    </figure>
    {selected && <p className="ppt-master-dsh-card-note">{selected.desc}</p>}
    {selected?.title_cover && <div className="ppt-master-dsh-row">
      {[["cover", t.coverPage], ["body", t.bodyPage]].map(([id, label]) =>
        <Button small key={id} pressed={page === id} onClick={() => setPage(id)}>{label}</Button>)}
    </div>}
    {selected && <Swatches palette={palette} />}
    {selected?.palette && <div className="ppt-master-dsh-row">
      <Button small disabled={busy || direction.keep_palette} pressed={source === "sample"}
        onClick={() => update({palette_source:"sample"})}>{t.samplePalette}</Button>
      <Button small disabled={busy} pressed={source !== "sample"}
        onClick={() => update({palette_source:"direction"})}>{t.keepPalette}</Button>
    </div>}
    <div className="ppt-master-dsh-row-between"><strong>{t.deckStyle}</strong>
      <Button small disabled={busy} onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
        {expanded ? t.collapseStyles : t.allStyles + " (" + entries.length + ")"}
      </Button></div>
    <div className="ppt-master-dsh-style-grid" onKeyDown={event => {
      if (event.key === "Escape") { setExpanded(false); event.currentTarget.previousElementSibling?.querySelector("button")?.focus(); }
    }}>
      {(expanded ? entries : shortlist).map(item => <button key={item.id} type="button"
        className="ppt-master-dsh-tile" aria-pressed={item.id === selected?.id}
        disabled={busy} onClick={() => update({ visual_style_override: item.id, ...(item.palette ? { palette_source: draft.palette_source || "sample" } : {}) })}>
        {item.cover && <img loading="lazy" src={item.cover} alt="" />}
        <strong>{item.label}{item.id === selected?.id && " ✓"}</strong></button>)}
    </div>
    {selected && <Button small disabled={busy} onClick={() => update({ visual_style_override: "", palette_source: "", ...(draft.rendering_override === "direction" ? { rendering_override: "" } : {}) })}>{t.followDirection}</Button>}
  </Section>;
}

export function ImageIntent({ model, draft, update, busy, t, setUsage }) {
  const usesAi = draft.image_usage.includes("ai");
  const mode = usesAi ? draft.ai_requirement : "off";
  const rows = draft.required_assets || [];
  const [showRenderings, setShowRenderings] = React.useState(false);
  const rendering = model.renderings.find(item => item.id === draft.rendering_override);
  const direction = model.directions.candidates[draft.direction];
  const strategy = direction?.image_strategy;
  const selected = model.visual_styles.find(item => item.id === draft.visual_style_override);
  const paired = model.renderings.find(item => item.id === (selected?.rendering || selected?.id));
  const theme = effectivePaletteSource(model, draft);
  const automatic = theme && !direction.keep_rendering && !draft.rendering_override ? paired : null;
  const inherited = strategy?.name || model.renderings.find(item => item.id === strategy?.rendering)?.label;
  const active = rendering?.id || automatic?.id || strategy?.rendering;
  function newAsset() {
    return { id: "ai-" + Array.from(crypto.getRandomValues(new Uint8Array(12)), v => v.toString(16).padStart(2,"0")).join(""), page: 1, purpose: t.coverImage };
  }
  function choose(value) {
    const sources = draft.image_usage.filter(id => id !== "none" && id !== "ai");
    if (value !== "off") sources.unshift("ai");
    setUsage(sources.length ? sources : ["none"], {
      ai_requirement: value === "required" ? "required" : "allowed",
      required_assets: value === "required" && !rows.length ? [newAsset()] : rows,
    });
  }
  function patch(index, change) {
    update({ required_assets: rows.map((row, i) => i === index ? { ...row, ...change } : row) });
  }
  return <Section title={t.aiPictures}>
    <div className="ppt-master-dsh-row">{[["off", t.noAi], ["allowed", t.optionalAi], ["required", t.requiredAi]].map(([id,label]) =>
      <Button small key={id} pressed={mode === id} disabled={busy} onClick={() => choose(id)}>{label}</Button>)}</div>
    {mode === "required" && <div className="ppt-master-dsh-stage">{rows.map((row,index) => <div className="ppt-master-dsh-asset" key={row.id}>
      <label>{t.targetPage}<input className="ppt-master-dsh-input" type="number" min="1" disabled={busy} value={row.page || ""}
        onChange={e => patch(index,{page:Number(e.target.value)})}/></label>
      <label>{t.imagePurpose}<input className="ppt-master-dsh-input" disabled={busy} value={row.purpose}
        onChange={e => patch(index,{purpose:e.target.value})}/></label>
      <Button small disabled={busy || rows.length === 1} onClick={() => update({ required_assets: rows.filter((_,i) => i !== index) })}>{t.removeAsset}</Button>
    </div>)}<Button small disabled={busy} onClick={() => update({ required_assets:[...rows,newAsset()] })}>{t.addAsset}</Button></div>}
    {usesAi && <div className="ppt-master-dsh-stage">
      <div className="ppt-master-dsh-row-between"><strong>{t.rendering}</strong>
        <Button small disabled={busy || direction.locked_rendering} aria-expanded={showRenderings}
          onClick={() => setShowRenderings(!showRenderings)}>{rendering?.label || automatic?.label || inherited || t.followDirection}</Button>
      </div>
      {paired && !direction.locked_rendering && paired.id !== active &&
        <Button small disabled={busy} onClick={() => update({ rendering_override: theme && !direction.keep_rendering ? "" : paired.id })}>
          {t.matchIllustration} · {paired.label}
        </Button>}
      {showRenderings && !direction.locked_rendering && <>
        <div className="ppt-master-dsh-style-grid">
          {model.renderings.map(item => <button key={item.id} type="button" className="ppt-master-dsh-tile"
            disabled={busy} aria-pressed={active === item.id} onClick={() => update({rendering_override:item.id})}>
            {item.cover && <img src={item.cover} loading="lazy" alt=""/>}<strong>{item.label}</strong>
          </button>)}
        </div>
        <Button small disabled={busy} onClick={() => { update({rendering_override:theme ? "direction" : ""}); setShowRenderings(false); }}>{t.followDirection}</Button>
      </>}
    </div>}
  </Section>;
}
