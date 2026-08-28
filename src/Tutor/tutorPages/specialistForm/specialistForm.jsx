import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import toast, { Toaster } from "react-hot-toast";
import { auth, firestore } from "../../../firebase";
import "./specialistForm.css";
import DynamicFooter from "../../../B2B/DynamicFooter/DynamicFooter";

export default function SpecialistForm() {
    const navigate = useNavigate();

    const [fullName, setFullName] = useState("");
    const [workEmail, setWorkEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const specialistType = localStorage.getItem("tutorSpecialistType");
        if (!specialistType) {
            navigate("/specialist-info", { replace: true });
        }
    }, [navigate]);

    const validateForm = () => {
        const trimmedName = fullName.trim();
        const trimmedEmail = workEmail.trim();

        if (!trimmedName) {
            return "Full name is required.";
        }
       
        if (!trimmedEmail) {
            return "Work email is required.";
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmedEmail)) {
            return "Please enter a valid email address.";
        }
        if (!password) {
            return "Password is required.";
        }
        if (password.length < 6) {
            return "Password must be at least 6 characters long.";
        }
        if (!confirmPassword) {
            return "Please confirm your password.";
        }
        if (password !== confirmPassword) {
            return "Passwords do not match.";
        }
        return "";
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const validationError = validateForm();
        if (validationError) {
            toast.error(validationError);
            return;
        }

        const trimmedName = fullName.trim();
        const trimmedEmail = workEmail.trim();
        const specialistType = localStorage.getItem("tutorSpecialistType") || "";

        try {
            setLoading(true);

            const userCredentials = await createUserWithEmailAndPassword(
                auth,
                trimmedEmail,
                password
            );
            const user = userCredentials.user;

            const tutorDocRef = doc(firestore, "tutorAccounts", user.uid);
            await setDoc(tutorDocRef, {
                uid: user.uid,
                name: trimmedName,
                email: trimmedEmail,
                specialistType,
                created_at: serverTimestamp(),
            });

            localStorage.setItem("uid", user.uid);
            localStorage.setItem("tutorUid", user.uid);
            window.dispatchEvent(new CustomEvent("authChange"));

            setLoading(false);
            navigate("/specialist-about?section=personal");
        } catch (error) {
            console.error("Tutor signup error:", error);
            setLoading(false);

            if (error.code === "auth/email-already-in-use") {
                toast.error(
                    "An account with this email already exists. Please log in or use a different email."
                );
            } else if (error.code === "auth/invalid-email") {
                toast.error("The email address is not valid.");
            } else if (error.code === "auth/weak-password") {
                toast.error("Password is too weak. Please use a stronger password.");
            } else {
                toast.error(
                    error.message || "Something went wrong. Please try again."
                );
            }
        }
    };

    return (
      <>
        <Toaster position="top-center" />
        <div className="specialistFormMain">
            <div className="specialistForm">
                <h1>
                    Create Your BMEssentia <span>Tutor</span> Account<span>.</span>
                </h1>
                <p className="specialistFormSubtitle">
                    You are one step away from joining the world&apos;s only verified BME specialist
                    network. Set up your account and we will take it from there.
                </p>

                <form className="specialistFormFields" onSubmit={handleSubmit}>
                    <div className="specialistFormRow specialistFormRow--top">
                        <label className="specialistFormField specialistFormField--name">
                            <span className="specialistFormLabel">Full Name:</span>
                            <input
                                type="text"
                                className="specialistFormInput"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                            />
                        </label>
                        <label className="specialistFormField specialistFormField--email">
                            <span className="specialistFormLabel">Work Email:</span>
                            <input
                                type="email"
                                className="specialistFormInput"
                                value={workEmail}
                                onChange={(e) => setWorkEmail(e.target.value)}
                                required
                            />
                        </label>
                    </div>

                    <div className="specialistFormRow specialistFormRow--bottom">
                        <label className="specialistFormField specialistFormField--password">
                            <span className="specialistFormLabel">Password:</span>
                            <input
                                type="password"
                                className="specialistFormInput"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                minLength={6}
                            />
                        </label>
                        <label className="specialistFormField specialistFormField--password">
                            <span className="specialistFormLabel">Confirm Password:</span>
                            <input
                                type="password"
                                className="specialistFormInput"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                                minLength={6}
                            />
                        </label>
                    </div>

                    <div className="specialistFormSubmitWrap">
                        <button
                            type="submit"
                            className="specialistFormSubmit"
                            disabled={loading}
                        >
                            {loading ? "Creating Account..." : "Create My Account"}
                        </button>
                    </div>
                </form>

                <p className="specialistFormLegal">
                    By creating an account you agree to BMEssentia&apos;s Terms of Service and
                    Privacy Policy.
                </p>
            </div>
             <div className="specialistInfoFooter">
                        <DynamicFooter isMid={true} />
                    </div>
        </div>
         
      </>
    );
}
