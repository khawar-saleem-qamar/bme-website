import { forwardRef, useImperativeHandle, useState } from "react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import toast from "react-hot-toast";
import { auth, firestore } from "../../../../firebase";
import "./specialistAboutSection2.css";

const SpecialistAboutSection2 = forwardRef(function SpecialistAboutSection2(_, ref) {
    const [jobTitle, setJobTitle] = useState("");
    const [employer, setEmployer] = useState("");
    const [yearsExperience, setYearsExperience] = useState("");
    const [linkedinUrl, setLinkedinUrl] = useState("");
    const [workEmail, setWorkEmail] = useState("");
    const [professionalBio, setProfessionalBio] = useState("");

    const validate = () => {
        if (!jobTitle.trim()) return "Job title / role is required.";
        if (!employer.trim()) return "Current employer or institution is required.";
        if (!yearsExperience.trim()) return "Years of experience is required.";
        const yearsNumber = Number(yearsExperience);
        if (Number.isNaN(yearsNumber) || yearsNumber < 0) {
            return "Years of experience must be a valid number.";
        }
        if (!linkedinUrl.trim()) return "LinkedIn profile URL is required.";
       
        if (!workEmail.trim()) return "Work email is required.";
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(workEmail.trim())) {
            return "Please enter a valid work email address.";
        }
        if (!professionalBio.trim()) return "Professional bio is required.";
        if (professionalBio.trim().length < 20) {
            return "Professional bio must be at least 20 characters.";
        }
        return "";
    };

    useImperativeHandle(ref, () => ({
        save: async () => {
            const validationError = validate();
            if (validationError) {
                toast.error(validationError);
                return { success: false };
            }

            const uid =
                auth.currentUser?.uid ||
                localStorage.getItem("tutorUid") ||
                localStorage.getItem("uid");

            if (!uid) {
                toast.error(
                    "You're not signed in. Please create your tutor account first."
                );
                return { success: false };
            }

            try {
                await setDoc(
                    doc(firestore, "tutorAccounts", uid),
                    {
                        professional: {
                            jobTitle: jobTitle.trim(),
                            employer: employer.trim(),
                            yearsExperience: Number(yearsExperience),
                            linkedinUrl: linkedinUrl.trim(),
                            workEmail: workEmail.trim(),
                            professionalBio: professionalBio.trim(),
                        },
                        professional_completed_at: serverTimestamp(),
                    },
                    { merge: true }
                );

                return { success: true };
            } catch (err) {
                console.error("Failed to save professional section:", err);
                toast.error(
                    err?.message || "Failed to save your details. Please try again."
                );
                return { success: false };
            }
        },
    }));

    return (
        <div className="specialistAboutSection2">
            <div className="specialistAboutSection2Columns">
                <div className="specialistAboutSection2Col">
                    <label className="specialistAboutField">
                        <span className="specialistAboutFieldLabel">Job Title / Role:</span>
                        <input
                            type="text"
                            className="specialistAboutInput"
                            value={jobTitle}
                            onChange={(e) => setJobTitle(e.target.value)}
                        />
                    </label>
                    <label className="specialistAboutField">
                        <span className="specialistAboutFieldLabel">
                            Current Employer or Institution:
                        </span>
                        <input
                            type="text"
                            className="specialistAboutInput"
                            value={employer}
                            onChange={(e) => setEmployer(e.target.value)}
                        />
                    </label>
                    <label className="specialistAboutField">
                        <span className="specialistAboutFieldLabel">
                            Years of Experience in BME or Related Field:
                        </span>
                        <input
                            type="text"
                            className="specialistAboutInput"
                            value={yearsExperience}
                            onChange={(e) => setYearsExperience(e.target.value)}
                        />
                    </label>
                </div>

                <div className="specialistAboutSection2Col">
                    <label className="specialistAboutField">
                        <span className="specialistAboutFieldLabel">LinkedIn Profile URL:</span>
                        <input
                            type="url"
                            className="specialistAboutInput"
                            value={linkedinUrl}
                            onChange={(e) => setLinkedinUrl(e.target.value)}
                        />
                    </label>
                    <label className="specialistAboutField">
                        <span className="specialistAboutFieldLabel">Work Email:</span>
                        <input
                            type="email"
                            className="specialistAboutInput"
                            value={workEmail}
                            onChange={(e) => setWorkEmail(e.target.value)}
                        />
                    </label>
                    <label className="specialistAboutField specialistAboutField--bio">
                        <span className="specialistAboutFieldLabel">Brief Professional Bio:</span>
                        <p className="specialistAboutBioHint">
                            Tell us about your background, your expertise, and what drives you to
                            teach. This will be reviewed by our team during your onboarding meeting.
                        </p>
                        <textarea
                            className="specialistAboutTextarea"
                            value={professionalBio}
                            onChange={(e) => setProfessionalBio(e.target.value)}
                            rows={8}
                        />
                    </label>
                </div>
            </div>
        </div>
    );
});

export default SpecialistAboutSection2;
