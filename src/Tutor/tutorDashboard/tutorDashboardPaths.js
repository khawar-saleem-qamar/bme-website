import { useSearchParams } from "react-router-dom";

export const TUTOR_DASHBOARD_BASE = "/tutor-dashboard";

export const TUTOR_DASHBOARD_SECTIONS = [
  { id: "my-cohorts", label: "My Cohorts", shortLabel: "C" },
  { id: "my-schedule", label: "My Schedule", shortLabel: "S" },
  { id: "my-students", label: "My Students", shortLabel: "ST" },
  { id: "my-earnings", label: "My Earnings", shortLabel: "E" },
  { id: "my-profile", label: "My Profile", shortLabel: "P" },
];

export const DEFAULT_TUTOR_DASHBOARD_SECTION = TUTOR_DASHBOARD_SECTIONS[0].id;

export const tutorDashboardPath = (
  sectionId = DEFAULT_TUTOR_DASHBOARD_SECTION,
) => `${TUTOR_DASHBOARD_BASE}?section=${sectionId}`;

export function useTutorDashboardSection() {
  const [searchParams] = useSearchParams();
  const section = searchParams.get("section");
  const isValid = TUTOR_DASHBOARD_SECTIONS.some((s) => s.id === section);

  return {
    section: isValid ? section : DEFAULT_TUTOR_DASHBOARD_SECTION,
    isValid,
  };
}
