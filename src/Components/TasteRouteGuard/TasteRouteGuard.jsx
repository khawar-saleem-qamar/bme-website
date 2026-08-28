import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getActiveTasteResumeOrBuild,
  getActiveTasteType,
  getPickedTasteType,
  getTasteResumeUrl,
  isTasteHardLocked,
} from "../../utils/tasteSystem";
import { isUserAuthenticated } from "../../utils/visitorTracking";

/** Always reachable during taste (and hard-lock exit paths). */
const ALWAYS_ALLOW = [
  "/",
  "/new",
  "/taste",
  "/tasting-menu",
  "/signup",
  "/login",
  "/auth",
  "/about-us-page",
  "/about-us",
  "/ContactUs",
  "/contact-us",
  "/faqs-page",
  "/privacy-policy",
  "/terms",
  "/terms-and-conditions",
  "/userDashboard/privacy-policy",
  "/userDashboard/terms-&-conditions",
  "/success",
];

function pathAllowed(pathname) {
  if (!pathname) return false;
  return ALWAYS_ALLOW.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function isDeviceContent(pathname) {
  return (
    pathname.startsWith("/device-details") ||
    pathname.startsWith("/device-introduction") ||
    pathname.startsWith("/device-library")
  );
}

function isCourseContent(pathname) {
  return (
    pathname.startsWith("/course-details") ||
    pathname.startsWith("/course-intro") ||
    pathname.startsWith("/courses") ||
    pathname.startsWith("/basic-course")
  );
}

function isGuideContent(pathname) {
  return (
    pathname.startsWith("/bmessence-series") ||
    pathname.startsWith("/bmessentials-series")
  );
}

function isLearningContent(pathname) {
  return (
    isDeviceContent(pathname) ||
    isCourseContent(pathname) ||
    isGuideContent(pathname) ||
    pathname.startsWith("/quiz") ||
    pathname.startsWith("/quiz-gallery") ||
    pathname.startsWith("/community") ||
    pathname.startsWith("/userDashboard") ||
    pathname.startsWith("/bme-preview") ||
    pathname.startsWith("/payment") ||
    pathname.startsWith("/stack")
  );
}

function resumeOrFallback() {
  return getActiveTasteResumeOrBuild() || getTasteResumeUrl() || "/taste";
}

/**
 * Keep anonymous taste guests inside their assigned taste resource.
 * Wrong type / unrelated learning routes → redirect to assigned resume.
 * Hard-locked guests cannot re-enter free taste content.
 */
export default function TasteRouteGuard() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isUserAuthenticated()) return;

    const path = location.pathname || "";
    const search = location.search || "";
    const params = new URLSearchParams(search);
    const urlTaste = params.get("taste");
    const active =
      getActiveTasteType() || getPickedTasteType() || urlTaste || null;

    if (!active && !isTasteHardLocked()) return;
    if (pathAllowed(path)) return;

    if (isTasteHardLocked()) {
      if (isLearningContent(path) || urlTaste) {
        navigate("/signup?from=taste", { replace: true });
      }
      return;
    }

    if (!active) return;

    const resume = resumeOrFallback();

    if (active === "device") {
      const onAssignedDevice =
        path.startsWith("/device-details") && urlTaste === "device";
      if (onAssignedDevice) return;
      // Any other learning / catalog / deep link → assigned device
      if (isLearningContent(path) || urlTaste) {
        navigate(resume, { replace: true });
      }
      return;
    }

    if (active === "course") {
      const onAssignedCourse =
        (path.startsWith("/course-details") ||
          path.startsWith("/course-intro")) &&
        urlTaste === "course";
      if (onAssignedCourse) return;
      if (isLearningContent(path) || urlTaste) {
        navigate(resume, { replace: true });
      }
      return;
    }

    if (active === "guide") {
      const onAssignedGuide =
        path.startsWith("/bmessence-series") && urlTaste === "guide";
      if (onAssignedGuide) return;
      if (isLearningContent(path) || urlTaste) {
        navigate(resume, { replace: true });
      }
    }
  }, [location.pathname, location.search, navigate]);

  return null;
}
