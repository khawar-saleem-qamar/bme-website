const LIBRARY_KEY = "tutorLibraryTeaching";
const SPECIALIST_KEY = "tutorSpecialistSubjectsDraft";

export const DEFAULT_LIBRARY_TEACHING = {
    courses: {
        selectedItems: ["Rehabilitation Engineering"],
        schedules: {
            "Rehabilitation Engineering": {
                days: {
                    Monday: { start: "19:00", end: "21:30" },
                    Thursday: { start: "19:00", end: "21:30" },
                },
            },
        },
    },
    devices: {
        selectedItems: ["Transcutaneous Electrical Nerve Stimulator (TENS)"],
        schedules: {
            "Transcutaneous Electrical Nerve Stimulator (TENS)": {
                days: {
                    Monday: { start: "19:00", end: "21:30" },
                    Thursday: { start: "19:00", end: "21:30" },
                },
            },
        },
    },
    guides: {
        selectedItems: ["Career Architecture G.25"],
        schedules: {
            "Career Architecture G.25": {
                days: {
                    Monday: { start: "19:00", end: "21:30" },
                    Thursday: { start: "19:00", end: "21:30" },
                },
            },
        },
    },
};

export const DEFAULT_SPECIALIST_SUBJECTS = [
    {
        title: "GAIT Analysis Principles",
        days: {
            Monday: { start: "19:00", end: "21:30" },
            Thursday: { start: "19:00", end: "21:30" },
        },
    },
];

export function saveLibraryTeaching(selections) {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(selections));
}

export function loadLibraryTeaching() {
    try {
        const raw = localStorage.getItem(LIBRARY_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

export function saveSpecialistSubjects(subjects) {
    localStorage.setItem(SPECIALIST_KEY, JSON.stringify(subjects));
}

export function loadSpecialistSubjects() {
    try {
        const raw = localStorage.getItem(SPECIALIST_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

export function pickFirstLibraryChoice(selection) {
    if (!selection?.selectedItems?.length) return null;
    const title = selection.selectedItems[0];
    const days = selection.schedules?.[title]?.days ?? {};
    if (!Object.keys(days).length) return { title, days: {} };
    return { title, days };
}

export function buildTutoringChoicesSummary() {
    const library = loadLibraryTeaching() ?? DEFAULT_LIBRARY_TEACHING;
    const specialists = loadSpecialistSubjects() ?? DEFAULT_SPECIALIST_SUBJECTS;

    const course = pickFirstLibraryChoice(library.courses);
    const device = pickFirstLibraryChoice(library.devices);
    const guide = pickFirstLibraryChoice(library.guides);

    const specialist =
        specialists?.[0]?.title
            ? {
                  title: specialists[0].title,
                  days: specialists[0].days ?? {},
              }
            : null;

    return { course, device, guide, specialist };
}
