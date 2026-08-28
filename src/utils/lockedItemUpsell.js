import { getNormalizedPlanType } from "./bulkAccessUtils";

export const LOCKED_ITEM_UPSELL_EVENT = "bme-locked-item-upsell";

function planSlug(subscriptionPlan) {
  if (!subscriptionPlan) return "";
  if (typeof subscriptionPlan === "string") {
    return String(subscriptionPlan).trim().toLowerCase();
  }
  const normalized = getNormalizedPlanType(subscriptionPlan);
  if (normalized) return String(normalized).trim().toLowerCase();
  return String(subscriptionPlan.plan || "")
    .trim()
    .toLowerCase();
}

/**
 * Which locked-item upsell to show.
 * @returns {"trial" | "architect" | null}
 */
export function getLockedItemUpsellKind({
  isFreeTrialActive = false,
  subscriptionPlan = null,
  isInstitutionalUser = false,
} = {}) {
  if (isInstitutionalUser) return null;
  const slug = planSlug(subscriptionPlan);
  if (isFreeTrialActive || slug === "free_trial") return "trial";
  if (slug === "monthly" || slug === "3_months" || slug === "quarterly") {
    return "architect";
  }
  return null;
}

export function requestLockedItemUpsell(kind) {
  if (kind !== "trial" && kind !== "architect") return;
  try {
    window.dispatchEvent(
      new CustomEvent(LOCKED_ITEM_UPSELL_EVENT, { detail: { kind } }),
    );
  } catch {
    /* ignore */
  }
}

/** Returns true when the new upsell opened (caller should not show the old OK dialog). */
export function openLockedItemUpsellIfNeeded(opts = {}) {
  const kind = getLockedItemUpsellKind(opts);
  if (!kind) return false;
  requestLockedItemUpsell(kind);
  return true;
}
