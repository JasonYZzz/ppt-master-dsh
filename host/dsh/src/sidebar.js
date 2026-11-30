// The DSH client service that opens a document viewer tab. It is bound when
// the module's apply() runs, because the service only exists in the browser.
let sidebarRight = null;

export function bindSidebar(service) {
  sidebarRight = service || null;
}

/** Open a `dsh-resource://` address in the DSH document viewer; false when it cannot. */
export function openResource(address) {
  if (!sidebarRight || !address) return false;
  try {
    const result = sidebarRight.openResource(address);
    if (result && typeof result.catch === "function") result.catch(() => {});
    return true;
  } catch {
    return false;
  }
}
