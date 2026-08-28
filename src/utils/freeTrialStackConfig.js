/**
 * Loads admin-editable free trial stack from Firestore.
 * Doc: platformSettings/freeTrialStack
 * Falls back to hardcoded defaults in freeTrialContent.js when missing.
 */

import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../firebase";

export const FREE_TRIAL_STACK_COLLECTION = "platformSettings";
export const FREE_TRIAL_STACK_DOC_ID = "freeTrialStack";

let cachedConfig = null;
let loadPromise = null;
const listeners = new Set();

function pickList(arr) {
  return (Array.isArray(arr) ? arr : [])
    .map((item) => {
      if (typeof item === "string") {
        return { id: "", title: item.trim() };
      }
      return {
        id: item?.id != null ? String(item.id) : "",
        title: String(item?.title || item?.name || item?.text || "").trim(),
      };
    })
    .filter((x) => x.title || x.id);
}

export function normalizeFreeTrialStackConfig(data = {}) {
  const expertise =
    data.expertiseCourse != null && String(data.expertiseCourse).trim() !== ""
      ? String(data.expertiseCourse).trim()
      : null;
  const expand = Array.isArray(data.expandCourseList)
    ? data.expandCourseList
        .map((x) => ({
          id: x?.id != null ? String(x.id) : "",
          text: String(x?.text || x?.title || "").trim(),
        }))
        .filter((x) => x.text || x.id)
    : expertise
      ? [{ id: "", text: expertise }]
      : [];

  return {
    stackName: String(data.stackName || "BMEssentia starter stack").trim(),
    duration: Number(data.duration) > 0 ? Number(data.duration) : 7,
    courses: pickList(data.courses),
    devices: pickList(data.devices),
    bmessentials: pickList(data.bmessentials),
    bmessence: pickList(data.bmessence),
    expertiseCourse: expertise,
    expandCourseList: expand,
  };
}

export function getCachedFreeTrialStackConfig() {
  return cachedConfig;
}

export function subscribeFreeTrialStackConfig(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(config) {
  listeners.forEach((fn) => {
    try {
      fn(config);
    } catch (_) {}
  });
}

/**
 * Fetch free-trial stack config once (shared promise).
 * @returns {Promise<object|null>} normalized config or null if missing/error
 */
export async function loadFreeTrialStackConfig({ force = false } = {}) {
  if (cachedConfig && !force) return cachedConfig;
  if (loadPromise && !force) return loadPromise;

  loadPromise = (async () => {
    try {
      const snap = await getDoc(
        doc(firestore, FREE_TRIAL_STACK_COLLECTION, FREE_TRIAL_STACK_DOC_ID),
      );
      if (!snap.exists()) {
        cachedConfig = null;
        notify(null);
        return null;
      }
      const normalized = normalizeFreeTrialStackConfig(snap.data());
      // Require at least courses or devices to treat as valid admin config
      if (
        !normalized.courses.length &&
        !normalized.devices.length &&
        !normalized.bmessentials.length &&
        !normalized.bmessence.length
      ) {
        cachedConfig = null;
        notify(null);
        return null;
      }
      cachedConfig = normalized;
      notify(cachedConfig);
      return cachedConfig;
    } catch (err) {
      console.error("loadFreeTrialStackConfig:", err);
      cachedConfig = null;
      notify(null);
      return null;
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

export function getFreeTrialCourseTitles(fallback = []) {
  const cfg = cachedConfig;
  if (cfg?.courses?.length) {
    return cfg.courses.map((c) => c.title).filter(Boolean);
  }
  return [...fallback];
}

export function getFreeTrialCourseIds(fallback = []) {
  const cfg = cachedConfig;
  if (cfg?.courses?.length) {
    const ids = cfg.courses.map((c) => c.id).filter(Boolean);
    if (ids.length) return ids;
  }
  return [...fallback];
}

export function getFreeTrialDeviceTitles(fallback = []) {
  const cfg = cachedConfig;
  if (cfg?.devices?.length) {
    return cfg.devices.map((d) => d.title).filter(Boolean);
  }
  return [...fallback];
}

export function getFreeTrialBmessentialTitles(fallback = []) {
  const cfg = cachedConfig;
  if (cfg?.bmessentials?.length) {
    return cfg.bmessentials.map((m) => m.title).filter(Boolean);
  }
  return [...fallback];
}

export function getFreeTrialBmessentialIds(fallback = []) {
  const cfg = cachedConfig;
  if (cfg?.bmessentials?.length) {
    const ids = cfg.bmessentials.map((m) => m.id).filter(Boolean);
    if (ids.length) return ids;
  }
  return [...fallback];
}

export function getFreeTrialBmessenceTitles(fallback = []) {
  const cfg = cachedConfig;
  if (cfg?.bmessence?.length) {
    return cfg.bmessence.map((m) => m.title).filter(Boolean);
  }
  return [...fallback];
}

export function getFreeTrialBmessenceIds(fallback = []) {
  const cfg = cachedConfig;
  if (cfg?.bmessence?.length) {
    const ids = cfg.bmessence.map((m) => m.id).filter(Boolean);
    if (ids.length) return ids;
  }
  return [...fallback];
}

export function getFreeTrialExpertiseCourse(fallback = null) {
  const cfg = cachedConfig;
  if (cfg?.expertiseCourse) return cfg.expertiseCourse;
  return fallback;
}

export function getFreeTrialExpandCourseList(fallback = []) {
  const cfg = cachedConfig;
  if (cfg?.expandCourseList?.length) return [...cfg.expandCourseList];
  return [...fallback];
}
