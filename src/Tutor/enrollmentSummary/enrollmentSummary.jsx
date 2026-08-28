import "./enrollmentSummary.css";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, firestore, functions } from "../../firebase";

import cap from "../tutorAssets/graduation.png";
import buildings from "../tutorAssets/buildings.png";
import waves from "../tutorAssets/waves.png";
import defibrillator from "../tutorAssets/Defibrillators.png";
import tick from "../tutorAssets/tick.png";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import {
    TUTOR_PRICE_FULL_USD,
    TUTOR_PRICE_MID_COHORT_USD,
    resolveEnrollmentPriceForItem,
    sumEnrollmentTotals,
    formatUsd,
} from "../utils/tutorPricing";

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

    const startDate = new Date(startYear, startMonth, startDay);
    const endDate = new Date(endYear, endMonth, endDay);

    const fmt = (d) =>
        `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}${ordinalSuffix(d.getDate())}`;
    return {
        cohortStartDate: fmt(startDate),
        cohortEndDate: fmt(endDate),
        startDate,
        endDate,
    };
}

function daysUntil(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(date);
    target.setHours(0, 0, 0, 0);
    const diff = Math.round((target - today) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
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
    const time =
        startFmt && endFmt ? `${startFmt} - ${endFmt}` : startFmt || endFmt;
    return { day: dayLabel, time };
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

function readEnrollment() {
    try {
        const raw = localStorage.getItem("enrollmentSelections");
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

async function loadEnrolledItem(entry) {
    const { tutorId, subjectId, subjectType } = entry || {};
    if (!tutorId || !subjectId) return null;

    const tutorRef = doc(firestore, "tutorAccounts", tutorId);
    const tutorSnap = await getDoc(tutorRef);
    if (!tutorSnap.exists()) return null;
    const tutor = tutorSnap.data() ?? {};

    const subcollection = SUBJECT_SUBCOLLECTION_BY_TYPE[subjectType];
    let subjectDoc = {};
    if (subcollection) {
        try {
            const subRef = doc(
                firestore,
                "tutorAccounts",
                tutorId,
                subcollection,
                subjectId
            );
            const subSnap = await getDoc(subRef);
            if (subSnap.exists()) subjectDoc = subSnap.data() ?? {};
        } catch (err) {
            console.error("Failed to load subject subdoc:", err);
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
                const srcRef = doc(firestore, sourceCollection, subjectId);
                const srcSnap = await getDoc(srcRef);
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

    const itemName =
        entry.itemName ||
        subjectDoc.itemName ||
        subjectDoc.title ||
        subjectDoc.name ||
        "Subject";

    return {
        tutorId,
        subjectId,
        subjectType: subjectType || "course",
        tutorName,
        specialistLabel: meta.label,
        specialistIcon: meta.icon,
        subjectName: itemName,
        image:
            imageUrl ||
            TYPE_FALLBACK_IMAGE[subjectType] ||
            cap,
        createdAt: subjectDoc.createdAt || subjectDoc.created_at || null,
        days,
        enrollmentMode: entry.enrollmentMode || "",
        cohortId: entry.cohortId || "",
        subcollection: entry.subcollection || "",
    };
}

export default function EnrollmentSummary() {
    const navigate = useNavigate();
    const [user] = useAuthState(auth);
    const [items, setItems] = useState([]);
    const [itemPricing, setItemPricing] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const [paymentError, setPaymentError] = useState("");
    const [isScrolled, setIsScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 0);
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const entries = readEnrollment();
            if (!entries.length) {
                if (!cancelled) {
                    setItems([]);
                    setIsLoading(false);
                }
                return;
            }
            try {
                setIsLoading(true);
                const loaded = await Promise.all(
                    entries.map((e) => loadEnrolledItem(e).catch(() => null))
                );
                if (cancelled) return;
                const cleaned = loaded.filter(Boolean);
                setItems(cleaned);
                const pricing = await Promise.all(
                    cleaned.map((entry) =>
                        resolveEnrollmentPriceForItem({
                            tutorId: entry.tutorId,
                            subjectId: entry.subjectId,
                            subjectType: entry.subjectType,
                            enrollmentMode: entry.enrollmentMode,
                        }).catch(() => ({
                            priceUsd: TUTOR_PRICE_FULL_USD,
                            pricingTier: "full",
                        }))
                    )
                );
                if (!cancelled) setItemPricing(pricing);
                setError("");
            } catch (err) {
                console.error("Failed to load enrollment summary:", err);
                if (!cancelled) setError("Failed to load enrollment. Please try again.");
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const enriched = useMemo(
        () =>
            items.map((it, index) => {
                const cohort = formatCohortDates(it.createdAt);
                const schedule = formatScheduleFromDays(it.days);
                const pricing = itemPricing[index] || {
                    priceUsd: TUTOR_PRICE_FULL_USD,
                    pricingTier: "full",
                };
                return {
                    ...it,
                    cohortStartDate: cohort.cohortStartDate,
                    cohortEndDate: cohort.cohortEndDate,
                    startDate: cohort.startDate,
                    daysUntilStart: daysUntil(cohort.startDate),
                    dayLabel: schedule.day || "Mon & Wed",
                    timeLabel: schedule.time || "5:00 PM GST",
                    priceUsd: pricing.priceUsd,
                    pricingTier: pricing.pricingTier,
                    pricingLabel:
                        pricing.pricingTier === "midCohort"
                            ? "Mid-cohort enrollment"
                            : "Full cohort enrollment",
                };
            }),
        [items, itemPricing]
    );

    const checkoutTotals = useMemo(
        () =>
            sumEnrollmentTotals(
                enriched.map((it, index) => itemPricing[index] || { priceCents: TUTOR_PRICE_FULL_USD * 100, vatCents: Math.round(TUTOR_PRICE_FULL_USD * 100 * 0.05) })
            ),
        [enriched, itemPricing]
    );

    const handleAdjust = () => navigate("/build-my-session");

    const handleProceed = async () => {
        if (isProcessing) return;
        setPaymentError("");
        if (!user) {
            setPaymentError("Please sign in before proceeding to payment.");
            return;
        }
        if (!enriched.length) {
            setPaymentError("Your enrollment is empty.");
            return;
        }
        setIsProcessing(true);
        try {
            const payload = {
                items: enriched.map((it) => ({
                    tutorId: it.tutorId,
                    subjectId: it.subjectId,
                    subjectType: it.subjectType,
                    itemName: it.subjectName,
                    cohortId: it.cohortId || "",
                    subcollection: it.subcollection || "",
                    enrollmentMode: it.enrollmentMode || "",
                })),
            };
            const createTutorEnrollmentSession = httpsCallable(
                functions,
                "createTutorEnrollmentSession"
            );
            const result = await createTutorEnrollmentSession(payload);
            const url = result?.data?.url;
            if (!url) throw new Error("No checkout URL returned");
            window.location.href = url;
        } catch (err) {
            console.error("Tutoring checkout error:", err);
            setPaymentError(
                err?.message ||
                "Failed to start payment. Please try again in a moment."
            );
            setIsProcessing(false);
        }
    };

    if (isLoading) {
        return (
            <div className="enrollmentSummaryMain">
                <div className="enrollmentSumamry">
                    <div className="enrollmentSummaryTitle">
                        <h1>
                            Your Enrollment Summary<span>.</span>
                        </h1>
                    </div>
                    <div className="enrollmentSummaryDesc">
                        <p>Loading your enrollment...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !enriched.length) {
        return (
            <div className="enrollmentSummaryMain">
                <div className="enrollmentSumamry">
                    <div className="enrollmentSummaryTitle">
                        <h1>
                            Your Enrollment Summary<span>.</span>
                        </h1>
                    </div>
                    <div className="enrollmentSummaryDesc">
                        <p>{error || "You haven't added any sessions yet."}</p>
                    </div>
                    <div className="enrollmentSummaryButtons" style={{ marginTop: 30 }}>
                        <button onClick={() => navigate("/specialists")}>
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
            <div className="enrollmentSummaryMain">
                <div className="enrollmentSumamry">
                    <div className="enrollmentSummaryTitle">
                        <h1>
                            Your Enrollment Summary<span>.</span>
                        </h1>
                    </div>
                    <div className="enrollmentSummaryDesc">
                        <p>
                            Your live BME education starts the moment you confirm.
                            Review your sessions below and make it official.
                        </p>
                    </div>

                    {enriched.map((it) => (
                        <div className="enrollmentSubjectRow" key={`${it.tutorId}-${it.subjectId}`}>
                            <div className="enrollmentSummaryDate">
                                <p className="enrollmentSummaryTime">
                                    Time for cohort start:{" "}
                                    <span>
                                        {it.daysUntilStart} day
                                        {it.daysUntilStart === 1 ? "" : "s"}
                                    </span>
                                </p>
                                <p>
                                    Cohort start/end<span>:</span> {it.cohortStartDate}{" "}
                                    - {it.cohortEndDate}
                                </p>
                            </div>
                            <div className="enrollmentSummaryInfo">
                                <img
                                    src={it.specialistIcon || cap}
                                    alt={it.specialistLabel}
                                />
                                <div className="enrollmentSummaryInfoRight">
                                    <p>
                                        {it.specialistLabel} · {it.tutorName} ·{" "}
                                        <span>{it.subjectName}</span> · {it.dayLabel}{" "}
                                        · {it.timeLabel}
                                    </p>
                                    <p>
                                        <span>$</span> {formatUsd(it.priceUsd)}/month ·{" "}
                                        {it.pricingLabel} ·{" "}
                                        <span>8</span>/8 Sessions remaining
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}

                    <div className="enrollmentSummaryBonusMain">
                        <div className="enrollmentSummaryInfo enrollmentSummaryInfo2">
                            <h1>+</h1>
                            <div className="enrollmentSummaryInfoRight">
                                <h2>Your BMEssentia Assistant.</h2>
                                <p>
                                    The world's first AI built exclusively for biomedical
                                    engineering. Upload any image — a device diagram, an
                                    equation, a slide you don't understand — and get an
                                    instant expert-level explanation in the style you
                                    choose. Technical depth, dummy terms, or anything in
                                    between. Ask device questions, career questions,
                                    concept breakdowns, or anything else. Always on. Always
                                    with you. Always yours.
                                </p>
                            </div>
                            <div className="enrollmentSummaryBonusIcon">
                                <img src={tick} alt="" />
                                <p>Bonus</p>
                            </div>
                        </div>
                        <div className="enrollmentSummaryInfo enrollmentSummaryInfo2">
                            <h1>+</h1>
                            <div className="enrollmentSummaryInfoRight">
                                <h2>5 BMEssence Vault Guides of your choice.</h2>
                                <p>
                                    162+ masterclass guides that tear open every major
                                    medical device at the engineering level, hand you
                                    complete mastery of this industry's machinery — how its
                                    devices work, how its money moves, how its markets
                                    operate, and how its careers are built — so that you
                                    understand and control this industry from all 4
                                    aspects, its devices, its money, its power & its
                                    politics.
                                </p>
                            </div>
                            <div className="enrollmentSummaryBonusIcon">
                                <img src={tick} alt="" />
                                <p>Bonus</p>
                            </div>
                        </div>
                    </div>
                    <div className="enrollmentSummaryBase">
                        <div className="enrollmentSummaryTotalMain">
                            <div className="enrollmentSummaryPricingTitle">
                                <p>
                                    Total<span>:</span>
                                </p>
                            </div>
                            <div className="enrollmentSummaryPrice">
                                <p>
                                    <span>$</span>
                                    {formatUsd(checkoutTotals.totalUsd)}/month
                                </p>
                            </div>
                            <div className="enrollmentSummaryBaseLine">
                                <p>
                                    Includes VAT (${formatUsd(checkoutTotals.vatUsd)}).
                                    Full cohort: ${TUTOR_PRICE_FULL_USD}/month · Mid-cohort join: ${TUTOR_PRICE_MID_COHORT_USD}/month.
                                    Auto-renews monthly. Cancel any tutoring independently
                                    anytime.
                                </p>
                            </div>
                        </div>
                        <div className="enrollmentSummaryButtons">
                            <button onClick={handleAdjust} disabled={isProcessing}>
                                Adjust My Enrollment
                            </button>
                            <button onClick={handleProceed} disabled={isProcessing}>
                                {isProcessing ? "Processing..." : "Proceed to Payment"}
                            </button>
                        </div>
                    </div>
                    {paymentError ? (
                        <p
                            style={{
                                color: "#ff8e8e",
                                marginTop: 14,
                                textAlign: "center",
                                fontFamily: "Poppins",
                                fontStyle: "italic",
                            }}
                        >
                            {paymentError}
                        </p>
                    ) : null}
                </div>
            </div>
        </>
    );
}
