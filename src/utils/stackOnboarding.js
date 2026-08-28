import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { firestore } from "../firebase";

export const STACK_CHOOSE_STORAGE_KEY = "stackChooseSelections";
export const STACK_CHOOSE_STEP_KEY = "stackChooseWizardStep";
export const BLOCK_BACK_AFTER_STACK_BUILD_KEY = "blockBackAfterStackBuild";
/** Set on success→stack Continue for monthly/3-month so Back cannot return to /success. */
export const SACRED_STACK_CLOSED_FLOW_KEY = "sacredStackClosedFlow";
/** Active intentional stack-creation session (yearly entry, MyStack Build, etc.). */
export const STACK_CHOOSE_SESSION_KEY = "stackChooseSessionActive";

/** Wizard steps for custom stack-choose flow (order matters for resume). */
export const STACK_CHOOSE_STEPS = [
  "courses",
  "expertise",
  "devices",
  "bmessentials",
  "bmessence",
  "review",
];

/** Fresh intentional entry (timestamp). Legacy `"1"` is treated as stale. */
const STACK_CHOOSE_SESSION_MAX_MS = 6 * 60 * 60 * 1000;

export function markStackChooseSession() {
  const value = String(Date.now());
  try {
    sessionStorage.setItem(STACK_CHOOSE_SESSION_KEY, value);
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(STACK_CHOOSE_SESSION_KEY, value);
  } catch {
    /* ignore */
  }
}

export function clearStackChooseSession() {
  try {
    sessionStorage.removeItem(STACK_CHOOSE_SESSION_KEY);
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(STACK_CHOOSE_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function isStackChooseSessionActive() {
  let raw = null;
  try {
    raw = sessionStorage.getItem(STACK_CHOOSE_SESSION_KEY);
  } catch {
    /* ignore */
  }
  if (!raw) {
    try {
      raw = localStorage.getItem(STACK_CHOOSE_SESSION_KEY);
    } catch {
      /* ignore */
    }
  }
  if (!raw) return false;
  // Legacy boolean flag from older builds — always stale
  if (raw === "1") {
    clearStackChooseSession();
    return false;
  }
  const started = Number(raw);
  if (!Number.isFinite(started)) {
    clearStackChooseSession();
    return false;
  }
  if (Date.now() - started > STACK_CHOOSE_SESSION_MAX_MS) {
    clearStackChooseSession();
    return false;
  }
  return true;
}

/** Wipe closed-flow + wizard leftovers (safe when user already has a stack). */
export function purgeStackChooseArtifacts() {
  clearSacredStackClosedFlow();
  clearStackChooseProgress();
  clearStackChooseSession();
}

export function markSacredStackClosedFlow() {
  try {
    sessionStorage.setItem(SACRED_STACK_CLOSED_FLOW_KEY, "1");
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(SACRED_STACK_CLOSED_FLOW_KEY, "1");
  } catch {
    /* ignore */
  }
  markStackChooseSession();
}

export function clearSacredStackClosedFlow() {
  try {
    sessionStorage.removeItem(SACRED_STACK_CLOSED_FLOW_KEY);
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(SACRED_STACK_CLOSED_FLOW_KEY);
  } catch {
    /* ignore */
  }
}

export function isSacredStackClosedFlowMarked() {
  try {
    if (sessionStorage.getItem(SACRED_STACK_CLOSED_FLOW_KEY) === "1") {
      return true;
    }
  } catch {
    /* ignore */
  }
  try {
    return localStorage.getItem(SACRED_STACK_CLOSED_FLOW_KEY) === "1";
  } catch {
    return false;
  }
}

/** Monthly / 3-month users must finish stack creation — no back / no dashboard exit. */
export function isSacredStackOnboardingPlan(plan) {
  const value =
    typeof plan === "string"
      ? plan
      : plan?.plan || "";
  const interval =
    typeof plan === "object" && plan
      ? String(plan.interval || "").trim().toLowerCase()
      : "";
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (!normalized && !interval) return false;
  const yearlyInterval = interval === "year" || interval === "12_months";
  const monthlyInterval =
    interval === "month" || interval === "1_month";
  const quarterlyInterval =
    interval === "3_months" ||
    interval === "3_month" ||
    interval === "quarter" ||
    interval === "3";
  // Yearly / trial never enter the closed stack-choose lock — unless the
  // catalog slug is monthly/3-month (interval wins over "architect" in a title).
  if (
    normalized.includes("free") ||
    yearlyInterval ||
    ((normalized.includes("year") || normalized.includes("architect")) &&
      !monthlyInterval &&
      !quarterlyInterval &&
      !normalized.includes("month"))
  ) {
    return false;
  }
  if (
    normalized === "monthly" ||
    normalized === "month" ||
    normalized === "1_month"
  ) {
    return true;
  }
  if (
    normalized === "3_months" ||
    normalized === "3_month" ||
    normalized === "quarterly" ||
    normalized === "3month_quarterly"
  ) {
    return true;
  }
  if (monthlyInterval) return true;
  if (quarterlyInterval) return true;
  return false;
}

export function userHasActiveStack(userData) {
  const selected = userData?.selectedPrebuildStack;
  if (!selected || typeof selected !== "object") return false;
  return !!(selected.stackId || selected.stackName);
}

function toMillisSafe(value) {
  if (!value) return null;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (typeof value.toDate === "function") {
    const d = value.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : null;
  }
  if (typeof value.seconds === "number") return value.seconds * 1000;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

/** True when a leftover trial/old stack was saved before this admin-granted plan. */
function stackPredatesCurrentPlan(userData) {
  const stackMs = toMillisSafe(userData?.selectedPrebuildStack?.dateTime);
  const planMs = toMillisSafe(userData?.subscriptionPlan?.updatedAt);
  if (stackMs == null || planMs == null) return false;
  return stackMs < planMs;
}

/**
 * True when monthly/3-month user still has no active stack and must stay in the wizard.
 * After checkout, status may briefly be pending — still lock until stack exists.
 */
export function needsSacredStackOnboarding(userData) {
  if (!userData) return false;
  // Build just succeeded — never re-lock while Firestore catches up.
  if (isSacredStackJustCompleted()) return false;
  const subscriptionPlan = userData.subscriptionPlan;
  if (!subscriptionPlan) return false;
  // Pass the full plan object so interval / admin slugs are not dropped.
  if (!isSacredStackOnboardingPlan(subscriptionPlan)) return false;
  const status = String(subscriptionPlan.status || "").toLowerCase();
  if (status && status !== "active") return false;

  const hasStack = userHasActiveStack(userData);
  const leftover = stackPredatesCurrentPlan(userData);

  // Stack saved at/after this plan grant: Build already succeeded.
  // forceStackSelection may still be true until the merge write lands.
  if (hasStack && !leftover) {
    const stackMs = toMillisSafe(userData?.selectedPrebuildStack?.dateTime);
    const planMs = toMillisSafe(subscriptionPlan.updatedAt);
    if (stackMs != null && planMs != null && stackMs >= planMs) {
      return false;
    }
  }

  // Admin monthly / 3-month (and leftover trial stacks) must re-choose.
  if (subscriptionPlan.forceStackSelection === true) return true;
  if (!hasStack) return true;
  if (
    (subscriptionPlan.assignedByAdmin === true ||
      subscriptionPlan.createdByAdmin === true) &&
    leftover
  ) {
    return true;
  }
  return false;
}

export function isStackChooseQuery(search = "") {
  try {
    return new URLSearchParams(search || "").get("from") === "stack-choose";
  } catch {
    return false;
  }
}

function hasStackChooseWizardProgress() {
  return !!(getStackChooseWizardStep() || loadStackChooseSelections());
}

/**
 * Should the closed-flow lock be active right now?
 * Unlocks once the user has an active stack and the closed-flow mark was
 * cleared after Build. Stale marks on the dashboard are auto-cleared.
 */
export function shouldLockSacredStackOnboarding(
  userData,
  { pathname = "", search = "" } = {},
) {
  if (isInstituteUserLocal()) return false;

  // Guests are never in closed-flow lock (logout must not bounce forever).
  let loggedIn = false;
  try {
    loggedIn = !!localStorage.getItem("uid");
  } catch {
    loggedIn = false;
  }
  if (!loggedIn) {
    if (isSacredStackClosedFlowMarked() || hasStackChooseWizardProgress()) {
      purgeStackChooseArtifacts();
    }
    return false;
  }

  const fromChoose = isStackChooseQuery(search);
  const onHub = isStackChooseHubPath(pathname, search);
  const inWizardUi = fromChoose || onHub;
  const wizardProgress = hasStackChooseWizardProgress();
  const hasStack = !!(userData && userHasActiveStack(userData));
  const marked = isSacredStackClosedFlowMarked();

  // Just finished Build — stay unlocked until Firestore shows the new stack
  // Keep the flag until forceStackSelection is cleared so a live snapshot
  // cannot bounce the user back to stack-choose.
  if (isSacredStackJustCompleted()) {
    const force =
      userData?.subscriptionPlan?.forceStackSelection === true;
    if (hasStack && !force) {
      clearSacredStackJustCompleted();
      if (marked) clearSacredStackClosedFlow();
    }
    return false;
  }

  // Admin-granted monthly / 3-month, or first stack still missing.
  // Must run BEFORE the hasStack unlock so leftover trial stacks still lock.
  if (needsSacredStackOnboarding(userData)) {
    return true;
  }

  // Yearly Architect, free trial, and any other non-monthly/3-month plan
  // must never be forced into stack selection. Keep an intentional
  // focus-stack session so Architect can finish Create Focus Stack.
  if (
    userData &&
    !isSacredStackOnboardingPlan(userData.subscriptionPlan)
  ) {
    if (!isStackChooseSessionActive() && (marked || wizardProgress)) {
      purgeStackChooseArtifacts();
    }
    return false;
  }

  // Still loading the user doc — do not lock on a stale browser mark alone.
  if (userData === undefined) {
    return false;
  }

  // Stack already saved: unlock unless a fresh intentional session is mid-wizard
  if (hasStack) {
    if (
      marked &&
      isStackChooseSessionActive() &&
      (inWizardUi || wizardProgress)
    ) {
      return true;
    }
    // Stale mark/progress after completed stack — do not re-enter closed flow
    if (marked || (wizardProgress && !isStackChooseSessionActive())) {
      clearSacredStackClosedFlow();
      if (!isStackChooseSessionActive()) clearStackChooseProgress();
    }
    return false;
  }

  if (marked) return true;

  if (!userData) return false;

  if (!isSacredStackOnboardingPlan(userData.subscriptionPlan)) return false;

  // No stack yet + sacred plan inside wizard UI
  if (inWizardUi) return true;

  return false;
}

/** Cleared after successful stack Build — notifies lock guard to unlock immediately. */
export const SACRED_STACK_UNLOCKED_EVENT = "bme-sacred-stack-unlocked";
/** Prevents re-lock while Firestore snapshot catches up after Build. */
export const SACRED_STACK_JUST_COMPLETED_KEY = "sacredStackJustCompleted";

export function markSacredStackJustCompleted() {
  try {
    sessionStorage.setItem(SACRED_STACK_JUST_COMPLETED_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function clearSacredStackJustCompleted() {
  try {
    sessionStorage.removeItem(SACRED_STACK_JUST_COMPLETED_KEY);
  } catch {
    /* ignore */
  }
}

export function isSacredStackJustCompleted() {
  try {
    return sessionStorage.getItem(SACRED_STACK_JUST_COMPLETED_KEY) === "1";
  } catch {
    return false;
  }
}

export function releaseSacredStackClosedFlow() {
  clearSacredStackClosedFlow();
  clearStackChooseProgress();
  clearStackChooseSession();
  markSacredStackJustCompleted();
  try {
    window.dispatchEvent(new CustomEvent(SACRED_STACK_UNLOCKED_EVENT));
  } catch {
    /* ignore */
  }
}

/** True for stack-creation URLs (?from=stack-choose, tab=choose hub, duration entry). */
export function isStackChooseCreationRoute(pathname = "", search = "") {
  const path = String(pathname || "");
  if (path.startsWith("/choose-stack-duration")) return true;
  if (isStackChooseQuery(search)) return true;
  if (isStackChooseHubPath(path, search)) return true;
  try {
    const params = new URLSearchParams(search || "");
    const from = params.get("from");
    if (
      path.startsWith("/stack/prebuild-stack") &&
      (from === "freeTrialContinue" || from === "previousStack")
    ) {
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

/**
 * User is intentionally in stack creation right now.
 * Completed-stack users are denied unless they started a fresh session
 * (My Stack / duration / cycles / payment closed flow).
 */
export function isUserInStackChooseStage(
  userData,
  { pathname = "", search = "" } = {},
) {
  if (isSacredStackJustCompleted()) {
    purgeStackChooseArtifacts();
    return false;
  }

  const hasStack = !!(userData && userHasActiveStack(userData));

  // Still must create first stack (monthly / 3-month closed flow)
  if (needsSacredStackOnboarding(userData)) return true;

  // Yearly Architect / trial / others: optional focus-stack wizard is allowed
  // when the user started it (Create Focus Stack). Do not lock them, and do
  // not wipe the session or they bounce to the dashboard mid-flow.
  if (
    userData &&
    !isSacredStackOnboardingPlan(userData.subscriptionPlan)
  ) {
    if (isStackChooseSessionActive()) return true;
    if (isSacredStackClosedFlowMarked() || hasStackChooseWizardProgress()) {
      purgeStackChooseArtifacts();
    }
    return false;
  }

  if (
    !hasStack &&
    isSacredStackOnboardingPlan(userData?.subscriptionPlan) &&
    (isSacredStackClosedFlowMarked() ||
      isStackChooseSessionActive() ||
      hasStackChooseWizardProgress())
  ) {
    return true;
  }

  // Already has a stack: only a fresh intentional session may reopen wizard
  if (hasStack) {
    if (isStackChooseSessionActive()) return true;
    // Leftover mark/progress/session from earlier builds — wipe and deny
    purgeStackChooseArtifacts();
    return false;
  }

  // Duration entry (logged-in, about to create) — page marks session on mount
  if (String(pathname || "").startsWith("/choose-stack-duration")) {
    return true;
  }

  return false;
}

/** Where to send someone who opened a stack-choose URL outside the stage. */
export function getStackChooseDeniedRedirect() {
  try {
    if (localStorage.getItem("uid")) return "/userDashboard";
  } catch {
    /* ignore */
  }
  return "/";
}

function isInstituteUserLocal() {
  try {
    const isInstitute =
      localStorage.getItem("institute") === "true" ||
      localStorage.getItem("isInstitute") === "true";
    const hasLicense =
      !!localStorage.getItem("instituteId") ||
      !!localStorage.getItem("instituteLicenseType") ||
      !!localStorage.getItem("licenseType");
    return !!(isInstitute && hasLicense);
  } catch {
    return false;
  }
}

/** Content routes that require ?from=stack-choose during closed flow. */
export const STACK_CHOOSE_CONTENT_PATHS = [
  "/courses",
  "/device-library",
  "/bmessentials-series",
  "/bmessence-series",
];

export function isStackChooseContentPath(pathname = "") {
  const path = String(pathname || "");
  return STACK_CHOOSE_CONTENT_PATHS.some(
    (p) => path === p || path.startsWith(`${p}/`),
  );
}

/** Normalize href for resume vs current comparisons (stable query keys only). */
export function normalizeStackChooseHref(href = "") {
  try {
    const u = new URL(String(href || "/"), "http://local.invalid");
    const params = new URLSearchParams();
    const from = u.searchParams.get("from");
    const tab = u.searchParams.get("tab");
    const stackId = u.searchParams.get("stackId");
    if (from) params.set("from", from);
    if (tab) params.set("tab", tab);
    if (stackId) params.set("stackId", stackId);
    const q = params.toString();
    return `${u.pathname}${q ? `?${q}` : ""}`;
  } catch {
    return String(href || "");
  }
}

/** Build a stack-choose URL for a given step (+ optional stackId). */
export function getStackChooseStepHref(step, stackId) {
  const sid = stackId ? `&stackId=${encodeURIComponent(stackId)}` : "";
  switch (step) {
    case "expertise":
    case "courses":
      return `/courses?from=stack-choose${sid}`;
    case "devices":
      return `/device-library?from=stack-choose${sid}`;
    case "bmessentials":
      return `/bmessentials-series?from=stack-choose${sid}`;
    case "bmessence":
      return `/bmessence-series?from=stack-choose${sid}`;
    case "review":
      return stackId
        ? `/stack/prebuild-stack?tab=choose&stackId=${encodeURIComponent(stackId)}`
        : "/stack/prebuild-stack?tab=choose";
    default:
      return `/courses?from=stack-choose${sid}`;
  }
}

export function isStackChooseHubPath(pathname = "", search = "") {
  const path = String(pathname || "");
  if (!path.startsWith("/stack/prebuild-stack")) return false;
  try {
    return new URLSearchParams(search || "").get("tab") === "choose";
  } catch {
    return false;
  }
}

/** Infer wizard step from the current location. */
export function inferStackChooseStepFromLocation(pathname = "", search = "") {
  const path = String(pathname || "");
  try {
    const params = new URLSearchParams(search || "");
    if (params.get("from") === "stack-choose") {
      if (path.startsWith("/courses")) return "courses";
      if (path.startsWith("/device-library")) return "devices";
      if (path.startsWith("/bmessentials-series")) return "bmessentials";
      if (path.startsWith("/bmessence-series")) return "bmessence";
    }
    if (isStackChooseHubPath(path, search)) return "review";
  } catch {
    /* ignore */
  }
  return null;
}

function readStepMeta() {
  let raw = null;
  try {
    raw = sessionStorage.getItem(STACK_CHOOSE_STEP_KEY);
  } catch {
    /* ignore */
  }
  if (!raw) {
    try {
      raw = localStorage.getItem(STACK_CHOOSE_STEP_KEY);
    } catch {
      /* ignore */
    }
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.step) {
      return {
        step: String(parsed.step),
        stackId: parsed.stackId || null,
        href: parsed.href || null,
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function getStackChooseWizardStep() {
  return readStepMeta();
}

export function setStackChooseWizardStep(step, stackId) {
  if (!step) return;
  const sid = stackId || readStepMeta()?.stackId || null;
  const href = getStackChooseStepHref(step, sid);
  const payload = JSON.stringify({ step, stackId: sid, href });
  try {
    sessionStorage.setItem(STACK_CHOOSE_STEP_KEY, payload);
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(STACK_CHOOSE_STEP_KEY, payload);
  } catch {
    /* ignore */
  }
}

/** Dual-write selections so reconnect / new tab can resume. */
export function loadStackChooseSelections() {
  let raw = null;
  try {
    raw = sessionStorage.getItem(STACK_CHOOSE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (!raw) {
    try {
      raw = localStorage.getItem(STACK_CHOOSE_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    if (raw) {
      try {
        sessionStorage.setItem(STACK_CHOOSE_STORAGE_KEY, raw);
      } catch {
        /* ignore */
      }
    }
  } else {
    try {
      localStorage.setItem(STACK_CHOOSE_STORAGE_KEY, raw);
    } catch {
      /* ignore */
    }
  }
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveStackChooseSelections(payload) {
  if (!payload || typeof payload !== "object") return;
  const raw = JSON.stringify(payload);
  try {
    sessionStorage.setItem(STACK_CHOOSE_STORAGE_KEY, raw);
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(STACK_CHOOSE_STORAGE_KEY, raw);
  } catch {
    /* ignore */
  }
}

export function clearStackChooseProgress() {
  try {
    sessionStorage.removeItem(STACK_CHOOSE_STORAGE_KEY);
    sessionStorage.removeItem(STACK_CHOOSE_STEP_KEY);
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(STACK_CHOOSE_STORAGE_KEY);
    localStorage.removeItem(STACK_CHOOSE_STEP_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * True when the user finished BMEssence Continue and may open the review hub.
 * Uses step marker when present; otherwise monthly quota heuristic.
 */
export function isStackChooseReadyForReview(sel) {
  const meta = readStepMeta();
  if (meta?.step === "review") return true;
  if (!sel || typeof sel !== "object") return false;
  if (
    !Array.isArray(sel.courses) ||
    !Array.isArray(sel.devices) ||
    !Array.isArray(sel.bmessentials) ||
    !Array.isArray(sel.bmessence)
  ) {
    return false;
  }
  // Monthly quotas met ⇒ safe to show review even if step key missing
  if (
    sel.courses.length >= 4 &&
    sel.devices.length >= 10 &&
    sel.bmessentials.length >= 5 &&
    sel.bmessence.length >= 13
  ) {
    return true;
  }
  return false;
}

/** Infer next incomplete step from saved selections (for reconnect). */
export function inferStackChooseStepFromSelections(sel) {
  if (!sel || typeof sel !== "object") return "courses";
  const courses = Array.isArray(sel.courses) ? sel.courses : [];
  const expertiseRaw = sel.expertise;
  const hasExpertise = Array.isArray(expertiseRaw)
    ? expertiseRaw.length > 0
    : !!expertiseRaw;
  const devices = Array.isArray(sel.devices) ? sel.devices : [];
  const bmessentials = Array.isArray(sel.bmessentials) ? sel.bmessentials : [];
  const bmessence = Array.isArray(sel.bmessence) ? sel.bmessence : [];

  if (isStackChooseReadyForReview(sel)) return "review";
  // After expertise Continue, devices/bmessentials/bmessence keys exist as []
  if (courses.length > 0 && hasExpertise && Array.isArray(sel.devices)) {
    if (devices.length === 0 && bmessentials.length === 0) return "devices";
    if (bmessentials.length === 0 && Array.isArray(sel.bmessentials)) {
      // devices continue writes bmessentials: [] only after merge — if devices filled
      if (devices.length > 0) return "bmessentials";
      return "devices";
    }
    if (bmessence.length === 0 && Array.isArray(sel.bmessence)) {
      if (bmessentials.length > 0) return "bmessence";
      if (devices.length > 0) return "bmessentials";
      return "devices";
    }
  }
  if (courses.length > 0 && !hasExpertise) return "expertise";
  if (courses.length > 0) return "expertise";
  return "courses";
}

/**
 * Resume URL for the in-progress wizard (selections + step).
 * Prefer stored step href; never dump mid-flow users onto empty hub.
 */
export function getStackChooseResumePath() {
  const meta = readStepMeta();
  const sel = loadStackChooseSelections();
  const stackId =
    meta?.stackId ||
    (sel && sel.stackId ? String(sel.stackId) : null) ||
    null;

  if (meta?.step) {
    if (meta.step === "review" && !isStackChooseReadyForReview(sel)) {
      const inferred = inferStackChooseStepFromSelections(sel);
      return getStackChooseStepHref(inferred, stackId);
    }
    if (meta.href) return meta.href;
    return getStackChooseStepHref(meta.step, stackId);
  }

  if (sel) {
    const inferred = inferStackChooseStepFromSelections(sel);
    return getStackChooseStepHref(inferred, stackId);
  }

  return null;
}

/** Where to send a sacred-plan user who still needs a stack. */
export function getSacredStackOnboardingEntryPath() {
  const resume = getStackChooseResumePath();
  if (resume) return resume;

  let selectedStack = "";
  try {
    selectedStack = localStorage.getItem("stack") || "";
  } catch {
    selectedStack = "";
  }
  if (selectedStack === "prebuildStack") return "/stack/prebuild-stack";
  if (selectedStack === "customStack") {
    return "/courses?from=stack-choose";
  }
  if (selectedStack === "freeTrialContinue") {
    return "/stack/prebuild-stack?tab=choose&from=freeTrialContinue";
  }
  // Never bounce sacred users back onto /stack/freetrial?from=previewStack
  // Default closed path: first stack-choose step (not empty hub)
  return "/courses?from=stack-choose";
}

export function isStackChooseWizardLocation(pathname = "", search = "") {
  try {
    const params = new URLSearchParams(search || "");
    if (params.get("from") === "stack-choose") return true;
  } catch {
    /* ignore */
  }
  const path = String(pathname || "");
  if (isStackChooseHubPath(path, search)) return true;
  if (path.startsWith("/choose-stack-duration")) return true;
  // Prebuild carousel / preview entries (non–custom-choose)
  if (path.startsWith("/stack/prebuild-stack")) {
    try {
      return localStorage.getItem("stack") === "prebuildStack";
    } catch {
      return false;
    }
  }
  if (path.startsWith("/stack/freetrial")) {
    try {
      const params = new URLSearchParams(search || "");
      if (params.get("from") !== "previewStack") return false;
      const intent = localStorage.getItem("stack") || "";
      return intent === "previewStack" || intent === "previousStack";
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Paths allowed while a sacred user still has no stack.
 * Strict: content library routes require ?from=stack-choose, and the URL must
 * match the current resume step (so bare /courses or wrong step cannot escape).
 * /success is allowed only before wizard progress starts (payment celebration).
 */
export function isSacredStackOnboardingAllowedPath(
  pathname = "",
  search = "",
) {
  const path = String(pathname || "");
  if (!path) return false;

  const allowedAuth = ["/login", "/signup", "/auth"];
  if (allowedAuth.some((p) => path === p || path.startsWith(`${p}/`))) {
    return true;
  }

  // Checkout must not be interrupted by monthly/3-month stack-choose.
  if (
    path === "/payment" ||
    path.startsWith("/payment/") ||
    path === "/cancel" ||
    path.startsWith("/cancel/")
  ) {
    return true;
  }

  const onSuccess = path === "/success" || path.startsWith("/success/");
  if (onSuccess) {
    // After user has entered the wizard, block returning to /success
    const step = getStackChooseWizardStep();
    const sel = loadStackChooseSelections();
    if (step || sel) return false;
    return true;
  }

  // Bare content routes (missing from=stack-choose) are never allowed
  if (isStackChooseContentPath(path)) {
    try {
      const params = new URLSearchParams(search || "");
      if (params.get("from") !== "stack-choose") return false;
    } catch {
      return false;
    }
  } else if (!isStackChooseWizardLocation(pathname, search)) {
    return false;
  }

  // Must match the incomplete resume step (devices stay on devices, etc.)
  const resume =
    getStackChooseResumePath() || getSacredStackOnboardingEntryPath();
  const current = normalizeStackChooseHref(
    getLocationHref(pathname, search),
  );
  const target = normalizeStackChooseHref(resume);
  return current === target;
}

/**
 * Where a locked user must go right now (resume incomplete step, else courses).
 */
export function getSacredStackLockTarget() {
  return (
    getStackChooseResumePath() ||
    getSacredStackOnboardingEntryPath() ||
    "/courses?from=stack-choose"
  );
}

/**
 * Call before imperative navigate() (navbar, etc.).
 * If closed flow is active and destination is outside the wizard step,
 * redirects to the resume step and returns true (caller should abort).
 */
export function blockSacredStackNavIfNeeded(navigate, to) {
  if (typeof navigate !== "function") return false;
  // Only when closed-flow mark is set (monthly/3-month). Yearly stack-choose stays free.
  if (!isSacredStackClosedFlowMarked()) {
    return false;
  }

  let pathname = "";
  let search = "";
  try {
    if (typeof to === "string") {
      const url = new URL(to, "http://local.invalid");
      pathname = url.pathname;
      search = url.search;
    } else if (to && typeof to === "object") {
      pathname = to.pathname || "";
      search =
        typeof to.search === "string"
          ? to.search
          : to.search
            ? `?${String(to.search)}`
            : "";
    }
  } catch {
    return false;
  }

  if (isSacredStackOnboardingAllowedPath(pathname, search)) {
    return false;
  }

  if (!getStackChooseWizardStep() && !loadStackChooseSelections()) {
    setStackChooseWizardStep("courses");
  }
  navigate(getSacredStackLockTarget(), { replace: true });
  return true;
}

/** Full URL path+search for the current page (for history trap). */
export function getLocationHref(pathname = "", search = "") {
  const path = String(pathname || "/") || "/";
  const q = String(search || "");
  return `${path}${q}`;
}

/**
 * Navigate opts for stack-choose Continues during monthly/3-month closed flow.
 * Uses replace so browser Back/Forward cannot walk off the wizard.
 */
export function getStackChooseNavigateOpts(plan) {
  if (
    isSacredStackClosedFlowMarked() ||
    isSacredStackOnboardingPlan(plan)
  ) {
    return { replace: true };
  }
  return {};
}

/**
 * Exit stack onboarding / stack-choose wizard to the dashboard.
 * Cleared selections so the user is not trapped forward-only.
 * Sacred monthly/3-month users without a stack are blocked by the lock guard.
 */
export async function exitStackOnboarding(navigate, { replace = true } = {}) {
  try {
    sessionStorage.removeItem(BLOCK_BACK_AFTER_STACK_BUILD_KEY);
  } catch {
    /* ignore */
  }
  clearStackChooseProgress();
  clearSacredStackClosedFlow();
  clearStackChooseSession();

  // Prevent success/guard from sending the user back to previewStack loop
  try {
    localStorage.removeItem("stack");
  } catch {
    /* ignore */
  }

  const uid = localStorage.getItem("uid");
  if (uid) {
    try {
      await setDoc(
        doc(firestore, "users", uid),
        {
          stackOnboardingSkipped: true,
          stackOnboardingSkippedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      console.error("exitStackOnboarding: mark skipped failed", err);
    }
  }

  if (typeof navigate === "function") {
    navigate("/userDashboard", { replace });
  }
}
