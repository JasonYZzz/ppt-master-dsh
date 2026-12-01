// The DSH client service that opens a document viewer tab. It is bound when
// the module's apply() runs, because the service only exists in the browser.
let sidebarRight = null;

export function bindSidebar(service) {
  sidebarRight = service || null;
}

/**
 * Open a `dsh-resource://` address in the DSH document viewer and report how
 * it went. The host's `openResource` returns nothing and fails by throwing
 * (no session surface mounted, no tab type claims the address); a service
 * that answered with a promise is awaited the same way. The card shows the
 * reason and a retry instead of assuming an open that never happened.
 *
 * Resolves to `{ ok: true }` or `{ ok: false, reason }`.
 */
export async function openResource(address) {
  if (!sidebarRight || !address) return { ok: false, reason: "unavailable" };
  try {
    const result = sidebarRight.openResource(address);
    if (result && typeof result.then === "function") await result;
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: reasonOf(error) };
  }
}

function reasonOf(error) {
  const message = error?.message ? String(error.message) : String(error);
  // The service prefixes its own errors with the service name; the user does
  // not need it.
  return message.replace(/^sidebarRight:\s*/, "") || "unknown";
}
