import {
  doc,
  getDoc,
  setDoc,
  getDocs,
  query,
  where,
  writeBatch,
  serverTimestamp,
  increment,
  collection,
} from "firebase/firestore";
import { firestore } from "../firebase";

export const REFERRAL_UID_STORAGE_KEY = "bm_referral_uid";
export const REFERRAL_INVITE_SHOWN_KEY = "bm_referral_invite_shown";

const DEFAULT_BASE_URL = "https://bmessentia.com";
const REFERRAL_PARAM_PATTERN = /^ref-([a-zA-Z0-9_-]{8,128})$/;

export function buildReferralLink(userId, baseUrl = DEFAULT_BASE_URL) {
  const base = (baseUrl || DEFAULT_BASE_URL).replace(/\/$/, "");
  return `${base}/?ref-${userId}`;
}

export function parseReferrerIdFromParam(param) {
  if (!param) return null;
  const trimmed = param.toString().trim();
  const match = trimmed.match(REFERRAL_PARAM_PATTERN);
  if (match) return match[1];
  if (trimmed.toLowerCase().startsWith("ref-")) {
    const uid = trimmed.slice(4);
    return uid.length >= 8 ? uid : null;
  }
  return null;
}

export function parseReferrerIdFromUrl(search = window.location.search) {
  if (!search || search === "?") return null;
  const queryString = search.startsWith("?") ? search.slice(1) : search;
  const firstPart = queryString.split("&")[0];
  if (!firstPart) return null;

  if (!firstPart.includes("=")) {
    return parseReferrerIdFromParam(firstPart);
  }

  const params = new URLSearchParams(search);
  for (const [key, value] of params.entries()) {
    const fromKey = parseReferrerIdFromParam(key);
    if (fromKey) return fromKey;
    if (value) {
      const fromValue = parseReferrerIdFromParam(value);
      if (fromValue) return fromValue;
    }
  }
  return null;
}

export function parseReferrerIdFromLink(link) {
  if (!link?.trim()) return null;
  const trimmed = link.trim();
  try {
    const url = new URL(
      trimmed.startsWith("http")
        ? trimmed
        : `https://${trimmed.replace(/^\/+/, "")}`
    );
    const fromSearch = parseReferrerIdFromUrl(url.search);
    if (fromSearch) return fromSearch;
  } catch {
    // fall through to regex
  }
  const match = trimmed.match(/ref-([a-zA-Z0-9_-]{8,128})/);
  return match ? match[1] : null;
}

export function isValidReferrerUid(referrerUid, selfUid = null) {
  if (!referrerUid || typeof referrerUid !== "string") return false;
  if (referrerUid.length < 8 || referrerUid.length > 128) return false;
  if (selfUid && referrerUid === selfUid) return false;
  return true;
}

export function storeReferrerId(referrerId) {
  if (!referrerId) return;
  localStorage.setItem(REFERRAL_UID_STORAGE_KEY, referrerId);
}

export function getStoredReferrerId() {
  return localStorage.getItem(REFERRAL_UID_STORAGE_KEY);
}

export function clearStoredReferrerId() {
  localStorage.removeItem(REFERRAL_UID_STORAGE_KEY);
}

export function captureReferralFromUrl(search = window.location.search) {
  const referrerId = parseReferrerIdFromUrl(search);
  if (referrerId) {
    storeReferrerId(referrerId);
    return referrerId;
  }
  return null;
}

export async function processReferralSignup(refereeUid, referrerUid) {
  if (!isValidReferrerUid(referrerUid, refereeUid)) {
    return { ok: false, reason: "invalid" };
  }

  const signupId = `${referrerUid}_${refereeUid}`;
  const signupRef = doc(firestore, "referralSignups", signupId);

  try {
    const existing = await getDoc(signupRef);
    if (existing.exists()) {
      return { ok: false, reason: "duplicate" };
    }

    await setDoc(signupRef, {
      referrerUid,
      refereeUid,
      createdAt: serverTimestamp(),
      referrerRewarded: false,
    });

    return { ok: true };
  } catch (error) {
    console.error("processReferralSignup error:", error);
    return { ok: false, reason: "error" };
  }
}

export async function syncPendingReferralRewards(userId) {
  if (!userId) return 0;

  try {
    const pendingQuery = query(
      collection(firestore, "referralSignups"),
      where("referrerUid", "==", userId),
      where("referrerRewarded", "==", false)
    );
    const snap = await getDocs(pendingQuery);
    if (snap.empty) return 0;

    const batch = writeBatch(firestore);
    snap.docs.forEach((signupDoc) => {
      batch.update(signupDoc.ref, {
        referrerRewarded: true,
        rewardedAt: serverTimestamp(),
      });
    });

    const userRef = doc(firestore, "users", userId);
    batch.update(userRef, {
      referralSpinsAvailable: increment(snap.size),
      referralSignupCount: increment(snap.size),
    });

    await batch.commit();
    return snap.size;
  } catch (error) {
    console.error("syncPendingReferralRewards error:", error);
    return 0;
  }
}
