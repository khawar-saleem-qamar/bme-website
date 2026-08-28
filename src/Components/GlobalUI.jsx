// src/components/GlobalUI.jsx
import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import FloatingPoints from "../customComponents/XP-ProgressBar/FloatingPoints";
import EPProgressBar from "../customComponents/XP-ProgressBar/progressBar";
import { isInstituteUser } from "../utils/isInstituteUser";

// B2B routes where EP bar should be hidden (except /bmessentials-series and /bmessence-series)
const B2B_HIDE_EP_PATHS = [
  "/auth",
  "/bme-experience",
  "/bme-preview",
  "/bme-cycles",
  "/bme-architect",
  "/learn-stack-system",
  "/learn-institutional-license",
  "/b2b-gallery",
  "/stack",
  "/mystack",
  "/institute",
  "/bme-institute-request",
  "/bme-monthly-start",
  "/bme-stack-interface",
  "/my-sub",
  "/choose-stack-duration",
  "/dashboard",
  "/payment",
  "/addstack",
  "/success",
];

function isB2BHideEPPath(pathname) {
  return B2B_HIDE_EP_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + "/")
  );
}

export default function GlobalUI({ xp }) {
  const location = useLocation();
  const [hasUID, setHasUID] = useState(
    () => typeof window !== "undefined" && !!localStorage.getItem("uid")
  );
  const hideEP = isInstituteUser();
  const [hasSpecialist, setHasSpecialist] = useState(
    () => typeof window !== "undefined" && !!localStorage.getItem("specialist")
  );
  const [hasTutorUid, setHasTutorUid] = useState(
    () => typeof window !== "undefined" && !!localStorage.getItem("tutorUid")
  );

  // Update hasUID when auth changes (login/logout) without page reload
  useEffect(() => {
    const checkUID = () => {
      setHasUID(!!(typeof window !== "undefined" && localStorage.getItem("uid")));
      setHasSpecialist(
        !!(typeof window !== "undefined" && localStorage.getItem("specialist"))
      );
      setHasTutorUid(
        !!(typeof window !== "undefined" && localStorage.getItem("tutorUid"))
      );
    };

    window.addEventListener("authChange", checkUID);
    return () => window.removeEventListener("authChange", checkUID);
  }, []);

  // Also re-check on route change (covers login redirect, logout redirect)
  useEffect(() => {
    setHasUID(!!(typeof window !== "undefined" && localStorage.getItem("uid")));
    setHasSpecialist(
      !!(typeof window !== "undefined" && localStorage.getItem("specialist"))
    );
    setHasTutorUid(
      !!(typeof window !== "undefined" && localStorage.getItem("tutorUid"))
    );
  }, [location.pathname]);

  const pathname = location.pathname;
  const isBmessentialsSeries = pathname.startsWith("/bmessentials-series");
  const isBmessenceSeries = pathname.startsWith("/bmessence-series");
  const isB2BHidePath = isB2BHideEPPath(pathname);
  // Show EP bar on BMEssentials / BMEssence series among B2B pages; show on all non-B2B pages
  const showEPBar =
    hasUID &&
    !hasTutorUid &&
    !hideEP &&
    (isBmessentialsSeries || isBmessenceSeries || !isB2BHidePath) &&
    !hasSpecialist;

  return (
    <>
      {showEPBar && <EPProgressBar currentEP={xp} />}
      {!hideEP && <FloatingPoints />}
    </>
  );
}