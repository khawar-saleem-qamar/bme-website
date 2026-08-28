import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Instantly jump to the top whenever a new page opens.
 * Hash links (landing section anchors) are left to the page that owns them.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    if (hash) return undefined;

    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";

    try {
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = "manual";
      }
    } catch {
      /* ignore */
    }

    window.scrollTo(0, 0);
    html.scrollTop = 0;
    document.body.scrollTop = 0;

    html.style.scrollBehavior = prevBehavior;
    return undefined;
  }, [pathname, hash]);

  return null;
}
