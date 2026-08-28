import "./myTutoringHub.css";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, firestore } from "../../firebase";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import CohortCard, { CohortCardGrid } from "../../Tutor/components/CohortCard";
import {
  buildBoardRoomParams,
  getActiveEnrollmentItems,
  loadActiveCohort,
  sortCohortsByNextLecture,
} from "../../Tutor/utils/tutoringCohortUtils";

function getAppSessionUid(authUser) {
  if (typeof window === "undefined") return "";
  const stored =
    localStorage.getItem("uid") || localStorage.getItem("userId") || "";
  if (stored) return stored;
  if (authUser?.uid && !authUser.isAnonymous) return authUser.uid;
  return "";
}

export default function MyTutoringHub() {
  const navigate = useNavigate();
  const [user, authLoading] = useAuthState(auth);
  const [cohorts, setCohorts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const sessionUid = getAppSessionUid(user);
    if (authLoading && !sessionUid) return;

    if (!sessionUid) {
      setIsLoading(false);
      setError("Please sign in to view your tutoring hub.");
      return;
    }

    (async () => {
      try {
        setIsLoading(true);
        setError("");

        const userSnap = await getDoc(doc(firestore, "users", sessionUid));
        if (cancelled) return;

        const userData = userSnap.exists() ? userSnap.data() : {};
        const enrollmentItems = getActiveEnrollmentItems(userData);

        if (!enrollmentItems.length) {
          setCohorts([]);
          return;
        }

        const loaded = await Promise.all(
          enrollmentItems.map((item) =>
            loadActiveCohort(item).catch(() => null)
          )
        );

        if (cancelled) return;
        setCohorts(sortCohortsByNextLecture(loaded.filter(Boolean)));
      } catch (err) {
        console.error("Failed to load tutoring hub:", err);
        if (!cancelled) {
          setError("Failed to load your hub. Please try again.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const upcomingLectures = useMemo(
    () => sortCohortsByNextLecture(cohorts.filter((c) => c.nextDate)),
    [cohorts]
  );

  const handleNavigate = (cohort) => {
    const studentUid = getAppSessionUid(user);
    const params = buildBoardRoomParams(cohort, studentUid);
    navigate(`/board-room?${params.toString()}`);
  };

  const hasCohorts = cohorts.length > 0;

  const renderNavbar = () => (
    <div className="navbarMain new_home_navbar_spacer">
      <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
        <div className="nabarHomeMain">
          <div className="navbarHome">
            <NavBarImg />
            <div className="navbarHead">
              <NavBar />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {renderNavbar()}

      <div className="myTutoringHub">
        <div className="myTutoringHubInner">
          <div className="myTutoringHubHeader">
            <h1>
              My Tutoring Hub<span>.</span>
            </h1>
            <p>
              Your cohorts. Your tutors. Your live lectures. All in one place.
            </p>
          </div>

          {isLoading ? (
            <p className="myTutoringHubStatus">Loading your tutoring hub...</p>
          ) : error ? (
            <p className="myTutoringHubStatus myTutoringHubStatusError">
              {error}
            </p>
          ) : (
            <>
              <div className="myTutoringHubNextLecture">
                <h2>
                  My next Live Lecture{upcomingLectures.length !== 1 ? "s" : ""}{" "}
                  {upcomingLectures.length === 1 ? "is" : "are"} coming up
                  <span>:</span>
                </h2>
              </div>

              {upcomingLectures.length > 0 ? (
                <div className="myTutoringHubLectureList">
                  {upcomingLectures.map((cohort) => (
                    <div
                      key={cohort.enrollmentKey}
                      className="myTutoringHubLectureItem"
                    >
                      <div className="myTutoringHubLectureBox">
                        <img
                          src={cohort.specialistIcon}
                          alt={cohort.specialistLabel}
                          className="myTutoringHubLectureIcon"
                        />
                        <p>
                          {cohort.specialistLabel} · {cohort.tutorName} ·{" "}
                          {cohort.subjectName}
                          {cohort.nextDayName ? ` · ${cohort.nextDayName}` : ""}
                          {cohort.nextDateLabel
                            ? ` · ${cohort.nextDateLabel}`
                            : ""}
                          {cohort.timeLabel ? ` · ${cohort.timeLabel}` : ""}
                        </p>
                      </div>
                      <div className="myTutoringHubLectureAction">
                        <button
                          type="button"
                          onClick={() => handleNavigate(cohort)}
                        >
                          Join Live Lecture
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="myTutoringHubEmptyBox">
                  <p>None found.</p>
                </div>
              )}

              {!hasCohorts && (
                <div className="myTutoringHubPromo">
                  <h2>
                    You are mastering BME through your stack.{" "}
                    <span>Now take it live.</span>
                  </h2>
                  <p>
                    Get tutored on any course or device — inside or outside your
                    stack — by a verified BME specialist. Your stack stays
                    exactly as it is.
                  </p>
                </div>
              )}

              <div className="myTutoringHubCohorts">
                <h2>
                  My Active Cohorts<span>:</span>
                </h2>

                {hasCohorts ? (
                  <CohortCardGrid>
                    {cohorts.map((cohort) => {
                      const days = cohort.daysUntilNext;
                      const cardTitle =
                        days == null ? null : (
                          <>
                            Time for cohort start:{" "}
                            <span>
                              {days} Day{days === 1 ? "" : "s"}
                            </span>
                          </>
                        );

                      return (
                        <CohortCard
                          key={cohort.enrollmentKey}
                          cardTitle={cardTitle}
                          cohort={{
                            courseImage: cohort.courseImage,
                            courseName: cohort.subjectName,
                            tutorName: cohort.tutorName,
                            tutorImage: cohort.tutorImage,
                            cohortTime: cohort.timeLabel || "TBA",
                            nextLectureDate:
                              cohort.nextDateLabel || "Coming soon",
                            cohortDays: cohort.dayLabel || "TBA",
                            lecturesRemaining: cohort.lecturesRemaining,
                            totalLectures: cohort.totalLectures,
                            profileIcon: cohort.specialistIcon,
                          }}
                          profileVariant="tutor"
                          actions="single"
                          singleAction={{
                            label: "Enter Cohort Space",
                            onClick: () => handleNavigate(cohort),
                          }}
                        />
                      );
                    })}
                  </CohortCardGrid>
                ) : (
                  <p className="myTutoringHubEmptyText">None found.</p>
                )}
              </div>

              <div className="myTutoringHubCta">
                <button type="button" onClick={() => navigate("/specialists")}>
                  Meet your BME Specialists
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
