import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where,
} from "firebase/firestore";
import { firestore } from "../../../firebase";
import { useBoardRoomContext } from "../boardRoomPaths";
import { startLiveLectureMeeting } from "../liveLectureMeeting";
import "./boardRoomSections.css";

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
];

const SUBCOLLECTION_TO_TYPE = {
    selectedCourses: "course",
    selectedDevices: "device",
    selectedGuides: "guide",
};

const SUBJECT_TYPE_TO_SUBCOLLECTION = {
    course: "selectedCourses",
    device: "selectedDevices",
    guide: "selectedGuides",
};

const TYPE_LABELS = {
    course: "Course",
    device: "Device",
    guide: "BMEssence Guide",
};

const TYPE_LIBRARY_PATH = {
    course: "/courses",
    device: "/device-library",
    guide: "/bmessence-series",
};

const FALLBACK_IMAGE =
    "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=400&q=60";

function cohortTimestampMs(data) {
    return Math.max(
        data?.cohortActivateTime?.toMillis?.() ?? 0,
        data?.created_at?.toMillis?.() ?? 0
    );
}

function safeTitle(title = "") {
    return String(title).replace(/\//g, "-");
}

async function resolveGuideReadPath(moduleId) {
    try {
        const snap = await getDoc(doc(firestore, "bmessence_module", moduleId));
        if (snap.exists()) {
            const data = snap.data() || {};
            if (data.pdf?.pdfUrl || data.pdfUrl) {
                return `/bmessence-series?tab=pdf&moduleId=${moduleId}`;
            }
        }
    } catch (err) {
        console.error("Failed to resolve BMEssence module path:", err);
    }
    return `/bmessence-series?tab=series_detailed&moduleId=${moduleId}`;
}

function buildReadPath(subject, guidePathOverride) {
    const itemId = subject.selectedItemId || subject.id;
    const title = safeTitle(subject.itemName);

    switch (subject.type) {
        case "device":
            return `/device-introduction/${itemId}`;
        case "guide":
            return guidePathOverride || `/bmessence-series?tab=pdf&moduleId=${itemId}`;
        case "course":
        default:
            return title
                ? `/course-introduction/${itemId}/${title}`
                : `/course-introduction/${itemId}`;
    }
}

async function loadActiveCohortMaterials(tutorId) {
    const materials = [];

    await Promise.all(
        SUBJECT_SUBCOLLECTIONS.map(async (sub) => {
            let subjectsSnap;
            try {
                subjectsSnap = await getDocs(
                    collection(firestore, "tutorAccounts", tutorId, sub)
                );
            } catch (err) {
                console.error(`Failed to load ${sub} for tutor ${tutorId}:`, err);
                return;
            }

            await Promise.all(
                subjectsSnap.docs.map(async (subjectDoc) => {
                    const data = subjectDoc.data() || {};
                    if (!data.itemName) return;

                    let cohortSnap;
                    try {
                        cohortSnap = await getDocs(
                            query(
                                collection(
                                    firestore,
                                    "tutorAccounts",
                                    tutorId,
                                    sub,
                                    subjectDoc.id,
                                    "activeCohort"
                                ),
                                where("cohortActivated", "==", true)
                            )
                        );
                    } catch (err) {
                        console.error(
                            `Failed to load activeCohort for ${sub}/${subjectDoc.id}:`,
                            err
                        );
                        return;
                    }

                    let cohortId = "";
                    let bestTime = -Infinity;
                    cohortSnap.forEach((cohortDoc) => {
                        const cohortData = cohortDoc.data() || {};
                        const ms = cohortTimestampMs(cohortData);
                        if (ms >= bestTime) {
                            bestTime = ms;
                            cohortId = cohortDoc.id;
                        }
                    });

                    if (!cohortId) return;

                    const type =
                        data.type || SUBCOLLECTION_TO_TYPE[sub] || "course";
                    const selectedItemId = data.selectedItemId || subjectDoc.id;

                    let readPath = buildReadPath({
                        type,
                        selectedItemId,
                        itemName: data.itemName,
                        id: subjectDoc.id,
                    });

                    if (type === "guide") {
                        readPath = await resolveGuideReadPath(selectedItemId);
                    }

                    materials.push({
                        id: subjectDoc.id,
                        selectedItemId,
                        itemName: data.itemName,
                        imageUrl: data.imageUrl || "",
                        type,
                        subcollection: sub,
                        cohortId,
                        readPath,
                        libraryPath: TYPE_LIBRARY_PATH[type] || "/courses",
                    });
                })
            );
        })
    );

    materials.sort((a, b) => a.itemName.localeCompare(b.itemName));
    return materials;
}

export default function MaterialSection() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { isTutorMode } = useBoardRoomContext();

    const tutorIdParam = searchParams.get("tutorId");
    const subjectIdParam = searchParams.get("subjectId");
    const subcollectionParam = searchParams.get("subcollection");
    const subjectTypeParam = searchParams.get("subjectType");
    const cohortIdParam =
        searchParams.get("cohortId") || searchParams.get("activeCohortId");

    const resolvedTutorId =
        tutorIdParam || localStorage.getItem("tutorUid") || "";
    const resolvedSubcollection = SUBJECT_SUBCOLLECTIONS.includes(
        subcollectionParam
    )
        ? subcollectionParam
        : SUBJECT_TYPE_TO_SUBCOLLECTION[subjectTypeParam] || "";

    const [materials, setMaterials] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [startingKey, setStartingKey] = useState("");
    const [startError, setStartError] = useState("");

    useEffect(() => {
        if (!isTutorMode || !resolvedTutorId) {
            setMaterials([]);
            setIsLoading(false);
            return undefined;
        }

        let cancelled = false;

        (async () => {
            setIsLoading(true);
            setLoadError("");
            try {
                const loaded = await loadActiveCohortMaterials(resolvedTutorId);
                if (!cancelled) setMaterials(loaded);
            } catch (err) {
                console.error("Failed to load cohort materials:", err);
                if (!cancelled) {
                    setMaterials([]);
                    setLoadError("We couldn't load your teaching materials right now.");
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [isTutorMode, resolvedTutorId]);

    const visibleMaterials = useMemo(() => {
        if (subjectIdParam && resolvedSubcollection && cohortIdParam) {
            return materials.filter(
                (item) =>
                    item.id === subjectIdParam &&
                    item.subcollection === resolvedSubcollection &&
                    item.cohortId === cohortIdParam
            );
        }
        return materials;
    }, [materials, subjectIdParam, resolvedSubcollection, cohortIdParam]);

    const handleOpenMaterial = (item) => {
        if (!item?.readPath) return;
        navigate(item.readPath);
    };

    const handleBrowseLibrary = (item) => {
        if (!item?.libraryPath) return;
        navigate(item.libraryPath);
    };

    const materialItemKey = (item) =>
        `${item.subcollection}-${item.id}-${item.cohortId}`;

    const handleStartLiveLecture = async (item) => {
        if (!item?.cohortId || startingKey) return;

        const itemKey = materialItemKey(item);
        setStartingKey(itemKey);
        setStartError("");

        try {
            await startLiveLectureMeeting({
                tutorId: resolvedTutorId,
                subjectId: item.id,
                cohortId: item.cohortId,
                subcollection: item.subcollection,
            });

            const nextParams = new URLSearchParams(searchParams);
            nextParams.set("section", "live-lecture-room");
            nextParams.set("tutorId", resolvedTutorId);
            nextParams.set("subjectId", item.id);
            nextParams.set("subcollection", item.subcollection);
            nextParams.set("cohortId", item.cohortId);
            navigate(`/board-room/tutor?${nextParams.toString()}`);
        } catch (err) {
            console.error("Failed to start live lecture:", err);
            setStartError(
                err?.message ||
                    "We couldn't start the live lecture right now. Please try again."
            );
        } finally {
            setStartingKey("");
        }
    };

    if (!isTutorMode) {
        return (
            <div className="boardRoomSectionContent materialSection">
                <h2>
                    Material<span>.</span>
                </h2>
                <p>Teaching materials are available to tutors in this cohort space.</p>
            </div>
        );
    }

    return (
        <div className="boardRoomSectionContent materialSection">
            <h2>
                Material<span>.</span>
            </h2>
            <p>
                Open and read the course, device, or BMEssence guide linked to your
                active cohorts.
            </p>

            <div className="materialSectionPanel">
                {isLoading ? (
                    <p className="materialSectionEmpty">Loading materials…</p>
                ) : loadError ? (
                    <p className="materialSectionEmpty">{loadError}</p>
                ) : visibleMaterials.length === 0 ? (
                    <p className="materialSectionEmpty">
                        {subjectIdParam && resolvedSubcollection && cohortIdParam
                            ? "No material is available for this cohort yet. Make sure the cohort is activated and the subject is one of your selected courses, devices, or guides."
                            : "No materials yet. Activate a cohort for one of your selected subjects to open its content here."}
                    </p>
                ) : (
                    <div className="materialSectionGrid">
                        {visibleMaterials.map((item) => {
                            const isCurrentCohort =
                                item.id === subjectIdParam &&
                                item.subcollection === resolvedSubcollection &&
                                item.cohortId === cohortIdParam;

                            return (
                                <article
                                    key={`${item.subcollection}-${item.id}-${item.cohortId}`}
                                    className={`materialSectionCard${
                                        isCurrentCohort
                                            ? " materialSectionCard--current"
                                            : ""
                                    }`}
                                >
                                    {isCurrentCohort ? (
                                        <span className="materialSectionBadge">
                                            This cohort
                                        </span>
                                    ) : null}

                                    <div className="materialSectionCardTop">
                                        <img
                                            src={item.imageUrl || FALLBACK_IMAGE}
                                            alt={item.itemName}
                                            className="materialSectionCardImage"
                                        />
                                        <div className="materialSectionCardMeta">
                                            <span className="materialSectionType">
                                                {TYPE_LABELS[item.type] || "Subject"}
                                            </span>
                                            <h3>{item.itemName}</h3>
                                        </div>
                                    </div>

                                    <div className="materialSectionCardActions">
                                        <button
                                            type="button"
                                            className="materialSectionLiveBtn"
                                            disabled={Boolean(startingKey)}
                                            onClick={() =>
                                                handleStartLiveLecture(item)
                                            }
                                        >
                                            {startingKey === materialItemKey(item)
                                                ? "Starting live lecture…"
                                                : "Start Live Lecture"}
                                        </button>
                                        <button
                                            type="button"
                                            className="materialSectionPrimaryBtn"
                                            onClick={() => handleOpenMaterial(item)}
                                        >
                                            Open &amp; read
                                        </button>
                                       
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
                {startError ? (
                    <p className="materialSectionStartError" role="alert">
                        {startError}
                    </p>
                ) : null}
            </div>
        </div>
    );
}
