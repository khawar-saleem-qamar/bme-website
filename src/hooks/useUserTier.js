import { useState, useEffect } from "react";
import { firestore } from "../firebase";
import { doc, onSnapshot } from "firebase/firestore";
import { isYearlySubscriptionPlan } from "../utils/bulkAccessUtils";
import sward from "../B2B/assets/t.webp";

export const useUserTier = (userId = null) => {
  const [currentTier, setCurrentTier] = useState("normal");
  const [isVerified, setIsVerified] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasYearlySubscription, setHasYearlySubscription] = useState(false);

  useEffect(() => {
    // If no userId provided, use the current user from localStorage
    const targetUserId = userId || localStorage.getItem("uid");

    if (!targetUserId) {
      console.warn("No userId found");
      setIsLoading(false);
      return;
    }

    const userDocRef = doc(firestore, "users", targetUserId);

    const unsubscribe = onSnapshot(
      userDocRef,
      (userDocSnap) => {
        try {
          if (userDocSnap.exists()) {
            const userData = userDocSnap.data();

            // Check multiple possible fields for tier
            const tier = userData.currentTier || userData.tier || "normal";
            setCurrentTier(tier);
            setIsVerified(userData.verified || false);
            // Yearly subscription badge (top priority over tier badge)
            const sub = userData.subscriptionPlan;
            const yearlyActive =
              sub &&
              isYearlySubscriptionPlan(sub) &&
              sub.status === "active";
            setHasYearlySubscription(!!yearlyActive);
          } else {
            console.warn(`No user document found for userId: ${targetUserId}`);
            setCurrentTier("normal");
            setIsVerified(false);
            setHasYearlySubscription(false);
          }
        } catch (error) {
          console.error(
            `Error processing user data for ${targetUserId}:`,
            error,
          );
          setCurrentTier("normal");
          setIsVerified(false);
          setHasYearlySubscription(false);
        } finally {
          setIsLoading(false);
        }
      },
      (error) => {
        console.error(`Error in onSnapshot for ${targetUserId}:`, error);
        setCurrentTier("normal");
        setIsVerified(false);
        setHasYearlySubscription(false);
        setIsLoading(false);
      },
    );

    return () => unsubscribe();
  }, [userId]);

  return {
    currentTier,
    isVerified,
    isLoading,
    hasYearlySubscription,
    swordBadgeSrc: sward,
  };
};

export default useUserTier;
