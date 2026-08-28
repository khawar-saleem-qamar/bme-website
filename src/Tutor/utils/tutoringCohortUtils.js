import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../firebase";

import cap from "../tutorAssets/graduation.png";
import buildings from "../tutorAssets/buildings.png";
import waves from "../tutorAssets/waves.png";
import defibrillator from "../tutorAssets/Defibrillators.png";

const FALLBACK_TUTOR_IMAGE =
  "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8dHV0b3J8ZW58MHx8MHx8fDA%3D&auto=format&fit=crop&w=500&q=60";

export const SPECIALIST_TYPE_META = {
  academic: { label: "Academic Specialist", icon: cap },
  industry: { label: "Industry Specialist", icon: buildings },
  clinical: { label: "Clinical Specialist", icon: waves },
};

export const SUBJECT_SUBCOLLECTION_BY_TYPE = {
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

export const SESSIONS_PER_MONTH = 8;

export const MONTH_NAMES = [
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

export const DAY_ORDER = [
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
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

export function toJsDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") {
    try {
      return value.toDate();
    } catch {
      /* fall through */
    }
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

export function formatDateLabel(date) {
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

export function getActiveEnrollmentItems(userData) {
  const now = new Date();
  const cohortEntries = Array.isArray(userData?.tutoringCohorts)
    ? userData.tutoringCohorts
    : [];

  const activeFromCohorts = cohortEntries.filter((entry) => {
    if (!entry?.tutorId || !entry?.subjectId) return false;
    if (entry.status === "expired") return false;
    const expiresAt = toJsDate(entry.expiresAt);
    if (expiresAt && expiresAt < now) return false;
    return true;
  });

  if (activeFromCohorts.length) {
    return activeFromCohorts.map((entry) => ({
      tutorId: entry.tutorId,
      subjectId: entry.subjectId,
      subjectType: entry.subjectType,
      activeCohortId: entry.activeCohortId || entry.cohortId || null,
      itemName: entry.itemName || "",
      enrolledAt: entry.enrolledAt,
      expiresAt: entry.expiresAt,
      enrollmentKey: entry.enrollmentKey || null,
    }));
  }

  const sub = userData?.tutoringSubscription;
  if (!sub || sub.status === "expired") return [];
  const subExpiresAt = toJsDate(sub.expiresAt);
  if (subExpiresAt && subExpiresAt < now) return [];
  if (!Array.isArray(sub.items) || !sub.items.length) return [];

  return sub.items.map((item) => ({
    ...item,
    expiresAt: item.expiresAt || sub.expiresAt,
    enrolledAt: item.enrolledAt || sub.startedAt,
  }));
}

export async function loadActiveCohort(item) {
  const { tutorId, subjectId, subjectType, activeCohortId } = item || {};
  if (!tutorId || !subjectId) return null;

  const expiresAtDate = toJsDate(item.expiresAt);

  const tutorSnap = await getDoc(doc(firestore, "tutorAccounts", tutorId));
  if (!tutorSnap.exists()) return null;
  const tutor = tutorSnap.data() ?? {};

  const subcollection = SUBJECT_SUBCOLLECTION_BY_TYPE[subjectType];
  let subjectDoc = {};
  if (subcollection) {
    try {
      const subSnap = await getDoc(
        doc(firestore, "tutorAccounts", tutorId, subcollection, subjectId)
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

  const meta = SPECIALIST_TYPE_META[tutor.specialistType] || {
    label: "BME Specialist",
    icon: cap,
  };

  const tutorName =
    tutor?.personal?.fullName ||
    tutor?.name ||
    tutor?.professional?.workEmail ||
    "BME Specialist";
  const tutorImage =
    tutor?.personal?.photoUrl || tutor?.photoUrl || FALLBACK_TUTOR_IMAGE;

  const subjectName =
    item.itemName ||
    subjectDoc.itemName ||
    subjectDoc.title ||
    subjectDoc.name ||
    "Subject";

  const courseImage =
    imageUrl || TYPE_FALLBACK_IMAGE[subjectType] || defibrillator;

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

  const nextDayName = nextDate
    ? DAY_ORDER[(nextDate.getDay() + 6) % 7]
    : "";

  return {
    tutorId,
    subjectId,
    subjectType,
    activeCohortId: activeCohortId || "",
    enrollmentKey:
      item.enrollmentKey ||
      `${tutorId}|${subjectId}|${activeCohortId || ""}`,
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
    nextDayName,
    daysUntilNext,
    lecturesRemaining: String(lecturesRemaining),
    totalLectures: String(SESSIONS_PER_MONTH),
    cohortStartDate,
    cohortEndDate: expiry,
  };
}

export function buildBoardRoomParams(cohort, studentUid) {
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
  if (studentUid) params.set("studentId", studentUid);
  return params;
}

export function sortCohortsByNextLecture(cohorts) {
  return [...cohorts].sort((a, b) => {
    if (!a.nextDate && !b.nextDate) return 0;
    if (!a.nextDate) return 1;
    if (!b.nextDate) return -1;
    return a.nextDate - b.nextDate;
  });
}
