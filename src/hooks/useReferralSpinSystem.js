import { useCallback, useEffect, useState } from "react";
import { doc, onSnapshot, runTransaction } from "firebase/firestore";
import { firestore } from "../firebase";
import { selectReferralSpinReward } from "../utils/streakGiftUtils";

import { syncPendingReferralRewards } from "../utils/referralSystem";

export function useReferralSpinSystem({ applyRewardToFirestore } = {}) {
  const userId = localStorage.getItem("uid");
  const [spinsAvailable, setSpinsAvailable] = useState(0);
  const [spinsUsed, setSpinsUsed] = useState(0);
  const [referralSignupCount, setReferralSignupCount] = useState(0);
  const [pendingReward, setPendingReward] = useState(null);
  const [showSpinModal, setShowSpinModal] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);

  useEffect(() => {
    if (!userId) {
      setSpinsAvailable(0);
      setSpinsUsed(0);
      setReferralSignupCount(0);
      return undefined;
    }

    syncPendingReferralRewards(userId);

    const userRef = doc(firestore, "users", userId);
    const unsubscribe = onSnapshot(userRef, (snap) => {
      if (!snap.exists()) {
        setSpinsAvailable(0);
        setSpinsUsed(0);
        setReferralSignupCount(0);
        return;
      }
      const data = snap.data();
      setSpinsAvailable(Number(data.referralSpinsAvailable) || 0);
      setSpinsUsed(Number(data.referralSpinsUsed) || 0);
      setReferralSignupCount(Number(data.referralSignupCount) || 0);
    });

    return () => unsubscribe();
  }, [userId]);

  const startSpin = useCallback(async () => {
    if (!userId || isSpinning || spinsAvailable <= 0) return false;

    setIsSpinning(true);
    try {
      const userRef = doc(firestore, "users", userId);
      await runTransaction(firestore, async (tx) => {
        const snap = await tx.get(userRef);
        if (!snap.exists()) throw new Error("User not found");
        const available = Number(snap.data().referralSpinsAvailable) || 0;
        if (available <= 0) throw new Error("No spins available");
        tx.update(userRef, {
          referralSpinsAvailable: available - 1,
          referralSpinsUsed: (Number(snap.data().referralSpinsUsed) || 0) + 1,
        });
      });

      const reward = selectReferralSpinReward();
      setPendingReward({
        ...reward,
        streakDay: 0,
        source: "referral_spin",
      });
      setShowSpinModal(true);
      return true;
    } catch (error) {
      console.error("Failed to start referral spin:", error);
      return false;
    } finally {
      setIsSpinning(false);
    }
  }, [userId, isSpinning, spinsAvailable]);

  const closeSpinModal = useCallback(() => {
    setShowSpinModal(false);
    setPendingReward(null);
  }, []);

  const handleRewardProcessed = useCallback(
    async (reward) => {
      if (!applyRewardToFirestore) return;
      await applyRewardToFirestore(reward, 0);
    },
    [applyRewardToFirestore]
  );

  return {
    spinsAvailable,
    spinsUsed,
    referralSignupCount,
    pendingReward,
    showSpinModal,
    isSpinning,
    startSpin,
    closeSpinModal,
    handleRewardProcessed,
  };
}
