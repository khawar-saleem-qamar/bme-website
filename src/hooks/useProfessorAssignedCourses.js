import { useState, useEffect, useMemo, useCallback } from "react";
import { doc, onSnapshot, getDoc } from "firebase/firestore";
import { firestore } from "../firebase";
import {
  normalizeStudentAssignments,
  mergeAllMaterialAssignments,
  getActiveAssignedCourseIds,
  applyProfessorCourseAccess,
  isAssignmentActive,
  getAssignmentStatus,
  hasMaterialAssignments,
  MATERIAL_TYPES,
} from "../utils/professorCourseUtils";

const LS_ASSIGNMENTS = "professorAssignedCourses";
const LS_LOCK = "professorCourseLock";
const LS_ROLE = "studentAssignedRole";

const readCache = () => {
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
};

export const cacheProfessorSeatAccess = ({
  professorAssignedCourses,
  professorAssignedDevices,
  professorAssignedBmessentials,
  professorCourseLock,
  assignedRole,
} = {}) => {
  if (typeof window === "undefined") return;
  const normalized = mergeAllMaterialAssignments({
    professorAssignedCourses,
    professorAssignedDevices,
    professorAssignedBmessentials,
  });
  localStorage.setItem(LS_ASSIGNMENTS, JSON.stringify(normalized));
  const catalogOrStackRole =
    assignedRole === "full_platform" ||
    assignedRole === "course_focused" ||
    assignedRole === "device_focused" ||
    assignedRole === "bmessentials_focused" ||
    assignedRole === "prebuilt_stacks" ||
    assignedRole === "scratch_stacks";
  // Trust caller lock for catalog/stack unlock roles (do not OR leftovers).
  const lock = catalogOrStackRole
    ? professorCourseLock === true
    : professorCourseLock === true ||
      Object.keys(normalized).length > 0 ||
      assignedRole === "no_access";
  localStorage.setItem(LS_LOCK, lock ? "true" : "false");
  if (assignedRole) localStorage.setItem(LS_ROLE, assignedRole);
};

export const clearProfessorSeatAccessCache = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(LS_ASSIGNMENTS);
  localStorage.removeItem(LS_LOCK);
  localStorage.removeItem(LS_ROLE);
};

/**
 * Loads professor-assigned courses for the current institutional student.
 * Uses Firestore seat doc + localStorage cache (critical for CSV seat users
 * who may not have a Firebase Auth session).
 */
export function useProfessorAssignedCourses() {
  const uid =
    typeof window !== "undefined" ? localStorage.getItem("uid") : null;
  const instituteIdFromStorage =
    typeof window !== "undefined"
      ? localStorage.getItem("instituteId")
      : null;
  const isStudent =
    typeof window !== "undefined"
      ? localStorage.getItem("isStudent") === "true"
      : false;

  const cached = readCache();
  const [assignments, setAssignments] = useState(cached.assignments);
  const [professorCourseLock, setProfessorCourseLock] = useState(cached.lock);
  const [assignedRole, setAssignedRole] = useState(cached.role);
  const [instituteId, setInstituteId] = useState(instituteIdFromStorage);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid || !isStudent) {
      setAssignments({});
      setProfessorCourseLock(false);
      setAssignedRole(null);
      setInstituteId(null);
      setLoading(false);
      return;
    }

    // Seed from cache immediately so locks apply before Firestore returns
    const seed = readCache();
    if (Object.keys(seed.assignments).length > 0 || seed.lock) {
      setAssignments(seed.assignments);
      setProfessorCourseLock(seed.lock);
      setAssignedRole(seed.role);
    }

    let cancelled = false;
    let unsub = null;

    const applySeatData = (data) => {
      if (!data) return;
      const normalized = mergeAllMaterialAssignments(data);
      const role = data.assignedRole || null;
      const lock =
        data.professorCourseLock === true ||
        Object.keys(normalized).length > 0 ||
        role === "course_focused";
      setAssignments(normalized);
      setProfessorCourseLock(lock);
      setAssignedRole(role);
      cacheProfessorSeatAccess({
        professorAssignedCourses: data.professorAssignedCourses,
        professorAssignedDevices: data.professorAssignedDevices,
        professorAssignedBmessentials: data.professorAssignedBmessentials,
        professorCourseLock: lock,
        assignedRole: role,
      });
    };

    const resolve = async () => {
      let orgId = instituteIdFromStorage || null;
      if (!orgId) {
        try {
          const userSnap = await getDoc(doc(firestore, "users", uid));
          if (cancelled) return;
          const data = userSnap.exists() ? userSnap.data() : {};
          orgId = data.institutionalOrgId || data.instituteId || null;
          // Fallback: lock fields may live on users/{uid} for seat students
          if (data.professorAssignedCourses || data.professorAssignedDevices || data.professorAssignedBmessentials || data.professorCourseLock) {
            applySeatData(data);
          }
        } catch {
          // keep cache
        }
      }

      if (!orgId) {
        if (!cancelled) {
          setInstituteId(null);
          setLoading(false);
        }
        return;
      }

      if (!cancelled) setInstituteId(orgId);

      const seatRef = doc(firestore, "Institutional", orgId, "allUsers", uid);
      unsub = onSnapshot(
        seatRef,
        (snap) => {
          if (cancelled) return;
          if (!snap.exists()) {
            setLoading(false);
            return;
          }
          applySeatData(snap.data());
          setLoading(false);
        },
        async () => {
          // Snapshot denied — try one-shot getDoc, then users/{uid} mirror
          try {
            const snap = await getDoc(seatRef);
            if (!cancelled && snap.exists()) {
              applySeatData(snap.data());
            } else {
              const userSnap = await getDoc(doc(firestore, "users", uid));
              if (!cancelled && userSnap.exists()) {
                applySeatData(userSnap.data());
              }
            }
          } catch {
            // keep localStorage cache
          } finally {
            if (!cancelled) setLoading(false);
          }
        }
      );
    };

    resolve();
    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [uid, isStudent, instituteIdFromStorage]);

  const activeCourseIds = useMemo(
    () => getActiveAssignedCourseIds(assignments),
    [assignments]
  );

  /** Student may only use professor-assigned courses (not devices/BMEssence). */
  const isLockedToAssignedCourses = useMemo(() => {
    if (professorCourseLock) return true;
    if (assignedRole === "course_focused") return true;
    return hasMaterialAssignments(assignments, MATERIAL_TYPES.COURSE);
  }, [professorCourseLock, assignedRole, assignments]);

  const checkCourseAccess = useCallback(
    (defaultAccessible, course) => {
      if (!isLockedToAssignedCourses) return defaultAccessible;
      // Locked students: only explicitly active assigned courses
      return applyProfessorCourseAccess(assignments, false, {
        id: course?.id ?? course?.courseId,
        title: course?.title ?? course,
      });
    },
    [assignments, isLockedToAssignedCourses]
  );

  const isCourseAssignedActive = useCallback(
    (courseId, title) => {
      if (!isLockedToAssignedCourses) return true;
      return (
        applyProfessorCourseAccess(assignments, false, {
          id: courseId,
          title,
        }) === true
      );
    },
    [assignments, isLockedToAssignedCourses]
  );

  const getCourseAssignment = useCallback(
    (courseId) => assignments[courseId] || null,
    [assignments]
  );

  const assignmentList = useMemo(
    () =>
      Object.values(assignments).map((a) => ({
        ...a,
        liveStatus: getAssignmentStatus(a),
        isActive: isAssignmentActive(a),
      })),
    [assignments]
  );

  return {
    loading,
    assignments,
    assignmentList,
    activeCourseIds,
    isLockedToAssignedCourses,
    professorCourseLock,
    assignedRole,
    instituteId,
    checkCourseAccess,
    isCourseAssignedActive,
    getCourseAssignment,
  };
}
