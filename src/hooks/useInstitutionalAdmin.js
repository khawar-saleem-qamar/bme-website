import { useState, useEffect } from "react";
import {
  doc,
  getDoc,
  getDocs,
  collection,
  onSnapshot,
  updateDoc,
} from "firebase/firestore";
import { firestore } from "../firebase";
import { getDashboardOptionSlugs } from "../B2B/DashboardSkeleton/dashboardOptions";
import { clearProfessorSeatAccessCache } from "./useProfessorAssignedCourses";

const DEAL_STATES = [
  "pending_review",
  "approved_pre_activation",
  "active",
  "expired",
  "deactivated",
];

/** Find this user's admin entry by uid first, then by email (handles admins invited
 * by email before they had an account, whose entry.uid may still be null/stale). */
function findAdminEntry(admins, uid, email) {
  const list = Array.isArray(admins) ? admins : [];
  const byUid = list.find(
    (a) => typeof a === "object" && a && a.uid && a.uid === uid
  );
  if (byUid) return byUid;
  if (!email) return null;
  const emailNorm = email.toLowerCase();
  return (
    list.find((a) => {
      const aEmail = typeof a === "object" && a ? a.email : typeof a === "string" ? a : null;
      return aEmail && aEmail.toLowerCase() === emailNorm;
    }) || null
  );
}

/** Backfill a matched-by-email admin entry with the resolved uid so future
 * uid-based lookups (including login redirect) work without rescanning. */
async function backfillAdminUid(orgId, admins, matchedEntry, uid) {
  if (!orgId || matchedEntry?.uid === uid) return;
  try {
    const next = (admins || []).map((a) => {
      const aEmail = typeof a === "object" && a ? a.email : typeof a === "string" ? a : null;
      const matchEmail = typeof matchedEntry === "object" ? matchedEntry?.email : matchedEntry;
      if (aEmail && matchEmail && aEmail.toLowerCase() === matchEmail.toLowerCase()) {
        return typeof a === "object" && a ? { ...a, uid } : { email: a, uid, role: "sub" };
      }
      return a;
    });
    await updateDoc(doc(firestore, "Institutional", orgId), { admins: next });
  } catch {
    /* best-effort backfill; live snapshot already reflects the correct role this session */
  }
}

/** True when this uid/email is the owner or listed in orgData.admins. */
function membershipMatch(orgData, orgSnapId, uid, email) {
  if (!orgData) return false;
  if (orgSnapId === uid) return true;
  return !!findAdminEntry(orgData.admins, uid, email);
}

/**
 * Returns org admin and internal admin state for the institutional dashboard.
 * - isOrgAdmin: owner or listed in Institutional.admins (main or sub)
 * - isMainAdmin: owner or admins[].role === "main" — always full dashboard access
 * - isSubAdmin: admins[].role === "sub"
 * - isInternalAdmin: users/{uid}.isInternalAdmin === true
 * - orgDoc: Institutional doc for current user's org
 *
 * Resolves the org id defensively: trusts localStorage.instituteId first, but if
 * that org doc doesn't actually list this uid/email, it scans the Institutional
 * collection (like login) to find the correct org and repairs localStorage.
 */
export function useInstitutionalAdmin() {
  const uid = typeof window !== "undefined" ? localStorage.getItem("uid") : null;
  const [orgDoc, setOrgDoc] = useState(null);
  const [isOrgAdmin, setIsOrgAdmin] = useState(false);
  const [isMainAdmin, setIsMainAdmin] = useState(false);
  const [isSubAdmin, setIsSubAdmin] = useState(false);
  const [isInternalAdmin, setIsInternalAdmin] = useState(false);
  const [allowedOptions, setAllowedOptions] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setOrgDoc(null);
      setIsOrgAdmin(false);
      setIsMainAdmin(false);
      setIsSubAdmin(false);
      setIsInternalAdmin(false);
      setAllowedOptions(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let unsub = null;

    const applyOrgSnapshot = (snap, email) => {
      if (cancelled) return;
      if (snap.exists()) {
        const data = snap.data();
        setOrgDoc({ id: snap.id, ...data });
        const admins = data?.admins || [];
        const entry = findAdminEntry(admins, uid, email);
        const isOwner = snap.id === uid;
        const isInAdmins = !!entry;
        setIsOrgAdmin(isOwner || isInAdmins);

        if (entry && entry.uid !== uid) {
          backfillAdminUid(snap.id, admins, entry, uid);
        }

        // A confirmed org admin (main or sub) is never a Firestore-only seat
        // student. Wipe any stale seat-student flags/cache left over from a
        // previous seat session on this browser, otherwise useSeatStudentContentLock
        // wrongly locks courses/devices for this admin.
        if ((isOwner || isInAdmins) && typeof window !== "undefined") {
          if (
            localStorage.getItem("isStudent") === "true" ||
            localStorage.getItem("institutionalSeatUser") === "true"
          ) {
            localStorage.removeItem("isStudent");
            localStorage.removeItem("institutionalSeatUser");
            clearProfessorSeatAccessCache();
          }
        }

        let role = null;
        if (isOwner) {
          role = "main";
        } else if (entry && typeof entry === "object") {
          // Only explicit role:"main" is main; legacy / missing → sub
          role = entry.role === "main" ? "main" : "sub";
        } else if (entry) {
          // Legacy string (email-only) entries are always sub-admins.
          role = "sub";
        }

        setIsMainAdmin(role === "main");
        setIsSubAdmin(role === "sub");

        // Owner and all main admins always have full access (null).
        if (isOwner || role === "main") {
          setAllowedOptions(null);
        } else if (entry && typeof entry === "object" && Array.isArray(entry.allowedOptions)) {
          let opts =
            role === "sub"
              ? entry.allowedOptions.filter((s) => s !== "org-admins")
              : entry.allowedOptions;
          // Course Configuration is required for all sub-admins
          if (role === "sub" && !opts.includes("course-configuration")) {
            opts = [...opts, "course-configuration"];
          }
          setAllowedOptions(opts);
        } else if (role === "sub") {
          const license = (
            data.LicenseType ||
            data.licenseType ||
            ""
          ).toLowerCase();
          const isEnt = license.includes("enterprise");
          const opts = getDashboardOptionSlugs(isEnt).filter(
            (s) => s !== "org-admins"
          );
          if (!opts.includes("course-configuration")) {
            opts.push("course-configuration");
          }
          setAllowedOptions(opts);
        } else {
          setAllowedOptions(null);
        }
      } else {
        setOrgDoc(null);
        setIsOrgAdmin(false);
        setIsMainAdmin(false);
        setIsSubAdmin(false);
        setAllowedOptions(null);
      }
    };

    const resolveAndSubscribe = async () => {
      let email = "";
      try {
        const userSnap = await getDoc(doc(firestore, "users", uid));
        if (cancelled) return;
        if (userSnap.exists()) {
          const d = userSnap.data();
          email = (d?.email || "").toLowerCase();
          setIsInternalAdmin(d?.isInternalAdmin === true);
        } else {
          setIsInternalAdmin(false);
        }
      } catch {
        if (!cancelled) setIsInternalAdmin(false);
      }
      if (cancelled) return;

      // Org doc id: for owner it's their uid; for assigned admins it's instituteId (set at login)
      let orgId =
        typeof window !== "undefined"
          ? localStorage.getItem("instituteId") || uid
          : uid;

      // Verify the cached org id actually lists this user. If not (stale/incorrect
      // localStorage — e.g. this browser previously hosted a different account, or
      // the admin was invited by email before their uid was known), rescan.
      try {
        const candidateSnap = await getDoc(doc(firestore, "Institutional", orgId));
        const candidateData = candidateSnap.exists() ? candidateSnap.data() : null;
        const confirmed = membershipMatch(candidateData, candidateSnap.id, uid, email);
        if (!confirmed) {
          const allOrgsSnap = await getDocs(collection(firestore, "Institutional"));
          if (cancelled) return;
          const match = allOrgsSnap.docs.find((d) =>
            membershipMatch(d.data(), d.id, uid, email)
          );
          if (match) {
            orgId = match.id;
            if (typeof window !== "undefined") {
              localStorage.setItem("instituteId", orgId);
            }
          }
        }
      } catch {
        /* fall through with the cached orgId — onSnapshot below will 404 gracefully */
      }
      if (cancelled) return;

      const instRef = doc(firestore, "Institutional", orgId);
      unsub = onSnapshot(
        instRef,
        (snap) => {
          applyOrgSnapshot(snap, email);
          if (!cancelled) setLoading(false);
        },
        () => {
          if (!cancelled) {
            setOrgDoc(null);
            setIsOrgAdmin(false);
            setIsMainAdmin(false);
            setIsSubAdmin(false);
            setAllowedOptions(null);
            setLoading(false);
          }
        }
      );
    };

    resolveAndSubscribe().catch(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [uid]);

  return {
    uid,
    orgDoc,
    isOrgAdmin,
    isMainAdmin,
    isSubAdmin,
    isInternalAdmin,
    allowedOptions,
    loading,
    DEAL_STATES,
  };
}
