import { titlesLooselyMatch } from "./freeTrialContent";

/**
 * Live display name for a course document.
 * Admin "Course Name" syncs both `title` and `course`; older docs may differ.
 */
export function getCourseDisplayTitle(data = {}) {
  return (
    data.title ||
    data.courseTitle ||
    data.course ||
    data.name ||
    ""
  )
    .toString()
    .trim();
}

/** All known name strings for matching after panel renames. */
export function getCourseNameCandidates(data = {}) {
  const prev = Array.isArray(data.previousTitles) ? data.previousTitles : [];
  return [
    data.orderKey,
    ...prev,
    data.title,
    data.courseTitle,
    data.course,
    data.name,
  ]
    .filter((v) => v != null && String(v).trim() !== "")
    .map((v) => String(v).trim());
}

export function courseTitlesMatch(a, b) {
  return titlesLooselyMatch(a, b);
}

export function isTitleInList(title, list = []) {
  if (!title || !Array.isArray(list) || list.length === 0) return false;
  return list.some((item) => titlesLooselyMatch(title, item));
}

/** True if any of the course's known names match the allow/year list. */
export function courseDocMatchesTitleList(dataOrTitle, list = []) {
  if (!Array.isArray(list) || list.length === 0) return false;
  if (dataOrTitle && typeof dataOrTitle === "object") {
    return getCourseNameCandidates(dataOrTitle).some((name) =>
      isTitleInList(name, list),
    );
  }
  return isTitleInList(dataOrTitle, list);
}

export function findOrderedCourseIndex(title, orderedList = []) {
  if (!title || !Array.isArray(orderedList)) return -1;
  const exact = orderedList.indexOf(title);
  if (exact !== -1) return exact;
  return orderedList.findIndex((item) => titlesLooselyMatch(item, title));
}

/**
 * Catalog grid order from stable orderKey / previous titles / live names.
 * Keeps /courses order identical after admin renames.
 */
export function findOrderedCourseIndexForDoc(data = {}, orderedList = []) {
  if (!Array.isArray(orderedList) || orderedList.length === 0) return -1;
  for (const candidate of getCourseNameCandidates(data)) {
    const idx = findOrderedCourseIndex(candidate, orderedList);
    if (idx !== -1) return idx;
  }
  return -1;
}

export function resolveLiveCourseTitle(storedTitle, liveCourses = []) {
  if (!storedTitle) return storedTitle;
  const found = (liveCourses || []).find((c) => {
    if (titlesLooselyMatch(c?.id, storedTitle)) return true;
    const candidates = getCourseNameCandidates(c);
    return candidates.some((name) => titlesLooselyMatch(name, storedTitle));
  });
  if (!found) return storedTitle;
  return getCourseDisplayTitle(found) || storedTitle;
}

export function resolveLiveTitleList(titles = [], liveCourses = []) {
  return (titles || []).map((t) => resolveLiveCourseTitle(t, liveCourses));
}

/**
 * Resolve to live names and drop duplicates (e.g. Intro to BME + Blueprint → one).
 */
export function uniqueResolveLiveTitleList(titles = [], liveCourses = []) {
  const resolved = resolveLiveTitleList(titles, liveCourses);
  const out = [];
  const seen = new Set();
  for (const title of resolved) {
    const key = String(title || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(title);
  }
  return out;
}

/** Stack membership after a panel rename (stored string may be the old title). */
export function courseTitleInStack(stackData, title) {
  if (!stackData) return true;
  if (!title) return false;
  const master = (stackData.courses || []).some((c) =>
    titlesLooselyMatch(c, title),
  );
  const expertList = stackData.expandCourseList?.length
    ? stackData.expandCourseList
    : stackData.expertiseCourse
      ? [stackData.expertiseCourse]
      : [];
  const expert = expertList.some((c) => titlesLooselyMatch(c, title));
  return master || expert;
}
