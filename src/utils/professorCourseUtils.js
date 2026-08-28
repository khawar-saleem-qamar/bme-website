/**
 * Professor (sub-admin) course assignment helpers.
 *
 * Firestore layout:
 * institutesAnalytics/{instituteId}
 *   professors/{professorId}
 *     selectedCourses/{courseId}
 *       students/{studentId}
 *
 * Student-facing index (fast reads for /courses lock):
 * Institutional/{instituteId}/allUsers/{studentId}.professorAssignedCourses
 */

export const COURSE_CONFIG_SLUG = "course-configuration";

/** Material types assignable in Material Configuration (legacy slug: course-configuration). */
export const MATERIAL_TYPES = {
  COURSE: "course",
  DEVICE: "device",
  BMESSENCE: "bmessence",
};

export const MATERIAL_TYPE_LABELS = {
  [MATERIAL_TYPES.COURSE]: "Course",
  [MATERIAL_TYPES.DEVICE]: "Device",
  [MATERIAL_TYPES.BMESSENCE]: "BMEssence",
};

export const MATERIAL_SEAT_FIELDS = {
  [MATERIAL_TYPES.COURSE]: "professorAssignedCourses",
  [MATERIAL_TYPES.DEVICE]: "professorAssignedDevices",
  [MATERIAL_TYPES.BMESSENCE]: "professorAssignedBmessentials",
};

export const normalizeMaterialType = (value) => {
  const t = (value || MATERIAL_TYPES.COURSE).toString().toLowerCase();
  if (t === MATERIAL_TYPES.DEVICE) return MATERIAL_TYPES.DEVICE;
  if (t === MATERIAL_TYPES.BMESSENCE) return MATERIAL_TYPES.BMESSENCE;
  return MATERIAL_TYPES.COURSE;
};

export const getMaterialDocId = (materialType, itemId) => {
  const type = normalizeMaterialType(materialType);
  const id = (itemId || "").toString();
  if (type === MATERIAL_TYPES.COURSE) return id;
  return `${type}:${id}`;
};

export const parseMaterialDocId = (docId, data = {}) => {
  const safeData = data && typeof data === "object" ? data : {};
  const raw = (docId || "").toString();
  const type = normalizeMaterialType(safeData.materialType);
  if (type !== MATERIAL_TYPES.COURSE && raw.includes(":")) {
    const [, itemId] = raw.split(":");
    return { materialType: type, itemId: itemId || raw };
  }
  return {
    materialType: type,
    itemId: safeData.itemId || safeData.courseId || raw,
  };
};

export const toDate = (value) => {
  if (!value) return null;
  if (typeof value?.toDate === "function") return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const toIso = (value) => {
  const d = toDate(value);
  return d ? d.toISOString() : null;
};

export const dayKey = (date = new Date()) => {
  const d = toDate(date) || new Date();
  return d.toISOString().slice(0, 10);
};

/** Assignment is usable when now is within [startAt, endAt] and not revoked. */
export const isAssignmentActive = (assignment, now = new Date()) => {
  if (!assignment || assignment.status === "revoked") return false;
  const start = toDate(assignment.startAt);
  const end = toDate(assignment.endAt);
  if (!start || !end) return false;
  const t = now.getTime();
  return t >= start.getTime() && t <= end.getTime();
};

export const isAssignmentExpired = (assignment, now = new Date()) => {
  if (!assignment || assignment.status === "revoked") return false;
  const end = toDate(assignment.endAt);
  if (!end) return false;
  return now.getTime() > end.getTime();
};

export const getAssignmentStatus = (assignment, now = new Date()) => {
  if (!assignment) return "none";
  if (assignment.status === "revoked") return "revoked";
  if (isAssignmentExpired(assignment, now)) return "expired";
  if (isAssignmentActive(assignment, now)) return "active";
  const start = toDate(assignment.startAt);
  if (start && now.getTime() < start.getTime()) return "scheduled";
  return "inactive";
};

/**
 * Map of courseId → assignment from seat doc field professorAssignedCourses.
 * Values may be objects keyed by courseId.
 */
export const normalizeStudentAssignments = (raw) => {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  Object.entries(raw).forEach(([key, value]) => {
    if (!value || typeof value !== "object") return;
    const materialType = normalizeMaterialType(value.materialType);
    const itemId = value.itemId || value.courseId || key;
    const mapKey =
      materialType === MATERIAL_TYPES.COURSE ? itemId : `${materialType}:${itemId}`;
    out[mapKey] = {
      materialType,
      itemId,
      courseId: materialType === MATERIAL_TYPES.COURSE ? itemId : value.courseId || null,
      title: value.title || "",
      image: value.image || value.thumbnail || null,
      professorId: value.professorId || null,
      professorEmail: value.professorEmail || null,
      instituteId: value.instituteId || null,
      startAt: value.startAt || null,
      endAt: value.endAt || null,
      status: value.status || "active",
      assignedAt: value.assignedAt || null,
    };
  });
  return out;
};

/** Merge course, device, and BMEssence seat assignment maps into one lookup. */
export const mergeAllMaterialAssignments = (seatData = {}) => ({
  ...normalizeStudentAssignments(seatData.professorAssignedCourses),
  ...normalizeStudentAssignments(seatData.professorAssignedDevices),
  ...normalizeStudentAssignments(seatData.professorAssignedBmessentials),
});

export const getAssignmentsByType = (assignmentsMap, materialType) => {
  const type = normalizeMaterialType(materialType);
  const map = normalizeStudentAssignments(assignmentsMap);
  return Object.fromEntries(
    Object.entries(map).filter(
      ([, a]) => normalizeMaterialType(a.materialType) === type
    )
  );
};

export const hasMaterialAssignments = (assignmentsMap, materialType) =>
  Object.keys(getAssignmentsByType(assignmentsMap, materialType)).length > 0;

export const isProfessorDeviceAllowed = (assignmentsMap, { id, title } = {}, now = new Date()) => {
  const deviceMap = getAssignmentsByType(assignmentsMap, MATERIAL_TYPES.DEVICE);
  if (Object.keys(deviceMap).length === 0) return null;
  return isProfessorMaterialAllowed(deviceMap, MATERIAL_TYPES.DEVICE, { id, title }, now);
};

export const isProfessorBmessenceAllowed = (assignmentsMap, { id, title } = {}, now = new Date()) => {
  const map = getAssignmentsByType(assignmentsMap, MATERIAL_TYPES.BMESSENCE);
  if (Object.keys(map).length === 0) return null;
  return isProfessorMaterialAllowed(map, MATERIAL_TYPES.BMESSENCE, { id, title }, now);
};

export const getActiveAssignedCourseIds = (assignmentsMap, now = new Date()) => {
  const map = getAssignmentsByType(assignmentsMap, MATERIAL_TYPES.COURSE);
  return Object.keys(map).filter((id) => isAssignmentActive(map[id], now));
};

export const studentHasProfessorCourseLock = (assignmentsMap, now = new Date()) => {
  const map = normalizeStudentAssignments(assignmentsMap);
  // Lock if they have any non-revoked assignment (active, scheduled, or expired history)
  // Active lock: only when at least one active OR any assignment exists that restricts them
  return Object.values(map).some(
    (a) => a.status !== "revoked" && (isAssignmentActive(a, now) || isAssignmentExpired(a, now) || getAssignmentStatus(a, now) === "scheduled")
  );
};

/** True when student is restricted to professor-assigned courses only. */
export const isProfessorCourseLockedStudent = (assignmentsMap, now = new Date()) => {
  const map = normalizeStudentAssignments(assignmentsMap);
  return Object.values(map).some((a) => a.status !== "revoked");
};

export const isProfessorMaterialAllowed = (
  assignmentsMap,
  materialType,
  { id, title } = {},
  now = new Date()
) => {
  const type = normalizeMaterialType(materialType);
  const map = normalizeStudentAssignments(assignmentsMap);
  const idNorm = (id || "").toString().trim().toLowerCase();
  const titleNorm = (title || "").toString().trim().toLowerCase();
  const compositeKey = type === MATERIAL_TYPES.COURSE ? idNorm : `${type}:${idNorm}`;

  for (const [key, a] of Object.entries(map)) {
    if (normalizeMaterialType(a.materialType) !== type) continue;
    if (a.status === "revoked") continue;
    if (!isAssignmentActive(a, now)) continue;
    const aId = (a.itemId || a.courseId || "").toString().trim().toLowerCase();
    const aTitle = (a.title || "").toString().trim().toLowerCase();
    const keyNorm = key.toString().trim().toLowerCase();
    if (idNorm) {
      if (
        aId === idNorm ||
        keyNorm === compositeKey ||
        keyNorm === idNorm ||
        keyNorm.endsWith(`:${idNorm}`)
      ) {
        return true;
      }
      continue;
    }
    if (titleNorm && aTitle && titleNorm === aTitle) {
      return true;
    }
  }
  return false;
};

export const isProfessorCourseAllowed = (assignmentsMap, { id, title } = {}, now = new Date()) => {
  const courseMap = getAssignmentsByType(assignmentsMap, MATERIAL_TYPES.COURSE);
  if (Object.keys(courseMap).length === 0) return null;
  return isProfessorMaterialAllowed(
    courseMap,
    MATERIAL_TYPES.COURSE,
    { id, title },
    now
  );
};

/** Whether a seat student may open a whole section (/courses, /device-library, /bmessence-series). */
export const canAccessMaterialSection = (
  assignmentsMap,
  materialType,
  assignedRole = null
) => {
  // full_platform section unlock is enforced via hasActiveFullPlatformRole (license-valid).
  // Do not unlock here by role name alone — expired license must stay locked.
  const type = normalizeMaterialType(materialType);
  if (hasMaterialAssignments(assignmentsMap, type)) return true;
  if (type === MATERIAL_TYPES.COURSE && assignedRole === "course_focused") return true;
  if (type === MATERIAL_TYPES.DEVICE && assignedRole === "device_focused") return true;
  if (type === MATERIAL_TYPES.BMESSENCE && assignedRole === "bmessentials_focused") {
    return true;
  }
  return false;
};

export const applyProfessorCourseAccess = (
  assignmentsMap,
  defaultAccessible,
  course,
  now = new Date()
) => {
  const result = isProfessorCourseAllowed(assignmentsMap, course, now);
  if (result === null) return defaultAccessible;
  return result;
};

export const professorCoursePaths = {
  institute: (instituteId) => `institutesAnalytics/${instituteId}`,
  professor: (instituteId, professorId) =>
    `institutesAnalytics/${instituteId}/professors/${professorId}`,
  selectedCourse: (instituteId, professorId, courseId) =>
    `institutesAnalytics/${instituteId}/professors/${professorId}/selectedCourses/${courseId}`,
  student: (instituteId, professorId, courseId, studentId) =>
    `institutesAnalytics/${instituteId}/professors/${professorId}/selectedCourses/${courseId}/students/${studentId}`,
};

export const buildSelectedCourseDoc = ({
  courseId,
  title,
  image,
  startAt,
  endAt,
  professorId,
  professorEmail,
  studentIds = [],
  materialType = MATERIAL_TYPES.COURSE,
  itemId,
}) => {
  const type = normalizeMaterialType(materialType);
  const resolvedItemId = itemId || courseId;
  return {
    materialType: type,
    itemId: resolvedItemId,
    courseId: type === MATERIAL_TYPES.COURSE ? resolvedItemId : courseId || null,
    title: title || "",
    image: image || null,
    startAt: toIso(startAt),
    endAt: toIso(endAt),
    status: "active",
    professorId,
    professorEmail: professorEmail || null,
    studentCount: studentIds.length,
    studentIds: [...studentIds],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

export const buildSelectedMaterialDoc = buildSelectedCourseDoc;

export const buildStudentAnalyticsDoc = ({
  studentId,
  email,
  name,
  courseId,
  itemId,
  materialType = MATERIAL_TYPES.COURSE,
  title,
  startAt,
  endAt,
  professorId,
  instituteId,
}) => {
  const type = normalizeMaterialType(materialType);
  const resolvedItemId = itemId || courseId;
  return {
    studentId,
    email: email || "",
    name: name || "",
    materialType: type,
    itemId: resolvedItemId,
    courseId: type === MATERIAL_TYPES.COURSE ? resolvedItemId : courseId || null,
    title: title || "",
    instituteId,
    professorId,
    startAt: toIso(startAt),
    endAt: toIso(endAt),
    status: "active",
    assignedAt: new Date().toISOString(),
    progressPercent: 0,
    completed: false,
    completedAt: null,
    timeSpentSeconds: 0,
    timeSpentByDay: {},
    progressHistory: [
      {
        at: new Date().toISOString(),
        progressPercent: 0,
        note: "Assigned",
      },
    ],
    chaptersCompleted: [],
    quizzesCompleted: [],
    lastActiveAt: null,
    previousProgressSnapshots: [],
    courseAnalytics:
      type === MATERIAL_TYPES.COURSE
        ? {
            courseId: resolvedItemId,
            title: title || "",
            progressPercent: 0,
            completed: false,
            completedAt: null,
            completedTopics: 0,
            totalTopics: null,
            progressSource: "topicRead",
            lastActiveAt: null,
            professorId,
          }
        : null,
  };
};

export const buildSeatAssignmentEntry = ({
  courseId,
  itemId,
  materialType = MATERIAL_TYPES.COURSE,
  title,
  image,
  startAt,
  endAt,
  professorId,
  professorEmail,
  instituteId,
}) => {
  const type = normalizeMaterialType(materialType);
  const resolvedItemId = itemId || courseId;
  return {
    materialType: type,
    itemId: resolvedItemId,
    courseId: type === MATERIAL_TYPES.COURSE ? resolvedItemId : courseId || null,
    title: title || "",
    image: image || null,
    startAt: toIso(startAt),
    endAt: toIso(endAt),
    status: "active",
    professorId,
    professorEmail: professorEmail || null,
    instituteId,
    assignedAt: new Date().toISOString(),
  };
};
