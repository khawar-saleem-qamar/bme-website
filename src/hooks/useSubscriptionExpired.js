import { useState, useEffect } from "react";
import { doc, getDoc, onSnapshot, updateDoc, Timestamp } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { firestore, auth } from "../firebase";

/**
 * Returns whether the current user's subscription or free trial is expired.
 * Expired = no active access: free trial ended, or subscription expiryDate in the past.
 * When expired, expiredRedirectPath is set by plan: monthly/free_trial -> bme-preview, 3_months/quarterly -> bme-cycles, yearly -> bme-architect.
 */
export function useSubscriptionExpired() {
  const [isExpired, setIsExpired] = useState(false);
  const [expiredRedirectPath, setExpiredRedirectPath] = useState("/bme-preview");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let userUnsub;

    const applyUserSnap = async (userDocRef, userSnap, isBulkLocal) => {
      if (cancelled) return;

      if (!userSnap.exists()) {
        setIsExpired(false);
        setLoading(false);
        return;
      }

      const data = userSnap.data();
      const sub = data.subscriptionPlan || {};
      const freeTrialExpired = data.freeTrialExpired === true;
      const expiryDate = sub.expiryDate?.toDate?.();
      const plan = sub.plan;
      const now = new Date();

      // No expiry date: do not treat as expired (avoids false redirects for new users or missing data)
      if (!expiryDate) {
        setIsExpired(false);
        setLoading(false);
        return;
      }

      // Only treat as expired when expiry is at least 1 minute in the past (avoids timezone/clock skew)
      const oneMinuteMs = 60 * 1000;
      if (expiryDate.getTime() < now.getTime() - oneMinuteMs) {
        // Bulk (free one-month) users are presented as a monthly free plan, so
        // route them to the standard preview/upsell rather than the yearly page.
        const path = isBulkLocal
          ? "/bme-preview"
          : plan === "yearly"
          ? "/bme-architect"
          : plan === "3_months" || plan === "quarterly"
          ? "/bme-cycles"
          : "/bme-preview";
        setExpiredRedirectPath(path);
        setIsExpired(true);
        setLoading(false);

        // Persist the expired status for bulk users (they have no auth session,
        // so useAppLogic's auth-based flip may not run for them).
        if (isBulkLocal && sub.status === "active") {
          try {
            await updateDoc(userDocRef, {
              "subscriptionPlan.status": "expired",
              "subscriptionPlan.updatedAt": Timestamp.now(),
            });
          } catch (e) {
            console.error("Failed to mark bulk subscription expired:", e);
          }
        }
        return;
      }

      if (plan === "free_trial" && freeTrialExpired) {
        setExpiredRedirectPath("/bme-preview");
        setIsExpired(true);
        setLoading(false);
        return;
      }

      setIsExpired(false);
      setLoading(false);
    };

    const check = async (user) => {
      if (typeof userUnsub === "function") {
        userUnsub();
        userUnsub = undefined;
      }

      const currentUser = user ?? auth.currentUser;

      // Resolve the uid to check. Authenticated users use their auth uid.
      // Bulk users are not in Firebase Auth — they log in with the Firestore doc
      // id stored in localStorage (flagged with bulkUser="true").
      let uid = currentUser?.uid || null;
      let isBulkLocal = false;
      if (!uid) {
        const lsUid = localStorage.getItem("uid");
        const lsBulk = localStorage.getItem("bulkUser") === "true";
        if (lsUid && lsBulk) {
          uid = lsUid;
          isBulkLocal = true;
        }
      }

      if (!uid) {
        setIsExpired(false);
        setLoading(false);
        return;
      }

      try {
        // Approved institutional users have full access without subscription
        // (only relevant for Firebase-authenticated users).
        if (currentUser) {
          const institutionalRef = doc(
            firestore,
            "Institutional",
            currentUser.uid
          );
          const institutionalSnap = await getDoc(institutionalRef);
          if (cancelled) return;
          const approved = institutionalSnap.data()?.approved;
          if (
            institutionalSnap.exists() &&
            (approved === "approved" || approved === true)
          ) {
            setIsExpired(false);
            setLoading(false);
            return;
          }
        }

        const userDocRef = doc(firestore, "users", uid);
        userUnsub = onSnapshot(
          userDocRef,
          (userSnap) => {
            applyUserSnap(userDocRef, userSnap, isBulkLocal);
          },
          (err) => {
            if (!cancelled) {
              console.error("useSubscriptionExpired:", err);
              setIsExpired(false);
              setLoading(false);
            }
          },
        );
      } catch (err) {
        if (!cancelled) {
          console.error("useSubscriptionExpired:", err);
          setIsExpired(false);
          setLoading(false);
        }
      }
    };

    const unsub = onAuthStateChanged(auth, (u) => check(u));
    // Bulk users log in without changing Firebase Auth state, so also react to the
    // app's custom authChange event (dispatched on login/logout).
    const onAuthChange = () => check(auth.currentUser);
    window.addEventListener("authChange", onAuthChange);
    return () => {
      cancelled = true;
      unsub();
      window.removeEventListener("authChange", onAuthChange);
      if (typeof userUnsub === "function") userUnsub();
    };
  }, []);

  return { isExpired, loading, expiredRedirectPath };
}
