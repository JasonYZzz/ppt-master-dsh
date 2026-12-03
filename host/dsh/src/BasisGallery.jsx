import { React } from "./host.js";
import { Button, useRoving } from "./ui.jsx";
import { format, kindName } from "./i18n.js";
import { KINDS } from "./Gallery.jsx";
import free from "./posters/free.webp";
import brand from "./posters/brand.webp";
import style from "./posters/style.webp";
import layout from "./posters/layout.webp";
import deck from "./posters/deck.webp";

const posters = { free, brand, style, layout, deck };
const directions = ["free", ...KINDS];

export function BasisGallery({ t, kind, setKind, counts, selectedCount, returnToBrowse, busy, onUseFree, onBrowse }) {
  const refs = React.useRef([]);
  const active = directions.indexOf(kind);
  function name(id) {
    if (id === "free") return t.freeBasis;
    return kindName(t, id);
  }
  const onArrow = useRoving(directions.length, active, i => setKind(directions[i]), refs);

  return <section className="ppt-master-dsh-basis">
    <div className="ppt-master-dsh-fan" aria-hidden="true">
      {directions.map((id, i) => {
        const delta = (i - active + 7) % 5 - 2;
        const distance = Math.abs(delta);
        return <img key={id} src={posters[id]} alt="" draggable="false" data-center={delta === 0}
          style={{ "--d": delta, "--angle": delta * 6 + "deg", "--rise": distance * 11 + "px",
            "--scale": 1 - distance * 0.055, zIndex: 3 - distance }}
          onClick={() => { if (!busy) setKind(id); }} />;
      })}
    </div>
    <div className="ppt-master-dsh-rail" role="radiogroup" aria-label={t.basisTitle} onKeyDown={onArrow}>
      {directions.map((id, i) => <Button key={id} role="radio" aria-checked={id === kind}
        tabIndex={id === kind ? 0 : -1} disabled={busy} buttonRef={node => { refs.current[i] = node; }}
        onClick={() => setKind(id)}>{name(id)}</Button>)}
    </div>
    <div className="ppt-master-dsh-basis-info">
      <div aria-live="polite"><h3>{name(kind)}</h3><p>{t.basisDescriptions[kind]}</p>
        {kind === "free" && selectedCount > 0 &&
          <p>{format(t.freeReplaces, { count: selectedCount })}</p>}
      </div>
      <Button primary disabled={busy} data-basis-browse data-ppt-master-dsh-focus={returnToBrowse ? "" : undefined} onClick={kind === "free" ? onUseFree : () => onBrowse(kind)}>
        {kind === "free" ? t.useFree : format(t.browseBasis, { name: name(kind), count: counts?.[kind] || 0 })}
      </Button>
    </div>
  </section>;
}
