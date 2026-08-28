import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    addDoc,
    arrayRemove,
    arrayUnion,
    collection,
    doc,
    getDocs,
    onSnapshot,
    query,
    serverTimestamp,
    updateDoc,
    where,
} from "firebase/firestore";
import {
    deleteObject,
    getDownloadURL,
    ref as storageRef,
    uploadBytes,
} from "firebase/storage";
import toast, { Toaster } from "react-hot-toast";
import "./boardRoomSections.css";
import { useBoardRoomContext } from "../boardRoomPaths";
import { auth, firestore, storage } from "../../../firebase";
import fileIcon from "../../tutorAssets/cloud.png";

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
];

const SUBJECT_TYPE_TO_SUBCOLLECTION = {
    course: "selectedCourses",
    device: "selectedDevices",
    guide: "selectedGuides",
};

function formatFileSize(bytes) {
    if (!bytes && bytes !== 0) return "";
    const mb = bytes / (1024 * 1024);
    if (mb >= 0.1) return `${mb.toFixed(1)}MB`;
    const kb = bytes / 1024;
    return `${kb.toFixed(1)}KB`;
}

function getFileFormat(fileName) {
    if (!fileName || typeof fileName !== "string") return "FILE";
    const parts = fileName.split(".");
    if (parts.length < 2) return "FILE";
    return parts.pop().toUpperCase();
}

function tsMillis(value) {
    if (!value) return 0;
    if (typeof value.toMillis === "function") return value.toMillis();
    if (typeof value.seconds === "number") return value.seconds * 1000;
    if (value instanceof Date) return value.getTime();
    return 0;
}

function makeId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function LectureNotesSection() {
    const { isTutorMode } = useBoardRoomContext();
    const [searchParams, setSearchParams] = useSearchParams();

    const tutorIdParam = searchParams.get("tutorId");
    const subjectIdParam = searchParams.get("subjectId");
    const cohortIdParam =
        searchParams.get("cohortId") || searchParams.get("activeCohortId");
    const subcollectionParam = searchParams.get("subcollection");
    const subjectTypeParam = searchParams.get("subjectType");

    const resolvedTutorId =
        tutorIdParam || localStorage.getItem("tutorUid") || "";
    const subcollectionFromType =
        SUBJECT_TYPE_TO_SUBCOLLECTION[subjectTypeParam] || "";
    const resolvedSubcollection = SUBJECT_SUBCOLLECTIONS.includes(
        subcollectionParam
    )
        ? subcollectionParam
        : subcollectionFromType;

    const canQuery = Boolean(
        resolvedTutorId && subjectIdParam && resolvedSubcollection
    );

    const [resolvedCohortId, setResolvedCohortId] = useState(cohortIdParam || "");
    const [noteDocs, setNoteDocs] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [busyFileKey, setBusyFileKey] = useState(null);

    const replaceInputRef = useRef(null);
    const replaceTargetRef = useRef(null);

    useEffect(() => {
        if (cohortIdParam) setResolvedCohortId(cohortIdParam);
    }, [cohortIdParam]);

    // Resolve the active cohort id from Firestore when it is missing in the URL.
    useEffect(() => {
        if (cohortIdParam || resolvedCohortId) return undefined;
        if (!canQuery) return undefined;

        let cancelled = false;
        (async () => {
            try {
                const ref = collection(
                    firestore,
                    "tutorAccounts",
                    resolvedTutorId,
                    resolvedSubcollection,
                    subjectIdParam,
                    "activeCohort"
                );
                const snap = await getDocs(
                    query(ref, where("cohortActivated", "==", true))
                );
                let bestId = "";
                let bestTime = -Infinity;
                snap.forEach((d) => {
                    const data = d.data() || {};
                    const t = Math.max(
                        data.cohortActivateTime?.toMillis?.() ?? 0,
                        data.created_at?.toMillis?.() ?? 0
                    );
                    if (t >= bestTime) {
                        bestTime = t;
                        bestId = d.id;
                    }
                });
                if (!cancelled && bestId) {
                    setResolvedCohortId(bestId);
                    const nextParams = new URLSearchParams(searchParams);
                    nextParams.set("cohortId", bestId);
                    nextParams.set("activeCohortId", bestId);
                    setSearchParams(nextParams, { replace: true });
                }
            } catch (err) {
                console.error("Failed to auto-resolve active cohort id:", err);
            }
        })();

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        cohortIdParam,
        resolvedCohortId,
        canQuery,
        resolvedTutorId,
        resolvedSubcollection,
        subjectIdParam,
    ]);

    const cohortId = resolvedCohortId || cohortIdParam;

    const getLectureNotesCol = () => {
        if (!canQuery || !cohortId) return null;
        return collection(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            "lectureNotes"
        );
    };

    const getLectureNoteDocRef = (docId) => {
        if (!canQuery || !cohortId || !docId) return null;
        return doc(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            "lectureNotes",
            docId
        );
    };

    // Live-load every lecture notes document for this cohort.
    useEffect(() => {
        const ref = getLectureNotesCol();
        if (!ref) {
            setNoteDocs([]);
            setIsLoading(false);
            return undefined;
        }

        setIsLoading(true);
        const unsubscribe = onSnapshot(
            ref,
            (snap) => {
                setNoteDocs(
                    snap.docs.map((d) => ({ id: d.id, data: d.data() || {} }))
                );
                setIsLoading(false);
            },
            (err) => {
                console.error("Failed to load lecture notes:", err);
                toast.error("Could not load lecture notes.");
                setNoteDocs([]);
                setIsLoading(false);
            }
        );

        return () => unsubscribe();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canQuery, resolvedTutorId, resolvedSubcollection, subjectIdParam, cohortId]);

    const subjectNameHint = useMemo(() => {
        const withName = noteDocs.find((d) => d.data?.subjectName);
        return withName?.data?.subjectName || "";
    }, [noteDocs]);

    // Group documents by lecture number and flatten their note files.
    const lectures = useMemo(() => {
        const byNumber = new Map();

        noteDocs.forEach(({ id, data }) => {
            const num = String(data.lectureNumber ?? "").trim() || "—";
            if (!byNumber.has(num)) {
                byNumber.set(num, {
                    lectureNumber: num,
                    subjectName: data.subjectName || "",
                    files: [],
                });
            }
            const group = byNumber.get(num);
            if (!group.subjectName && data.subjectName) {
                group.subjectName = data.subjectName;
            }

            const notesArr = Array.isArray(data.notes) ? data.notes : [];
            notesArr.forEach((n, idx) => {
                group.files.push({
                    key: `${id}-${n.fileId || idx}`,
                    docId: id,
                    isArrayItem: true,
                    raw: n,
                    title: n.title || n.fileName || "Untitled",
                    fileName: n.fileName || "",
                    fileType: n.fileType || getFileFormat(n.fileName),
                    fileSize: n.fileSize || "",
                    fileUrl: n.fileUrl || "",
                    storagePath: n.storagePath || "",
                    uploadedAtMs: tsMillis(n.uploadedAt),
                });
            });

            // Legacy single-note documents that stored a file directly.
            if (!notesArr.length && (data.fileUrl || data.fileName)) {
                group.files.push({
                    key: `${id}-legacy`,
                    docId: id,
                    isArrayItem: false,
                    raw: null,
                    title: data.title || data.fileName || "Untitled",
                    fileName: data.fileName || "",
                    fileType: data.fileType || getFileFormat(data.fileName),
                    fileSize: data.fileSize || "",
                    fileUrl: data.fileUrl || "",
                    storagePath: data.storagePath || "",
                    uploadedAtMs: tsMillis(data.uploadedAt || data.created_at),
                });
            }
        });

        const list = Array.from(byNumber.values());
        list.forEach((lecture) =>
            lecture.files.sort((a, b) => a.uploadedAtMs - b.uploadedAtMs)
        );
        list.sort((a, b) =>
            String(a.lectureNumber).localeCompare(String(b.lectureNumber), undefined, {
                numeric: true,
            })
        );
        return list;
    }, [noteDocs]);

    const uploadNoteFile = async ({ title, lectureNumber, file }) => {
        const colRef = getLectureNotesCol();
        if (!colRef) {
            toast.error("Open this from an active cohort to upload notes.");
            return false;
        }

        const safeName = file.name.replace(/[^a-z0-9_.\-]+/gi, "_");
        const storagePath = `lectureNotes/${resolvedTutorId}/${subjectIdParam}/${cohortId}/${lectureNumber}/${Date.now()}-${safeName}`;
        const fileRef = storageRef(storage, storagePath);
        await uploadBytes(fileRef, file);
        const fileUrl = await getDownloadURL(fileRef);

        const noteObj = {
            fileId: makeId(),
            title: title.trim(),
            fileName: file.name,
            fileType: getFileFormat(file.name),
            fileSize: formatFileSize(file.size),
            fileUrl,
            storagePath,
            uploadedAt: new Date(),
        };

        // Append to the existing lecture document with this number, or create one.
        const existingSnap = await getDocs(
            query(colRef, where("lectureNumber", "==", String(lectureNumber)))
        );

        if (!existingSnap.empty) {
            await updateDoc(existingSnap.docs[0].ref, {
                notes: arrayUnion(noteObj),
                updated_at: serverTimestamp(),
            });
        } else {
            await addDoc(colRef, {
                lectureNumber: String(lectureNumber),
                noteId: makeId(),
                subjectName: subjectNameHint || "",
                notes: [noteObj],
                tutorUid: resolvedTutorId,
                subjectId: subjectIdParam,
                subcollection: resolvedSubcollection,
                cohortId,
                created_at: serverTimestamp(),
                updated_at: serverTimestamp(),
            });
        }
        return true;
    };

    const handleDeleteFile = async (fileEntry) => {
        if (busyFileKey) return;
        if (!window.confirm(`Delete "${fileEntry.title}"?`)) return;

        setBusyFileKey(fileEntry.key);
        try {
            const docRef = getLectureNoteDocRef(fileEntry.docId);
            if (!docRef) throw new Error("Note document not found.");

            if (fileEntry.isArrayItem && fileEntry.raw) {
                await updateDoc(docRef, {
                    notes: arrayRemove(fileEntry.raw),
                    updated_at: serverTimestamp(),
                });
            } else {
                await updateDoc(docRef, {
                    fileUrl: "",
                    fileName: "",
                    fileSize: "",
                    fileType: "",
                    storagePath: "",
                    updated_at: serverTimestamp(),
                });
            }

            if (fileEntry.storagePath) {
                await deleteObject(
                    storageRef(storage, fileEntry.storagePath)
                ).catch(() => {});
            }
            toast.success("Note deleted.");
        } catch (err) {
            console.error("Failed to delete note:", err);
            toast.error("Could not delete the note.");
        } finally {
            setBusyFileKey(null);
        }
    };

    const startReplace = (fileEntry) => {
        if (busyFileKey) return;
        replaceTargetRef.current = fileEntry;
        if (replaceInputRef.current) {
            replaceInputRef.current.value = "";
            replaceInputRef.current.click();
        }
    };

    const handleReplaceFileChange = async (e) => {
        const file = e.target.files?.[0];
        const target = replaceTargetRef.current;
        replaceTargetRef.current = null;
        if (!file || !target) return;

        setBusyFileKey(target.key);
        try {
            const docRef = getLectureNoteDocRef(target.docId);
            if (!docRef) throw new Error("Note document not found.");

            const safeName = file.name.replace(/[^a-z0-9_.\-]+/gi, "_");
            const storagePath = `lectureNotes/${resolvedTutorId}/${subjectIdParam}/${cohortId}/${target.docId}/${Date.now()}-${safeName}`;
            const fileRef = storageRef(storage, storagePath);
            await uploadBytes(fileRef, file);
            const fileUrl = await getDownloadURL(fileRef);

            if (target.isArrayItem && target.raw) {
                const replacement = {
                    ...target.raw,
                    fileId: target.raw.fileId || makeId(),
                    title: target.title,
                    fileName: file.name,
                    fileType: getFileFormat(file.name),
                    fileSize: formatFileSize(file.size),
                    fileUrl,
                    storagePath,
                    uploadedAt: new Date(),
                };
                await updateDoc(docRef, {
                    notes: arrayRemove(target.raw),
                    updated_at: serverTimestamp(),
                });
                await updateDoc(docRef, {
                    notes: arrayUnion(replacement),
                    updated_at: serverTimestamp(),
                });
            } else {
                await updateDoc(docRef, {
                    fileName: file.name,
                    fileType: getFileFormat(file.name),
                    fileSize: formatFileSize(file.size),
                    fileUrl,
                    storagePath,
                    updated_at: serverTimestamp(),
                });
            }

            if (target.storagePath) {
                await deleteObject(
                    storageRef(storage, target.storagePath)
                ).catch(() => {});
            }
            toast.success("Note replaced.");
        } catch (err) {
            console.error("Failed to replace note:", err);
            toast.error("Could not replace the note.");
        } finally {
            setBusyFileKey(null);
        }
    };

    const renderColumns = () => {
        if (isLoading) {
            return <p className="lectureNotesEmpty">Loading lecture notes...</p>;
        }
        if (!canQuery || !cohortId) {
            return (
                <p className="lectureNotesEmpty">
                    Open this room from an active cohort to see lecture notes.
                </p>
            );
        }
        if (!lectures.length) {
            return (
                <p className="lectureNotesEmpty">
                    {isTutorMode
                        ? "No lecture notes yet. Use “Upload Notes” to share your first file."
                        : "No lecture notes have been shared yet."}
                </p>
            );
        }

        return (
            <div className="lectureNotesColumns">
                {lectures.map((lecture, idx) => (
                    <div key={lecture.lectureNumber} className="lectureNotesColumn">
                        <h3 className="lectureNotesColumnTitle">
                            Lecture <span>{lecture.lectureNumber}</span>
                        </h3>
                        <div className="lectureNotesColumnBox">
                            <h4
                                className={`lectureNotesTopic ${
                                    idx === 0 ? "lectureNotesTopicAccent" : ""
                                }`}
                            >
                                {lecture.subjectName || "Lecture Notes"}
                                <span className="lectureNotesTopicDot">.</span>
                            </h4>
                            {lecture.files.length ? (
                                <ul className="lectureNotesResourceList">
                                    {lecture.files.map((file) => {
                                        const isBusy = busyFileKey === file.key;
                                        return (
                                            <li
                                                key={file.key}
                                                className="lectureNotesResourceItem"
                                            >
                                                <div className="lectureNoteResourcesItemFirst">
                                                    <p className="lectureNotesResourceLabel">
                                                        <span className="spanPapper">
                                                            📄
                                                        </span>{" "}
                                                        {file.title}
                                                        {file.fileType
                                                            ? ` - ${file.fileType}`
                                                            : ""}
                                                        {file.fileSize
                                                            ? ` - ${file.fileSize}`
                                                            : ""}
                                                    </p>
                                                </div>
                                                <div className="lectureNotesResourceActions">
                                                    {isTutorMode && (
                                                        <div className="notesActionB">
                                                            <button
                                                                type="button"
                                                                className="lectureNotesActionBtn"
                                                                onClick={() =>
                                                                    startReplace(file)
                                                                }
                                                                disabled={isBusy}
                                                            >
                                                                {isBusy
                                                                    ? "..."
                                                                    : "Replace"}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="lectureNotesActionBtn"
                                                                onClick={() =>
                                                                    handleDeleteFile(
                                                                        file
                                                                    )
                                                                }
                                                                disabled={isBusy}
                                                            >
                                                                Delete
                                                            </button>
                                                        </div>
                                                    )}
                                                    {file.fileUrl ? (
                                                        <>
                                                            <a
                                                                className="lectureNotesActionBtn"
                                                                href={file.fileUrl}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                            >
                                                                View
                                                            </a>
                                                            <a
                                                                className="lectureNotesActionBtn"
                                                                href={file.fileUrl}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                download={file.fileName}
                                                            >
                                                                Download
                                                            </a>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="lectureNotesActionBtn"
                                                                disabled
                                                            >
                                                                View
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="lectureNotesActionBtn"
                                                                disabled
                                                            >
                                                                Download
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <p className="lectureNotesNoFiles">
                                    No files uploaded yet.
                                </p>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="boardRoomSectionContent lectureNotesSection">
            <Toaster position="bottom-center" />
            <h2>
                Lecture Notes<span>.</span>
            </h2>
            <p>
                Everything your Tutor shares after each lecture. Slides, notes, and
                diagrams — organised by session.
            </p>

            <input
                ref={replaceInputRef}
                type="file"
                className="lectureNotesHiddenInput"
                onChange={handleReplaceFileChange}
                aria-hidden
                tabIndex={-1}
            />

            <div className="lectureNotesPanel">
                {isTutorMode && (
                    <div className="uploadNotesButton">
                        <button
                            type="button"
                            className="plusButton"
                            onClick={() => setDialogOpen(true)}
                            disabled={!canQuery || !cohortId}
                        >
                            + Upload Notes
                        </button>
                    </div>
                )}
                {renderColumns()}
            </div>

            {dialogOpen && (
                <UploadNotesDialog
                    existingLectureNumbers={lectures.map((l) => l.lectureNumber)}
                    onClose={() => setDialogOpen(false)}
                    onUpload={uploadNoteFile}
                />
            )}
        </div>
    );
}

function UploadNotesDialog({ existingLectureNumbers, onClose, onUpload }) {
    const fileInputRef = useRef(null);
    const [title, setTitle] = useState("");
    const [lectureNumber, setLectureNumber] = useState("");
    const [file, setFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);

    const trimmedNumber = lectureNumber.trim();
    const matchesExisting =
        trimmedNumber !== "" &&
        existingLectureNumbers.includes(String(trimmedNumber));

    const canUpload =
        title.trim() !== "" && trimmedNumber !== "" && !!file && !isUploading;

    const onFileChange = (e) => {
        const picked = e.target.files?.[0];
        if (picked) setFile(picked);
    };

    const handleSubmit = async () => {
        if (!canUpload) return;
        setIsUploading(true);
        try {
            const ok = await onUpload({
                title,
                lectureNumber: trimmedNumber,
                file,
            });
            if (ok) {
                toast.success(
                    matchesExisting
                        ? `Note added to Lecture ${trimmedNumber}.`
                        : `Lecture ${trimmedNumber} created with your note.`
                );
                onClose();
            }
        } catch (err) {
            console.error("Failed to upload note:", err);
            toast.error("Could not upload the note. Please try again.");
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div
            className="boardRoomAnnouncementDialogOverlay"
            onClick={() => {
                if (!isUploading) onClose();
            }}
            role="presentation"
        >
            <div
                className="boardRoomAnnouncementDialog lectureNotesDialog"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="lecture-notes-dialog-title"
            >
                <button
                    type="button"
                    className="boardRoomAnnouncementDialogClose"
                    onClick={onClose}
                    aria-label="Close dialog"
                    disabled={isUploading}
                >
                    ×
                </button>

                <h4
                    id="lecture-notes-dialog-title"
                    className="boardRoomAnnouncementDialogTitle"
                >
                    Upload Notes<span>.</span>
                </h4>

                <label className="boardRoomAnnouncementDialogField">
                    <span>File Title.</span>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="...."
                    />
                </label>

                <label className="boardRoomAnnouncementDialogField">
                    <span>Specify The Lecture Number for Uploaded File(s)</span>
                    <input
                        type="text"
                        value={lectureNumber}
                        onChange={(e) => setLectureNumber(e.target.value)}
                        placeholder="...."
                    />
                    {trimmedNumber !== "" && (
                        <span className="lectureNotesDialogHint">
                            {matchesExisting
                                ? `✓ Will be added to existing Lecture ${trimmedNumber}.`
                                : `A new Lecture ${trimmedNumber} group will be created.`}
                        </span>
                    )}
                </label>

                <div className="boardRoomAnnouncementDialogField">
                    <span>Upload Notes File</span>
                    <input
                        ref={fileInputRef}
                        type="file"
                        className="lectureNotesHiddenInput"
                        onChange={onFileChange}
                        aria-hidden
                        tabIndex={-1}
                    />
                    <button
                        type="button"
                        className="lectureNotesDialogFilePicker"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        {file ? (
                            <span className="lectureNotesDialogFileName">
                                📄 {file.name} · {formatFileSize(file.size)}
                            </span>
                        ) : (
                            <span className="lectureNotesDialogFilePlaceholder">
                                <img src={fileIcon} alt="" />
                            </span>
                        )}
                    </button>
                </div>

                <button
                    type="button"
                    className="boardRoomAnnouncementDialogSubmit"
                    onClick={handleSubmit}
                    disabled={!canUpload}
                >
                    {isUploading ? "Uploading..." : "Upload"}
                </button>
            </div>
        </div>
    );
}
