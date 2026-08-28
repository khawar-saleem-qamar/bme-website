import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import toast, { Toaster } from "react-hot-toast";
import { auth, firestore } from "../../../firebase";
import "./tutorApplicationReceived.css";

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

const STEPS = [
    {
        id: "step-1",
        step: "Step 1",
        icon: "📑",
        title: "We Read Every Word You Submitted",
        paragraphs: [
            "Your application lands directly with our team. No bots. No filters.",
            "A real person reviews your background, your credentials, and what you want to teach — within 48 hours.",
        ],
    },
    {
        id: "step-2",
        step: "Step 2",
        icon: "📅",
        title: "We Sit Down With You",
        paragraphs: [
            "You will receive a meeting invitation on your registered email.",
            "This is a live session with the BMEssentia team — not an interview, not a test.",
            "A real conversation where we walk the platform together, lock in your subjects and schedule, and make sure you have everything you need to teach at the highest level.",
        ],
    },
    {
        id: "step-3",
        step: "Step 3",
        icon: "⚡",
        title: "We Activate You",
        paragraphs: [
            "Your agreement is signed. Your profile goes live. Your first cohort opens.",
            "From this moment you are a verified BMEssentia specialist — part of the only expert tutoring network built exclusively for biomedical engineering.",
        ],
    },
];

export default function TutorApplicationReceived() {
    const navigate = useNavigate();
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "instant" });
    }, []);

    const handleEnterDashboard = async () => {
        if (saving) return;

        const uid = getUid();
        if (!uid) {
            toast.error(
                "You're not signed in. Please create your tutor account first."
            );
            return;
        }

        try {
            setSaving(true);
            await setDoc(
                doc(firestore, "tutorAccounts", uid),
                {
                    activated: false,
                    activated_updated_at: serverTimestamp(),
                },
                { merge: true }
            );
            localStorage.setItem("tutorDashboardLocked", "true");
            localStorage.setItem("tutorDashboardLockedDialogPending", "true");
            setSaving(false);
            navigate("/tutor-dashboard?section=my-profile");
        } catch (err) {
            console.error("Failed to update tutor activation flag:", err);
            toast.error(
                err?.message || "Something went wrong. Please try again."
            );
            setSaving(false);
        }
    };

    return (
        <div className="tutorApplicationReceivedMain">
            <Toaster position="top-center" />
            <div className="tutorApplicationReceived">
                <header className="tutorApplicationReceivedHeader">
                    <h1 className="tutorApplicationReceivedTitle">
                        You've Applied. Now We Take It From Here<span>.</span>
                    </h1>
                    <p className="tutorApplicationReceivedSubtitle">
                        Every tutor on BMEssentia is hand-verified by our team. What comes next is
                        not automated — it is personal.
                    </p>

                    <div className="tutorApplicationReceivedBadge">
                        <span className="tutorApplicationReceivedBadgeCheck" aria-hidden>
                            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
                                <path
                                    d="M5 12.5l4 4 10-10"
                                    fill="none"
                                    stroke="#ffffff"
                                    strokeWidth="3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </span>
                        <span className="tutorApplicationReceivedBadgeText">
                            Application Received<span>.</span>
                        </span>
                    </div>

                    <h2 className="tutorApplicationReceivedSectionHeading">
                        What Happens Next<span>:</span>
                    </h2>
                </header>

                <section className="tutorApplicationReceivedStepsRow">
                    {STEPS.map((step) => (
                        <article key={step.id} className="tutorApplicationReceivedStep">
                            <h3 className="tutorApplicationReceivedStepLabel">
                                {step.step}
                                <span>:</span>
                            </h3>

                            <p className="tutorApplicationReceivedStepHeading">
                                <span
                                    className="tutorApplicationReceivedStepIcon"
                                    aria-hidden
                                >
                                    {step.icon}
                                </span>
                                {step.title}
                                <span className="tutorApplicationReceivedStepHeadingDot">.</span>
                            </p>

                            <div className="tutorApplicationReceivedStepBody">
                                {step.paragraphs.map((p, idx) => (
                                    <p
                                        key={idx}
                                        className="tutorApplicationReceivedStepParagraph"
                                    >
                                        {p}
                                    </p>
                                ))}
                            </div>
                        </article>
                    ))}
                </section>

                <footer className="tutorApplicationReceivedFooter">
                    <div className="tutorApplicationReceivedSubmitWrap">
                        <button
                            type="button"
                            className="tutorApplicationReceivedSubmit"
                            onClick={handleEnterDashboard}
                            disabled={saving}
                        >
                            {saving ? "Loading..." : "Enter My Dashboard"}
                        </button>
                    </div>
                </footer>
            </div>
        </div>
    );
}
