import { React } from "./host.js";

export function Button({ primary, pressed, onClick, disabled, children, title, className, ...rest }) {
  const classes = ["dbpm-btn"];
  if (primary) classes.push("dbpm-btn-primary");
  if (className) classes.push(className);
  return (
    <button
      type="button"
      {...rest}
      className={classes.join(" ")}
      aria-pressed={pressed === undefined ? undefined : pressed ? "true" : "false"}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {children}
    </button>
  );
}

export function Section({ title, hint, children }) {
  return (
    <section className="dbpm-sec">
      {title ? <h3 className="dbpm-sec-title">{title}</h3> : null}
      {hint ? <p className="dbpm-hint">{hint}</p> : null}
      {children}
    </section>
  );
}

export function TextField({ label, value, onChange, placeholder, rows, locked, hint, inputId }) {
  const area = Boolean(rows);
  const control = area
    ? (
      <textarea
        id={inputId}
        className="dbpm-ta"
        rows={rows}
        value={value ?? ""}
        placeholder={placeholder}
        disabled={locked}
        onChange={(event) => onChange?.(event.target.value)}
      />
    )
    : (
      <input
        id={inputId}
        className="dbpm-input"
        value={value ?? ""}
        placeholder={placeholder}
        disabled={locked}
        onChange={(event) => onChange?.(event.target.value)}
      />
    );
  return (
    <div className="dbpm-field">
      <label className="dbpm-field-label" htmlFor={inputId}>{label}</label>
      <div>
        {control}
        {hint ? <p className="dbpm-hint">{hint}</p> : null}
      </div>
    </div>
  );
}

/**
 * Single- or multi-select options (`{ id, label, desc }`). Short labels render
 * as chips; `stacked` renders full-width rows for options whose description
 * matters, such as a reading mode or a generation mode.
 */
export function Choices({ options, value, onChange, multiple, disabled, stacked }) {
  const selected = multiple ? (value || []) : [value];
  const toggle = (id) => {
    if (multiple) {
      const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
      onChange?.(next);
      return;
    }
    onChange?.(id);
  };
  const items = (options || []).map((option) => (
    <Button
      key={option.id}
      pressed={selected.includes(option.id)}
      disabled={disabled}
      className={stacked ? "dbpm-option" : "dbpm-chip dbpm-choice"}
      title={option.desc || undefined}
      onClick={() => toggle(option.id)}
    >
      <span className="dbpm-option-label">{option.label}</span>
      {option.desc ? <small>{option.desc}</small> : null}
    </Button>
  ));
  return stacked
    ? <div className="dbpm-options" role={multiple ? "group" : "radiogroup"}>{items}</div>
    : <div className="dbpm-row" role={multiple ? "group" : "radiogroup"}>{items}</div>;
}

export function Toggle({ label, desc, checked, onChange, disabled }) {
  return (
    <label className="dbpm-toggle">
      <input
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
    <div className="dbpm-swatches" aria-label="palette">
      {entries.map(([role, hex]) => (
        <span key={role} className="dbpm-swatch" style={{ backgroundColor: hex }} title={`${role} ${hex}`} />
      ))}
    </div>
  );
}

export function Notice({ tone, children }) {
  const classes = ["dbpm-note"];
  if (tone === "warn") classes.push("dbpm-note-warn");
  if (tone === "error") classes.push("dbpm-note-error");
  return <div className={classes.join(" ")} role={tone === "error" ? "alert" : undefined}>{children}</div>;
}
