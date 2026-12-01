import { React } from "./host.js";
import { format, kindName } from "./i18n.js";
import { Button, Check, Notice, useRoving } from "./ui.jsx";
export const KINDS = ["brand", "style", "layout", "deck"];

/** Kind of a server-owned candidate key: `library:<kind>:<id>`, `library:local:<kind>:<id>`, `explicit:<digest>:<kind>`. */
export function kindOfKey(key) {
  const parts = String(key).split(":");
  if (parts[0] === "library") return parts.length === 4 ? parts[2] : parts[1];
  return parts.at(-1);
}

/**
 * One page of the template catalog. The host half serves each page; the
 * card only reports where to go next and carries the draft along.
 *
 * Categories and search form one toolbar (the one place in this view that
 * carries the material). "使用所选模板" returns to the card with whatever was
 * picked here; "取消" returns with the selection as it was before the
 * gallery opened. In a narrow column the categories fold into a selector
 * that keeps the current kind and search term.
 */
export function Gallery({ detail, t, labels, draft, busy, onSelect, onNavigate }) {
  const panel = detail.panel || {};
  const items = panel.items || [];
  const [query, setQuery] = React.useState(panel.query || "");
  const selectedKeys = draft.template?.selection_keys || [];
  const kind = panel.kind || "all";
  const go = (nextKind, nextQuery, offset) => onNavigate({ action: "catalog", kind: nextKind, query: nextQuery, offset });

  const range = items.length ? `${panel.offset + 1}–${panel.offset + items.length}` : "0";

  const kinds = [{ id: "all", label: t.allKinds }, ...KINDS.map((id) => ({ id, label: kindName(t, id) }))];
  const tabRefs = React.useRef([]);
  // The categories are one radio group: arrows move between them.
  const onKindKey = useRoving(kinds.length, Math.max(0, kinds.findIndex((item) => item.id === kind)), (next) => {
    go(kinds[next].id, "", 0);
  }, tabRefs);

  return (
    <div data-ppt-master-dsh-view="gallery" data-ppt-master-dsh-kind={kind} onKeyDown={event => {
      if (!busy && event.key === "Escape") { event.preventDefault(); onNavigate({action:"back", restore:true}); }
    }}>
      <div className="ppt-master-dsh-toolbar" data-ppt-master-dsh-toolbar>
        <div className="ppt-master-dsh-kind-tabs" role="radiogroup" aria-label={t.kindLabel} onKeyDown={onKindKey}>
          {kinds.map((item, index) => (
            <Button key={item.id} role="radio" aria-checked={kind === item.id ? "true" : "false"}
              tabIndex={kind === item.id ? 0 : -1} disabled={busy}
              buttonRef={(node) => { tabRefs.current[index] = node; }}
              onClick={() => go(item.id, "", 0)} data-ppt-master-dsh-kind-tab={item.id}>
              {item.label}
            </Button>
          ))}
        </div>
        <label className="ppt-master-dsh-kind-select">
          <span>{t.kindLabel}</span>
          <select value={kind} disabled={busy} onChange={(event) => go(event.target.value, "", 0)} data-ppt-master-dsh-kind-select>
            {kinds.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <form className="ppt-master-dsh-search" data-ppt-master-dsh-search onSubmit={(event) => {
          event.preventDefault();
          go(kind, query, 0);
        }}>
          <input
            type="search"
            className="ppt-master-dsh-input"
            aria-label={t.search}
            placeholder={t.search}
            value={query}
            disabled={busy}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="submit" className="ppt-master-dsh-btn" disabled={busy || !query.trim() || query.trim() === panel.query}>
            {t.search}
          </button>
        </form>
      </div>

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
                aria-pressed={pressed}
                aria-label={`${item.label} · ${kindName(t, item.kind)}`}
                disabled={busy}
                data-ppt-master-dsh-template={item.key}
                onClick={() => onSelect(item)}
              >
                <Check />
                {item.cover ? (
                  <img src={item.cover} alt="" loading="lazy" />
                ) : (
                  <span className="ppt-master-dsh-ph" aria-hidden="true">{(item.label || "?").slice(0, 1)}</span>
                )}
                <strong>{item.label}</strong>
                <span>{kindName(t, item.kind)}</span>
              </button>
            );
          })}
        </div>
      ) : (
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

      <div className="ppt-master-dsh-row-between" data-ppt-master-dsh-pager>
        <span className="ppt-master-dsh-row">
          <Button small disabled={busy || !panel.offset} onClick={() => go(kind, panel.query, Math.max(0, panel.offset - panel.limit))}>
            {t.prev}
          </Button>
          <Button small disabled={busy || panel.offset + items.length >= panel.total}
            onClick={() => go(kind, panel.query, panel.offset + panel.limit)}>
            {t.next}
          </Button>
        </span>
      </div>
    </div>
  );
}

/** The gallery's actions: what is picked here is what "use" means. */
export function galleryBar({ detail, t, labels, draft, busy, onNavigate }) {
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
      <Button key="use" primary disabled={busy} onClick={() => onNavigate({ action: "back" })} data-ppt-master-dsh-use-selected>
        {t.useSelected}
      </Button>,
    ],
  };
}
