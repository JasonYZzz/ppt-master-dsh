import { React } from "./host.js";
import { Button, Check, Section, Swatches, useRoving } from "./ui.jsx";
import { effectivePaletteSource } from "../lib/confirmModel.js";

// Only catalog artwork may be shown. Older recommendations name the base
// in the behavior text, sometimes directly next to Chinese characters.
export function directionStyle(model, index, override) {
  const entries = model.visual_styles || [];
  const direction = model.directions.candidates[index];
  const lookup = id => entries.find(item => item.id === id && item.cover);
  const explicit = lookup(override) || lookup(direction?.base_visual_style);
  if (explicit) return explicit;
  const behavior = direction?.visual_style_behavior || "";
  for (const token of behavior.toLowerCase().match(/[a-z0-9_-]+/g) || []) {
    const entry = lookup(token);
    if (entry) return entry;
  }
  const matches = entries.filter(item => item.cover && item.label && behavior.includes(item.label));
  return matches.length === 1 ? matches[0] : undefined;
}

export function StyleStudio({ model, draft, update, t, busy, labels }) {
  const gallery = React.useRef(null);
  const lightbox = React.useRef(null);
  const radios = React.useRef([]);
  const touch = React.useRef(null);
  const entries = model.design_version >= 2 ? (model.visual_styles || []).filter(item => item.cover) : [];
  const candidates = model.directions.candidates;
  const active = draft.direction;
  const direction = candidates[active];
  const selected = entries.find(item => item.id === draft.visual_style_override);
  const covers = candidates.map((item, i) => i === active && selected ? selected : directionStyle(model, i));
  const current = covers[active];
  const source = effectivePaletteSource(model, draft);
  const palette = source === "sample" ? selected?.palette : direction?.palette;
  const defaults = { visual_style_override: "", palette_source: "",
    ...(draft.rendering_override === "direction" ? { rendering_override: "" } : {}) };

  function choose(index) {
    if (busy || index === active) return;
    update({ direction: index, ...(model.design_version >= 2 ? defaults : {}),
      ...(candidates[index].locked_rendering ? { rendering_override: "" } : {}) });
  }
  const step = delta => choose((active + delta + candidates.length) % candidates.length);
  const move = useRoving(candidates.length, active, choose, radios);
  function openGallery() {
    gallery.current.showModal();
    gallery.current.querySelector('[aria-pressed="true"]')?.focus();
  }
  function applyStyle(item) {
    gallery.current.close();
    if (item.id === current?.id) return;
    update({ visual_style_override: item.id, palette_source: item.palette ? draft.palette_source || "sample" : "" });
  }
  function closeBackdrop(event) {
    if (event.target === event.currentTarget) event.currentTarget.close();
  }

  return <Section>
    <div className="ppt-master-dsh-row-between ppt-master-dsh-direction-header">
      <div className="ppt-master-dsh-row">
        <h3 className="ppt-master-dsh-sec-title">{t.directionsLabel}</h3>
        <span className="ppt-master-dsh-hint">{t.directionsHint}</span>
      </div>
      <div className="ppt-master-dsh-row">
        <Button disabled={busy} aria-label={t.prevDirection} onClick={() => step(-1)}>‹</Button>
        <span>{active + 1} / {candidates.length}</span>
        <Button disabled={busy} aria-label={t.nextDirection} onClick={() => step(1)}>›</Button>
        {entries.length > 0 && <Button disabled={busy} aria-haspopup="dialog" onClick={openGallery}>
          {t.allStyles} ({entries.length})
        </Button>}
      </div>
    </div>
    <div className="ppt-master-dsh-cover-fan" onKeyDown={move}
      onTouchStart={event => { touch.current = event.touches.length === 1 ? event.touches[0] : null; }}
      onTouchCancel={() => { touch.current = null; }}
      onTouchEnd={event => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const dx = event.changedTouches[0].clientX - start.clientX;
        const dy = event.changedTouches[0].clientY - start.clientY;
        if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.4)) {
          event.preventDefault();
          step(dx < 0 ? 1 : -1);
        }
      }}>
      {candidates.map((item, i) => {
        const center = i === active;
        const cover = covers[i];
        const offset = (i - active + candidates.length + 1) % candidates.length - 1;
        return <button key={item.id} type="button" data-center={center} style={{ "--offset": offset }}
          disabled={busy || (center && !cover)} tabIndex={center ? 0 : -1}
          aria-label={center && cover ? t.enlargeSample : item.name}
          onClick={() => center ? lightbox.current.showModal() : choose(i)}>
          {cover ? <img src={cover.cover} alt={cover.label} draggable="false" /> :
            <span className="ppt-master-dsh-cover-missing">{item.name} · {t.noCover}</span>}
        </button>;
      })}
    </div>
    <div className="ppt-master-dsh-directions" role="radiogroup" aria-label={labels.sec_design_directions}
      onKeyDown={move} data-ppt-master-dsh-directions>
      {candidates.map((item, i) => <button type="button" key={item.id} role="radio" aria-checked={i === active}
        ref={node => { radios.current[i] = node; }} disabled={busy} tabIndex={i === active ? 0 : -1}
        className="ppt-master-dsh-card ppt-master-dsh-direction" data-ppt-master-dsh-direction={i} onClick={() => choose(i)}>
        <span className="ppt-master-dsh-card-name">{item.name}</span>
        {item.recommended && <span className="ppt-master-dsh-badge">{labels.recommended}</span>}
        <Check />
      </button>)}
    </div>
    <div className="ppt-master-dsh-direction-info" aria-live="polite">
      <div className="ppt-master-dsh-row">
        <strong>{t.selected} · {current?.label || direction?.name}</strong>
        <Swatches palette={palette} />
        {selected && <Button disabled={busy} onClick={() => update(defaults)}>{t.followDirection}</Button>}
      </div>
      {direction?.note && <p className="ppt-master-dsh-card-note">{direction.note}</p>}
      {selected?.palette && <div className="ppt-master-dsh-row">
        <Button disabled={busy || direction.keep_palette} pressed={source === "sample"}
          onClick={() => update({ palette_source: "sample" })}>{t.samplePalette}</Button>
        <Button disabled={busy} pressed={source === "direction"}
          onClick={() => update({ palette_source: "direction" })}>{t.keepPalette}</Button>
      </div>}
    </div>
    <dialog className="ppt-master-dsh-lightbox ppt-master-dsh-style-dialog" ref={gallery}
      aria-label={t.allStyles} onClick={closeBackdrop}>
      <div className="ppt-master-dsh-row-between"><strong>{t.allStyles}</strong>
        <Button onClick={() => gallery.current.close()}>{t.cancel}</Button>
      </div>
      <div className="ppt-master-dsh-style-grid">
        {entries.map(item => <button key={item.id} type="button" className="ppt-master-dsh-tile"
          aria-pressed={current?.id === item.id} data-selected={current?.id === item.id}
          disabled={busy} onClick={() => applyStyle(item)}>
          <img src={item.cover} alt="" /><strong>{item.label}</strong><Check />
        </button>)}
      </div>
    </dialog>
    {current && <dialog className="ppt-master-dsh-lightbox" ref={lightbox} aria-label={current.label} onClick={closeBackdrop}>
      <div className="ppt-master-dsh-row-between"><strong>{current.label}</strong>
        <Button onClick={() => lightbox.current.close()}>{t.hideSample}</Button>
      </div>
      <img src={current.cover} alt={current.label} />
    </dialog>}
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
