import { useState, useEffect } from "react";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { firestore, auth } from "../firebase";
import { isYearlySubscriptionPlan } from "../utils/bulkAccessUtils";

const toMillis = (value) => {
  if (!value) return null;
  if (typeof value === "number") return value;
  if (value?.toDate) return value.toDate().getTime();
  if (value instanceof Date) return value.getTime();
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
};

/**
 * Checks if the user's current custom stack has expired (past createdAt + duration days).
 * If expired, marks stack active: false and returns redirect path.
 * - 3 month / quarterly plan -> redirect to /bme-cycles
 * - 1 month plan -> redirect to /bme-preview
 */
export function useStackExpiration() {
  const [redirectPath, setRedirectPath] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const check = async (user) => {
      setRedirectPath(null);
      const currentUser = user ?? auth.currentUser;
      if (!currentUser) {
        setLoading(false);
        return;
      }

      try {
        const userDocRef = doc(firestore, "users", currentUser.uid);
        const userSnap = await getDoc(userDocRef);
        if (cancelled) return;

        const userData = userSnap.exists() ? userSnap.data() : null;
        const selected = userData?.selectedPrebuildStack || null;
        const subscription = userData?.subscriptionPlan || null;
        const plan = subscription?.plan || null;

        const expiryMs = toMillis(subscription?.expiryDate);
        const isPaidSubscription =
          plan && plan !== "free_trial" && subscription?.status === "active";
        const isSubscriptionActive =
          isPaidSubscription &&
          (!expiryMs || expiryMs > Date.now() - 60 * 1000);

        // A paid subscription that is still active should not be redirected to
        // the expired-stack upsell page. Subscription expiry is handled by
        // useSubscriptionExpired; this guard should not override active access.
        if (isSubscriptionActive) {
          setLoading(false);
          return;
        }

        // Yearly / Architect users are not redirected when stack expires; they stay on My Stack and can rebuild
        if (isYearlySubscriptionPlan(subscription)) {
          setLoading(false);
          return;
        }

        if (!selected?.customStack || !selected.stackId) {
          setLoading(false);
          return;
        }

        const stackRef = doc(
          firestore,
          "users",
          currentUser.uid,
          "customStack",
          selected.stackId
        );
        const stackSnap = await getDoc(stackRef);
        if (cancelled) return;

        if (!stackSnap.exists()) {
          setLoading(false);
          return;
        }

        const d = stackSnap.data();
        const durationDays = typeof d.duration === "number" ? d.duration : 30;
        const createdAt = d.createdAt?.toDate?.() || null;
        const active = d.active !== false;

        const now = new Date();
        let path = plan === "monthly" ? "/bme-preview" : "/bme-cycles";
        if (plan === "3_months" || plan === "quarterly") {
          const expiryDate = userSnap.exists() ? userSnap.data().subscriptionPlan?.expiryDate?.toDate?.() : null;
          if (expiryDate) {
            const start = new Date(expiryDate);
            start.setDate(start.getDate() - 90);
            const daysSinceStart = (now - start) / (24 * 60 * 60 * 1000);
            const cyclesCompleted = Math.floor(daysSinceStart / 30);
            if (cyclesCompleted >= 3) path = "/bme-cycles?tab=higher";
            else if (cyclesCompleted === 2) path = "/bme-cycles?tab=cycle-two-complete";
          }
        }

        if (!active) {
          setRedirectPath(path);
          setLoading(false);
          return;
        }

        if (!createdAt) {
          setLoading(false);
          return;
        }

        const expiresAt = new Date(createdAt);
        expiresAt.setDate(expiresAt.getDate() + durationDays);
        // Only treat as expired when at least 1 minute past (avoids timezone/clock skew)
        const oneMinuteMs = 60 * 1000;
        if (expiresAt.getTime() < now.getTime() - oneMinuteMs) {
          await updateDoc(stackRef, { active: false });
          if (!cancelled) setRedirectPath(path);
        }
      } catch (err) {
        if (!cancelled) console.error("useStackExpiration:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const unsub = onAuthStateChanged(auth, (u) => {
      check(u);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  return { redirectPath, loading };
}
