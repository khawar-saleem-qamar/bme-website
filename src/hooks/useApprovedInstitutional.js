import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../firebase";

/**
 * Returns whether the current user is an approved institutional user.
 * True when their org (Institutional/{orgId}) exists and is approved, where orgId is:
 * (1) Org owner / any org admin (main or sub): localStorage.instituteId (set at login to the
 *     org's doc id for owner, main admins, and sub-admin professors alike), or
 * (2) Institutional seat student: instituteId/institutionalOrgId from localStorage or users/{uid}.
 * So students/professors in approved orgs (e.g. accessOption full_platform) get full access;
 * lock logic uses this. Seat students with an explicit Course Configuration assignment are
 * gated earlier by useSeatStudentContentLock, which is checked before this flag matters.
 */
export function useApprovedInstitutional() {
  const [isApprovedInstitutional, setIsApprovedInstitutional] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const uid =
      typeof window !== "undefined" ? localStorage.getItem("uid") : null;
    const instituteIdFromStorage =
      typeof window !== "undefined"
        ? localStorage.getItem("instituteId")
        : null;

    if (!uid) {
      setIsApprovedInstitutional(false);
      setLoading(false);
      return;
    }

    const check = async () => {
      try {
        // (1) Owner or any org admin (main/sub): localStorage.instituteId is set to the
        // org's doc id at login for all of these account kinds.
        let orgId = instituteIdFromStorage || null;

        // (2) Fallback: resolve from users/{uid} (seat students, or stale/missing cache)
        if (!orgId) {
          const userSnap = await getDoc(doc(firestore, "users", uid));
          if (cancelled) return;
          const data = userSnap.exists() ? userSnap.data() : {};
          orgId = data.institutionalOrgId || data.instituteId || null;
        }

        if (!orgId) {
          setIsApprovedInstitutional(false);
          setLoading(false);
          return;
        }

        const orgSnap = await getDoc(doc(firestore, "Institutional", orgId));
        if (cancelled) return;
        const orgApproved = orgSnap.data()?.approved;
        setIsApprovedInstitutional(
          orgSnap.exists() &&
            (orgApproved === "approved" || orgApproved === true)
        );
      } catch (err) {
        if (!cancelled) console.error("useApprovedInstitutional:", err);
        setIsApprovedInstitutional(false);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    check();
    return () => {
      cancelled = true;
    };
  }, []);

  return { isApprovedInstitutional, loading };
}
