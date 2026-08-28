import { useState, useEffect, useMemo, useCallback } from "react";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { firestore } from "../firebase";
import {
  normalizeStudentAssignments,
  mergeAllMaterialAssignments,
  getActiveAssignedCourseIds,
  isAssignmentActive,
  isProfessorCourseAllowed,
  isProfessorDeviceAllowed,
  isProfessorBmessenceAllowed,
  hasMaterialAssignments,
  canAccessMaterialSection,
  MATERIAL_TYPES,
} from "../utils/professorCourseUtils";
import {
  cacheProfessorSeatAccess,
  clearProfessorSeatAccessCache,
} from "./useProfessorAssignedCourses";

const LS_ASSIGNMENTS = "professorAssignedCourses";
const LS_LOCK = "professorCourseLock";
const LS_ROLE = "studentAssignedRole";

function readAssignmentCache() {
  if (typeof window === "undefined") {
    return { assignments: {}, lock: false, role: null };
  }
  let assignments = {};
  try {
    const raw = localStorage.getItem(LS_ASSIGNMENTS);
    if (raw) assignments = normalizeStudentAssignments(JSON.parse(raw));
  } catch {
    assignments = {};
  }
  return {
    assignments,
    lock: localStorage.getItem(LS_LOCK) === "true",
    role: localStorage.getItem(LS_ROLE) || null,
  };
}

function hasActivePersonalSubscription(subscriptionPlan) {
  if (!subscriptionPlan || typeof subscriptionPlan !== "object") return false;
  // Org full-platform bind is not a personal paid plan — keep seat role gates.
  if (subscriptionPlan.source === "institutional_full_platform") return false;
  if (subscriptionPlan.status !== "active") return false;
  const expiry = subscriptionPlan.expiryDate;
  if (expiry) {
    const ms = expiry?.toDate
      ? expiry.toDate().getTime()
      : new Date(expiry).getTime();
    if (!Number.isNaN(ms) && ms < Date.now()) return false;
  }
  return true;
}

function isLicenseEndStillValid(endValue) {
  if (endValue == null || endValue === "") return true;
  let ms = NaN;
  if (typeof endValue?.toDate === "function") {
    ms = endValue.toDate().getTime();
  } else if (typeof endValue?.toMillis === "function") {
    ms = endValue.toMillis();
  } else if (typeof endValue === "number") {
    ms = endValue;
  } else {
    const s = String(endValue).trim();
    ms = new Date(s.includes("T") || s.endsWith("Z") ? s : `${s}T23:59:59.999Z`).getTime();
  }
  if (Number.isNaN(ms)) return true;
  return ms >= Date.now();
}

/**
 * Seat / CSV students without a personal subscription:
 * - no_access / lecture: ONLY materials assigned in Course Configuration
 * - course_focused / device_focused / bmessentials_focused: unlock that catalog
 *   (while org license valid); other sections stay locked via roleAllows / UI
 * - full_platform: unlock all catalogs while org license valid
 * Org approval must NEVER unlock the full course catalog for other seat roles.
 */
export function useSeatStudentContentLock() {
  const uid =
    typeof window !== "undefined" ? localStorage.getItem("uid") : null;
  const isStudentFlag =
    typeof window !== "undefined"
      ? localStorage.getItem("isStudent") === "true"
      : false;
  const seatUserFlag =
    typeof window !== "undefined"
      ? localStorage.getItem("institutionalSeatUser") === "true"
      : false;
  const instituteIdFromStorage =
    typeof window !== "undefined"
      ? localStorage.getItem("instituteId")
      : null;

  // Treat anyone with instituteId + student markers as a seat student
  const isStudent = isStudentFlag || seatUserFlag;

  const seed = readAssignmentCache();
  const [assignments, setAssignments] = useState(seed.assignments);
  const [professorCourseLock, setProfessorCourseLock] = useState(seed.lock);
  const [assignedRole, setAssignedRole] = useState(seed.role);
  const [licenseEndAt, setLicenseEndAt] = useState(null);
  const [hasPersonalSubscription, setHasPersonalSubscription] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid || !isStudent) {
      setHasPersonalSubscription(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let unsubSeat = null;
    let unsubUser = null;

    const applySeat = (data) => {
      if (!data) return;
      const normalized = mergeAllMaterialAssignments(data);
      const role = data.assignedRole || null;
      // Catalog-unlock roles must not inherit lecture-only lock.
      const catalogUnlockRole =
        role === "full_platform" ||
        role === "course_focused" ||
        role === "device_focused" ||
        role === "bmessentials_focused";
      const lock = catalogUnlockRole
        ? false
        : data.professorCourseLock === true ||
          Object.keys(normalized).length > 0 ||
          role === "no_access";
      setAssignments(normalized);
      setProfessorCourseLock(lock);
      setAssignedRole(role);
      setLicenseEndAt(
        data.institutionalLicenseEndAt ||
          data.subscriptionPlan?.expiryDate ||
          null,
      );
      cacheProfessorSeatAccess({
        professorAssignedCourses: data.professorAssignedCourses,
        professorAssignedDevices: data.professorAssignedDevices,
        professorAssignedBmessentials: data.professorAssignedBmessentials,
        professorCourseLock: lock,
        assignedRole: role || "no_access",
      });
    };

    const boot = async () => {
      const cached = readAssignmentCache();
      if (Object.keys(cached.assignments).length || cached.lock) {
        setAssignments(cached.assignments);
        setProfessorCourseLock(cached.lock);
        setAssignedRole(cached.role);
      }

      try {
        const userRef = doc(firestore, "users", uid);
        unsubUser = onSnapshot(
          userRef,
          (snap) => {
            if (cancelled) return;
            if (snap.exists()) {
              const d = snap.data();
              setHasPersonalSubscription(
                hasActivePersonalSubscription(d.subscriptionPlan)
              );
              if (
                d.professorAssignedCourses ||
                d.professorAssignedDevices ||
                d.professorAssignedBmessentials ||
                d.professorCourseLock ||
                d.assignedRole ||
                d.institutionalSeatUser
              ) {
                applySeat(d);
              }
            } else {
              setHasPersonalSubscription(false);
            }
          },
          async () => {
            try {
              const snap = await getDoc(userRef);
              if (!cancelled && snap.exists()) {
                const d = snap.data();
                setHasPersonalSubscription(
                  hasActivePersonalSubscription(d.subscriptionPlan)
                );
                if (
                  d.professorAssignedCourses ||
                  d.professorAssignedDevices ||
                  d.professorAssignedBmessentials ||
                  d.professorCourseLock ||
                  d.assignedRole ||
                  d.institutionalSeatUser
                ) {
                  applySeat(d);
                }
              }
            } catch {
              /* keep cache */
            }
          }
        );
      } catch {
        /* ignore */
      }

      const orgId = instituteIdFromStorage;
      if (orgId) {
        const seatRef = doc(
          firestore,
          "Institutional",
          orgId,
          "allUsers",
          uid
        );
        unsubSeat = onSnapshot(
          seatRef,
          (snap) => {
            if (cancelled) return;
            if (snap.exists()) applySeat(snap.data());
            setLoading(false);
          },
          async () => {
            try {
              const snap = await getDoc(seatRef);
              if (!cancelled && snap.exists()) applySeat(snap.data());
            } catch {
              /* keep cache */
            } finally {
              if (!cancelled) setLoading(false);
            }
          }
        );
      } else if (!cancelled) {
        setLoading(false);
      }
    };

    boot();
    return () => {
      cancelled = true;
      if (unsubSeat) unsubSeat();
      if (unsubUser) unsubUser();
    };
  }, [uid, isStudent, instituteIdFromStorage]);

  const hasAssignments = Object.keys(assignments).length > 0;

  const isSeatStudentWithoutSubscription = useMemo(
    () => !!(isStudent && uid && !hasPersonalSubscription),
    [isStudent, uid, hasPersonalSubscription]
  );

  /** Full platform seat access while institutional license is still valid. */
  const hasActiveFullPlatformRole = useMemo(
    () =>
      assignedRole === "full_platform" && isLicenseEndStillValid(licenseEndAt),
    [assignedRole, licenseEndAt],
  );

  const licenseStillValid = useMemo(
    () => isLicenseEndStillValid(licenseEndAt),
    [licenseEndAt],
  );

  /** Prebuilt / scratch stack seats — catalogs use stack lock, not lecture assignments. */
  const isStackSeatRole = useMemo(
    () =>
      assignedRole === "prebuilt_stacks" || assignedRole === "scratch_stacks",
    [assignedRole],
  );

  /** All Users focused roles — unlock their own catalog while license valid. */
  const hasActiveCourseFocusedRole = useMemo(
    () => assignedRole === "course_focused" && licenseStillValid,
    [assignedRole, licenseStillValid],
  );
  const hasActiveDeviceFocusedRole = useMemo(
    () => assignedRole === "device_focused" && licenseStillValid,
    [assignedRole, licenseStillValid],
  );
  const hasActiveBmessentialsFocusedRole = useMemo(
    () => assignedRole === "bmessentials_focused" && licenseStillValid,
    [assignedRole, licenseStillValid],
  );

  /**
   * Apply Material Configuration / focused / no_access card gates.
   * False for prebuilt/scratch stack seats so original useStackBasedLock runs.
   */
  const applySeatCatalogItemLock = useMemo(
    () =>
      !!(isSeatStudentWithoutSubscription && !isStackSeatRole),
    [isSeatStudentWithoutSubscription, isStackSeatRole],
  );

  /**
   * True when this student must be limited to Course Configuration assignments
   * for individual course cards (never the full catalog).
   * Focused / full_platform / stack roles are excluded.
   */
  const mustUseLectureAssignmentsOnly = useMemo(() => {
    if (!isSeatStudentWithoutSubscription) return false;
    if (isStackSeatRole) return false;
    if (hasActiveFullPlatformRole) return false;
    if (hasActiveCourseFocusedRole) return false;
    if (hasActiveDeviceFocusedRole) return false;
    if (hasActiveBmessentialsFocusedRole) return false;
    if (assignedRole === "no_access") return true;
    if (professorCourseLock) return true;
    if (hasAssignments) return true;
    if (seatUserFlag || isStudentFlag) return true;
    return false;
  }, [
    isSeatStudentWithoutSubscription,
    isStackSeatRole,
    hasActiveFullPlatformRole,
    hasActiveCourseFocusedRole,
    hasActiveDeviceFocusedRole,
    hasActiveBmessentialsFocusedRole,
    assignedRole,
    professorCourseLock,
    hasAssignments,
    seatUserFlag,
    isStudentFlag,
  ]);

  const hasCourseAssignments = hasMaterialAssignments(
    assignments,
    MATERIAL_TYPES.COURSE
  );
  const hasDeviceAssignments = hasMaterialAssignments(
    assignments,
    MATERIAL_TYPES.DEVICE
  );
  const hasBmessenceAssignments = hasMaterialAssignments(
    assignments,
    MATERIAL_TYPES.BMESSENCE
  );

  /**
   * Section-level navigation: open /courses, /device-library, or /bmessence-series
   * only when the student has at least one assignment of that type (or legacy role).
   */
  const roleAllows = useCallback(
    (contentType) => {
      if (!isSeatStudentWithoutSubscription) return null;
      // Full platform only while org license end is still valid.
      if (hasActiveFullPlatformRole) return true;
      if (contentType === "course") {
        return (
          canAccessMaterialSection(assignments, MATERIAL_TYPES.COURSE, assignedRole) ||
          professorCourseLock
        );
      }
      if (contentType === "device") {
        return canAccessMaterialSection(
          assignments,
          MATERIAL_TYPES.DEVICE,
          assignedRole
        );
      }
      if (contentType === "bmessentials" || contentType === "bmessence") {
        return canAccessMaterialSection(
          assignments,
          MATERIAL_TYPES.BMESSENCE,
          assignedRole
        );
      }
      return false;
    },
    [
      isSeatStudentWithoutSubscription,
      hasActiveFullPlatformRole,
      assignedRole,
      assignments,
      professorCourseLock,
    ]
  );

  const isCourseOnlyStudent = mustUseLectureAssignmentsOnly;

  const activeCourseIds = useMemo(
    () => getActiveAssignedCourseIds(assignments),
    [assignments]
  );

  /**
   * Per-course gate for /courses cards.
   * Assignment-only for seat students, except full_platform / course_focused.
   */
  const isCourseAllowed = useCallback(
    (courseId, title) => {
      if (!applySeatCatalogItemLock) return null;
      if (hasActiveFullPlatformRole || hasActiveCourseFocusedRole) return true;
      // While loading with empty cache, keep everything locked
      if (loading && !hasCourseAssignments && !professorCourseLock) return false;
      // Explicit: only active window assignments unlock a card
      return isProfessorCourseAllowed(
        assignments,
        { id: courseId, title },
      ) === true;
    },
    [
      applySeatCatalogItemLock,
      hasActiveFullPlatformRole,
      hasActiveCourseFocusedRole,
      assignments,
      loading,
      hasCourseAssignments,
      professorCourseLock,
    ]
  );

  const isDeviceAllowed = useCallback(
    (deviceId, title) => {
      if (!applySeatCatalogItemLock) return null;
      if (hasActiveFullPlatformRole || hasActiveDeviceFocusedRole) return true;
      if (loading && !hasDeviceAssignments) return false;
      const assigned = isProfessorDeviceAllowed(
        assignments,
        { id: deviceId, title }
      );
      if (assigned !== null) return assigned;
      return false;
    },
    [
      applySeatCatalogItemLock,
      hasActiveFullPlatformRole,
      hasActiveDeviceFocusedRole,
      assignments,
      loading,
      hasDeviceAssignments,
    ]
  );

  const isBmessenceAllowed = useCallback(
    (moduleId, title) => {
      if (!applySeatCatalogItemLock) return null;
      if (hasActiveFullPlatformRole || hasActiveBmessentialsFocusedRole)
        return true;
      if (loading && !hasBmessenceAssignments) return false;
      const assigned = isProfessorBmessenceAllowed(
        assignments,
        { id: moduleId, title }
      );
      if (assigned !== null) return assigned;
      return false;
    },
    [
      applySeatCatalogItemLock,
      hasActiveFullPlatformRole,
      hasActiveBmessentialsFocusedRole,
      assignments,
      loading,
      hasBmessenceAssignments,
    ]
  );

  return {
    loading,
    isStudent,
    isCourseOnlyStudent,
    isSeatStudentWithoutSubscription,
    applySeatCatalogItemLock,
    isStackSeatRole,
    mustUseLectureAssignmentsOnly,
    hasPersonalSubscription,
    hasActiveFullPlatformRole,
    assignments,
    activeCourseIds,
    assignedRole,
    professorCourseLock,
    isCourseAllowed,
    isDeviceAllowed,
    isBmessentialsAllowed: isBmessenceAllowed,
    hasCourseAssignments,
    hasDeviceAssignments,
    hasBmessenceAssignments,
    roleAllows,
    isAssignmentActive: (courseId) => {
      const a = assignments[courseId];
      return a ? isAssignmentActive(a) : false;
    },
  };
}

export { clearProfessorSeatAccessCache, cacheProfessorSeatAccess };
