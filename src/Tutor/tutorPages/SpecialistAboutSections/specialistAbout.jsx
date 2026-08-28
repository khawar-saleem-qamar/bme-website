import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import SpecialistAboutSection1 from "./specialistAboutSectionPages/specialistAboutSection1";
import SpecialistAboutSection2 from "./specialistAboutSectionPages/specialistAboutSection2";
import SpecialistAboutSection3 from "./specialistAboutSectionPages/specialistAboutSection3";
import SpecialistAboutSection4 from "./specialistAboutSectionPages/specialistAboutSection4";
import "./specialistAbout.css";

export const SPECIALIST_ABOUT_SECTIONS = {
    personal: {
        step: 1,
        sectionTitle: "Personal",
        pageTitle: "Tell Us About Yourself",
        pageSubtitle:
            "This information is used to verify your identity and set up your tutor profile on BMEssentia.",
    },
    professional: {
        step: 2,
        sectionTitle: "Professional",
        pageTitle: "Tell Us About Your Professional Background",
        pageSubtitle:
            "This helps us understand your expertise and match you with the right students on the platform.",
    },
    teaching: {
        step: 3,
        sectionTitle: "Teaching",
        pageTitle: "Tell Us What You Want to Teach",
        pageSubtitle:
            "Select the courses and devices you want to teach from BMEssentia's library. You can also add subjects outside our library by uploading your own materials.",
    },
    verification: {
        step: 4,
        sectionTitle: "Verification",
        pageTitle: "Verify Your Credentials",
        pageSubtitle:
            "Every BMEssentia tutor is verified before going live. This protects our students and ensures the highest standard of expertise across our specialist network.",
    },
};

const SECTION_COMPONENTS = {
    personal: SpecialistAboutSection1,
    professional: SpecialistAboutSection2,
    teaching: SpecialistAboutSection3,
    verification: SpecialistAboutSection4,
};

const VERIFICATION_SUB_STEPS = 3;

const SECTION_ORDER = ["personal", "professional", "teaching"];

const DEFAULT_SECTION = "personal";

export default function SpecialistAbout() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const sectionId = searchParams.get("section") || DEFAULT_SECTION;
    const verificationSub = Number(searchParams.get("sub") || "1");
    const personalSectionRef = useRef(null);
    const professionalSectionRef = useRef(null);
    const teachingSectionRef = useRef(null);
    const verificationSectionRef = useRef(null);
    const [saving, setSaving] = useState(false);

    const meta = useMemo(() => {
        return SPECIALIST_ABOUT_SECTIONS[sectionId] ?? SPECIALIST_ABOUT_SECTIONS[DEFAULT_SECTION];
    }, [sectionId]);

    const SectionContent = SECTION_COMPONENTS[sectionId] ?? SpecialistAboutSection1;

    useEffect(() => {
        const specialistType = localStorage.getItem("tutorSpecialistType");
        if (!specialistType) {
            navigate("/specialist-info", { replace: true });
            return;
        }
        if (!SPECIALIST_ABOUT_SECTIONS[sectionId]) {
            setSearchParams({ section: DEFAULT_SECTION }, { replace: true });
        }
    }, [sectionId, navigate, setSearchParams]);

    const handleSaveContinue = async () => {
        if (
            sectionId === "personal" ||
            sectionId === "professional" ||
            sectionId === "teaching"
        ) {
            if (saving) return;
            const activeRef =
                sectionId === "personal"
                    ? personalSectionRef
                    : sectionId === "professional"
                        ? professionalSectionRef
                        : teachingSectionRef;
            setSaving(true);
            const result = await activeRef.current?.save?.();
            setSaving(false);
            if (!result?.success) return;

            if (sectionId === "teaching") {
                navigate("/specialist-outside-subjects");
                return;
            }

            const currentIndex = SECTION_ORDER.indexOf(sectionId);
            if (currentIndex >= 0 && currentIndex < SECTION_ORDER.length - 1) {
                setSearchParams({ section: SECTION_ORDER[currentIndex + 1] });
                return;
            }
            navigate("/tutor-dashboard?section=my-profile");
            return;
        }

        if (sectionId === "verification") {
            if (verificationSub < VERIFICATION_SUB_STEPS) {
                if (saving) return;
                setSaving(true);
                const result = await verificationSectionRef.current?.save?.();
                setSaving(false);
                if (!result?.success) return;
                setSearchParams({ section: "verification", sub: String(verificationSub + 1) });
                return;
            }
            navigate("/tutor-dashboard?section=my-profile");
            return;
        }

        const currentIndex = SECTION_ORDER.indexOf(sectionId);
        if (currentIndex >= 0 && currentIndex < SECTION_ORDER.length - 1) {
            setSearchParams({ section: SECTION_ORDER[currentIndex + 1] });
            return;
        }
        navigate("/tutor-dashboard?section=my-profile");
    };

    const isVerification = sectionId === "verification";
    const isVerificationConfirm = isVerification && verificationSub === VERIFICATION_SUB_STEPS;

    return (
        <div className={`specialistAboutMain ${isVerification ? "specialistAboutMain--verification" : ""}`}>
            <Toaster position="top-center" />
            <div className="specialistAbout">
                <header
                    className={`specialistAboutHeader ${isVerification ? "specialistAboutHeader--verification" : ""}`}
                >
                    <div
                        className={`specialistAboutHeaderBox ${isVerification ? "specialistAboutHeaderBox--verification" : ""}`}
                    >
                        <h1>
                            {meta.pageTitle}
                            <span>.</span>
                        </h1>
                        <p className="specialistAboutHeaderSubtitle">{meta.pageSubtitle}</p>
                    </div>
                    <div className="specialistAboutStepBadge">
                        <span className="specialistAboutStepNum">{meta.step}</span>
                        <p className="specialistAboutStepTitle">
                            {meta.sectionTitle}
                            <span>.</span>
                        </p>
                    </div>
                </header>

                <main
                    className={`specialistAboutContent ${isVerification ? "specialistAboutContent--verification" : ""} ${isVerificationConfirm ? "specialistAboutContent--verification-confirm" : ""}`}
                >
                    {sectionId === "personal" ? (
                        <SpecialistAboutSection1 ref={personalSectionRef} />
                    ) : sectionId === "professional" ? (
                        <SpecialistAboutSection2 ref={professionalSectionRef} />
                    ) : sectionId === "teaching" ? (
                        <SpecialistAboutSection3 ref={teachingSectionRef} />
                    ) : sectionId === "verification" ? (
                        <SpecialistAboutSection4 ref={verificationSectionRef} />
                    ) : (
                        <SectionContent />
                    )}
                </main>

                {!isVerificationConfirm && (
                    <footer className="specialistAboutFooter">
                        <div className="specialistAboutSubmitWrap">
                            <button
                                type="button"
                                className="specialistAboutSubmit"
                                onClick={handleSaveContinue}
                                disabled={saving}
                            >
                                {saving ? "Saving..." : "Save and Continue"}
                            </button>
                        </div>
                    </footer>
                )}
            </div>
        </div>
    );
}
