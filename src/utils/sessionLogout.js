import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { clearTasteSession } from "./tasteSystem";
import { resetVisitorTrackingForLogout } from "./visitorTracking";
import { clearProfessorSeatAccessCache } from "../hooks/useSeatStudentContentLock";
import {
  clearSacredStackJustCompleted,
  purgeStackChooseArtifacts,
} from "./stackOnboarding";
import { clearAccountDeletedGate } from "./accountDeletedGate";

const SESSION_KEYS = [
  "uid",
  "userId",
  "institute",
  "isInstitute",
  "instituteId",
  "instituteLicenseType",
  "licenseType",
  "isStudent",
  "institutionalSeatUser",
  "bulkUser",
  "tutorUid",
  "specialist",
];

const INSTITUTIONAL_SESSION_KEYS = [
  "institute",
  "isInstitute",
  "instituteId",
  "instituteLicenseType",
  "licenseType",
  "isStudent",
  "institutionalSeatUser",
  "institutionalUserId",
];

/** Drop leftover org/seat flags so a personal free-trial never opens the institute dashboard. */
export function clearInstitutionalSessionFlags() {
  INSTITUTIONAL_SESSION_KEYS.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  });
  try {
    clearProfessorSeatAccessCache();
  } catch {
    /* ignore */
  }
}

export async function logoutToGuest(navigate) {
  clearAccountDeletedGate();
  SESSION_KEYS.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  });

  // Mid stack-choose + logout must not leave closed-flow marks that bounce
  // guests between "/" and "/courses?from=stack-choose" forever.
  try {
    purgeStackChooseArtifacts();
    clearSacredStackJustCompleted();
  } catch {
    /* ignore */
  }

  clearTasteSession();
  resetVisitorTrackingForLogout();
  try {
    clearProfessorSeatAccessCache();
  } catch {
    /* ignore */
  }

  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error signing out:", error);
  }

  window.dispatchEvent(new CustomEvent("authChange"));

  if (typeof navigate === "function") {
    navigate("/", { replace: true });
    return;
  }
  window.location.assign("/");
}
