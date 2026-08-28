import "./buildMySession.css";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../firebase";

import waves from "../tutorAssets/waves.png";
import buildings from "../tutorAssets/buildings.png";
import graduation from "../tutorAssets/graduation.png";
import defibrillator from "../tutorAssets/Defibrillators.png";
import stars from "../tutorAssets/star.png";
import tick from "../tutorAssets/tick.png";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import {
    resolveEnrollmentPriceForItem,
    sumEnrollmentTotals,
    formatUsd,
} from "../utils/tutorPricing";

const FALLBACK_PROFILE_IMG =
    "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8dHV0b3J8ZW58MHx8MHx8fDA%3D&auto=format&fit=crop&w=500&q=60";

const SPECIALIST_TYPE_META = {
    academic: { label: "Academic Specialist", border: "#016efd", icon: graduation },
    industry: { label: "Industry Specialist", border: "#f97316", icon: buildings },
    clinical: { label: "Clinical Specialist", border: "#22c55e", icon: waves },
};

const ITEM_FALLBACK_IMAGE = {
    course: graduation,
    device: defibrillator,
    guide: waves,
    outsideSubject: graduation,
};

const TYPE_COLLECTION = {
    course: "courses",
    device: "products",
    guide: "bmessence_module",
};

const TYPE_LABEL_SINGULAR = {
    course: "Course",
    device: "Device",
    guide: "Guide",
    outsideSubject: "Subject",
};

const TYPE_LABEL_PLURAL = {
    course: "Courses",
    device: "Devices",
    guide: "Guides",
    outsideSubject: "Subjects",
};

const SUBJECT_SUBCOLLECTION_BY_TYPE = {
    course: "selectedCourses",
    device: "selectedDevices",
    guide: "selectedGuides",
    outsideSubject: "outsideSubject",
};

const STATIC_COHORT = {
    sessionsPerWeek: 8,
    cohortDay: "Mon & Wed",
    cohortTime: "5:00 PM GST",
};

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

async function fetchSubjectMeta(item, tutorId) {
    const out = {
        image: typeof item?.imageUrl === "string" && item.imageUrl.trim() ? item.imageUrl : "",
        createdAt: null,
        days: item?.schedules?.days || null,
    };
    if (!item?.selectedItemId) return out;

    const subcollection =
        SUBJECT_SUBCOLLECTION_BY_TYPE[item.type] ||
        (item.type === "outsideSubject" ? "outsideSubject" : null);

    if (subcollection) {
        try {
            const subRef = doc(
                firestore,
                "tutorAccounts",
                tutorId,
                subcollection,
                item.selectedItemId
            );
            const subSnap = await getDoc(subRef);
            const subData = subSnap.exists() ? subSnap.data() ?? {} : {};
            out.createdAt =
                subData.createdAt || subData.created_at || out.createdAt;
            if (!out.days && subData.schedules?.days) {
                out.days = subData.schedules.days;
            }
            if (!out.image && typeof subData.imageUrl === "string" && subData.imageUrl.trim()) {
                out.image = subData.imageUrl;
            }
        } catch (err) {
            console.error("Failed to load subject subdoc:", err);
        }
    }

    if (out.image) return out;

    if (item.type === "outsideSubject") return out;

    const collectionName = TYPE_COLLECTION[item.type];
    if (!collectionName) return out;
    try {
        const ref = doc(firestore, collectionName, item.selectedItemId);
        const snap = await getDoc(ref);
        const data = snap.data() ?? {};
        out.image = pickFromData(data, ["icon", "image", "thumbnail", "thumbnailUrl"]);
    } catch (err) {
        console.error(`Failed to load ${collectionName}/${item.selectedItemId}:`, err);
    }
    return out;
}

function hashString(str) {
    let h = 0;
    const s = str || "";
    for (let i = 0; i < s.length; i++) {
        h = (h * 31 + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
}

function formatSchedule(item, fallbackDays) {
    const days =
        item?.schedules?.days || item?._days || fallbackDays || null;
    if (!days || typeof days !== "object") {
        return {
            daysLabel: STATIC_COHORT.cohortDay,
            timeLabel: STATIC_COHORT.cohortTime,
        };
    }
    const validEntries = Object.entries(days)
        .filter(([, slot]) => slot?.start || slot?.end)
        .sort(
            ([a], [b]) =>
                (DAY_ORDER.indexOf(a) === -1 ? 99 : DAY_ORDER.indexOf(a)) -
                (DAY_ORDER.indexOf(b) === -1 ? 99 : DAY_ORDER.indexOf(b))
        );
    if (!validEntries.length) {
        return {
            daysLabel: STATIC_COHORT.cohortDay,
            timeLabel: STATIC_COHORT.cohortTime,
        };
    }
    const daysLabel = validEntries
        .map(([d]) => DAY_ABBREV[d] || d)
        .join(" & ");
    const startRaw = validEntries[0][1].start || "";
    const endRaw = validEntries[0][1].end || "";
    const startFmt = format24To12(startRaw);
    const endFmt = format24To12(endRaw);
    const timeLabel =
        startFmt && endFmt
            ? `${startFmt} - ${endFmt}`
            : startFmt || endFmt || STATIC_COHORT.cohortTime;
    return { daysLabel, timeLabel };
}

function spotsForId(id) {
    return (hashString(id) % 7) + 2;
}

function readLS(key) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function writeLS(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (err) {
        console.error("localStorage write failed:", err);
    }
}

function readEnrollment() {
    try {
        const raw = localStorage.getItem("enrollmentSelections");
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeEnrollment(items) {
    try {
        localStorage.setItem("enrollmentSelections", JSON.stringify(items));
    } catch (err) {
        console.error("localStorage write failed:", err);
    }
}

export default function BuildMySession() {
    const navigate = useNavigate();
    const [tutor, setTutor] = useState(null);
    const [primary, setPrimary] = useState(null);
    const [secondary, setSecondary] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [showRight, setShowRight] = useState(true);
    const [enrollment, setEnrollment] = useState([]);
    const [enrollmentTotals, setEnrollmentTotals] = useState({
        totalUsd: 0,
        subtotalUsd: 0,
        vatUsd: 0,
    });
      const [isScrolled, setIsScrolled] = useState(false);

       useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);


    useEffect(() => {
        let cancelled = false;
        (async () => {
            const tutorId = readLS("selectedTutorId");
            const subjectId = readLS("selectedSubjectId");
            if (!tutorId || !subjectId) {
                if (!cancelled) {
                    setError("No tutor selected. Please pick a specialist first.");
                    setIsLoading(false);
                }
                return;
            }
            try {
                setIsLoading(true);
                const tutorRef = doc(firestore, "tutorAccounts", tutorId);
                const tutorSnap = await getDoc(tutorRef);
                if (!tutorSnap.exists()) {
                    if (!cancelled) {
                        setError("Tutor not found.");
                        setIsLoading(false);
                    }
                    return;
                }
                const data = tutorSnap.data();
                if (cancelled) return;

                const selections = Array.isArray(data?.teachingSelections)
                    ? data.teachingSelections
                    : [];
                const primaryItem =
                    selections.find((it) => it?.selectedItemId === subjectId) || null;
                const others = selections.filter(
                    (it) => it && it.selectedItemId && it.selectedItemId !== subjectId
                );
                const secondaryItem = others.length
                    ? others[Math.floor(Math.random() * others.length)]
                    : null;

                const [primaryMeta, secondaryMeta] = await Promise.all([
                    primaryItem ? fetchSubjectMeta(primaryItem, tutorId) : Promise.resolve(null),
                    secondaryItem ? fetchSubjectMeta(secondaryItem, tutorId) : Promise.resolve(null),
                ]);
                if (cancelled) return;

                setTutor({ uid: tutorId, ...data });
                setPrimary(
                    primaryItem
                        ? {
                              ...primaryItem,
                              _image: primaryMeta?.image || "",
                              _createdAt: primaryMeta?.createdAt || null,
                              _days: primaryMeta?.days || primaryItem.schedules?.days || null,
                          }
                        : null
                );
                setSecondary(
                    secondaryItem
                        ? {
                              ...secondaryItem,
                              _image: secondaryMeta?.image || "",
                              _createdAt: secondaryMeta?.createdAt || null,
                              _days: secondaryMeta?.days || secondaryItem.schedules?.days || null,
                          }
                        : null
                );
                if (!primaryItem) {
                    setError("Selected subject is no longer available.");
                }

                // Initialise enrollment with the primary selection (idempotent).
                const current = readEnrollment();
                const hasPrimary = current.some(
                    (e) => e.tutorId === tutorId && e.subjectId === subjectId
                );
                let next = current;
                if (primaryItem && !hasPrimary) {
                    next = [
                        ...current,
                        {
                            tutorId,
                            subjectId,
                            subjectType: primaryItem.type || "",
                            itemName: primaryItem.itemName || "",
                            cohortId: readLS("selectedCohortId") || "",
                            subcollection: readLS("selectedSubcollection") || "",
                            enrollmentMode: readLS("selectedEnrollmentMode") || "",
                        },
                    ];
                    writeEnrollment(next);
                }
                setEnrollment(next);
            } catch (err) {
                console.error("Failed to load tutor for build-my-session:", err);
                if (!cancelled) setError("Failed to load tutor. Please try again.");
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            if (!enrollment.length) {
                if (!cancelled) {
                    setEnrollmentTotals({
                        totalUsd: 0,
                        subtotalUsd: 0,
                        vatUsd: 0,
                    });
                }
                return;
            }
            try {
                const priced = await Promise.all(
                    enrollment.map((entry) => resolveEnrollmentPriceForItem(entry))
                );
                if (!cancelled) setEnrollmentTotals(sumEnrollmentTotals(priced));
            } catch (err) {
                console.error("Failed to compute enrollment totals:", err);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [enrollment]);

    const meta = useMemo(() => {
        const t = tutor?.specialistType;
        return (
            SPECIALIST_TYPE_META[t] || {
                label: "BME Specialist",
                border: "#016efd",
                icon: graduation,
            }
        );
    }, [tutor]);

    const ratingValue = useMemo(() => {
        if (!tutor) return 4;
        return (hashString(tutor.uid || "") % 3) + 3;
    }, [tutor]);

    const primarySchedule = useMemo(() => formatSchedule(primary), [primary]);
    const secondarySchedule = useMemo(() => formatSchedule(secondary), [secondary]);

    const primaryCohort = useMemo(
        () => formatCohortDates(primary?._createdAt),
        [primary]
    );
    const secondaryCohort = useMemo(
        () => formatCohortDates(secondary?._createdAt),
        [secondary]
    );

    const tutorName =
        tutor?.personal?.fullName ||
        tutor?.name ||
        tutor?.professional?.workEmail ||
        "BME Specialist";
    const firstName = tutorName ? tutorName.split(" ")[0] : "";
    const profilePhoto =
        tutor?.personal?.photoUrl || tutor?.photoUrl || FALLBACK_PROFILE_IMG;

    const enrollmentSummary = useMemo(() => {
        const counts = {};
        for (const item of enrollment) {
            const key = item.subjectType || "course";
            counts[key] = (counts[key] || 0) + 1;
        }
        const parts = Object.entries(counts).map(([k, c]) => {
            const label = c > 1 ? TYPE_LABEL_PLURAL[k] : TYPE_LABEL_SINGULAR[k];
            return `${c} ${label || (c > 1 ? "Items" : "Item")} Added`;
        });
        return {
            label: parts.length ? parts.join(" + ") : "0 items",
            total: enrollmentTotals.totalUsd,
        };
    }, [enrollment, enrollmentTotals.totalUsd]);

    const handleNoThanks = () => setShowRight(false);

    const handleAddSecondary = () => {
        if (!secondary || !tutor) return;
        const current = readEnrollment();
        const exists = current.some(
            (e) => e.tutorId === tutor.uid && e.subjectId === secondary.selectedItemId
        );
        let next = current;
        if (!exists) {
            next = [
                ...current,
                {
                    tutorId: tutor.uid,
                    subjectId: secondary.selectedItemId,
                    subjectType: secondary.type || "",
                    itemName: secondary.itemName || "",
                    cohortId: "",
                    subcollection: "",
                    enrollmentMode: "",
                },
            ];
            writeEnrollment(next);
        }
        // Mirror the secondary id under a dedicated key for any consumer that
        // expects a flat second-subject pointer alongside selectedSubjectId.
        writeLS("selectedSubjectId2", secondary.selectedItemId || "");
        if (secondary.type) writeLS("selectedSubjectType2", secondary.type);
        setEnrollment(next);
        setShowRight(false);
    };

    const handleBrowseMore = () => navigate("/specialists");
    const handleProceed = () => navigate("/enrollmentSummary");

    if (isLoading) {
        return (
            <div className="buildMySessionMain">
                <div className="buildMySession">
                    <h1>
                        Build My Sessions<span>.</span>
                    </h1>
                    <p style={{ marginTop: 30 }}>Loading session details...</p>
                </div>
            </div>
        );
    }

    if (error || !primary) {
        return (
            <div className="buildMySessionMain">
                <div className="buildMySession">
                    <h1>
                        Build My Sessions<span>.</span>
                    </h1>
                    <p style={{ marginTop: 30, textAlign: "center" }}>
                        {error || "We couldn't load this session."}
                    </p>
                    <div className="buildSessionBottomButtons" style={{ marginTop: 30 }}>
                        <button onClick={handleBrowseMore}>Browse Specialists</button>
                    </div>
                </div>
            </div>
        );
    }

    const showSecondary = showRight && !!secondary;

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
        <div className="buildMySessionMain">
            <div className="buildMySession">
                <h1>
                    Build My Sessions<span>.</span>
                </h1>
                <p>
                    You can add up to 2 courses and 2 devices. All conflict checks
                    happen automatically.
                </p>
                <div className="buildSessionAlready">
                    <h2>
                        Already Added<span>:</span>
                    </h2>
                </div>
                <div
                    className={`buildSessionFlex ${
                        !showSecondary ? "buildSessionFlex--solo" : ""
                    }`}
                >
                    <div className="buildSessionLeft">
                        <img className="positionedTick" src={tick} alt="check" />
                        <div className="buildSessionLeftCard">
                            <div className="buildSessionLeftCardTop">
                                <div className="sessionCardLeftTopLeft">
                                    <p style={{ borderColor: meta.border }}>{meta.label}</p>
                                    {meta.icon && (
                                        <img src={meta.icon} alt={meta.label} />
                                    )}
                                </div>
                                <div className="sessionCardLeftTopRight">
                                    <div className="sessionCardLeftStars">
                                        {[...Array(5)].map((_, i) => (
                                            <img
                                                key={i}
                                                src={stars}
                                                alt="Star"
                                                style={{ opacity: i < ratingValue ? 1 : 0.25 }}
                                            />
                                        ))}
                                    </div>
                                    <p>{ratingValue}/5</p>
                                </div>
                            </div>
                            <div className="buildSessionCardProfilePic">
                                <img src={profilePhoto} alt={tutorName} />
                            </div>
                            <div className="buildSessionCardName">
                                <h2>
                                    {tutorName}
                                    <span>.</span>
                                </h2>
                            </div>
                            <div className="buildSessionCardCourse">
                                <div className="buildSessionCardCourseLeft">
                                    <img
                                        src={
                                            primary._image ||
                                            ITEM_FALLBACK_IMAGE[primary.type] ||
                                            graduation
                                        }
                                        alt={primary.itemName || ""}
                                    />
                                    <p>{primary.itemName || ""}</p>
                                </div>
                                <div className="buildSessionCardCourseRight">
                                    <div className="buildSessionCourseRightTime">
                                        <p>Cohort start/end</p>
                                        <p>
                                            {primaryCohort.cohortStartDate} -{" "}
                                            {primaryCohort.cohortEndDate}
                                        </p>
                                        <p>
                                            {primarySchedule.daysLabel}{" "}
                                            {primarySchedule.timeLabel}
                                        </p>
                                    </div>
                                    <div className="buildSessionCourseSpots">
                                        <h2>{spotsForId(primary.selectedItemId)}</h2>
                                        <p>Spots remaining</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {showSecondary && (
                        <div className="buildSessionRight">
                            <div className="buildSessionRightInfo">
                                <p>
                                    {firstName} also teaches {secondary.itemName}
                                    <span>.</span>
                                    <h2>
                                        <span>$</span>
                                        {formatUsd(enrollmentSummary.total)}/month
                                    </h2>
                                </p>
                            </div>
                            <div className="buildSessionRightTiming">
                                <p>
                                    {secondarySchedule.daysLabel}
                                    <span>.</span>
                                    {secondarySchedule.timeLabel}
                                    <span>.</span>
                                    {secondaryCohort.cohortStartDate} -{" "}
                                    {secondaryCohort.cohortEndDate}
                                </p>
                            </div>
                            <div className="buildSessionRightSpots">
                                <p>
                                    <span>{spotsForId(secondary.selectedItemId)}</span>{" "}
                                    spots remaining
                                </p>
                            </div>
                            <div className="buildSessionRightSpots buildSessionRightSpots1">
                                <p>
                                    Add it to your enrollment<span>?</span>
                                </p>
                            </div>
                            <div className="buildSessionRightButtons">
                                <button onClick={handleAddSecondary}>
                                    Add to My Enrollment
                                </button>
                                <button onClick={handleNoThanks}>No Thanks</button>
                            </div>
                        </div>
                    )}
                </div>
                <div className="buildSessionBottom">
                    <h2>
                        Want to add another course or device with a different specialist
                        <span>?</span>
                    </h2>
                    <div className="buildSessionBottomButtons">
                        <button onClick={handleBrowseMore}>Browse More Tutors</button>
                        <button onClick={handleProceed}>
                            Proceed to Enrollment summary
                        </button>
                    </div>
                    <div className="buildSessionBottomFee">
                        <p>
                            Your Enrollment<span>:</span> {enrollmentSummary.label} -{" "}
                            <span>$</span>
                            {enrollmentSummary.total}/month
                        </p>
                    </div>
                </div>
            </div>
        </div>
      </>
    );
}
