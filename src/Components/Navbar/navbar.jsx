import { useState, useEffect, useRef } from "react";
import "./navbar.css";
import logo from "../../assets/MainLogo.png";
import playstore from "../../assets/playstore.svg";
import apple from "../../assets/appleIcon.svg";
import person from "../../assets/guest.png";
import { useNavigate, useLocation } from "react-router-dom"; // Add useLocation
import { doc, onSnapshot } from "firebase/firestore";
import { auth, firestore } from "../../firebase";
import useUserTier from "../../hooks/useUserTier";
import { useSubscriptionExpired } from "../../hooks/useSubscriptionExpired";
import {
  getTierStyle,
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
} from "../../hooks/tierUtils";
import { goAboutUs, goContactUs } from "../../utils/marketingNavRoutes";
import { logoutToGuest } from "../../utils/sessionLogout";
import {
  captureReferralFromUrl,
  getStoredReferrerId,
} from "../../utils/referralSystem";
import { getTasteEntryPath, isInTasteMode } from "../../utils/tasteSystem";
import { isTrialHardUpsellActive } from "../../utils/freeTrialUpsell";
import { blockSacredStackNavIfNeeded, isStackChooseCreationRoute } from "../../utils/stackOnboarding";

export default function NavBar() {
  const { currentTier, isVerified, isLoading, hasYearlySubscription, swordBadgeSrc } = useUserTier();

  // Get tier-specific styles
  const tierStyle = getTierStyle(currentTier);
  const profileImageStyle = getProfileImageStyle(currentTier);

  // Get the main badge to show (tier badge or shield); yearly subscription has priority
  const mainBadge = getMainProfileBadge(currentTier, isVerified);

  // If we have a badge, get its style with optional custom style
  const badgeStyle = mainBadge ? getBadgeStyle(mainBadge.isTierBadge) : null;
  const showBadge = hasYearlySubscription || (mainBadge && badgeStyle);
  const profileBadge = hasYearlySubscription ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;
  const [activeTab, setActiveTab] = useState("");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(window.innerWidth > 1030);
  const navigate = useNavigate();
  const location = useLocation(); // Get current location

  /** Respect monthly/3-month stack closed flow before leaving the wizard */
  const safeNavigate = (to, opts) => {
    if (blockSacredStackNavIfNeeded(navigate, to)) return;
    navigate(to, opts);
  };
  const [isScrolled, setIsScrolled] = useState(false);
  const [profileImage, setProfileImage] = useState("");
  const [userName, setUserName] = useState("");
  const [isInstituteUser, setIsInstituteUser] = useState(false);
  const [licenseType, setLicenseType] = useState("");
  const [subscriptionPlanName, setSubscriptionPlanName] = useState("");
  const userUID = localStorage.getItem("uid");
  const isInstitutionalStudent = localStorage.getItem("isStudent") === "true";
  const isLoggedIn = !!userUID || isInstitutionalStudent;
  const logoutDisabled = isStackChooseCreationRoute(
    location.pathname,
    location.search,
  );
  const [showDialog, setShowDialog] = useState(false);
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const { isExpired: subscriptionExpired } = useSubscriptionExpired();

  /** During an active taste: header taps show soft create-account popup (Login stays open). */
  const blockTasteHeader = (tab = null) => {
    if (userUID || isInstitutionalStudent) return false;
    if (!isInTasteMode()) return false;
    window.dispatchEvent(
      new CustomEvent("bme-taste-nav-tap", { detail: { tab } }),
    );
    setIsMenuOpen(false);
    setShowDialog(false);
    return true;
  };

  /**
   * Outside taste: gated actions → taste once, then /signup.
   * Catalog tabs stay browsable with in-page locks when not in a taste session.
   */
  const requireTasteOrAuth = () => {
    if (userUID || isInstitutionalStudent) return false;
    if (blockTasteHeader("gated")) return true;
    navigate(getTasteEntryPath() || "/taste");
    setIsMenuOpen(false);
    setShowDialog(false);
    return true;
  };

  // Map routes to tab names
  const getActiveTabFromPath = (path) => {
    switch (path) {
      case "/courses":
        return "Courses";
      case "/device-library":
        return "Devices";
      case "/quiz-gallery":
        return "Quizzes";
      case "/specialists":
      case "/my-tutoring-hub":
      case "/tutors-coming-soon":
      case "/board-room":
        return "Tutors";
      case "/community":
        return "Community";
      case "/chat":
        return "Chat";
      case "/userDashboard":
        return "UserDashboard";
      case "/bmessentials-series":
        return "BMEssentials";
      case "/bmessence-series":
        return "BMEssence";
      default:
        return "";
    }
  };

  // Set active tab based on current path; close mobile menu on navigation
  useEffect(() => {
    const currentTab = getActiveTabFromPath(location.pathname);
    setActiveTab(currentTab);
    setIsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setIsMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen || isDesktop) {
      document.body.style.overflow = "";
      return;
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMenuOpen, isDesktop]);

  const handleTabClick = (tab) => {
    // During taste: any header tab → soft create-account popup
    if (blockTasteHeader(tab)) return;

    // Outside taste: guests may browse catalogs; other tabs → taste/auth.
    const gatedGuestTabs = [
      "Community",
      "Chat",
      "Tutors",
      "UserDashboard",
    ];
    if (
      !isLoggedIn &&
      gatedGuestTabs.includes(tab) &&
      requireTasteOrAuth()
    ) {
      return;
    }
    setActiveTab(tab);
    // Institute users skip subscription redirects (localStorage "institute" = "intitute" or "true")
    const isInstitute = !!localStorage.getItem("institute");
    // Institutional students: allow navigation to all pages; page-level locks / guard
    // handle focused roles — do not swallow clicks by re-navigating to /courses.
    const isStudentGoingToAllowedTab =
      isInstitutionalStudent &&
      ["Courses", "Devices", "Quizzes", "BMEssentials", "BMEssence", "UserDashboard"].includes(tab);
    // Free-trial hard upsell: catalogs stay browsable; other tabs → 4-option page
    const trialHard = isTrialHardUpsellActive();
    if (
      !isStudentGoingToAllowedTab &&
      !isInstitute &&
      subscriptionExpired &&
      (tab === "UserDashboard" || tab === "Community" || tab === "Chat")
    ) {
      safeNavigate("/bme-preview");
      setIsMenuOpen(false);
      return;
    }
    if (
      !isStudentGoingToAllowedTab &&
      !isInstitute &&
      subscriptionExpired &&
      !trialHard &&
      (tab === "Courses" ||
        tab === "Devices" ||
        tab === "Quizzes" ||
        tab === "BMEssentials" ||
        tab === "BMEssence")
    ) {
      safeNavigate("/bme-preview");
      setIsMenuOpen(false);
      return;
    }
    if (tab === "Courses") {
      safeNavigate("/courses");
    } else if (tab === "Devices") {
      safeNavigate("/device-library");
    } else if (tab === "Tutors") {
      safeNavigate("/specialists");
    } else if (tab === "Community") {
      safeNavigate("/community");
    } else if (tab === "Chat") {
      safeNavigate("/chat");
    } else     if (tab === "Quizzes") {
      safeNavigate("/quiz-gallery");
    } else if (tab === "UserDashboard") {
      const isPersonalTrial = subscriptionPlanName === "free_trial";
      const isInstituteNav =
        !isPersonalTrial &&
        (isInstituteUser ||
          localStorage.getItem("institute") === "true" ||
          localStorage.getItem("isInstitute") === "true");
      const licenseTypeNav =
        licenseType || localStorage.getItem("instituteLicenseType") || "";
      if (isInstituteNav && licenseTypeNav) {
        const isEnterpriseNav = licenseTypeNav.toLowerCase().includes("enterprise");
        safeNavigate(isEnterpriseNav ? "/dashboard/enterprise" : "/dashboard/advanced");
      } else {
        safeNavigate("/userDashboard");
      }
    } else if (tab === "BMEssentials") {
      safeNavigate("/bmessentials-series");
    } else if (tab === "BMEssence") {
      safeNavigate("/bmessence-series");
    }

    setIsMenuOpen(false);
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const handleResize = () => {
    setIsDesktop(window.innerWidth > 1030);
    if (window.innerWidth > 1030) {
      setIsMenuOpen(false);
    }
  };

  useEffect(() => {
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLoginNavigate = () => {
    navigate("/login");
    setIsMenuOpen(false);
    setShowDialog(false);
  };

  const handleSignUpNavigate = () => {
    // Client §B: Sign Up → ChooseAuth (Individual / Institution / Tutor).
    // Individual → tasting menu. Mid-taste Sign Up still goes to claim signup.
    captureReferralFromUrl();
    const referrerId = getStoredReferrerId();
    if (isInTasteMode()) {
      const base = "/signup?from=taste";
      navigate(
        referrerId
          ? `${base}&ref=${referrerId}`
          : base,
      );
    } else {
      navigate(referrerId ? `/auth?ref=${referrerId}` : "/auth");
    }
    setIsMenuOpen(false);
  };

  useEffect(() => {
    if (userUID) {
      const userDocRef = doc(firestore, "users", userUID);
      const unsubscribe = onSnapshot(userDocRef, (doc) => {
        if (doc.exists()) {
          const userData = doc.data();
          setProfileImage(userData.pfp || "");
          setUserName(userData.name || "");
          setIsInstituteUser(userData.isInstitute === true);
          setLicenseType(
            userData.licenseType || userData.LicenseType || "",
          );
          setSubscriptionPlanName(userData.subscriptionPlan?.plan || "");
        } else {
          console.log("User document not found");
        }
      });
      return () => unsubscribe();
    }
  }, [userUID]);

  const handleLogout = async () => {
    setIsMenuOpen(false);
    await logoutToGuest(navigate);
  };

  const handleProfileNavigate = () => {
    if (blockTasteHeader("Profile") || requireTasteOrAuth()) return;
    if (isInstitutionalStudent) {
      safeNavigate("/userDashboard");
      return;
    }
    if (userUID) {
      // Profile stays reachable even when subscription is expired
      safeNavigate("/edit-profile");
    }
  };
  const handleDashboardNavigate = () => {
    if (blockTasteHeader("Dashboard") || requireTasteOrAuth()) return;
    // Same logic as login: institute = users doc OR localStorage (set on login)
    // Personal free-trial accounts must never open the org dashboard.
    const isPersonalTrial = subscriptionPlanName === "free_trial";
    const isInstitute =
      !isPersonalTrial &&
      (isInstituteUser ||
        localStorage.getItem("institute") === "true" ||
        localStorage.getItem("isInstitute") === "true");
    const effectiveLicenseType =
      licenseType || localStorage.getItem("instituteLicenseType") || "";
    if (isInstitute) {
      const isEnterprise = effectiveLicenseType
        .toLowerCase()
        .includes("enterprise");
      safeNavigate(isEnterprise ? "/dashboard/enterprise" : "/dashboard/advanced");
    } else if (subscriptionExpired) {
      // Expired: Dashboard must not navigate (profile icon goes to /edit-profile)
      return;
    } else {
      safeNavigate("/userDashboard");
    }
  };
  const handleAboutNavigate = () => {
    // About / Contact stay reachable during taste (legal/info bypass)
    if (blockSacredStackNavIfNeeded(navigate, "/about-us")) return;
    goAboutUs(navigate, { isInstituteUser, licenseType });
    if (!userUID) setIsMenuOpen(false);
  };
  const handleInstNavigate = () => {
    if (blockTasteHeader("Institutional")) return;
    safeNavigate("/learn-institutional-license");
  };
  const handleContactNavigate = () => {
    if (blockSacredStackNavIfNeeded(navigate, "/contact-us")) return;
    goContactUs(navigate, { isInstituteUser, licenseType });
    if (!userUID) setIsMenuOpen(false);
  };

  const closeDialog = () => {
    setShowDialog(false);
  };

  return (
    <div className="navbar-main">
      <div className="navbar">
        <div className="navbar-left">
          {/* <div className="navbar-img">
            <img src={logo} alt="Logo" />
          </div> */}
        </div>
        <div className="navbar-toggle-main">
          {!isDesktop && isMenuOpen && (
            <div
              className="navbar-mobile-backdrop"
              aria-hidden
              onClick={() => setIsMenuOpen(false)}
            />
          )}
          <div className="navbar-mobile-topbar">
            <div className="navbar-toggle">
              <button
                type="button"
                className={`navbar-hamburger ${isMenuOpen ? "navbar-hamburger--open" : ""}`}
                onClick={toggleMenu}
                aria-expanded={isMenuOpen}
                aria-controls="navbar-mobile-menu"
                aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              >
                <span className="navbar-hamburger__box" aria-hidden="true">
                  <span className="navbar-hamburger__line" />
                  <span className="navbar-hamburger__line" />
                  <span className="navbar-hamburger__line" />
                </span>
              </button>
            </div>
          </div>

          <div
            id="navbar-mobile-menu"
            className={`navbar-right ${isMenuOpen ? "open" : ""}`}
          >
            <div className="navbarTab">
              <button
                className={activeTab === "Courses" ? "active" : ""}
                onClick={() => handleTabClick("Courses")}
              >
                Courses
              </button>
              <button
                className={activeTab === "Devices" ? "active" : ""}
                onClick={() => handleTabClick("Devices")}
              >
                Devices
              </button>
              <button
                className={activeTab === "Quizzes" ? "active" : ""}
                onClick={() => handleTabClick("Quizzes")}
              >
                Quizzes
              </button>
              <button
                className={activeTab === "Community" ? "active" : ""}
                onClick={() => handleTabClick("Community")}
              >
                Community
              </button>
              <button
                className={activeTab === "BMEssentials" ? "active" : ""}
                onClick={() => handleTabClick("BMEssentials")}
              >
                BMEssentials
              </button>
              <button
                type="button"
                className={`navbar-bmessence-split ${activeTab === "BMEssence" ? "active" : ""}`}
                onClick={() => handleTabClick("BMEssence")}
              >
                BMEssence
              </button>
              <button
                className={activeTab === "Chat" ? "active" : ""}
                onClick={() => handleTabClick("Chat")}
              >
                Chats
              </button>
              <button
                className={activeTab === "Tutors" ? "active" : ""}
                onClick={() => handleTabClick("Tutors")}
              >
                Tutors
              </button>
              {isLoggedIn && isMenuOpen && (
                <button
                  className={activeTab === "UserDashboard" ? "active" : ""}
                  onClick={() => handleTabClick("UserDashboard")}
                >
                  User Dashboard
                </button>
              )}
            </div>

            {isLoggedIn ? (
              <div className="navbarLogin">
                <button
                  type="button"
                  className={`navbarLogoutBtn${logoutDisabled ? " is-disabled" : ""}`}
                  onClick={handleLogout}
                  disabled={logoutDisabled}
                  aria-disabled={logoutDisabled}
                >
                  Logout
                </button>
                {/* <button onClick={handleSignUpNavigate}>Dashboard</button> */}
              </div>
            ) : (
              <div className="navbarLogin">
                <button onClick={handleLoginNavigate}>Login</button>
                <button onClick={handleSignUpNavigate}>SignUp</button>
              </div>
            )}

            <div className="navbarProfile">
              <div className="navprofileTop">
                {/* <div className="socialLogin">
                  <img className="skipopen" src={playstore} alt="Playstore" />
                  <img className="skipopen" src={apple} alt="Apple Store" />
                </div> */}
                <div className="navPerson" style={{ position: "relative" }}>
                  <img
                    onClick={handleProfileNavigate}
                    className="skipopen"
                    src={profileImage || person}
                    alt="Person"
                    style={profileImageStyle}
                  />
                  {showBadge && profileBadge && (
                    <img
                      src={profileBadge.src}
                      alt={profileBadge.alt}
                      style={{
                        position: "absolute",
                        bottom: "12px",
                        right: "-15px",
                        width: "30px",
                        height: "30px",
                        ...(hasYearlySubscription
                          ? { transform: "rotate(-20deg)" }
                          : {}),
                      }}
                    />
                  )}
                </div>
              </div>
              {(!isScrolled || isMenuOpen) && (
                <div className="navprofileBottom">
                  <div className="navprofileBottomLinks">
                    {!isInstituteUser &&
                      localStorage.getItem("institute") !== "true" && (
                        <p onClick={handleInstNavigate}>Institutional </p>
                      )}
                    <p onClick={handleAboutNavigate}>About Us</p>
                    <p onClick={handleContactNavigate}>Contact Us</p>
                    <p onClick={handleDashboardNavigate}>Dashboard</p>
                  </div>
                  <div className="navprofileBottomMovedActions">
                    {isLoggedIn ? (
                      <button
                        type="button"
                        className={`navbarLogoutBtn${logoutDisabled ? " is-disabled" : ""}`}
                        onClick={handleLogout}
                        disabled={logoutDisabled}
                        aria-disabled={logoutDisabled}
                      >
                        Logout
                      </button>
                    ) : (
                      <button type="button" onClick={handleLoginNavigate}>
                        Login
                      </button>
                    )}
                    <div className="socialLogin">
                      <img className="skipopen" src={playstore} alt="Playstore" />
                      <img className="skipopen" src={apple} alt="Apple Store" />
                    </div>
                    <div className="navPerson" style={{ position: "relative" }}>
                      <img
                        onClick={handleProfileNavigate}
                        className="skipopen"
                        src={profileImage || person}
                        alt="Person"
                        style={profileImageStyle}
                      />
                      {showBadge && profileBadge && (
                        <img
                          src={profileBadge.src}
                          alt={profileBadge.alt}
                          style={{
                            position: "absolute",
                            bottom: "12px",
                            right: "-15px",
                            width: "30px",
                            height: "30px",
                            ...(hasYearlySubscription
                              ? { transform: "rotate(-20deg)" }
                              : {}),
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showDialog && (
        <div className="customDialogOverlay" ref={overlayRef}>
          <div className="customDialog" ref={dialogRef}>
            <div className="congratsCrossIcon" onClick={closeDialog}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
              </svg>
            </div>
            <div className="congratsDilogHeading">
              <h2>Login Required</h2>
            </div>
            <div className="congratsDilogText">
              <p>Please log in to access this feature.</p>
            </div>
            <div className="dilogBoxCongratsButtons">
              <button onClick={closeDialog}>Cancel</button>
              <button onClick={handleLoginNavigate}>Login</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
