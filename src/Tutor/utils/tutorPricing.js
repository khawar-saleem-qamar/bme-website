import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { firestore } from "../../firebase";

export const TUTOR_PRICE_FULL_USD = 320;
export const TUTOR_PRICE_MID_COHORT_USD = 240;
export const TUTOR_VAT_RATE = 0.05;

export const SUBJECT_SUBCOLLECTION_BY_TYPE = {
    course: "selectedCourses",
    device: "selectedDevices",
    guide: "selectedGuides",
    outsideSubject: "outsideSubject",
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

function getValidDayNames(days) {
    if (!days || typeof days !== "object") return [];
    return Object.entries(days)
        .filter(([, slot]) => slot?.start || slot?.end)
        .map(([dayName]) => dayName);
}

export function toJsDate(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") {
        try {
            return value.toDate();
        } catch {
            return null;
        }
    }
    if (value instanceof Date) return value;
    if (typeof value === "object" && typeof value.seconds === "number") {
        return new Date(value.seconds * 1000);
    }
    return null;
}

function cohortActivateDate(data) {
    return (
        toJsDate(data?.cohortActivateTime) ||
        toJsDate(data?.created_at) ||
        null
    );
}

export function countEndedLectureSlotsSince(days, activateTime, now = new Date()) {
    const dayNames = getValidDayNames(days);
    if (!activateTime || !dayNames.length) return 0;

    let count = 0;
    const cur = new Date(activateTime);
    cur.setHours(0, 0, 0, 0);
    const endDay = new Date(now);
    endDay.setHours(0, 0, 0, 0);

    while (cur <= endDay) {
        const dayName = Object.keys(DAY_NAME_TO_INDEX).find(
            (name) => DAY_NAME_TO_INDEX[name] === cur.getDay()
        );
        if (dayName && days?.[dayName]) {
            const endParts = parseScheduleTime(days[dayName].end);
            if (endParts) {
                const slotEnd = new Date(cur);
                slotEnd.setHours(endParts.hours, endParts.minutes, 0, 0);
                if (slotEnd >= activateTime && slotEnd < now) {
                    count += 1;
                }
            }
        }
        cur.setDate(cur.getDate() + 1);
    }

    return count;
}

function buildPricingResult(baseUsd, tier, extra = {}) {
    const priceCents = Math.round(baseUsd * 100);
    const vatCents = Math.round(priceCents * TUTOR_VAT_RATE);
    return {
        pricingTier: tier,
        priceUsd: baseUsd,
        priceCents,
        vatCents,
        totalCents: priceCents + vatCents,
        ...extra,
    };
}

function pickLatestActivatedCohort(docs) {
    let best = null;
    let bestTime = -Infinity;

    for (const docSnap of docs) {
        const data = docSnap.data() || {};
        const activateDate = cohortActivateDate(data);
        const t = activateDate ? activateDate.getTime() : 0;
        if (t >= bestTime) {
            bestTime = t;
            best = { id: docSnap.id, data, activateDate };
        }
    }

    return best;
}

/**
 * Estimate checkout pricing for one enrollment selection (matches Cloud Function logic).
 */
export async function resolveEnrollmentPriceForItem(item) {
    const { tutorId, subjectId, subjectType } = item || {};
    if (!tutorId || !subjectId) {
        return buildPricingResult(TUTOR_PRICE_FULL_USD, "full");
    }

    const sub = SUBJECT_SUBCOLLECTION_BY_TYPE[subjectType];
    if (!sub || subjectType === "outsideSubject") {
        return buildPricingResult(TUTOR_PRICE_FULL_USD, "full");
    }

    let cohortSnap;
    try {
        cohortSnap = await getDocs(
            query(
                collection(
                    firestore,
                    "tutorAccounts",
                    tutorId,
                    sub,
                    subjectId,
                    "activeCohort"
                ),
                where("cohortActivated", "==", true)
            )
        );
    } catch (err) {
        console.error("Failed to resolve enrollment price:", err);
        return buildPricingResult(TUTOR_PRICE_FULL_USD, "full");
    }

    if (cohortSnap.empty) {
        return buildPricingResult(TUTOR_PRICE_FULL_USD, "full");
    }

    const activeCohort = pickLatestActivatedCohort(cohortSnap.docs);
    if (!activeCohort?.activateDate) {
        return buildPricingResult(TUTOR_PRICE_FULL_USD, "full", {
            activeCohortId: activeCohort?.id || null,
        });
    }

    const days = activeCohort.data?.schedules?.days || null;
    const missedLectures = countEndedLectureSlotsSince(
        days,
        activeCohort.activateDate
    );
    const isMidEnrollment =
        missedLectures > 0 || item.enrollmentMode === "notify";

    if (isMidEnrollment) {
        return buildPricingResult(TUTOR_PRICE_MID_COHORT_USD, "midCohort", {
            enrollmentMode: "midCohort",
            activeCohortId: activeCohort.id,
            missedLecturesAtEnrollment: missedLectures,
        });
    }

    return buildPricingResult(TUTOR_PRICE_FULL_USD, "full", {
        enrollmentMode: "standard",
        activeCohortId: activeCohort.id,
    });
}

export function sumEnrollmentTotals(pricedItems) {
    const subtotalCents = pricedItems.reduce(
        (sum, it) => sum + (Number(it.priceCents) || 0),
        0
    );
    const vatCents = pricedItems.reduce(
        (sum, it) => sum + (Number(it.vatCents) || 0),
        0
    );
    const totalCents = subtotalCents + vatCents;
    return {
        subtotalCents,
        vatCents,
        totalCents,
        subtotalUsd: subtotalCents / 100,
        vatUsd: vatCents / 100,
        totalUsd: totalCents / 100,
    };
}

export function formatUsd(amount) {
    const n = Number(amount);
    if (!Number.isFinite(n)) return "0";
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
}
