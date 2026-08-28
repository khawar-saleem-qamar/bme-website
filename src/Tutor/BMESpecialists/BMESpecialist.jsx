import "./BMESpecialist.css";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    serverTimestamp,
    setDoc,
} from "firebase/firestore";
import toast, { Toaster } from "react-hot-toast";
import { auth, firestore } from "../../firebase";
import magnifier from "../tutorAssets/magnifier.png";
import cap from "../tutorAssets/graduation.png";
import buildings from "../tutorAssets/buildings.png";
import defibrillator from "../tutorAssets/Defibrillators.png";
import waves from "../tutorAssets/waves.png";
import SpecialistCard from "./SpecialistCard";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";

const SPECIALIST_TYPE_META = {
    academic: {
        label: "Academic Specialists",
        border: "#016efd",
        icon: cap,
    },
    industry: {
        label: "Industry Specialists",
        border: "#f97316",
        icon: buildings,
    },
    clinical: {
        label: "Clinical Specialists",
        border: "#22c55e",
        icon: null,
    },
};

const FALLBACK_PROFILE_IMG =
    "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8dHV0b3J8ZW58MHx8MHx8fDA%3D&auto=format&fit=crop&w=500&q=60";

const ITEM_FALLBACK_IMAGE = {
    course: cap,
    device: defibrillator,
    guide: waves,
    outsideSubject: cap,
};

const TYPE_SOURCE = {
    course: {
        collectionName: "courses",
        imageFields: ["icon", "image", "thumbnail", "thumbnailUrl"],
        nameFields: ["title", "name"],
    },
    device: {
        collectionName: "products",
        imageFields: ["thumbnail", "image", "icon"],
        nameFields: ["productName", "name", "title"],
    },
    guide: {
        collectionName: "bmessence_module",
        imageFields: ["thumbnailUrl", "thumbnail", "image", "icon"],
        nameFields: ["title", "name"],
    },
};

function pickFromDoc(data, candidates) {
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

async function loadSourceItemImagesByType() {
    const result = { course: {}, device: {}, guide: {} };
    const entries = Object.entries(TYPE_SOURCE);
    await Promise.all(
        entries.map(async ([typeKey, cfg]) => {
            try {
                const snap = await getDocs(collection(firestore, cfg.collectionName));
                snap.forEach((d) => {
                    const data = d.data() ?? {};
                    if (data.isDeleted) return;
                    const image = pickFromDoc(data, cfg.imageFields);
                    const name = pickFromDoc(data, cfg.nameFields);
                    result[typeKey][d.id] = { image, name };
                });
            } catch (err) {
                console.error(`Failed to load ${cfg.collectionName}:`, err);
            }
        })
    );
    return result;
}

function resolveItemImage(item, sourceImagesByType, outsideImagesById) {
    if (!item) return "";
    if (typeof item.imageUrl === "string" && item.imageUrl.trim()) {
        return item.imageUrl;
    }
    if (item.type === "outsideSubject") {
        const outsideImg = outsideImagesById?.[item.selectedItemId];
        if (outsideImg) return outsideImg;
        return "";
    }
    const source = sourceImagesByType?.[item.type]?.[item.selectedItemId];
    if (source?.image) return source.image;
    return "";
}

async function loadOutsideSubjectImages(uid) {
    try {
        const snap = await getDocs(
            collection(firestore, "tutorAccounts", uid, "outsideSubject")
        );
        const map = {};
        snap.forEach((d) => {
            const data = d.data() ?? {};
            if (typeof data.imageUrl === "string" && data.imageUrl.trim()) {
                map[d.id] = data.imageUrl;
            }
        });
        return map;
    } catch (err) {
        console.error("Failed to load outsideSubject for", uid, err);
        return {};
    }
}

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
    "outsideSubject",
];

// Each subject can hold at most this many enrolled students per cohort.
const MAX_COHORT_SPOTS = 15;
// Enrollment window length used to compute "enrollment opens in X days".
const ENROLLMENT_TOTAL_DAYS = 23;

async function loadSubjectMetaForTutor(uid) {
    const meta = {};
    await Promise.all(
        SUBJECT_SUBCOLLECTIONS.map(async (sc) => {
            try {
                const snap = await getDocs(
                    collection(firestore, "tutorAccounts", uid, sc)
                );
                snap.forEach((d) => {
                    const data = d.data() ?? {};
                    meta[d.id] = {
                        createdAt: data.createdAt || data.created_at || null,
                        schedules: data.schedules || null,
                        imageUrl:
                            typeof data.imageUrl === "string" && data.imageUrl.trim()
                                ? data.imageUrl
                                : "",
                    };
                });
            } catch (err) {
                console.error(`Failed to load ${sc} for ${uid}:`, err);
            }
        })
    );
    return meta;
}

// Picks the most recently activated cohort doc that matches `predicate`.
function pickMostRecentCohort(cohortDocs, predicate) {
    let best = null;
    let bestMs = -Infinity;
    for (const c of cohortDocs) {
        if (!predicate(c.data)) continue;
        const t = toJsDate(c.data.cohortActivateTime) || toJsDate(c.data.created_at);
        const ms = t ? t.getTime() : 0;
        if (ms >= bestMs) {
            bestMs = ms;
            best = c;
        }
    }
    return best;
}

// Given the cohort activation timestamp, returns how many enrollment days
// remain (out of ENROLLMENT_TOTAL_DAYS) and the calendar date of the final day.
function computeEnrollmentWindow(cohortActivateTime) {
    const activated = toJsDate(cohortActivateTime);
    if (!activated) {
        return { remainingDays: ENROLLMENT_TOTAL_DAYS, openDate: "" };
    }
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const today = new Date();
    const daysElapsed = Math.floor(
        (today.getTime() - activated.getTime()) / ONE_DAY_MS
    );
    const remainingDays = Math.max(
        0,
        ENROLLMENT_TOTAL_DAYS - Math.max(0, daysElapsed)
    );

    const finalDate = new Date(activated.getTime());
    finalDate.setDate(finalDate.getDate() + ENROLLMENT_TOTAL_DAYS);
    const openDate = `${MONTH_NAMES[finalDate.getMonth()]} ${finalDate.getDate()}${ordinalSuffix(
        finalDate.getDate()
    )}`;

    return { remainingDays, openDate };
}

/**
 * Resolves, for every subject doc of a tutor, whether it should be displayed
 * and in which mode by inspecting its `activeCohort` subcollection.
 *
 * Priority per subject:
 *  1. A cohort with `studentsEnrollment === true` -> "open" mode.
 *     Hidden when its `students` subcollection already holds MAX_COHORT_SPOTS.
 *     Otherwise spotsRemaining = MAX_COHORT_SPOTS - studentsCount.
 *  2. Else a cohort with `cohortActivated === true` -> "notify" mode, with the
 *     enrollment window derived from `cohortActivateTime`.
 *  3. Else the subject is hidden.
 *
 * Returns a map keyed by subjectId.
 */
async function loadCohortInfoForTutor(uid) {
    const infoBySubject = {};
    await Promise.all(
        SUBJECT_SUBCOLLECTIONS.map(async (sub) => {
            let subjectsSnap;
            try {
                subjectsSnap = await getDocs(
                    collection(firestore, "tutorAccounts", uid, sub)
                );
            } catch (err) {
                console.error(`Failed to load ${sub} for ${uid}:`, err);
                return;
            }

            await Promise.all(
                subjectsSnap.docs.map(async (subjectDoc) => {
                    const subjectId = subjectDoc.id;
                    try {
                        const cohortSnap = await getDocs(
                            collection(
                                firestore,
                                "tutorAccounts",
                                uid,
                                sub,
                                subjectId,
                                "activeCohort"
                            )
                        );
                        const cohortDocs = cohortSnap.docs.map((d) => ({
                            id: d.id,
                            data: d.data() || {},
                        }));

                        const openCohort = pickMostRecentCohort(
                            cohortDocs,
                            (data) => data.studentsEnrollment === true
                        );

                        if (openCohort) {
                            let studentsCount = 0;
                            try {
                                const studentsSnap = await getDocs(
                                    collection(
                                        firestore,
                                        "tutorAccounts",
                                        uid,
                                        sub,
                                        subjectId,
                                        "activeCohort",
                                        openCohort.id,
                                        "students"
                                    )
                                );
                                studentsCount = studentsSnap.size;
                            } catch (err) {
                                console.error(
                                    `Failed to load students for ${sub}/${subjectId}/activeCohort/${openCohort.id}:`,
                                    err
                                );
                            }

                            if (studentsCount >= MAX_COHORT_SPOTS) {
                                infoBySubject[subjectId] = { display: false };
                            } else {
                                infoBySubject[subjectId] = {
                                    display: true,
                                    mode: "open",
                                    cohortId: openCohort.id,
                                    subcollection: sub,
                                    spotsRemaining:
                                        MAX_COHORT_SPOTS - studentsCount,
                                };
                            }
                            return;
                        }

                        const notifyCohort = pickMostRecentCohort(
                            cohortDocs,
                            (data) => data.cohortActivated === true
                        );

                        if (notifyCohort) {
                            const { remainingDays, openDate } =
                                computeEnrollmentWindow(
                                    notifyCohort.data.cohortActivateTime
                                );
                            infoBySubject[subjectId] = {
                                display: true,
                                mode: "notify",
                                cohortId: notifyCohort.id,
                                subcollection: sub,
                                enrollmentOpenDays: remainingDays,
                                enrollmentOpenDate: openDate,
                            };
                            return;
                        }

                        infoBySubject[subjectId] = { display: false };
                    } catch (err) {
                        console.error(
                            `Failed to load activeCohort for ${sub}/${subjectId}:`,
                            err
                        );
                        infoBySubject[subjectId] = { display: false };
                    }
                })
            );
        })
    );
    return infoBySubject;
}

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

function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
}

function toJsDate(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") {
        try { return value.toDate(); } catch { /* fallthrough */ }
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

function formatCohortDates(createdAt) {
    const created = toJsDate(createdAt);
    const now = new Date();
    const day = created ? created.getDate() : now.getDate();

    const startMonth = now.getMonth();
    const startYear = now.getFullYear();
    const endMonth = (startMonth + 1) % 12;
    const endYear = startMonth === 11 ? startYear + 1 : startYear;

    const startDay = Math.min(day, daysInMonth(startYear, startMonth));
    const endDay = Math.min(day, daysInMonth(endYear, endMonth));

    const fmt = (m, d) => `${MONTH_NAMES[m]} ${d}${ordinalSuffix(d)}`;
    return {
        cohortStartDate: fmt(startMonth, startDay),
        cohortEndDate: fmt(endMonth, endDay),
    };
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

function formatScheduleFromDays(days) {
    if (!days || typeof days !== "object") return { day: "", time: "" };
    const valid = Object.entries(days)
        .filter(([, slot]) => slot?.start || slot?.end)
        .sort(
            ([a], [b]) =>
                (DAY_ORDER.indexOf(a) === -1 ? 99 : DAY_ORDER.indexOf(a)) -
                (DAY_ORDER.indexOf(b) === -1 ? 99 : DAY_ORDER.indexOf(b))
        );
    if (!valid.length) return { day: "", time: "" };
    const dayLabel = valid.map(([d]) => DAY_ABBREV[d] || d).join(" & ");
    const startRaw = valid[0][1].start || "";
    const endRaw = valid[0][1].end || "";
    const startFmt = format24To12(startRaw);
    const endFmt = format24To12(endRaw);
    const time = startFmt && endFmt ? `${startFmt} - ${endFmt}` : startFmt || endFmt;
    return { day: dayLabel, time };
}

const STATIC_COHORT = {
    sessionsPerWeek: 8,
    monthlyPriceFull: 320,
    monthlyPriceMidCohort: 240,
    cohortDay: "Mon & Wed",
    cohortTime: "5:00 PM - 6:00 PM",
    spotsRemaining: 5,
};

const DEFAULT_FILTERS = [
    { id: "all", text: "All" },
    { id: "academic", text: "Academic Specialists" },
    { id: "industry", text: "Industry Specialists" },
    { id: "clinical", text: "Clinical Specialists" },
    { id: "open-now", text: "Enrollment Open Now" },
    { id: "enrolling-soon", text: "Enrolling Soon" },
];

function hashString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
        h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
}

function spotsForId(id) {
    return (hashString(id || "") % 7) + 2;
}

function buildExpertise(data) {
    const bio = data?.professional?.professionalBio;
    if (bio && typeof bio === "string") {
        const trimmed = bio.trim();
        if (trimmed.length <= 160) return trimmed;
        return `${trimmed.slice(0, 157)}...`;
    }
    const jobTitle = data?.professional?.jobTitle;
    if (jobTitle) {
        return `${jobTitle}. Verified BMEssentia specialist ready to teach.`;
    }
    return "Verified BMEssentia specialist ready to teach.";
}

function buildSpecialistMeta(specialistType) {
    return (
        SPECIALIST_TYPE_META[specialistType] || {
            label: "BME Specialist",
            border: "#016efd",
            icon: cap,
        }
    );
}

function buildCourseFromItem(
    item,
    sourceImagesByType,
    outsideImagesById,
    tutorId,
    subjectMeta,
    cohortInfo
) {
    // "notify" mode renders the upcoming-cohort layout (Join now + Notify me);
    // "open" mode renders the active-enrollment layout (Enroll in next cohort).
    const isNotify = cohortInfo?.mode === "notify";
    const resolvedImage = resolveItemImage(item, sourceImagesByType, outsideImagesById);

    const meta = subjectMeta?.[item.selectedItemId] || {};
    const { cohortStartDate, cohortEndDate } = formatCohortDates(meta.createdAt);

    const days = item?.schedules?.days || meta.schedules?.days || null;
    const { day: scheduleDay, time: scheduleTime } = formatScheduleFromDays(days);

    const spotsRemaining =
        cohortInfo?.mode === "open"
            ? cohortInfo.spotsRemaining
            : spotsForId(item.selectedItemId);

    return {
        courseImage: resolvedImage || ITEM_FALLBACK_IMAGE[item.type] || cap,
        courseName: item.itemName,
        sessionsPerWeek: STATIC_COHORT.sessionsPerWeek,
        monthlyPrice: isNotify
            ? STATIC_COHORT.monthlyPriceMidCohort
            : STATIC_COHORT.monthlyPriceFull,
        cohortStartDate,
        cohortEndDate,
        cohortDay: scheduleDay || STATIC_COHORT.cohortDay,
        cohortTime: scheduleTime || STATIC_COHORT.cohortTime,
        spotsRemaining,
        upComingCohort: isNotify,
        enrollmentMode: cohortInfo?.mode || "open",
        enrollmentOpenDays: cohortInfo?.enrollmentOpenDays ?? null,
        enrollmentOpenDate: cohortInfo?.enrollmentOpenDate ?? "",
        tutorId,
        subjectId: item.selectedItemId || "",
        subjectType: item.type || "",
        cohortId: cohortInfo?.cohortId || "",
        subcollection: cohortInfo?.subcollection || "",
    };
}

function buildTutorCard(
    uid,
    data,
    sourceImagesByType,
    outsideImagesById,
    subjectMeta,
    cohortInfoBySubject
) {
    const teachingSelections = Array.isArray(data?.teachingSelections)
        ? data.teachingSelections
        : [];
    const validSelections = teachingSelections.filter(
        (it) => it && it.selectedItemId
    );

    // Only keep subjects whose activeCohort makes them displayable.
    const displayableSelections = validSelections.filter(
        (it) => cohortInfoBySubject?.[it.selectedItemId]?.display === true
    );

    // A tutor with no displayable subject is removed from the page entirely.
    if (!displayableSelections.length) return null;

    // Show at most two subjects: prefer "open" (studentsEnrollment true) ones,
    // then fill any remaining slot(s) with "notify" (cohortActivated true) ones.
    const MAX_SUBJECTS_PER_CARD = 2;
    const openSelections = displayableSelections.filter(
        (it) => cohortInfoBySubject[it.selectedItemId]?.mode === "open"
    );
    const notifySelections = displayableSelections.filter(
        (it) => cohortInfoBySubject[it.selectedItemId]?.mode === "notify"
    );
    const orderedSelections = [...openSelections, ...notifySelections].slice(
        0,
        MAX_SUBJECTS_PER_CARD
    );

    const meta = buildSpecialistMeta(data?.specialistType);
    const ratingSeed = (hashString(uid) % 3) + 3;

    const coursesSelected = orderedSelections.map((item) =>
        buildCourseFromItem(
            item,
            sourceImagesByType,
            outsideImagesById,
            uid,
            subjectMeta,
            cohortInfoBySubject[item.selectedItemId]
        )
    );

    return {
        id: uid,
        specialistType: data?.specialistType || "unknown",
        filterName: meta.label,
        filterBorder: meta.border,
        filterImage: meta.icon,
        rating: ratingSeed,
        image: data?.personal?.photoUrl || data?.photoUrl || FALLBACK_PROFILE_IMG,
        name:
            data?.personal?.fullName ||
            data?.name ||
            data?.professional?.workEmail ||
            "BMEssentia Specialist",
        expertise: buildExpertise(data),
        coursesSelected,
        teachingItemNames: orderedSelections.map((it) => it.itemName || ""),
        hasOpenNow: coursesSelected.some((c) => !c.upComingCohort),
        hasEnrollingSoon: coursesSelected.some((c) => c.upComingCohort),
        buttonText: "Join now",
    };
}

export default function BMESpecialist() {
    const navigate = useNavigate();
    const [tutorCards, setTutorCards] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [activeFilter, setActiveFilter] = useState("all");
    const [searchTerm, setSearchTerm] = useState("");
    const [isScrolled, setIsScrolled] = useState(false);
    // Tutors (accounts saved in `tutorAccounts`) must not browse the specialists
    // page. Block immediately for known tutors so the page never flashes.
    const [isTutorBlocked, setIsTutorBlocked] = useState(
        () =>
            typeof window !== "undefined" &&
            Boolean(window.localStorage?.getItem("tutorUid"))
    );

    useEffect(() => {
        // Fast path: the `tutorUid` flag is set at login when the user has a
        // `tutorAccounts/{uid}` document in Firestore.
        if (window.localStorage?.getItem("tutorUid")) {
            navigate("/tutor-dashboard?section=my-profile", { replace: true });
            return undefined;
        }

        // Authoritative check against Firestore for the case where the local
        // flag was cleared but the tutor account still exists.
        const uid =
            auth.currentUser?.uid ||
            window.localStorage?.getItem("uid") ||
            "";
        if (!uid) return undefined;

        let cancelled = false;
        (async () => {
            try {
                const snap = await getDoc(doc(firestore, "tutorAccounts", uid));
                if (cancelled || !snap.exists()) return;
                window.localStorage?.setItem("tutorUid", uid);
                setIsTutorBlocked(true);
                navigate("/tutor-dashboard?section=my-profile", {
                    replace: true,
                });
            } catch (err) {
                console.error(
                    "Failed to verify tutor access for specialists page:",
                    err
                );
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [navigate]);

    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 0);
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);



    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setIsLoading(true);
                const [tutorsSnap, sourceImagesByType] = await Promise.all([
                    getDocs(collection(firestore, "tutorAccounts")),
                    loadSourceItemImagesByType(),
                ]);
                if (cancelled) return;

                const activatedTutors = [];
                tutorsSnap.forEach((d) => {
                    const data = d.data();
                    if (data?.activated !== true) return;
                    activatedTutors.push({ uid: d.id, data });
                });

                const outsideFetchTargets = activatedTutors.filter(({ data }) => {
                    const sels = Array.isArray(data?.teachingSelections)
                        ? data.teachingSelections
                        : [];
                    return sels.some(
                        (it) =>
                            it?.type === "outsideSubject" &&
                            !(typeof it.imageUrl === "string" && it.imageUrl.trim())
                    );
                });

                const outsideImagesByTutor = {};
                if (outsideFetchTargets.length) {
                    const entries = await Promise.all(
                        outsideFetchTargets.map(async ({ uid }) => [
                            uid,
                            await loadOutsideSubjectImages(uid),
                        ])
                    );
                    for (const [uid, map] of entries) {
                        outsideImagesByTutor[uid] = map;
                    }
                }

                const subjectMetaByTutor = {};
                const cohortInfoByTutor = {};
                if (activatedTutors.length) {
                    const [metaEntries, cohortEntries] = await Promise.all([
                        Promise.all(
                            activatedTutors.map(async ({ uid }) => [
                                uid,
                                await loadSubjectMetaForTutor(uid),
                            ])
                        ),
                        Promise.all(
                            activatedTutors.map(async ({ uid }) => [
                                uid,
                                await loadCohortInfoForTutor(uid),
                            ])
                        ),
                    ]);
                    for (const [uid, map] of metaEntries) {
                        subjectMetaByTutor[uid] = map;
                    }
                    for (const [uid, map] of cohortEntries) {
                        cohortInfoByTutor[uid] = map;
                    }
                }

                if (cancelled) return;

                const cards = activatedTutors
                    .map(({ uid, data }) =>
                        buildTutorCard(
                            uid,
                            data,
                            sourceImagesByType,
                            outsideImagesByTutor[uid] || {},
                            subjectMetaByTutor[uid] || {},
                            cohortInfoByTutor[uid] || {}
                        )
                    )
                    .filter(Boolean);
                setTutorCards(cards);
                setLoadError("");
            } catch (err) {
                console.error("Failed to load tutorAccounts:", err);
                if (!cancelled) {
                    setLoadError("Failed to load specialists. Please try again.");
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const filteredCards = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return tutorCards.filter((card) => {
            if (activeFilter === "academic" && card.specialistType !== "academic") return false;
            if (activeFilter === "industry" && card.specialistType !== "industry") return false;
            if (activeFilter === "clinical" && card.specialistType !== "clinical") return false;
            if (activeFilter === "open-now" && !card.hasOpenNow) return false;
            if (activeFilter === "enrolling-soon" && !card.hasEnrollingSoon) return false;

            if (!q) return true;
            if (card.name.toLowerCase().includes(q)) return true;
            return card.teachingItemNames.some((n) => (n || "").toLowerCase().includes(q));
        });
    }, [tutorCards, activeFilter, searchTerm]);

    const handleEnroll = (tutorId, course) => {
        if (!tutorId || !course?.subjectId) {
            console.warn("Missing tutorId or subjectId on enroll click", {
                tutorId,
                course,
            });
            return;
        }
        try {
            localStorage.setItem("selectedTutorId", tutorId);
            localStorage.setItem("selectedSubjectId", course.subjectId);
            if (course.subjectType) {
                localStorage.setItem("selectedSubjectType", course.subjectType);
            }
            localStorage.setItem("selectedCohortId", course.cohortId || "");
            localStorage.setItem("selectedSubcollection", course.subcollection || "");
            localStorage.setItem(
                "selectedEnrollmentMode",
                course.enrollmentMode || ""
            );
        } catch (err) {
            console.error("Failed to persist selection to localStorage:", err);
        }
        navigate("/build-my-session");
    };

    // Saves the current user into the `notifyMeUsers` collection for a subject
    // whose enrollment has not opened yet. Returns true on success so the card
    // can switch its button into the "notified" state.
    const handleNotify = async (tutorId, course) => {
        const uid = localStorage.getItem("uid");
        if (!uid) {
            toast.error("Please log in to get notified when enrollment opens.");
            return false;
        }
        if (!tutorId || !course?.subjectId || !course?.subcollection || !course?.cohortId) {
            console.warn("Missing cohort target on notify click", {
                tutorId,
                course,
            });
            return false;
        }

        try {
            let userData = {};
            try {
                const userSnap = await getDoc(doc(firestore, "users", uid));
                if (userSnap.exists()) userData = userSnap.data() || {};
            } catch (err) {
                console.error("Failed to read user profile for notify:", err);
            }

            await setDoc(
                doc(
                    firestore,
                    "tutorAccounts",
                    tutorId,
                    course.subcollection,
                    course.subjectId,
                    "activeCohort",
                    course.cohortId,
                    "notifyMeUsers",
                    uid
                ),
                {
                    userId: uid,
                    name:
                        userData.name ||
                        userData.fullName ||
                        userData.displayName ||
                        "",
                    email: userData.email || "",
                    phone: userData.phone || userData.phoneNumber || "",
                    tutorId,
                    subjectId: course.subjectId,
                    subjectType: course.subjectType || "",
                    subjectName: course.courseName || "",
                    cohortId: course.cohortId || "",
                    subcollection: course.subcollection || "",
                    enrollmentOpensInDays: course.enrollmentOpenDays ?? null,
                    enrollmentOpenDate: course.enrollmentOpenDate || "",
                    createdAt: serverTimestamp(),
                },
                { merge: true }
            );
            toast.success("We'll notify you when enrollment opens.");
            return true;
        } catch (err) {
            console.error("Failed to save notify request:", err);
            toast.error("Could not save your request. Please try again.");
            return false;
        }
    };

    if (isTutorBlocked) return null;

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
            <div className="bmespecialistMain">
                <Toaster position="top-center" />
                <div className="bmespecialist">
                    <h1 className="specialistTitle">
                        Meet your <span>BME</span> Specialists.
                    </h1>
                    <p className="specialistDesc">
                        Every tutor is verified by BMEssentia. Academic, industry, or clinical — choose the specialist that fits what you need to learn.
                    </p>

                    <div className="specialistFilters">
                        {DEFAULT_FILTERS.map((filter) => (
                            <button
                                key={filter.id}
                                type="button"
                                className={`filter ${activeFilter === filter.id ? "filter--active" : ""}`}
                                onClick={() => setActiveFilter(filter.id)}
                            >
                                {filter.text}
                            </button>
                        ))}
                    </div>

                    <div className="specialistSearchMain">
                        <div className="specialistSearchBar">
                            <input
                                type="text"
                                placeholder="Search by Specialist name or wanted Course/Device..."
                                className="searchInput"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            <button className="searchButton" type="button">
                                <img src={magnifier} alt="Search" />
                            </button>
                        </div>
                    </div>

                    {isLoading ? (
                        <p className="specialistStatus">Loading specialists...</p>
                    ) : loadError ? (
                        <p className="specialistStatus specialistStatus--error">{loadError}</p>
                    ) : filteredCards.length === 0 ? (
                        <p className="specialistStatus">No specialists found.</p>
                    ) : (
                        <div className="specialistCards">
                            {filteredCards.map((card) => (
                                <SpecialistCard
                                    key={card.id}
                                    filterName={card.filterName}
                                    filterBorder={card.filterBorder}
                                    filterImage={card.filterImage}
                                    rating={card.rating}
                                    image={card.image}
                                    name={card.name}
                                    expertise={card.expertise}
                                    coursesSelected={card.coursesSelected}
                                    buttonText={card.buttonText}
                                    onEnroll={(course) => handleEnroll(card.id, course)}
                                    onNotify={(course) => handleNotify(card.id, course)}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
