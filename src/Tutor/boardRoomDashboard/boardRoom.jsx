import "./boardRoom.css";
import { FaBars } from "react-icons/fa";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where,
} from "firebase/firestore";

import { firestore } from "../../firebase";
import BoardRoomSection from "./sections/BoardRoomSection";
import LiveLectureRoomSection from "./sections/LiveLectureRoomSection";
import LectureLibrarySection from "./sections/LectureLibrarySection";
import LectureNotesSection from "./sections/LectureNotesSection";
import AssignmentsSection from "./sections/AssignmentsSection";
import MaterialSection from "./sections/MaterialSection";
import {
    isTutorBoardRoom,
} from "./boardRoomPaths";
import SiteNavbar from "../../Components/Navbar/SiteNavbar";

const BASE_SECTIONS = [
    { id: "board-room", label: "Board Room", shortLabel: "BR" },
    { id: "live-lecture-room", label: "Live Lecture Room", shortLabel: "LR" },
    { id: "lecture-library", label: "Lecture Library", shortLabel: "LL" },
    { id: "lecture-notes", label: "Lecture Notes", shortLabel: "LN" },
    { id: "assignments", label: "Assignments", shortLabel: "A" },
];

const TUTOR_MATERIAL_SECTION = {
    id: "material",
    label: "Material",
    shortLabel: "M",
};

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
];

const SUBJECT_TYPE_TO_SUBCOLLECTION = {
    course: "selectedCourses",
    device: "selectedDevices",
    guide: "selectedGuides",
};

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

const BOARD_ROOM_MOBILE_NOTICE_KEY = "bme_board_room_mobile_notice_dismissed";
const BOARD_ROOM_MOBILE_MQ = "(max-width: 900px)";

function isBoardRoomMobileViewport() {
    if (typeof window === "undefined") return false;
    return window.matchMedia(BOARD_ROOM_MOBILE_MQ).matches;
}

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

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

function formatDateLabel(date) {
    if (!date) return "";
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}${ordinalSuffix(
        date.getDate()
    )}`;
}

function format24To12(timeStr) {
    if (!timeStr || typeof timeStr !== "string") return "";
    const trimmed = timeStr.trim();
    const m12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
    if (m12) {
        const h = parseInt(m12[1], 10);
        const minutes = m12[2];
        const ampm = m12[3].toUpperCase();
        const h12 = h % 12 || 12;
        return `${h12}:${minutes}${ampm}`;
    }
    const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (!m24) return trimmed;
    const h = parseInt(m24[1], 10);
    const minutes = m24[2];
    const ampm = h >= 12 ? "pm" : "am";
    const h12 = h % 12 || 12;
    return `${h12}:${minutes}${ampm}`;
}

function parseScheduleTime(timeStr) {
    if (!timeStr || typeof timeStr !== "string") return null;
    const trimmed = timeStr.trim();
    const m12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
    if (m12) {
        let hours = parseInt(m12[1], 10);
        const minutes = parseInt(m12[2], 10);
        const ampm = m12[3].toLowerCase();
        if (ampm === "pm" && hours !== 12) hours += 12;
        if (ampm === "am" && hours === 12) hours = 0;
        return { hours, minutes };
    }
    const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (!m24) return null;
    return { hours: parseInt(m24[1], 10), minutes: parseInt(m24[2], 10) };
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

function getNextLectureStartDateTime(days, now = new Date()) {
    const entries = getValidDayEntries(days);
    if (!entries.length) return null;

    let best = null;
    let bestDayName = "";

    for (const [dayName, slot] of entries) {
        const dayIndex = DAY_NAME_TO_INDEX[dayName];
        const startParts = parseScheduleTime(slot?.start);
        if (dayIndex === undefined || !startParts) continue;

        const candidate = new Date(now);
        const daysUntil = (dayIndex - candidate.getDay() + 7) % 7;
        candidate.setDate(candidate.getDate() + daysUntil);
        candidate.setHours(startParts.hours, startParts.minutes, 0, 0);

        if (candidate <= now) {
            candidate.setDate(candidate.getDate() + 7);
        }

        if (!best || candidate < best) {
            best = candidate;
            bestDayName = dayName;
        }
    }

    if (!best) return null;
    return { date: best, dayName: bestDayName };
}

export { isTutorBoardRoom, boardRoomPath } from "./boardRoomPaths";

export default function BoardRoom() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const location = useLocation();

    const isTutorMode = isTutorBoardRoom(location.pathname);

    const sections = useMemo(
        () =>
            isTutorMode
                ? [...BASE_SECTIONS, TUTOR_MATERIAL_SECTION]
                : BASE_SECTIONS,
        [isTutorMode]
    );

    const [isTutorAuthChecked, setIsTutorAuthChecked] = useState(!isTutorMode);

    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [showMobileNotice, setShowMobileNotice] = useState(() => {
        if (!isBoardRoomMobileViewport()) return false;
        try {
            return sessionStorage.getItem(BOARD_ROOM_MOBILE_NOTICE_KEY) !== "1";
        } catch {
            return true;
        }
    });

    const sectionFromParams = searchParams.get("section");

    const tutorIdParam = searchParams.get("tutorId");
    const subjectIdParam = searchParams.get("subjectId");
    const subcollectionParam = searchParams.get("subcollection");
    const subjectTypeParam = searchParams.get("subjectType");
    const cohortIdParam =
        searchParams.get("cohortId") || searchParams.get("activeCohortId");

    const resolvedTutorId =
        tutorIdParam || localStorage.getItem("tutorUid") || "";
    const subcollectionFromType =
        SUBJECT_TYPE_TO_SUBCOLLECTION[subjectTypeParam] || "";
    const resolvedSubcollection = SUBJECT_SUBCOLLECTIONS.includes(
        subcollectionParam
    )
        ? subcollectionParam
        : subcollectionFromType;

    const [tutorName, setTutorName] = useState("");
    const [subjectName, setSubjectName] = useState("");
    const [scheduleDays, setScheduleDays] = useState(null);

    useEffect(() => {
        if (!resolvedTutorId) {
            setTutorName("");
            return undefined;
        }

        let cancelled = false;
        (async () => {
            try {
                const snap = await getDoc(
                    doc(firestore, "tutorAccounts", resolvedTutorId)
                );
                if (cancelled || !snap.exists()) return;
                const data = snap.data() || {};
                setTutorName(
                    data.personal?.fullName ||
                        data.name ||
                        data.fullName ||
                        ""
                );
            } catch (err) {
                console.error("Failed to load tutor name:", err);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [resolvedTutorId]);

    useEffect(() => {
        if (!resolvedTutorId || !subjectIdParam || !resolvedSubcollection) {
            setSubjectName("");
            return undefined;
        }

        let cancelled = false;
        (async () => {
            try {
                const snap = await getDoc(
                    doc(
                        firestore,
                        "tutorAccounts",
                        resolvedTutorId,
                        resolvedSubcollection,
                        subjectIdParam
                    )
                );
                if (cancelled || !snap.exists()) return;
                const data = snap.data() || {};
                setSubjectName(
                    data.subjectName ||
                        data.itemName ||
                        data.title ||
                        data.name ||
                        ""
                );
            } catch (err) {
                console.error("Failed to load subject name:", err);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [resolvedTutorId, subjectIdParam, resolvedSubcollection]);

    // Load the cohort schedule (days + times) from the active cohort doc.
    useEffect(() => {
        if (!resolvedTutorId || !subjectIdParam || !resolvedSubcollection) {
            setScheduleDays(null);
            return undefined;
        }

        let cancelled = false;
        (async () => {
            try {
                let cohortId = cohortIdParam;

                // Resolve the active cohort id when it's missing in the URL.
                if (!cohortId) {
                    const activeCohortRef = collection(
                        firestore,
                        "tutorAccounts",
                        resolvedTutorId,
                        resolvedSubcollection,
                        subjectIdParam,
                        "activeCohort"
                    );
                    const qs = await getDocs(
                        query(
                            activeCohortRef,
                            where("cohortActivated", "==", true)
                        )
                    );
                    let bestId = "";
                    let bestTime = -Infinity;
                    qs.forEach((d) => {
                        const data = d.data() || {};
                        const t = Math.max(
                            data.cohortActivateTime?.toMillis?.() ?? 0,
                            data.created_at?.toMillis?.() ?? 0
                        );
                        if (t >= bestTime) {
                            bestTime = t;
                            bestId = d.id;
                        }
                    });
                    cohortId = bestId;
                }

                if (!cohortId) {
                    if (!cancelled) setScheduleDays(null);
                    return;
                }

                const snap = await getDoc(
                    doc(
                        firestore,
                        "tutorAccounts",
                        resolvedTutorId,
                        resolvedSubcollection,
                        subjectIdParam,
                        "activeCohort",
                        cohortId
                    )
                );
                if (cancelled || !snap.exists()) return;
                const data = snap.data() || {};
                setScheduleDays(data.schedules?.days || null);
            } catch (err) {
                console.error("Failed to load cohort schedule:", err);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [resolvedTutorId, subjectIdParam, resolvedSubcollection, cohortIdParam]);

    const scheduleInfo = useMemo(() => {
        const entries = getValidDayEntries(scheduleDays);
        if (!entries.length) return null;

        const daysLabel = entries
            .map(([day]) => DAY_ABBREV[day] || day)
            .join(" & ");

        const next = getNextLectureStartDateTime(scheduleDays);
        const startRaw = next
            ? scheduleDays?.[next.dayName]?.start
            : entries[0]?.[1]?.start;
        const timeLabel = format24To12(startRaw);
        const nextDateLabel = next ? formatDateLabel(next.date) : "";

        return { daysLabel, timeLabel, nextDateLabel };
    }, [scheduleDays]);

    const activeSection = useMemo(() => {
        const matched = sections.find((s) => s.id === sectionFromParams);
        return matched?.id || sections[0].id;
    }, [sectionFromParams, sections]);

    useEffect(() => {
        if (!isTutorMode) {
            setIsTutorAuthChecked(true);
            return;
        }
        const tutorUid = localStorage.getItem("tutorUid");
        if (!tutorUid) {
            navigate("/login", { replace: true });
            return;
        }
        setIsTutorAuthChecked(true);
    }, [isTutorMode, navigate]);

    useEffect(() => {
        if (isTutorMode && !isTutorAuthChecked) return;
        const isValid = sections.some((s) => s.id === sectionFromParams);

        if (!isValid) {
            const nextParams = new URLSearchParams(searchParams);
            nextParams.set("section", sections[0].id);
            const basePath = isTutorMode ? "/board-room/tutor" : "/board-room";
            navigate(`${basePath}?${nextParams.toString()}`, { replace: true });
        }
    }, [
        sectionFromParams,
        isTutorMode,
        isTutorAuthChecked,
        navigate,
        searchParams,
        sections,
    ]);

    const handleTabClick = (sectionId) => {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set("section", sectionId);
        const basePath = isTutorMode ? "/board-room/tutor" : "/board-room";
        navigate(`${basePath}?${nextParams.toString()}`, { replace: true });
    };

    const handleSidebarToggle = () => {
        setIsSidebarCollapsed((prev) => !prev);
    };

    const dismissMobileNotice = () => {
        setShowMobileNotice(false);
        try {
            sessionStorage.setItem(BOARD_ROOM_MOBILE_NOTICE_KEY, "1");
        } catch {
            /* ignore */
        }
    };

    if (isTutorMode && !isTutorAuthChecked) {
        return null;
    }

    const openedSectionComponent = {
        "board-room": <BoardRoomSection />,
        "live-lecture-room": <LiveLectureRoomSection />,
        "lecture-library": <LectureLibrarySection />,
        "lecture-notes": <LectureNotesSection />,
        "assignments": <AssignmentsSection />,
        "material": <MaterialSection />,
    }[activeSection];

    return (
        <div
            className={`boardRoomPage ${
                isTutorMode ? "boardRoomPage--noNav" : ""
            }`}
        >
            {!isTutorMode && <SiteNavbar className="boardRoomSiteNavbar" />}

            <div className="boardRoomMain" data-tutor-mode={isTutorMode || undefined}>
                <div className="boardRoom">
                    {showMobileNotice && (
                        <div className="boardRoomMobileNotice" role="status">
                            <p>
                                <strong>Best on a larger screen.</strong> Board
                                Room and live lectures work on phone for browsing,
                                but recording and full live tools are designed for
                                desktop.
                            </p>
                            <button
                                type="button"
                                onClick={dismissMobileNotice}
                                aria-label="Dismiss notice"
                            >
                                ×
                            </button>
                        </div>
                    )}
                    <div className="boardRoomTitle">
                        <h2>
                            {tutorName ? `${tutorName}'s ` : ""}
                            <span>{subjectName}</span> Cohort<span>.</span>
                        </h2>
                        <p>
                            {scheduleInfo ? (
                                <>
                                    {scheduleInfo.daysLabel}
                                    {scheduleInfo.timeLabel
                                        ? ` · ${scheduleInfo.timeLabel} UTC`
                                        : ""}
                                    {scheduleInfo.nextDateLabel
                                        ? ` - Next Live Lecture: ${scheduleInfo.nextDateLabel}`
                                        : ""}
                                    {" - Live Lectures remaining: "}
                                    <span>7</span> of 8
                                </>
                            ) : (
                                <>
                                    Mon & Wed · 7:00pm UTC - Next Live Lecture: July 7th - Live Lectures remaining: <span>7</span> of 8
                                </>
                            )}
                        </p>
                    </div>

                    <div className="boardRoomDashboard">
                        <div className={`boardRoomDashboardSideBar ${isSidebarCollapsed ? "collapsed" : ""}`}>
                            <div className="boardRoomSidebarButton">
                                <button onClick={handleSidebarToggle}>
                                    <FaBars color="var(--secondColor)" />
                                </button>
                            </div>
                            <div className="booardRoomSidebarTabs">
                                {sections.map((section) => (
                                    <button
                                        key={section.id}
                                        className={activeSection === section.id ? "activeTab" : ""}
                                        onClick={() => handleTabClick(section.id)}
                                    >
                                        {isSidebarCollapsed ? section.shortLabel : section.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="boardRoomOpenedSection">
                            {openedSectionComponent}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
