import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    addDoc,
    collection,
    doc,
    getDocs,
    serverTimestamp,
    setDoc,
} from "firebase/firestore";
import toast from "react-hot-toast";
import courseFallback from "../../tutorAssets/Defibrillators.png";
import waves from "../../tutorAssets/waves.png";
import { auth, firestore } from "../../../firebase";
import { boardRoomPath } from "../../boardRoomDashboard/boardRoomPaths";
import { tutorDashboardPath } from "../tutorDashboardPaths";
import CohortCard, { CohortCardGrid } from "../../components/CohortCard";
import "./tutorDashboardSections.css";
import "./myCohortsSection.css";

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
];

const COHORT_CYCLE_DAYS = 30;
const NEXT_MONTH_CONFIRM_DAY = 21;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function toDateValue(value) {
    if (!value) return null;
    if (typeof value === "object" && typeof value.toDate === "function") {
        try {
            return value.toDate();
        } catch {
            return null;
        }
    }
    if (value instanceof Date) return value;
    if (typeof value === "number") return new Date(value);
    if (typeof value === "string") {
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
}

function daysSinceActivation(activatedAt) {
    const d = toDateValue(activatedAt);
    if (!d) return null;
    const diff = Date.now() - d.getTime();
    if (diff < 0) return 1;
    return Math.floor(diff / ONE_DAY_MS) + 1;
}

const DAY_ORDER = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
];

const DAY_SHORT = {
    Sunday: "Sun",
    Monday: "Mon",
    Tuesday: "Tue",
    Wednesday: "Wed",
    Thursday: "Thu",
    Friday: "Fri",
    Saturday: "Sat",
};

const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

function getScheduledDayKeys(days) {
    if (!days || typeof days !== "object") return [];
    return Object.keys(days)
        .filter((key) => DAY_ORDER.includes(key))
        .sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b));
}

function formatScheduleDays(days) {
    const keys = getScheduledDayKeys(days);
    if (!keys.length) return "";
    return keys.map((d) => DAY_SHORT[d]).join(" & ");
}

function formatTime12(hhmm) {
    if (!hhmm || typeof hhmm !== "string") return "";
    const [hStr, mStr] = hhmm.split(":");
    const h = Number(hStr);
    const m = Number(mStr);
    if (Number.isNaN(h)) return "";
    const period = h >= 12 ? "pm" : "am";
    const hour12 = ((h + 11) % 12) + 1;
    const minutes = String(Number.isNaN(m) ? 0 : m).padStart(2, "0");
    return `${hour12}:${minutes}${period}`;
}

function formatScheduleTime(days) {
    const keys = getScheduledDayKeys(days);
    if (!keys.length) return "";
    const startTime = days[keys[0]]?.start;
    const formatted = formatTime12(startTime || "");
    return formatted ? `${formatted} UTC` : "";
}

function formatOrdinal(n) {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function computeNextLectureDate(days) {
    const keys = getScheduledDayKeys(days);
    if (!keys.length) return "";

    const scheduledIndices = keys.map((k) => DAY_ORDER.indexOf(k));
    const now = new Date();
    const today = now.getDay();

    let minDelta = 8;
    scheduledIndices.forEach((idx) => {
        let delta = (idx - today + 7) % 7;
        if (delta === 0) delta = 7;
        if (delta < minDelta) minDelta = delta;
    });

    const next = new Date(now);
    next.setDate(now.getDate() + minDelta);
    return `${MONTH_NAMES[next.getMonth()]} ${formatOrdinal(next.getDate())}`;
}

export default function MyCohortsSection() {
    const navigate = useNavigate();
    const [cohorts, setCohorts] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [busyCohortId, setBusyCohortId] = useState(null);

    useEffect(() => {
        const uid = getUid();
        if (!uid) {
            setIsLoading(false);
            return undefined;
        }

        let cancelled = false;

        (async () => {
            try {
                const results = await Promise.all(
                    SUBJECT_SUBCOLLECTIONS.map((sub) =>
                        getDocs(collection(firestore, "tutorAccounts", uid, sub))
                    )
                );

                const collected = [];
                results.forEach((snap, idx) => {
                    const sub = SUBJECT_SUBCOLLECTIONS[idx];
                    snap.forEach((d) => {
                        const data = d.data();
                        if (!data?.itemName) return;
                        collected.push({
                            id: `${sub}-${d.id}`,
                            subcollection: sub,
                            docId: d.id,
                            itemName: data.itemName,
                            imageUrl: data.imageUrl || "",
                            schedules: data.schedules || null,
                            type: data.type || sub,
                            cohortActivated: Boolean(data.cohortActivated),
                            cohortActivateTime: data.cohortActivateTime || null,
                            nextMonthConfirmation: Boolean(data.nextMonthConfirmation),
                            activeCohortId: null,
                        });
                    });
                });

                // For each activated cohort, find the most recent activeCohort
                // subcollection doc whose cohortActivated === true and remember its id.
                const activatedTargets = collected.filter((c) => c.cohortActivated);
                if (activatedTargets.length) {
                    const activeSnaps = await Promise.all(
                        activatedTargets.map((c) =>
                            getDocs(
                                collection(
                                    firestore,
                                    "tutorAccounts",
                                    uid,
                                    c.subcollection,
                                    c.docId,
                                    "activeCohort"
                                )
                            ).catch((err) => {
                                console.error(
                                    "Failed to load activeCohort for",
                                    c.id,
                                    err
                                );
                                return null;
                            })
                        )
                    );
                    const idByCohort = {};
                    activeSnaps.forEach((snap, i) => {
                        if (!snap) return;
                        let bestId = null;
                        let bestTime = -Infinity;
                        snap.forEach((d) => {
                            const data = d.data();
                            if (data?.cohortActivated !== true) return;
                            const t = toDateValue(data.cohortActivateTime);
                            const ms = t ? t.getTime() : 0;
                            if (ms >= bestTime) {
                                bestTime = ms;
                                bestId = d.id;
                            }
                        });
                        if (bestId) idByCohort[activatedTargets[i].id] = bestId;
                    });
                    for (const c of collected) {
                        if (idByCohort[c.id]) c.activeCohortId = idByCohort[c.id];
                    }
                }

                if (!cancelled) {
                    setCohorts(collected);
                    setIsLoading(false);
                }
            } catch (err) {
                console.error("Failed to load tutor cohorts:", err);
                if (!cancelled) setIsLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const handleActivateCohort = async (cohort) => {
        const uid = getUid();
        if (!uid) {
            toast.error("Please log in again to activate this cohort.");
            return;
        }
        if (cohort.cohortActivated || busyCohortId === cohort.id) return;

        setBusyCohortId(cohort.id);
        try {
            const subjectRef = doc(
                firestore,
                "tutorAccounts",
                uid,
                cohort.subcollection,
                cohort.docId
            );
            const activeCohortColRef = collection(
                firestore,
                "tutorAccounts",
                uid,
                cohort.subcollection,
                cohort.docId,
                "activeCohort"
            );

            const [, activeCohortDocRef] = await Promise.all([
                setDoc(
                    subjectRef,
                    {
                        cohortActivated: true,
                        cohortActivateTime: serverTimestamp(),
                    },
                    { merge: true }
                ),
                addDoc(activeCohortColRef, {
                    cohortActivated: true,
                    cohortActivateTime: serverTimestamp(),
                    cycleDays: COHORT_CYCLE_DAYS,
                    nextMonthConfirmDay: NEXT_MONTH_CONFIRM_DAY,
                    nextMonthConfirmation: false,
                    tutorUid: uid,
                    subjectId: cohort.docId,
                    subjectType: cohort.type,
                    subjectName: cohort.itemName,
                    imageUrl: cohort.imageUrl || "",
                    schedules: cohort.schedules || null,
                    created_at: serverTimestamp(),
                    updated_at: serverTimestamp(),
                }),
            ]);

            const now = new Date();
            setCohorts((prev) =>
                prev.map((c) =>
                    c.id === cohort.id
                        ? {
                              ...c,
                              cohortActivated: true,
                              cohortActivateTime: now,
                              activeCohortId: activeCohortDocRef?.id || null,
                          }
                        : c
                )
            );
            toast.success("Cohort activated.");
        } catch (err) {
            console.error("Failed to activate cohort:", err);
            toast.error("Could not activate the cohort. Please try again.");
        } finally {
            setBusyCohortId(null);
        }
    };

    const handleEnterCohortSpace = (cohort) => {
        const uid = getUid();
        if (!uid) {
            toast.error("Please log in again to open the board room.");
            return;
        }
        const base = boardRoomPath("board-room", { tutor: true });
        const sep = base.includes("?") ? "&" : "?";
        const params = new URLSearchParams();
        params.set("tutorId", uid);
        params.set("subjectId", cohort.docId);
        params.set("subcollection", cohort.subcollection);
        if (cohort.activeCohortId) {
            params.set("cohortId", cohort.activeCohortId);
        }
        navigate(`${base}${sep}${params.toString()}`);
    };

    const handleConfirmNextMonth = async (cohort) => {
        const uid = getUid();
        if (!uid) {
            toast.error("Please log in again to confirm next month.");
            return;
        }
        if (cohort.nextMonthConfirmation || busyCohortId === cohort.id) return;

        setBusyCohortId(cohort.id);
        try {
            const subjectRef = doc(
                firestore,
                "tutorAccounts",
                uid,
                cohort.subcollection,
                cohort.docId
            );

            const writes = [
                setDoc(
                    subjectRef,
                    {
                        nextMonthConfirmation: true,
                        nextMonthConfirmationTime: serverTimestamp(),
                    },
                    { merge: true }
                ),
            ];

            if (cohort.activeCohortId) {
                writes.push(
                    setDoc(
                        doc(
                            firestore,
                            "tutorAccounts",
                            uid,
                            cohort.subcollection,
                            cohort.docId,
                            "activeCohort",
                            cohort.activeCohortId
                        ),
                        {
                            nextMonthConfirmation: true,
                            nextMonthConfirmationTime: serverTimestamp(),
                            updated_at: serverTimestamp(),
                        },
                        { merge: true }
                    )
                );
            }

            await Promise.all(writes);

            setCohorts((prev) =>
                prev.map((c) =>
                    c.id === cohort.id
                        ? { ...c, nextMonthConfirmation: true }
                        : c
                )
            );
            toast.success("Next month confirmed for this cohort.");
        } catch (err) {
            console.error("Failed to confirm next month:", err);
            toast.error("Could not confirm next month. Please try again.");
        } finally {
            setBusyCohortId(null);
        }
    };

    const hasPendingNextMonth = useMemo(
        () =>
            cohorts.some((c) => {
                if (!c.cohortActivated || c.nextMonthConfirmation) return false;
                const day = daysSinceActivation(c.cohortActivateTime);
                return (
                    day != null &&
                    day >= NEXT_MONTH_CONFIRM_DAY &&
                    day <= COHORT_CYCLE_DAYS
                );
            }),
        [cohorts]
    );

    return (
        <div className="tutorDashboardSection">
            {isLoading ? (
                <div className="cohortShimmer cohortShimmer--title" />
            ) : (
                <h2>
                    My Cohorts<span>.</span>
                </h2>
            )}
            {isLoading ? (
                <div className="cohortShimmer cohortShimmer--lead" />
            ) : (
                <p className="tutorDashboardSectionLead">
                    Manage your active cohorts, open the board room, and run live lectures.
                </p>
            )}

            <div className="tutorDashboardPanel tutorDashboardPanel--cohorts">
                {isLoading ? (
                    <CohortCardGrid>
                        {Array.from({ length: 2 }).map((_, idx) => (
                            <SkeletonCohortCard key={idx} />
                        ))}
                    </CohortCardGrid>
                ) : cohorts.length ? (
                    <CohortCardGrid>
                        {cohorts.map((subject) => {
                            const days = subject.schedules?.days;
                            const cohortDay = daysSinceActivation(
                                subject.cohortActivateTime
                            );
                            const showNextMonth =
                                subject.cohortActivated &&
                                cohortDay != null &&
                                cohortDay >= NEXT_MONTH_CONFIRM_DAY &&
                                cohortDay <= COHORT_CYCLE_DAYS &&
                                !subject.nextMonthConfirmation;
                            const isBusy = busyCohortId === subject.id;

                            const cohortData = {
                                courseImage: subject.imageUrl || courseFallback,
                                courseName: subject.itemName,
                                profileIcon: waves,
                                cohortDays: formatScheduleDays(days),
                                cohortTime: formatScheduleTime(days),
                                nextLectureDate: computeNextLectureDate(days),
                                lecturesRemaining: "7",
                                totalLectures: "8",
                            };

                            if (!subject.cohortActivated) {
                                return (
                                    <CohortCard
                                        key={subject.id}
                                        cardTitle="Start Cohort"
                                        cohort={cohortData}
                                        profileVariant="specialist"
                                        actions="double"
                                        primaryAction={{
                                            label: isBusy
                                                ? "Activating..."
                                                : "Activate Cohort",
                                            onClick: () =>
                                                handleActivateCohort(subject),
                                        }}
                                        secondaryAction={{
                                            label: "Edit Cohort times",
                                            onClick: () =>
                                                navigate(
                                                    tutorDashboardPath("my-schedule")
                                                ),
                                        }}
                                    />
                                );
                            }

                            if (showNextMonth) {
                                return (
                                    <CohortCard
                                        key={subject.id}
                                        cardTitle="Active Cohort"
                                        cohort={cohortData}
                                        profileVariant="specialist"
                                        actions="double"
                                        primaryAction={{
                                            label: "Enter Cohort Space",
                                            onClick: () =>
                                                handleEnterCohortSpace(subject),
                                        }}
                                        secondaryAction={{
                                            label: isBusy
                                                ? "Confirming..."
                                                : "Confirm Next Month",
                                            onClick: () =>
                                                handleConfirmNextMonth(subject),
                                        }}
                                    />
                                );
                            }

                            return (
                                <CohortCard
                                    key={subject.id}
                                    cardTitle={
                                        subject.nextMonthConfirmation
                                            ? "Next Month Confirmed"
                                            : "Active Cohort"
                                    }
                                    cohort={cohortData}
                                    profileVariant="specialist"
                                    actions="single"
                                    singleAction={{
                                        label: "Enter Cohort Space",
                                        onClick: () =>
                                            handleEnterCohortSpace(subject),
                                    }}
                                />
                            );
                        })}
                    </CohortCardGrid>
                ) : (
                    <p
                        style={{
                            textAlign: "center",
                            fontFamily: "Poppins, sans-serif",
                            fontStyle: "italic",
                        }}
                    >
                        No cohorts yet. Add your subjects from the My Profile tab to get started.
                    </p>
                )}
            </div>
            <div className="tutorUpcomingCoh">
                {isLoading ? (
                    <div className="cohortShimmer cohortShimmer--upcomingTitle" />
                ) : (
                    <h3>
                       Upcoming Cohort(s) 
                    </h3>
                )}
            </div>
            <div className="tutorUpcomingTime">
                <div className="upcomingCohLeft">
                    {isLoading ? (
                        <>
                            <div className="cohortShimmer cohortShimmer--statusTitle" />
                            <div className="cohortShimmer cohortShimmer--statusLine" />
                            <div className="cohortShimmer cohortShimmer--statusLine" />
                            <div className="cohortShimmer cohortShimmer--statusLine cohortShimmer--statusLineShort" />
                        </>
                    ) : (
                        <>
                            <h4>
                                Next Month's Cohorts Status <span>:</span>
                            </h4>
                            <p>
                               Teach the same selection again next month by confirming. Or you can request to change one or both of the subjects you teach or add a new subject from (my profile tab).  
                            </p>
                        </>
                    )}
                </div>
                <div className="upcomingCohRight">
                    {isLoading ? (
                        <>
                            <div className="cohortShimmer cohortShimmer--pendingText" />
                            <div className="cohortShimmer cohortShimmer--confirmBtn" />
                        </>
                    ) : (
                        <>
                            <p>
                                {hasPendingNextMonth
                                    ? "⏳ Pending Confirmation · Due by day 21 of each cohort's 30 day cycle"
                                    : "✓ All active cohorts are up to date for next month."}
                            </p>
                            {hasPendingNextMonth && (
                                <button type="button" disabled>
                                    Confirm on each cohort card
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

function SkeletonCohortCard() {
    return (
        <div className="cohortScheduleCardsMain">
            <div className="cohortCard">
                <div className="cohortShimmer cohortShimmer--cardTopTitle" />
                <div className="cohortCourseCard">
                    <div className="cohortShimmer cohortShimmer--courseImg" />
                    <div className="cohortShimmer cohortShimmer--courseName" />
                </div>
                <div className="cohortBottom">
                    <div className="cohortBottomSpecialist">
                        <div className="cohortBottomSpecialistProfile">
                            <div className="cohortShimmer cohortShimmer--specialistIcon" />
                            <div className="cohortShimmer cohortShimmer--specialistText" />
                        </div>
                    </div>
                    <div className="cohortBottomSchedule">
                        <div className="cohortShimmer cohortShimmer--scheduleLine" />
                        <div className="cohortShimmer cohortShimmer--scheduleLine cohortShimmer--scheduleLineShort" />
                        <div className="cohortShimmer cohortShimmer--scheduleLine" />
                    </div>
                </div>
            </div>
            <div className="cohartScheduleCardButton cohartScheduleCardButton--double">
                <div className="cohortShimmer cohortShimmer--button" />
                <div className="cohortShimmer cohortShimmer--button" />
            </div>
        </div>
    );
}
