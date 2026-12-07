import { React } from "./host.js";
import { format, kindName } from "./i18n.js";
import { Button, Check, Notice } from "./ui.jsx";
export const KINDS = ["brand", "style", "layout", "deck"];

/** Kind of a server-owned candidate key: `library:<kind>:<id>`, `library:local:<kind>:<id>`, `explicit:<digest>:<kind>`. */
export function kindOfKey(key) {
  const parts = String(key).split(":");
  if (parts[0] === "library") return parts.length === 4 ? parts[2] : parts[1];
  return parts.at(-1);
}

export function Gallery({ detail, t, draft, busy, onSelect, onNavigate, preview, showPreview, closePreview }) {
  const panel = detail.panel || {};
  const items = panel.items || [];
  const [query, setQuery] = React.useState(panel.query || "");
  const selectedKeys = draft.template?.selection_keys || [];
  const kind = panel.kind || "all";
  const go = (nextKind, nextQuery, offset) => onNavigate({ action: "catalog", kind: nextKind, query: nextQuery, offset });

  const range = items.length ? `${panel.offset + 1}–${panel.offset + items.length}` : "0";

  const kinds = [{ id: "all", label: t.allKinds }, ...KINDS.map((id) => ({ id, label: kindName(t, id) }))];
  const composing = React.useRef(false);
  if (preview) {
    const old = selectedKeys.find(key => kindOfKey(key) === preview.kind && key !== preview.key);
    return <section className="ppt-master-dsh-detail">
      {preview.cover ? <img src={preview.cover} alt={format(t.coverAlt, { label: preview.label })} /> : <p>{t.noCover}</p>}
      <p>{kindName(t, preview.kind)}</p><h3>{preview.label}</h3>
      {preview.summary && <p>{preview.summary}</p>}
      {old && <p>{format(t.previousTemplate, { name: draft.template.labels?.[old] || old.split(":").at(-1) })}</p>}
      <Button primary disabled={busy || selectedKeys.includes(preview.key)} data-choose-template onClick={() => {
        onSelect(preview);
        closePreview();
      }}>{selectedKeys.includes(preview.key) ? t.selected : t.chooseTemplate}</Button>
    </section>;
  }
  return (
    <div data-ppt-master-dsh-view="gallery" data-ppt-master-dsh-kind={kind} aria-busy={busy}>
      <div className="ppt-master-dsh-toolbar" data-ppt-master-dsh-toolbar>
        <label className="ppt-master-dsh-kind-select">
          <select aria-label={t.kindLabel} data-ppt-master-dsh-focus={detail.focus === "catalog" ? "" : undefined} value={kind} disabled={busy} onChange={(event) => go(event.target.value, panel.query, 0)} data-ppt-master-dsh-kind-select>
            {kinds.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <form className="ppt-master-dsh-search" data-ppt-master-dsh-search onSubmit={(event) => {
          event.preventDefault();
          if (!busy && !composing.current && query.trim() !== panel.query) go(kind, query.trim(), 0);
        }}>
          <input
            type="search"
            className="ppt-master-dsh-input"
            aria-label={t.search}
            placeholder={t.search}
            value={query}
            disabled={busy}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onKeyDown={event => {
              if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.preventDefault();
            }}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="submit" className="ppt-master-dsh-btn" disabled={busy || query.trim() === panel.query}>
            {t.search}
          </button>
        </form>
      </div>

      {panel.retry && <Button disabled={busy} onClick={() => onNavigate({ action: "catalog", ...panel.retry })}>{t.retry}</Button>}
      <p className="ppt-master-dsh-mono" data-ppt-master-dsh-range>
        {range} / {panel.total}
      </p>

      {items.length ? (
        <div className="ppt-master-dsh-gallery" data-ppt-master-dsh-grid>
          {items.map((item) => {
            const pressed = selectedKeys.includes(item.key);
            return (
              <button
                type="button"
                key={item.key}
                className="ppt-master-dsh-tile"
                data-selected={pressed}
                aria-label={`${item.label} · ${kindName(t, item.kind)}${pressed ? " · " + t.selected : ""}`}
                disabled={busy}
                data-ppt-master-dsh-template={item.key}
                onClick={() => showPreview(item)}
              >
                <Check />
                {(item.poster || item.cover) ? (
                  <img src={item.poster || item.cover} data-poster={Boolean(item.poster)} alt="" loading="lazy" />
                ) : (
                  <span className="ppt-master-dsh-ph">{t.noCover}</span>
                )}
                <strong>{item.label}</strong>
                <span>{kindName(t, item.kind)}{pressed && " · " + t.selected}</span>
              </button>
            );
          })}
        </div>
      ) : panel.retry ? null : (
        <Notice>
          <p>{panel.query ? format(t.emptyWithQuery, { query: panel.query }) : t.empty}</p>
          {panel.query ? (
            <p>
              <Button small disabled={busy} onClick={() => { setQuery(""); go(kind, "", 0); }} data-ppt-master-dsh-clear-search>
                {t.clearSearch}
              </Button>
            </p>
          ) : null}
        </Notice>
      )}

      {panel.total > panel.limit && <div className="ppt-master-dsh-row-between" data-ppt-master-dsh-pager>
        <span className="ppt-master-dsh-row">
          <Button small disabled={busy || !panel.offset} onClick={() => go(kind, panel.query, Math.max(0, panel.offset - panel.limit))}>
            {t.prev}
          </Button>
          <Button small disabled={busy || panel.offset + items.length >= panel.total}
            onClick={() => go(kind, panel.query, panel.offset + panel.limit)}>
            {t.next}
          </Button>
        </span>
      </div>}
    </div>
  );
}

/** The gallery's actions: what is picked here is what "use" means. */
export function galleryBar({ t, labels, draft, busy, onNavigate }) {
  const selectedNames = (draft.template?.selection_keys || [])
    .map((key) => draft.template?.labels?.[key] || key.split(":").at(-1))
    .filter(Boolean);
  return {
    label: labels.sec_template_choice,
    status: selectedNames.length ? format(t.selectedName, { name: selectedNames.join(" · ") }) : t.noSelection,
    actions: [
      <Button key="cancel" disabled={busy} onClick={() => onNavigate({ action: "back", restore: true })} data-ppt-master-dsh-cancel>
        {t.cancel}
      </Button>,
      <Button key="use" primary disabled={busy || !selectedNames.length} onClick={() => onNavigate({ action: "back" })} data-ppt-master-dsh-use-selected>
        {t.useSelected}
      </Button>,
    ],
  };
}
