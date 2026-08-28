/**
 * Tutoring enrollment pricing.
 * Full cohort: $320 USD per subject per month.
 * Mid-cohort join (after activation, missed lectures): $240 USD.
 */

const TUTOR_PRICE_FULL_CENTS = 320 * 100;
const TUTOR_PRICE_MID_COHORT_CENTS = 240 * 100;
const TUTOR_VAT_RATE = 0.05;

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

function toJsDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") {
    try {
      return value.toDate();
    } catch {
      return null;
    }
  }
  if (value instanceof Date) return value;
  if (typeof value.seconds === "number") {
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

/**
 * Count lecture slots whose scheduled end time has passed since activation.
 */
function countEndedLectureSlotsSince(days, activateTime, now = new Date()) {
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

function buildPricingResult(baseCents, tier, extra = {}) {
  const vatCents = Math.round(baseCents * TUTOR_VAT_RATE);
  return {
    pricingTier: tier,
    priceCents: baseCents,
    vatCents,
    totalCents: baseCents + vatCents,
    ...extra,
  };
}

function pickLatestActivatedCohort(docs) {
  let best = null;
  let bestTime = -Infinity;

  for (const docSnap of docs) {
    const data = docSnap.data?.() ?? docSnap.data ?? docSnap;
    const id = docSnap.id ?? data.id;
    const activateDate = cohortActivateDate(data);
    const t = activateDate ? activateDate.getTime() : 0;
    if (t >= bestTime) {
      bestTime = t;
      best = { id, data, activateDate };
    }
  }

  return best;
}

/**
 * Resolve pricing for one enrollment item using Firestore cohort state.
 * @param {import('firebase-admin/firestore').Firestore} db
 * @param {object} item
 * @param {Record<string, string>} subjectSubcollectionMap
 */
async function resolveEnrollmentPricingForItem(
  db,
  item,
  subjectSubcollectionMap
) {
  const sub = subjectSubcollectionMap[item.subjectType];
  if (!sub || item.subjectType === "outsideSubject") {
    return buildPricingResult(TUTOR_PRICE_FULL_CENTS, "full", {
      enrollmentMode: "standard",
    });
  }

  const activeCohortColRef = db
    .collection("tutorAccounts")
    .doc(item.tutorId)
    .collection(sub)
    .doc(item.subjectId)
    .collection("activeCohort");

  let cohortSnap;
  try {
    cohortSnap = await activeCohortColRef
      .where("cohortActivated", "==", true)
      .get();
  } catch (err) {
    console.error("resolveEnrollmentPricingForItem query failed:", err);
    return buildPricingResult(TUTOR_PRICE_FULL_CENTS, "full", {
      enrollmentMode: "standard",
    });
  }

  if (cohortSnap.empty) {
    return buildPricingResult(TUTOR_PRICE_FULL_CENTS, "full", {
      enrollmentMode: "standard",
    });
  }

  const activeCohort = pickLatestActivatedCohort(cohortSnap.docs);
  if (!activeCohort?.activateDate) {
    return buildPricingResult(TUTOR_PRICE_FULL_CENTS, "full", {
      enrollmentMode: "standard",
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
    return buildPricingResult(TUTOR_PRICE_MID_COHORT_CENTS, "midCohort", {
      enrollmentMode: "midCohort",
      activeCohortId: activeCohort.id,
      missedLecturesAtEnrollment: missedLectures,
    });
  }

  return buildPricingResult(TUTOR_PRICE_FULL_CENTS, "full", {
    enrollmentMode: "standard",
    activeCohortId: activeCohort.id,
  });
}

function sumPricedItems(pricedItems) {
  const subtotalCents = pricedItems.reduce(
    (sum, it) => sum + (Number(it.priceCents) || 0),
    0
  );
  const vatCents = pricedItems.reduce(
    (sum, it) => sum + (Number(it.vatCents) || 0),
    0
  );
  return {
    subtotalCents,
    vatCents,
    totalCents: subtotalCents + vatCents,
  };
}

module.exports = {
  TUTOR_PRICE_FULL_CENTS,
  TUTOR_PRICE_MID_COHORT_CENTS,
  TUTOR_VAT_RATE,
  countEndedLectureSlotsSince,
  resolveEnrollmentPricingForItem,
  sumPricedItems,
  buildPricingResult,
};
