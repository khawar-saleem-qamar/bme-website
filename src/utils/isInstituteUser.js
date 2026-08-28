/**
 * Returns true if the current user is an institute user (institute/isInstitute + license/instituteId in localStorage).
 * Institute users do not see the EP progress bar and do not earn EP points.
 */
export function isInstituteUser() {
  if (typeof window === "undefined") return false;
  const isInstitute =
    localStorage.getItem("institute") === "true" ||
    localStorage.getItem("isInstitute") === "true";
  const hasLicense =
    !!localStorage.getItem("instituteId") ||
    !!localStorage.getItem("instituteLicenseType") ||
    !!localStorage.getItem("licenseType");
  return !!(isInstitute && hasLicense);
}
