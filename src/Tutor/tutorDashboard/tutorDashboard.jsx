import "./tutorDashboard.css";
import { FaBars, FaBell, FaLock } from "react-icons/fa";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, firestore } from "../../firebase";
import { logoutToGuest } from "../../utils/sessionLogout";
import cap from "../tutorAssets/graduation.png";
import buildings from "../tutorAssets/buildings.png";
import waves from "../tutorAssets/waves.png";
import MyCohortsSection from "./sections/MyCohortsSection";
import MyScheduleSection from "./sections/MyScheduleSection";
import MyStudentsSection from "./sections/MyStudentsSection";
import MyEarningsSection from "./sections/MyEarningsSection";
import MyProfileSection from "./sections/MyProfileSection";
import {
  TUTOR_DASHBOARD_SECTIONS,
  DEFAULT_TUTOR_DASHBOARD_SECTION,
  tutorDashboardPath,
} from "./tutorDashboardPaths";

const DEFAULT_TUTOR_AVATAR =
  "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=60";

const SPECIALIST_TYPE_META = {
  academic: { label: "Academic Specialist", border: "#016efd", icon: cap },
  industry: { label: "Industry Specialist", border: "#f97316", icon: buildings },
  clinical: { label: "Clinical Specialist", border: "#22c55e", icon: waves },
};

function getUid() {
  return (
    auth.currentUser?.uid ||
    localStorage.getItem("tutorUid") ||
    localStorage.getItem("uid")
  );
}

function buildSpecialistMeta(specialistType) {
  return (
    SPECIALIST_TYPE_META[specialistType] || {
      label: "BME Specialist",
      border: "#016efd",
      icon: cap,
    }
  );
}

function buildTutorDisplayName(data) {
  return (
    data?.personal?.fullName ||
    data?.name ||
    data?.professional?.workEmail ||
    "BMEssentia Specialist"
  );
}

function buildTutorPhotoUrl(data) {
  return data?.personal?.photoUrl || data?.photoUrl || DEFAULT_TUTOR_AVATAR;
}

const SECTION_COMPONENTS = {
  "my-cohorts": MyCohortsSection,
  "my-schedule": MyScheduleSection,
  "my-students": MyStudentsSection,
  "my-earnings": MyEarningsSection,
  "my-profile": MyProfileSection,
};

export default function TutorDashboard() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [activationStatus, setActivationStatus] = useState("loading");
  const [showUnderReview, setShowUnderReview] = useState(false);
  const [showActivatedCelebration, setShowActivatedCelebration] =
    useState(false);
  const [tutorProfile, setTutorProfile] = useState(null);

  useEffect(() => {
    const uid = getUid();
    if (!uid) {
      setActivationStatus("inactive");
      setTutorProfile(null);
      return;
    }
    const unsub = onSnapshot(
      doc(firestore, "tutorAccounts", uid),
      (snap) => {
        if (!snap.exists()) {
          setActivationStatus("inactive");
          setTutorProfile(null);
          return;
        }
        const data = snap.data();
        setActivationStatus(data?.activated === true ? "active" : "inactive");
        setTutorProfile(data);
      },
      (err) => {
        console.error("Failed to read tutorAccounts:", err);
        setActivationStatus("inactive");
        setTutorProfile(null);
      },
    );
    return () => unsub();
  }, []);

  const specialistMeta = useMemo(
    () => buildSpecialistMeta(tutorProfile?.specialistType),
    [tutorProfile?.specialistType],
  );
  const tutorName = useMemo(
    () => buildTutorDisplayName(tutorProfile),
    [tutorProfile],
  );
  const tutorPhotoUrl = useMemo(
    () => buildTutorPhotoUrl(tutorProfile),
    [tutorProfile],
  );

  useEffect(() => {
    if (activationStatus === "inactive") {
      setShowUnderReview(true);
      setShowActivatedCelebration(false);
      return;
    }
    if (activationStatus === "active") {
      setShowUnderReview(false);
      const uid = getUid();
      if (!uid) {
        setShowActivatedCelebration(false);
        return;
      }
      const seenKey = `tutorActivatedDialogSeen_${uid}`;
      const seen = localStorage.getItem(seenKey) === "true";
      setShowActivatedCelebration(!seen);
    }
  }, [activationStatus]);

  const isLocked = activationStatus !== "active";

  useEffect(() => {
    if (activationStatus === "active") {
      localStorage.removeItem("tutorDashboardLocked");
      localStorage.removeItem("tutorDashboardLockedDialogPending");
    } else if (activationStatus === "inactive") {
      localStorage.setItem("tutorDashboardLocked", "true");
    }
  }, [activationStatus]);

  const handleCloseUnderReview = () => {
    setShowUnderReview(false);
  };

  const handleEnterActivatedDashboard = () => {
    const uid = getUid();
    if (uid) {
      localStorage.setItem(`tutorActivatedDialogSeen_${uid}`, "true");
    }
    setShowActivatedCelebration(false);
  };

  const sectionFromParams = searchParams.get("section");

  const activeSection = useMemo(() => {
    const matched = TUTOR_DASHBOARD_SECTIONS.find(
      (s) => s.id === sectionFromParams,
    );
    return matched?.id ?? DEFAULT_TUTOR_DASHBOARD_SECTION;
  }, [sectionFromParams]);

  useEffect(() => {
    const isValid = TUTOR_DASHBOARD_SECTIONS.some(
      (s) => s.id === sectionFromParams,
    );
    if (!isValid) {
      navigate(tutorDashboardPath(DEFAULT_TUTOR_DASHBOARD_SECTION), {
        replace: true,
      });
    }
  }, [sectionFromParams, navigate]);

  const handleSectionClick = (sectionId) => {
    navigate(tutorDashboardPath(sectionId), { replace: true });
  };

  const handleLogout = async () => {
    await logoutToGuest(navigate);
  };

  const ActiveSection = SECTION_COMPONENTS[activeSection] ?? MyCohortsSection;

  return (
    <div
      className={`tutorDashboardPage ${isLocked ? "tutorDashboardPage--locked" : ""}`}
    >
      <div
        className={`tutorDashboardMain ${isLocked ? "tutorDashboardMain--locked" : ""}`}
      >
      <div className="tutorDashboard">
        <header className="tutorDashboardNavbar">
          <div className="tutorNameSection">
            <img
              src={specialistMeta.icon}
              alt=""
              className="tutorNameSectionIcon"
              aria-hidden="true"
            />
            <div className="tutorNameSectionInfo">
              <h2 className="tutorNameSectionName">{tutorName}</h2>
              <p
                className="tutorNameSectionTitle"
                style={{ borderColor: specialistMeta.border }}
              >
                {specialistMeta.label}
              </p>
            </div>
          </div>

          <div className="tutorDashboardBrand" aria-label="BMEssentia">
            <span className="tutorDashboardBrandBme">BME</span>
            <span className="tutorDashboardBrandRest">ssentia.</span>
          </div>

          <div className="tutorDashboardNavbarActions">
            <button
              type="button"
              className="tutorDashboardProfileBtn"
              aria-label="Open my profile"
              onClick={() => handleSectionClick("my-profile")}
            >
              <img src={tutorPhotoUrl} alt={tutorName} />
            </button>
            <button
              type="button"
              className="tutorDashboardNotifyBtn"
              aria-label="Notifications"
            >
              <FaBell />
            </button>
          </div>
        </header>

        <div className="tutorDashboardLayout">
          <aside
            className={`tutorDashboardSideBar ${isSidebarCollapsed ? "collapsed" : ""}`}
          >
            <div className="tutorDashboardSidebarButton">
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                aria-label={
                  isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
                }
              >
                <FaBars color="var(--secondColor)" />
              </button>
            </div>

            <nav
              className="tutorDashboardSidebarNav"
              aria-label="Tutor dashboard"
            >
              {TUTOR_DASHBOARD_SECTIONS.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  className={`${activeSection === section.id ? "activeTab" : ""} ${isLocked ? "lockedTab" : ""}`}
                  onClick={() => handleSectionClick(section.id)}
                >
                  <span className="tutorDashboardTabLabel">
                    {isSidebarCollapsed ? section.shortLabel : section.label}
                  </span>
                  {isLocked && (
                    <span className="tutorDashboardTabLock" aria-label="Locked">
                      <FaLock />
                    </span>
                  )}
                </button>
              ))}
            </nav>

            {!isSidebarCollapsed && (
              <div className="tutorDashboardSidebarLogout">
                <button>Help & Support</button>
                <button type="button" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            )}
          </aside>

          <main
            className={`tutorDashboardOpenedSection ${isLocked ? "tutorDashboardOpenedSection--locked" : ""}`}
          >
            <div
              className={`tutorDashboardSectionWrap ${isLocked ? "tutorDashboardSectionWrap--locked" : ""}`}
              aria-hidden={isLocked ? "true" : "false"}
            >
              <ActiveSection />
            </div>
          </main>
        </div>
      </div>
      </div>

      {showUnderReview && (
        <UnderReviewDialog onEnter={handleCloseUnderReview} />
      )}
      {showActivatedCelebration && (
        <ActivatedDialog onEnter={handleEnterActivatedDashboard} />
      )}
    </div>
  );
}

function ActivatedDialog({ onEnter }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div className="tutorUnderReviewOverlay" role="dialog" aria-modal="true">
      <div className="tutorUnderReviewDialog tutorUnderReviewDialog--activated">
        <h2 className="tutorUnderReviewTitle">
          You&apos;re Activated<span>!</span>
        </h2>

        <p className="tutorUnderReviewLead">Welcome to BMEssentia.</p>

        <p className="tutorUnderReviewBody">
          Your application has been approved and your tutor profile is now live.
          Your dashboard is fully unlocked — schedule, cohorts, students, and
          earnings are all yours from here.
        </p>

        <p className="tutorUnderReviewBody">Let&apos;s get you teaching.</p>

        <button
          type="button"
          className="tutorUnderReviewButton"
          onClick={onEnter}
        >
          Enter My Dashboard
        </button>
      </div>
    </div>
  );
}

function UnderReviewDialog({ onEnter }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div className="tutorUnderReviewOverlay" role="dialog" aria-modal="true">
      <div className="tutorUnderReviewDialog">
        <h2 className="tutorUnderReviewTitle">
          Under Review<span>...</span>
        </h2>

        <p className="tutorUnderReviewLead">Your Application Is With Us.</p>

        <p className="tutorUnderReviewBody">
          Welcome to BMEssentia, Hasan. Everything you submitted has landed
          directly with our team. We are reviewing your background, your
          credentials, and what you want to teach.
        </p>

        <p className="tutorUnderReviewBody">
          We will be in touch within 48 hours to schedule your onboarding
          meeting. That is where we walk the platform together, lock in your
          schedule, and get you ready to teach.
        </p>
        <p className="tutorUnderReviewBody">
          In the meantime — everything you see behind this screen is yours the
          moment you are activated.
        </p>

        <button
          type="button"
          className="tutorUnderReviewButton"
          onClick={onEnter}
        >
          Enter My Workspace Preview
        </button>
      </div>
    </div>
  );
}
