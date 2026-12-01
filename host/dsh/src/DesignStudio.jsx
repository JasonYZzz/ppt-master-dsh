import { React } from "./host.js";
import { Button, Section } from "./ui.jsx";
import { SamplePage } from "./SamplePage.jsx";

const featured = ["ink-wash", "pixel-art", "dark-tech", "swiss-minimal"];

export function StyleStudio({ model, draft, update, t, busy }) {
  const [expanded, setExpanded] = React.useState(false);
  const entries = model.visual_styles || [];
  const selected = entries.find(item => item.id === draft.visual_style_override);
  const direction = model.directions.candidates[draft.direction];
  const shortlist = featured.map(id => entries.find(item => item.id === id)).filter(Boolean);
  if (selected && !shortlist.includes(selected)) shortlist.unshift(selected);
  return <Section>
    <figure className="ppt-master-dsh-paper">
      {selected?.cover ? <img src={selected.cover} alt={selected.label} /> :
        <SamplePage candidate={direction} t={t} imageUsage={draft.image_usage} />}
      <figcaption>{selected ? t.styleSample : t.layoutSample} · {selected?.label || direction?.name}</figcaption>
    </figure>
    <div className="ppt-master-dsh-row-between"><strong>{t.deckStyle}</strong>
      <Button small disabled={busy} onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
        {expanded ? t.collapseStyles : t.allStyles + " (" + entries.length + ")"}
      </Button></div>
    <div className="ppt-master-dsh-style-grid" onKeyDown={event => {
      if (event.key === "Escape") { setExpanded(false); event.currentTarget.previousElementSibling?.querySelector("button")?.focus(); }
    }}>
      {(expanded ? entries : shortlist).map(item => <button key={item.id} type="button"
        className="ppt-master-dsh-tile" aria-pressed={item.id === selected?.id}
        disabled={busy} onClick={() => update({ visual_style_override: item.id })}>
        {item.cover && <img loading="lazy" src={item.cover} alt="" />}
        <strong>{item.label}{item.id === selected?.id && " ✓"}</strong></button>)}
    </div>
    {selected && <Button small disabled={busy} onClick={() => update({ visual_style_override: "" })}>{t.followDirection}</Button>}
  </Section>;
}

export function ImageIntent({ model, draft, update, busy, t, setUsage }) {
  const usesAi = draft.image_usage.includes("ai");
  const mode = usesAi ? draft.ai_requirement : "off";
  const rows = draft.required_assets || [];
  const [showRenderings, setShowRenderings] = React.useState(false);
  const rendering = model.renderings.find(item => item.id === draft.rendering_override);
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
        <Button small disabled={busy} aria-expanded={showRenderings}
          onClick={() => setShowRenderings(!showRenderings)}>{rendering?.label || t.followDirection}</Button>
      </div>
      {showRenderings && <>
        <div className="ppt-master-dsh-style-grid">
          {model.renderings.map(item => <button key={item.id} type="button" className="ppt-master-dsh-tile"
            disabled={busy} aria-pressed={rendering?.id === item.id} onClick={() => update({rendering_override:item.id})}>
            {item.cover && <img src={item.cover} loading="lazy" alt=""/>}<strong>{item.label}</strong>
          </button>)}
        </div>
        <Button small disabled={busy} onClick={() => { update({rendering_override:""}); setShowRenderings(false); }}>{t.followDirection}</Button>
      </>}
    </div>}
  </Section>;
}
