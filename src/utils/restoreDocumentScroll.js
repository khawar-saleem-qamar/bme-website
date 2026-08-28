/**
 * Clear stuck body/html overflow locks (Soft/Hard, tours, mobile nav)
 * so post-signup / post-trial resume pages remain scrollable.
 */
export function restoreDocumentScroll() {
  try {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    const { body } = document;

    body.style.removeProperty("overflow");
    body.style.removeProperty("overflow-y");
    body.style.removeProperty("overflow-x");
    body.style.removeProperty("position");
    body.style.removeProperty("top");
    body.style.removeProperty("left");
    body.style.removeProperty("right");
    body.style.removeProperty("width");
    body.style.removeProperty("height");
    body.style.removeProperty("padding-right");
    body.style.removeProperty("touch-action");

    html.style.removeProperty("overflow");
    html.style.removeProperty("overflow-y");
    html.style.removeProperty("overflow-x");
    html.style.removeProperty("touch-action");

    // Fallbacks if removeProperty is ignored by older engines
    body.style.overflow = "";
    body.style.overflowY = "";
    body.style.position = "";
    html.style.overflow = "";
    html.style.overflowY = "";
  } catch {
    /* ignore */
  }
}

/**
 * Restore now and again on the next frames (covers Soft/Tour cleanup races
 * after Soft → signup → free trial → resume).
 */
export function restoreDocumentScrollSoon() {
  restoreDocumentScroll();
  try {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        restoreDocumentScroll();
        requestAnimationFrame(() => restoreDocumentScroll());
      });
    }
  } catch {
    /* ignore */
  }
  try {
    setTimeout(() => restoreDocumentScroll(), 0);
    setTimeout(() => restoreDocumentScroll(), 50);
    setTimeout(() => restoreDocumentScroll(), 250);
  } catch {
    /* ignore */
  }
}
