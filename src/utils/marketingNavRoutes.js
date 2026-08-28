import { getPrivacyPolicyPath } from "./privacyPolicyPath";

/**
 * Same destinations as NavBar profile menu (About / Contact / Privacy).
 * Optional `isInstituteUser` + `licenseType` match Firestore-backed navbar state when provided.
 */
export function goAboutUs(navigate, options = {}) {
  const isInstituteUser = options.isInstituteUser ?? false;
  const licenseType = options.licenseType ?? "";

  const userUID = localStorage.getItem("uid");
  if (!userUID) {
    navigate("/about-us-page");
    return;
  }
  if (localStorage.getItem("isStudent") === "true") {
    navigate("/userDashboard/about-us");
    return;
  }
  const isInstitute =
    isInstituteUser ||
    localStorage.getItem("institute") === "true" ||
    localStorage.getItem("isInstitute") === "true";
  const effectiveLicenseType =
    licenseType || localStorage.getItem("instituteLicenseType") || "";
  if (isInstitute) {
    const isEnterprise = effectiveLicenseType
      .toLowerCase()
      .includes("enterprise");
    navigate(
      isEnterprise
        ? "/dashboard/enterprise/about-us"
        : "/dashboard/advanced/about-us",
    );
  } else {
    navigate("/userDashboard/about-us");
  }
}

export function goContactUs(navigate, options = {}) {
  const isInstituteUser = options.isInstituteUser ?? false;
  const licenseType = options.licenseType ?? "";

  const userUID = localStorage.getItem("uid");
  if (!userUID) {
    navigate("/ContactUs/user");
    return;
  }
  const isInstitute =
    isInstituteUser ||
    localStorage.getItem("institute") === "true" ||
    localStorage.getItem("isInstitute") === "true";
  const effectiveLicenseType =
    licenseType || localStorage.getItem("instituteLicenseType") || "";
  if (isInstitute && effectiveLicenseType) {
    const isEnterprise = effectiveLicenseType
      .toLowerCase()
      .includes("enterprise");
    navigate(
      isEnterprise
        ? "/dashboard/enterprise/help-&-support"
        : "/dashboard/advanced/help-&-support",
    );
    return;
  }
  navigate("/userDashboard/help-&-support");
}

export function goPrivacyPolicy(navigate) {
  navigate(getPrivacyPolicyPath());
}
