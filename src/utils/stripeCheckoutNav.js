/** sessionStorage key: page the user was on before payment / Stripe. */
export const CHECKOUT_RETURN_PATH_KEY = "checkoutReturnPath";

const BAD_RETURN_PREFIXES = [
  "/payment",
  "/cancel",
  "/success",
  "/login",
  "/auth",
];

function isBadReturnPath(path = "") {
  const pathname = String(path).split("?")[0] || "";
  return BAD_RETURN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function normalizeReturnPath(path) {
  const value = String(path || "").trim();
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (isBadReturnPath(value)) return null;
  return value;
}

/**
 * Remember where the user came from before checkout.
 * By default does not overwrite an existing good return path
 * (so /payment → Stripe does not replace /courses).
 */
export function rememberCheckoutReturnPath(path, { force = false } = {}) {
  try {
    const value = normalizeReturnPath(
      path ||
        `${window.location.pathname}${window.location.search || ""}`,
    );
    if (!value) return;

    if (!force) {
      const existing = normalizeReturnPath(
        sessionStorage.getItem(CHECKOUT_RETURN_PATH_KEY) || "",
      );
      if (existing) return;
    }

    sessionStorage.setItem(CHECKOUT_RETURN_PATH_KEY, value);
  } catch {
    /* ignore */
  }
}

/** If return path is missing, try same-origin document.referrer. */
export function seedCheckoutReturnFromReferrer() {
  try {
    const existing = normalizeReturnPath(
      sessionStorage.getItem(CHECKOUT_RETURN_PATH_KEY) || "",
    );
    if (existing) return;

    const ref = document.referrer;
    if (!ref) return;
    const u = new URL(ref);
    if (u.origin !== window.location.origin) return;
    const path = normalizeReturnPath(`${u.pathname}${u.search || ""}`);
    if (path) sessionStorage.setItem(CHECKOUT_RETURN_PATH_KEY, path);
  } catch {
    /* ignore */
  }
}

export function consumeCheckoutReturnPath() {
  try {
    const value = normalizeReturnPath(
      sessionStorage.getItem(CHECKOUT_RETURN_PATH_KEY) || "",
    );
    sessionStorage.removeItem(CHECKOUT_RETURN_PATH_KEY);
    return value;
  } catch {
    return null;
  }
}

/** After Stripe cancel/back — always the page they started from. */
export function resolveCheckoutCancelTarget() {
  const stored = consumeCheckoutReturnPath();
  if (stored) return stored;

  try {
    const ref = document.referrer;
    if (ref) {
      const u = new URL(ref);
      if (u.origin === window.location.origin) {
        const path = normalizeReturnPath(`${u.pathname}${u.search || ""}`);
        if (path) return path;
      }
    }
  } catch {
    /* ignore */
  }

  // Never dump them on a random payment/preview screen.
  try {
    if (localStorage.getItem("uid")) return "/userDashboard";
  } catch {
    /* ignore */
  }
  return "/";
}

/**
 * Navigate into /payment/... while locking the current page as the cancel return.
 */
export function goToCheckoutPayment(navigate, paymentPath) {
  rememberCheckoutReturnPath(undefined, { force: true });
  if (typeof navigate === "function") {
    navigate(paymentPath);
    return;
  }
  window.location.assign(paymentPath);
}

/**
 * Leave for Stripe Checkout without overwriting the pre-payment return path.
 */
export function redirectToStripeCheckout(url) {
  if (!url) return;
  seedCheckoutReturnFromReferrer();
  window.location.replace(url);
}
