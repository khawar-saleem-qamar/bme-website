import { useState, useEffect } from "react";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { firestore } from "../firebase";

/** Valid accessOption values stored per-user on Institutional/{orgId}/allUsers/{uid}. */
export const ACCESS_OPTIONS = [
  { id: "no_access", label: "Lecture assignments only" },
  { id: "prebuilt_stacks", label: "Pre-built stacks only" },
  { id: "scratch_stacks", label: "Build-from-scratch stacks allowed" },
  { id: "full_platform", label: "Full platform access" },
  { id: "device_focused", label: "Device-focused access" },
  { id: "course_focused", label: "Course-focused access" },
  { id: "bmessentials_focused", label: "BMEssentials-focused access" },
];

const VALID_IDS = new Set(ACCESS_OPTIONS.map((o) => o.id));

/**
 * Returns the current user's individually-assigned access option from
 * Institutional/{orgId}/allUsers/{uid}.  Used to restrict dashboard sidebar
 * and routes for institutional students.
 *
 * Uses onSnapshot for real-time updates so that changes (e.g. userStackChosen
 * toggled by the stack builder or by the admin) are reflected immediately
 * without requiring a page reload.
 */
export function useInstitutionalAccessOption() {
  const uid =
    typeof window !== "undefined" ? localStorage.getItem("uid") : null;
  const instituteIdFromStorage =
    typeof window !== "undefined" ? localStorage.getItem("instituteId") : null;
  const isStudent =
    typeof window !== "undefined"
      ? localStorage.getItem("isStudent") === "true"
      : false;

  const [accessOption, setAccessOption] = useState(null);
  const [prebuiltOption, setPrebuiltOption] = useState(null);
  const [adminAssignedStackId, setAdminAssignedStackId] = useState(null);
  const [userStackChosen, setUserStackChosen] = useState(false);
  const [orgId, setOrgId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPersonalFreeTrial, setIsPersonalFreeTrial] = useState(false);

  useEffect(() => {
    if (!uid) {
      setAccessOption(null);
      setPrebuiltOption(null);
      setAdminAssignedStackId(null);
      setUserStackChosen(false);
      setOrgId(null);
      setIsPersonalFreeTrial(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let unsubscribe = null;

    const resolve = async () => {
      let orgIdResolved = instituteIdFromStorage || null;
      const userSnap = await getDoc(doc(firestore, "users", uid));
      if (cancelled) return;
      const data = userSnap.exists() ? userSnap.data() : {};
      if (data.subscriptionPlan?.plan === "free_trial") {
        if (!cancelled) {
          setIsPersonalFreeTrial(true);
          setAccessOption(null);
          setPrebuiltOption(null);
          setAdminAssignedStackId(null);
          setUserStackChosen(false);
          setOrgId(null);
        }
        setLoading(false);
        return;
      }
      if (!cancelled) setIsPersonalFreeTrial(false);
      if (!orgIdResolved) {
        orgIdResolved =
          data.institutionalOrgId || data.instituteId || null;
      }

      const isInstitutionalUser = !!(isStudent && orgIdResolved);
      if (!isInstitutionalUser || !orgIdResolved) {
        if (!cancelled) {
          setAccessOption(null);
          setPrebuiltOption(null);
          setAdminAssignedStackId(null);
          setUserStackChosen(false);
          setOrgId(null);
        }
        setLoading(false);
        return;
      }

      const roleDocRef = doc(
        firestore, "Institutional", orgIdResolved, "allUsers", uid
      );

      unsubscribe = onSnapshot(roleDocRef, (snap) => {
        if (cancelled) return;

        if (!snap.exists()) {
          setAccessOption("no_access");
          setPrebuiltOption(null);
          setAdminAssignedStackId(null);
          setUserStackChosen(false);
          setOrgId(orgIdResolved);
          setLoading(false);
          return;
        }

        const roleData = snap.data();
        const raw = roleData.assignedRole;
        const option = raw && VALID_IDS.has(raw) ? raw : "no_access";

        setAccessOption(option);
        setPrebuiltOption(roleData.prebuiltOption || null);
        setAdminAssignedStackId(roleData.adminAssignedStackId || null);
        setUserStackChosen(roleData.userStackChosen === true);
        setOrgId(orgIdResolved);
        setLoading(false);
      });
    };

    resolve();
    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [uid, isStudent, instituteIdFromStorage]);

  const isInstitutionalUser = !!(
    !isPersonalFreeTrial &&
    uid &&
    (instituteIdFromStorage || orgId) &&
    isStudent
  );

  return {
    accessOption: accessOption || (isStudent && !isPersonalFreeTrial ? "no_access" : "full_platform"),
    prebuiltOption,
    adminAssignedStackId,
    userStackChosen,
    orgId,
    isInstitutionalUser,
    loading,
  };
}
