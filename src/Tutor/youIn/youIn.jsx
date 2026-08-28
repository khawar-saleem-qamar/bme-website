import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { httpsCallable } from "firebase/functions";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, functions } from "../../firebase";
import "./youIn.css";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";

export default function YouIn() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [user, authLoading] = useAuthState(auth);

    const sessionId = searchParams.get("session_id");
    const flowType = searchParams.get("type");

    const [confirmStatus, setConfirmStatus] = useState(
        sessionId && flowType === "tutoring" ? "pending" : "idle"
    );
    const [confirmError, setConfirmError] = useState("");
    const confirmCalled = useRef(false);
    const [isScrolled, setIsScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 0);
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        if (!sessionId || flowType !== "tutoring") return;
        if (authLoading) return;
        if (!user) {
            setConfirmStatus("error");
            setConfirmError("Please sign in to confirm your enrollment.");
            return;
        }
        if (confirmCalled.current) return;
        confirmCalled.current = true;

        const confirmTutorEnrollment = httpsCallable(
            functions,
            "confirmTutorEnrollment"
        );
        confirmTutorEnrollment({ sessionId })
            .then(() => {
                try {
                    localStorage.removeItem("enrollmentSelections");
                    localStorage.removeItem("selectedTutorId");
                    localStorage.removeItem("selectedSubjectId");
                    localStorage.removeItem("selectedSubjectType");
                    localStorage.removeItem("selectedSubjectId2");
                    localStorage.removeItem("selectedSubjectType2");
                    localStorage.removeItem("selectedCohortId");
                    localStorage.removeItem("selectedSubcollection");
                    localStorage.removeItem("selectedEnrollmentMode");
                } catch {
                    /* ignore */
                }
                setConfirmStatus("done");
                // Clean the session_id out of the URL so a refresh doesn't re-confirm.
                const next = new URLSearchParams(searchParams);
                next.delete("session_id");
                next.delete("type");
                setSearchParams(next, { replace: true });
            })
            .catch((err) => {
                console.error("confirmTutorEnrollment failed:", err);
                setConfirmStatus("error");
                setConfirmError(
                    err?.message ||
                    "Could not confirm your enrollment. Please contact support."
                );
            });
    }, [sessionId, flowType, user, authLoading, searchParams, setSearchParams]);

    const handleHubNavigate = () => {
        const isStackAndTutor =
            localStorage.getItem("individualType") === "stackAndTutor";
        if (isStackAndTutor) {
            navigate("/userDashboard");
        } else {
            navigate("/tutorHub");
        }
    };

    return (
        <>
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
            <div className="youInMain">
                <div className="youIn">
                    <h1>
                        You're In<span>.</span>
                    </h1>
                    {confirmStatus === "pending" && (
                        <div className="youInDesc">
                            <p>Confirming your payment...</p>
                        </div>
                    )}
                    {confirmStatus === "error" && (
                        <div className="youInDesc">
                            <p style={{ color: "#ff8e8e" }}>{confirmError}</p>
                        </div>
                    )}
                    <div className="youInDesc">
                        <p>
                            Your live BME sessions are confirmed and locked in. Your tutor has been notified. Your first session is already on your calendar. This is where real BME mastery begins.
                        </p>
                    </div>
                    <div className="youInPoints">
                        <div className="youInPoint">
                            <h2>1</h2>
                            <p>
                                Every session will be recorded and available inside your dedicated cohort space — rewatch at your own pace, on your own time, as many times as you need.
                            </p>
                        </div>
                        <div className="youInPoint">
                            <h2>2</h2>
                            <p>
                                You will be learning alongside a maximum of 15 students in your cohort, all studying the exact same device or course, creating a focused and high-quality learning environment built around depth not volume.
                            </p>
                        </div>
                        <div className="youInPoint">
                            <h2>3</h2>
                            <p>
                                Your cohort space is where your recordings live, where your tutor posts announcements and resources, and where your live sessions come to life — both live and on replay.
                            </p>
                        </div>
                        <div className="youInButton">
                            <button
                                onClick={handleHubNavigate}
                                disabled={confirmStatus === "pending"}
                            >
                                {confirmStatus === "pending"
                                    ? "Finishing up..."
                                    : localStorage.getItem("individualType") === "stackAndTutor"
                                        ? "Go to My Dashboard"
                                        : "Enter My Tutoring Hub"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
