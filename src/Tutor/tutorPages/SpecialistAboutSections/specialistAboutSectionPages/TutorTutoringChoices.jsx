import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs } from "firebase/firestore";
import toast, { Toaster } from "react-hot-toast";
import { auth, firestore } from "../../../../firebase";
import DynamicFooter from "../../../../B2B/DynamicFooter/DynamicFooter";
import "./tutorTutoringChoices.css";

const CATEGORY_META = {
    selectedCourses: { label: "Course", order: 1 },
    selectedDevices: { label: "Device", order: 2 },
    selectedGuides: { label: "Guide", order: 3 },
    outsideSubject: {
        label: "Specialist Subject",
        order: 4,
        reviewNote: "Goes live after review, you'll be notified soon.",
    },
};

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

function ScheduleSlot({ day, start, end }) {
    return (
        <div className="tutorChoicesScheduleSlot">
            <span className="tutorChoicesDay">{day}</span>
            <div className="tutorChoicesTimes">
                <span className="tutorChoicesTimePill">{start}</span>
                <span className="tutorChoicesTimeTo">to</span>
                <span className="tutorChoicesTimePill">{end}</span>
                <span className="tutorChoicesUtc">UTC</span>
            </div>
        </div>
    );
}

function ChoiceBlock({ label, title, days, reviewNote }) {
    if (!title) return null;

    const dayEntries = Object.entries(days ?? {});

    return (
        <div className={`tutorChoicesBlockWrap ${reviewNote ? "hasReviewNote" : ""}`}>
            {reviewNote && <p className="tutorChoicesReviewNote">{reviewNote}</p>}
            <span className="tutorChoicesBlockLabel">{label}</span>
            <div className="tutorChoicesBlock">
                <h3 className="tutorChoicesBlockTitle">
                    {title}
                    <span>.</span>
                </h3>
                {dayEntries.length > 0 && (
                    <div className="tutorChoicesScheduleRow">
                        {dayEntries.map(([day, slot]) => (
                            <ScheduleSlot
                                key={day}
                                day={day}
                                start={slot?.start ?? "--:--"}
                                end={slot?.end ?? "--:--"}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

export default function TutorTutoringChoices() {
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const specialistType = localStorage.getItem("tutorSpecialistType");
        if (!specialistType) {
            navigate("/specialist-info", { replace: true });
            return;
        }

        const uid = getUid();
        if (!uid) {
            setIsLoading(false);
            return;
        }

        let cancelled = false;
        (async () => {
            try {
                const collected = [];
                for (const [subName, meta] of Object.entries(CATEGORY_META)) {
                    const snap = await getDocs(
                        collection(firestore, "tutorAccounts", uid, subName)
                    );
                    snap.forEach((d) => {
                        const data = d.data();
                        const title = data.itemName || data.title || "";
                        if (!title) return;
                        collected.push({
                            id: `${subName}-${d.id}`,
                            label: meta.label,
                            order: meta.order,
                            reviewNote: meta.reviewNote,
                            title,
                            days: data.schedules?.days ?? {},
                        });
                    });
                }
                collected.sort((a, b) => a.order - b.order);
                if (!cancelled) setItems(collected);
            } catch (err) {
                console.error("Failed to load teaching choices:", err);
                if (!cancelled) {
                    toast.error("Failed to load your teaching choices.");
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [navigate]);

    const handleSaveContinue = () => {
        navigate("/specialist-about?section=verification&sub=1");
    };

    return (
        <>
            <Toaster position="top-center" />
            <div className="tutorChoicesMain">
                <div className="tutorChoicesPage">
                    <h1 className="tutorChoicesHeading">
                        Your Tutoring Choices<span>.</span>
                    </h1>

                    <div className="tutorChoicesList">
                        {isLoading ? (
                            <p className="tutorChoicesStatus">Loading your choices...</p>
                        ) : items.length ? (
                            items.map((item) => (
                                <ChoiceBlock
                                    key={item.id}
                                    label={item.label}
                                    title={item.title}
                                    days={item.days}
                                    reviewNote={item.reviewNote}
                                />
                            ))
                        ) : (
                            <p className="tutorChoicesStatus">
                                You haven&apos;t selected anything to teach yet.
                            </p>
                        )}
                    </div>

                    <div className="tutorChoicesSubmitWrap">
                        <button
                            type="button"
                            className="tutorChoicesSubmit"
                            onClick={handleSaveContinue}
                            disabled={isLoading}
                        >
                            Save and Continue
                        </button>
                    </div>
                </div>
                <DynamicFooter />
            </div>
        </>
    );
}
