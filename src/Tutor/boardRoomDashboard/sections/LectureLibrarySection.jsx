import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CiPlay1 } from "react-icons/ci";
import "./boardRoomSections.css";
import tick from "../../tutorAssets/tick.png";
import { auth } from "../../../firebase";
import LectureRecordingPlayer from "./LectureRecordingPlayer";

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "outsideSubject",
];

const SUBJECT_TYPE_TO_SUBCOLLECTION = {
    course: "selectedCourses",
    device: "selectedDevices",
    outsideSubject: "outsideSubject",
};

const MONTHS = [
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

function ordinal(n) {
    const v = n % 100;
    if (v >= 11 && v <= 13) return `${n}th`;
    switch (n % 10) {
        case 1:
            return `${n}st`;
        case 2:
            return `${n}nd`;
        case 3:
            return `${n}rd`;
        default:
            return `${n}th`;
    }
}

function tsToDate(ts) {
    if (!ts) return null;
    if (typeof ts === "number") return new Date(ts);
    if (typeof ts._seconds === "number") return new Date(ts._seconds * 1000);
    if (typeof ts.seconds === "number") return new Date(ts.seconds * 1000);
    const parsed = new Date(ts);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatRecordingDate(ts) {
    const d = tsToDate(ts);
    if (!d) return "";
    return `${MONTHS[d.getMonth()]} ${ordinal(d.getDate())} ${d.getFullYear()}`;
}

function formatDurationLabel(rec) {
    let totalSec = 0;
    const start = tsToDate(rec.startedAt);
    const end = tsToDate(rec.endedAt);
    if (start && end) {
        totalSec = Math.max(0, (end.getTime() - start.getTime()) / 1000);
    }
    if (!totalSec && Array.isArray(rec.fileResults) && rec.fileResults[0]) {
        // fileResults duration is in nanoseconds.
        totalSec = (rec.fileResults[0].duration || 0) / 1e9;
    }
    if (!totalSec) return "";
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.max(1, Math.round((totalSec % 3600) / 60));
    const parts = [];
    if (hours > 0) parts.push(`${hours} hr${hours > 1 ? "s" : ""}`);
    parts.push(`${mins} min${mins === 1 ? "" : "s"}`);
    return parts.join(" ");
}

function encodeStoragePath(path = "") {
    return String(path)
        .split("/")
        .map((part) => encodeURIComponent(part))
        .join("/");
}

function buildStorageUrl(bucket, fileName) {
    if (!bucket || !fileName) return "";
    return `https://storage.googleapis.com/${bucket}/${encodeStoragePath(fileName)}`;
}

function normalizeStorageUrl(url) {
    if (typeof url !== "string" || !url) return "";
    const trimmed = url.trim();
    try {
        const parsed = new URL(trimmed);
        if (parsed.hostname.endsWith(".storage.googleapis.com")) {
            const bucket = parsed.hostname.replace(/\.storage\.googleapis\.com$/, "");
            const objectPath = parsed.pathname.replace(/^\/+/, "");
            if (bucket && objectPath) {
                return `https://storage.googleapis.com/${bucket}/${encodeStoragePath(
                    decodeURIComponent(objectPath)
                )}${parsed.search}`;
            }
        }
    } catch (err) {
        return trimmed;
    }
    return trimmed;
}

function isHttpUrl(url) {
    return typeof url === "string" && /^https?:\/\//i.test(url.trim());
}

function getRecordingVideoUrl(rec) {
    const fileResult = Array.isArray(rec.fileResults) ? rec.fileResults[0] : null;

    // The recordings are stored on S3 and returned as pre-signed URLs. Use those
    // directly (do NOT re-encode them — that would break the signature).
    const signed = [
        rec.downloadUrl,
        rec.recordingPlaybackUrl,
        rec.signedUrl,
    ].find((url) => isHttpUrl(url));
    if (signed) return signed.trim();

    // Plain (un-signed) public URLs as a fallback.
    const publicUrl = [
        rec.fileLocation,
        rec.location,
        fileResult?.location,
        rec.recordingUrl,
    ].find((url) => isHttpUrl(url));
    if (publicUrl) return publicUrl.trim();

    // Last resort: construct from a GCS bucket + object path.
    const constructed = [
        buildStorageUrl(rec.bucketName || rec.storageBucket, rec.fileName),
        buildStorageUrl(rec.bucketName || rec.storageBucket, fileResult?.filename),
    ]
        .map(normalizeStorageUrl)
        .find((url) => isHttpUrl(url));
    return constructed || "";
}

function getRecordingDownloadUrl(rec) {
    return (
        [rec.downloadUrl, rec.signedUrl, rec.recordingPlaybackUrl].find((url) =>
            isHttpUrl(url)
        ) || getRecordingVideoUrl(rec)
    );
}

function mapRecordingToLecture(rec, index) {
    const durationLabel = formatDurationLabel(rec);
    const dateLabel = formatRecordingDate(rec.startedAt || rec.createdAt);
    const metaParts = [dateLabel, durationLabel].filter(Boolean);
    const lectureNum =
        rec.lectureNumber != null && String(rec.lectureNumber).trim() !== ""
            ? String(rec.lectureNumber).trim()
            : String(index + 1);
    return {
        id: String(rec.id || rec._id || rec.egressId || rec.meetingId || index),
        lectureNum,
        title: rec.itemName || rec.roomName || "Lecture Recording",
        meta: metaParts.join(" · "),
        status: "new",
        playerDurationLabel: durationLabel,
        videoSrc: getRecordingVideoUrl(rec),
        downloadUrl: getRecordingDownloadUrl(rec),
        fileName: rec.fileName || "",
    };
}

export default function LectureLibrarySection() {
    const [searchParams, setSearchParams] = useSearchParams();
    const lectureId = searchParams.get("lecture");

    const tutorIdParam = searchParams.get("tutorId");
    const subjectIdParam = searchParams.get("subjectId");
    const cohortIdParam =
        searchParams.get("cohortId") || searchParams.get("activeCohortId");
    const subcollectionParam = searchParams.get("subcollection");
    const subjectTypeParam = searchParams.get("subjectType");

    const resolvedTutorId =
        tutorIdParam || localStorage.getItem("tutorUid") || "";
    const resolvedSubcollection = SUBJECT_SUBCOLLECTIONS.includes(
        subcollectionParam
    )
        ? subcollectionParam
        : SUBJECT_TYPE_TO_SUBCOLLECTION[subjectTypeParam] || "";

    const canLoad = Boolean(
        resolvedTutorId && subjectIdParam && resolvedSubcollection && cohortIdParam
    );

    const [lectures, setLectures] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    useEffect(() => {
        if (!canLoad) {
            setIsLoading(false);
            setLectures([]);
            return;
        }

        let cancelled = false;
        const load = async () => {
            setIsLoading(true);
            setLoadError("");
            try {
                const baseUrl = (
                    import.meta.env.VITE_REACT_APP_BASE_URL || ""
                ).replace(/\/$/, "");
                const userid =
                    resolvedTutorId ||
                    localStorage.getItem("uid") ||
                    auth.currentUser?.uid ||
                    "";
                const url = `${baseUrl}/meeting/cohort/${encodeURIComponent(
                    cohortIdParam
                )}/recordings?userid=${encodeURIComponent(userid)}`;

                const res = await fetch(url, {
                    method: "GET",
                    cache: "no-store",
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || data?.success === false) {
                    throw new Error(
                        data?.message || `Failed to load recordings (${res.status})`
                    );
                }

                const recordings = data?.body?.recordings || [];
                const mapped = recordings.map(mapRecordingToLecture);

                if (!cancelled) setLectures(mapped);
            } catch (err) {
                console.error("Failed to load lecture recordings:", err);
                if (!cancelled) {
                    setLectures([]);
                    setLoadError("We couldn't load your recordings right now.");
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        load();
        return () => {
            cancelled = true;
        };
    }, [
        canLoad,
        resolvedTutorId,
        resolvedSubcollection,
        subjectIdParam,
        cohortIdParam,
    ]);

    const activeLecture = useMemo(
        () =>
            lectureId
                ? lectures.find((l) => l.id === String(lectureId)) || null
                : null,
        [lectureId, lectures]
    );

    useEffect(() => {
        if (isLoading || loadError) return;
        if (lectureId && lectures.length > 0 && !activeLecture) {
            setSearchParams(
                (prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("lecture");
                    return next;
                },
                { replace: true }
            );
        }
    }, [isLoading, loadError, lectureId, lectures.length, activeLecture, setSearchParams]);

    const openRecording = (id) => {
        setSearchParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                next.set("section", "lecture-library");
                next.set("lecture", id);
                return next;
            },
            { replace: false }
        );
    };

    if (activeLecture) {
        return <LectureRecordingPlayer lecture={activeLecture} />;
    }

    return (
        <div className="boardRoomSectionContent lectureLibrarySection">
            <h2>
                Lecture Library<span>.</span>
            </h2>
            <p>
                Every lecture recorded and ready. Rewatch anything, anytime, as many times as you need.
            </p>
            <div className="lectureLibraryPanel">
                {isLoading ? (
                    <p className="lectureLibraryEmpty">Loading recordings…</p>
                ) : loadError ? (
                    <p className="lectureLibraryEmpty">{loadError}</p>
                ) : lectures.length === 0 ? (
                    <p className="lectureLibraryEmpty">
                        No lecture recordings available yet.
                    </p>
                ) : (
                    <div className="lectureLibraryGrid">
                        {lectures.map((lec) => (
                            <article key={lec.id} className="lectureLibraryCard">
                                <h3 className="lectureLibraryCardTitle">
                                    Lecture <span className="lectureLibraryCardTitleNum">{lec.lectureNum}</span>
                                    {" · "}
                                    {lec.title}
                                    <span className="lectureLibraryCardTitleDot">.</span>
                                </h3>
                                <button
                                    type="button"
                                    className="lectureLibraryThumb lectureLibraryThumbButton"
                                    onClick={() => openRecording(lec.id)}
                                    aria-label={`Play ${lec.title}`}
                                >
                                   <div className="lectureLibraryThumbMain">
                                     <div className="lectureLibraryThumbFrame" aria-hidden>
                                        <CiPlay1 className="lectureLibraryPlayGlyph" />
                                    </div>
                                   </div>
                                </button>
                                <p className="lectureLibraryMeta">{lec.meta}</p>
                                <div className="lectureLibraryCardFooter">
                                    {lec.status === "new" ? (
                                        <p className="lectureLibraryStatus lectureLibraryStatusNew">
                                            <span className="lectureLibraryStatusDot" aria-hidden />
                                            New
                                        </p>
                                    ) : (
                                        <p className="lectureLibraryStatus lectureLibraryStatusWatched">
                                            Watched
                                            <img src={tick} alt="" />
                                        </p>
                                    )}
                                </div>
                                <div className="lectureLibraryCardAction">
                                    <button
                                        type="button"
                                        className="lectureLibraryWatchBtn"
                                        onClick={() => openRecording(lec.id)}
                                        disabled={!lec.videoSrc}
                                    >
                                        Watch Recording
                                    </button>
                                  
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
