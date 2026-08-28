import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaRegThumbsUp } from "react-icons/fa";
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
} from "firebase/firestore";
import {
    getDownloadURL,
    ref as storageRef,
    uploadBytes,
} from "firebase/storage";
import toast, { Toaster } from "react-hot-toast";
import { auth, firestore, storage } from "../../../firebase";
import "./boardRoomSections.css";
import waves from "../../tutorAssets/waves.png";
import pin from "../../tutorAssets/pin.svg";
import { useBoardRoomContext } from "../boardRoomPaths";
import cloudIcon from "../../tutorAssets/cloud.png";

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

const BOARD_ROOM_TABS = [
    { id: "announcements", label: "Announcements" },
    { id: "discussion", label: "Discussion" },
    { id: "pinned-resources", label: "Pinned Resources" },
];

const TUTOR_PROFILE = {
    name: "Hasan Khalid",
    avatar:
        "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=160&q=60",
};

const STUDENT_DEFAULT_AVATAR =
    "https://images.unsplash.com/photo-1507591064344-4c6ce005b128?auto=format&fit=crop&w=100&q=60";

function formatAnnouncementDate(date = new Date()) {
    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ];
    const day = date.getDate();
    const suffix =
        day % 10 === 1 && day !== 11
            ? "st"
            : day % 10 === 2 && day !== 12
              ? "nd"
              : day % 10 === 3 && day !== 13
                ? "rd"
                : "th";

    return `${months[date.getMonth()]} ${day}${suffix} ${date.getFullYear()}`;
}

function getAnnouncementDate(createdAt) {
    if (createdAt?.toDate) {
        return formatAnnouncementDate(createdAt.toDate());
    }

    return formatAnnouncementDate();
}

function formatShortPinnedDate(date = new Date()) {
    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ];
    const day = date.getDate();
    const suffix =
        day % 10 === 1 && day !== 11
            ? "st"
            : day % 10 === 2 && day !== 12
              ? "nd"
              : day % 10 === 3 && day !== 13
                ? "rd"
                : "th";
    return `${months[date.getMonth()]} ${day}${suffix}`;
}

function getPinnedDate(createdAt) {
    if (createdAt?.toDate) {
        return formatShortPinnedDate(createdAt.toDate());
    }
    return formatShortPinnedDate();
}

function splitResourceTitle(title) {
    const safe = (title || "").trim();
    if (!safe) {
        return { start: "", accent: "", end: "" };
    }
    const words = safe.split(/\s+/);
    if (words.length === 1) {
        return { start: "", accent: words[0], end: "" };
    }
    if (words.length === 2) {
        return { start: words[0], accent: words[1], end: "" };
    }
    return {
        start: words[0],
        accent: words[1],
        end: words.slice(2).join(" "),
    };
}

function AnnouncementDialog({
    isOpen,
    isEditing,
    title,
    message,
    onTitleChange,
    onMessageChange,
    onClose,
    onSubmit,
    isSubmitting = false,
    submitError = "",
}) {
    if (!isOpen) return null;

    const canSubmit = title.trim() && message.trim() && !isSubmitting;

    return (
        <div
            className="boardRoomAnnouncementDialogOverlay"
            onClick={() => {
                if (!isSubmitting) onClose();
            }}
            role="presentation"
        >
            <div
                className="boardRoomAnnouncementDialog"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="announcement-dialog-title"
            >
                <button
                    type="button"
                    className="boardRoomAnnouncementDialogClose"
                    onClick={onClose}
                    aria-label="Close dialog"
                >
                    ×
                </button>

                <h4 id="announcement-dialog-title" className="boardRoomAnnouncementDialogTitle">
                    {isEditing ? "Edit Announcement" : "Create Announcement"}
                    <span>.</span>
                </h4>

                <label className="boardRoomAnnouncementDialogField">
                    <span>Announcement Title.</span>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => onTitleChange(e.target.value)}
                        placeholder="Enter announcement title"
                    />
                </label>

                <label className="boardRoomAnnouncementDialogField">
                    <span>Announcement Message.</span>
                    <textarea
                        value={message}
                        onChange={(e) => onMessageChange(e.target.value)}
                        placeholder="Write your announcement message"
                        rows={5}
                    />
                </label>

                {submitError && (
                    <p className="boardRoomAnnouncementDialogError">
                        {submitError}
                    </p>
                )}

                <button
                    type="button"
                    className="boardRoomAnnouncementDialogSubmit"
                    onClick={(e) => {
                        e.preventDefault();
                        onSubmit();
                    }}
                    disabled={!canSubmit}
                >
                    {isSubmitting
                        ? isEditing
                            ? "Saving..."
                            : "Posting..."
                        : isEditing
                          ? "Save Announcement"
                          : "Post Announcement"}
                </button>
            </div>
        </div>
    );
}

function ResourceDialog({
    isOpen,
    title,
    message,
    linkUrl,
    file,
    onTitleChange,
    onMessageChange,
    onLinkChange,
    onFileChange,
    onClose,
    onSubmit,
    isSubmitting = false,
    submitError = "",
}) {
    if (!isOpen) return null;

    const canSubmit =
        title.trim() && (file || linkUrl.trim()) && !isSubmitting;

    return (
        <div
            className="boardRoomAnnouncementDialogOverlay"
            onClick={() => {
                if (!isSubmitting) onClose();
            }}
            role="presentation"
        >
            <div
                className="boardRoomAnnouncementDialog"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="resource-dialog-title"
            >
                <button
                    type="button"
                    className="boardRoomAnnouncementDialogClose"
                    onClick={onClose}
                    aria-label="Close dialog"
                >
                    ×
                </button>

                <h4 id="resource-dialog-title" className="boardRoomAnnouncementDialogTitle">
                    Pin To Cohort<span>.</span>
                </h4>

                <label className="boardRoomAnnouncementDialogField">
                    <span>Resource Title.</span>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => onTitleChange(e.target.value)}
                        placeholder="Enter resource title"
                    />
                </label>

                <label className="boardRoomAnnouncementDialogField">
                    <span>Pin Message.</span>
                    <textarea
                        value={message}
                        onChange={(e) => onMessageChange(e.target.value)}
                        placeholder="Add a short description for this resource"
                        rows={4}
                    />
                </label>

                <div className="boardRoomResourceUploadBox">
                    <p>
                        Upload File or Paste Link
                    </p>
                    <label className="boardRoomResourceUploadFile">
                        <input
                            type="file"
                            onChange={(e) =>
                                onFileChange(e.target.files?.[0] || null)
                            }
                        />
                        <span>{file ? file.name : <><img src={cloudIcon} alt="" /></>}</span>
                    </label>
                    <span className="boardRoomResourceUploadOr">or</span>
                    <input
                        className="boardRoomResourceUploadLink"
                        type="url"
                        value={linkUrl}
                        onChange={(e) => onLinkChange(e.target.value)}
                        placeholder="Paste a link (https://...)"
                    />
                </div>

                {submitError && (
                    <p className="boardRoomAnnouncementDialogError">
                        {submitError}
                    </p>
                )}

                <button
                    type="button"
                    className="boardRoomAnnouncementDialogSubmit"
                    onClick={(e) => {
                        e.preventDefault();
                        onSubmit();
                    }}
                    disabled={!canSubmit}
                >
                    {isSubmitting ? "Saving..." : "Pin To Cohort"}
                </button>
            </div>
        </div>
    );
}

function ConfirmDialog({
    isOpen,
    title,
    message,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    onConfirm,
    onCancel,
    isBusy = false,
}) {
    if (!isOpen) return null;

    return (
        <div
            className="boardRoomAnnouncementDialogOverlay"
            onClick={() => {
                if (!isBusy) onCancel();
            }}
            role="presentation"
        >
            <div
                className="boardRoomAnnouncementDialog boardRoomConfirmDialog"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
            >
                <h4 className="boardRoomAnnouncementDialogTitle">
                    {title}<span>.</span>
                </h4>
                <p className="boardRoomConfirmDialogMessage">{message}</p>
                <div className="boardRoomConfirmDialogActions">
                    <button
                        type="button"
                        className="boardRoomConfirmDialogCancel"
                        onClick={onCancel}
                        disabled={isBusy}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        className="boardRoomConfirmDialogConfirm"
                        onClick={onConfirm}
                        disabled={isBusy}
                    >
                        {isBusy ? "Working..." : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function BoardRoomSection() {
    const [activeTopTab, setActiveTopTab] = useState("announcements");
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

    const canPersistAnnouncement = Boolean(
        resolvedTutorId &&
            subjectIdParam &&
            resolvedSubcollection
    );

    // Student identification (used when isTutorMode === false)
    const studentIdParam = searchParams.get("studentId");
    const resolvedStudentId =
        studentIdParam ||
        auth.currentUser?.uid ||
        localStorage.getItem("uid") ||
        localStorage.getItem("userId") ||
        "";
    const [studentProfile, setStudentProfile] = useState({
        name: "",
        avatar: "",
    });

    const [announcements, setAnnouncements] = useState([]);
    const [resolvedCohortId, setResolvedCohortId] = useState(cohortIdParam || "");
    const [isLoadingAnnouncements, setIsLoadingAnnouncements] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formTitle, setFormTitle] = useState("");
    const [formMessage, setFormMessage] = useState("");
    const [isPostingAnnouncement, setIsPostingAnnouncement] = useState(false);
    const [submitError, setSubmitError] = useState("");

    // Discussion
    const [discussionMessages, setDiscussionMessages] = useState([]);
    const [isLoadingDiscussion, setIsLoadingDiscussion] = useState(false);
    const [discussionInput, setDiscussionInput] = useState("");
    const [isPostingDiscussion, setIsPostingDiscussion] = useState(false);
    const [deletingMessageId, setDeletingMessageId] = useState(null);
    const [pendingMessageDelete, setPendingMessageDelete] = useState(null);

    // Resources
    const [resources, setResources] = useState([]);
    const [isLoadingResources, setIsLoadingResources] = useState(false);
    const [isResourceDialogOpen, setIsResourceDialogOpen] = useState(false);
    const [resourceTitle, setResourceTitle] = useState("");
    const [resourceMessage, setResourceMessage] = useState("");
    const [resourceLink, setResourceLink] = useState("");
    const [resourceFile, setResourceFile] = useState(null);
    const [resourceError, setResourceError] = useState("");
    const [isSavingResource, setIsSavingResource] = useState(false);
    const [busyResourceId, setBusyResourceId] = useState(null);
    const [pendingResourceDelete, setPendingResourceDelete] = useState(null);

    const isEditing = editingId !== null;

    const getAnnouncementsRef = () => {
        const cohortId = resolvedCohortId || cohortIdParam;
        if (!canPersistAnnouncement || !cohortId) return null;

        return collection(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            "announcements"
        );
    };

    const getActiveCohortRef = () => {
        if (!canPersistAnnouncement) return null;

        return collection(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort"
        );
    };

    const getCohortSubcollectionRef = (name) => {
        const cohortId = resolvedCohortId || cohortIdParam;
        if (!canPersistAnnouncement || !cohortId) return null;

        return collection(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            name
        );
    };

    const getCohortSubcollectionDocRef = (name, docId) => {
        const cohortId = resolvedCohortId || cohortIdParam;
        if (!canPersistAnnouncement || !cohortId || !docId) return null;

        return doc(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            name,
            docId
        );
    };

    useEffect(() => {
        if (cohortIdParam) {
            setResolvedCohortId(cohortIdParam);
        }
    }, [cohortIdParam]);

    // When cohortId is missing in the URL (e.g. legacy enrollment data),
    // resolve it from Firestore by finding the most recent cohortActivated
    // doc inside activeCohort. Pure read, safe for both tutor and student.
    useEffect(() => {
        if (cohortIdParam || resolvedCohortId) return undefined;
        if (!canPersistAnnouncement) return undefined;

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
                    const tFromActivate =
                        data.cohortActivateTime?.toMillis?.() ?? 0;
                    const tFromCreated =
                        data.created_at?.toMillis?.() ?? 0;
                    const t = Math.max(tFromActivate, tFromCreated);
                    if (t >= bestTime) {
                        bestTime = t;
                        bestId = d.id;
                    }
                });
                if (!cancelled && bestId) {
                    setResolvedCohortId(bestId);
                    // Persist to URL so tab switches keep it.
                    const nextParams = new URLSearchParams(searchParams);
                    nextParams.set("cohortId", bestId);
                    nextParams.set("activeCohortId", bestId);
                    setSearchParams(nextParams, { replace: true });
                }
            } catch (err) {
                console.error(
                    "Failed to auto-resolve active cohort id:",
                    err
                );
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [
        cohortIdParam,
        resolvedCohortId,
        canPersistAnnouncement,
        resolvedTutorId,
        resolvedSubcollection,
        subjectIdParam,
    ]);

    // Load the student profile (name/avatar) for the discussion when this
    // user is signed in as a student, not a tutor.
    useEffect(() => {
        if (isTutorMode) return undefined;
        if (!resolvedStudentId) return undefined;

        let cancelled = false;
        (async () => {
            try {
                const snap = await getDoc(
                    doc(firestore, "users", resolvedStudentId)
                );
                if (cancelled || !snap.exists()) return;
                const data = snap.data() || {};
                const name =
                    data.fullName ||
                    data.name ||
                    data.displayName ||
                    auth.currentUser?.displayName ||
                    "";
                const avatar =
                    data.photoUrl ||
                    data.photoURL ||
                    data.avatar ||
                    auth.currentUser?.photoURL ||
                    "";
                setStudentProfile({ name, avatar });
            } catch (err) {
                console.error("Failed to load student profile:", err);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [isTutorMode, resolvedStudentId]);

    const writeCohortIdToUrl = (cohortId) => {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set("cohortId", cohortId);
        setSearchParams(nextParams, { replace: true });
    };

    const ensureActiveCohortId = async () => {
        if (resolvedCohortId || cohortIdParam) {
            return resolvedCohortId || cohortIdParam;
        }

        const activeCohortRef = getActiveCohortRef();
        if (!activeCohortRef) return "";

        const activeSnap = await getDocs(activeCohortRef);
        let latestId = "";
        let latestTime = -Infinity;

        activeSnap.forEach((activeDoc) => {
            const data = activeDoc.data();
            const createdAt = data.created_at?.toDate?.() || data.cohortActivateTime?.toDate?.();
            const time = createdAt ? createdAt.getTime() : 0;
            if (time >= latestTime) {
                latestTime = time;
                latestId = activeDoc.id;
            }
        });

        if (latestId) {
            setResolvedCohortId(latestId);
            writeCohortIdToUrl(latestId);
            return latestId;
        }

        // Only the tutor is allowed to create / activate a cohort.
        if (!isTutorMode) return "";

        const subjectRef = doc(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam
        );

        const newActiveCohortRef = await addDoc(activeCohortRef, {
            cohortActivated: true,
            cohortActivateTime: serverTimestamp(),
            nextMonthConfirmation: false,
            tutorUid: resolvedTutorId,
            subjectId: subjectIdParam,
            subcollection: resolvedSubcollection,
            created_at: serverTimestamp(),
            updated_at: serverTimestamp(),
        });

        await setDoc(
            subjectRef,
            {
                cohortActivated: true,
                cohortActivateTime: serverTimestamp(),
            },
            { merge: true }
        );

        setResolvedCohortId(newActiveCohortRef.id);
        writeCohortIdToUrl(newActiveCohortRef.id);
        return newActiveCohortRef.id;
    };

    useEffect(() => {
        const announcementsRef = getAnnouncementsRef();
        if (!announcementsRef) {
            setAnnouncements([]);
            setIsLoadingAnnouncements(false);
            return undefined;
        }

        setIsLoadingAnnouncements(true);
        const unsubscribe = onSnapshot(
            query(announcementsRef, orderBy("created_at", "desc")),
            (snap) => {
                setAnnouncements(
                    snap.docs.map((announcementDoc) => {
                        const data = announcementDoc.data();
                        return {
                            id: announcementDoc.id,
                            title: data.title || "",
                            message: data.message || "",
                            name: data.authorName || TUTOR_PROFILE.name,
                            date: getAnnouncementDate(data.created_at),
                            avatar: data.authorAvatar || TUTOR_PROFILE.avatar,
                        };
                    })
                );
                setIsLoadingAnnouncements(false);
            },
            (err) => {
                console.error("Failed to load announcements:", err);
                toast.error("Could not load announcements.");
                setAnnouncements([]);
                setIsLoadingAnnouncements(false);
            }
        );

        return () => unsubscribe();
    }, [
        canPersistAnnouncement,
        resolvedTutorId,
        resolvedSubcollection,
        subjectIdParam,
        cohortIdParam,
        resolvedCohortId,
    ]);

    useEffect(() => {
        const ref = getCohortSubcollectionRef("cohortDiscussion");
        if (!ref) {
            setDiscussionMessages([]);
            setIsLoadingDiscussion(false);
            return undefined;
        }

    setIsLoadingDiscussion(true);
        const unsubscribe = onSnapshot(
            query(ref, orderBy("created_at", "desc")),
            (snap) => {
                setDiscussionMessages(
                    snap.docs.map((messageDoc) => {
                        const data = messageDoc.data();
                        return {
                            id: messageDoc.id,
                            message: data.message || "",
                            authorUid: data.authorUid || "",
                            authorName: data.authorName || "Cohort Member",
                            authorRole: data.authorRole || "student",
                            authorBadge: data.authorBadge || "",
                            authorAvatar:
                                data.authorAvatar || STUDENT_DEFAULT_AVATAR,
                            likes:
                                typeof data.likes === "number"
                                    ? data.likes
                                    : 0,
                            date: getAnnouncementDate(data.created_at),
                        };
                    })
                );
                setIsLoadingDiscussion(false);
            },
            (err) => {
                console.error("Failed to load cohort discussion:", err);
                toast.error("Could not load the discussion.");
                setDiscussionMessages([]);
                setIsLoadingDiscussion(false);
            }
        );

        return () => unsubscribe();
    }, [
        canPersistAnnouncement,
        resolvedTutorId,
        resolvedSubcollection,
        subjectIdParam,
        cohortIdParam,
        resolvedCohortId,
    ]);

    useEffect(() => {
        const ref = getCohortSubcollectionRef("cohortResources");
        if (!ref) {
            setResources([]);
            setIsLoadingResources(false);
            return undefined;
        }

        setIsLoadingResources(true);
        const unsubscribe = onSnapshot(
            query(ref, orderBy("created_at", "desc")),
            (snap) => {
                setResources(
                    snap.docs.map((resourceDoc) => {
                        const data = resourceDoc.data();
                        return {
                            id: resourceDoc.id,
                            title: data.title || "",
                            message: data.message || "",
                            linkUrl: data.linkUrl || "",
                            fileUrl: data.fileUrl || "",
                            fileName: data.fileName || "",
                            pinnedBy: data.authorName || TUTOR_PROFILE.name,
                            pinnedDate: getPinnedDate(data.created_at),
                            pinned: data.pinned !== false,
                        };
                    })
                );
                setIsLoadingResources(false);
            },
            (err) => {
                console.error("Failed to load resources:", err);
                toast.error("Could not load the pinned resources.");
                setResources([]);
                setIsLoadingResources(false);
            }
        );

        return () => unsubscribe();
    }, [
        canPersistAnnouncement,
        resolvedTutorId,
        resolvedSubcollection,
        subjectIdParam,
        cohortIdParam,
        resolvedCohortId,
    ]);

    const openCreateDialog = () => {
        setEditingId(null);
        setFormTitle("");
        setFormMessage("");
        setSubmitError("");
        setIsDialogOpen(true);
    };

    const openEditDialog = (item) => {
        setEditingId(item.id);
        setFormTitle(item.title);
        setFormMessage(item.message);
        setSubmitError("");
        setIsDialogOpen(true);
    };

    const closeDialog = () => {
        setIsDialogOpen(false);
        setEditingId(null);
        setFormTitle("");
        setFormMessage("");
        setSubmitError("");
    };

    const handleSubmitAnnouncement = async () => {
        const trimmedTitle = formTitle.trim();
        const trimmedMessage = formMessage.trim();
        if (!trimmedTitle || !trimmedMessage) return;
        if (isPostingAnnouncement) return;
        setSubmitError("");

        if (isEditing) {
            setAnnouncements((prev) =>
                prev.map((item) =>
                    item.id === editingId
                        ? { ...item, title: trimmedTitle, message: trimmedMessage }
                        : item,
                ),
            );
            closeDialog();
            return;
        }

        if (!canPersistAnnouncement) {
            setSubmitError("Open this board room from an active cohort before posting.");
            return;
        }

        setIsPostingAnnouncement(true);
        try {
            const activeCohortId = await ensureActiveCohortId();
            if (!activeCohortId) {
                throw new Error("Missing active cohort id.");
            }

            const announcementsRef = collection(
                firestore,
                "tutorAccounts",
                resolvedTutorId,
                resolvedSubcollection,
                subjectIdParam,
                "activeCohort",
                activeCohortId,
                "announcements"
            );

            await addDoc(announcementsRef, {
                title: trimmedTitle,
                message: trimmedMessage,
                authorName: TUTOR_PROFILE.name,
                authorAvatar: TUTOR_PROFILE.avatar,
                tutorUid: resolvedTutorId,
                subjectId: subjectIdParam,
                subcollection: resolvedSubcollection,
                cohortId: activeCohortId,
                created_at: serverTimestamp(),
                updated_at: serverTimestamp(),
            });

            // onSnapshot listener will populate the new announcement.
            toast.success("Announcement posted.");
            closeDialog();
        } catch (err) {
            console.error("Failed to post announcement:", err);
            setSubmitError("Could not post the announcement. Please try again.");
            toast.error("Could not post the announcement.");
        } finally {
            setIsPostingAnnouncement(false);
        }
    };

    const handleDeleteAnnouncement = (id) => {
        setAnnouncements((prev) => prev.filter((item) => item.id !== id));
        if (editingId === id) {
            closeDialog();
        }
    };

    const handlePostDiscussion = async () => {
        const trimmed = discussionInput.trim();
        if (!trimmed || isPostingDiscussion) return;

        if (!canPersistAnnouncement) {
            toast.error("Open this board room from an active cohort first.");
            return;
        }

        setIsPostingDiscussion(true);
        try {
            const activeCohortId = await ensureActiveCohortId();
            if (!activeCohortId) {
                throw new Error("Missing active cohort id.");
            }

            const ref = collection(
                firestore,
                "tutorAccounts",
                resolvedTutorId,
                resolvedSubcollection,
                subjectIdParam,
                "activeCohort",
                activeCohortId,
                "cohortDiscussion"
            );

            const isTutor = isTutorMode;
            const currentUid = isTutor
                ? resolvedTutorId || auth.currentUser?.uid || ""
                : resolvedStudentId || auth.currentUser?.uid || "";

            const authorName = isTutor
                ? TUTOR_PROFILE.name
                : studentProfile.name ||
                  auth.currentUser?.displayName ||
                  "Cohort Student";
            const authorAvatar = isTutor
                ? TUTOR_PROFILE.avatar
                : studentProfile.avatar ||
                  auth.currentUser?.photoURL ||
                  STUDENT_DEFAULT_AVATAR;

            await addDoc(ref, {
                message: trimmed,
                authorUid: currentUid,
                authorName,
                authorAvatar,
                authorRole: isTutor ? "tutor" : "student",
                authorBadge: isTutor ? "Tutor" : "",
                likes: 0,
                tutorUid: resolvedTutorId,
                studentId: isTutor ? "" : currentUid,
                subjectId: subjectIdParam,
                subcollection: resolvedSubcollection,
                cohortId: activeCohortId,
                created_at: serverTimestamp(),
                updated_at: serverTimestamp(),
            });

            // onSnapshot listener will populate the new message.
            setDiscussionInput("");
        } catch (err) {
            console.error("Failed to post message:", err);
            toast.error("Could not post your message. Please try again.");
        } finally {
            setIsPostingDiscussion(false);
        }
    };

    const requestDeleteDiscussion = (message) => {
        setPendingMessageDelete(message);
    };

    const cancelDeleteDiscussion = () => {
        if (deletingMessageId) return;
        setPendingMessageDelete(null);
    };

    const confirmDeleteDiscussion = async () => {
        if (!pendingMessageDelete) return;
        const target = pendingMessageDelete;

        setDeletingMessageId(target.id);
        try {
            const ref = getCohortSubcollectionDocRef(
                "cohortDiscussion",
                target.id
            );
            if (!ref) {
                throw new Error("Missing cohort context for delete.");
            }
            await deleteDoc(ref);
            setDiscussionMessages((prev) =>
                prev.filter((m) => m.id !== target.id)
            );
            setPendingMessageDelete(null);
            toast.success("Message deleted.");
        } catch (err) {
            console.error("Failed to delete message:", err);
            toast.error("Could not delete this message.");
        } finally {
            setDeletingMessageId(null);
        }
    };

    const canDeleteMessage = (message) => {
        if (isTutorMode) return true;
        const currentUid = resolvedStudentId || auth.currentUser?.uid;
        return Boolean(currentUid && message.authorUid === currentUid);
    };

    const openResourceDialog = () => {
        setResourceTitle("");
        setResourceMessage("");
        setResourceLink("");
        setResourceFile(null);
        setResourceError("");
        setIsResourceDialogOpen(true);
    };

    const closeResourceDialog = () => {
        if (isSavingResource) return;
        setIsResourceDialogOpen(false);
        setResourceTitle("");
        setResourceMessage("");
        setResourceLink("");
        setResourceFile(null);
        setResourceError("");
    };

    const handleSaveResource = async () => {
        const trimmedTitle = resourceTitle.trim();
        const trimmedMessage = resourceMessage.trim();
        const trimmedLink = resourceLink.trim();

        if (!trimmedTitle) return;
        if (!resourceFile && !trimmedLink) {
            setResourceError("Upload a file or paste a link before saving.");
            return;
        }
        if (isSavingResource) return;

        if (!canPersistAnnouncement) {
            setResourceError(
                "Open this board room from an active cohort before pinning."
            );
            return;
        }

        setResourceError("");
        setIsSavingResource(true);

        try {
            const activeCohortId = await ensureActiveCohortId();
            if (!activeCohortId) {
                throw new Error("Missing active cohort id.");
            }

            let fileUrl = "";
            let fileName = "";
            if (resourceFile) {
                const safeName = resourceFile.name.replace(
                    /[^a-z0-9_.\-]+/gi,
                    "_"
                );
                const storagePath = `cohortResources/${resolvedTutorId}/${subjectIdParam}/${activeCohortId}/${Date.now()}-${safeName}`;
                const fileRef = storageRef(storage, storagePath);
                await uploadBytes(fileRef, resourceFile);
                fileUrl = await getDownloadURL(fileRef);
                fileName = resourceFile.name;
            }

            const ref = collection(
                firestore,
                "tutorAccounts",
                resolvedTutorId,
                resolvedSubcollection,
                subjectIdParam,
                "activeCohort",
                activeCohortId,
                "cohortResources"
            );

            await addDoc(ref, {
                title: trimmedTitle,
                message: trimmedMessage,
                linkUrl: trimmedLink,
                fileUrl,
                fileName,
                pinned: true,
                authorUid: resolvedTutorId,
                authorName: TUTOR_PROFILE.name,
                authorAvatar: TUTOR_PROFILE.avatar,
                tutorUid: resolvedTutorId,
                subjectId: subjectIdParam,
                subcollection: resolvedSubcollection,
                cohortId: activeCohortId,
                created_at: serverTimestamp(),
                updated_at: serverTimestamp(),
            });

            // onSnapshot listener will populate the new resource.
            toast.success("Resource pinned.");
            setIsResourceDialogOpen(false);
            setResourceTitle("");
            setResourceMessage("");
            setResourceLink("");
            setResourceFile(null);
        } catch (err) {
            console.error("Failed to save resource:", err);
            setResourceError(
                "Could not save the resource. Please try again."
            );
            toast.error("Could not save the resource.");
        } finally {
            setIsSavingResource(false);
        }
    };

    const handleToggleResourcePinned = async (resource) => {
        if (busyResourceId) return;
        const ref = getCohortSubcollectionDocRef(
            "cohortResources",
            resource.id
        );
        if (!ref) {
            toast.error("Missing cohort context.");
            return;
        }

        setBusyResourceId(resource.id);
        try {
            const nextPinned = !resource.pinned;
            await updateDoc(ref, {
                pinned: nextPinned,
                updated_at: serverTimestamp(),
            });
            setResources((prev) =>
                prev.map((item) =>
                    item.id === resource.id
                        ? { ...item, pinned: nextPinned }
                        : item
                )
            );
            toast.success(nextPinned ? "Resource pinned." : "Resource unpinned.");
        } catch (err) {
            console.error("Failed to toggle resource pin:", err);
            toast.error("Could not update this resource.");
        } finally {
            setBusyResourceId(null);
        }
    };

    const requestDeleteResource = (resource) => {
        setPendingResourceDelete(resource);
    };

    const cancelDeleteResource = () => {
        if (busyResourceId === pendingResourceDelete?.id) return;
        setPendingResourceDelete(null);
    };

    const confirmDeleteResource = async () => {
        if (!pendingResourceDelete) return;
        const target = pendingResourceDelete;

        const ref = getCohortSubcollectionDocRef(
            "cohortResources",
            target.id
        );
        if (!ref) {
            toast.error("Missing cohort context.");
            return;
        }

        setBusyResourceId(target.id);
        try {
            await deleteDoc(ref);
            setResources((prev) => prev.filter((item) => item.id !== target.id));
            setPendingResourceDelete(null);
            toast.success("Resource deleted.");
        } catch (err) {
            console.error("Failed to delete resource:", err);
            toast.error("Could not delete this resource.");
        } finally {
            setBusyResourceId(null);
        }
    };

    return (
        <div className="boardRoomSectionContent">
            <Toaster position="bottom-center" />
            <h2>
                The Board Room<span>.</span>
            </h2>
            <p>
                Your cohort. Your tutor. One focused space for announcements, questions, and
                discussion.
            </p>

            <div className="boardRoomSectionTopTabs">
                {BOARD_ROOM_TABS.map((tab) => (
                    <button
                        key={tab.id}
                        className={activeTopTab === tab.id ? "activeTopTab" : ""}
                        onClick={() => setActiveTopTab(tab.id)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {activeTopTab === "announcements" && (
                <div className="boardRoomAnnouncementsWrapper">
                    <h3>
                        Tutor Announcements<span>.</span>
                        {isTutorMode && (
                            <button type="button" onClick={openCreateDialog}>
                                +Post Announcement
                            </button>
                        )}
                    </h3>
                    <div className="boardRoomAnnouncementList">
                        {isLoadingAnnouncements ? (
                            <p className="boardRoomAnnouncementsEmpty">
                                Loading announcements...
                            </p>
                        ) : announcements.length === 0 ? (
                            <p className="boardRoomAnnouncementsEmpty">
                                No announcements yet.
                            </p>
                        ) : (
                            announcements.map((item) => (
                                <div className="boardRoomAnnouncementCard" key={item.id}>
                                    <div className="boardRoomAnnouncementAuthor">
                                        <div className="bpoardRoomImg">
                                            <img src={waves} alt="" />
                                            <img src={item.avatar} alt={item.name} />
                                        </div>
                                        <p>{item.name}</p>
                                    </div>
                                    <div className="boardRoomAnnouncementBody">
                                        <div className="boardAnnouncementBodyHeader">
                                            <h4>{item.title}</h4>
                                            {isTutorMode && (
                                                <div className="boardAnnouncementBodyHeaderButtons">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditDialog(item)}
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteAnnouncement(item.id)}
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                        <p>{item.message}</p>
                                        <span>{item.date}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {isTutorMode && (
                <AnnouncementDialog
                    isOpen={isDialogOpen}
                    isEditing={isEditing}
                    title={formTitle}
                    message={formMessage}
                    onTitleChange={setFormTitle}
                    onMessageChange={setFormMessage}
                    onClose={closeDialog}
                    onSubmit={handleSubmitAnnouncement}
                    isSubmitting={isPostingAnnouncement}
                    submitError={submitError}
                />
            )}

            {activeTopTab === "discussion" && (
                <div className="boardRoomDiscussionWrapper">
                    <h3>
                        Cohort Discussion<span>.</span>
                    </h3>
                    <p>Ask questions. Share thoughts. Learn together. 15 specialists in the making.</p>

                    <div className="boardRoomDiscussionComposer">
                        <div className="boardRoomDiscussionComposerInput">
                            {isTutorMode ? (
                                <div className="discussionTutotInputMain">
                                    <div className="tutorInputImages">
                                        <img src={waves} alt="" />
                                        <img
                                            src={TUTOR_PROFILE.avatar}
                                            alt={TUTOR_PROFILE.name}
                                        />
                                    </div>
                                    <p>{TUTOR_PROFILE.name}.</p>
                                </div>
                            ) : (
                                <img
                                    src={
                                        studentProfile.avatar ||
                                        auth.currentUser?.photoURL ||
                                        STUDENT_DEFAULT_AVATAR
                                    }
                                    alt={studentProfile.name || "You"}
                                />
                            )}
                            <input
                                type="text"
                                placeholder={
                                    isTutorMode
                                        ? "Share something with your cohort..."
                                        : "Ask a question or share an insight..."
                                }
                                value={discussionInput}
                                onChange={(e) => setDiscussionInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        handlePostDiscussion();
                                    }
                                }}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handlePostDiscussion}
                            disabled={
                                !discussionInput.trim() || isPostingDiscussion
                            }
                        >
                            {isPostingDiscussion ? "Posting..." : "Post"}
                        </button>
                    </div>

                    {isLoadingDiscussion ? (
                        <p className="boardRoomAnnouncementsEmpty">
                            Loading discussion...
                        </p>
                    ) : discussionMessages.length === 0 ? (
                        <p className="boardRoomAnnouncementsEmpty">
                            No messages yet. Be the first to start the
                            conversation.
                        </p>
                    ) : (
                        discussionMessages.map((message) => {
                            const isTutorMessage =
                                message.authorRole === "tutor";
                            const cardClass = isTutorMessage
                                ? "boardRoomDiscussionCard boardRoomDiscussionCard--tutor"
                                : "boardRoomDiscussionCard";
                            const badge =
                                message.authorBadge ||
                                (isTutorMessage ? "Tutor" : "Cohort Student");

                            return (
                                <div className={cardClass} key={message.id}>
                                    <div className="boardRoomDiscussionAvatar">
                                        <img
                                            src={
                                                message.authorAvatar ||
                                                STUDENT_DEFAULT_AVATAR
                                            }
                                            alt={message.authorName}
                                        />
                                    </div>
                                    <div className="boardRoomDiscussionBody">
                                        <div className="boardRoomMessagesTopMain">
                                            <p className="boardRoomDiscussionAuthorLine">
                                                {message.authorName} -
                                                <span>{badge} </span>
                                                {isTutorMessage
                                                    ? ""
                                                    : "Cohort Student"}
                                            </p>
                                            {canDeleteMessage(message) && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        requestDeleteDiscussion(
                                                            message
                                                        )
                                                    }
                                                    disabled={
                                                        deletingMessageId ===
                                                        message.id
                                                    }
                                                >
                                                    {deletingMessageId ===
                                                    message.id
                                                        ? "Deleting..."
                                                        : "Delete"}
                                                </button>
                                            )}
                                        </div>
                                        <p className="boardRoomDiscussionMessage">
                                            {message.message}
                                        </p>
                                        <div className="boardRoomDiscussionActions">
                                            <button type="button">Reply</button>
                                            <div className="boardRoomDiscussionLike">
                                                <FaRegThumbsUp />
                                                <span>{message.likes || 0}</span>
                                            </div>
                                        </div>
                                        <p className="boardRoomDiscussionDate">
                                            {message.date}
                                        </p>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {activeTopTab === "pinned-resources" && (
                <div className="boardRoomPinnedWrapper">
                    <div className="boardRoomPinnedHeader">
                        <h3>
                            Pinned Resources<span>.</span>
                        </h3>
                        {isTutorMode && (
                            <button
                                type="button"
                                className="boardRoomPinToCohortBtn"
                                onClick={openResourceDialog}
                            >
                                +Pin to Cohort
                            </button>
                        )}
                    </div>
                    <p>Important links, documents, and reminders pinned by your Tutor.</p>

                    {isLoadingResources ? (
                        <p className="boardRoomAnnouncementsEmpty">
                            Loading resources...
                        </p>
                    ) : resources.length === 0 ? (
                        <p className="boardRoomAnnouncementsEmpty">
                            No resources pinned yet.
                        </p>
                    ) : (
                        <div className="boardRoomPinnedGrid">
                            {resources.map((resource) => {
                                const titleParts = splitResourceTitle(
                                    resource.title
                                );
                                const openUrl =
                                    resource.fileUrl || resource.linkUrl;
                                return (
                                    <div
                                        key={resource.id}
                                        className={`boardRoomPinnedCard ${
                                            resource.pinned
                                                ? ""
                                                : "boardRoomPinnedCard--unpinned"
                                        }`}
                                    >
                                        <p className="boardRoomPinnedIcon">
                                            <img src={pin} alt="" />
                                        </p>
                                        <h4>
                                            {titleParts.start}{" "}
                                            <span>{titleParts.accent}</span>{" "}
                                            {titleParts.end}
                                        </h4>
                                        {resource.message && (
                                            <p className="boardRoomPinnedDescription">
                                                {resource.message}
                                            </p>
                                        )}
                                        <p className="boardRoomPinnedMeta">
                                            Pinned by - {resource.pinnedBy}{" "}
                                            {resource.pinnedDate}
                                        </p>
                                        <div className="boardRoomPinnedActions">
                                            {openUrl ? (
                                                <a
                                                    href={openUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="boardRoomPinnedOpenLink"
                                                >
                                                    Open Resource
                                                </a>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled
                                                >
                                                    Open Resource
                                                </button>
                                            )}
                                            {isTutorMode && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="boardRoomPinnedUnpinBtn"
                                                        onClick={() =>
                                                            handleToggleResourcePinned(
                                                                resource
                                                            )
                                                        }
                                                        disabled={
                                                            busyResourceId ===
                                                            resource.id
                                                        }
                                                    >
                                                        {resource.pinned
                                                            ? "Unpin"
                                                            : "Pin"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="boardRoomPinnedDeleteBtn"
                                                        onClick={() =>
                                                            requestDeleteResource(
                                                                resource
                                                            )
                                                        }
                                                        disabled={
                                                            busyResourceId ===
                                                            resource.id
                                                        }
                                                    >
                                                        Delete
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {isTutorMode && (
                <ResourceDialog
                    isOpen={isResourceDialogOpen}
                    title={resourceTitle}
                    message={resourceMessage}
                    linkUrl={resourceLink}
                    file={resourceFile}
                    onTitleChange={setResourceTitle}
                    onMessageChange={setResourceMessage}
                    onLinkChange={setResourceLink}
                    onFileChange={setResourceFile}
                    onClose={closeResourceDialog}
                    onSubmit={handleSaveResource}
                    isSubmitting={isSavingResource}
                    submitError={resourceError}
                />
            )}

            <ConfirmDialog
                isOpen={Boolean(pendingMessageDelete)}
                title="Delete Message"
                message="This message will be removed from the cohort discussion."
                confirmLabel="Delete"
                cancelLabel="Cancel"
                onCancel={cancelDeleteDiscussion}
                onConfirm={confirmDeleteDiscussion}
                isBusy={Boolean(deletingMessageId)}
            />

            <ConfirmDialog
                isOpen={Boolean(pendingResourceDelete)}
                title="Delete Resource"
                message="This resource will be removed from the cohort permanently."
                confirmLabel="Delete"
                cancelLabel="Cancel"
                onCancel={cancelDeleteResource}
                onConfirm={confirmDeleteResource}
                isBusy={Boolean(busyResourceId && pendingResourceDelete && busyResourceId === pendingResourceDelete.id)}
            />
        </div>
    );
}
