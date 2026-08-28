import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { firestore } from "../firebase";
import { getOrCreateVisitorId } from "./visitorTracking";

/**
 * Admin Company Reports feed row (AUG21 Voice 11).
 * Types: taste | free_trial | paid
 */
export async function writeCompanyReport(entry = {}) {
  const type = String(entry.type || "").trim();
  if (!type) return null;

  try {
    const ref = await addDoc(collection(firestore, "companyReports"), {
      type,
      email: entry.email || null,
      tasteType: entry.tasteType || null,
      plan: entry.plan || null,
      amount:
        entry.amount != null && entry.amount !== ""
          ? Number(entry.amount)
          : null,
      userId: entry.userId || null,
      visitorId: entry.visitorId || getOrCreateVisitorId() || null,
      itemId: entry.itemId || null,
      itemTitle: entry.itemTitle || null,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    console.warn("companyReports write skipped:", err?.message || err);
    return null;
  }
}

export async function reportTasteStarted({
  tasteType,
  itemId,
  itemTitle,
} = {}) {
  return writeCompanyReport({
    type: "taste",
    tasteType: tasteType || null,
    itemId: itemId || null,
    itemTitle: itemTitle || null,
  });
}

export async function reportFreeTrialCreated({ email, userId } = {}) {
  return writeCompanyReport({
    type: "free_trial",
    email: email || null,
    userId: userId || null,
    plan: "free_trial",
    amount: 0,
  });
}

export async function reportPaidSubscription({
  email,
  userId,
  plan,
  amount,
} = {}) {
  return writeCompanyReport({
    type: "paid",
    email: email || null,
    userId: userId || null,
    plan: plan || null,
    amount: amount != null ? Number(amount) : null,
  });
}
