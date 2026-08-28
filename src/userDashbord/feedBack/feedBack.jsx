import { useState } from "react";
import "./feedBack.css";
import logo from "../../assets/MainLogo.png";
import starNotFilled from "../../assets/star.svg";
import starFilled from "../../assets/starFilled.svg";
import home from "../../assets/home-smile.svg";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { firestore } from "../../firebase";
import toast, { Toaster } from "react-hot-toast";
import { useNavigate } from "react-router-dom";

export default function FeedBackDashbaord({ institutionalApproved } = {}) {
    const [rating, setRating] = useState(4); // Default rating is 4
    const [feedbackMessage, setFeedbackMessage] = useState(""); // State for feedback message
    const [isSubmitting, setIsSubmitting] = useState(false); // Prevent multiple submissions
    const [error, setError] = useState(null); // Handle errors
    const userId = localStorage.getItem("uid"); // Assuming userId is stored in localStorage
    const naviagte = useNavigate();
    const isLocked = institutionalApproved === false;

    // Function to handle star click
    const handleRating = (index) => {
        if (isLocked) return;
        setRating(index + 1); // Update rating when star is clicked
    };

    // Function to handle feedback submission
    const handleSubmit = async () => {
        if (isLocked) return;
        setIsSubmitting(true);
        setError(null);

        try {
            const feedbackData = {
                userId: userId || "", // Use 'anonymous' if userId is not available
                rating: rating,
                timestamp: serverTimestamp(),
                message: feedbackMessage.trim() || "", // Store message if provided, else null
            };

            // Add feedback to Firestore 'feedBacks' collection
            await addDoc(collection(firestore, "feedBacks"), feedbackData);

            // Reset form after successful submission
            setRating(4);
            setFeedbackMessage("");
            toast.success("Feedback submitted successfully!");
        } catch (err) {
            console.error("Error submitting feedback:", err);
            setError("Failed to submit feedback. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleGoHome = () => {
        if (isLocked) return;
        naviagte("/userDashboard/dashboard");
    };

    return (
        <div className={`privacyPolicyMain ${isLocked ? "feedBackLocked" : ""}`}>
            <Toaster position="top-center" reverseOrder={false} />
            <div className="feedBackLogo">
                <img src={logo} alt="Logo" />
            </div>
            <div className="feedBackBoxMain">
                <div className="feedBackBox">
                    <div className="feedBackBoxHeading">
                        <p>Your feedback</p>
                    </div>
                    <div className="feedBackBoxDesc">
                        <p>Please rate your experience below</p>
                    </div>
                    <div className="feedBackBoxRatings">
                        <div className="feedBackBoxRatingStars">
                            {[...Array(5)].map((_, index) => (
                                <img 
                                    key={index} 
                                    src={index < rating ? starFilled : starNotFilled} 
                                    alt="Star"
                                    onClick={() => handleRating(index)} 
                                    style={{ cursor: isLocked ? "not-allowed" : "pointer" }}
                                />
                            ))}
                        </div>
                        <div className="feedBackBoxRatingDigits">
                            <p>{rating}/5 stars</p>
                        </div>
                    </div>
                    <div className="feedBackAdditional">
                        <div className="feedBackAdditionalHeading">
                            <p>Additional feedback</p>
                        </div>
                        <div className="feedBackAdditionalInput">
                            <textarea 
                                rows={4} 
                                value={feedbackMessage}
                                onChange={(e) => !isLocked && setFeedbackMessage(e.target.value)}
                                placeholder="Give us your thoughts about our platform and application..."
                                disabled={isLocked}
                            />
                        </div>
                    </div>
                    {error && (
                        <div className="feedBackError" style={{ color: "red", margin: "10px 0" }}>
                            <p>{error}</p>
                        </div>
                    )}
                    <div className="feedBackSubmit">
                        <button type="button" onClick={handleSubmit} disabled={isSubmitting || isLocked}>
                            {isSubmitting ? "Submitting..." : "Submit feedback"}
                        </button>
                    </div>
                    <div className="feedBackSubmitOr">
                        <p>OR</p>
                    </div>
                    <div className="feedBackHomeButton">
                        <button type="button" onClick={() => handleGoHome()} onTouchStart={() => handleGoHome()} disabled={isLocked}>
                            <img src={home} alt="" /> Home
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}