import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore } from "../../firebase";
import {
  getFreeTrialDayInfo,
  getTrialUpsellPreviewPath,
  hasShownTrialDay4,
  isTrialHardBrowsePath,
  markTrialDay4Shown,
  setTrialHardUpsellActive,
} from "../../utils/freeTrialUpsell";
import { trackTrialUpsellEvent } from "../../utils/tasteSystem";

/**
 * Drives Day-4 dismissible and Day-7 / post-trial hard /bme-preview upsells.
 */
export default function FreeTrialUpsellController() {
  const navigate = useNavigate();
  const location = useLocation();
  const [info, setInfo] = useState(null);

  useEffect(() => {
    const uid = localStorage.getItem("uid");
    if (!uid || localStorage.getItem("isStudent") === "true") {
      setTrialHardUpsellActive(false);
      setInfo(null);
      return undefined;
    }

    const ref = doc(firestore, "users", uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setTrialHardUpsellActive(false);
          setInfo(null);
          return;
        }
        const data = snap.data();
        const plan = data.subscriptionPlan;
        // Active paid (Yearly Architect / monthly / etc.) clears leftover trial hard lock
        if (plan?.plan && plan.plan !== "free_trial" && plan.status === "active") {
          setTrialHardUpsellActive(false);
          setInfo(null);
          return;
        }
        const next = getFreeTrialDayInfo(
          plan,
          data.freeTrialExpired === true,
        );
        setInfo(next);
        setTrialHardUpsellActive(!!next?.isHardUpsell);
      },
      () => {
        setTrialHardUpsellActive(false);
        setInfo(null);
      },
    );

    return () => unsub();
  }, []);

  const path = location.pathname;
  const search = location.search;

  const redirectIfNeeded = useCallback(() => {
    if (!info) return;

    // Day 4 soft upsell — once
    if (info.isDay4 && !hasShownTrialDay4()) {
      if (!path.startsWith("/bme-preview")) {
        trackTrialUpsellEvent("trial_upsell_day4_shown");
        navigate(getTrialUpsellPreviewPath("day4"), { replace: false });
      }
      return;
    }

    // Day 7 / expired hard upsell — same indismissible 4-plan page
    if (info.isHardUpsell) {
      if (path.startsWith("/bme-preview")) {
        if (localStorage.getItem("bme_day7_upsell_shown") !== "true") {
          localStorage.setItem("bme_day7_upsell_shown", "true");
          trackTrialUpsellEvent("trial_upsell_day7_shown");
        }
        return;
      }

      const hasSeenDay7 =
        localStorage.getItem("bme_day7_upsell_shown") === "true";

      // First activation: always force the hard 4-plan upsell (like Day 4)
      if (!hasSeenDay7) {
        localStorage.setItem("bme_day7_upsell_shown", "true");
        trackTrialUpsellEvent("trial_upsell_day7_shown");
        navigate(getTrialUpsellPreviewPath("day7"), { replace: true });
        return;
      }

      // After first show: catalogs / allowed paths OK; deep content → back
      if (isTrialHardBrowsePath(path)) return;
      navigate(getTrialUpsellPreviewPath("day7"), { replace: true });
    }
  }, [info, navigate, path]);

  useEffect(() => {
    redirectIfNeeded();
  }, [redirectIfNeeded, search]);

  return null;
}

export { markTrialDay4Shown };
