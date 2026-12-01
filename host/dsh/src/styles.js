/**
 * Card styles. Everything is scoped under `.ppt-master-dsh` and coloured only through
 * DSH theme tokens (with plain fallbacks), so the card follows light and dark.
 */
export const CSS = `
.ppt-master-dsh{--bg:var(--dsw-alias-bg-layer-1,#ffffff);--text:var(--dsw-alias-label-primary,#1b1f24);
--muted:var(--dsw-alias-label-secondary,#5b6470);--line:var(--dsw-alias-border-l2,#d9dee5);
--line-strong:var(--dsw-alias-border-l4,#b8c0cc);--accent:var(--dsw-alias-brand-primary,#242a33);
--on-accent:var(--dsw-alias-label-primary-inverted,#ffffff);--accent-hover:var(--dsw-alias-button-primary-hover,#3c4656);
--hover:var(--dsw-alias-interactive-bg-hover,#f1f3f6);
--selected:var(--dsw-alias-button-ghost-active-fill,#e8ecf2);--warn:var(--dsw-alias-state-warn-primary,#8a5300);
--error:var(--dsw-alias-state-error-primary,#b3261e);
box-sizing:border-box;width:100%;max-height:min(80vh,880px);overflow:auto;padding:14px 16px 16px;margin:0;
border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--text);
font-size:14px;line-height:1.55;font-family:inherit;text-align:start;direction:ltr}
.ppt-master-dsh *,.ppt-master-dsh *::before,.ppt-master-dsh *::after{box-sizing:border-box}
.ppt-master-dsh h2,.ppt-master-dsh h3,.ppt-master-dsh p,.ppt-master-dsh ul,.ppt-master-dsh figure{margin:0}
.ppt-master-dsh-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:10px}
.ppt-master-dsh-h h2{font-size:17px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}
.ppt-master-dsh-h p{color:var(--muted);font-size:12px;margin-top:2px}
.ppt-master-dsh-sec{padding:12px 0;border-top:1px solid var(--line)}
.ppt-master-dsh-sec:first-of-type{border-top:0;padding-top:4px}
.ppt-master-dsh-sec-title{font-size:13px;font-weight:600;margin-bottom:8px}
.ppt-master-dsh-hint{color:var(--muted);font-size:12px;margin:-4px 0 8px}
.ppt-master-dsh-field{display:grid;grid-template-columns:minmax(120px,32%) 1fr;gap:10px;align-items:start;margin-bottom:8px}
.ppt-master-dsh-field-label{font-size:13px;color:var(--text);padding-top:7px;overflow-wrap:anywhere}
.ppt-master-dsh-input,.ppt-master-dsh-ta{width:100%;font:inherit;font-size:13px;color:var(--text);background:var(--bg);
border:1px solid var(--line-strong);border-radius:8px;padding:6px 9px}
.ppt-master-dsh-ta{resize:vertical;min-height:60px}
.ppt-master-dsh-input:disabled,.ppt-master-dsh-ta:disabled{color:var(--muted);background:var(--hover)}
.ppt-master-dsh-input::placeholder,.ppt-master-dsh-ta::placeholder{color:var(--muted)}
.ppt-master-dsh :is(button,input,textarea,select):focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.ppt-master-dsh-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ppt-master-dsh-row-between{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.ppt-master-dsh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:5px 12px;
font:inherit;font-size:13px;color:var(--text);background:var(--bg);border:1px solid var(--line-strong);
border-radius:8px;cursor:pointer;white-space:nowrap}
.ppt-master-dsh-btn:hover:enabled{background:var(--hover)}
.ppt-master-dsh-btn:disabled{cursor:default;opacity:.55}
.ppt-master-dsh-btn[aria-pressed=true]{background:var(--selected);border-color:var(--accent)}
.ppt-master-dsh-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}
.ppt-master-dsh-btn-primary:hover:enabled{background:var(--accent-hover)}
.ppt-master-dsh-chip{border-radius:999px}
.ppt-master-dsh-choice{display:flex;flex-direction:column;align-items:flex-start;text-align:start;min-height:44px;padding:6px 12px;max-width:100%}
.ppt-master-dsh-choice small{color:var(--muted);font-size:12px;white-space:normal}
.ppt-master-dsh-choice[aria-pressed=true] small{color:var(--text)}
.ppt-master-dsh-options{display:flex;flex-direction:column;gap:6px;width:100%}
.ppt-master-dsh-option{display:flex;flex-direction:column;align-items:flex-start;text-align:start;min-height:40px;padding:7px 12px;max-width:100%;border-radius:10px}
.ppt-master-dsh-option small{color:var(--muted);font-size:12px;white-space:normal}
.ppt-master-dsh-option-label{font-weight:500}
.ppt-master-dsh-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
.ppt-master-dsh-card{display:flex;flex-direction:column;gap:6px;padding:10px 12px;text-align:start;font:inherit;color:var(--text);
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer;min-width:0}
.ppt-master-dsh-card:hover:enabled{background:var(--hover)}
.ppt-master-dsh-card[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.ppt-master-dsh-card-name{font-weight:600;font-size:14px;overflow-wrap:anywhere}
.ppt-master-dsh-card-note{color:var(--muted);font-size:12px;overflow-wrap:anywhere}
.ppt-master-dsh-badge{display:inline-block;padding:0 7px;border-radius:999px;font-size:11px;line-height:18px;
background:var(--selected);color:var(--text)}
.ppt-master-dsh-swatches{display:flex;gap:4px;flex-wrap:wrap}
.ppt-master-dsh-swatch{width:22px;height:22px;border-radius:6px;border:1px solid var(--line-strong)}
.ppt-master-dsh-sample{font-size:15px;overflow-wrap:anywhere}
.ppt-master-dsh-toggle{display:flex;gap:10px;align-items:flex-start;padding:7px 0;cursor:pointer}
.ppt-master-dsh-toggle input{margin-top:3px;accent-color:var(--accent)}
.ppt-master-dsh-toggle div{display:flex;flex-direction:column}
.ppt-master-dsh-toggle small{color:var(--muted)}
.ppt-master-dsh-note{padding:8px 11px;border-radius:8px;font-size:13px;margin:8px 0;border:1px solid var(--line);background:var(--hover)}
.ppt-master-dsh-note-warn{color:var(--warn);border-color:currentColor;background:transparent}
.ppt-master-dsh-note-error{color:var(--error);border-color:currentColor;background:transparent}
.ppt-master-dsh-note ul{padding-left:18px}
.ppt-master-dsh-foot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center;
padding-top:12px;margin-top:4px;border-top:1px solid var(--line)}
.ppt-master-dsh-foot .ppt-master-dsh-spacer{flex:1 1 auto}
.ppt-master-dsh-film{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}
.ppt-master-dsh-thumb{padding:4px;border:1px solid var(--line-strong);border-radius:8px;background:var(--hover);cursor:pointer;min-width:0}
.ppt-master-dsh-thumb[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.ppt-master-dsh-thumb img{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:contain;background:#fff;border-radius:4px}
.ppt-master-dsh-thumb span{display:block;font-size:11px;color:var(--muted);margin-top:3px}
.ppt-master-dsh-stage{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:10px 0}
.ppt-master-dsh-stage img{display:block;width:100%;height:auto;max-height:46vh;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:8px}
.ppt-master-dsh-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.ppt-master-dsh-tile{display:flex;flex-direction:column;gap:6px;padding:8px;min-width:0;font:inherit;color:var(--text);text-align:start;
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer}
.ppt-master-dsh-tile:hover:enabled{background:var(--hover)}
.ppt-master-dsh-tile[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.ppt-master-dsh-tile img,.ppt-master-dsh-tile .ppt-master-dsh-ph{display:block;width:100%;aspect-ratio:800/567;object-fit:cover;border-radius:6px;background:#fff}
.ppt-master-dsh-tile .ppt-master-dsh-ph{background:var(--hover);display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:20px;font-weight:600}
.ppt-master-dsh-tile strong,.ppt-master-dsh-tile span{font-size:12px;overflow-wrap:anywhere}
.ppt-master-dsh-tile span{color:var(--muted)}
.ppt-master-dsh-req{display:grid;grid-template-columns:112px minmax(0,1fr);gap:8px;margin-bottom:6px}
.ppt-master-dsh-req select{font:inherit;font-size:13px;color:var(--text);background:var(--bg);border:1px solid var(--line-strong);border-radius:8px;padding:6px}
.ppt-master-dsh-mono{font-variant-numeric:tabular-nums;color:var(--muted);font-size:12px}
@media (max-width:520px){.ppt-master-dsh-field{grid-template-columns:1fr}.ppt-master-dsh-field-label{padding-top:0}}
`;
