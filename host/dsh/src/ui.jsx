import { React } from "./host.js";
import { CSS } from "./styles.js";
import { useMaterialTier } from "./material.js";

/**
 * A button. With `busyLabel` the busy words ("正在提交修改…") are laid out
 * in the same cell as the idle words, so the button keeps its width while it
 * works instead of jumping under the pointer.
 */
export function Button({ primary, pressed, onClick, disabled, children, title, className, busy, busyLabel, buttonRef, ...rest }) {
  const classes = ["ppt-master-dsh-btn"];
  if (primary) classes.push("ppt-master-dsh-btn-primary");
  if (className) classes.push(className);
  const inner = busyLabel
    ? (
      <span className="ppt-master-dsh-label">
        <span className={busy ? "ppt-master-dsh-hidden" : undefined}>{children}</span>
        <span className={busy ? undefined : "ppt-master-dsh-hidden"} aria-hidden={busy ? undefined : "true"}>{busyLabel}</span>
      </span>
    )
    : children;
  return (
    <button
      type="button"
      {...rest}
      ref={buttonRef}
      className={classes.join(" ")}
      aria-pressed={pressed === undefined ? undefined : pressed ? "true" : "false"}
      aria-busy={busy || undefined}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {inner}
    </button>
  );
}

/**
 * One block of a card. A collapsible section is a native `<details>`: its
 * controls stay mounted, so folding never resets what was typed, and the
 * summary is focusable and expandable with the keyboard by itself.
 */
export function Section({ title, hint, children, collapsible, summary, defaultOpen = false, detailsRef }) {
  if (!collapsible) {
    return (
      <section className="ppt-master-dsh-sec">
        {title ? <h3 className="ppt-master-dsh-sec-title">{title}</h3> : null}
        {hint ? <p className="ppt-master-dsh-hint">{hint}</p> : null}
        {children}
      </section>
    );
  }
  return (
    <details className="ppt-master-dsh-details" open={defaultOpen} ref={detailsRef}>
      <summary className="ppt-master-dsh-summary">
        <span className="ppt-master-dsh-summary-text">{summary || title}</span>
        {hint ? <span className="ppt-master-dsh-hint">{hint}</span> : null}
      </summary>
      <div className="ppt-master-dsh-details-body">{children}</div>
    </details>
  );
}

export function TextField({
  label, value, onChange, placeholder, rows, locked, hint, inputId, disabled, error, onFocus, inputRef, name,
}) {
  const area = Boolean(rows);
  const classes = ["ppt-master-dsh-input"];
  if (area) classes.push("ppt-master-dsh-ta");
  if (error) classes.push("ppt-master-dsh-input-error");
  const control = area
    ? (
      <textarea
        id={inputId}
        name={name}
        className={classes.join(" ")}
        rows={rows}
        value={value ?? ""}
        placeholder={placeholder}
        disabled={disabled || locked}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        ref={inputRef}
        onFocus={onFocus}
        onChange={(event) => onChange?.(event.target.value)}
      />
    )
    : (
      <input
        id={inputId}
        name={name}
        className={classes.join(" ")}
        value={value ?? ""}
        placeholder={placeholder}
        disabled={disabled || locked}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        ref={inputRef}
        onFocus={onFocus}
        onChange={(event) => onChange?.(event.target.value)}
      />
    );
  return (
    <div className="ppt-master-dsh-field">
      <label className="ppt-master-dsh-field-label" htmlFor={inputId}>{label}</label>
      <div>
        {control}
        {error ? <p className="ppt-master-dsh-field-error" id={`${inputId}-error`} role="alert">{error}</p> : null}
        {hint ? <p className="ppt-master-dsh-hint">{hint}</p> : null}
      </div>
    </div>
  );
}

/**
 * Keyboard behaviour for a single-select group: one tab stop, and the arrow
 * keys move the choice (and the focus with it), the way a native radio group
 * or tab list behaves. `refs` holds the group's focusable nodes in order.
 */
export function useRoving(count, active, onMove, refs) {
  return (event) => {
    let next = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (active + 1) % count;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (active - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next === null || count === 0) return;
    event.preventDefault();
    onMove(next);
    refs.current[next]?.focus();
  };
}

/**
 * Single- or multi-select options (`{ id, label, desc }`).
 *
 * A single choice is a radiogroup: one tab stop, arrow keys move the choice,
 * and the reader hears "selected" on the checked option. A multiple choice
 * keeps independent pressed buttons, one tab stop each, so every option's
 * state is announced on its own. `stacked` renders full-width rows for
 * options whose description matters; `cards` renders them as cards with a
 * check mark on the chosen one.
 */
export function Choices({ options, value, onChange, multiple, disabled, stacked, cards, label }) {
  const list = options || [];
  const selected = multiple ? (value || []) : [value];
  const refs = React.useRef([]);
  const current = list.findIndex((option) => selected.includes(option.id));

  const toggle = (id) => {
    if (multiple) {
      const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
      onChange?.(next);
      return;
    }
    onChange?.(id);
  };
  const onKey = useRoving(list.length, Math.max(0, current), (index) => onChange?.(list[index].id), refs);

  const items = list.map((option, index) => {
    const checked = selected.includes(option.id);
    const classes = [];
    if (cards) classes.push("ppt-master-dsh-card", "ppt-master-dsh-radio-card");
    else classes.push(stacked ? "ppt-master-dsh-option" : "ppt-master-dsh-chip");
    return (
      <button
        key={option.id}
        ref={(node) => { refs.current[index] = node; }}
        type="button"
        role={multiple ? undefined : "radio"}
        aria-checked={multiple ? undefined : checked ? "true" : "false"}
        aria-pressed={multiple ? (checked ? "true" : "false") : undefined}
        tabIndex={multiple || checked ? 0 : -1}
        disabled={disabled}
        className={classes.join(" ")}
        title={option.desc || undefined}
        data-ppt-master-dsh-option={option.id}
        onClick={() => toggle(option.id)}
      >
        {cards ? <Check /> : null}
        <span className={cards ? "ppt-master-dsh-card-name" : "ppt-master-dsh-option-label"}>{option.label}</span>
        {option.desc ? <small className={cards ? "ppt-master-dsh-card-note" : undefined}>{option.desc}</small> : null}
      </button>
    );
  });
  const props = { "aria-label": label, onKeyDown: multiple ? undefined : onKey };
  if (cards) return <div className="ppt-master-dsh-grid" role="radiogroup" {...props}>{items}</div>;
  return stacked
    ? <div className="ppt-master-dsh-options" role={multiple ? "group" : "radiogroup"} {...props}>{items}</div>
    : <div className="ppt-master-dsh-row" role={multiple ? "group" : "radiogroup"} {...props}>{items}</div>;
}

export function Toggle({ label, desc, checked, onChange, disabled, id }) {
  return (
    <label className="ppt-master-dsh-toggle" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={Boolean(checked)}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked)}
      />
      <div>
        <span>{label}</span>
        {desc ? <small>{desc}</small> : null}
      </div>
    </label>
  );
}

export function Swatches({ palette }) {
  const entries = Object.entries(palette || {}).filter(([, hex]) => typeof hex === "string" && hex);
  return (
    <div className="ppt-master-dsh-swatches" aria-hidden="true">
      {entries.map(([role, hex]) => (
        <span key={role} className="ppt-master-dsh-swatch" style={{ backgroundColor: hex }} title={`${role} ${hex}`} />
      ))}
    </div>
  );
}

/** A check mark drawn outside the image it vouches for; read out as text. */
export function Check({ className }) {
  return (
    <span className={`ppt-master-dsh-check${className ? ` ${className}` : ""}`} aria-hidden="true">
      <svg viewBox="0 0 16 16" width="12" height="12" focusable="false">
        <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/**
 * A message from the card. Errors are alerts; `focusable` ones can receive
 * focus so a keyboard user lands on the reason, not just near it.
 */
export function Notice({ tone, children, focusRef, title, ...rest }) {
  const classes = ["ppt-master-dsh-note"];
  if (tone === "warn") classes.push("ppt-master-dsh-note-warn");
  if (tone === "error") classes.push("ppt-master-dsh-note-error");
  if (tone === "status") classes.push("ppt-master-dsh-note-status");
  const focusable = Boolean(focusRef);
  return (
    <div
      {...rest}
      className={classes.join(" ")}
      role={tone === "error" ? "alert" : tone === "status" ? "status" : undefined}
      tabIndex={focusable ? -1 : undefined}
      ref={focusRef}
    >
      {title && tone === "error" ? <strong className="ppt-master-dsh-note-title">{title}</strong> : null}
      {children}
    </div>
  );
}

/**
 * The card frame every view shares: the host's content surface, the title
 * that names the task, the body, and one floating action bar at the bottom
 * that stays reachable while the body scrolls under it.
 */
export function CardShell({ detail, view, kicker, title, meta, headerExtra, error, children, bar, cardRef, onKeyDown }) {
  const tier = useMaterialTier();
  const fallbackRef = React.useRef(null);
  const root = cardRef || fallbackRef;
  const errorRef = React.useRef(null);
  const [under, setUnder] = React.useState(false);
  const [topUnder, setTopUnder] = React.useState(false);
  const lang = detail.lang;

  // The bars show their edge only while content is actually passing under them.
  const measure = React.useCallback(() => {
    const node = root.current;
    if (!node) return;
    setUnder(node.scrollTop + node.clientHeight < node.scrollHeight - 1);
    setTopUnder(node.scrollTop > 1);
  }, []);
  React.useEffect(() => {
    measure();
    if (!root.current || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [measure, children]);

  // Where focus lands when the card opens: a restored draft, or the reason
  // the previous card could not finish.
  React.useEffect(() => {
    if (!detail.focus) return;
    const frame = requestAnimationFrame(() => {
      if (detail.focus === "error") {
        (errorRef.current?.querySelector("[data-ppt-master-dsh-focus]") || errorRef.current?.firstElementChild)?.focus();
        return;
      }
      root.current?.querySelector("[data-ppt-master-dsh-focus]")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [detail.focus]);

  return (
    <div
      className="ppt-master-dsh"
      lang={lang}
      data-ppt-master-dsh-view={view}
      data-ppt-master-dsh-stage={detail.stage}
      data-ppt-master-dsh-material={tier}
      data-ppt-master-dsh-top-under={topUnder ? "1" : "0"}
      data-ppt-master-dsh-nonce={detail.nonce}
      ref={root}
      onKeyDown={onKeyDown}
      onScroll={measure}
    >
      <style>{CSS}</style>
      <header className="ppt-master-dsh-h">
        <div className="ppt-master-dsh-h-text">
          {kicker ? <p className="ppt-master-dsh-kicker">{kicker}</p> : null}
          <h2 tabIndex={-1}>{title}</h2>
          {meta ? <p className="ppt-master-dsh-meta">{meta}</p> : null}
        </div>
        {headerExtra ? <div className="ppt-master-dsh-row">{headerExtra}</div> : null}
      </header>

      {children}

      {/* The footer sticks to the bottom: a reason for a failure and the
          actions stay together on screen, however long the body is. */}
      {(bar || error) && <div className="ppt-master-dsh-footer" data-under={under ? "1" : "0"}>
        {error ? <div ref={errorRef} className="ppt-master-dsh-footer-error">{error}</div> : null}
        {bar ? (
          <div
            className="ppt-master-dsh-bar"
            role="group"
            aria-label={bar.label}
          >
            {bar.status ? (
              <span className="ppt-master-dsh-bar-status" id={bar.statusId}>{bar.status}</span>
            ) : <span className="ppt-master-dsh-spacer" />}
            <div className="ppt-master-dsh-row ppt-master-dsh-bar-actions">{bar.actions}</div>
          </div>
        ) : null}
      </div>}
    </div>
  );
}

/**
 * Focus a node on the next frame, after React has committed it. Takes the
 * node or a function that returns it, for nodes that do not exist yet.
 */
export function focusSoon(target) {
  requestAnimationFrame(() => {
    const node = typeof target === "function" ? target() : target;
    node?.focus();
  });
}
