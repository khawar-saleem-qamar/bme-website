import "./tutorHub.css";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, firestore } from "../../firebase";

import cap from "../tutorAssets/graduation.png";
import buildings from "../tutorAssets/buildings.png";
import waves from "../tutorAssets/waves.png";
import defibrillator from "../tutorAssets/Defibrillators.png";
import sword from "../../B2B/assets/t.webp";
import CohortCard, { CohortCardGrid } from "../components/CohortCard";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";

const FALLBACK_TUTOR_IMAGE =
    "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8dHV0b3J8ZW58MHx8MHx8fDA%3D&auto=format&fit=crop&w=500&q=60";

const SPECIALIST_TYPE_META = {
    academic: { label: "Academic Specialist", icon: cap },
    industry: { label: "Industry Specialist", icon: buildings },
    clinical: { label: "Clinical Specialist", icon: waves },
};

const SUBJECT_SUBCOLLECTION_BY_TYPE = {
    course: "selectedCourses",
    device: "selectedDevices",
    guide: "selectedGuides",
    outsideSubject: "outsideSubject",
};

const TYPE_FALLBACK_IMAGE = {
    course: cap,
    device: defibrillator,
    guide: waves,
    outsideSubject: cap,
};

const TYPE_SOURCE_COLLECTION = {
    course: "courses",
    device: "products",
    guide: "bmessence_module",
};

const SESSIONS_PER_MONTH = 8;

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

const DAY_ORDER = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

const DAY_ABBREV = {
    Monday: "Mon",
    Tuesday: "Tue",
    Wednesday: "Wed",
    Thursday: "Thu",
    Friday: "Fri",
    Saturday: "Sat",
    Sunday: "Sun",
};

const DAY_NAME_TO_INDEX = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
};

function ordinalSuffix(n) {
    const v = n % 100;
    if (v >= 11 && v <= 13) return "th";
    switch (n % 10) {
        case 1: return "st";
        case 2: return "nd";
        case 3: return "rd";
        default: return "th";
    }
}

function toJsDate(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") {
        try { return value.toDate(); } catch { /* fall through */ }
    }
    if (value instanceof Date) return value;
    if (typeof value === "string" || typeof value === "number") {
        const d = new Date(value);
        return isNaN(d.getTime()) ? null : d;
    }
    if (typeof value === "object" && typeof value.seconds === "number") {
        return new Date(value.seconds * 1000);
    }
    return null;
}

function format24To12(timeStr) {
    if (!timeStr || typeof timeStr !== "string") return "";
    const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return timeStr;
    const h = parseInt(m[1], 10);
    const minutes = m[2];
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${h12}:${minutes} ${ampm}`;
}

function getValidDayEntries(days) {
    if (!days || typeof days !== "object") return [];
    return Object.entries(days)
        .filter(([, slot]) => slot?.start || slot?.end)
        .sort(
            ([a], [b]) =>
                (DAY_ORDER.indexOf(a) === -1 ? 99 : DAY_ORDER.indexOf(a)) -
                (DAY_ORDER.indexOf(b) === -1 ? 99 : DAY_ORDER.indexOf(b))
        );
}

function formatScheduleLabels(days) {
    const valid = getValidDayEntries(days);
    if (!valid.length) return { dayLabel: "", timeLabel: "", dayNames: [] };
    const dayLabel = valid.map(([d]) => DAY_ABBREV[d] || d).join(" & ");
    const startRaw = valid[0][1].start || "";
    const endRaw = valid[0][1].end || "";
    const startFmt = format24To12(startRaw);
    const endFmt = format24To12(endRaw);
    const timeLabel =
        startFmt && endFmt ? `${startFmt} - ${endFmt}` : startFmt || endFmt;
    return {
        dayLabel,
        timeLabel,
        dayNames: valid.map(([d]) => d),
    };
}

function nextSessionDate(dayNames, fromDate = new Date(), notAfter = null) {
    const validIdx = (dayNames || [])
        .map((d) => DAY_NAME_TO_INDEX[d])
        .filter((v) => v !== undefined);
    if (!validIdx.length) return null;
    const today = new Date(fromDate);
    today.setHours(0, 0, 0, 0);
    let best = null;
    for (const idx of validIdx) {
        const delta = (idx - today.getDay() + 7) % 7;
        const d = new Date(today);
        d.setDate(d.getDate() + delta);
        if (!best || d < best) best = d;
    }
    if (notAfter && best > notAfter) return null;
    return best;
}

function countPastSessions(startDate, endDate, dayNames) {
    if (!startDate || !endDate || endDate < startDate) return 0;
    const validIdx = new Set(
        (dayNames || [])
            .map((d) => DAY_NAME_TO_INDEX[d])
            .filter((v) => v !== undefined)
    );
    if (!validIdx.size) return 0;
    let count = 0;
    const cur = new Date(startDate);
    cur.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(0, 0, 0, 0);
    while (cur <= end) {
        if (validIdx.has(cur.getDay())) count++;
        cur.setDate(cur.getDate() + 1);
    }
    return count;
}

function formatDateLabel(date) {
    if (!date) return "";
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}${ordinalSuffix(
        date.getDate()
    )}`;
}

function pickFromData(data, candidates) {
    for (const key of candidates) {
        const v = data?.[key];
        if (typeof v === "string" && v.trim()) return v;
    }
    const video = data?.video;
    if (video && typeof video === "object") {
        for (const key of candidates) {
            const v = video?.[key];
            if (typeof v === "string" && v.trim()) return v;
        }
    }
    return "";
}

async function loadActiveCohort(item, expiresAtDate) {
    const { tutorId, subjectId, subjectType, activeCohortId } = item || {};
    if (!tutorId || !subjectId) return null;

    const tutorSnap = await getDoc(doc(firestore, "tutorAccounts", tutorId));
    if (!tutorSnap.exists()) return null;
    const tutor = tutorSnap.data() ?? {};

    const subcollection = SUBJECT_SUBCOLLECTION_BY_TYPE[subjectType];
    let subjectDoc = {};
    if (subcollection) {
        try {
            const subSnap = await getDoc(
                doc(
                    firestore,
                    "tutorAccounts",
                    tutorId,
                    subcollection,
                    subjectId
                )
            );
            if (subSnap.exists()) subjectDoc = subSnap.data() ?? {};
        } catch (err) {
            console.error("Failed to load subject doc:", err);
        }
    }

    let imageUrl =
        typeof subjectDoc.imageUrl === "string" && subjectDoc.imageUrl.trim()
            ? subjectDoc.imageUrl
            : "";
    if (!imageUrl && subjectType !== "outsideSubject") {
        const sourceCollection = TYPE_SOURCE_COLLECTION[subjectType];
        if (sourceCollection) {
            try {
                const srcSnap = await getDoc(
                    doc(firestore, sourceCollection, subjectId)
                );
                if (srcSnap.exists()) {
                    imageUrl = pickFromData(srcSnap.data() ?? {}, [
                        "icon",
                        "image",
                        "thumbnail",
                        "thumbnailUrl",
                    ]);
                }
            } catch (err) {
                console.error("Failed to load source image:", err);
            }
        }
    }

    const days =
        subjectDoc.schedules?.days ||
        (Array.isArray(tutor.teachingSelections)
            ? tutor.teachingSelections.find(
                (it) => it?.selectedItemId === subjectId
            )?.schedules?.days
            : null) ||
        null;

    const meta =
        SPECIALIST_TYPE_META[tutor.specialistType] ||
        { label: "BME Specialist", icon: cap };

    const tutorName =
        tutor?.personal?.fullName ||
        tutor?.name ||
        tutor?.professional?.workEmail ||
        "BME Specialist";
    const tutorImage =
        tutor?.personal?.photoUrl ||
        tutor?.photoUrl ||
        FALLBACK_TUTOR_IMAGE;

    const subjectName =
        item.itemName ||
        subjectDoc.itemName ||
        subjectDoc.title ||
        subjectDoc.name ||
        "Subject";

    const courseImage =
        imageUrl ||
        TYPE_FALLBACK_IMAGE[subjectType] ||
        defibrillator;

    const { dayLabel, timeLabel, dayNames } = formatScheduleLabels(days);

    const cohortStartDate = toJsDate(item.enrolledAt) || null;
    const expiry = expiresAtDate || null;

    const nextDate = nextSessionDate(dayNames, new Date(), expiry);
    const past = cohortStartDate
        ? countPastSessions(cohortStartDate, new Date(), dayNames)
        : 0;
    const lecturesRemaining = Math.max(0, SESSIONS_PER_MONTH - past);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextFloor = nextDate ? new Date(nextDate) : null;
    if (nextFloor) nextFloor.setHours(0, 0, 0, 0);
    const daysUntilNext = nextFloor
        ? Math.max(0, Math.round((nextFloor - today) / (1000 * 60 * 60 * 24)))
        : null;

    return {
        tutorId,
        subjectId,
        subjectType,
        activeCohortId: activeCohortId || "",
        tutorName,
        tutorImage,
        specialistLabel: meta.label,
        specialistIcon: meta.icon,
        subjectName,
        courseImage,
        days,
        dayLabel,
        timeLabel,
        dayNames,
        nextDate,
        nextDateLabel: formatDateLabel(nextDate),
        daysUntilNext,
        lecturesRemaining: String(lecturesRemaining),
        totalLectures: String(SESSIONS_PER_MONTH),
        cohortStartDate,
        cohortEndDate: expiry,
    };
}

export default function TutorHub() {
    const navigate = useNavigate();
    const [user, authLoading] = useAuthState(auth);
    const [cohorts, setCohorts] = useState([]);
    const [subscriptionStatus, setSubscriptionStatus] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [isScrolled, setIsScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 0);
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        let cancelled = false;
        const sessionUid =
            (user?.uid && !user.isAnonymous && user.uid) ||
            localStorage.getItem("uid") ||
            localStorage.getItem("userId") ||
            "";
        if (authLoading && !sessionUid) return;
        if (!sessionUid) {
            setIsLoading(false);
            setError("Please sign in to view your tutoring hub.");
            return;
        }
        (async () => {
            try {
                setIsLoading(true);
                const userSnap = await getDoc(
                    doc(firestore, "users", sessionUid)
                );
                if (cancelled) return;
                const sub = userSnap.exists()
                    ? userSnap.data()?.tutoringSubscription
                    : null;
                if (!sub || !Array.isArray(sub.items) || sub.items.length === 0) {
                    setSubscriptionStatus(null);
                    setCohorts([]);
                    setError("");
                    return;
                }
                const expiresAtDate = toJsDate(sub.expiresAt);
                const isExpired =
                    sub.status === "expired" ||
                    (expiresAtDate && expiresAtDate < new Date());
                setSubscriptionStatus(isExpired ? "expired" : "active");
                if (isExpired) {
                    setCohorts([]);
                    return;
                }
                const loaded = await Promise.all(
                    sub.items.map((it) =>
                        loadActiveCohort(it, expiresAtDate).catch(() => null)
                    )
                );
                if (cancelled) return;
                setCohorts(loaded.filter(Boolean));
                setError("");
            } catch (err) {
                console.error("Failed to load tutor hub:", err);
                if (!cancelled) setError("Failed to load your hub. Please try again.");
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [user, authLoading]);

    const upcomingCohort = useMemo(() => {
        if (!cohorts.length) return null;
        const withDates = cohorts.filter((c) => c.nextDate);
        if (!withDates.length) return cohorts[0];
        return withDates.reduce(
            (best, c) =>
                !best || c.nextDate < best.nextDate ? c : best,
            null
        );
    }, [cohorts]);

    const upcomingDayName = useMemo(() => {
        if (!upcomingCohort?.nextDate) return "";
        return DAY_ORDER[
            (upcomingCohort.nextDate.getDay() + 6) % 7
        ];
    }, [upcomingCohort]);

    const handleNavigate = (cohort) => {
        const params = new URLSearchParams({ section: "board-room" });
        if (cohort?.tutorId) params.set("tutorId", cohort.tutorId);
        if (cohort?.subjectId) params.set("subjectId", cohort.subjectId);
        if (cohort?.subjectType) {
            const sub = SUBJECT_SUBCOLLECTION_BY_TYPE[cohort.subjectType];
            if (sub) params.set("subcollection", sub);
            params.set("subjectType", cohort.subjectType);
        }
        if (cohort?.activeCohortId) {
            params.set("activeCohortId", cohort.activeCohortId);
            params.set("cohortId", cohort.activeCohortId);
        }
        const studentUid =
            (user?.uid && !user.isAnonymous && user.uid) ||
            localStorage.getItem("uid") ||
            localStorage.getItem("userId") ||
            "";
        if (studentUid) params.set("studentId", studentUid);
        // Student board room route is /board-room (no /tutor segment).
        navigate(`/board-room?${params.toString()}`);
    };

    const renderHeader = () => (
        <div className="tutoringHubHeader">
            <h1>
                My Tutoring Hub<span>.</span>
            </h1>
            <p>Your cohorts. Your tutors. Your live lectures. All in one place.</p>
        </div>
    );

    if (authLoading || isLoading) {
        return (
            <div className="tutoringHubMain">
                <div className="tutoringHub">
                    {renderHeader()}
                    <p style={{ marginTop: 30, color: "white" }}>
                        Loading your tutoring hub...
                    </p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <>
              <div className="navbarMain new_home_navbar_spacer">
        <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
              </div>
            </div>
          </div>
        </div>
      </div>
            <div className="tutoringHubMain">
                <div className="tutoringHub">
                    {renderHeader()}
                    <p style={{ marginTop: 30, color: "#ff8e8e" }}>{error}</p>
                </div>
            </div>
            </>
        );
    }

    if (!subscriptionStatus || subscriptionStatus === "expired") {
        return (
            <div className="tutoringHubMain">
                <div className="tutoringHub">
                    {renderHeader()}
                    <p style={{ marginTop: 30, color: "white" }}>
                        {subscriptionStatus === "expired"
                            ? "Your tutoring subscription has expired. Re-enroll to continue."
                            : "You don't have any active tutoring sessions yet."}
                    </p>
                    <div
                        className="tutorHubJoinButton"
                        style={{ marginTop: 20 }}
                    >
                        <button
                            type="button"
                            onClick={() => navigate("/specialists")}
                        >
                            Browse Specialists
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
       <>
         <div className="navbarMain new_home_navbar_spacer">
        <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
              </div>
            </div>
          </div>
        </div>
      </div>
        <div className="tutoringHubMain">
            <div className="tutoringHub">
                {renderHeader()}

                {upcomingCohort && (
                    <>
                        <div className="tutorHubNextLecture">
                            <h2>
                                My next Live Lecture is coming up<span>:</span>
                            </h2>
                        </div>
                        <div className="tutorHubSpecialistInfo">
                            <div className="tutorHubTeachInfo">
                                <img
                                    src={upcomingCohort.specialistIcon}
                                    alt={upcomingCohort.specialistLabel}
                                />
                                <p>
                                    {upcomingCohort.specialistLabel} ·{" "}
                                    {upcomingCohort.tutorName} ·{" "}
                                    {upcomingCohort.subjectName}
                                    {upcomingDayName ? ` · ${upcomingDayName}` : ""}
                                    {upcomingCohort.nextDateLabel
                                        ? ` · ${upcomingCohort.nextDateLabel}`
                                        : ""}
                                    {upcomingCohort.timeLabel
                                        ? ` · ${upcomingCohort.timeLabel}`
                                        : ""}
                                </p>
                            </div>
                        </div>
                        <div className="tutorHubJoinButton">
                            <button
                                type="button"
                                onClick={() => handleNavigate(upcomingCohort)}
                            >
                                Join Live Lecture
                            </button>
                        </div>
                    </>
                )}

                <h2>
                    My Active Cohorts<span>:</span>
                </h2>
                <CohortCardGrid>
                    {cohorts.map((cohort) => {
                        const days = cohort.daysUntilNext;
                        const cardTitle =
                            days == null ? null : (
                                <>
                                    Time for cohort start:{" "}
                                    <span>
                                        {days} Day{days === 1 ? "" : "s"}
                                    </span>
                                </>
                            );
                        return (
                            <CohortCard
                                key={`${cohort.tutorId}-${cohort.subjectId}`}
                                cardTitle={cardTitle}
                                cohort={{
                                    courseImage: cohort.courseImage,
                                    courseName: cohort.subjectName,
                                    tutorName: cohort.tutorName,
                                    tutorImage: cohort.tutorImage,
                                    cohortTime: cohort.timeLabel || "TBA",
                                    nextLectureDate:
                                        cohort.nextDateLabel || "Coming soon",
                                    cohortDays: cohort.dayLabel || "TBA",
                                    lecturesRemaining: cohort.lecturesRemaining,
                                    totalLectures: cohort.totalLectures,
                                    profileIcon: cohort.specialistIcon,
                                }}
                                profileVariant="tutor"
                                actions="single"
                                singleAction={{
                                    label: "Enter Cohort Space",
                                    onClick: () => handleNavigate(cohort),
                                }}
                            />
                        );
                    })}
                </CohortCardGrid>

                <div className="cohortScheduleButton">
                    <div className="tutorHubButtons" />
                    <div className="tutorHubButtons tutorHubButtons1">
                        <button type="button">My Schedule</button>
                    </div>
                    <div className="tutorHubButtons tutorHubButtons2">
                        <div className="tutorHubEssentiabutton">
                            <img src={sword} alt="" />
                            <button type="button">
                                Become an Essentia Architect
                            </button>
                        </div>
                        <p>
                            Unlock custom learning timelines, advanced stack control, <br />{" "}
                            and architect-level status across the platform.
                        </p>
                    </div>
                </div>
            </div>
        </div>
       </>
    );
}
