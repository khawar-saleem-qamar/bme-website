import {
  Timestamp,
  addDoc,
  collection,
  doc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { firestore, auth } from "../firebase";
import { trackTasteEvent } from "./tasteSystem";
import { restoreDocumentScroll, restoreDocumentScrollSoon } from "./restoreDocumentScroll";
import { clearInstitutionalSessionFlags } from "./sessionLogout";
import { reportFreeTrialCreated } from "./companyReports";

const TRIAL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Activate a 7-day free trial on the user doc — no Stripe / checkout.
 * Mirrors the former cloud-function free-trial write.
 */
export async function activateFreeTrial(userId, opts = {}) {
  if (!userId) throw new Error("activateFreeTrial: userId required");

  clearInstitutionalSessionFlags();

  const expiryDate = Timestamp.fromDate(new Date(Date.now() + TRIAL_MS));
  const checkoutSessionId = `free_trial_${Date.now()}_${userId}`;

  await setDoc(
    doc(firestore, "users", userId),
    {
      subscriptionPlan: {
        plan: "free_trial",
        status: "active",
        updatedAt: serverTimestamp(),
        checkoutSessionId,
        expiryDate,
        amount: 0,
        interval: "7_days",
        vatAmount: 0,
      },
      upgradedMonthlyToYearly: false,
      freeTrialExpired: false,
      isInstitute: false,
      institutionalSeatUser: false,
      institutionalOrgId: null,
      instituteId: null,
    },
    { merge: true },
  );

  try {
    await addDoc(collection(firestore, "paymentHistory"), {
      userId,
      plan: "free_trial",
      status: "active",
      checkoutSessionId,
      createdAt: serverTimestamp(),
      expiryDate,
      amount: 0,
      interval: "7_days",
      vatAmount: 0,
    });
  } catch (err) {
    console.warn("paymentHistory write skipped:", err?.message || err);
  }

  try {
    if (localStorage.getItem("bme_trial_start_tracked") !== "true") {
      localStorage.setItem("bme_trial_start_tracked", "true");
      await trackTasteEvent("trial_started");
    }
  } catch {
    /* analytics optional */
  }

  try {
    const email =
      opts.email ||
      auth.currentUser?.email ||
      null;
    await reportFreeTrialCreated({ email, userId });
  } catch {
    /* company report optional */
  }

  return { expiryDate, checkoutSessionId };
}

/** Resume URL after trial onboarding (taste return → dashboard). */
export function getPostTrialEnterPath() {
  try {
    restoreDocumentScrollSoon();
  } catch {
    /* ignore */
  }
  try {
    const fromSession = sessionStorage.getItem("bme_taste_return");
    if (fromSession && fromSession.startsWith("/")) return fromSession;
  } catch {
    /* ignore */
  }
  try {
    const fromLocal = localStorage.getItem("bme_taste_resume_url");
    if (fromLocal && fromLocal.startsWith("/")) return fromLocal;
  } catch {
    /* ignore */
  }
  return "/userDashboard";
}

export function clearTasteReturnMarkers() {
  try {
    sessionStorage.removeItem("bme_taste_return");
  } catch {
    /* ignore */
  }
  try {
    restoreDocumentScrollSoon();
  } catch {
    /* ignore */
  }
}
