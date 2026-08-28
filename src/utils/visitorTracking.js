import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  arrayUnion,
  increment,
  serverTimestamp,
  runTransaction,
} from "firebase/firestore";
import { firestore } from "../firebase";
import {
  captureAcquisitionFromUrl,
  getStoredAcquisition,
} from "./acquisitionChannels";
import {
  captureReferralFromUrl,
  getStoredReferrerId,
} from "./referralSystem";

export const VISITOR_ID_KEY = "bm_visitor_id";
export const VISITOR_TRACKING_STOPPED_KEY = "bm_visitor_tracking_stopped";
const COLLECTION_NAME = "userVisited";

const LANDING_ROOT_SELECTOR =
  ".new_home_page, .newhome-footer, .navbarMain, .new_home_navbar_spacer, .navbarHome, .nabarHomeMain";

const INTERACTIVE_SELECTOR = [
  "button",
  "a",
  '[role="button"]',
  'input[type="submit"]',
  'input[type="button"]',
  "label",
  '[tabindex="0"]',
  ".btn",
  ".btn-primary",
  ".primary-btn",
  ".cta",
  ".new-first__cta",
  ".newhome-footer__link",
  ".choose-option-card",
  ".choose-option-yearly-card",
  ".bmeExp__cta",
  ".payment-slider-nav",
  ".payment-slider-button button",
  ".learning-illustrate__nav",
  ".demo-call-modal__overlay",
  ".demo-call-modal__container",
  ".congratsCrossIcon",
].join(", ");

function generateVisitorId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `visitor_${crypto.randomUUID()}`;
  }
  return `visitor_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

export function isUserAuthenticated() {
  return !!(
    localStorage.getItem("uid") ||
    localStorage.getItem("isStudent") === "true"
  );
}

export function isLandingPagePath() {
  const path = window.location.pathname;
  return path === "/" || path === "/new";
}

export function isAnonymousVisitor() {
  return !isUserAuthenticated();
}

export function shouldTrackVisitor() {
  return !isUserAuthenticated() && isLandingPagePath();
}

export function getOrCreateVisitorId() {
  let visitorId = localStorage.getItem(VISITOR_ID_KEY);
  if (!visitorId) {
    visitorId = generateVisitorId();
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }
  return visitorId;
}

export function getVisitorDocRef(visitorId) {
  return doc(firestore, COLLECTION_NAME, visitorId);
}

function channelSummaryKey(channel) {
  return String(channel || "unknown")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 40);
}

async function bumpLandingSummary(patch) {
  try {
    await setDoc(
      doc(firestore, "tasteAnalytics", "summary"),
      {
        ...patch,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error("Failed to bump landing summary:", err);
  }
}

/**
 * Count a unique anonymous visitor once into tasteAnalytics/summary.landingVisits.
 * Safe against races between homepage init and taste funnel (both may create userVisited).
 */
export async function recordFirstVisitInSummary(
  visitorId,
  { acquisitionChannel = null, referralUid = null } = {}
) {
  if (!visitorId) return;
  const visitorRef = getVisitorDocRef(visitorId);
  const aggRef = doc(firestore, "tasteAnalytics", "summary");

  try {
    await runTransaction(firestore, async (tx) => {
      const snap = await tx.get(visitorRef);
      const aggSnap = await tx.get(aggRef);
      if (snap.exists() && snap.data()?.landingVisitCounted === true) {
        return;
      }

      tx.set(
        visitorRef,
        {
          visitorId,
          userVisited: true,
          landingVisitCounted: true,
        },
        { merge: true }
      );

      const summaryPatch = {
        landingVisits: increment(1),
        updatedAt: serverTimestamp(),
      };
      if (acquisitionChannel) {
        summaryPatch[`visitsByChannel.${channelSummaryKey(acquisitionChannel)}`] =
          increment(1);
      } else if (referralUid) {
        summaryPatch["visitsByChannel.Referral"] = increment(1);
      } else {
        summaryPatch["visitsByChannel.Direct"] = increment(1);
      }
      // Keep existing summary fields when merging (aggSnap ensures transaction read-before-write)
      void aggSnap;
      tx.set(aggRef, summaryPatch, { merge: true });
    });
  } catch (err) {
    console.error("Failed to record first visit in summary:", err);
  }
}

export async function initVisitorSession() {
  if (!isAnonymousVisitor()) return null;

  const visitorId = getOrCreateVisitorId();
  const docRef = getVisitorDocRef(visitorId);

  try {
    const captured = await captureAcquisitionFromUrl(firestore);
    const stored = getStoredAcquisition();
    const acquisitionChannel = captured?.channel || stored.channel || null;
    const acquisitionParam = captured?.param || stored.param || null;
    const referralUid = captureReferralFromUrl() || getStoredReferrerId();

    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, {
        visitorId,
        userVisited: true,
        firstVisitAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
        landingPath: window.location.pathname,
        landingSearch: window.location.search || null,
        referrer: document.referrer || null,
        userAgent: navigator.userAgent,
        clickCount: 0,
        clicks: [],
        converted: false,
        userId: null,
        acquisitionChannel,
        acquisitionParam,
        referralUid: referralUid || null,
        acquisitionCapturedAt: acquisitionChannel
          ? serverTimestamp()
          : null,
      });
      await recordFirstVisitInSummary(visitorId, {
        acquisitionChannel,
        referralUid,
      });
    } else {
      const updates = { lastSeenAt: serverTimestamp() };
      if (acquisitionChannel && !snap.data().acquisitionChannel) {
        updates.acquisitionChannel = acquisitionChannel;
        updates.acquisitionParam = acquisitionParam;
        updates.acquisitionCapturedAt = serverTimestamp();
        updates.landingSearch = window.location.search || null;
      }
      if (referralUid && !snap.data().referralUid) {
        updates.referralUid = referralUid;
      }
      await updateDoc(docRef, updates);

      // Race: taste may have created the doc milliseconds earlier without counting yet
      if (!snap.data()?.landingVisitCounted) {
        const firstMs = toMillis(snap.data()?.firstVisitAt);
        if (!firstMs || Date.now() - firstMs < 120000) {
          await recordFirstVisitInSummary(visitorId, {
            acquisitionChannel:
              acquisitionChannel || snap.data()?.acquisitionChannel || null,
            referralUid: referralUid || snap.data()?.referralUid || null,
          });
        } else {
          // Legacy visitor from before live landing summary — mark only, do not inflate
          await setDoc(
            docRef,
            { landingVisitCounted: true },
            { merge: true }
          );
        }
      }
    }
  } catch (err) {
    console.error("Failed to init visitor session:", err);
  }

  return visitorId;
}

function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (typeof value.seconds === "number") return value.seconds * 1000;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getElementClassName(el) {
  if (!el?.className) return "";
  return typeof el.className === "string"
    ? el.className
    : el.className.baseVal || "";
}

function hasPointerCursor(el) {
  try {
    return window.getComputedStyle(el).cursor === "pointer";
  } catch {
    return false;
  }
}

function isInteractiveElement(el) {
  if (!el || el === document.body || el === document.documentElement) {
    return false;
  }

  if (el.matches?.(INTERACTIVE_SELECTOR)) return true;

  const className = getElementClassName(el);
  if (
    /card|cta|button|link|click|nav|pill|action|slider-nav|modal/i.test(
      className
    ) &&
    hasPointerCursor(el)
  ) {
    return true;
  }

  return hasPointerCursor(el);
}

function isWithinLandingPage(target) {
  return !!target?.closest?.(LANDING_ROOT_SELECTOR);
}

function getClickableElement(target) {
  let el = target;
  let fallback = null;

  while (el && el !== document.body) {
    if (isInteractiveElement(el)) {
      return el;
    }

    const className = getElementClassName(el);
    if (
      !fallback &&
      (className.includes("choose-option-card") ||
        className.includes("choose-option-yearly-card") ||
        el.tagName === "BUTTON" ||
        el.tagName === "A")
    ) {
      fallback = el;
    }

    el = el.parentElement;
  }

  return fallback;
}

function getSectionLabel(el) {
  let node = el;
  while (node && node !== document.body) {
    if (node.id) return node.id;
    if (node.dataset?.section) return node.dataset.section;
    const className = getElementClassName(node);
    if (className) {
      const sectionClass = className
        .split(/\s+/)
        .find((c) =>
          /section|first|second|third|fourth|fifth|six|footer|hero|choose-option|payment|navbar/i.test(
            c
          )
        );
      if (sectionClass) return sectionClass;
    }
    node = node.parentElement;
  }
  return "landing-page";
}

function getElementLabel(el) {
  const aria = el.getAttribute("aria-label");
  if (aria?.trim()) return aria.trim().slice(0, 120);

  const dataLabel = el.getAttribute("data-track-label");
  if (dataLabel?.trim()) return dataLabel.trim().slice(0, 120);

  const title = el.getAttribute("title");
  if (title?.trim()) return title.trim().slice(0, 120);

  if (el.tagName === "A") {
    const href = el.getAttribute("href");
    const text = el.textContent?.trim().replace(/\s+/g, " ");
    if (text && href) return `${text} (${href})`;
    if (text) return text.slice(0, 120);
    if (href) return href;
  }

  if (el.tagName === "IMG") {
    const alt = el.getAttribute("alt");
    if (alt?.trim()) return `Image: ${alt.trim().slice(0, 100)}`;
  }

  const text = el.textContent?.trim().replace(/\s+/g, " ");
  if (text) return text.slice(0, 120);

  const className = getElementClassName(el);
  if (className) return className.split(/\s+/)[0];

  return el.tagName.toLowerCase();
}

export function buildClickPayload(event) {
  if (!isWithinLandingPage(event.target)) return null;

  const el = getClickableElement(event.target);
  if (!el) return null;

  return {
    buttonLabel: getElementLabel(el),
    elementType: el.tagName.toLowerCase(),
    href: el.getAttribute("href") || null,
    section: getSectionLabel(el),
    className: getElementClassName(el).slice(0, 80) || null,
    clickedAt: new Date().toISOString(),
  };
}

export async function trackLandingClick(clickPayload) {
  if (!shouldTrackVisitor() || !clickPayload) return;

  const visitorId = getOrCreateVisitorId();
  const docRef = getVisitorDocRef(visitorId);

  try {
    await setDoc(
      docRef,
      {
        visitorId,
        userVisited: true,
        lastSeenAt: serverTimestamp(),
        clickCount: increment(1),
        clicks: arrayUnion(clickPayload),
      },
      { merge: true }
    );
    await bumpLandingSummary({ landingClicks: increment(1) });
  } catch (err) {
    try {
      await initVisitorSession();
      await setDoc(
        docRef,
        {
          visitorId,
          userVisited: true,
          lastSeenAt: serverTimestamp(),
          clickCount: increment(1),
          clicks: arrayUnion(clickPayload),
        },
        { merge: true }
      );
      await bumpLandingSummary({ landingClicks: increment(1) });
    } catch (retryErr) {
      console.error("Failed to track landing click:", retryErr);
    }
  }
}

export async function markVisitorAuthenticated(userId) {
  const visitorId = localStorage.getItem(VISITOR_ID_KEY);
  const { channel, param } = getStoredAcquisition();

  if (visitorId) {
    try {
      const visitorRef = getVisitorDocRef(visitorId);
      const visitorSnap = await getDoc(visitorRef);
      const wasConverted = visitorSnap.exists() && visitorSnap.data()?.converted === true;

      await setDoc(
        visitorRef,
        {
          converted: true,
          userId: userId || null,
          convertedAt: serverTimestamp(),
          trackingStoppedAt: serverTimestamp(),
        },
        { merge: true }
      );

      if (!wasConverted) {
        await bumpLandingSummary({ landingConversions: increment(1) });
      }
    } catch (err) {
      console.error("Failed to mark visitor authenticated:", err);
    }
  }

  if (userId && channel) {
    try {
      const userRef = doc(firestore, "users", userId);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) return;
      await setDoc(
        userRef,
        {
          acquisitionChannel: channel,
          acquisitionParam: param || null,
          acquisition_source: channel,
        },
        { merge: true }
      );
    } catch (err) {
      console.error("Failed to save user acquisition channel:", err);
    }
  }
}

export function resetVisitorTrackingForLogout() {
  localStorage.removeItem(VISITOR_TRACKING_STOPPED_KEY);
  localStorage.removeItem(VISITOR_ID_KEY);
}
