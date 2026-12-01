import { React } from "./host.js";

export function Button({ primary, pressed, onClick, disabled, children, title, className, ...rest }) {
  const classes = ["ppt-master-dsh-btn"];
  if (primary) classes.push("ppt-master-dsh-btn-primary");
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
    <section className="ppt-master-dsh-sec">
      {title ? <h3 className="ppt-master-dsh-sec-title">{title}</h3> : null}
      {hint ? <p className="ppt-master-dsh-hint">{hint}</p> : null}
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
        className="ppt-master-dsh-ta"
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
        className="ppt-master-dsh-input"
        value={value ?? ""}
        placeholder={placeholder}
        disabled={locked}
        onChange={(event) => onChange?.(event.target.value)}
      />
    );
  return (
    <div className="ppt-master-dsh-field">
      <label className="ppt-master-dsh-field-label" htmlFor={inputId}>{label}</label>
      <div>
        {control}
        {hint ? <p className="ppt-master-dsh-hint">{hint}</p> : null}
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
      className={stacked ? "ppt-master-dsh-option" : "ppt-master-dsh-chip ppt-master-dsh-choice"}
      title={option.desc || undefined}
      onClick={() => toggle(option.id)}
    >
      <span className="ppt-master-dsh-option-label">{option.label}</span>
      {option.desc ? <small>{option.desc}</small> : null}
    </Button>
  ));
  return stacked
    ? <div className="ppt-master-dsh-options" role={multiple ? "group" : "radiogroup"}>{items}</div>
    : <div className="ppt-master-dsh-row" role={multiple ? "group" : "radiogroup"}>{items}</div>;
}

export function Toggle({ label, desc, checked, onChange, disabled }) {
  return (
    <label className="ppt-master-dsh-toggle">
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
    <div className="ppt-master-dsh-swatches" aria-label="palette">
      {entries.map(([role, hex]) => (
        <span key={role} className="ppt-master-dsh-swatch" style={{ backgroundColor: hex }} title={`${role} ${hex}`} />
      ))}
    </div>
  );
}

export function Notice({ tone, children }) {
  const classes = ["ppt-master-dsh-note"];
  if (tone === "warn") classes.push("ppt-master-dsh-note-warn");
  if (tone === "error") classes.push("ppt-master-dsh-note-error");
  return <div className={classes.join(" ")} role={tone === "error" ? "alert" : undefined}>{children}</div>;
}
