/**
 * Card styles, the D0 spec in CSS.
 *
 * Everything is scoped under `.ppt-master-dsh` and coloured only through the
 * neutral theme tokens, so the card follows the host's
 * light and dark. One block defines every material: content surface, bar
 * surface, edges, text, focus, accent and error. Nothing below sets its own
 * blur or opacity.
 *
 * Solid is the floor. The glass tier only changes one custom property and
 * adds one backdrop filter, and only on the single floating bar of a card.
 * The bar keeps 92% of the content surface: measured against the worst
 * backdrop (a black or saturated page passing under it) the caption text on
 * it still clears 4.5:1, which an 80% bar does not. User preferences
 * override the tier in CSS as well as in JS, so a host that never runs the
 * tier logic still honours them.
 *
 * Sizes ride on the host's content font size (`--dsh-content-font-size`,
 * 10–22 px), so the card zooms with the conversation.
 */
export const CSS = `
.ppt-master-dsh{
--bg:light-dark(#fff,#1e1e1e);--text:light-dark(#191919,#f5f5f5);
--muted:light-dark(#616161,#b5b5b5);--line:light-dark(#dedede,#383838);--line-strong:light-dark(#aaa,#777);
--accent:light-dark(#222,#eee);--on-accent:light-dark(#fff,#191919);--accent-hover:light-dark(#383838,#fff);
--hover:light-dark(#efefef,#303030);--selected:light-dark(#ededed,#2c2c2c);
--stage:light-dark(#f8f8f8,#242424);--bar:light-dark(#fafafa,#282828);
--warn:var(--text);--error:var(--text);--focus:var(--accent);
--edge:var(--line);--error-bg:transparent;--selected-wash:transparent;--bar-bg:var(--bar);
--fs:var(--dsh-content-font-size,14px);--font:var(--dsh-font-family-text,inherit);
--title:calc(var(--fs)*1.45);--caption:calc(var(--fs)*.86);
--radius:16px;--radius-in:10px;--pad:16px;--gap:16px;--control-h:36px;--control-gap:8px;--dur:140ms;
box-sizing:border-box;width:100%;max-height:min(80vh,880px);overflow:auto;overscroll-behavior:contain;
padding:var(--pad);margin:0;border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);color:var(--text);
font-family:var(--font);font-size:var(--fs);line-height:1.55;text-align:start;direction:ltr;
container-type:inline-size;container-name:pptmdsh;-webkit-text-size-adjust:100%}
body[data-ds-dark-theme] .ppt-master-dsh{color-scheme:dark}
.ppt-master-dsh *,.ppt-master-dsh *::before,.ppt-master-dsh *::after{box-sizing:border-box}
.ppt-master-dsh[data-ppt-master-dsh-material=glass]{--bar-bg:color-mix(in srgb,var(--bar) 92%,transparent)}
@supports (color:color-mix(in srgb,red 10%,transparent)){
.ppt-master-dsh{--edge:color-mix(in srgb,var(--text) 12%,transparent);
--error-bg:color-mix(in srgb,var(--error) 10%,transparent);--selected-wash:color-mix(in srgb,var(--accent) 8%,transparent)}}
.ppt-master-dsh h2,.ppt-master-dsh h3,.ppt-master-dsh p,.ppt-master-dsh ul,.ppt-master-dsh figure{margin:0}
.ppt-master-dsh :is(button,input,textarea,select,summary,[tabindex="-1"]):focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.ppt-master-dsh-hidden{visibility:hidden}

/* header: the task in the title, where this is in the line below it */
.ppt-master-dsh-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:var(--gap)}
.ppt-master-dsh-h-text{min-width:0}
.ppt-master-dsh-h h2{font-size:max(17px,var(--title));font-weight:600;line-height:1.3;overflow-wrap:anywhere}
.ppt-master-dsh-kicker{color:var(--muted);font-size:var(--caption);margin-bottom:2px}
.ppt-master-dsh-meta{color:var(--muted);font-size:var(--caption);margin-top:2px;overflow-wrap:anywhere}

/* sections and on-demand groups */
.ppt-master-dsh-sec{padding:12px 0;border-top:1px solid var(--line)}
.ppt-master-dsh-sec:first-of-type{border-top:0;padding-top:0}
.ppt-master-dsh-sec-title{font-size:var(--fs);font-weight:600;margin-bottom:8px}
.ppt-master-dsh-hint{color:var(--muted);font-size:var(--caption);margin:-2px 0 8px}
.ppt-master-dsh-details{border-top:1px solid var(--line)}
.ppt-master-dsh-summary{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:baseline;justify-content:space-between;
padding:12px 0;cursor:pointer;font-weight:600;font-size:var(--fs);list-style:none}
.ppt-master-dsh-summary::-webkit-details-marker{display:none}
.ppt-master-dsh-summary-text::before{content:"";display:inline-block;width:0;height:0;margin-right:8px;
border-left:5px solid var(--muted);border-top:4px solid transparent;border-bottom:4px solid transparent;transition:transform var(--dur)}
.ppt-master-dsh-details[open]>.ppt-master-dsh-summary .ppt-master-dsh-summary-text::before{transform:rotate(90deg)}
.ppt-master-dsh-summary .ppt-master-dsh-hint{margin:0;font-weight:400}
.ppt-master-dsh-details-body{padding:4px 0 12px}

/* inputs: always solid, labels that never disappear, errors next to the field */
.ppt-master-dsh-field{display:grid;grid-template-columns:minmax(120px,32%) 1fr;gap:10px;align-items:start;margin-bottom:10px}
.ppt-master-dsh-field-label{font-size:var(--fs);color:var(--text);padding-top:7px;overflow-wrap:anywhere}
.ppt-master-dsh-input,.ppt-master-dsh-ta{width:100%;font:inherit;font-size:var(--fs);color:var(--text);background:var(--bg);
border:1px solid var(--line-strong);border-radius:var(--radius-in);padding:6px 9px}
.ppt-master-dsh-ta{resize:vertical;min-height:60px}
.ppt-master-dsh-input:disabled,.ppt-master-dsh-ta:disabled{color:var(--muted);background:var(--hover)}
.ppt-master-dsh-input::placeholder,.ppt-master-dsh-ta::placeholder{color:var(--muted)}
.ppt-master-dsh-input-error{border-color:var(--error);border-width:2px}
.ppt-master-dsh-field-error{color:var(--error);font-size:var(--caption);margin-top:4px}

/* rows and buttons */
.ppt-master-dsh-row{display:flex;flex-wrap:wrap;gap:var(--control-gap);align-items:center}
.ppt-master-dsh-row-between{display:flex;flex-wrap:wrap;gap:var(--control-gap);align-items:center;justify-content:space-between}
.ppt-master-dsh-spacer{flex:1 1 auto}
.ppt-master-dsh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:var(--control-h);min-width:var(--control-h);
padding:5px 12px;font:inherit;font-size:var(--fs);line-height:1.3;color:var(--text);background:var(--bg);border:1px solid var(--line-strong);
border-radius:9px;cursor:pointer;white-space:normal;text-align:center;max-width:100%;overflow-wrap:anywhere;
transition:background-color var(--dur),border-color var(--dur),color var(--dur),filter var(--dur)}
.ppt-master-dsh-btn:hover:enabled{background:var(--hover)}
.ppt-master-dsh-btn:active:enabled{filter:brightness(.94)}
.ppt-master-dsh-btn:disabled{cursor:default;opacity:.5}
.ppt-master-dsh-btn[aria-pressed=true],.ppt-master-dsh-btn[aria-checked=true]{background:var(--selected);border-color:var(--accent)}
.ppt-master-dsh-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}
.ppt-master-dsh-btn-primary:hover:enabled{background:var(--accent-hover)}
.ppt-master-dsh-btn-small{min-height:28px;min-width:28px;padding:3px 9px;font-size:var(--caption)}
/* a button keeps its width while it is busy: both labels share one grid cell */
.ppt-master-dsh-label{display:grid}
.ppt-master-dsh-label>span{grid-area:1/1}
.ppt-master-dsh-chip{border-radius:999px}
.ppt-master-dsh-option{display:flex;flex-direction:column;align-items:flex-start;text-align:start;min-height:40px;padding:7px 12px;max-width:100%;border-radius:var(--radius-in)}
.ppt-master-dsh-option small,.ppt-master-dsh-chip small{color:var(--muted);font-size:var(--caption);white-space:normal}
.ppt-master-dsh-option-label{font-weight:500}
.ppt-master-dsh-options{display:flex;flex-direction:column;gap:6px;width:100%}

/* selectable cards: the frame and the check sit outside the image */
.ppt-master-dsh-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
.ppt-master-dsh-card{position:relative;display:flex;flex-direction:column;gap:6px;padding:10px 12px;text-align:start;font:inherit;color:var(--text);
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer;min-width:0;max-width:100%;
transition:background-color var(--dur),border-color var(--dur),box-shadow var(--dur)}
.ppt-master-dsh-card:hover:enabled{background:var(--hover)}
.ppt-master-dsh-card:active:enabled{filter:brightness(.97)}
.ppt-master-dsh-card[aria-checked=true],.ppt-master-dsh-card[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.ppt-master-dsh-card-name{font-weight:600;font-size:var(--fs);overflow-wrap:anywhere}
.ppt-master-dsh-card-note{color:var(--muted);font-size:var(--caption);overflow-wrap:anywhere}
.ppt-master-dsh-radio-card{padding-right:38px;text-align:start}
.ppt-master-dsh-radio-card>.ppt-master-dsh-check{position:absolute;top:10px;right:10px}
.ppt-master-dsh-radio-card[aria-checked=true]>.ppt-master-dsh-check{opacity:1}
.ppt-master-dsh-check{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:999px;
background:var(--accent);color:var(--on-accent);opacity:0;flex:none;transition:opacity var(--dur)}
.ppt-master-dsh-card[aria-checked=true] .ppt-master-dsh-check,.ppt-master-dsh-card[aria-pressed=true] .ppt-master-dsh-check,
.ppt-master-dsh-tile[data-selected=true] .ppt-master-dsh-check{opacity:1}
.ppt-master-dsh-badge{display:inline-flex;align-items:center;gap:4px;padding:0 7px;border-radius:999px;font-size:var(--caption);line-height:18px;
background:var(--selected);color:var(--text)}
.ppt-master-dsh-badge-flag{background:var(--error-bg);color:var(--error)}
.ppt-master-dsh-swatches{display:flex;gap:4px;flex-wrap:wrap}
.ppt-master-dsh-swatch{width:22px;height:22px;border-radius:6px;border:1px solid var(--line-strong)}
.ppt-master-dsh-toggle{display:flex;gap:10px;align-items:flex-start;padding:7px 0;cursor:pointer}
.ppt-master-dsh-toggle input{margin-top:3px;accent-color:var(--accent);width:16px;height:16px}
.ppt-master-dsh-toggle div{display:flex;flex-direction:column}
.ppt-master-dsh-toggle small{color:var(--muted)}

/* messages */
.ppt-master-dsh-note{padding:8px 11px;border-radius:var(--radius-in);font-size:var(--fs);margin:8px 0;border:1px solid var(--line);background:var(--hover)}
.ppt-master-dsh-note-warn{color:var(--warn);border-color:currentColor;background:transparent}
.ppt-master-dsh-note-error{color:var(--error);border-color:currentColor;background:var(--error-bg)}
.ppt-master-dsh-note-status{border-color:var(--accent);background:var(--selected-wash)}
.ppt-master-dsh-note-title{display:block;margin-bottom:2px}
.ppt-master-dsh-note-detail{color:var(--muted);font-size:var(--caption);margin-top:4px}
.ppt-master-dsh-note ul{padding-left:18px;margin:4px 0 0}
.ppt-master-dsh-mono{font-variant-numeric:tabular-nums;color:var(--muted);font-size:var(--caption);overflow-wrap:anywhere}

/* the one floating footer of a card: a failure's reason and the actions share it */
.ppt-master-dsh-footer{position:sticky;bottom:0;z-index:3;margin:var(--gap) 0 0;border-radius:12px;
background:var(--bar-bg);border:1px solid var(--edge);box-shadow:inset 0 1px light-dark(#ffffffd9,#ffffff0f),0 2px 6px #00000010}
.ppt-master-dsh-footer[data-under="1"]{border-color:var(--line-strong)}
.ppt-master-dsh-footer-error{padding:10px var(--pad) 0}
.ppt-master-dsh-footer-error .ppt-master-dsh-note{margin:0}
.ppt-master-dsh-bar{display:flex;flex-wrap:wrap;gap:var(--control-gap);align-items:center;justify-content:space-between;
padding:9px 12px}
.ppt-master-dsh[data-ppt-master-dsh-material=glass] .ppt-master-dsh-footer{
-webkit-backdrop-filter:grayscale(1) blur(12px);backdrop-filter:grayscale(1) blur(12px)}
.ppt-master-dsh-bar-status{color:var(--muted);font-size:var(--caption);min-width:0;overflow-wrap:anywhere}
.ppt-master-dsh-bar-actions{justify-content:flex-end;margin-left:auto}
.ppt-master-dsh-bar-actions .ppt-master-dsh-btn{flex:0 1 auto}

/* preview: page, thumbnails, requests */
.ppt-master-dsh-stage{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:0 0 12px}
.ppt-master-dsh-stage img{display:block;width:100%;height:auto;max-height:min(46vh,340px);object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:var(--radius-in)}
.ppt-master-dsh-film{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;margin-bottom:12px}
.ppt-master-dsh-thumb{display:flex;flex-direction:column;gap:3px;padding:4px;border:1px solid var(--line-strong);border-radius:var(--radius-in);
background:var(--bg);cursor:pointer;min-width:0;font:inherit;color:var(--text);transition:border-color var(--dur),box-shadow var(--dur)}
.ppt-master-dsh-thumb:hover:enabled{background:var(--hover)}
.ppt-master-dsh-thumb[aria-selected=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.ppt-master-dsh-thumb img,.ppt-master-dsh-thumb .ppt-master-dsh-ph{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:contain;background:#fff;border-radius:6px}
.ppt-master-dsh-thumb span{display:block;font-size:var(--caption);color:var(--muted)}
.ppt-master-dsh-requests{display:flex;flex-direction:column;gap:8px}
.ppt-master-dsh-req{display:grid;grid-template-columns:minmax(120px,150px) minmax(0,1fr) auto;gap:8px;align-items:start;padding:10px;
border:1px solid var(--line);border-radius:var(--radius-in);background:var(--bg)}
.ppt-master-dsh-req-flag{border-color:var(--error)}
.ppt-master-dsh-req-target,.ppt-master-dsh-req-text{display:flex;flex-direction:column;gap:3px;font-size:var(--caption);color:var(--muted);min-width:0}
.ppt-master-dsh-req select{font:inherit;font-size:var(--fs);color:var(--text);background:var(--bg);border:1px solid var(--line-strong);border-radius:var(--radius-in);padding:6px;max-width:100%}
.ppt-master-dsh-req textarea{font-size:var(--fs);color:var(--text)}
.ppt-master-dsh-ph{background:var(--hover);display:flex;align-items:center;justify-content:center;color:var(--muted);font-weight:600}
.ppt-master-dsh-file{display:block;font-size:var(--fs);overflow-wrap:anywhere}

/* Template covers keep their own colors inside the neutral card frame. */
.ppt-master-dsh .ppt-master-dsh-link{background:transparent;border-color:transparent;font-weight:600}
.ppt-master-dsh-fan{position:relative;height:clamp(160px,36cqw,240px);isolation:isolate;background:linear-gradient(var(--bg),var(--stage),var(--bg))}
.ppt-master-dsh-fan button{position:absolute;top:18px;left:50%;width:clamp(160px,37cqw,260px);aspect-ratio:16/10;
padding:0;background:var(--stage);color:var(--text);font:inherit;border:1px solid var(--edge);border-radius:10px;overflow:hidden;cursor:pointer;
box-shadow:0 7px 14px #00000018;transform:translateX(calc(-50% + var(--d)*clamp(35px,13cqw,94px))) translateY(var(--rise)) rotate(var(--angle)) scale(var(--scale));
transition:transform 190ms cubic-bezier(.2,.7,.2,1)}
.ppt-master-dsh-fan img{display:block;width:100%;height:100%;object-fit:contain}
.ppt-master-dsh-cover-missing{display:grid;align-content:center;justify-items:center;gap:5px;height:100%;padding:12px;overflow-wrap:anywhere}
.ppt-master-dsh-cover-missing>span,.ppt-master-dsh-free p{font-size:var(--caption);color:var(--muted)}
.ppt-master-dsh-switcher{display:flex;align-items:center;justify-content:center;gap:14px;color:var(--muted);font-variant-numeric:tabular-nums}
.ppt-master-dsh-switcher .ppt-master-dsh-btn{font-size:1.3em}
.ppt-master-dsh-basis-info{margin:18px 4px;overflow-wrap:anywhere}
.ppt-master-dsh-basis-info .ppt-master-dsh-row{margin-top:12px}
.ppt-master-dsh-basis-info h3,.ppt-master-dsh-detail h3{font-size:var(--title);font-weight:600}
.ppt-master-dsh-basis-info p,.ppt-master-dsh-detail p{color:var(--muted);margin-top:4px}
.ppt-master-dsh-free{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;border-top:1px solid var(--line);padding:12px 4px 0}
.ppt-master-dsh-bar-status small{display:block;font-size:var(--caption);font-weight:400;color:var(--muted)}
.ppt-master-dsh-picked{border-bottom:1px solid var(--line);padding:8px 0;overflow-wrap:anywhere}
.ppt-master-dsh-detail{display:grid;gap:8px;justify-items:start;overflow-wrap:anywhere}
.ppt-master-dsh-detail img{display:block;width:100%;height:clamp(125px,32cqw,250px);object-fit:contain;background:var(--stage);border-radius:8px}
@container pptmdsh (max-width:398px){
.ppt-master-dsh-fan button{width:min(76%,225px)}
.ppt-master-dsh-fan{height:170px}
.ppt-master-dsh-fan button:not([data-center=true]){display:none}
}
/* gallery */
.ppt-master-dsh-toolbar{position:sticky;top:calc(-1 * var(--pad));z-index:2;display:flex;flex-wrap:wrap;gap:var(--control-gap);align-items:center;
margin:calc(-1 * var(--pad)) calc(-1 * var(--pad)) 0;padding:10px var(--pad);background:var(--bg);
border-bottom:1px solid transparent;transition:border-color var(--dur)}
.ppt-master-dsh[data-ppt-master-dsh-top-under="1"] .ppt-master-dsh-toolbar{border-bottom-color:var(--edge)}

.ppt-master-dsh-kind-select{display:inline-flex;align-items:center;gap:6px;font-size:var(--caption);color:var(--muted)}
.ppt-master-dsh-kind-select select{font:inherit;font-size:var(--fs);color:var(--text);background:var(--bg);border:1px solid var(--line-strong);border-radius:var(--radius-in);padding:4px 6px;max-width:100%}
.ppt-master-dsh-search{display:flex;flex:1 1 200px;gap:var(--control-gap);flex-wrap:wrap}
.ppt-master-dsh-search .ppt-master-dsh-input{flex:1 1 140px;min-width:0}
.ppt-master-dsh-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(144px,9em)),1fr));gap:10px;margin-top:12px}
.ppt-master-dsh-tile{position:relative;display:flex;flex-direction:column;gap:6px;padding:8px;min-width:0;font:inherit;color:var(--text);text-align:start;
background:var(--bg);border:1px solid var(--line-strong);border-radius:12px;cursor:pointer;transition:background-color var(--dur),border-color var(--dur),box-shadow var(--dur)}
.ppt-master-dsh-tile:hover:enabled{background:var(--hover)}
.ppt-master-dsh-tile[aria-pressed=true],.ppt-master-dsh-tile[data-selected=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.ppt-master-dsh-tile img,.ppt-master-dsh-tile .ppt-master-dsh-ph{display:block;width:100%;aspect-ratio:16/10;object-fit:contain;border-radius:6px;background:#fff}
.ppt-master-dsh-tile .ppt-master-dsh-ph{display:grid;place-items:center;background:var(--hover);font-size:var(--caption)}
.ppt-master-dsh-tile strong,.ppt-master-dsh-tile span{font-size:var(--caption);overflow-wrap:anywhere}
.ppt-master-dsh-tile>span:not(.ppt-master-dsh-check){color:var(--muted)}
.ppt-master-dsh-tile .ppt-master-dsh-check{position:absolute;top:14px;right:14px;box-shadow:0 0 0 2px var(--bg)}

/* Stage 2 uses the original landscape samples, independent of slide colors. */
.ppt-master-dsh-direction-header :is(.ppt-master-dsh-sec-title,.ppt-master-dsh-hint){margin:0}
.ppt-master-dsh-cover-fan{position:relative;isolation:isolate;touch-action:pan-y;margin:0 auto 12px;
width:100%;max-width:clamp(560px,calc(170vh - 640px),1040px);aspect-ratio:2.8;--spread:58%}
.ppt-master-dsh-cover-fan button{position:absolute;top:9%;left:50%;width:46%;aspect-ratio:16/9;padding:0;
border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--bg);color:var(--text);font:inherit;
box-shadow:0 6px 16px #10182824;cursor:pointer;transition:transform 320ms cubic-bezier(.22,.78,.23,1),box-shadow var(--dur);
transform:translate(calc(-50% + var(--offset)*var(--spread)),11%) rotate(calc(var(--offset)*10deg)) scale(.89)}
.ppt-master-dsh-cover-fan button[data-center=true]{z-index:1;transform:translateX(-50%);cursor:zoom-in;
box-shadow:0 0 0 2px var(--bg),0 10px 24px #10182830}
.ppt-master-dsh-cover-fan button:hover:enabled{box-shadow:0 0 0 2px var(--accent),0 12px 24px #10182830}
.ppt-master-dsh-cover-fan img{display:block;width:100%;height:100%;object-fit:contain;background:#fff}
.ppt-master-dsh-directions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.ppt-master-dsh-direction{flex-direction:row;flex-wrap:wrap;align-items:center;padding:10px 34px 10px 12px}
.ppt-master-dsh-direction .ppt-master-dsh-check{position:absolute;right:10px}
.ppt-master-dsh-direction-info{display:grid;gap:8px;margin-top:12px;overflow-wrap:anywhere}
.ppt-master-dsh-direction-info .ppt-master-dsh-row{gap:10px}
.ppt-master-dsh-style-dialog .ppt-master-dsh-style-grid{grid-template-columns:repeat(auto-fit,minmax(min(175px,100%),1fr));gap:12px}
.ppt-master-dsh-style-dialog .ppt-master-dsh-tile img{margin:0}
.ppt-master-dsh-style-dialog .ppt-master-dsh-tile{scroll-margin-top:64px}
.ppt-master-dsh-cover-fan button:disabled{cursor:default}
.ppt-master-dsh-style-dialog>.ppt-master-dsh-row-between{position:sticky;top:-16px;background:var(--bg);padding:8px 0;z-index:1}

.ppt-master-dsh-paper{display:grid;place-items:center;gap:6px;margin:0 0 12px;padding:14px;background:var(--hover);border-radius:10px}
.ppt-master-dsh-paper>img,.ppt-master-dsh-paper>svg{display:block;width:min(100%,485px);aspect-ratio:16/9;object-fit:contain}
.ppt-master-dsh-paper>figcaption{color:var(--muted);font-size:var(--caption);justify-self:start}
.ppt-master-dsh .ppt-master-dsh-mode-help{color:var(--muted);font-size:var(--caption);margin:2px 0 6px}
.ppt-master-dsh-fan{--poster-width:clamp(152px,30cqw,218px);height:calc(var(--poster-width)*1.25 + 56px);background:var(--stage);border-radius:12px;overflow:hidden;touch-action:pan-y}
.ppt-master-dsh-fan button{top:14px;width:var(--poster-width);aspect-ratio:4/5;border-radius:6px}
.ppt-master-dsh-fan [data-center=true]{outline:1px solid var(--line-strong);outline-offset:2px}
.ppt-master-dsh-switcher{margin:8px auto;gap:10px}
.ppt-master-dsh-dots{display:inline-flex}
.ppt-master-dsh-dots button{border:0;background:none;cursor:pointer;padding:9px 4px}
.ppt-master-dsh-dots button::before{content:"";display:block;width:6px;height:6px;border-radius:6px;background:var(--muted)}
.ppt-master-dsh-dots button[aria-current=true]::before{background:var(--text);width:17px}
.ppt-master-dsh-sec .ppt-master-dsh-basis-info{margin:8px 0}
@container pptmdsh (min-width:540px){
.ppt-master-dsh-basis-info{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center}
.ppt-master-dsh-basis-info .ppt-master-dsh-row{margin:0}
}
.ppt-master-dsh-gallery img[data-poster=true]{aspect-ratio:4/5}
.ppt-master-dsh-lightbox img{display:block;width:100%;height:auto}
.ppt-master-dsh-lightbox{color:var(--text);background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:16px;width:min(900px,94vw);max-height:90vh}
.ppt-master-dsh-lightbox img{margin-top:10px;max-height:72vh;object-fit:contain}
.ppt-master-dsh-lightbox::backdrop{background:#171a18b8}
.ppt-master-dsh-style-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr));gap:8px;margin:8px 0}
.ppt-master-dsh-style-grid .ppt-master-dsh-tile img{aspect-ratio:16/9;object-fit:contain}
.ppt-master-dsh-asset{display:grid;grid-template-columns:minmax(50px,1fr) minmax(100px,3fr) auto;gap:8px;align-items:end}
.ppt-master-dsh-asset label{min-width:0}
.ppt-master-dsh button[aria-pressed=true]{border-color:var(--accent)}
/* by the card's own width, not the window's. A container query measures the
   content box: the card's outer width minus its 16 px padding and 1 px
   border on each side (34 px in total). The three design directions sit side
   by side from 634 px outside, the review column included; below that they
   become a vertical list. Fields and requests go single-column and the
   gallery's categories fold into a selector under 520 px outside; 360 px
   tightens the padding. */
@container pptmdsh (max-width:599px){
.ppt-master-dsh-directions{grid-template-columns:minmax(0,1fr)}
.ppt-master-dsh-direction-header .ppt-master-dsh-hint{display:none}
.ppt-master-dsh-direction{padding-block:8px}
.ppt-master-dsh-directions{gap:8px}
.ppt-master-dsh-cover-fan{aspect-ratio:2.14;--spread:38%}
.ppt-master-dsh-cover-fan button{width:61%;top:6%;border-radius:6px}
}
@container pptmdsh (max-width:485px){
.ppt-master-dsh-field{grid-template-columns:1fr}
.ppt-master-dsh-field-label{padding-top:0}
.ppt-master-dsh-req{grid-template-columns:1fr}
.ppt-master-dsh-kind-select{display:inline-flex}
.ppt-master-dsh-bar-status{flex-basis:100%}
.ppt-master-dsh-film{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}
}
@container pptmdsh (max-width:325px){
.ppt-master-dsh{--pad:12px;--gap:12px}
.ppt-master-dsh-bar-actions{width:100%}
.ppt-master-dsh-bar-actions .ppt-master-dsh-btn{flex:1 1 auto}
}

@media(forced-colors:active){
.ppt-master-dsh-fan [data-center=true],.ppt-master-dsh-tile[data-selected=true]{outline:2px solid Highlight}
}
/* the user's preferences win over the tier, with or without the JS */
@media (prefers-reduced-transparency:reduce),(forced-colors:active){
.ppt-master-dsh,.ppt-master-dsh[data-ppt-master-dsh-material=glass]{--bar-bg:var(--bg)}
.ppt-master-dsh[data-ppt-master-dsh-material] .ppt-master-dsh-footer{-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}
}
@media (prefers-contrast:more){
.ppt-master-dsh,.ppt-master-dsh[data-ppt-master-dsh-material=glass]{--bar-bg:var(--bg);--line-strong:var(--text);--line:var(--muted);--edge:var(--text)}
.ppt-master-dsh-btn,.ppt-master-dsh-input,.ppt-master-dsh-ta,.ppt-master-dsh-card,.ppt-master-dsh-tile,.ppt-master-dsh-thumb,
.ppt-master-dsh-req,.ppt-master-dsh-req select,.ppt-master-dsh-kind-select select{border-width:2px}
.ppt-master-dsh .ppt-master-dsh-btn:is([aria-pressed],.ppt-master-dsh-link){border:2px solid var(--text);transition:none}
.ppt-master-dsh[data-ppt-master-dsh-material] .ppt-master-dsh-footer{-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}
}
@media (prefers-reduced-motion:reduce){
.ppt-master-dsh,.ppt-master-dsh *,.ppt-master-dsh *::before,.ppt-master-dsh *::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}
}
`;
