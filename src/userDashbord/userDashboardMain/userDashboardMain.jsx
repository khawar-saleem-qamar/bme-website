import UserDashBoardSideBar from "../userDashboardSideBar/userDashboardSideBar";
import "./userDashboardMain.css";
import { useEffect } from "react";
import {
  trackTasteDashboardEnter,
  trackTasteTrialActiveDay,
  trackTasteEvent,
} from "../../utils/tasteSystem";
import { getFreeTrialDayInfo } from "../../utils/freeTrialUpsell";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../firebase";
import { clearInstitutionalSessionFlags } from "../../utils/sessionLogout";

const BLOCK_BACK_AFTER_STACK_BUILD_KEY = "blockBackAfterStackBuild";

export default function UserDashboardMain() {
  useEffect(() => {
    if (sessionStorage.getItem(BLOCK_BACK_AFTER_STACK_BUILD_KEY) !== "1") return;

    const holdOnDashboard = () => {
      window.history.pushState(null, "", window.location.href);
    };

    holdOnDashboard();
    window.addEventListener("popstate", holdOnDashboard);
    return () => window.removeEventListener("popstate", holdOnDashboard);
  }, []);

  useEffect(() => {
    trackTasteDashboardEnter();

    const uid = localStorage.getItem("uid");
    if (!uid) return undefined;
    let cancelled = false;
    getDoc(doc(firestore, "users", uid))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data();
        const fromTaste = data.fromTaste === true;
        const info = getFreeTrialDayInfo(
          data.subscriptionPlan,
          data.freeTrialExpired === true,
        );
        if (fromTaste) {
          trackTasteDashboardEnter(true);
        }
        if (info?.isFreeTrial && !info.isExpired) {
          clearInstitutionalSessionFlags();
          if (info.day === 2 || info.day === 3 || info.day === 4) {
            trackTasteTrialActiveDay(info.day, fromTaste);
          }
          if (
            fromTaste &&
            data.subscriptionPlan?.plan === "free_trial" &&
            localStorage.getItem("bme_trial_start_tracked") !== "true"
          ) {
            localStorage.setItem("bme_trial_start_tracked", "true");
            trackTasteEvent("trial_started");
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <div className="userDashboardMain">
        <div className="userDashboard">
          <UserDashBoardSideBar />
        </div>
      </div>
    </>
  );
}
