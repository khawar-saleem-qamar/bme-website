import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  increment,
  serverTimestamp,
  query,
  orderBy,
} from "firebase/firestore";
import { firestore } from "../firebase";
import {
  getOrCreateVisitorId,
  isUserAuthenticated,
  recordFirstVisitInSummary,
} from "./visitorTracking";
import {
  getCourseDisplayTitle,
  getCourseNameCandidates,
  courseDocMatchesTitleList,
} from "./courseTitles";
import { reportTasteStarted } from "./companyReports";

/** localStorage keys */
export const TASTE_MENU_DONE_KEY = "bme_taste_menu_done";
export const TASTE_ACTIVE_KEY = "bme_taste_active";
export const TASTE_RESUME_URL_KEY = "bme_taste_resume_url";
export const TASTE_PROGRESS_KEY = "bme_taste_progress";
export const TASTE_PICKED_TYPE_KEY = "bme_taste_picked_type";
export const TASTE_FREE_DONE_KEY = "bme_taste_free_done";
/** Guest lesson/section scroll progress (taste menu, not logged in) */
export const TASTE_GUEST_PROGRESS_KEY = "bme_taste_guest_progress";

/** Fixed taste content — identical for every visitor */
export const TASTE_CONFIG = {
  device: {
    type: "device",
    matchNames: [
      "MAGNETIC RESONANCE IMAGING",
      "MRI",
      "MAGNETIC RESONANCE IMAGING (MRI)",
    ],
    collection: "products",
    /**
     * First 6 MRI sections open during taste (AUG21 client Comment #2).
     * Entry stays Importance (same hero image) — do not change that look.
     */
    freeSections: [
      "Importance",
      "Operations",
      "Applications",
      "Features",
      "Physics",
      "Overview",
    ],
    /** Land directly in Importance with first illustration auto-opened */
    entrySection: "importance",
    autoOpenFirstIllustration: true,
    /**
     * Which gallery image opens in the dialog on taste entry (0-based).
     * PDF: "Magnetic Resonance Imaging (MRI)" title illustration
     * (patient in bore + technologist at workstation).
     * Kept unchanged for taste entry look.
     */
    entryImageIndex: 9,
    /**
     * All MRI gallery images open during taste (AUG21).
     * entryImageIndex still controls which one auto-opens on land.
     */
    unlockAllImages: true,
    unlockedImageIndices: [],
    unlockedImageCount: 0,
    /** Unique images opened + dialog-description scrolled required per Soft */
    softImageBatchSize: 5,
    /** Soft wall every N section Next presses (AUG21) */
    softNextBatchSize: 2,
  },
  course: {
    type: "course",
    matchTitles: ["Medical Imaging Physics"],
    collection: "courses",
    /** Chapters 1 + 2 fully open during taste (AUG21) */
    entryChapterNo: 1,
    entryLessonNo: 1,
    unlockedChapterNos: [1, 2],
    /** All illustrations in unlocked chapters available during taste */
    unlockAllChapterIllustrations: true,
    autoOpenFirstIllustration: true,
    /**
     * Hardcoded auto-open illustration text (exact dialog copy).
     * Find this image in chapter illustrations and open it with its description.
     */
    entryImageExactDescription:
      "Three machines. Three completely different ways of seeing inside a living human being.",
    entryImageMatchHints: [
      "Three machines. Three completely different ways of seeing inside a living human being.",
      "Three completely different ways of seeing inside a living human being",
      "Three machines",
      "Types of Medical Imaging Modalities",
    ],
    entryImageIndex: 0,
    /** Unique images opened + dialog-description scrolled required per Soft */
    softImageBatchSize: 5,
    /** Soft wall every N lesson Next presses (AUG21) */
    softNextBatchSize: 2,
  },
  guide: {
    type: "guide",
    collection: "bmessence_module",
    /** Exact Firestore doc id for Guide 8 */
    moduleId: "xiy8Ksc76axhylBOzYlU",
    matchTitles: [
      "Career Architecture Series, Guide 8 — From Student to Hired: The Exact 6-Month Path to Landing Your First BME Role",
      "From Student to Hired",
      "Guide 8",
    ],
    guideNumber: 8,
    seriesHint: "career architecture",
    /** First 7 pages scrollable; cannot go past page 7 */
    freePages: 7,
    wallPage: 8,
    /** Soft account dialog after this many minutes in the guide */
    softDialogMinutes: 10,
    /** Hard account wall after this many minutes in the guide */
    hardDialogMinutes: 30,
  },
};

/**
 * Counted soft dialogs before the hard wall.
 * Softs 1–4 dismissible; 5th counted attempt → hard wall (AUG21: hard after 4 softs).
 * Counted: allowed image-dialog scroll Softs, batched Next, allowed tabs.
 * Not counted: navbar/header Softs, locked tabs, locked images.
 */
export const TASTE_SOFT_PROMPT_LIMIT = 4;

const DEVICE_IMAGE_PICK_KEY = "bme_taste_device_image_indices";

export const TASTE_CARD_COPY = {
  device: {
    number: "1",
    title: "A Device",
    description: "Take one medical device apart to real engineering depth.",
    button: "Start now",
  },
  course: {
    number: "2",
    title: "A Course",
    description: "Sit inside one chapter and see how it all connects.",
    button: "Explore a Course",
  },
  guide: {
    number: "3",
    title: "A Career Guide",
    description: "Read what your degree never told you about the job.",
    button: "Explore a Guide",
  },
};

function normalize(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function hasCompletedTasteMenu() {
  return localStorage.getItem(TASTE_MENU_DONE_KEY) === "true";
}

/** True for anonymous visitors currently in (or after starting) a taste session */
export function isTasteNavLocked() {
  if (isUserAuthenticated()) return false;
  try {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("taste");
      if (q === "device" || q === "course" || q === "guide") return true;
    }
  } catch {
    /* ignore */
  }
  return !!getActiveTasteType() || hasCompletedTasteMenu();
}

export function getActiveTasteType() {
  return localStorage.getItem(TASTE_ACTIVE_KEY) || null;
}

export function getTasteResumeUrl() {
  return localStorage.getItem(TASTE_RESUME_URL_KEY) || null;
}

export function getPickedTasteType() {
  return localStorage.getItem(TASTE_PICKED_TYPE_KEY) || null;
}

export function isInTasteMode(type) {
  if (isUserAuthenticated()) return false;
  let urlTaste = null;
  try {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("taste");
      if (q === "device" || q === "course" || q === "guide") urlTaste = q;
    }
  } catch {
    /* ignore */
  }
  const active = getActiveTasteType() || urlTaste;
  if (!active) return false;
  if (type) return active === type;
  return true;
}

export function getTasteProgress() {
  try {
    const raw = localStorage.getItem(TASTE_PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function setTasteProgress(patch) {
  const next = { ...getTasteProgress(), ...patch, updatedAt: Date.now() };
  localStorage.setItem(TASTE_PROGRESS_KEY, JSON.stringify(next));
  return next;
}

/**
 * Mark tasting menu as consumed and lock visitor into one taste path.
 * Menu will not show again on reload / back.
 */
export function commitTastePick(type, resumeUrl) {
  localStorage.setItem(TASTE_MENU_DONE_KEY, "true");
  localStorage.setItem(TASTE_ACTIVE_KEY, type);
  localStorage.setItem(TASTE_PICKED_TYPE_KEY, type);
  localStorage.removeItem(TASTE_FREE_DONE_KEY);
  if (resumeUrl) {
    localStorage.setItem(TASTE_RESUME_URL_KEY, resumeUrl);
  }
  setTasteProgress({ type, startedAt: Date.now(), depth: "start" });
}

export function updateTasteResumeUrl(url) {
  if (url) localStorage.setItem(TASTE_RESUME_URL_KEY, url);
}

/** Mark that the visitor finished all free taste units → hard account wall from here */
export function markTasteFreeComplete() {
  localStorage.setItem(TASTE_FREE_DONE_KEY, "true");
  setTasteProgress({ freeComplete: true, freeCompleteAt: Date.now() });
}

/** Hard wall locked taste — Back from signup must not restore free tasting */
export const TASTE_HARD_LOCKED_KEY = "bme_taste_hard_locked";

export function markTasteHardLocked() {
  try {
    localStorage.setItem(TASTE_HARD_LOCKED_KEY, "true");
    markTasteFreeComplete();
    localStorage.removeItem(TASTE_RESUME_URL_KEY);
    sessionStorage.removeItem("bme_taste_return");
  } catch {
    /* ignore */
  }
}

export function isTasteHardLocked() {
  try {
    return localStorage.getItem(TASTE_HARD_LOCKED_KEY) === "true";
  } catch {
    return false;
  }
}

export function clearTasteHardLock() {
  try {
    localStorage.removeItem(TASTE_HARD_LOCKED_KEY);
  } catch {
    /* ignore */
  }
}

export function hasFinishedTasteFreeContent() {
  return (
    localStorage.getItem(TASTE_FREE_DONE_KEY) === "true" || isTasteHardLocked()
  );
}

export function clearTasteSession() {
  localStorage.removeItem(TASTE_MENU_DONE_KEY);
  localStorage.removeItem(TASTE_ACTIVE_KEY);
  localStorage.removeItem(TASTE_RESUME_URL_KEY);
  localStorage.removeItem(TASTE_PROGRESS_KEY);
  localStorage.removeItem(TASTE_PICKED_TYPE_KEY);
  localStorage.removeItem(TASTE_FREE_DONE_KEY);
  localStorage.removeItem(TASTE_HARD_LOCKED_KEY);
  localStorage.removeItem(TASTE_GUEST_PROGRESS_KEY);
  localStorage.removeItem("bme_taste_dashboard_tracked");
  try {
    sessionStorage.removeItem("bme_taste_pending_nav");
    sessionStorage.removeItem("bme_taste_return");
  } catch {
    /* ignore */
  }
}

/**
 * Cold-visitor gate for CTAs / dashboard / profile / etc.
 * Not tasted yet → tasting menu. Already tasted → signup (skip /auth).
 * Login + legal never use this helper.
 */
export function getTasteEntryPath() {
  if (isUserAuthenticated()) return null;
  if (hasUsedTasteOnce()) {
    return "/signup?from=taste";
  }
  return "/taste";
}

export function getTasteSoftPromptCount() {
  return Number(getTasteProgress().softPromptCount || 0);
}

/**
 * Decide soft vs hard for a taste prompt.
 * Soft: free-unit Next / allowed tab / counted image-scroll (dismissible).
 * Hard: last free unit exhausted (forceHard) or after soft limit / free-complete.
 * Navbar + locked taps (count=false) show soft without incrementing.
 * @param {{ count?: boolean, forceHard?: boolean }} opts
 */
export function resolveTastePromptGate({ count = true, forceHard = false } = {}) {
  if (forceHard || hasFinishedTasteFreeContent() || isTasteHardLocked()) {
    markTasteHardLocked();
    return "hard";
  }
  if (!count) {
    return "soft";
  }
  const next = getTasteSoftPromptCount() + 1;
  setTasteProgress({ softPromptCount: next });
  // Softs 1–4; next counted attempt → hard wall
  if (next > TASTE_SOFT_PROMPT_LIMIT) {
    markTasteHardLocked();
    return "hard";
  }
  return "soft";
}

/** Record an unlocked device image open; returns how many unique images opened. */
export function recordTasteDeviceImageOpen(index) {
  const prev = getTasteProgress().deviceImagesOpened || [];
  const set = new Set(prev.map(Number));
  set.add(Number(index));
  const arr = [...set];
  setTasteProgress({ deviceImagesOpened: arr });
  return arr.length;
}

/**
 * Device Soft: open image + scroll its dialog description (right text).
 * Soft fires on the scroll of every 5th unique image (5th, 10th, …).
 * Page scroll does NOT count.
 */
export function recordTasteDeviceImageDialogScroll(index) {
  if (!isDeviceTasteSessionActive()) return false;
  if (!Number.isInteger(Number(index)) || Number(index) < 0) return false;

  recordTasteDeviceImageOpen(index);
  const progress = getTasteProgress();
  const prev = progress.deviceImagesScrolled || [];
  const set = new Set(prev.map(Number));
  const idx = Number(index);
  if (set.has(idx)) return false; // already counted this image's dialog scroll
  set.add(idx);
  const scrolled = [...set];
  setTasteProgress({ deviceImagesScrolled: scrolled });

  const batch = Number(TASTE_CONFIG.device.softImageBatchSize || 5);
  const batchesEarned = Math.floor(scrolled.length / batch);
  const batchesFired = Number(progress.deviceImageSoftBatches || 0);
  if (batchesEarned <= batchesFired) return false;

  setTasteProgress({ deviceImageSoftBatches: batchesFired + 1 });
  window.dispatchEvent(
    new CustomEvent("bme-taste-unit", {
      detail: {
        depth: `device_image_dialog_scroll_${(batchesFired + 1) * batch}`,
        count: true,
        variant: "device_image_dialog",
      },
    }),
  );
  return true;
}

/** @deprecated Prefer recordTasteDeviceImageDialogScroll — page scroll no longer Softs */
export function maybeFireDeviceScrollDialog() {
  return false;
}

/** Record course taste illustration open (unique indices). */
export function recordTasteCourseImageOpen(index) {
  const prev = getTasteProgress().courseImagesOpened || [];
  const set = new Set(prev.map(Number));
  set.add(Number(index));
  const arr = [...set];
  setTasteProgress({ courseImagesOpened: arr });
  return arr.length;
}

/**
 * Course Soft: open image + scroll its dialog description.
 * Soft fires on the scroll of every 5th unique image (5th, 10th, …).
 */
export function recordTasteCourseImageDialogScroll(index) {
  if (!isInTasteMode("course")) return false;
  if (!Number.isInteger(Number(index)) || Number(index) < 0) return false;

  recordTasteCourseImageOpen(index);
  const progress = getTasteProgress();
  const prev = progress.courseImagesScrolled || [];
  const set = new Set(prev.map(Number));
  const idx = Number(index);
  if (set.has(idx)) return false;
  set.add(idx);
  const scrolled = [...set];
  setTasteProgress({ courseImagesScrolled: scrolled });

  const batch = Number(TASTE_CONFIG.course.softImageBatchSize || 5);
  const batchesEarned = Math.floor(scrolled.length / batch);
  const batchesFired = Number(progress.courseImageSoftBatches || 0);
  if (batchesEarned <= batchesFired) return false;

  setTasteProgress({ courseImageSoftBatches: batchesFired + 1 });
  window.dispatchEvent(
    new CustomEvent("bme-taste-unit", {
      detail: {
        depth: `course_image_dialog_scroll_${(batchesFired + 1) * batch}`,
        count: true,
        variant: "course_image_dialog",
      },
    }),
  );
  return true;
}

/** @deprecated Prefer recordTasteCourseImageDialogScroll — page scroll no longer Softs */
export function maybeFireCourseScrollDialog() {
  return false;
}

/**
 * Taste MRI tab bar only: Importance before Operations; all other tabs unchanged.
 */
export function orderDeviceTopicsForTasteDisplay(topics = []) {
  const list = Array.isArray(topics) ? [...topics] : [];
  const iOps = list.findIndex((t) => normalize(t?.topic) === "operations");
  const iImp = list.findIndex((t) => normalize(t?.topic) === "importance");
  if (iOps === -1 || iImp === -1 || iImp < iOps) return list;
  const next = [...list];
  const tmp = next[iOps];
  next[iOps] = next[iImp];
  next[iImp] = tmp;
  return next;
}

export function getTasteAiPromptCount() {
  return Number(getTasteProgress().aiPromptCount || 0);
}

/**
 * AI during taste: 2 free generations (no Soft).
 * 3rd+ prompt → Soft that counts toward shared Soft→Hard counter.
 * Returns "allow" | "soft" | "hard".
 */
export function recordTasteAiPrompt() {
  const next = getTasteAiPromptCount() + 1;
  setTasteProgress({ aiPromptCount: next });
  if (next <= 2) {
    return "allow";
  }
  const gate = resolveTastePromptGate({ count: true, forceHard: false });
  window.dispatchEvent(
    new CustomEvent("bme-taste-ai-prompt", {
      detail: { promptNumber: next, hard: gate === "hard" },
    }),
  );
  return gate;
}

/** True after the visitor has used their one tasting menu pick */
export function hasUsedTasteOnce() {
  return hasCompletedTasteMenu() || !!getActiveTasteType() || !!getPickedTasteType();
}

export async function resolveTasteDevice() {
  const snap = await getDocs(collection(firestore, "products"));
  const matches = TASTE_CONFIG.device.matchNames.map(normalize);
  let found = null;
  snap.forEach((d) => {
    if (found) return;
    const data = d.data();
    if (data.isDeleted === true) return;
    const name = normalize(data.productName || data.name || data.title);
    if (matches.some((m) => name === m || name.includes(m) || m.includes(name))) {
      found = {
        id: d.id,
        title: data.productName || data.name || data.title || "Device",
        image: data.thumbnail || data.image || data.icon || "",
        design: data.design || "a",
        raw: data,
      };
    }
  });
  if (!found && snap.docs.length) {
    const d = snap.docs.find((x) => x.data().isDeleted !== true) || snap.docs[0];
    const data = d.data();
    found = {
      id: d.id,
      title: data.productName || data.name || "Device",
      image: data.thumbnail || data.image || "",
      design: data.design || "a",
      raw: data,
    };
  }
  return found;
}

export async function resolveTasteCourse() {
  const snap = await getDocs(collection(firestore, "courses"));
  const matches = TASTE_CONFIG.course.matchTitles || [];
  let found = null;
  snap.forEach((d) => {
    if (found) return;
    const data = d.data();
    if (data.isDeleted === true) return;
    // Survive panel renames via orderKey / previousTitles / title / course
    if (courseDocMatchesTitleList(data, matches)) {
      found = {
        id: d.id,
        title: getCourseDisplayTitle(data) || "Course",
        image: data.icon || data.thumbnail || data.image || "",
        design: data.design || "a",
        raw: data,
      };
    }
  });
  // Secondary pass: substring match on any known name (legacy)
  if (!found) {
    const normalizedMatches = matches.map(normalize);
    snap.forEach((d) => {
      if (found) return;
      const data = d.data();
      if (data.isDeleted === true) return;
      const names = getCourseNameCandidates(data).map(normalize);
      if (
        names.some((title) =>
          normalizedMatches.some(
            (m) => title === m || title.includes(m) || m.includes(title),
          ),
        )
      ) {
        found = {
          id: d.id,
          title: getCourseDisplayTitle(data) || "Course",
          image: data.icon || data.thumbnail || data.image || "",
          design: data.design || "a",
          raw: data,
        };
      }
    });
  }
  if (!found && snap.docs.length) {
    const d = snap.docs.find((x) => x.data().isDeleted !== true) || snap.docs[0];
    const data = d.data();
    found = {
      id: d.id,
      title: getCourseDisplayTitle(data) || "Course",
      image: data.icon || data.thumbnail || "",
      design: data.design || "a",
      raw: data,
    };
  }
  if (!found) return null;

  // Resolve Chapter 1 → Lesson 1 for deep entry
  try {
    const chaptersSnap = await getDocs(
      collection(firestore, "courses", found.id, "chapters"),
    );
    const chapters = chaptersSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.chapterNo || 0) - (b.chapterNo || 0));

    const targetChapterNo = TASTE_CONFIG.course.entryChapterNo || 1;
    const chapter =
      chapters.find((c) => Number(c.chapterNo) === targetChapterNo) ||
      chapters[0] ||
      null;

    if (chapter) {
      const lessonsSnap = await getDocs(
        collection(
          firestore,
          "courses",
          found.id,
          "chapters",
          chapter.id,
          "chapterTopics",
        ),
      );
      const lessons = lessonsSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.topicNumb || 0) - (b.topicNumb || 0));

      const targetLessonNo = TASTE_CONFIG.course.entryLessonNo || 1;
      const lesson =
        lessons.find((l) => Number(l.topicNumb) === targetLessonNo) ||
        lessons[0] ||
        null;

      found.chapterId = chapter.id;
      found.chapterNo = chapter.chapterNo;
      found.lessonId = lesson?.id || null;
      found.lessonNo = lesson?.topicNumb || null;
      found.illustrationCount = Array.isArray(chapter.topicImages)
        ? chapter.topicImages.length
        : 0;
    }
  } catch (err) {
    console.error("Failed to resolve taste course chapter/lesson:", err);
  }

  return found;
}

export async function resolveTasteGuide() {
  // Prefer exact configured module id
  const configuredId = TASTE_CONFIG.guide.moduleId;
  if (configuredId) {
    try {
      const direct = await getDoc(
        doc(firestore, "bmessence_module", configuredId),
      );
      if (direct.exists()) {
        const data = direct.data();
        return {
          id: direct.id,
          title: data.title || "Career Guide",
          image: data.thumbnailUrl || data.thumbnail || data.cover || "",
          order: data.order ?? data.index ?? 9999,
          raw: data,
        };
      }
    } catch (err) {
      console.error("Failed to load taste guide by id:", err);
    }
  }

  const snap = await getDocs(collection(firestore, "bmessence_module"));
  const matches = TASTE_CONFIG.guide.matchTitles.map(normalize);
  const guideNumber = TASTE_CONFIG.guide.guideNumber;
  const seriesHint = normalize(TASTE_CONFIG.guide.seriesHint || "");
  const modules = [];

  snap.forEach((d) => {
    const data = d.data();
    if (data.isDeleted === true) return;
    const isPdf = data.type === "pdf" || data.pdf || data.pdfUrl;
    if (!isPdf && !data.thumbnailUrl && !data.title) return;
    modules.push({
      id: d.id,
      title: data.title || "Career Guide",
      image: data.thumbnailUrl || data.thumbnail || data.cover || "",
      order: data.order ?? data.index ?? 9999,
      raw: data,
    });
  });
  modules.sort((a, b) => a.order - b.order);

  let found =
    modules.find((m) => {
      const t = normalize(m.title);
      const hasGuideNum =
        t.includes(`guide ${guideNumber}`) ||
        t.includes(`g.${guideNumber}`) ||
        t.includes(`g ${guideNumber}`);
      const hasSeries = !seriesHint || t.includes(seriesHint);
      const hasHired = t.includes("from student to hired");
      return (hasGuideNum && hasSeries) || hasHired;
    }) || null;

  if (!found) {
    found =
      modules.find((m) =>
        matches.some(
          (match) =>
            normalize(m.title) === match || normalize(m.title).includes(match),
        ),
      ) || null;
  }

  if (!found) found = modules[0] || null;
  return found;
}

export async function resolveAllTasteItems() {
  const [device, course, guide] = await Promise.all([
    resolveTasteDevice(),
    resolveTasteCourse(),
    resolveTasteGuide(),
  ]);
  return { device, course, guide };
}

/**
 * Deep-link URLs for taste entry:
 * - Device → MRI Importance + auto-open first illustration
 * - Course → Medical Imaging Physics Chapter 1 Lesson 1
 * - Guide → Career Architecture Guide 8 PDF
 */
export function buildTasteResumeUrl(type, item) {
  if (!item?.id) return "/taste";

  if (type === "device") {
    const design = item.design || "a";
    const section = TASTE_CONFIG.device.entrySection || "importance";
    const openImg = TASTE_CONFIG.device.autoOpenFirstIllustration
      ? "&openImage=1"
      : "";
    return `/device-details/${design}/${item.id}/${section}/device?taste=device${openImg}`;
  }

  if (type === "course") {
    if (item.chapterId && item.lessonId) {
      const design = item.design || "a";
      const openImg = TASTE_CONFIG.course.autoOpenFirstIllustration
        ? "&openImage=1"
        : "";
      return `/course-details/${design}/${item.id}/${item.chapterId}/${item.lessonId}?taste=course${openImg}`;
    }
    const safeTitle = encodeURIComponent(
      String(item.title || "course").replace(/\//g, "-"),
    );
    return `/course-intro/${item.id}/${safeTitle}?taste=course`;
  }

  if (type === "guide") {
    const id = item.id || TASTE_CONFIG.guide.moduleId;
    return `/bmessence-series?tab=pdf&moduleId=${id}&taste=guide`;
  }

  return "/taste";
}

/** Topic slug helpers for device taste gating */
export function getTasteDeviceFreeTopicSlugs() {
  return (TASTE_CONFIG.device.freeSections || []).map((s) =>
    normalize(s).replace(/\s+/g, ""),
  );
}

export function isTasteDeviceTopicFree(topic) {
  const slug = normalize(topic).replace(/\s+/g, "");
  // "alternative" maps from Alternatives in cards; applications stays applications
  return getTasteDeviceFreeTopicSlugs().includes(slug);
}

/** Next free MRI taste section in configured order, or { done: true } at the end */
export function getNextTasteDeviceTopic(currentTopic) {
  const free = getTasteDeviceFreeTopicSlugs();
  const slug = normalize(currentTopic).replace(/\s+/g, "");
  const idx = free.indexOf(slug);
  if (idx === -1) return { topic: free[0] || "importance" };
  if (idx >= free.length - 1) return { done: true };
  return { topic: free[idx + 1] };
}

/**
 * Which device gallery image indices are unlocked during taste.
 * unlockAllImages: every index. Else explicit unlockedImageIndices, else random N.
 */
export function getUnlockedDeviceImageIndices(totalCount = 0) {
  const count = Math.max(0, Number(totalCount) || 0);
  if (count === 0) return [];

  if (TASTE_CONFIG.device.unlockAllImages) {
    return Array.from({ length: count }, (_, i) => i);
  }

  const rawConfigured = Array.isArray(TASTE_CONFIG.device.unlockedImageIndices)
    ? TASTE_CONFIG.device.unlockedImageIndices.map((n) => Number(n))
    : [];

  // Keep only valid in-range indices from the explicit config
  const configured = rawConfigured.filter(
    (n) => Number.isInteger(n) && n >= 0 && n < count,
  );

  // If admin configured specific indices, ALWAYS use those (never fall back to
  // random — that was unlocking extra images when count was still loading).
  if (rawConfigured.length > 0) {
    return [...new Set(configured)].slice(
      0,
      TASTE_CONFIG.device.unlockedImageCount || 6,
    );
  }

  try {
    const raw = localStorage.getItem(DEVICE_IMAGE_PICK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n >= 0 && n < count);
        if (valid.length > 0) {
          return valid.slice(0, TASTE_CONFIG.device.unlockedImageCount || 6);
        }
      }
    }
  } catch {
    /* ignore */
  }

  const want = Math.min(TASTE_CONFIG.device.unlockedImageCount || 6, count);
  const pool = Array.from({ length: count }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, want).sort((a, b) => a - b);
  try {
    localStorage.setItem(DEVICE_IMAGE_PICK_KEY, JSON.stringify(picked));
  } catch {
    /* ignore */
  }
  return picked;
}

/** True when device taste is active via URL and/or localStorage */
export function isDeviceTasteSessionActive() {
  try {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("taste");
      if (q === "device") return true;
    }
  } catch {
    /* ignore */
  }
  return isInTasteMode("device");
}

export function isTasteDeviceImageUnlocked(index, totalCount) {
  // Only unlock-all when we are NOT in a device taste session
  if (!isDeviceTasteSessionActive()) return true;
  const unlocked = getUnlockedDeviceImageIndices(totalCount);
  // If config pointed at out-of-range indices and nothing valid remains,
  // keep everything locked rather than opening all.
  if (unlocked.length === 0) return false;
  return unlocked.includes(Number(index));
}

/**
 * Image index to auto-open in the dialog when starting a device taste.
 * Prefers TASTE_CONFIG.device.entryImageIndex when valid / unlocked.
 */
export function getFirstUnlockedDeviceImageIndex(totalCount) {
  const count = Math.max(0, Number(totalCount) || 0);
  const unlocked = getUnlockedDeviceImageIndices(count);
  const preferred = Number(TASTE_CONFIG.device.entryImageIndex);

  if (
    Number.isInteger(preferred) &&
    preferred >= 0 &&
    preferred < count &&
    (unlocked.length === 0 || unlocked.includes(preferred))
  ) {
    return preferred;
  }
  return unlocked.length ? unlocked[0] : 0;
}

/**
 * Image index to auto-open when starting a course taste.
 * Hardcoded target: illustration whose text is
 * "Three machines. Three completely different ways of seeing inside a living human being."
 * Same dialog behavior (image + description) — only which image is selected changes.
 */
export function getTasteCourseEntryImageIndex(totalCount, images = null) {
  const count = Math.max(0, Number(totalCount) || 0);
  if (count === 0) return 0;

  const stripHtml = (value) =>
    normalize(
      String(value || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"'),
    );

  const exact = stripHtml(
    TASTE_CONFIG.course.entryImageExactDescription ||
      "Three machines. Three completely different ways of seeing inside a living human being.",
  );
  const hints = [
    exact,
    ...((TASTE_CONFIG.course.entryImageMatchHints || []).map(stripHtml)),
  ].filter(Boolean);

  if (Array.isArray(images) && images.length && hints.length) {
    // 1) Exact / full-string match first
    for (let i = 0; i < images.length; i += 1) {
      const raw =
        typeof images[i] === "string"
          ? ""
          : images[i]?.description ||
            images[i]?.title ||
            images[i]?.name ||
            images[i]?.caption ||
            "";
      const desc = stripHtml(raw);
      if (!desc) continue;
      if (desc === exact || desc.includes(exact) || exact.includes(desc)) {
        return i;
      }
    }
    // 2) Hint fragments (Three machines / completely different ways / modalities)
    for (let i = 0; i < images.length; i += 1) {
      const raw =
        typeof images[i] === "string"
          ? ""
          : images[i]?.description ||
            images[i]?.title ||
            images[i]?.name ||
            images[i]?.caption ||
            "";
      const desc = stripHtml(raw);
      if (!desc) continue;
      if (hints.some((h) => h && (desc.includes(h) || h.includes(desc)))) {
        return i;
      }
    }
    // 3) Last resort: scan full image object JSON (covers odd field names / HTML blobs)
    for (let i = 0; i < images.length; i += 1) {
      if (typeof images[i] === "string") continue;
      const blob = stripHtml(JSON.stringify(images[i] || {}));
      if (
        blob.includes("three machines") &&
        blob.includes("completely different ways of seeing")
      ) {
        return i;
      }
      if (hints.some((h) => h && blob.includes(h))) {
        return i;
      }
    }
  }

  const preferred = Number(TASTE_CONFIG.course.entryImageIndex);
  if (Number.isInteger(preferred) && preferred >= 0 && preferred < count) {
    return preferred;
  }
  return 0;
}

/**
 * Resolve taste resume URL for the active pick (device/course/guide).
 * Used by About/Contact return-to-taste control.
 */
export function getActiveTasteResumeOrBuild() {
  try {
    const stored = localStorage.getItem(TASTE_RESUME_URL_KEY);
    if (stored) return stored;
  } catch {
    /* ignore */
  }
  const type = getActiveTasteType() || getPickedTasteType();
  if (!type) return "/taste";
  // Without a stored deep link, fall back to tasting entry (ids need resolve)
  return "/taste";
}

/** Pending navigation after Soft dismiss (taste Next Soft-first). */
export const TASTE_PENDING_NAV_KEY = "bme_taste_pending_nav";

export function setTastePendingNav(url) {
  try {
    if (url) sessionStorage.setItem(TASTE_PENDING_NAV_KEY, String(url));
    else sessionStorage.removeItem(TASTE_PENDING_NAV_KEY);
  } catch {
    /* ignore */
  }
}

export function consumeTastePendingNav() {
  try {
    const url = sessionStorage.getItem(TASTE_PENDING_NAV_KEY);
    sessionStorage.removeItem(TASTE_PENDING_NAV_KEY);
    return url || null;
  } catch {
    return null;
  }
}

/** Variants that use every-N Next soft batching (AUG21: every 2 Next/lessons). */
function shouldBatchTasteNextSoft(variant) {
  const v = String(variant || "");
  return (
    v === "device_section" ||
    v === "course_next" ||
    v === "device_tab" ||
    v === "course_tab"
  );
}

function getTasteNextSoftBatchSize(variant) {
  if (String(variant || "").startsWith("course")) {
    return Number(TASTE_CONFIG.course.softNextBatchSize || 2);
  }
  return Number(TASTE_CONFIG.device.softNextBatchSize || 2);
}

/**
 * Fire Soft (or Hard via shared counter) before navigating to next free unit.
 * On Soft dismiss, TasteSessionController navigates to pending URL.
 * On Hard, pending nav is cleared — user stays put.
 * AUG21: for section/lesson Next, soft only every 2nd press — odd presses navigate immediately.
 */
export function requestTasteSoftThenNavigate(url, detail = {}) {
  if (!url) return;
  const variant = detail.variant || "taste_next";
  const shouldCount = detail.count !== false;

  if (shouldCount && shouldBatchTasteNextSoft(variant)) {
    const batchEvery = Math.max(1, getTasteNextSoftBatchSize(variant));
    const progress = getTasteProgress();
    const n = Number(progress.tasteNextPressCount || 0) + 1;
    setTasteProgress({ tasteNextPressCount: n });
    if (batchEvery > 1 && n % batchEvery !== 0) {
      // 1st, 3rd, … Next → go straight to next unit (no soft)
      setTastePendingNav("");
      try {
        window.dispatchEvent(
          new CustomEvent("bme-taste-navigate-now", { detail: { url } }),
        );
      } catch {
        /* ignore */
      }
      return;
    }
  }

  setTastePendingNav(url);
  window.dispatchEvent(
    new CustomEvent("bme-taste-unit", {
      detail: {
        depth: detail.depth || "taste_next",
        count: shouldCount,
        variant,
        pendingNav: url,
      },
    }),
  );
}

/**
 * Soft prompt without navigation (chapter expand / tab open).
 * Uses the same every-2 batching for course_tab / device_tab (AUG21).
 * @returns {boolean} true if a soft/hard prompt was fired
 */
export function requestTasteSoftPrompt(detail = {}) {
  const variant = detail.variant || "taste_soft";
  const shouldCount = detail.count !== false;

  if (shouldCount && shouldBatchTasteNextSoft(variant)) {
    const batchEvery = Math.max(1, getTasteNextSoftBatchSize(variant));
    const progress = getTasteProgress();
    const n = Number(progress.tasteNextPressCount || 0) + 1;
    setTasteProgress({ tasteNextPressCount: n });
    if (batchEvery > 1 && n % batchEvery !== 0) {
      return false;
    }
  }

  window.dispatchEvent(
    new CustomEvent("bme-taste-unit", {
      detail: {
        depth: detail.depth || "taste_soft",
        count: shouldCount,
        variant,
      },
    }),
  );
  return true;
}

export function getTasteGuestProgressMap() {
  try {
    return JSON.parse(localStorage.getItem(TASTE_GUEST_PROGRESS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

export function tasteCourseProgressKey(courseId, chapterId, lessonId) {
  return `course:${courseId}:${chapterId}:${lessonId}`;
}

export function tasteDeviceProgressKey(deviceId, topic) {
  return `device:${deviceId}:${topic}`;
}

/**
 * Persist guest lesson/section progress and notify tab bars.
 * Progress is monotonic: scroll % never decreases once earned.
 * 0–99 while reading; 100 only via finalize/complete on leave.
 */
export function upsertTasteGuestProgress(key, patch = {}) {
  if (!key) return null;
  const map = getTasteGuestProgressMap();
  const prev = map[key] || {};

  // Already completed lessons stay at 100%
  if (prev.isCompleted || Number(prev.progressPercentage) === 100) {
    const locked = {
      ...prev,
      progressPercentage: 100,
      isCompleted: true,
      updatedAt: Date.now(),
    };
    map[key] = locked;
    try {
      localStorage.setItem(TASTE_GUEST_PROGRESS_KEY, JSON.stringify(map));
    } catch {
      /* ignore */
    }
    try {
      window.dispatchEvent(
        new CustomEvent("bme-taste-guest-progress", {
          detail: { key, progress: locked },
        }),
      );
    } catch {
      /* ignore */
    }
    return locked;
  }

  const next = {
    ...prev,
    ...patch,
    updatedAt: Date.now(),
  };

  // Merge scroll pages with MAX only (never decrease a page's %)
  if (patch.scrollProgress && typeof patch.scrollProgress === "object") {
    const merged = { ...(prev.scrollProgress || {}) };
    Object.entries(patch.scrollProgress).forEach(([page, value]) => {
      merged[page] = Math.max(Number(merged[page] || 0), Number(value || 0));
    });
    next.scrollProgress = merged;
  }

  const totalPages = Number(next.totalPages || patch.totalPages || 1) || 1;
  next.totalPages = totalPages;

  const completing =
    patch.isCompleted === true || Number(patch.progressPercentage) === 100;

  if (completing) {
    next.progressPercentage = 100;
    next.isCompleted = true;
  } else if (next.scrollProgress) {
    let total = 0;
    for (let p = 1; p <= totalPages; p += 1) {
      total += Math.min(Number(next.scrollProgress[p] || 0), 99);
    }
    const computed = Math.min(
      99,
      Math.round(totalPages > 0 ? total / totalPages : 0),
    );
    const prevPct = Number(prev.progressPercentage) || 0;
    const patchPct =
      patch.progressPercentage != null ? Number(patch.progressPercentage) : 0;
    // Never decrease stored lesson progress
    next.progressPercentage = Math.max(prevPct, patchPct, computed);
    next.isCompleted = false;
  } else if (patch.progressPercentage != null) {
    next.progressPercentage = Math.max(
      Number(prev.progressPercentage) || 0,
      Math.min(99, Number(patch.progressPercentage) || 0),
    );
  }

  map[key] = next;
  try {
    localStorage.setItem(TASTE_GUEST_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
  try {
    window.dispatchEvent(
      new CustomEvent("bme-taste-guest-progress", {
        detail: { key, progress: next },
      }),
    );
  } catch {
    /* ignore */
  }
  return next;
}

export function getTasteGuestProgress(key) {
  if (!key) return null;
  return getTasteGuestProgressMap()[key] || null;
}

/** Mark a guest lesson/section complete (100%). */
export function completeTasteGuestProgress(key, totalPages = 1) {
  const pages = Math.max(1, Number(totalPages) || 1);
  const scrollProgress = {};
  for (let p = 1; p <= pages; p += 1) scrollProgress[p] = 100;
  return upsertTasteGuestProgress(key, {
    totalPages: pages,
    scrollProgress,
    progressPercentage: 100,
    isCompleted: true,
  });
}

/**
 * Leaving a lesson (Next or chapter/lesson tab):
 * - if progress >= 99% → store 100%
 * - else keep the stored % (do not reset to 0)
 * @param {number|null} livePct optional in-memory scroll % if storage lags
 */
export function finalizeTasteGuestLessonProgress(
  key,
  totalPages = 1,
  livePct = null,
) {
  if (!key) return null;
  const prev = getTasteGuestProgress(key);
  const pages = Math.max(
    1,
    Number(totalPages) || Number(prev?.totalPages) || 1,
  );
  const pct = Math.max(
    Number(prev?.progressPercentage) || 0,
    Number(livePct) || 0,
  );
  if (pct >= 99 || prev?.isCompleted) {
    return completeTasteGuestProgress(key, pages);
  }
  if (pct <= 0 && !prev) return null;
  const scrollProgress = { ...(prev?.scrollProgress || {}) };
  if (pct > 0 && Object.keys(scrollProgress).length === 0) {
    scrollProgress[1] = pct;
  }
  return upsertTasteGuestProgress(key, {
    totalPages: pages,
    scrollProgress,
    progressPercentage: pct,
    isCompleted: false,
  });
}

export function isTasteCourseChapterUnlocked(chapterNo) {
  if (!isInTasteMode("course")) return true;
  const allowed = TASTE_CONFIG.course.unlockedChapterNos || [1];
  return allowed.map(Number).includes(Number(chapterNo));
}

/**
 * End of a chapter's lessons during Course Taste (AUG21):
 * - If next chapter is unlocked (e.g. Ch1 → Ch2) → soft-navigate to its first lesson
 * - If no further unlocked chapter → hard wall
 */
export async function resolveTasteCourseEndOfChapter({
  chapters = [],
  chapterId,
  courseId,
  design = "a",
  pathSuffix = "",
  collectionName = "courses",
} = {}) {
  if (!courseId || !chapterId) {
    return { hard: true, depth: "course_end_missing" };
  }

  const current = (chapters || []).find((c) => c.id === chapterId);
  if (!current) {
    return { hard: true, depth: "course_end_no_current" };
  }

  const currentNo = Number(current.chapterNo);
  const nextUnlocked = [...(chapters || [])]
    .filter((c) => Number(c.chapterNo) > currentNo)
    .sort((a, b) => Number(a.chapterNo) - Number(b.chapterNo))
    .find((c) => isTasteCourseChapterUnlocked(c.chapterNo));

  if (!nextUnlocked) {
    return {
      hard: true,
      depth: `course_chapter${currentNo}_end`,
    };
  }

  try {
    const topicsRef = collection(
      firestore,
      collectionName,
      courseId,
      "chapters",
      nextUnlocked.id,
      "chapterTopics",
    );
    const topicsQuery = query(topicsRef, orderBy("topicNumb", "asc"));
    const topicsSnapshot = await getDocs(topicsQuery);
    if (topicsSnapshot.empty) {
      return { hard: true, depth: "course_next_chapter_empty" };
    }
    const firstTopicId = topicsSnapshot.docs[0].id;
    const designSeg = design || "a";
    const suffix = pathSuffix || "";
    const cleanUrl = `/course-details/${designSeg}/${courseId}/${nextUnlocked.id}/${firstTopicId}${suffix}?taste=course`;
    return {
      hard: false,
      url: cleanUrl,
      depth: `course_to_chapter_${nextUnlocked.chapterNo}`,
    };
  } catch (err) {
    console.error("resolveTasteCourseEndOfChapter:", err);
    return { hard: true, depth: "course_end_error" };
  }
}

export function isTasteCourseIllustrationUnlocked() {
  // Unlocked-chapter illustrations are all open during course taste
  if (!isInTasteMode("course")) return true;
  return !!TASTE_CONFIG.course.unlockAllChapterIllustrations;
}

/** Aggregate + per-visitor taste analytics → Firestore tasteAnalytics/summary */
export async function trackTasteEvent(eventName, payload = {}) {
  const visitorId = getOrCreateVisitorId();
  const type = normalizeTasteType(payload.type || getPickedTasteType());
  const gate = payload.gate || null;
  const depth = payload.depth || null;
  const plan = payload.plan || null;
  const source = payload.source || null;
  const day = payload.day != null ? Number(payload.day) : null;

  // Company Reports: fire even if later analytics writes fail
  if (eventName === "taste_started") {
    void reportTasteStarted({
      tasteType: type,
      itemId: payload.itemId || null,
      itemTitle: payload.itemTitle || null,
    });
  }

  try {
    const visitorRef = doc(firestore, "userVisited", visitorId);
    const visitorSnap = await getDoc(visitorRef);
    const eventRow = {
      event: eventName,
      type,
      gate,
      depth,
      plan,
      source,
      day,
      at: new Date().toISOString(),
    };

    if (!visitorSnap.exists()) {
      await setDoc(visitorRef, {
        visitorId,
        userVisited: true,
        firstVisitAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
        tasteEvents: [eventRow],
        taste: applyTastePatch({}, eventName, {
          type,
          gate,
          depth,
        }),
      });
      // If taste page loads before homepage tracker, still count a unique site visit live
      await recordFirstVisitInSummary(visitorId);
    } else {
      const prev = visitorSnap.data()?.tasteEvents || [];
      const taste = applyTastePatch(visitorSnap.data()?.taste || {}, eventName, {
        type,
        gate,
        depth,
      });
      await updateDoc(visitorRef, {
        lastSeenAt: serverTimestamp(),
        tasteEvents: [...prev.slice(-100), eventRow],
        taste,
      });
    }

    // Dedicated taste funnel mirror (new collection docs per visitor)
    const funnelRef = doc(firestore, "tasteFunnel", visitorId);
    const funnelSnap = await getDoc(funnelRef);
    const prevFunnel = funnelSnap.exists() ? funnelSnap.data() : {};

    await setDoc(
      funnelRef,
      {
        visitorId,
        updatedAt: serverTimestamp(),
        lastEvent: eventName,
        lastEventAt: serverTimestamp(),
        type: type || null,
        ...buildFunnelVisitorFields(
          eventName,
          { type, gate, depth, day },
          prevFunnel,
        ),
      },
      { merge: true },
    );

    const aggRef = doc(firestore, "tasteAnalytics", "summary");
    const updates = buildAggregateUpdates(
      eventName,
      { type, gate, depth, plan, source, day },
      prevFunnel,
    );
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = serverTimestamp();
      await setDoc(aggRef, nestSummaryIncrements(updates), { merge: true });
    }
  } catch (err) {
    console.error("taste track failed:", eventName, err);
  }
}

function applyTastePatch(taste, eventName, { type, gate, depth }) {
  const next = { ...taste };
  if (eventName === "taste_menu_view") next.menuViewed = true;
  if (eventName === "taste_started") {
    next.started = true;
    next.pickedType = type;
    next.startedAt = serverTimestamp();
  }
  if (eventName === "taste_depth") {
    next.depth = depth || next.depth;
    next.maxDepth = depth || next.maxDepth;
    next.lastDepthAt = serverTimestamp();
  }
  if (eventName === "taste_locked_tap") {
    next.lockedTaps = (next.lockedTaps || 0) + 1;
  }
  if (eventName === "taste_account_prompt") {
    next.promptShown = (next.promptShown || 0) + 1;
    next.lastPromptGate = gate || null;
  }
  if (eventName === "taste_account_dismiss") {
    next.promptDismissals = (next.promptDismissals || 0) + 1;
  }
  if (eventName === "taste_account_signup_click") {
    next.signupClicks = (next.signupClicks || 0) + 1;
    next.signupGate = gate || null;
  }
  if (eventName === "taste_account_created") {
    next.accountCreated = true;
    next.accountCreatedGate = gate || next.signupGate || null;
    next.accountCreatedType = type || next.pickedType || null;
  }
  if (eventName === "taste_dashboard_enter") {
    next.dashboardEntered = true;
  }
  return next;
}

function buildFunnelVisitorFields(
  eventName,
  { type, gate, depth, day },
  prevFunnel = {},
) {
  const out = {};
  if (eventName === "taste_menu_view") out.menuViewed = true;
  if (eventName === "taste_started") {
    out.started = true;
    out.pickedType = type || null;
  }
  if (eventName === "taste_depth" && depth) {
    const safe = String(depth).replace(/[./]/g, "_").slice(0, 80);
    out.depth = depth;
    out.depthsReached = {
      ...(prevFunnel.depthsReached || {}),
      [safe]: true,
    };
  }
  if (eventName === "taste_locked_tap") out.lockedTap = true;
  if (eventName === "taste_account_created") {
    out.accountCreated = true;
    out.accountGate = gate || null;
    out.accountType = type || null;
  }
  if (eventName === "taste_dashboard_enter") out.dashboardEntered = true;
  if (eventName === "trial_started") out.trialStarted = true;
  if (eventName === "trial_to_paid") out.paid = true;
  if (eventName === "taste_trial_active_day" && day) {
    if (day === 2) out.activeDay2 = true;
    if (day === 3) out.activeDay3 = true;
    if (day === 4) out.activeDay4 = true;
  }
  if (eventName === "mobile_popup_shown") out.mobilePopupShown = true;
  if (eventName === "mobile_popup_start") out.mobilePopupStart = true;
  if (eventName === "mobile_popup_app") out.mobilePopupApp = true;
  if (eventName === "mobile_popup_app_return") out.mobilePopupAppReturn = true;
  if (eventName === "trial_upsell_day4_shown") out.day4Shown = true;
  if (eventName === "trial_upsell_day7_shown") out.day7Shown = true;
  return out;
}

/**
 * People-count events: only increment summary once per visitor
 * (checked against prior tasteFunnel flags).
 */
const UNIQUE_PEOPLE_FLAGS = {
  taste_menu_view: "menuViewed",
  taste_started: "started",
  taste_account_created: "accountCreated",
  taste_dashboard_enter: "dashboardEntered",
  trial_started: "trialStarted",
  trial_to_paid: "paid",
  mobile_popup_shown: "mobilePopupShown",
  mobile_popup_start: "mobilePopupStart",
  mobile_popup_app: "mobilePopupApp",
  mobile_popup_app_return: "mobilePopupAppReturn",
  trial_upsell_day4_shown: "day4Shown",
  trial_upsell_day7_shown: "day7Shown",
};

const TASTE_TYPES = new Set(["device", "course", "guide"]);

function normalizeTasteType(value) {
  const t = String(value || "")
    .trim()
    .toLowerCase();
  return TASTE_TYPES.has(t) ? t : null;
}

/** Map checkout / subscription slugs → analytics plan bucket (monthly | quarterly | yearly). */
export function normalizePaidPlan(plan) {
  const p = String(plan || "").trim().toLowerCase();
  if (p === "yearly" || p === "essentia_architect_yearly") return "yearly";
  if (p === "quarterly" || p === "3_months" || p === "3month_quarterly") {
    return "quarterly";
  }
  return "monthly";
}

/** Flat dot-path increment map → nested object for reliable Firestore merge. */
function nestSummaryIncrements(flatUpdates) {
  const root = {};
  Object.entries(flatUpdates).forEach(([path, value]) => {
    if (path === "updatedAt") {
      root.updatedAt = value;
      return;
    }
    const segments = path.split(".");
    if (segments.length === 1) {
      root[path] = value;
      return;
    }
    let cursor = root;
    for (let i = 0; i < segments.length - 1; i += 1) {
      const seg = segments[i];
      if (!cursor[seg] || typeof cursor[seg] !== "object") {
        cursor[seg] = {};
      }
      cursor = cursor[seg];
    }
    cursor[segments[segments.length - 1]] = value;
  });
  return root;
}

function buildAggregateUpdates(
  eventName,
  { type, gate, depth, plan, source, day },
  prevFunnel = {},
) {
  const updates = {};
  const add = (field, n = 1) => {
    updates[field] = increment(n);
  };

  const uniqueFlag = UNIQUE_PEOPLE_FLAGS[eventName];
  const alreadyCounted = Boolean(uniqueFlag && prevFunnel[uniqueFlag]);

  // Unique people metrics: skip entire aggregate bump if already counted
  if (alreadyCounted) {
    return updates;
  }

  if (eventName === "taste_trial_active_day" && day) {
    if (day === 2 && prevFunnel.activeDay2) return updates;
    if (day === 3 && prevFunnel.activeDay3) return updates;
    if (day === 4 && prevFunnel.activeDay4) return updates;
  }

  const fieldMap = {
    taste_menu_view: "menuViews",
    taste_started: "tasteStarts",
    taste_locked_tap: "lockedIllustrationTaps",
    taste_account_prompt: "accountPrompts",
    taste_account_dismiss: "accountDismissals",
    taste_account_signup_click: "accountSignupClicks",
    taste_account_created: "accountsCreated",
    taste_dashboard_enter: "dashboardEnters",
    mobile_popup_shown: "mobilePopupShown",
    mobile_popup_start: "mobilePopupStart",
    mobile_popup_app: "mobilePopupApp",
    mobile_popup_app_return: "mobilePopupAppReturn",
    trial_upsell_day4_shown: "day4UpsellShown",
    trial_upsell_day4_clicked: "day4UpsellClicked",
    trial_upsell_day4_converted: "day4UpsellConverted",
    trial_upsell_day7_shown: "day7UpsellShown",
    trial_upsell_day7_clicked: "day7UpsellClicked",
    trial_upsell_day7_converted: "day7UpsellConverted",
    trial_to_paid: "trialToPaid",
    trial_started: "trialStarts",
  };

  if (fieldMap[eventName]) add(fieldMap[eventName]);

  const tasteType = normalizeTasteType(type);
  if (eventName === "taste_started" && tasteType) {
    add(`startsByType.${tasteType}`);
  }
  if (eventName === "taste_depth" && depth) {
    const safe = String(depth).replace(/[./]/g, "_").slice(0, 80);
    const depthSeen = prevFunnel.depthsReached || {};
    if (!depthSeen[safe]) {
      add(`depthByKey.${safe}`);
      if (tasteType) add(`depthByType.${tasteType}`);
    }
  }
  if (eventName === "taste_account_prompt" && gate) {
    add(gate === "hard" ? "accountPromptsHard" : "accountPromptsSoft");
  }
  if (eventName === "taste_account_dismiss" && gate) {
    add(gate === "hard" ? "accountDismissalsHard" : "accountDismissalsSoft");
  }
  if (eventName === "taste_account_signup_click") {
    if (tasteType) add(`signupsByType.${tasteType}`);
    if (gate) add(gate === "hard" ? "signupClicksHard" : "signupClicksSoft");
  }
  if (eventName === "taste_account_created") {
    if (tasteType) add(`accountsCreatedByType.${tasteType}`);
    if (gate) add(gate === "hard" ? "accountsCreatedHard" : "accountsCreatedSoft");
  }
  if (eventName === "taste_trial_active_day" && day) {
    if (day === 2) add("activeDay2");
    if (day === 3) add("activeDay3");
    if (day === 4) add("activeDay4");
  }
  if (eventName === "trial_to_paid") {
    const paidPlan = normalizePaidPlan(plan);
    add(`paidByPlan.${paidPlan}`);
    if (source) add(`paidBySource.${source}`);
  }

  return updates;
}

/** Call after Firebase Auth user is created from taste signup */
export async function trackTasteAccountCreated(uid) {
  const type = getPickedTasteType() || null;
  const progress = getTasteProgress();
  const gate =
    progress?.signupGate ||
    (hasFinishedTasteFreeContent() ? "hard" : "soft");

  await trackTasteEvent("taste_account_created", { type, gate, uid });

  try {
    const visitorId = getOrCreateVisitorId();
    if (uid) {
      await setDoc(
        doc(firestore, "users", uid),
        {
          tasteVisitorId: visitorId,
          tasteType: type,
          tasteSignupGate: gate,
          fromTaste: true,
        },
        { merge: true },
      );
      await setDoc(
        doc(firestore, "tasteFunnel", visitorId),
        {
          linkedUid: uid,
          accountCreated: true,
          accountCreatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    localStorage.setItem("bme_from_taste", "true");
  } catch (err) {
    console.error("trackTasteAccountCreated link failed:", err);
  }
}

export async function trackTasteDashboardEnter(fromTasteUser = null) {
  if (localStorage.getItem("bme_taste_dashboard_tracked") === "true") return;
  const isTaste =
    fromTasteUser === true || localStorage.getItem("bme_from_taste") === "true";
  if (!isTaste) return;
  localStorage.setItem("bme_taste_dashboard_tracked", "true");
  await trackTasteEvent("taste_dashboard_enter");
}

export async function trackTasteTrialActiveDay(day, fromTasteUser = null) {
  const isTaste =
    fromTasteUser === true || localStorage.getItem("bme_from_taste") === "true";
  if (!isTaste) return;
  const key = `bme_taste_active_day_${day}`;
  if (localStorage.getItem(key) === "true") return;
  localStorage.setItem(key, "true");
  await trackTasteEvent("taste_trial_active_day", { day });
}

export async function trackTrialUpsellEvent(name, extra = {}) {
  await trackTasteEvent(name, extra);
}

export async function trackTrialToPaid({ plan, source }) {
  const normalizedPlan = normalizePaidPlan(plan);
  await trackTasteEvent("trial_to_paid", { plan: normalizedPlan, source });
  // Also mark day4/day7 converted when source matches
  if (source === "day4") {
    await trackTasteEvent("trial_upsell_day4_converted", {
      plan: normalizedPlan,
      source,
    });
  }
  if (source === "day7" || source === "after_trial") {
    await trackTasteEvent("trial_upsell_day7_converted", {
      plan: normalizedPlan,
      source,
    });
  }
}
