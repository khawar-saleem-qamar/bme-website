import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useInstitutionalAccessOption } from "../hooks/useInstitutionalAccessOption";
import { useSeatStudentContentLock } from "../hooks/useSeatStudentContentLock";

/**
 * InstitutionalAccessGuard
 *
 * Seat students may browse navbar catalog / dashboard list pages; cards lock
 * per role inside those pages. Deep content routes (intro/details/quiz) are
 * enforced by Material Configuration / focused role section rights.
 *
 * Does NOT apply to:
 * - full_platform (license-valid)
 * - prebuilt_stacks / scratch_stacks (stack choose + stack lock own those flows)
 */
const BMESSENCE_PREFIXES = ["/bmessence-series", "/bmessentials-series"];

/** Navbar / list routes — always browsable; locks are on cards, not the route. */
const BROWSE_ALLOW_PREFIXES = [
  "/courses",
  "/device-library",
  "/bmessentials-series",
  "/bmessence-series",
  "/quiz-gallery",
  "/userDashboard",
  "/community",
  "/chat",
  "/specialists",
  "/my-tutoring-hub",
  "/tutors-coming-soon",
  "/board-room",
  "/edit-profile",
  "/my-sub",
  "/about-us",
  "/contact-us",
  "/ContactUs",
];

const DEEP_COURSE_PREFIXES = [
  "/course-intro",
  "/course-introduction",
  "/course-details",
  "/quiz",
  "/quiz-MCQS",
  "/quiz-Fill-in-the-blanks",
  "/quiz-personal-study-questions",
];
const DEEP_DEVICE_PREFIXES = ["/device-introduction", "/device-details"];

const matchesPrefix = (path, prefixes) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

export default function InstitutionalAccessGuard() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    isInstitutionalUser,
    loading,
  } = useInstitutionalAccessOption();
  const {
    isSeatStudentWithoutSubscription,
    hasPersonalSubscription,
    hasActiveFullPlatformRole,
    isStackSeatRole,
    roleAllows,
    isCourseAllowed,
    loading: seatAccessLoading,
  } = useSeatStudentContentLock();

  useEffect(() => {
    if (loading || seatAccessLoading || !isInstitutionalUser) return;
    if (hasPersonalSubscription || !isSeatStudentWithoutSubscription) return;
    // Full platform route bypass only while org license is still valid.
    if (hasActiveFullPlatformRole) return;
    // Stack seats: login → /stack/*, then stack-based locks — do not bounce them.
    if (isStackSeatRole) return;

    const path = location.pathname || "";
    // Always allow stack builder / choose routes (in case role flips mid-session).
    if (path === "/stack" || path.startsWith("/stack/")) return;
    // Allow navbar list destinations so clicks actually change the route.
    if (matchesPrefix(path, BROWSE_ALLOW_PREFIXES)) return;

    const courseDeep = matchesPrefix(path, DEEP_COURSE_PREFIXES);
    const deviceDeep = matchesPrefix(path, DEEP_DEVICE_PREFIXES);
    const bmessenceDeep =
      matchesPrefix(path, BMESSENCE_PREFIXES) &&
      (path.includes("tab=series_detailed") ||
        path.includes("tab=progress") ||
        path.includes("moduleId="));

    // Non-deep / unknown routes: do not trap the student (preserve flows).
    if (!courseDeep && !deviceDeep && !bmessenceDeep) return;

    const parts = path.split("/").filter(Boolean);
    let routeCourseId = null;
    if (
      parts[0] === "course-intro" ||
      parts[0] === "course-introduction" ||
      parts[0] === "quiz" ||
      parts[0] === "quiz-MCQS" ||
      parts[0] === "quiz-Fill-in-the-blanks" ||
      parts[0] === "quiz-personal-study-questions"
    ) {
      routeCourseId = parts[1] || null;
    } else if (parts[0] === "course-details") {
      routeCourseId = parts[2] || null;
    }

    const courseSectionAllowed = roleAllows("course") === true;
    const deviceSectionAllowed = roleAllows("device") === true;
    const bmessenceSectionAllowed = roleAllows("bmessentials") === true;

    const courseRouteAllowed = routeCourseId
      ? isCourseAllowed(routeCourseId, "") === true
      : courseSectionAllowed;

    const allowed =
      (courseDeep && courseRouteAllowed) ||
      (deviceDeep && deviceSectionAllowed) ||
      (bmessenceDeep && bmessenceSectionAllowed);

    if (!allowed) {
      if (courseSectionAllowed) {
        navigate("/courses", { replace: true });
      } else if (deviceSectionAllowed) {
        navigate("/device-library", { replace: true });
      } else if (bmessenceSectionAllowed) {
        navigate("/bmessentials-series", { replace: true });
      } else {
        navigate("/userDashboard", { replace: true });
      }
    }
  }, [
    loading,
    seatAccessLoading,
    isInstitutionalUser,
    isSeatStudentWithoutSubscription,
    hasPersonalSubscription,
    hasActiveFullPlatformRole,
    isStackSeatRole,
    roleAllows,
    isCourseAllowed,
    location.pathname,
    location.search,
    navigate,
  ]);

  return null;
}
