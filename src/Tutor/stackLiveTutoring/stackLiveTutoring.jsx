import "./stackLiveTutoring.css";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";
import cap from "../tutorAssets/graduation.png";
import defibrillator from "../tutorAssets/Defibrillators.png";
import {
    buildNameToIdMaps,
    buildStackTutoringOptions,
    loadActivatedTutorsWithMeta,
    loadUserStackData,
    readEnrollmentSelections,
    writeEnrollmentSelections,
} from "../utils/tutorSubjectUtils";

const ITEM_FALLBACK_IMAGE = {
    course: cap,
    device: defibrillator,
};

const ENROLLMENT_KEY = (opt) => `${opt.subjectType}:${opt.subjectId}`;

export default function StackLiveTutoring() {
    const navigate = useNavigate();
    const [options, setOptions] = useState([]);
    const [addedKeys, setAddedKeys] = useState(new Set());
    const [carouselIndex, setCarouselIndex] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const uid = localStorage.getItem("uid");
            if (!uid) {
                navigate("/login", { replace: true });
                return;
            }

            try {
                setIsLoading(true);
                const [stackData, nameMaps, tutorData] = await Promise.all([
                    loadUserStackData(uid),
                    buildNameToIdMaps(),
                    loadActivatedTutorsWithMeta(),
                ]);

                if (cancelled) return;

                if (!stackData) {
                    setLoadError("No stack found. Please build your stack first.");
                    setOptions([]);
                    return;
                }

                const tutoringOptions = buildStackTutoringOptions(
                    stackData,
                    nameMaps,
                    tutorData
                );
                setOptions(tutoringOptions);

                const existing = readEnrollmentSelections();
                const keys = new Set(
                    existing.map((e) => `${e.subjectType}:${e.subjectId}`)
                );
                setAddedKeys(keys);
            } catch (err) {
                console.error("Failed to load stack live tutoring:", err);
                if (!cancelled) {
                    setLoadError("Failed to load tutoring options. Please try again.");
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [navigate]);

    const visibleOptions = useMemo(() => {
        if (options.length <= 2) return options;
        const slice = [];
        for (let i = 0; i < 2; i++) {
            const idx = (carouselIndex + i) % options.length;
            slice.push(options[idx]);
        }
        return slice;
    }, [options, carouselIndex]);

    const handlePrev = () => {
        if (options.length <= 2) return;
        setCarouselIndex((prev) => (prev - 1 + options.length) % options.length);
    };

    const handleNext = () => {
        if (options.length <= 2) return;
        setCarouselIndex((prev) => (prev + 1) % options.length);
    };

    const handleAddTutoring = (opt) => {
        const key = ENROLLMENT_KEY(opt);
        if (addedKeys.has(key)) return;

        const existing = readEnrollmentSelections();
        const already = existing.some(
            (e) =>
                e.subjectId === opt.subjectId && e.subjectType === opt.subjectType
        );
        if (already) {
            setAddedKeys((prev) => new Set([...prev, key]));
            return;
        }

        const tutor = opt.defaultTutor;
        if (!tutor?.tutorId) {
            toast.error("No specialists available for this subject right now.");
            return;
        }

        const entry = {
            tutorId: tutor.tutorId,
            subjectId: opt.subjectId,
            subjectType: opt.subjectType,
            itemName: opt.itemName,
            activeCohortId: tutor.cohortId || null,
        };

        writeEnrollmentSelections([...existing, entry]);
        setAddedKeys((prev) => new Set([...prev, key]));
        toast.success("Live tutoring added!");
    };

    const handleRemove = (opt) => {
        const key = ENROLLMENT_KEY(opt);
        const existing = readEnrollmentSelections();
        const filtered = existing.filter(
            (e) =>
                !(e.subjectId === opt.subjectId && e.subjectType === opt.subjectType)
        );
        writeEnrollmentSelections(filtered);
        setAddedKeys((prev) => {
            const next = new Set(prev);
            next.delete(key);
            return next;
        });
    };

    const handleBrowseAll = () => {
        navigate("/specialists");
    };

    const handleDeclineTutoring = () => {
        navigate("/userDashboard", { replace: true });
    };

    const handleConfirm = () => {
        const enrollment = readEnrollmentSelections();
        if (enrollment.length > 0) {
            navigate("/enrollmentSummary");
        } else {
            navigate("/userDashboard");
        }
    };

    return (
        <div className="stackLiveTutoringMain">
            <Toaster position="top-center" />
            <div className="stackLiveTutoring">
                <div className="stackLiveTutoringHeader">
                    <h1>
                        One More Thing Before You Build<span>.</span>
                    </h1>
                    <p className="stackLiveTutoringSubtitle">
                        <span className="stackLiveTutoringAccent">
                            Live expert tutoring
                        </span>{" "}
                        is available right now. Add a verified BME specialist to
                        anything in your stack — or outside it entirely. Your stack
                        stays exactly as you built it.
                    </p>
                </div>

                <div className="stackLiveTutoringPanel">
                    <div className="stackLiveTutoringSection stackLiveTutoringSectionTop">
                        <h2>Available for Live Tutoring In Your Stack<span>:</span></h2>

                        {isLoading && (
                            <p className="stackLiveTutoringStatus">Loading tutoring options...</p>
                        )}
                        {!isLoading && loadError && (
                            <p className="stackLiveTutoringStatus stackLiveTutoringError">
                                {loadError}
                            </p>
                        )}
                        {!isLoading && !loadError && options.length === 0 && (
                            <p className="stackLiveTutoringStatus">
                                No live tutoring is available for your stack items right now.
                                You can browse all specialists below.
                            </p>
                        )}

                        {!isLoading && !loadError && options.length > 0 && (
                            <div className="stackLiveTutoringCarousel">
                                {options.length > 2 && (
                                    <button
                                        type="button"
                                        className="stackLiveTutoringArrow stackLiveTutoringArrowLeft"
                                        onClick={handlePrev}
                                        aria-label="Previous"
                                    >
                                        ‹
                                    </button>
                                )}

                                <div className="stackLiveTutoringCards">
                                    {visibleOptions.map((opt) => {
                                        const key = ENROLLMENT_KEY(opt);
                                        const isAdded = addedKeys.has(key);
                                        const imageSrc =
                                            opt.imageUrl ||
                                            ITEM_FALLBACK_IMAGE[opt.subjectType] ||
                                            cap;

                                        return (
                                            <div
                                                key={key}
                                                className="stackLiveTutoringCard"
                                            >
                                                <div className="stackLiveTutoringCardTop">
                                                    <div className="stackLiveTutoringCardLeft">
                                                        <img
                                                            src={imageSrc}
                                                            alt={opt.itemName}
                                                            className="stackLiveTutoringThumb"
                                                        />
                                                        <div className="stackLiveTutoringCardInfo">
                                                            <h3>{opt.itemName}</h3>
                                                            <p className="stackLiveTutoringSessions">
                                                                2 sessions/week - 1 month tutoring
                                                            </p>
                                                            <p className="stackLiveTutoringPrice">
                                                                $399/month
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="stackLiveTutoringCohortBox">
                                                        <p>
                                                            Cohort start/end:{" "}
                                                            {opt.cohortStartDate} -{" "}
                                                            {opt.cohortEndDate}
                                                        </p>
                                                        <p>
                                                            {opt.cohortDay} - {opt.cohortTime}
                                                        </p>
                                                    </div>

                                                    <div className="stackLiveTutoringSpots">
                                                        <span className="stackLiveTutoringSpotsNum">
                                                            {opt.spotsRemaining}
                                                        </span>
                                                        <span className="stackLiveTutoringSpotsLabel">
                                                            spots remaining
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="stackLiveTutoringCardActions">
                                                    {isAdded ? (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="stackLiveTutoringBtnAdded"
                                                                disabled
                                                            >
                                                                Live Tutoring Added
                                                            </button>
                                                            <p className="stackLiveTutoringHint">
                                                                You will choose your specialist in
                                                                the next step.
                                                            </p>
                                                            <button
                                                                type="button"
                                                                className="stackLiveTutoringBtnRemove"
                                                                onClick={() => handleRemove(opt)}
                                                            >
                                                                Remove
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="stackLiveTutoringBtnAdd"
                                                                onClick={() =>
                                                                    handleAddTutoring(opt)
                                                                }
                                                            >
                                                                Add Live Tutoring
                                                            </button>
                                                            <p className="stackLiveTutoringHint">
                                                                {opt.specialistCount} verified
                                                                specialist
                                                                {opt.specialistCount !== 1
                                                                    ? "s"
                                                                    : ""}{" "}
                                                                available
                                                            </p>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {options.length > 2 && (
                                    <button
                                        type="button"
                                        className="stackLiveTutoringArrow stackLiveTutoringArrowRight"
                                        onClick={handleNext}
                                        aria-label="Next"
                                    >
                                        ›
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="stackLiveTutoringDivider" />

                    <div className="stackLiveTutoringSection stackLiveTutoringSectionBottom">
                        <h2>Live Tutoring Outside Your Stack<span>:</span></h2>
                        <p className="stackLiveTutoringOutsideDesc">
                            Want to be tutored on something outside your stack<span>?</span> <br /> Pick any
                            course, device or guide on the platform. It won't touch your
                            stack.
                        </p>
                        <div className="stackLiveTutoringFooterBtns">
                            <button
                                type="button"
                                className="stackLiveTutoringFooterBtn"
                                onClick={handleBrowseAll}
                            >
                                Browse All Available Tutors
                            </button>
                            <button
                                type="button"
                                className="stackLiveTutoringFooterBtn"
                                onClick={handleConfirm}
                            >
                                Confirm picks and start
                            </button>
                            <button
                                type="button"
                                className="stackLiveTutoringFooterBtn stackLiveTutoringFooterBtnSkip"
                                onClick={handleDeclineTutoring}
                            >
                                Not interested, Start my BMEssentia Journey
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
