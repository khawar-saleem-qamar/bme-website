/**
 * Free-trial day-4 / day-7 upsell helpers around /bme-preview.
 */

export const TRIAL_DAY4_SHOWN_KEY = "bme_trial_day4_shown";
export const TRIAL_HARD_UPSELL_KEY = "bme_trial_hard_upsell";

const DAY_MS = 24 * 60 * 60 * 1000;
const TRIAL_LENGTH_DAYS = 7;

function toDate(value) {
  if (!value) return null;
  if (typeof value?.toDate === "function") {
    try {
      return value.toDate();
    } catch {
      return null;
    }
  }
  if (value instanceof Date) return value;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * @returns {null | {
 *   isFreeTrial: boolean,
 *   day: number,
 *   isExpired: boolean,
 *   isDay4: boolean,
 *   isDay7Hard: boolean,
 *   isHardUpsell: boolean,
 * }}
 */
export function getFreeTrialDayInfo(subscriptionPlan, freeTrialExpired = false) {
  const plan = subscriptionPlan?.plan;
  const status = subscriptionPlan?.status;

  // Paid active plans (yearly Architect, monthly, 3_months, etc.) must never
  // hit trial hard upsell — freeTrialExpired can stay true after upgrade.
  if (plan && plan !== "free_trial" && status === "active") {
    return null;
  }

  const expiredFlag =
    freeTrialExpired === true ||
    status === "expired" ||
    (plan === "free_trial" && status === "expired");

  // Post-trial hard upsell only while still on free_trial (not after paid upgrade)
  if (
    expiredFlag &&
    (plan === "free_trial" ||
      (freeTrialExpired && (!plan || plan === "free_trial")))
  ) {
    return {
      isFreeTrial: true,
      day: 7,
      isExpired: true,
      isDay4: false,
      isDay7Hard: true,
      isHardUpsell: true,
    };
  }

  if (plan !== "free_trial") return null;

  const expiry = toDate(subscriptionPlan.expiryDate);
  const created =
    toDate(subscriptionPlan.createdAt) ||
    toDate(subscriptionPlan.startDate) ||
    toDate(subscriptionPlan.updatedAt);

  let start = created;
  if (!start && expiry) {
    start = new Date(expiry.getTime() - TRIAL_LENGTH_DAYS * DAY_MS);
  }
  if (!start) return null;

  const now = new Date();
  // Expired when expiry is at/before now (no 1-minute grace that blocks "today")
  if (expiry && expiry.getTime() <= now.getTime()) {
    return {
      isFreeTrial: true,
      day: 7,
      isExpired: true,
      isDay4: false,
      isDay7Hard: true,
      isHardUpsell: true,
    };
  }

  const elapsed = now.getTime() - start.getTime();
  const day = Math.min(
    TRIAL_LENGTH_DAYS,
    Math.max(1, Math.floor(elapsed / DAY_MS) + 1),
  );

  return {
    isFreeTrial: true,
    day,
    isExpired: false,
    isDay4: day === 4,
    isDay7Hard: day >= 7,
    isHardUpsell: day >= 7,
  };
}

export function hasShownTrialDay4() {
  return localStorage.getItem(TRIAL_DAY4_SHOWN_KEY) === "true";
}

export function markTrialDay4Shown() {
  localStorage.setItem(TRIAL_DAY4_SHOWN_KEY, "true");
}

export function setTrialHardUpsellActive(active) {
  if (active) localStorage.setItem(TRIAL_HARD_UPSELL_KEY, "true");
  else localStorage.removeItem(TRIAL_HARD_UPSELL_KEY);
}

/** True when Day 7 / post-trial hard 4-option mode is active */
export function isTrialHardUpsellActive() {
  return localStorage.getItem(TRIAL_HARD_UPSELL_KEY) === "true";
}

/** Catalog list paths visitors may browse during hard upsell */
export const TRIAL_HARD_BROWSE_PATHS = [
  "/",
  "/courses",
  "/device-library",
  "/bmessence-series",
  "/bmessentials-series",
  "/quiz-gallery",
  "/about-us-page",
  "/about-us",
  "/ContactUs",
  "/userDashboard/about-us",
  "/userDashboard/help-&-support",
  "/userDashboard/privacy-policy",
  "/userDashboard/privacy-policy/user",
  "/userDashboard/terms-&-conditions",
  "/userDashboard/subscription",
  "/userDashboard/my-subscription",
  "/my-sub",
  "/edit-profile",
  "/dashboard/enterprise/about-us",
  "/dashboard/enterprise/help-&-support",
  "/dashboard/advanced/about-us",
  "/dashboard/advanced/help-&-support",
  "/bme-preview",
  "/payment",
  "/login",
  "/signup",
  "/auth",
  "/stack/prebuild-stack",
];

export function isTrialHardBrowsePath(pathname) {
  if (!pathname) return false;
  // Exact "/" only — startsWith("/") would match every route and block Day-7 redirect.
  return TRIAL_HARD_BROWSE_PATHS.some((p) => {
    if (p === "/") return pathname === "/";
    return pathname === p || pathname.startsWith(`${p}/`);
  });
}

/**
 * Deep content opens during hard upsell → send back to 4-option page.
 * Catalog galleries themselves are allowed.
 */
export function shouldBlockContentOpenForTrialUpsell() {
  return isTrialHardUpsellActive();
}

export function getTrialUpsellPreviewPath(mode = "hard") {
  if (mode === "day4") return "/bme-preview?upsell=day4";
  if (mode === "day7") return "/bme-preview?upsell=day7";
  return "/bme-preview";
}
