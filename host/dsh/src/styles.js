/**
 * Card styles. Everything is scoped under `.dbpm` and coloured only through
 * DSH theme tokens (with plain fallbacks), so the card follows light and dark.
 */
export const CSS = `
.dbpm{--bg:var(--dsw-alias-bg-layer-1,#ffffff);--text:var(--dsw-alias-label-primary,#1b1f24);
--muted:var(--dsw-alias-label-secondary,#5b6470);--line:var(--dsw-alias-border-l2,#d9dee5);
--line-strong:var(--dsw-alias-border-l4,#b8c0cc);--accent:var(--dsw-alias-brand-primary,#242a33);
--on-accent:var(--dsw-alias-label-primary-inverted,#ffffff);--accent-hover:var(--dsw-alias-button-primary-hover,#3c4656);
--hover:var(--dsw-alias-interactive-bg-hover,#f1f3f6);
--selected:var(--dsw-alias-button-ghost-active-fill,#e8ecf2);--warn:var(--dsw-alias-state-warn-primary,#8a5300);
--error:var(--dsw-alias-state-error-primary,#b3261e);
box-sizing:border-box;width:100%;max-height:min(80vh,880px);overflow:auto;padding:14px 16px 16px;margin:0;
border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--text);
font-size:14px;line-height:1.55;font-family:inherit;text-align:start;direction:ltr}
.dbpm *,.dbpm *::before,.dbpm *::after{box-sizing:border-box}
.dbpm h2,.dbpm h3,.dbpm p,.dbpm ul,.dbpm figure{margin:0}
.dbpm-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:10px}
.dbpm-h h2{font-size:17px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}
.dbpm-h p{color:var(--muted);font-size:12px;margin-top:2px}
.dbpm-sec{padding:12px 0;border-top:1px solid var(--line)}
.dbpm-sec:first-of-type{border-top:0;padding-top:4px}
.dbpm-sec-title{font-size:13px;font-weight:600;margin-bottom:8px}
.dbpm-hint{color:var(--muted);font-size:12px;margin:-4px 0 8px}
.dbpm-field{display:grid;grid-template-columns:minmax(120px,32%) 1fr;gap:10px;align-items:start;margin-bottom:8px}
.dbpm-field-label{font-size:13px;color:var(--text);padding-top:7px;overflow-wrap:anywhere}
.dbpm-input,.dbpm-ta{width:100%;font:inherit;font-size:13px;color:var(--text);background:var(--bg);
border:1px solid var(--line-strong);border-radius:8px;padding:6px 9px}
.dbpm-ta{resize:vertical;min-height:60px}
.dbpm-input:disabled,.dbpm-ta:disabled{color:var(--muted);background:var(--hover)}
.dbpm-input::placeholder,.dbpm-ta::placeholder{color:var(--muted)}
.dbpm :is(button,input,textarea,select):focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.dbpm-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.dbpm-row-between{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.dbpm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:5px 12px;
font:inherit;font-size:13px;color:var(--text);background:var(--bg);border:1px solid var(--line-strong);
border-radius:8px;cursor:pointer;white-space:nowrap}
.dbpm-btn:hover:enabled{background:var(--hover)}
.dbpm-btn:disabled{cursor:default;opacity:.55}
.dbpm-btn[aria-pressed=true]{background:var(--selected);border-color:var(--accent)}
.dbpm-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}
.dbpm-btn-primary:hover:enabled{background:var(--accent-hover)}
.dbpm-chip{border-radius:999px}
.dbpm-choice{display:flex;flex-direction:column;align-items:flex-start;text-align:start;min-height:44px;padding:6px 12px;max-width:100%}
.dbpm-choice small{color:var(--muted);font-size:12px;white-space:normal}
.dbpm-choice[aria-pressed=true] small{color:var(--text)}
.dbpm-options{display:flex;flex-direction:column;gap:6px;width:100%}
.dbpm-option{display:flex;flex-direction:column;align-items:flex-start;text-align:start;min-height:40px;padding:7px 12px;max-width:100%;border-radius:10px}
.dbpm-option small{color:var(--muted);font-size:12px;white-space:normal}
.dbpm-option-label{font-weight:500}
.dbpm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
.dbpm-card{display:flex;flex-direction:column;gap:6px;padding:10px 12px;text-align:start;font:inherit;color:var(--text);
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer;min-width:0}
.dbpm-card:hover:enabled{background:var(--hover)}
.dbpm-card[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.dbpm-card-name{font-weight:600;font-size:14px;overflow-wrap:anywhere}
.dbpm-card-note{color:var(--muted);font-size:12px;overflow-wrap:anywhere}
.dbpm-badge{display:inline-block;padding:0 7px;border-radius:999px;font-size:11px;line-height:18px;
background:var(--selected);color:var(--text)}
.dbpm-swatches{display:flex;gap:4px;flex-wrap:wrap}
.dbpm-swatch{width:22px;height:22px;border-radius:6px;border:1px solid var(--line-strong)}
.dbpm-sample{font-size:15px;overflow-wrap:anywhere}
.dbpm-toggle{display:flex;gap:10px;align-items:flex-start;padding:7px 0;cursor:pointer}
.dbpm-toggle input{margin-top:3px;accent-color:var(--accent)}
.dbpm-toggle div{display:flex;flex-direction:column}
.dbpm-toggle small{color:var(--muted)}
.dbpm-note{padding:8px 11px;border-radius:8px;font-size:13px;margin:8px 0;border:1px solid var(--line);background:var(--hover)}
.dbpm-note-warn{color:var(--warn);border-color:currentColor;background:transparent}
.dbpm-note-error{color:var(--error);border-color:currentColor;background:transparent}
.dbpm-note ul{padding-left:18px}
.dbpm-foot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center;
padding-top:12px;margin-top:4px;border-top:1px solid var(--line)}
.dbpm-foot .dbpm-spacer{flex:1 1 auto}
.dbpm-film{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}
.dbpm-thumb{padding:4px;border:1px solid var(--line-strong);border-radius:8px;background:var(--hover);cursor:pointer;min-width:0}
.dbpm-thumb[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.dbpm-thumb img{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:contain;background:#fff;border-radius:4px}
.dbpm-thumb span{display:block;font-size:11px;color:var(--muted);margin-top:3px}
.dbpm-stage{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:10px 0}
.dbpm-stage img{display:block;width:100%;height:auto;max-height:46vh;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:8px}
.dbpm-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.dbpm-tile{display:flex;flex-direction:column;gap:6px;padding:8px;min-width:0;font:inherit;color:var(--text);text-align:start;
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer}
.dbpm-tile:hover:enabled{background:var(--hover)}
.dbpm-tile[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.dbpm-tile img,.dbpm-tile .dbpm-ph{display:block;width:100%;aspect-ratio:800/567;object-fit:cover;border-radius:6px;background:#fff}
.dbpm-tile .dbpm-ph{background:var(--hover);display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:20px;font-weight:600}
.dbpm-tile strong,.dbpm-tile span{font-size:12px;overflow-wrap:anywhere}
.dbpm-tile span{color:var(--muted)}
.dbpm-req{display:grid;grid-template-columns:112px minmax(0,1fr);gap:8px;margin-bottom:6px}
.dbpm-req select{font:inherit;font-size:13px;color:var(--text);background:var(--bg);border:1px solid var(--line-strong);border-radius:8px;padding:6px}
.dbpm-mono{font-variant-numeric:tabular-nums;color:var(--muted);font-size:12px}
@media (max-width:520px){.dbpm-field{grid-template-columns:1fr}.dbpm-field-label{padding-top:0}}
`;
