import { useNavigate } from "react-router-dom";
import DynamicFooter from "../../../B2B/DynamicFooter/DynamicFooter";
import graduation from "../../tutorAssets/graduation.png";
import buildings from "../../tutorAssets/buildings.png";
import "./specialistInfo.css";

function ClinicalIcon() {
    return (
        <svg
            className="specialistInfoClinicalSvg"
            viewBox="0 0 64 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden
        >
            <path
                d="M2 16H10L14 8L20 24L26 12L30 16H62"
                stroke="white"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

const SPECIALISTS = [
    {
        id: "academic",
        number: "1",
        title: "Academic Specialist",
        description:
            "You live and breathe BME education. Whether you teach it, research it, or have built your career around mastering it academically — your knowledge belongs in front of the next generation of biomedical engineers.",
        buttonText: "I am an Academic Specialist",
        icon: graduation,
        iconType: "image",
    },
    {
        id: "industry",
        number: "2",
        title: "Industry Specialist",
        description:
            "You have been in the field. You know how the industry actually works — the devices, the engineering, the real decisions that textbooks never cover. That experience is exactly what students need.",
        buttonText: "I am an Industry Specialist",
        icon: buildings,
        iconType: "image",
    },
    {
        id: "clinical",
        number: "3",
        title: "Clinical Specialist",
        description:
            "You have worked with these devices where it matters most — in clinical environments, with real patients, under real pressure. That level of knowledge cannot be taught from a classroom. Now it can be.",
        buttonText: "I am a Clinical Specialist",
        icon: null,
        iconType: "clinical",
    },
];

export default function SpecialistInfo() {
    const navigate = useNavigate();

    const handleSelect = (specialistId) => {
        localStorage.setItem("tutorSpecialistType", specialistId);
        navigate("/specialist-form");
    };

    return (
        <div className="specialistInfoMain">
            <div className="specialistInfo">
                <h1>
                    What Kind of Specialist Are You<span>?</span>
                </h1>

                <div className="specialistInfoCards">
                    {SPECIALISTS.map((specialist) => (
                        <div key={specialist.id} className="specialistInfoCardWrap">
                            <div className="specialistInfoCardIcon">
                                {specialist.iconType === "clinical" ? (
                                    <ClinicalIcon />
                                ) : (
                                    <img src={specialist.icon} alt="" />
                                )}
                            </div>
                            <div className="specialistInfoCard">
                                <p className="specialistInfoCardNumber">{specialist.number}</p>
                                <h2>{specialist.title}</h2>
                                <p className="specialistInfoCardDesc">{specialist.description}</p>
                                <button
                                    type="button"
                                    className="specialistInfoCardBtn"
                                    onClick={() => handleSelect(specialist.id)}
                                >
                                    {specialist.buttonText}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="specialistInfoFooterBanner">
                    <p>
                        Your tutor type defines how you teach, who you teach, and how students find
                        you. Choose the one that best represents your background and expertise.
                    </p>
                </div>
            </div>

            <div className="specialistInfoFooter">
                <DynamicFooter isMid={true} />
            </div>
        </div>
    );
}
