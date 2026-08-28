import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { firestore } from "../../firebase";

const SCHEDULE_TIMEZONE =
    import.meta.env.VITE_SCHEDULE_TIMEZONE || "Asia/Karachi";

const SUBCOLLECTION_TO_SUBJECT_TYPE = {
    selectedCourses: "course",
    selectedDevices: "device",
    selectedGuides: "guide",
    outsideSubject: "outsideSubject",
};

function getMeetingApiBaseUrl() {
    return (import.meta.env.VITE_REACT_APP_BASE_URL || "").replace(/\/$/, "");
}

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

    return {
        dayName: todayName,
        start: slot.start,
        end: slot.end,
        dateKey: parts.dateKey,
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
        leftStudents: [],
        endedAt: null,
        participantCount: apiData.participantCount || 0,
        recordingStatus: apiData.recordingStatus || "",
        recordingUrl: apiData.recordingUrl || "",
        recordingPlaybackUrl: apiData.recordingPlaybackUrl || "",
        updatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
    };
}

function resolveSessionKey(tutorId, subjectId, cohortId, days) {
    const window = getTodaySlotWindow(days);
    if (window) {
        return buildSessionKey(
            tutorId,
            subjectId,
            cohortId,
            window.dayName,
            window.start,
            window.dateKey
        );
    }

    const parts = getZonedParts(new Date(), SCHEDULE_TIMEZONE);
    return buildSessionKey(
        tutorId,
        subjectId,
        cohortId,
        "manual",
        "now",
        parts.dateKey
    );
}

/**
 * Creates a LiveKit meeting via the same backend API used by the scheduled
 * Cloud Function, then persists liveMeeting on the active cohort document.
 */
export async function startLiveLectureMeeting({
    tutorId,
    subjectId,
    cohortId,
    subcollection,
}) {
    if (!tutorId || !subjectId || !cohortId || !subcollection) {
        throw new Error("Missing cohort details required to start a live lecture.");
    }

    const baseUrl = getMeetingApiBaseUrl();
    if (!baseUrl) {
        throw new Error("Meeting service is not configured.");
    }

    const cohortRef = doc(
        firestore,
        "tutorAccounts",
        tutorId,
        subcollection,
        subjectId,
        "activeCohort",
        cohortId
    );

    const cohortSnap = await getDoc(cohortRef);
    if (!cohortSnap.exists()) {
        throw new Error("Cohort not found.");
    }

    const cohortData = cohortSnap.data() || {};
    if (cohortData.cohortActivated !== true) {
        throw new Error("This cohort is not activated yet.");
    }

    const existing = cohortData.liveMeeting || {};
    const sessionKey = resolveSessionKey(
        tutorId,
        subjectId,
        cohortId,
        cohortData.schedules?.days
    );

    if (
        existing.status === "active" &&
        existing.meetingId &&
        existing.sessionKey === sessionKey
    ) {
        return { liveMeeting: existing, created: false, sessionKey };
    }

    const response = await fetch(`${baseUrl}/meeting/create-for-tutor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tutorId, subjectId, cohortId }),
    });

    const apiData = await response.json().catch(() => ({}));
    if (!response.ok || !apiData?.success) {
        const message =
            apiData?.message ||
            apiData?.error ||
            "Could not start the live lecture. Please try again.";
        throw new Error(message);
    }

    const liveMeeting = buildLiveMeetingPayload(apiData, {
        sessionKey,
        tutorId,
        subjectId,
        cohortId,
        subcollection,
        subjectType: SUBCOLLECTION_TO_SUBJECT_TYPE[subcollection] || "",
    });

    await setDoc(cohortRef, { liveMeeting }, { merge: true });

    return { liveMeeting, created: true, sessionKey };
}
