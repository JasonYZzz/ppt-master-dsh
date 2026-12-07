import { React } from "./host.js";
import { Button, Section, Swatches } from "./ui.jsx";
import { SamplePage } from "./SamplePage.jsx";

import { effectivePaletteSource } from "../lib/confirmModel.js";

const quickStyleIds = ["pixel-art", "dark-tech", "ink-wash", "glassmorphism"];

export function StyleStudio({ model, draft, update, t, busy, showStyle, setShowStyle }) {
  const [expanded, setExpanded] = React.useState(false);
  const lightbox = React.useRef(null);
  const entries = model.visual_styles || [];
  const selected = entries.find(item => item.id === draft.visual_style_override);
  const direction = model.directions.candidates[draft.direction];
  const source = effectivePaletteSource(model, draft);
  const palette = source === "sample" ? selected?.palette : direction.palette;
  const shortlist = quickStyleIds.map(id => entries.find(item => item.id === id)).filter(Boolean);
  if (selected && !shortlist.includes(selected)) shortlist.unshift(selected);
  const showingSample = Boolean(showStyle && selected);
  return <>
    {selected && <div className="ppt-master-dsh-row" role="group" aria-label={t.directionsLabel}>
      <Button pressed={!showingSample} onClick={() => setShowStyle(false)}>{t.layoutSample}</Button>
      <Button pressed={showingSample} onClick={() => setShowStyle(true)}>{t.styleSample}</Button>
    </div>}
    <figure className="ppt-master-dsh-paper">
      {showingSample ? (selected.cover ?
        <button type="button" className="ppt-master-dsh-zoom" aria-label={t.enlargeSample}
          onClick={() => lightbox.current.showModal()}>
          <img src={selected.cover} alt={selected.label} />
        </button> : <p>{t.noCover}</p>) :
        <SamplePage candidate={direction} t={t} imageUsage={draft.image_usage} />}
      <figcaption>{showingSample ? t.styleSample : t.layoutSample} · {showingSample ? selected.label : direction?.name}</figcaption>
    </figure>
    {showingSample && selected.cover && <dialog className="ppt-master-dsh-lightbox" ref={lightbox}
      aria-label={selected.label} onClick={event => { if (event.target === lightbox.current) lightbox.current.close(); }}>
      <div className="ppt-master-dsh-row-between"><strong>{selected.label}</strong>
        <Button onClick={() => lightbox.current.close()}>{t.hideSample}</Button></div>
      <img src={selected.cover} alt={selected.label} />
    </dialog>}
    <Section collapsible summary={t.adjustStyle} hint={selected?.label}>
      {selected && <p className="ppt-master-dsh-card-note">{selected.desc}</p>}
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
          disabled={busy} onClick={() => {
            setShowStyle(true);
            update({ visual_style_override: item.id, ...(item.palette ? { palette_source: draft.palette_source || "sample" } : {}) });
          }}>
          {item.cover && <img loading="lazy" src={item.cover} alt="" />}
          <strong>{item.label}{item.id === selected?.id && " ✓"}</strong></button>)}
      </div>
      {selected && <Button small disabled={busy} onClick={() => update({ visual_style_override: "", palette_source: "", ...(draft.rendering_override === "direction" ? { rendering_override: "" } : {}) })}>{t.followDirection}</Button>}
    </Section>
  </>;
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
