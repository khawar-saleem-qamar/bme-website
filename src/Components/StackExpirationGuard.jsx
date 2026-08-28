import { useLayoutEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useStackExpiration } from "../hooks/useStackExpiration";
import { useSubscriptionExpired } from "../hooks/useSubscriptionExpired";
import {
  isTrialHardBrowsePath,
  isTrialHardUpsellActive,
} from "../utils/freeTrialUpsell";

/** Institute users (institute/isInstitute + instituteId/licenseType) skip subscription/stack redirects entirely */
function isInstituteUser() {
  const isInstitute =
    localStorage.getItem("institute") === "true" ||
    localStorage.getItem("isInstitute") === "true";
  const hasLicense =
    !!localStorage.getItem("instituteId") ||
    !!localStorage.getItem("instituteLicenseType") ||
    !!localStorage.getItem("licenseType");
  return !!(isInstitute && hasLicense);
}

const ALLOWED_PATHS = [
  "/bme-cycles",
  "/bme-preview",
  "/stack/prebuild-stack",
  "/login",
  "/signup",
  "/payment",
  "/auth",
  "/taste",
  "/tasting-menu",
  "/about-us",
  "/about-us-page",
  "/ContactUs",
  "/edit-profile",
  "/learn-institutional-license",
  "/institute",
];

// When the subscription is expired the user is locked to the expired/upsell page.
// Only the home page ("/") is browsable; the auth + purchase flow stays open so
// they can actually re-subscribe. Everything else redirects to the expired page.
const SUBSCRIPTION_EXPIRED_PURCHASE_PREFIXES = [
  "/login",
  "/signup",
  "/payment",
  "/auth",
];

/** Support / legal / profile — always reachable when subscription ended (no logout needed) */
const SUBSCRIPTION_EXPIRED_SUPPORT_PATHS = [
  "/about-us-page",
  "/about-us",
  "/ContactUs",
  "/userDashboard/about-us",
  "/userDashboard/help-&-support",
  "/userDashboard/privacy-policy",
  "/userDashboard/privacy-policy/user",
  "/userDashboard/terms-&-conditions",
  "/edit-profile",
  "/dashboard/enterprise/about-us",
  "/dashboard/enterprise/help-&-support",
  "/dashboard/advanced/about-us",
  "/dashboard/advanced/help-&-support",
];

/**
 * Is the given path allowed while the subscription is expired?
 * Allowed = home, expired lock page, login/purchase flow, and support/profile pages.
 */
function isExpiredAllowedPath(pathname, expiredRedirectPath) {
  if (pathname === "/") return true;
  const target = (expiredRedirectPath || "/bme-preview").split("?")[0];
  if (target && pathname.startsWith(target)) return true;
  if (SUBSCRIPTION_EXPIRED_PURCHASE_PREFIXES.some((p) => pathname.startsWith(p))) {
    return true;
  }
  if (
    SUBSCRIPTION_EXPIRED_SUPPORT_PATHS.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    )
  ) {
    return true;
  }
  // Free-trial Day-7 / post-trial: catalogs + legal + My Subscriptions stay browsable
  if (isTrialHardUpsellActive() && isTrialHardBrowsePath(pathname)) {
    return true;
  }
  return false;
}

export default function StackExpirationGuard() {
  const navigate = useNavigate();
  const location = useLocation();

  const { isExpired: subscriptionExpired, loading: subscriptionLoading, expiredRedirectPath } =
    useSubscriptionExpired();

  const { redirectPath: stackRedirectPath, loading: stackLoading } =
    useStackExpiration();

  const pathname = location.pathname;
  const isInstituteMode = isInstituteUser();

  // ────────────────────────────────────────────────
  // useLayoutEffect: run before paint to prevent blink when redirecting
  // Institute mode: never redirect TO /bme-architect or /bme-preview
  // Institute on those pages: redirect away before user sees them
  // ────────────────────────────────────────────────
  useLayoutEffect(() => {
    if (isInstituteMode) {
      // Block these two routes completely for institute users
      if (
        pathname.startsWith("/bme-architect") ||
        pathname.startsWith("/bme-preview")
      ) {
        navigate("/", { replace: true }); // ← change this destination if needed
        return;
      }

      // In institute mode → we skip subscription & stack redirects
      // and also skip showing the overlay (handled below)
      return;
    }

    // ── Normal (non-institute) flow ─────────────────

    // 1. Subscription expired → force redirect when not allowed
    if (!subscriptionLoading && subscriptionExpired) {
      if (!isExpiredAllowedPath(pathname, expiredRedirectPath)) {
        navigate(expiredRedirectPath, { replace: true });
        return;
      }
      // Support/profile/legal pages are explicitly allowed — do not fall through
      // into stack-expiration redirects that would bounce About/Contact away.
      return;
    }

    // 2. Normal stack expiration redirect
    if (stackLoading || !stackRedirectPath) return;

    const isAllowed =
      ALLOWED_PATHS.some((p) => pathname.startsWith(p)) ||
      SUBSCRIPTION_EXPIRED_SUPPORT_PATHS.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`),
      );

    if (!isAllowed) {
      navigate(stackRedirectPath, { replace: true });
    }
  }, [
    isInstituteMode,
    pathname,
    navigate,
    subscriptionLoading,
    subscriptionExpired,
    expiredRedirectPath,
    stackLoading,
    stackRedirectPath,
  ]);

  // ────────────────────────────────────────────────
  // Overlay logic — only show for non-institute users
  // ────────────────────────────────────────────────
  const showExpiredLockOverlay =
    !isInstituteMode &&
    !subscriptionLoading &&
    subscriptionExpired &&
    !isExpiredAllowedPath(pathname, expiredRedirectPath);

  const handleExpiredOverlayClick = () => {
    navigate(expiredRedirectPath, { replace: true });
  };

  return showExpiredLockOverlay ? (
    <div
      role="alert"
      aria-label="Subscription expired"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        cursor: "pointer",
        backgroundColor: "rgba(0,0,0,0.4)",
      }}
      onClick={handleExpiredOverlayClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleExpiredOverlayClick();
        }
      }}
      tabIndex={0}
    />
  ) : null;
}