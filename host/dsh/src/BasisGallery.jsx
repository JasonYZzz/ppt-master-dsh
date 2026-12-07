import { React } from "./host.js";
import { Button } from "./ui.jsx";
import { format, kindName } from "./i18n.js";
import { kindOfKey } from "./Gallery.jsx";

export function BasisGallery({ items, focusActive, activeKey, setActive, template, busy, t, onSelect, onDetails }) {
  const centerButton = React.useRef(null);
  const touchStart = React.useRef(null);
  const suppressClick = React.useRef(false);
  const keys = template?.selection_keys || [];
  const index = Math.max(0, items.findIndex(item => item.key === activeKey));
  const active = items[index];
  const selected = active && keys.includes(active.key);
  const previous = active && keys.find(key => kindOfKey(key) === active.kind && key !== active.key);
  const step = delta => setActive(items[(index + delta + items.length) % items.length].key);
  function move(event) {
    if (busy || items.length < 2) return;
    if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
    else if (event.key === "Home") setActive(items[0].key);
    else if (event.key === "End") setActive(items.at(-1).key);
    else return;
    event.preventDefault();
    requestAnimationFrame(() => centerButton.current?.focus());
  }

  return <section className="ppt-master-dsh-basis">
    {active ? <>
      <div className="ppt-master-dsh-fan" role="group" aria-label={t.catalogTitle} onKeyDown={move}
        onTouchStart={event => {
          suppressClick.current = false;
          touchStart.current = event.touches.length === 1 ? event.touches[0] : null;
        }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={event => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start || busy || items.length < 2) return;
          const dx = event.changedTouches[0].clientX - start.clientX;
          const dy = event.changedTouches[0].clientY - start.clientY;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            suppressClick.current = true;
            step(dx < 0 ? 1 : -1);
          }
        }}
        onClickCapture={event => {
          if (suppressClick.current && event.detail !== 0) event.stopPropagation();
          suppressClick.current = false;
        }}
        onPointerDown={() => { suppressClick.current = false; }}>
        {items.map((item, i) => {
          const half = Math.floor(items.length / 2);
          const delta = (i - index + items.length + half) % items.length - half;
          const distance = Math.abs(delta);
          const center = i === index;
          return <button key={item.key} ref={center ? centerButton : undefined} type="button" disabled={busy} tabIndex={center ? 0 : -1}
            data-ppt-master-dsh-focus={focusActive && center ? "" : undefined} data-featured-key={item.key} data-center={center} aria-current={center ? "true" : undefined} aria-label={item.label + " · " + kindName(t, item.kind)}
            style={{ "--d": delta, "--angle": delta * 6 + "deg", "--rise": distance * 10 + "px",
              "--scale": 1 - distance * 0.065, zIndex: items.length - distance }}
            onClick={() => center ? onDetails(item) : setActive(item.key)}>
            {(item.poster || item.cover) ? <img src={item.poster || item.cover} alt="" draggable="false" /> :
              <span className="ppt-master-dsh-cover-missing"><strong>{item.label}</strong>
                <span>{t.noCover}</span></span>}
          </button>;
        })}
      </div>
      {items.length > 1 && <div className="ppt-master-dsh-switcher" onKeyDown={move}>
        <Button disabled={busy} aria-label={t.prevTemplate} onClick={() => step(-1)}>‹</Button>
        <span className="ppt-master-dsh-dots">{items.map((item, i) =>
          <button key={item.key} type="button" disabled={busy} aria-label={item.label}
            aria-current={i === index ? "true" : undefined} onClick={() => setActive(item.key)} />)}</span>
        <span>{index + 1} / {items.length}</span>
        <Button disabled={busy} aria-label={t.nextTemplate} onClick={() => step(1)}>›</Button>
      </div>}
      <div className="ppt-master-dsh-basis-info">
        <div aria-live="polite"><h3>{active.label}</h3><p>{kindName(t, active.kind)}</p>
          {active.summary && <p>{active.summary}</p>}
          {previous && <p>{format(t.previousTemplate, { name: template.labels?.[previous] || previous.split(":").at(-1) })}</p>}
        </div>
        <div className="ppt-master-dsh-row">
          <Button primary disabled={busy || selected} onClick={() => {
            onSelect(active);
            centerButton.current?.focus({ preventScroll: true });
          }}>
            {selected ? t.selected : t.chooseTemplate}
          </Button>
          <Button disabled={busy} data-featured-details onClick={() => onDetails(active)}>{t.viewDetails}</Button>
        </div>
      </div>
    </> : <p className="ppt-master-dsh-hint">{t.emptyFeatured}</p>}
  </section>;
}
