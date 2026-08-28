import {
    collection,
    getDocs,
    doc,
    getDoc,
} from "firebase/firestore";
import { firestore } from "../../firebase";

export const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
    "outsideSubject",
];

export const SUBJECT_SUBCOLLECTION_BY_TYPE = {
    course: "selectedCourses",
    device: "selectedDevices",
    guide: "selectedGuides",
    outsideSubject: "outsideSubject",
};

export const TYPE_SOURCE = {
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

export const MAX_COHORT_SPOTS = 15;
export const ENROLLMENT_TOTAL_DAYS = 23;

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

const DAY_ORDER = [
    "Monday", "Tuesday", "Wednesday", "Thursday",
    "Friday", "Saturday", "Sunday",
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

export function ordinalSuffix(n) {
    const v = n % 100;
    if (v >= 11 && v <= 13) return "th";
    switch (n % 10) {
        case 1: return "st";
        case 2: return "nd";
        case 3: return "rd";
        default: return "th";
    }
}

export function toJsDate(value) {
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

function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
}

export function formatCohortDates(createdAt) {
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

export function formatScheduleFromDays(days) {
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

export async function loadSourceItemImagesByType() {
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

export async function buildNameToIdMaps() {
    const maps = { course: {}, device: {} };
    for (const [type, cfg] of Object.entries(TYPE_SOURCE)) {
        if (type === "guide") continue;
        try {
            const snap = await getDocs(collection(firestore, cfg.collectionName));
            snap.forEach((d) => {
                const data = d.data() ?? {};
                if (data.isDeleted) return;
                const name = pickFromDoc(data, cfg.nameFields);
                if (name) {
                    maps[type][name.trim().toLowerCase()] = d.id;
                }
            });
        } catch (err) {
            console.error(`Failed to build name map for ${cfg.collectionName}:`, err);
        }
    }
    return maps;
}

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

export async function loadCohortInfoForTutor(uid) {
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
                                console.error("Failed to load students:", err);
                            }

                            if (studentsCount < MAX_COHORT_SPOTS) {
                                infoBySubject[subjectId] = {
                                    display: true,
                                    mode: "open",
                                    spotsRemaining: MAX_COHORT_SPOTS - studentsCount,
                                    cohortId: openCohort.id,
                                    subcollection: sub,
                                };
                            }
                            return;
                        }

                        const notifyCohort = pickMostRecentCohort(
                            cohortDocs,
                            (data) => data.cohortActivated === true
                        );

                        if (notifyCohort) {
                            const window = computeEnrollmentWindow(
                                notifyCohort.data.cohortActivateTime
                            );
                            infoBySubject[subjectId] = {
                                display: true,
                                mode: "notify",
                                enrollmentOpenDays: window.remainingDays,
                                enrollmentOpenDate: window.openDate,
                                cohortId: notifyCohort.id,
                                subcollection: sub,
                            };
                        }
                    } catch (err) {
                        console.error(`Failed cohort info for ${subjectId}:`, err);
                    }
                })
            );
        })
    );
    return infoBySubject;
}

export async function loadActivatedTutorsWithMeta() {
    const [tutorsSnap, sourceImagesByType] = await Promise.all([
        getDocs(collection(firestore, "tutorAccounts")),
        loadSourceItemImagesByType(),
    ]);

    const activatedTutors = [];
    tutorsSnap.forEach((d) => {
        const data = d.data();
        if (data?.activated !== true) return;
        activatedTutors.push({ uid: d.id, data });
    });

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

    return {
        activatedTutors,
        sourceImagesByType,
        subjectMetaByTutor,
        cohortInfoByTutor,
    };
}

export function buildStackTutoringOptions(stackData, nameToIdMaps, tutorData) {
    const {
        activatedTutors,
        sourceImagesByType,
        subjectMetaByTutor,
        cohortInfoByTutor,
    } = tutorData;

    const stackItems = [];

    const courseNames = [
        ...(Array.isArray(stackData?.courses) ? stackData.courses : []),
        ...(stackData?.expertiseCourse ? [stackData.expertiseCourse] : []),
        ...(Array.isArray(stackData?.expandCourseList)
            ? stackData.expandCourseList.map((c) => c?.text || c).filter(Boolean)
            : []),
    ];

    const uniqueCourses = [...new Set(courseNames.map((n) => (n || "").trim()).filter(Boolean))];
    uniqueCourses.forEach((name) => {
        const id = nameToIdMaps.course[name.toLowerCase()];
        if (id) stackItems.push({ type: "course", subjectId: id, itemName: name });
    });

    const deviceNames = Array.isArray(stackData?.devices) ? stackData.devices : [];
    const uniqueDevices = [...new Set(deviceNames.map((n) => (n || "").trim()).filter(Boolean))];
    uniqueDevices.forEach((name) => {
        const id = nameToIdMaps.device[name.toLowerCase()];
        if (id) stackItems.push({ type: "device", subjectId: id, itemName: name });
    });

    const options = [];

    for (const item of stackItems) {
        const tutorsForSubject = [];

        for (const { uid, data } of activatedTutors) {
            const selections = Array.isArray(data?.teachingSelections)
                ? data.teachingSelections
                : [];
            const match = selections.find(
                (s) =>
                    s?.selectedItemId === item.subjectId &&
                    s?.type === item.type
            );
            if (!match) continue;

            const cohortInfo = cohortInfoByTutor[uid]?.[item.subjectId];
            if (!cohortInfo?.display || cohortInfo.mode !== "open") continue;

            const meta = subjectMetaByTutor[uid]?.[item.subjectId] || {};
            const source = sourceImagesByType[item.type]?.[item.subjectId];
            const imageUrl =
                meta.imageUrl ||
                source?.image ||
                "";

            const { cohortStartDate, cohortEndDate } = formatCohortDates(meta.createdAt);
            const days = match?.schedules?.days || meta.schedules?.days || null;
            const { day: scheduleDay, time: scheduleTime } = formatScheduleFromDays(days);

            tutorsForSubject.push({
                tutorId: uid,
                subjectId: item.subjectId,
                subjectType: item.type,
                itemName: item.itemName,
                imageUrl,
                cohortStartDate,
                cohortEndDate,
                cohortDay: scheduleDay || "Mon & Wed",
                cohortTime: scheduleTime || "7:00pm GST",
                spotsRemaining: cohortInfo.spotsRemaining,
                cohortId: cohortInfo.cohortId,
                subcollection: cohortInfo.subcollection,
            });
        }

        if (!tutorsForSubject.length) continue;

        const best = tutorsForSubject[0];
        options.push({
            key: `${item.type}:${item.subjectId}`,
            subjectId: item.subjectId,
            subjectType: item.type,
            itemName: item.itemName,
            imageUrl: best.imageUrl,
            cohortStartDate: best.cohortStartDate,
            cohortEndDate: best.cohortEndDate,
            cohortDay: best.cohortDay,
            cohortTime: best.cohortTime,
            spotsRemaining: best.spotsRemaining,
            specialistCount: tutorsForSubject.length,
            tutors: tutorsForSubject,
            defaultTutor: best,
        });
    }

    return options;
}

export function readEnrollmentSelections() {
    try {
        const raw = localStorage.getItem("enrollmentSelections");
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function writeEnrollmentSelections(items) {
    try {
        localStorage.setItem("enrollmentSelections", JSON.stringify(items));
    } catch (err) {
        console.error("Failed to write enrollmentSelections:", err);
    }
}

export function buildBoardRoomUrlFromItem(item) {
    const params = new URLSearchParams({ section: "board-room" });
    if (item?.tutorId) params.set("tutorId", item.tutorId);
    if (item?.subjectId) params.set("subjectId", item.subjectId);
    if (item?.subjectType) {
        const sub = SUBJECT_SUBCOLLECTION_BY_TYPE[item.subjectType];
        if (sub) params.set("subcollection", sub);
        params.set("subjectType", item.subjectType);
    }
    if (item?.activeCohortId) {
        params.set("activeCohortId", item.activeCohortId);
        params.set("cohortId", item.activeCohortId);
    }
    return `/board-room?${params.toString()}`;
}

export async function loadUserStackData(uid) {
    const userSnap = await getDoc(doc(firestore, "users", uid));
    if (!userSnap.exists()) return null;

    const userData = userSnap.data() || {};
    const selected = userData.selectedPrebuildStack;
    if (!selected?.stackId) return null;

    const isCustom = selected.customStack === true;
    const stackDocRef = isCustom
        ? doc(firestore, "users", uid, "customStack", selected.stackId)
        : doc(firestore, "preBuildStacks", selected.stackId);

    const stackSnap = await getDoc(stackDocRef);
    if (!stackSnap.exists()) return null;

    const d = stackSnap.data();
    const courses = Array.isArray(d.courses)
        ? d.courses
        : Array.isArray(d.courseList)
            ? (d.courseList || []).map((c) => (c && c.text) || c).filter(Boolean)
            : [];
    const devices = Array.isArray(d.devices)
        ? d.devices
        : Array.isArray(d.deviceList)
            ? (d.deviceList || []).map((dev) => (dev && dev.text) || dev).filter(Boolean)
            : [];

    return {
        stackName: selected.stackName || d.stackName || "My Stack",
        courses,
        expertiseCourse: d.expertiseCourse || null,
        expandCourseList: d.expandCourseList || null,
        devices,
        bmessentials: Array.isArray(d.bmessentials) ? d.bmessentials : [],
        bmessence: Array.isArray(d.bmessence) ? d.bmessence : [],
    };
}
