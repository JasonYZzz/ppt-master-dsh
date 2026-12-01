/**
 * Which material tier a card may use.
 *
 * Solid is the default and the floor: an opaque toolbar reads on any host.
 * The glass tier is earned at runtime, never assumed. The engine must support
 * `backdrop-filter`; the user must not have asked for less transparency or
 * more contrast; and the host must expose a theme the card can follow (DSH
 * sets `color-scheme` on the root and `data-ds-theme-source` from its theme
 * boot script). Any doubt falls back to solid, so a host whose preferences
 * cannot be read still gets the readable surface.
 */
import { React } from "./host.js";

const QUERIES = {
  transparency: "(prefers-reduced-transparency: reduce)",
  contrast: "(prefers-contrast: more)",
};

export function materialTier(win = globalThis) {
  if (!win.document || typeof win.matchMedia !== "function") return "solid";
  if (!supports(win, "backdrop-filter", "blur(1px)")) return "solid";
  if (win.matchMedia(QUERIES.transparency).matches) return "solid";
  if (win.matchMedia(QUERIES.contrast).matches) return "solid";
  return hostThemeKnown(win) ? "glass" : "solid";
}

function supports(win, property, value) {
  const css = win.CSS;
  if (!css || typeof css.supports !== "function") return false;
  return css.supports(property, value) || css.supports(`-webkit-${property}`, value);
}

function hostThemeKnown(win) {
  const root = win.document.documentElement;
  const body = win.document.body;
  if (root?.dataset?.dsThemeSource !== undefined) return true;
  if (body?.hasAttribute("data-ds-dark-theme")) return true;
  const scheme = win.getComputedStyle(root).colorScheme;
  return scheme === "light" || scheme === "dark";
}

let store = null;

/** A tiny external store so every mounted card switches tiers together. */
function tierStore() {
  if (store) return store;
  const win = globalThis;
  let tier = materialTier(win);
  const listeners = new Set();
  const recompute = () => {
    const next = materialTier(win);
    if (next === tier) return;
    tier = next;
    listeners.forEach((listener) => listener());
  };
  if (win.document && typeof win.matchMedia === "function") {
    for (const query of Object.values(QUERIES)) {
      win.matchMedia(query).addEventListener?.("change", recompute);
    }
    // A theme switch in the host changes these attributes; follow it live.
    new win.MutationObserver(recompute).observe(win.document.documentElement, { attributes: true });
    if (win.document.body) new win.MutationObserver(recompute).observe(win.document.body, { attributes: true });
  }
  store = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => tier,
    getServerSnapshot: () => "solid",
  };
  return store;
}

export function useMaterialTier() {
  const current = tierStore();
  return React.useSyncExternalStore(current.subscribe, current.getSnapshot, current.getServerSnapshot);
}
