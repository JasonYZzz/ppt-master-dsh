import { React } from "./host.js";
import { format } from "./i18n.js";
import { Button, Notice } from "./ui.jsx";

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
 */
export function Gallery({ detail, t, labels, draft, busy, onSelect, onNavigate }) {
  const panel = detail.panel || {};
  const items = panel.items || [];
  const [query, setQuery] = React.useState(panel.query || "");
  const selectedKeys = draft.template?.selection_keys || [];
  const kindName = (kind) => labels[`template_kind_${kind}`] || kind;
  const go = (kind, nextQuery, offset) => onNavigate({ action: "catalog", kind, query: nextQuery, offset });
  const back = () => onNavigate({ action: "back" });

  return (
    <div data-dbpm-view="gallery" data-dbpm-kind={panel.kind}>
      <div className="dbpm-row-between">
        <div className="dbpm-row" role="tablist" aria-label={labels.sec_template_choice}>
          <Button pressed={panel.kind === "all"} disabled={busy} onClick={() => go("all", "", 0)}>
            {t.allKinds}
          </Button>
          {KINDS.map((kind) => (
            <Button key={kind} pressed={panel.kind === kind} disabled={busy}
              onClick={() => go(kind, "", 0)} data-dbpm-kind-tab={kind}>
              {kindName(kind)}
            </Button>
          ))}
        </div>
        <Button disabled={busy} onClick={back}>{t.back}</Button>
      </div>

      <form className="dbpm-row" data-dbpm-search onSubmit={(event) => {
        event.preventDefault();
        go(panel.kind, query, 0);
      }}>
        <input
          className="dbpm-input"
          aria-label={t.search}
          placeholder={t.search}
          value={query}
          disabled={busy}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" className="dbpm-btn" disabled={busy}>{t.search}</button>
      </form>

      <p className="dbpm-mono" data-dbpm-range>
        {items.length ? `${panel.offset + 1}–${panel.offset + items.length}` : "0"} / {panel.total}
        {selectedKeys.length ? ` · ${t.selected} ${selectedKeys.length}` : ""}
      </p>

      {items.length ? (
        <div className="dbpm-gallery">
          {items.map((item) => (
            <button
              type="button"
              key={item.key}
              className="dbpm-tile"
              aria-pressed={selectedKeys.includes(item.key)}
              disabled={busy}
              data-dbpm-template={item.key}
              onClick={() => onSelect(item)}
            >
              {item.cover ? (
                <img src={item.cover} alt={format(t.coverAlt, { label: item.label })} loading="lazy" />
              ) : (
                <span className="dbpm-ph" aria-hidden="true">{(item.label || "?").slice(0, 1)}</span>
              )}
              <strong>{item.label}</strong>
              <span>{kindName(item.kind)}</span>
            </button>
          ))}
        </div>
      ) : (
        <Notice>{t.empty}</Notice>
      )}

      <div className="dbpm-row-between">
        <span className="dbpm-row">
          <Button disabled={busy || !panel.offset} onClick={() => go(panel.kind, panel.query, Math.max(0, panel.offset - panel.limit))}>
            {t.prev}
          </Button>
          <Button disabled={busy || panel.offset + items.length >= panel.total}
            onClick={() => go(panel.kind, panel.query, panel.offset + panel.limit)}>
            {t.next}
          </Button>
        </span>
        <Button primary disabled={busy} onClick={back}>{t.back}</Button>
      </div>
    </div>
  );
}
