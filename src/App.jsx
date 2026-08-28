// src/App.jsx
import { useEffect, useState, useCallback } from "react";
import "./App.css";
import AppRoutes from "./routes/AppRoutes";
import { useAppLogic } from "./hooks/useAppLogic";
import { useStreakGiftSystem } from "./hooks/useStreakGiftSystem";
import { useReferralSpinSystem } from "./hooks/useReferralSpinSystem";
import BlockedScreen from "./Components/BlockedScreen";
import AccountDeletedScreen from "./Components/AccountDeletedScreen";
import AnnouncementModal from "./Components/AnnouncementModal";
import StreakGiftModal from "./Components/StreakGiftModal/StreakGiftModal";
import ReferralInviteModal from "./Components/ReferralInviteModal/ReferralInviteModal";
import { ReferralSpinContext } from "./context/ReferralSpinContext";
import SplashScreen from "./Components/SplashScreen/SplashScreen";
import BrandLoader from "./Components/BrandLoader/BrandLoader";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "./firebase";
import { useFreeTrialStackConfig } from "./hooks/useFreeTrialStackConfig";

function App() {
  const {
    isBlocked,
    isAccountDeleted,
    isAccountGateChecking,
    isModalOpen,
    latestAnnouncement,
    closeModal,
    xp,
  } = useAppLogic();
  // Load admin Free Trial Stack once for allowlists across the app
  useFreeTrialStackConfig();

  const [showReferralInvite, setShowReferralInvite] = useState(false);

  useEffect(() => {
    const isStudent = localStorage.getItem("isStudent") === "true";
    const uid = localStorage.getItem("uid");
    const instituteId = localStorage.getItem("instituteId");
    if (!isStudent || !uid || !instituteId) return;
    let cancelled = false;
    getDoc(doc(firestore, "Institutional", instituteId, "allUsers", uid))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists() && snap.data().isLogout === true) {
          localStorage.removeItem("uid");
          localStorage.removeItem("userId");
          localStorage.removeItem("isStudent");
          localStorage.removeItem("instituteId");
          window.location.replace("/login");
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const {
    pendingReward,
    showGiftModal,
    closeGiftModal,
    applyRewardToFirestore,
  } = useStreakGiftSystem();

  const referralSpin = useReferralSpinSystem({ applyRewardToFirestore });

  const openReferralInvite = useCallback(() => {
    setShowReferralInvite(true);
  }, []);

  // Hard account-deleted gate: no routes, no other UI — only Logout escapes
  if (isAccountDeleted) {
    return <AccountDeletedScreen />;
  }

  if (isBlocked) {
    return <BlockedScreen />;
  }

  const referralSpinValue = {
    ...referralSpin,
    openReferralInvite,
  };

  const userId = localStorage.getItem("uid");

  return (
    <ReferralSpinContext.Provider value={referralSpinValue}>
      <SplashScreen />
      <AppRoutes xp={xp} />

      {/* Keep router mounted — overlay only (avoids signup→success route glitch) */}
      {isAccountGateChecking && <BrandLoader label="Checking account" />}

      {isModalOpen && latestAnnouncement && (
        <AnnouncementModal
          announcement={latestAnnouncement}
          onClose={closeModal}
        />
      )}

      {showGiftModal && pendingReward && (
        <StreakGiftModal
          reward={pendingReward}
          streakDay={pendingReward.streakDay}
          onClose={closeGiftModal}
          onRewardProcessed={applyRewardToFirestore}
        />
      )}

      {referralSpin.showSpinModal && referralSpin.pendingReward && (
        <StreakGiftModal
          reward={referralSpin.pendingReward}
          streakDay={0}
          onClose={referralSpin.closeSpinModal}
          onRewardProcessed={referralSpin.handleRewardProcessed}
        />
      )}

      {showReferralInvite && userId && (
        <ReferralInviteModal
          userId={userId}
          signupCount={referralSpin.referralSignupCount}
          spinsAvailable={referralSpin.spinsAvailable}
          onClose={() => setShowReferralInvite(false)}
        />
      )}
    </ReferralSpinContext.Provider>
  );
}

export default App;
