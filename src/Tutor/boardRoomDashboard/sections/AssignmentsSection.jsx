import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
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
import "./boardRoomSections.css";
import cloud from "../../tutorAssets/cloud.png";
import tick from "../../tutorAssets/tick.png";
import { useBoardRoomContext } from "../boardRoomPaths";
import { auth, firestore, storage } from "../../../firebase";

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

const GRADE_SCALE = ["A+", "A", "A−", "B+", "B", "B−", "C+", "C", "F"];

const STUDENT_DEFAULT_AVATAR =
    "https://images.unsplash.com/photo-1507591064344-4c6ce005b128?auto=format&fit=crop&w=100&q=60";

const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];
const MONTH_NAMES = MONTHS;

function dateFromTimestamp(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") return value.toDate();
    if (value instanceof Date) return value;
    return null;
}
const toDateSafe = dateFromTimestamp;

function daySuffix(day) {
    if (day % 10 === 1 && day !== 11) return "st";
    if (day % 10 === 2 && day !== 12) return "nd";
    if (day % 10 === 3 && day !== 13) return "rd";
    return "th";
}
const ordinalSuffix = daySuffix;

function formatShortSubmitted(value) {
    const date = dateFromTimestamp(value);
    if (!date) return "";
    return `Submitted ${MONTH_NAMES[date.getMonth()]} ${date.getDate()}${daySuffix(
        date.getDate()
    )}`;
}

function formatFullSubmitted(value) {
    const date = dateFromTimestamp(value);
    if (!date) return "";
    const time = date
        .toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
        .toLowerCase()
        .replace(/\s/g, "");
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}${daySuffix(
        date.getDate()
    )} ${date.getFullYear()} · ${time}`;
}
const formatSubmittedFull = formatFullSubmitted;
const formatSubmittedShort = formatShortSubmitted;

function formatPostedDate(value) {
    const date = dateFromTimestamp(value);
    if (!date) return "";
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}${daySuffix(
        date.getDate()
    )} ${date.getFullYear()}`;
}

function formatFileSize(bytes) {
    if (!bytes && bytes !== 0) return "";
    const mb = bytes / (1024 * 1024);
    if (mb >= 0.1) return `${mb.toFixed(1)}MB`;
    const kb = bytes / 1024;
    return `${kb.toFixed(1)}KB`;
}

function mapAssignment(snap, index) {
    const data = snap.data() || {};
    const dueDate = data.dueDate || data.due || "";
    const dueTime = data.dueTime || "";
    const dueDetail =
        data.dueDetail ||
        data.dueDateDetail ||
        (dueDate ? `${dueDate}${dueTime ? ` - ${dueTime} UTC` : ""}` : "");
    return {
        id: snap.id,
        assignmentNum:
            data.assignmentNum ||
            data.number ||
            data.no ||
            `${index + 1}`,
        dueDate,
        dueTime,
        title: data.title || data.assignmentTitle || data.name || "",
        postedDate:
            data.postedDate ||
            data.posted ||
            formatPostedDate(data.created_at || data.createdAt),
        description: data.description || data.details || data.desc || "",
        submissionFormat:
            data.submissionFormat || data.format || data.submission || "",
        minLength:
            data.minLength || data.minimumLength || data.minimum || "",
        dueDetail,
        createdAtMillis:
            data.created_at?.toMillis?.() ??
            data.createdAt?.toMillis?.() ??
            0,
    };
}

function StudentAssignmentCard({
    assignment,
    studentId,
    getSubmissionDocRef,
    onSubmit,
    isSubmitting,
    onSubmissionLoaded,
}) {
    const fileInputRef = useRef(null);
    const [uploadedFile, setUploadedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [isImagePreview, setIsImagePreview] = useState(false);
    const [submission, setSubmission] = useState(null);
    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    useEffect(() => {
        const ref = getSubmissionDocRef(assignment.id, studentId);
        if (!ref) {
            setSubmission(null);
            onSubmissionLoaded?.(assignment.id, null);
            return undefined;
        }

        const unsubscribe = onSnapshot(
            ref,
            (snap) => {
                const data = snap.exists() ? snap.data() : null;
                setSubmission(data);
                onSubmissionLoaded?.(assignment.id, data);
            },
            (err) => {
                console.error("Failed to load submission:", err);
                setSubmission(null);
                onSubmissionLoaded?.(assignment.id, null);
            }
        );

        return () => unsubscribe();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [assignment.id, studentId]);

    const onFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const isImage = file.type.startsWith("image/");
        const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");

        if (!isImage && !isPdf) return;

        if (previewUrl) URL.revokeObjectURL(previewUrl);

        setUploadedFile(file);
        setIsImagePreview(isImage);
        setPreviewUrl(URL.createObjectURL(file));
    };

    const handleSubmit = async () => {
        if (!uploadedFile || isSubmitting) return;
        const ok = await onSubmit(assignment, uploadedFile, submission);
        if (ok) {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
            setUploadedFile(null);
            setIsEditing(false);
        }
    };

    const showUploadView = !submission || isEditing;
    const displayFileName = uploadedFile?.name || submission?.fileName || "";

    return (
        <article className="assignmentCard">
            <div className="assignmentCardHeader">
                <div className="assignmentDocIconWrap" aria-hidden>
                    📝
                </div>
                <p className="assignmentCardHeaderTitle">
                    Assignment {assignment.assignmentNum} - Due {assignment.dueDate}
                </p>
            </div>

            <div className="assignmentTitleBox">
                <p>
                    {assignment.title} - Posted {assignment.postedDate}
                </p>
            </div>

            <div className="assignmentDescriptionBox">
                <p>{assignment.description}</p>
            </div>

            <ul className="assignmentMetaList">
                <li>
                    <span className="assignmentMetaKey">Submission format:</span>{" "}
                    {assignment.submissionFormat}
                </li>
                <li>
                    <span className="assignmentMetaKey">Minimum length:</span>{" "}
                    {assignment.minLength}
                </li>
                <li>
                    <span className="assignmentMetaKey">Due Date:</span>{" "}
                    {assignment.dueDetail}
                </li>
            </ul>

            {showUploadView ? (
                <>
                    <input
                        ref={fileInputRef}
                        type="file"
                        className="assignmentFileInput"
                        accept="image/*,.pdf,application/pdf"
                        onChange={onFileChange}
                        aria-hidden
                        tabIndex={-1}
                    />
                    
                    <div className="uploadAssignMainButton">
                        <button
                            type="button"
                            className="assignmentUploadArea"
                            onClick={() => fileInputRef.current?.click()}
                            aria-label="Upload assignment file"
                        >
                            {previewUrl ? (
                                isImagePreview ? (
                                    <img
                                        src={previewUrl}
                                        alt=""
                                        className="assignmentUploadThumb"
                                    />
                                ) : (
                                    <object
                                        data={previewUrl}
                                        type="application/pdf"
                                        className="assignmentUploadThumbPdf"
                                        aria-label="PDF preview"
                                    >
                                        <span className="assignmentUploadPdfFallback">PDF</span>
                                    </object>
                                )
                            ) : (
                                <img src={cloud} alt="" />
                            )}
                        </button>
                    </div>

                    <div className="assignmentSubmitWrap">
                        <button
                            type="button"
                            className="assignmentSubmitBtn"
                            onClick={handleSubmit}
                            disabled={!uploadedFile || isSubmitting}
                        >
                            {isSubmitting
                                ? "Submitting..."
                                : submission
                                  ? "Update Assignment"
                                  : "Submit Assignment"}
                        </button>
                    </div>
                </>
            ) : (
                <div className="uploadAssignMainButton">
                    <div className="assignmentSubmittedRow">
                        <div className="assignmentSubmittedBox">
                            <p className="assignmentSubmittedLine">
                                Submitted ·{" "}
                                {formatSubmittedFull(
                                    submission.submittedAt || submission.updated_at
                                )}
                            </p>
                            <p className="assignmentSubmittedFile">
                                📄{displayFileName} · {submission.fileSize}
                            </p>
                        </div>
                        <img src={tick} alt="" className="assignmentSubmittedTick" />
                    </div>

                    {submission.status === "graded" ? (
                        <div className="assignmentGradeBox">
                            <div className="assignmentGradeRow">
                                <span className="assignmentGradeLabel">
                                    Grade<span>:</span>
                                </span>
                                <span className="assignmentGradeValue">
                                    {submission.grade || "—"}
                                </span>
                            </div>
                            <div className="assignmentFeedbackBlock">
                                <span className="assignmentGradeLabel">
                                    Tutor Feedback<span>:</span>
                                </span>
                                <p className="assignmentFeedbackText">
                                    {submission.feedback
                                        ? submission.feedback
                                        : "No feedback provided."}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <p className="assignmentAwaitingGrade">
                            ⏳ Awaiting grade &amp; feedback from your Tutor.
                        </p>
                    )}
                </div>
            )}
        </article>
    );
}

function GradingDialog({ submission, assignment, onClose, onSave, isSaving }) {
    const [grade, setGrade] = useState("");
    const [feedback, setFeedback] = useState("");

    useEffect(() => {
        setGrade(submission?.grade || "");
        setFeedback(submission?.feedback || "");
    }, [submission]);

    if (!submission) return null;

    const isGraded = submission.status === "graded";
    const canSubmit = Boolean(grade) && !isSaving;

    return (
        <div
            className="boardRoomAnnouncementDialogOverlay"
            onClick={() => {
                if (!isSaving) onClose();
            }}
            role="presentation"
        >
            <div
                className="boardRoomAnnouncementDialog gradingDialog"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="grading-dialog-title"
            >
                <button
                    type="button"
                    className="boardRoomAnnouncementDialogClose"
                    onClick={onClose}
                    aria-label="Close dialog"
                >
                    ×
                </button>

                <h4 id="grading-dialog-title" className="gradingDialogTitle">
                    Grading · Assignment {assignment?.assignmentNumber || "—"} ·{" "}
                    {assignment?.title || ""}
                    <span className="gradingDialogStudentLine">
                        Student:{" "}
                        <span className="gradingDialogStudentName">
                            {submission.studentName}
                        </span>
                        {submission.submittedFull
                            ? ` · Submitted ${submission.submittedFull}`
                            : ""}
                    </span>
                </h4>

                <div className="gradingDialogBody">
                    <div className="gradingDialogLeft">
                        <p className="gradingDialogLabel">
                            Student Submission<span>:</span>
                        </p>
                        <div className="gradingDialogSubmissionRow">
                            <div className="gradingDialogFileBox">
                                {submission.fileName || "No file uploaded"}
                                {submission.fileSize
                                    ? ` · ${submission.fileSize}`
                                    : ""}
                            </div>
                            {submission.fileUrl ? (
                                <a
                                    className="gradingDialogDownloadBtn"
                                    href={submission.fileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    Download
                                </a>
                            ) : (
                                <button
                                    type="button"
                                    className="gradingDialogDownloadBtn"
                                    disabled
                                >
                                    Download
                                </button>
                            )}
                        </div>

                        <p className="gradingDialogLabel">
                            Assignment Feedback<span>:</span>
                        </p>
                        <textarea
                            className="gradingDialogFeedback"
                            placeholder="...."
                            value={feedback}
                            onChange={(e) => setFeedback(e.target.value)}
                            rows={8}
                        />
                    </div>

                    <div className="gradingDialogRight">
                        <p className="gradingDialogGradeScale">
                            {GRADE_SCALE.join(" · ")}
                        </p>
                        <p className="gradingDialogLabel gradingDialogLabel--center">
                            Grade input<span>:</span>
                        </p>
                        <div className="gradingDialogGradeList">
                            {GRADE_SCALE.map((g) => (
                                <button
                                    key={g}
                                    type="button"
                                    className={`gradingDialogGradeOption ${grade === g ? "is-selected" : ""
                                        }`}
                                    onClick={() => setGrade(g)}
                                >
                                    {g}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    className="gradingDialogSubmitBtn"
                    onClick={() => onSave(grade, feedback)}
                    disabled={!canSubmit}
                >
                    {isSaving
                        ? "Saving..."
                        : isGraded
                          ? "Update Grade & Feedback"
                          : "Submit Grade & Feedback"}
                </button>
            </div>
        </div>
    );
}

function TutorAssignmentsView({
    assignments,
    isLoading,
    getSubmissionsRef,
    getStudentsRef,
    getSubmissionDocRef,
}) {
    const [openAssignmentId, setOpenAssignmentId] = useState(null);
    const [revealedStudentIds, setRevealedStudentIds] = useState([]);
    const [gradingStudent, setGradingStudent] = useState(null);
    const [submissions, setSubmissions] = useState([]);
    const [roster, setRoster] = useState([]);
    const [isSavingGrade, setIsSavingGrade] = useState(false);

    const openAssignment = useMemo(
        () => assignments.find((a) => a.id === openAssignmentId) || null,
        [assignments, openAssignmentId]
    );

    useEffect(() => {
        if (!openAssignmentId) {
            setSubmissions([]);
            return undefined;
        }
        const ref = getSubmissionsRef(openAssignmentId);
        if (!ref) {
            setSubmissions([]);
            return undefined;
        }

        const unsubscribe = onSnapshot(
            ref,
            (snap) => {
                const items = snap.docs.map((d) => {
                    const data = d.data() || {};
                    const submittedSource = data.submittedAt || data.created_at;
                    return {
                        id: d.id,
                        studentId: data.studentId || d.id,
                        studentName:
                            data.studentName || data.name || "Cohort Student",
                        name: data.studentName || data.name || "Cohort Student",
                        status: data.status === "graded" ? "graded" : "awaiting",
                        grade: data.grade || "",
                        feedback: data.feedback || "",
                        fileName: data.fileName || "",
                        fileSize: data.fileSize || "",
                        fileUrl: data.fileUrl || "",
                        submitted: formatSubmittedShort(submittedSource),
                        submittedFull: formatSubmittedFull(submittedSource),
                        submittedAtMs: submittedSource?.toMillis?.() ?? 0,
                    };
                });
                items.sort((a, b) => b.submittedAtMs - a.submittedAtMs);
                setSubmissions(items);
            },
            (err) => {
                console.error("Failed to load submissions:", err);
                toast.error("Could not load submissions.");
                setSubmissions([]);
            }
        );

        return () => unsubscribe();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openAssignmentId]);

    useEffect(() => {
        if (!openAssignmentId) return undefined;
        const ref = getStudentsRef();
        if (!ref) {
            setRoster([]);
            return undefined;
        }
        let cancelled = false;
        (async () => {
            try {
                const snap = await getDocs(ref);
                if (cancelled) return;
                setRoster(
                    snap.docs.map((d) => {
                        const data = d.data() || {};
                        return {
                            id: d.id,
                            name: data.name || data.email || "Cohort Student",
                        };
                    })
                );
            } catch (err) {
                console.error("Failed to load cohort roster:", err);
                setRoster([]);
            }
        })();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openAssignmentId]);

    const mergedStudents = useMemo(() => {
        const submissionById = new Map(submissions.map((s) => [s.studentId, s]));
        const merged = [];

        roster.forEach((member) => {
            const sub = submissionById.get(member.id);
            if (sub) {
                merged.push({
                    ...sub,
                    name: sub.name || sub.studentName || member.name,
                    studentName: sub.studentName || sub.name || member.name,
                });
                submissionById.delete(member.id);
            } else {
                merged.push({
                    id: member.id,
                    studentId: member.id,
                    name: member.name,
                    studentName: member.name,
                    status: "not-submitted",
                    submitted: null,
                    submittedFull: "",
                    fileName: "",
                    fileSize: "",
                    fileUrl: "",
                    grade: "",
                    feedback: "",
                });
            }
        });

        submissionById.forEach((sub) =>
            merged.push({
                ...sub,
                name: sub.name || sub.studentName || "Cohort Student",
                studentName: sub.studentName || sub.name || "Cohort Student",
            })
        );
        return merged;
    }, [roster, submissions]);

    const submittedCount = submissions.length;
    const totalCount = Math.max(mergedStudents.length, submittedCount);
    const submissionPercent = totalCount
        ? Math.round((submittedCount / totalCount) * 100)
        : 0;

    const toggleAssignment = (assignment) => {
        setOpenAssignmentId((prev) =>
            prev === assignment.id ? null : assignment.id
        );
        setRevealedStudentIds([]);
        setGradingStudent(null);
    };

    const handleStudentClick = (student) => {
        if (student.status === "not-submitted") return;
        setRevealedStudentIds((prev) =>
            prev.includes(student.id) ? prev : [...prev, student.id]
        );
    };

    const revealedStudents = mergedStudents.filter((s) =>
        revealedStudentIds.includes(s.id)
    );

    const handleSaveGrade = async (grade, feedback) => {
        if (!gradingStudent || !openAssignmentId || isSavingGrade) return;
        if (!grade) {
            toast.error("Select a grade first.");
            return;
        }
        const ref = getSubmissionDocRef(openAssignmentId, gradingStudent.studentId);
        if (!ref) {
            toast.error("Missing cohort context.");
            return;
        }
        setIsSavingGrade(true);
        try {
            await updateDoc(ref, {
                grade,
                feedback: (feedback || "").trim(),
                status: "graded",
                gradedAt: serverTimestamp(),
                updated_at: serverTimestamp(),
            });
            toast.success("Grade & feedback saved.");
            setGradingStudent(null);
        } catch (err) {
            console.error("Failed to save grade:", err);
            toast.error("Could not save the grade.");
        } finally {
            setIsSavingGrade(false);
        }
    };

    return (
        <div className="tutorAssignmentsBoard">
            {isLoading ? (
                <p className="boardRoomAnnouncementsEmpty">Loading assignments...</p>
            ) : assignments.length === 0 ? (
                <p className="boardRoomAnnouncementsEmpty">No assignments yet.</p>
            ) : (
                <div className="tutorAssignmentsRow">
                    <div className="tutorAssignmentCol">
                        {assignments.map((assignment) => {
                            const isOpen = openAssignmentId === assignment.id;
                            return (
                                <article
                                    key={assignment.id}
                                    className={`assignmentCard tutorAssignmentCard ${
                                        isOpen ? "is-open" : ""
                                    }`}
                                    onClick={() => toggleAssignment(assignment)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            toggleAssignment(assignment);
                                        }
                                    }}
                                >
                                    <div className="tutorAssignmentCardHeader">
                                        <span className="assignmentDocIconWrap" aria-hidden>
                                            
                                        </span>
                                        <p className="assignmentCardHeaderTitle">
                                            Assignment {assignment.assignmentNum} . Due{" "}
                                            {assignment.dueDate}
                                        </p>
                                        <span className="tutorAssignmentMenuBtn" aria-hidden>
                                            .
                                        </span>
                                    </div>

                                    <div className="assignmentTitleBox">
                                        <p>
                                            {assignment.title} . Posted {assignment.postedDate}
                                        </p>
                                    </div>

                                    <div className="assignmentDescriptionBox">
                                        <p>{assignment.description}</p>
                                    </div>

                                    <ul className="assignmentMetaList">
                                        <li>
                                            <span className="assignmentMetaKey">
                                                Submission format:
                                            </span>{" "}
                                            {assignment.submissionFormat}
                                        </li>
                                        <li>
                                            <span className="assignmentMetaKey">
                                                Minimum length:
                                            </span>{" "}
                                            {assignment.minLength}
                                        </li>
                                        <li>
                                            <span className="assignmentMetaKey">Due Date:</span>{" "}
                                            {assignment.dueDetail}
                                        </li>
                                    </ul>
                                </article>
                            );
                        })}
                    </div>

                    {openAssignment && (
                        <div className="tutorSubmissionsCol">
                            <h4 className="tutorColHeading">
                                Submissions received<span>:</span>
                            </h4>
                            <div className="tutorSubmissionsBox">
                                <div className="tutorSubmissionProgress">
                                    <div
                                        className="tutorSubmissionProgressFill"
                                        style={{ width: `${submissionPercent}%` }}
                                    />
                                    <span className="tutorSubmissionProgressLabel">
                                        {submissionPercent}%
                                    </span>
                                </div>
                                <p className="tutorSubmissionCount">
                                    <span>{submittedCount}</span> of {totalCount} students.
                                </p>

                                <ul className="tutorSubmissionList">
                                    {mergedStudents.map((student) => {
                                        const isNotSubmitted =
                                            student.status === "not-submitted";
                                        return (
                                            <li key={student.id}>
                                                <button
                                                    type="button"
                                                    className={`tutorSubmissionStudentBtn ${
                                                        revealedStudentIds.includes(student.id)
                                                            ? "is-active"
                                                            : ""
                                                    } ${isNotSubmitted ? "is-disabled" : ""}`}
                                                    onClick={() => handleStudentClick(student)}
                                                >
                                                    <span className="tutorStudentName">
                                                        {student.name}
                                                    </span>
                                                    {isNotSubmitted ? (
                                                        <span className="tutorStudentNotSubmitted">
                                                            {" "} . Not yet submitted
                                                        </span>
                                                    ) : (
                                                        <>
                                                            {" "} . {" "}
                                                            <span className="tutorStudentSubmitted">
                                                                {student.submitted}
                                                            </span>
                                                            {student.status === "graded" ? (
                                                                <>
                                                                    {" "} . {" "}
                                                                    <span className="tutorStudentGraded">
                                                                        Graded
                                                                    </span>{" "}
                                                                    .
                                                                    {" "}
                                                                    <span className="tutorStudentGrade">
                                                                        {student.grade}
                                                                    </span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    {" "}.{" "}
                                                                    <span className="tutorStudentAwaiting">
                                                                        Awaiting Grade
                                                                    </span>
                                                                </>
                                                            )}
                                                        </>
                                                    )}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        </div>
                    )}

                    {openAssignment && revealedStudents.length > 0 && (
                        <div className="tutorActionsCol">
                            <h4 className="tutorColHeading">
                                Actions<span>:</span>
                            </h4>
                            <div className="tutorActionsBox">
                                {revealedStudents.map((student) => (
                                    <button
                                        key={student.id}
                                        type="button"
                                        className="tutorActionBtn"
                                        onClick={() => setGradingStudent(student)}
                                    >
                                        {student.status === "graded" ? "View Grade" : "Grade"}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            <GradingDialog
                submission={gradingStudent}
                assignment={openAssignment || { assignmentNum: "", title: "" }}
                onClose={() => setGradingStudent(null)}
                onSave={handleSaveGrade}
                isSaving={isSavingGrade}
            />
        </div>
    );
}
function CreateAssignmentForm() {
    const fileInputRef = useRef(null);
    const [searchParams, setSearchParams] = useSearchParams();
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [assignmentNumber, setAssignmentNumber] = useState("");
    const [submissionFormat, setSubmissionFormat] = useState("");
    const [minLength, setMinLength] = useState("");
    const [dueDate, setDueDate] = useState("");
    const [dueTime, setDueTime] = useState("");
    const [uploadedFile, setUploadedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [isImagePreview, setIsImagePreview] = useState(false);
    const [savingStatus, setSavingStatus] = useState(null);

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

    const canPersist = Boolean(
        resolvedTutorId && subjectIdParam && resolvedSubcollection
    );

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const onFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const isImage = file.type.startsWith("image/");
        const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");

        if (previewUrl) URL.revokeObjectURL(previewUrl);

        setUploadedFile(file);
        setIsImagePreview(isImage);
        setPreviewUrl(isImage || isPdf ? URL.createObjectURL(file) : null);
    };

    const writeCohortIdToUrl = (cohortId) => {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set("cohortId", cohortId);
        nextParams.set("activeCohortId", cohortId);
        setSearchParams(nextParams, { replace: true });
    };

    const getActiveCohortRef = () =>
        collection(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort"
        );

    // Resolve (or create) the active cohort document the same way the Board
    // Room does, so assignments land in the same activeCohort/{cohortId}.
    const ensureActiveCohortId = async () => {
        if (cohortIdParam) return cohortIdParam;

        const activeCohortRef = getActiveCohortRef();

        const activeSnap = await getDocs(
            query(activeCohortRef, where("cohortActivated", "==", true))
        );
        let latestId = "";
        let latestTime = -Infinity;
        activeSnap.forEach((activeDoc) => {
            const data = activeDoc.data() || {};
            const time = Math.max(
                data.cohortActivateTime?.toMillis?.() ?? 0,
                data.created_at?.toMillis?.() ?? 0
            );
            if (time >= latestTime) {
                latestTime = time;
                latestId = activeDoc.id;
            }
        });

        if (latestId) {
            writeCohortIdToUrl(latestId);
            return latestId;
        }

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

        writeCohortIdToUrl(newActiveCohortRef.id);
        return newActiveCohortRef.id;
    };

    const resetForm = () => {
        setTitle("");
        setDescription("");
        setAssignmentNumber("");
        setSubmissionFormat("");
        setMinLength("");
        setDueDate("");
        setDueTime("");
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setUploadedFile(null);
        setPreviewUrl(null);
        setIsImagePreview(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleSave = async (status) => {
        if (savingStatus) return;

        const trimmedTitle = title.trim();
        if (!trimmedTitle) {
            toast.error("Add an assignment title before saving.");
            return;
        }

        if (!canPersist) {
            toast.error(
                "Open this from an active cohort before posting an assignment."
            );
            return;
        }

        setSavingStatus(status);
        try {
            const activeCohortId = await ensureActiveCohortId();
            if (!activeCohortId) {
                throw new Error("Missing active cohort id.");
            }

            let fileUrl = "";
            let fileName = "";
            if (uploadedFile) {
                const safeName = uploadedFile.name.replace(
                    /[^a-z0-9_.\-]+/gi,
                    "_"
                );
                const storagePath = `assignments/${resolvedTutorId}/${subjectIdParam}/${activeCohortId}/${Date.now()}-${safeName}`;
                const fileRef = storageRef(storage, storagePath);
                await uploadBytes(fileRef, uploadedFile);
                fileUrl = await getDownloadURL(fileRef);
                fileName = uploadedFile.name;
            }

            const assignmentsRef = collection(
                firestore,
                "tutorAccounts",
                resolvedTutorId,
                resolvedSubcollection,
                subjectIdParam,
                "activeCohort",
                activeCohortId,
                "assignments"
            );

            await addDoc(assignmentsRef, {
                title: trimmedTitle,
                description: description.trim(),
                assignmentNumber: assignmentNumber.trim(),
                submissionFormat: submissionFormat.trim(),
                minLength: minLength.trim(),
                dueDate: dueDate.trim(),
                dueTime: dueTime.trim(),
                fileUrl,
                fileName,
                status,
                tutorUid: resolvedTutorId,
                authorUid: resolvedTutorId || auth.currentUser?.uid || "",
                subjectId: subjectIdParam,
                subcollection: resolvedSubcollection,
                cohortId: activeCohortId,
                created_at: serverTimestamp(),
                updated_at: serverTimestamp(),
            });

            toast.success(
                status === "draft"
                    ? "Assignment saved as draft."
                    : "Assignment posted to cohort."
            );
            resetForm();
        } catch (err) {
            console.error("Failed to save assignment:", err);
            toast.error("Could not save the assignment. Please try again.");
        } finally {
            setSavingStatus(null);
        }
    };

    return (
        <div className="createAssignmentPanel">
            <Toaster position="bottom-center" />
            <h3 className="createAssignmentTitle">
                Create Assignment<span>.</span>
            </h3>

            <div className="createAssignmentGrid">
                <div className="createAssignmentLeft">
                    <label className="createAssignmentField">
                        <span>Assignment Title.</span>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="...."
                        />
                    </label>

                    <label className="createAssignmentField">
                        <span>Assignment Description</span>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="...."
                            rows={5}
                        />
                    </label>

                  
                </div>
                <div className="createAssignmentRight">
                    <label className="createAssignmentField createAssignmentFieldNum">
                        <span>
                            Specify The Assignment Number for Uploaded File(s)
                        </span>
                        <input
                            type="text"
                            value={assignmentNumber}
                            onChange={(e) => setAssignmentNumber(e.target.value)}
                            placeholder="...."
                        />
                    </label>

                  
                </div>
              
            </div>
            <div className="createAssignmentUploadWrap">
                       <div className="uploadAssignmentModal">
                       <p className="createAssignmentUploadLabel">
                            Upload Assignment File
                        </p>
                        <input
                            ref={fileInputRef}
                            type="file"
                            className="assignmentFileInput"
                            accept="image/*,.pdf,application/pdf"
                            onChange={onFileChange}
                            aria-hidden
                            tabIndex={-1}
                        />
                        <button
                            type="button"
                            className="createAssignmentUploadArea"
                            onClick={() => fileInputRef.current?.click()}
                            aria-label="Upload assignment file"
                        >
                            {previewUrl ? (
                                isImagePreview ? (
                                    <img
                                        src={previewUrl}
                                        alt=""
                                        className="assignmentUploadThumb"
                                    />
                                ) : (
                                    <object
                                        data={previewUrl}
                                        type="application/pdf"
                                        className="assignmentUploadThumbPdf"
                                        aria-label="PDF preview"
                                    >
                                        <span className="assignmentUploadPdfFallback">
                                            PDF
                                        </span>
                                    </object>
                                )
                            ) : uploadedFile ? (
                                <span className="createAssignmentUploadFileName">
                                    {uploadedFile.name}
                                </span>
                            ) : (
                                <img src={cloud} alt="" />
                            )}
                        </button>
                        </div>
                          <div className="createAssignmentInlineFields">
                        <label className="createAssignmentInlineField">
                            <span>Submission format:</span>
                            <input
                                type="text"
                                value={submissionFormat}
                                onChange={(e) =>
                                    setSubmissionFormat(e.target.value)
                                }
                                placeholder="...."
                            />
                        </label>
                        <label className="createAssignmentInlineField">
                            <span>Minimum length:</span>
                            <input
                                type="text"
                                value={minLength}
                                onChange={(e) => setMinLength(e.target.value)}
                                placeholder="...."
                            />
                        </label>
                        <label className="createAssignmentInlineField">
                            <span>Due Date:</span>
                            <input
                                type="text"
                                value={dueDate}
                                onChange={(e) => setDueDate(e.target.value)}
                                placeholder="...."
                            />
                        </label>
                        <label className="createAssignmentInlineField">
                            <span>Due time:</span>
                            <input
                                type="text"
                                value={dueTime}
                                onChange={(e) => setDueTime(e.target.value)}
                                placeholder="...."
                            />
                        </label>
                    </div>
                    </div>

            <div className="createAssignmentActions">
                <button
                    type="button"
                    className="createAssignmentActionBtn"
                    onClick={() => handleSave("active")}
                    disabled={Boolean(savingStatus)}
                >
                    {savingStatus === "active" ? "Posting..." : "Post To Cohort"}
                </button>
                <button
                    type="button"
                    className="createAssignmentActionBtn"
                    onClick={() => handleSave("draft")}
                    disabled={Boolean(savingStatus)}
                >
                    {savingStatus === "draft" ? "Saving..." : "Save as Draft"}
                </button>
            </div>
        </div>
    );
}

export default function AssignmentsSection() {
    const { isTutorMode } = useBoardRoomContext();
    const [searchParams, setSearchParams] = useSearchParams();
    const [tutorTab, setTutorTab] = useState("overview");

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

    const studentIdParam = searchParams.get("studentId");
    const resolvedStudentId =
        studentIdParam ||
        auth.currentUser?.uid ||
        localStorage.getItem("uid") ||
        localStorage.getItem("userId") ||
        "";

    const [resolvedCohortId, setResolvedCohortId] = useState(cohortIdParam || "");
    const [studentProfile, setStudentProfile] = useState({ name: "", avatar: "" });

    const [assignments, setAssignments] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [submittingId, setSubmittingId] = useState(null);
    const [submissionMap, setSubmissionMap] = useState({});

    const canQuery = Boolean(
        resolvedTutorId && subjectIdParam && resolvedSubcollection
    );

    useEffect(() => {
        if (cohortIdParam) setResolvedCohortId(cohortIdParam);
    }, [cohortIdParam]);

    // Resolve cohort id from Firestore when missing in the URL.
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
    }, [cohortIdParam, resolvedCohortId, canQuery, resolvedTutorId, resolvedSubcollection, subjectIdParam]);

    // Load the student profile (name is most important for submissions).
    useEffect(() => {
        if (isTutorMode || !resolvedStudentId) return undefined;
        let cancelled = false;
        (async () => {
            try {
                const snap = await getDoc(doc(firestore, "users", resolvedStudentId));
                if (cancelled || !snap.exists()) return;
                const data = snap.data() || {};
                setStudentProfile({
                    name:
                        data.fullName ||
                        data.name ||
                        data.displayName ||
                        auth.currentUser?.displayName ||
                        "",
                    avatar:
                        data.photoUrl ||
                        data.photoURL ||
                        data.avatar ||
                        auth.currentUser?.photoURL ||
                        "",
                });
            } catch (err) {
                console.error("Failed to load student profile:", err);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [isTutorMode, resolvedStudentId]);

    const cohortId = resolvedCohortId || cohortIdParam;

    const getAssignmentsRef = () => {
        if (!canQuery || !cohortId) return null;
        return collection(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            "assignments"
        );
    };

    const getSubmissionsRef = (assignmentId) => {
        if (!canQuery || !cohortId || !assignmentId) return null;
        return collection(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            "assignments",
            assignmentId,
            "submittedAssignments"
        );
    };

    const getSubmissionDocRef = (assignmentId, studentId) => {
        if (!canQuery || !cohortId || !assignmentId || !studentId) return null;
        return doc(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            "assignments",
            assignmentId,
            "submittedAssignments",
            studentId
        );
    };

    const getStudentsRef = () => {
        if (!canQuery || !cohortId) return null;
        return collection(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortId,
            "students"
        );
    };

    // Live-load all assignments for this cohort.
    useEffect(() => {
        const ref = getAssignmentsRef();
        if (!ref) {
            setAssignments([]);
            setIsLoading(false);
            return undefined;
        }

        setIsLoading(true);
        const unsubscribe = onSnapshot(
            ref,
            (snap) => {
                const list = snap.docs
                    .map((d, i) => mapAssignment(d, i))
                    .sort((a, b) => {
                        if (a.createdAtMillis !== b.createdAtMillis) {
                            return a.createdAtMillis - b.createdAtMillis;
                        }
                        return `${a.assignmentNum}`.localeCompare(
                            `${b.assignmentNum}`,
                            undefined,
                            { numeric: true }
                        );
                    });
                setAssignments(list);
                setIsLoading(false);
            },
            (err) => {
                console.error("Failed to load assignments:", err);
                toast.error("Could not load assignments.");
                setAssignments([]);
                setIsLoading(false);
            }
        );

        return () => unsubscribe();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canQuery, resolvedTutorId, resolvedSubcollection, subjectIdParam, cohortId]);

    const handleSubmitAssignment = async (assignment, file, existing) => {
        if (!resolvedStudentId) {
            toast.error("Please log in again to submit your assignment.");
            return false;
        }
        const ref = getSubmissionDocRef(assignment.id, resolvedStudentId);
        if (!ref) {
            toast.error("Open this assignment from your cohort first.");
            return false;
        }
        if (submittingId) return false;

        setSubmittingId(assignment.id);
        try {
            const safeName = file.name.replace(/[^a-z0-9_.\-]+/gi, "_");
            const storagePath = `assignmentSubmissions/${resolvedTutorId}/${subjectIdParam}/${cohortId}/${assignment.id}/${resolvedStudentId}/${Date.now()}-${safeName}`;
            const fileRef = storageRef(storage, storagePath);
            await uploadBytes(fileRef, file);
            const fileUrl = await getDownloadURL(fileRef);

            const studentName =
                studentProfile.name ||
                auth.currentUser?.displayName ||
                "Cohort Student";

            const payload = {
                studentId: resolvedStudentId,
                studentName,
                studentEmail: auth.currentUser?.email || "",
                studentAvatar:
                    studentProfile.avatar ||
                    auth.currentUser?.photoURL ||
                    STUDENT_DEFAULT_AVATAR,
                assignmentId: assignment.id,
                assignmentNum: assignment.assignmentNum,
                assignmentTitle: assignment.title,
                tutorId: resolvedTutorId,
                subjectId: subjectIdParam,
                subcollection: resolvedSubcollection,
                cohortId,
                fileUrl,
                fileName: file.name,
                fileSize: formatFileSize(file.size),
                status: "submitted",
                submittedAt: serverTimestamp(),
                updated_at: serverTimestamp(),
            };

            if (!existing) {
                payload.created_at = serverTimestamp();
            }

            await setDoc(ref, payload, { merge: true });

            toast.success(
                existing ? "Submission updated." : "Assignment submitted."
            );
            return true;
        } catch (err) {
            console.error("Failed to submit assignment:", err);
            toast.error("Could not submit your assignment. Please try again.");
            return false;
        } finally {
            setSubmittingId(null);
        }
    };

    const handleSubmissionLoaded = (assignmentId, submission) => {
        const nextStatus = submission
            ? submission.status === "graded"
                ? "graded"
                : "submitted"
            : null;
        setSubmissionMap((prev) => {
            if (prev[assignmentId] === nextStatus) return prev;
            return { ...prev, [assignmentId]: nextStatus };
        });
    };

    const hasSubmittedAll =
        assignments.length > 0 &&
        assignments.every((a) => submissionMap[a.id]);
    const allGraded =
        hasSubmittedAll &&
        assignments.every((a) => submissionMap[a.id] === "graded");
    const awaitingFeedback = hasSubmittedAll && !allGraded;

    return (
        <div className="boardRoomSectionContent assignmentsSection">
            <Toaster position="bottom-center" />
            <h2>
                Assignments<span>.</span>
            </h2>
            <p>
                {isTutorMode
                    ? "Tasks you've set for your cohort. Review submissions, grade work, and share feedback."
                    : "Tasks set by your Tutor. Submit your work, receive feedback, and track your progress."}
            </p>

            {isTutorMode ? (
                <>
                    <div className="tutorTwoButtons">
                        <button
                            type="button"
                            className={
                                tutorTab === "overview"
                                    ? "tutorTwoButtons--active"
                                    : ""
                            }
                            onClick={() => setTutorTab("overview")}
                        >
                            Assignment Overview
                        </button>

                        <button
                            type="button"
                            className={
                                tutorTab === "create"
                                    ? "tutorTwoButtons--active"
                                    : ""
                            }
                            onClick={() => setTutorTab("create")}
                        >
                            Create Assignment Modal
                        </button>
                    </div>

                    {tutorTab === "overview" ? (
                        <TutorAssignmentsView
                            assignments={assignments}
                            isLoading={isLoading}
                            getSubmissionsRef={getSubmissionsRef}
                            getStudentsRef={getStudentsRef}
                            getSubmissionDocRef={getSubmissionDocRef}
                        />
                    ) : (
                        <CreateAssignmentForm />
                    )}
                </>
            ) : (
                <>
                    <div className="assignmentsPanelTop">
                       {isTutorMode ? (
                        <>
                      
                        </>
                       ) : (
                        <>
                         <button type="button" className="assignmentsCompletedBtn">
                            Completed Assignments
                        </button>
                        </>
                       )}
                       
                    </div>
                    <div className="assignmentsPanel">
                        <p className="assignmentsActiveHeading">
                            {allGraded ? (
                                <span className="assignmentsActiveLabel assignmentsGradedLabel">
                                    ✅ Graded by your Tutor.
                                </span>
                            ) : awaitingFeedback ? (
                                <span className="assignmentsActiveLabel assignmentsAwaitingFeedback">
                                    ⏳ Awaiting Feedback from your Tutor.
                                </span>
                            ) : (
                                <p className="assignmentsActiveLabel">
                                    Active Assignment <span>(</span>Not Yet Submitted
                                    <span>)</span>
                                </p>
                            )}
                        </p>

                        <div className="assignmentCardsMain">
                            {isLoading ? (
                                <p className="boardRoomAnnouncementsEmpty">
                                    Loading assignments...
                                </p>
                            ) : assignments.length === 0 ? (
                                <p className="boardRoomAnnouncementsEmpty">
                                    No assignments yet.
                                </p>
                            ) : (
                                assignments.map((assignment) => (
                                    <StudentAssignmentCard
                                        key={assignment.id}
                                        assignment={assignment}
                                        studentId={resolvedStudentId}
                                        getSubmissionDocRef={getSubmissionDocRef}
                                        onSubmit={handleSubmitAssignment}
                                        isSubmitting={submittingId === assignment.id}
                                        onSubmissionLoaded={handleSubmissionLoaded}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
