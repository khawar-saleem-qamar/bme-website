/** Sticky hard-gate: logged-in but users/{uid} missing in Firestore. */

const KEY = "bm_account_deleted_uid";

export function getAccountDeletedGateUid() {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function markAccountDeletedGate(uid) {
  if (!uid) return;
  try {
    sessionStorage.setItem(KEY, String(uid));
  } catch {
    /* ignore */
  }
}

export function clearAccountDeletedGate() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function isAccountDeletedGateActive(uid) {
  if (!uid) return false;
  return getAccountDeletedGateUid() === String(uid);
}

/**
 * True when this session is expected to have a `users/{uid}` profile.
 * Tutors / institute admins / seat students are excluded (they may not have users/{uid}).
 */
export function requiresUsersCollectionDoc() {
  if (typeof window === "undefined") return false;
  try {
    if (localStorage.getItem("tutorUid")) return false;

    if (
      localStorage.getItem("isStudent") === "true" &&
      localStorage.getItem("instituteId")
    ) {
      return false;
    }

    const isInstitute =
      localStorage.getItem("institute") === "true" ||
      localStorage.getItem("isInstitute") === "true";
    const hasLicense =
      !!localStorage.getItem("instituteId") ||
      !!localStorage.getItem("instituteLicenseType") ||
      !!localStorage.getItem("licenseType");
    if (isInstitute && hasLicense) return false;
  } catch {
    /* ignore */
  }
  return true;
}

/** @deprecated use requiresUsersCollectionDoc */
export function isPersonalUserSession() {
  return requiresUsersCollectionDoc();
}

/** Resolve logged-in uid from localStorage and/or Firebase Auth. */
export function resolveLoggedInUid(authUser) {
  try {
    const fromStorage =
      localStorage.getItem("uid") || localStorage.getItem("userId") || "";
    if (fromStorage) return String(fromStorage);
  } catch {
    /* ignore */
  }
  if (authUser?.uid) return String(authUser.uid);
  return "";
}
