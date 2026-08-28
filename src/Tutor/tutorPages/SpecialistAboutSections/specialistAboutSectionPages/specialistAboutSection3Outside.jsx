import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import toast, { Toaster } from "react-hot-toast";
import { auth, firestore } from "../../../../firebase";
import DynamicFooter from "../../../../B2B/DynamicFooter/DynamicFooter";
import "./specialistAboutSection3Outside.css";

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

export default function SpecialistAboutSection3Outside() {
    const navigate = useNavigate();
    const [choice, setChoice] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const specialistType = localStorage.getItem("tutorSpecialistType");
        if (!specialistType) {
            navigate("/specialist-info", { replace: true });
            return;
        }
        const saved = localStorage.getItem("tutorTeachOutsideSubjects");
        if (saved === "yes" || saved === "no") {
            setChoice(saved);
        }
    }, [navigate]);

    const selectChoice = async (value) => {
        if (saving) return;

        const uid = getUid();
        if (!uid) {
            toast.error("You're not signed in. Please create your tutor account first.");
            return;
        }

        setChoice(value);
        localStorage.setItem("tutorTeachOutsideSubjects", value);

        const outsideSubject = value === "yes";

        try {
            setSaving(true);
            await setDoc(
                doc(firestore, "tutorAccounts", uid),
                {
                    outsideSubject,
                    outsideSubject_updated_at: serverTimestamp(),
                },
                { merge: true }
            );
            setSaving(false);

            if (value === "yes") {
                navigate("/specialist-subject-form");
            } else {
                navigate("/tutor-tutoring-choices");
            }
        } catch (err) {
            console.error("Failed to save outside subject choice:", err);
            toast.error(
                err?.message || "Failed to save your choice. Please try again."
            );
            setSaving(false);
        }
    };

    return (
        <>
            <Toaster position="top-center" />
            <div className="specialistOutsideSubjectsMain">
                <div className="specialistOutsideSubjects">
                    <div className="specialistAboutSection3Outside">
                        <p className="specialistAboutOutsideSectionTag">
                            Section <span>2</span>/2
                        </p>

                        <h2 className="specialistAboutOutsideHeading">
                            Outside Subjects<span>:</span>
                        </h2>

                        <p className="specialistAboutOutsideQuestion">
                            Do you want to teach any subjects outside the BMEssentia library{" "}
                            <span>(</span>Specialist Subjects<span>)?</span>
                        </p>

                        <div className="specialistAboutOutsideActions">
                            <button
                                type="button"
                                className={`specialistAboutOutsideBtn specialistAboutOutsideBtn--yes ${choice === "yes" ? "selected" : ""}`}
                                onClick={() => selectChoice("yes")}
                                disabled={saving}
                            >
                                Yes
                            </button>
                            <button
                                type="button"
                                className={`specialistAboutOutsideBtn specialistAboutOutsideBtn--no ${choice === "no" ? "selected" : ""}`}
                                onClick={() => selectChoice("no")}
                                disabled={saving}
                            >
                                No
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <DynamicFooter />
        </>
    );
}
