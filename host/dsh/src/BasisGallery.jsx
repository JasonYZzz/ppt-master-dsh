import { React } from "./host.js";
import { Button } from "./ui.jsx";
import { format, kindName } from "./i18n.js";
import { kindOfKey } from "./Gallery.jsx";

export function BasisGallery({ items, focusActive, activeKey, setActive, template, styleMode, selectedStyle, onClearStyle, busy, t, onSelect, onDetails, onUseFree }) {
  const centerButton = React.useRef(null);
  const keys = template?.selection_keys || [];
  const index = Math.max(0, items.findIndex(item => item.key === activeKey));
  const active = items[index];
  const selected = active && (styleMode ? selectedStyle === active.id : keys.includes(active.key));
  const previous = !styleMode && active && keys.find(key => kindOfKey(key) === active.kind && key !== active.key);
  const step = delta => setActive(items[(index + delta + items.length) % items.length].key);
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

  return <section className="ppt-master-dsh-basis">
    {active ? <>
      <div className="ppt-master-dsh-fan" role="group" aria-label={t.catalogTitle} onKeyDown={move}>
        {items.map((item, i) => {
          const half = Math.floor(items.length / 2);
          const delta = (i - index + items.length + half) % items.length - half;
          const distance = Math.abs(delta);
          const center = i === index;
          return <button key={item.key} ref={center ? centerButton : undefined} type="button" disabled={busy} tabIndex={center ? 0 : -1}
            data-ppt-master-dsh-focus={focusActive && center ? "" : undefined} data-featured-key={item.key} data-center={center} aria-current={center ? "true" : undefined} aria-label={styleMode ? item.label : item.label + " · " + kindName(t, item.kind)}
            style={{ "--d": delta, "--angle": delta * 6 + "deg", "--rise": distance * 10 + "px",
              "--scale": 1 - distance * 0.065, zIndex: items.length - distance }}
            onClick={() => center ? onDetails(item) : setActive(item.key)}>
            {item.cover ? <img src={item.cover} alt="" draggable="false" /> :
              <span className="ppt-master-dsh-cover-missing"><strong>{item.label}</strong>
                <span>{t.noCover}</span></span>}
          </button>;
        })}
      </div>
      {styleMode && <div className="ppt-master-dsh-style-index" role="group" aria-label={t.styleSample} onKeyDown={move}>
        {items.map(item => <Button small key={item.id} pressed={active.id === item.id} disabled={busy}
          onClick={() => setActive(item.key)}>{item.label}</Button>)}
      </div>}
      {!styleMode && items.length > 1 && <div className="ppt-master-dsh-switcher" onKeyDown={move}>
        <Button disabled={busy} aria-label={t.prevTemplate} onClick={() => step(-1)}>‹</Button>
        <span>{index + 1} / {items.length}</span>
        <Button disabled={busy} aria-label={t.nextTemplate} onClick={() => step(1)}>›</Button>
      </div>}
      <div className="ppt-master-dsh-basis-info">
        <div aria-live="polite"><h3>{active.label}</h3>{!styleMode && <p>{kindName(t, active.kind)}</p>}
          {active.summary && <p>{active.summary}</p>}
          {keys.length > 0 && (styleMode || selectedStyle) && <p>{t.projectPalette}</p>}
          {previous && <p>{format(t.previousTemplate, { name: template.labels?.[previous] || previous.split(":").at(-1) })}</p>}
        </div>
        <div className="ppt-master-dsh-row">
          <Button primary disabled={busy || selected} onClick={() => {
            onSelect(active);
            centerButton.current?.focus({ preventScroll: true });
          }}>
            {selected ? t.selected : styleMode ? t.useStyle : t.chooseTemplate}
          </Button>
          <Button disabled={busy} data-featured-details onClick={() => onDetails(active)}>{styleMode ? t.enlargeSample : t.viewDetails}</Button>
        </div>
      </div>
    </> : <p className="ppt-master-dsh-hint">{t.emptyFeatured}</p>}
    {styleMode ? selectedStyle && <Button small disabled={busy} onClick={onClearStyle}>{t.followDirection}</Button> : keys.length > 0 && <div className="ppt-master-dsh-free">
      <div><p>{format(t.freeReplaces, { count: keys.length })}</p></div>
      <Button disabled={busy} data-use-free data-ppt-master-dsh-focus={focusActive && !active ? "" : undefined} onClick={onUseFree}>{t.clearProjects}</Button>
    </div>}
  </section>;
}
