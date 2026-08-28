import { useNavigate } from "react-router-dom";
import DynamicFooter from "../../B2B/DynamicFooter/DynamicFooter";
import { captureReferralFromUrl, getStoredReferrerId } from "../../utils/referralSystem";
import "./tutorAuth.css";

export default function TutorAuth() {
    const navigate = useNavigate();

    const goToSignup = () => {
        captureReferralFromUrl();
        const referrerId = getStoredReferrerId();
        navigate(referrerId ? `/signup?ref-${referrerId}` : "/signup");
    };

    const handleTutorNavigate = () => {
        sessionStorage.setItem("signupIndividualType", "tutoring");
        localStorage.setItem("individualType", "tutoring");
        goToSignup();
    };

    const handleStackNavigate = () => {
        sessionStorage.setItem("signupIndividualType", "stackAndTutor");
        localStorage.setItem("individualType", "stackAndTutor");
        goToSignup();
    };

    const blocks = [
        {
            title: "Live Expert",
            subtitle: "Tutoring",
            description: "A verified BME specialist — academic, engineer, or clinician — teaching your exact course or device live, twice a week, built entirely around you. Pick your subject. Choose your tutor. Start learning.",
            buttonText: "Find My Tutor", // Fixed typo: butonText → buttonText
            link: "/dashboard/student",
        },
        {
            title: "Build My",
            subtitle: "Specialization Stack",
            description: "Configure your complete BME learning path. Choose your courses, your devices, your career tools — structured around where you're going. Add live tutoring to anything in your stack, whenever you're ready.",
            buttonText: "Build My Stack",
            link: "/dashboard/tutor",
        },
    ];

    return (
        <div className="tutorAuthMain">
            <div className="tutorAuth">
                <h1>How Do You Want to <span>Master</span> BME<span>?</span></h1>
                <p className="tutorMainTitle">
                    Both paths give you access to the world's only Biomedical Engineering Operating System. 
                    Choose what fits you right now.
                </p>

                <div className="tutorAuthBoxes">
                    <div className="tutorAuthBoxMain">
                        <div className="tutorBox">
                            <h2>
                                {blocks[0].title} <br />
                                {blocks[0].subtitle}
                            </h2>
                            <p>{blocks[0].description}</p>
                        </div>
                        <button onClick={handleTutorNavigate}>{blocks[0].buttonText}</button>
                    </div>
                    <p className="tutorAuthOr">OR</p>
                    <div className="tutorAuthBoxMain">
                        <div className="tutorBox">
                            <h2>
                                {blocks[1].title} <br />
                                {blocks[1].subtitle}
                            </h2>
                            <p>{blocks[1].description}</p>
                        </div>
                        <button onClick={handleStackNavigate}>{blocks[1].buttonText}</button>
                    </div>
                </div>
            </div>
            <div className="tutorAuthFooter">
                <DynamicFooter isMid={true} />
            </div>
        </div>
    );
}