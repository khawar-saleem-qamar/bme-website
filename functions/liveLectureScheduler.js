/**
 * Scans all tutor cohorts and creates LiveKit meetings when a scheduled
 * lecture window opens (10 minutes before start through end time).
 */

const axios = require("axios");

const LIVE_LECTURE_SUBCOLLECTIONS = [
  "selectedCourses",
  "selectedDevices",
  "outsideSubject",
];

const SUBCOLLECTION_TO_SUBJECT_TYPE = {
  selectedCourses: "course",
  selectedDevices: "device",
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

// Schedules (e.g. "19:00") are stored in this timezone. Cloud Functions run in
// UTC, so we must convert "now" into this zone before comparing times.
const SCHEDULE_TIMEZONE = process.env.SCHEDULE_TIMEZONE || "Asia/Karachi";

const OPEN_BEFORE_MIN = 10;

// Returns the weekday name, hour, minute and date (YYYY-MM-DD) of `date` as
// observed in `timeZone`, independent of the server's own timezone.
function getZonedParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const map = {};
  fmt.formatToParts(date).forEach((p) => {
    map[p.type] = p.value;
  });
  let hours = parseInt(map.hour, 10);
  if (Number.isNaN(hours) || hours === 24) hours = 0;
  return {
    weekday: map.weekday,
    hours,
    minutes: parseInt(map.minute, 10),
    dateKey: `${map.year}-${map.month}-${map.day}`,
  };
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

function getTodaySlotWindow(days, now = new Date()) {
  const parts = getZonedParts(now, SCHEDULE_TIMEZONE);
  const todayName = parts.weekday;
  if (!todayName || !days || !days[todayName]) return null;

  const slot = days[todayName];
  const startParts = parseScheduleTime(slot.start);
  const endParts = parseScheduleTime(slot.end);
  if (!startParts || !endParts) return null;

  const nowMin = parts.hours * 60 + parts.minutes;
  const startMin = startParts.hours * 60 + startParts.minutes;
  const endMin = endParts.hours * 60 + endParts.minutes;
  const openMin = startMin - OPEN_BEFORE_MIN;

  return {
    dayName: todayName,
    start: slot.start,
    end: slot.end,
    dateKey: parts.dateKey,
    nowMin,
    startMin,
    endMin,
    openMin,
  };
}

function buildSessionKey(tutorId, subjectId, cohortId, dayName, startRaw, dateKey) {
  return `${tutorId}|${subjectId}|${cohortId}|${dayName}|${startRaw}|${dateKey}`;
}

function normalizeStudentTokens(students) {
  const map = {};
  if (!Array.isArray(students)) return map;

  students.forEach((entry) => {
    const row =
      entry?._doc ||
      entry?.$__?.parent?.enrolledStudents?.[0] ||
      entry;
    const userId = row?.userId || entry?.userId;
    const token = entry?.liveKitToken || row?.liveKitToken;
    if (!userId || !token) return;
    map[String(userId)] = {
      token,
      expireAt: entry?.liveKitTokenExpireAt || null,
      name: row?.name || entry?.name || "",
      email: row?.email || entry?.email || "",
    };
  });

  return map;
}

function getMeetingApiBaseUrl() {
  return (
    process.env.MEETING_API_BASE_URL ||
    process.env.VITE_REACT_APP_BASE_URL ||
    process.env.REACT_APP_BASE_URL ||
    "https://api.bmessentia.com"
  ).replace(/\/$/, "");
}

async function createMeetingForTutor(tutorId, subjectId, cohortId) {
  const baseUrl = getMeetingApiBaseUrl();
  const url = `${baseUrl}/meeting/create-for-tutor`;
  const requestBody = { tutorId, subjectId, cohortId };

  console.log("[create-for-tutor] → POST URL:", url);
  console.log("[create-for-tutor] → request body:", JSON.stringify(requestBody));

  try {
    const response = await axios.post(url, requestBody, {
      timeout: 60000,
      headers: { "Content-Type": "application/json" },
    });

    console.log("[create-for-tutor] ← status:", response.status);
    console.log(
      "[create-for-tutor] ← response:",
      JSON.stringify(response.data)
    );

    return response.data || {};
  } catch (err) {
    console.error(
      "[create-for-tutor] ✗ request failed:",
      "status=",
      err?.response?.status,
      "url=",
      url
    );
    console.error(
      "[create-for-tutor] ✗ error body:",
      typeof err?.response?.data === "string"
        ? err.response.data.slice(0, 500)
        : JSON.stringify(err?.response?.data || err.message)
    );
    throw err;
  }
}

function buildLiveMeetingPayload(apiData, meta) {
  const studentTokens = normalizeStudentTokens(apiData.students);
  return {
    meetingId: apiData.meetingId || "",
    roomId: apiData.roomId || "",
    roomName: apiData.roomName || "",
    liveKitUrl: apiData.liveKitUrl || "",
    sessionKey: meta.sessionKey,
    scheduledStartTime:
      apiData.scheduledStartTime || new Date().toISOString(),
    status: "active",
    tutorId: meta.tutorId,
    subjectId: meta.subjectId,
    cohortId: meta.cohortId,
    subcollection: meta.subcollection,
    subjectType: apiData.subjectType || meta.subjectType,
    itemName: apiData.itemName || "",
    tutorToken: apiData.tutorToken || "",
    tutorTokenExpireAt: apiData.tutorTokenExpireAt || null,
    studentTokens,
    // Fresh session: clear any previous end/leave markers so this lecture can
    // be joined again by everyone.
    leftStudents: [],
    endedAt: null,
    participantCount: apiData.participantCount || 0,
    recordingStatus: apiData.recordingStatus || "",
    recordingUrl: apiData.recordingUrl || "",
    recordingPlaybackUrl: apiData.recordingPlaybackUrl || "",
    updatedAt: meta.FieldValue.serverTimestamp(),
    createdAt: meta.FieldValue.serverTimestamp(),
  };
}

/**
 * @param {import('firebase-admin').firestore.Firestore} db
 * @param {typeof import('firebase-admin').firestore.FieldValue} FieldValue
 */
async function runLiveLectureMeetingScheduler(db, FieldValue) {
  const now = new Date();
  let scanned = 0;
  let created = 0;
  let skipped = 0;

  const tutorsSnap = await db.collection("tutorAccounts").get();
  if (tutorsSnap.empty) {
    console.log("scheduleLiveLectureMeetings: no tutor accounts");
    return { scanned, created, skipped };
  }

  for (const tutorDoc of tutorsSnap.docs) {
    const tutorId = tutorDoc.id;

    for (const subcollection of LIVE_LECTURE_SUBCOLLECTIONS) {
      const subjectsSnap = await tutorDoc.ref.collection(subcollection).get();
      if (subjectsSnap.empty) continue;

      for (const subjectDoc of subjectsSnap.docs) {
        const subjectId = subjectDoc.id;
        const activeCohortSnap = await subjectDoc.ref
          .collection("activeCohort")
          .get();

        for (const cohortDoc of activeCohortSnap.docs) {
          scanned += 1;
          const cohortId = cohortDoc.id;
          const data = cohortDoc.data() || {};

          if (data.cohortActivated !== true) {
            skipped += 1;
            continue;
          }

          const days = data.schedules?.days;
          const window = getTodaySlotWindow(days, now);
          const existing = data.liveMeeting || {};

          if (!window) {
            skipped += 1;
            continue;
          }

          const sessionKey = buildSessionKey(
            tutorId,
            subjectId,
            cohortId,
            window.dayName,
            window.start,
            window.dateKey
          );

          if (window.nowMin > window.endMin) {
            skipped += 1;
            continue;
          }

          if (window.nowMin < window.openMin) {
            skipped += 1;
            continue;
          }

          // Backend owns the meeting lifecycle (active/end/leave). The scheduler
          // only prevents duplicate creation for the same scheduled session.
          if (existing.sessionKey === sessionKey && existing.meetingId) {
            console.log(
              `Skipping existing sessionKey=${sessionKey} meetingId=${existing.meetingId}`
            );
            skipped += 1;
            continue;
          }

          try {
            console.log(
              `Creating meeting for tutor=${tutorId} subject=${subjectId} cohort=${cohortId}`
            );
            const apiData = await createMeetingForTutor(
              tutorId,
              subjectId,
              cohortId
            );
            if (!apiData?.success) {
              console.warn(
                "[create-for-tutor] unsuccessful response:",
                JSON.stringify(apiData)
              );
              skipped += 1;
              continue;
            }

            console.log("[create-for-tutor] ✓ success — full data:");
            console.log("  meetingId:", apiData.meetingId);
            console.log("  roomId:", apiData.roomId);
            console.log("  roomName:", apiData.roomName);
            console.log("  liveKitUrl:", apiData.liveKitUrl);
            console.log("  subjectId:", apiData.subjectId);
            console.log("  subjectType:", apiData.subjectType);
            console.log("  itemName:", apiData.itemName);
            console.log("  participantCount:", apiData.participantCount);
            console.log(
              "  tutorToken:",
              apiData.tutorToken ? "present" : "missing"
            );
            console.log(
              "  tutorTokenExpireAt:",
              apiData.tutorTokenExpireAt
            );
            console.log(
              "  students:",
              Array.isArray(apiData.students) ? apiData.students.length : 0
            );
            console.log("  recordingStatus:", apiData.recordingStatus);

            const liveMeeting = buildLiveMeetingPayload(apiData, {
              sessionKey,
              tutorId,
              subjectId,
              cohortId,
              subcollection,
              subjectType: SUBCOLLECTION_TO_SUBJECT_TYPE[subcollection] || "",
              FieldValue,
            });

            console.log(
              "[create-for-tutor] saving liveMeeting to Firestore:",
              JSON.stringify({
                ...liveMeeting,
                updatedAt: undefined,
                createdAt: undefined,
              })
            );
            console.log(
              "  studentTokens userIds:",
              Object.keys(liveMeeting.studentTokens || {}).join(", ") || "none"
            );

            await cohortDoc.ref.set({ liveMeeting }, { merge: true });
            console.log(
              "[create-for-tutor] ✓ Firestore updated for cohort:",
              cohortId
            );
            created += 1;
          } catch (err) {
            console.error(
              `Failed meeting create tutor=${tutorId} subject=${subjectId}:`,
              err?.response?.data || err.message
            );
          }
        }
      }
    }
  }

  console.log(
    `scheduleLiveLectureMeetings done scanned=${scanned} created=${created} skipped=${skipped}`
  );
  return { scanned, created, skipped };
}

module.exports = {
  LIVE_LECTURE_SUBCOLLECTIONS,
  runLiveLectureMeetingScheduler,
  getTodaySlotWindow,
  buildSessionKey,
};
