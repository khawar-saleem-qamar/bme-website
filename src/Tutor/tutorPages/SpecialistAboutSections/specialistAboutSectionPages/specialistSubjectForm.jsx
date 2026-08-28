import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { gsap } from "gsap";
import {
    arrayUnion,
    collection,
    doc,
    getDocs,
    serverTimestamp,
    setDoc,
} from "firebase/firestore";
import {
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
} from "firebase/storage";
import toast, { Toaster } from "react-hot-toast";
import { auth, firestore, storage } from "../../../../firebase";
import DynamicFooter from "../../../../B2B/DynamicFooter/DynamicFooter";
import cloudIcon from "../../../tutorAssets/cloud.png";
import TeachingTimeClock from "./TeachingTimeClock";
import "./specialistSubjectForm.css";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const MAX_DAYS_PER_WEEK = 2;
const MIN_GAP_MINUTES = 30;
const TEACHING_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
    "outsideSubject",
];

function createSubjectId() {
    return `subject-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function emptySubject() {
    return {
        id: createSubjectId(),
        title: "",
        description: "",
        days: {},
        materials: [],
        subjectImage: null,
    };
}

function formatTimePill(time24) {
    if (!time24) return "--:--";
    return time24;
}

function timeToMinutes(t) {
    if (!t || typeof t !== "string") return null;
    const parts = t.split(":");
    if (parts.length < 2) return null;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
}

function slotsConflict(a, b) {
    const aStart = timeToMinutes(a.start);
    const aEnd = timeToMinutes(a.end);
    const bStart = timeToMinutes(b.start);
    const bEnd = timeToMinutes(b.end);
    if (aStart == null || aEnd == null || bStart == null || bEnd == null) {
        return false;
    }
    return !(aEnd + MIN_GAP_MINUTES < bStart || bEnd + MIN_GAP_MINUTES < aStart);
}

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

function DayTimes({ day, slot, onOpenClock }) {
    const timesRef = useRef(null);

    useEffect(() => {
        const el = timesRef.current;
        if (!el) return;
        gsap.fromTo(
            el,
            { opacity: 0, y: -6, scale: 0.95 },
            { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "back.out(1.4)" },
        );
    }, [day]);

    return (
        <div className="specialistSubjectFormDayTimes" ref={timesRef}>
            <button
                type="button"
                className="specialistSubjectFormTimePill"
                onClick={() => onOpenClock(day, "start")}
            >
                {formatTimePill(slot?.start)}
            </button>
            <span className="specialistSubjectFormTimeTo">to</span>
            <button
                type="button"
                className="specialistSubjectFormTimePill"
                onClick={() => onOpenClock(day, "end")}
            >
                {formatTimePill(slot?.end)}
            </button>
            <span className="specialistSubjectFormTimeUtc">UTC</span>
        </div>
    );
}

function UploadBox({ inputId, accept, multiple, onChange, ariaLabel, compact }) {
    const inputRef = useRef(null);

    return (
        <>
            <button
                type="button"
                className={`specialistSubjectFormUploadBox ${compact ? "compact" : ""}`}
                onClick={() => inputRef.current?.click()}
                aria-label={ariaLabel}
            >
                <img src={cloudIcon} alt="" className="specialistSubjectFormUploadIcon" />
            </button>
            <input
                ref={inputRef}
                id={inputId}
                type="file"
                className="specialistSubjectFormFileInput"
                accept={accept}
                multiple={multiple}
                onChange={onChange}
            />
        </>
    );
}

export default function SpecialistSubjectForm() {
    const navigate = useNavigate();
    const [subjects, setSubjects] = useState([emptySubject()]);
    const [clockPicker, setClockPicker] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const specialistType = localStorage.getItem("tutorSpecialistType");
        const teachOutside = localStorage.getItem("tutorTeachOutsideSubjects");
        if (!specialistType) {
            navigate("/specialist-info", { replace: true });
            return;
        }
        if (teachOutside !== "yes") {
            navigate("/specialist-outside-subjects", { replace: true });
        }
    }, [navigate]);

    const updateSubject = (index, patch) => {
        setSubjects((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
    };

    const toggleDay = (subjectIndex, day) => {
        const current = { ...subjects[subjectIndex].days };
        if (current[day]) {
            const { [day]: _, ...rest } = current;
            updateSubject(subjectIndex, { days: rest });
            return;
        }
        if (Object.keys(current).length >= MAX_DAYS_PER_WEEK) {
            toast.error("You can only select 2 days per subject.");
            return;
        }
        updateSubject(subjectIndex, {
            days: { ...current, [day]: { start: "", end: "" } },
        });
    };

    const findConflictForCandidate = (subjectIndex, day, candidate) => {
        for (let i = 0; i < subjects.length; i++) {
            const subj = subjects[i];
            for (const [d, slot] of Object.entries(subj.days || {})) {
                if (i === subjectIndex && d === day) continue;
                if (d !== day) continue;
                if (!slot?.start || !slot?.end) continue;
                if (slotsConflict(candidate, slot)) {
                    return {
                        itemName: subj.title?.trim() || `Subject ${i + 1}`,
                        day: d,
                        start: slot.start,
                        end: slot.end,
                    };
                }
            }
        }
        return null;
    };

    const updateDayTime = (subjectIndex, day, field, value) => {
        const days = { ...subjects[subjectIndex].days };
        const currentSlot = days[day] ?? { start: "", end: "" };
        const candidate = { ...currentSlot, [field]: value };

        if (candidate.start && candidate.end) {
            const startMin = timeToMinutes(candidate.start);
            const endMin = timeToMinutes(candidate.end);
            if (startMin == null || endMin == null) {
                toast.error("Invalid time.");
                return false;
            }
            if (endMin <= startMin) {
                toast.error("End time must be after start time.");
                return false;
            }
            const conflict = findConflictForCandidate(subjectIndex, day, candidate);
            if (conflict) {
                toast.error(
                    `Conflicts with "${conflict.itemName}" on ${conflict.day} (${conflict.start}–${conflict.end}). At least 30 min gap required.`
                );
                return false;
            }
        }

        days[day] = candidate;
        updateSubject(subjectIndex, { days });
        return true;
    };

    const addSubject = () => {
        setSubjects((prev) => [...prev, emptySubject()]);
    };

    const handleMaterialsChange = (index, e) => {
        const files = Array.from(e.target.files ?? []);
        updateSubject(index, { materials: files });
    };

    const handleImageChange = (index, e) => {
        const file = e.target.files?.[0] ?? null;
        if (file && file.size > 5 * 1024 * 1024) {
            toast.error("Subject image must be 5MB or smaller.");
            return;
        }
        updateSubject(index, { subjectImage: file });
    };

    const validateSubjects = () => {
        for (let i = 0; i < subjects.length; i++) {
            const s = subjects[i];
            const num = i + 1;
            if (!s.title?.trim()) return `Subject ${num}: title is required.`;
            if (!s.description?.trim()) return `Subject ${num}: description is required.`;
            if (s.description.trim().length < 20) {
                return `Subject ${num}: description must be at least 20 characters.`;
            }

            const days = Object.keys(s.days || {});
            if (days.length !== MAX_DAYS_PER_WEEK) {
                return `Subject ${num}: please select exactly 2 days.`;
            }
            for (const day of days) {
                const slot = s.days[day];
                if (!slot?.start || !slot?.end) {
                    return `Subject ${num}: please set start and end time for ${day}.`;
                }
                const startMin = timeToMinutes(slot.start);
                const endMin = timeToMinutes(slot.end);
                if (startMin == null || endMin == null || endMin <= startMin) {
                    return `Subject ${num}: invalid time range for ${day}.`;
                }
            }

            if (!s.materials?.length) {
                return `Subject ${num}: please upload at least one teaching material.`;
            }
            if (!s.subjectImage) {
                return `Subject ${num}: please upload a subject image.`;
            }
        }

        const titles = subjects.map((s) => s.title.trim().toLowerCase());
        const dupTitle = titles.find((t, i) => titles.indexOf(t) !== i);
        if (dupTitle) {
            return `Duplicate subject title "${dupTitle}". Please use unique titles.`;
        }

        return null;
    };

    const checkInternalConflicts = () => {
        const slots = [];
        for (const s of subjects) {
            for (const [day, slot] of Object.entries(s.days || {})) {
                slots.push({
                    itemName: s.title.trim() || "Untitled",
                    day,
                    start: slot.start,
                    end: slot.end,
                });
            }
        }
        for (let i = 0; i < slots.length; i++) {
            for (let j = i + 1; j < slots.length; j++) {
                const a = slots[i];
                const b = slots[j];
                if (a.day === b.day && slotsConflict(a, b)) {
                    return `"${a.itemName}" (${a.start}–${a.end}) conflicts with "${b.itemName}" (${b.start}–${b.end}) on ${a.day}. At least 30 min gap required.`;
                }
            }
        }
        return null;
    };

    const fetchExistingTeachingSlots = async (uid) => {
        const slots = [];
        for (const subName of TEACHING_SUBCOLLECTIONS) {
            try {
                const snap = await getDocs(
                    collection(firestore, "tutorAccounts", uid, subName)
                );
                snap.forEach((d) => {
                    const data = d.data();
                    const days = data.schedules?.days ?? {};
                    const name = data.itemName || data.title || "Saved item";
                    for (const [day, slot] of Object.entries(days)) {
                        if (slot?.start && slot?.end) {
                            slots.push({
                                category: subName,
                                itemName: name,
                                day,
                                start: slot.start,
                                end: slot.end,
                            });
                        }
                    }
                });
            } catch (err) {
                console.error(`Failed to read ${subName}:`, err);
            }
        }
        return slots;
    };

    const checkAgainstExisting = (existingSlots) => {
        for (const s of subjects) {
            for (const [day, slot] of Object.entries(s.days || {})) {
                for (const ex of existingSlots) {
                    if (ex.day === day && slotsConflict(slot, ex)) {
                        const name = s.title.trim() || "Untitled";
                        return `"${name}" on ${day} (${slot.start}–${slot.end}) conflicts with "${ex.itemName}" (${ex.start}–${ex.end}). At least 30 min gap required.`;
                    }
                }
            }
        }
        return null;
    };

    const handleConfirm = async () => {
        if (saving) return;

        const validationError = validateSubjects();
        if (validationError) {
            toast.error(validationError);
            return;
        }

        const internalConflict = checkInternalConflicts();
        if (internalConflict) {
            toast.error(internalConflict);
            return;
        }

        const uid = getUid();
        if (!uid) {
            toast.error("You're not signed in. Please create your tutor account first.");
            return;
        }

        setSaving(true);
        try {
            const existingSlots = await fetchExistingTeachingSlots(uid);
            const crossConflict = checkAgainstExisting(existingSlots);
            if (crossConflict) {
                toast.error(crossConflict);
                setSaving(false);
                return;
            }

            const subcollectionRef = collection(
                firestore,
                "tutorAccounts",
                uid,
                "outsideSubject"
            );
            const newTeachingEntries = [];

            for (const subject of subjects) {
                const subjectDocRef = doc(subcollectionRef);
                const subjectId = subjectDocRef.id;
                const titleTrimmed = subject.title.trim();

                let imageUrl = "";
                if (subject.subjectImage) {
                    const imgExt = (subject.subjectImage.name.split(".").pop() || "jpg").toLowerCase();
                    const imgRef = storageRef(
                        storage,
                        `tutorAccounts/${uid}/outsideSubject/${subjectId}/image-${Date.now()}.${imgExt}`
                    );
                    await uploadBytes(imgRef, subject.subjectImage);
                    imageUrl = await getDownloadURL(imgRef);
                }

                const materialFiles = [];
                for (const file of subject.materials) {
                    const matRef = storageRef(
                        storage,
                        `tutorAccounts/${uid}/outsideSubject/${subjectId}/materials/${Date.now()}-${file.name}`
                    );
                    await uploadBytes(matRef, file);
                    const url = await getDownloadURL(matRef);
                    materialFiles.push({ name: file.name, url });
                }

                await setDoc(subjectDocRef, {
                    type: "outsideSubject",
                    selectedItemId: subjectId,
                    itemName: titleTrimmed,
                    title: titleTrimmed,
                    description: subject.description.trim(),
                    schedules: { days: subject.days },
                    imageUrl,
                    materials: materialFiles,
                    created_at: serverTimestamp(),
                    updated_at: serverTimestamp(),
                });

                newTeachingEntries.push({
                    type: "outsideSubject",
                    selectedItemId: subjectId,
                    itemName: titleTrimmed,
                    imageUrl,
                });
            }

            await setDoc(
                doc(firestore, "tutorAccounts", uid),
                {
                    teachingSelections: arrayUnion(...newTeachingEntries),
                    outsideSubject_completed_at: serverTimestamp(),
                },
                { merge: true }
            );

            toast.success("Specialist subjects saved.");
            setSaving(false);
            navigate("/tutor-tutoring-choices");
        } catch (err) {
            console.error("Failed to save outside subjects:", err);
            toast.error(
                err?.message || "Failed to save your subjects. Please try again."
            );
            setSaving(false);
        }
    };

    const clockSubjectIndex = clockPicker?.subjectIndex ?? 0;
    const clockSubject = subjects[clockSubjectIndex];
    const clockValue =
        clockPicker && clockSubject?.days[clockPicker.day]
            ? clockSubject.days[clockPicker.day][clockPicker.field]
            : "";

    const clockTitle =
        clockPicker &&
        `${clockPicker.field === "start" ? "Start" : "End"} time · ${clockPicker.day}`;

    return (
        <>
            <Toaster position="top-center" />
            <div className="specialistSubjectFormMain">
                <div className="specialistSubjectFormPage">
                    {subjects.map((subject, subjectIndex) => (
                        <SubjectBlock
                            key={subject.id}
                            subject={subject}
                            subjectIndex={subjectIndex}
                            isLast={subjectIndex === subjects.length - 1}
                            onTitleChange={(v) => updateSubject(subjectIndex, { title: v })}
                            onDescriptionChange={(v) => updateSubject(subjectIndex, { description: v })}
                            onAddSubject={addSubject}
                            onToggleDay={(day) => toggleDay(subjectIndex, day)}
                            onOpenClock={(day, field) =>
                                setClockPicker({ subjectIndex, day, field })
                            }
                            onMaterialsChange={(e) => handleMaterialsChange(subjectIndex, e)}
                            onImageChange={(e) => handleImageChange(subjectIndex, e)}
                            materialsCount={subject.materials.length}
                            hasImage={Boolean(subject.subjectImage)}
                        />
                    ))}

                    <div className="specialistSubjectFormSubmitWrap">
                        <button
                            type="button"
                            className="specialistSubjectFormSubmit"
                            onClick={handleConfirm}
                            disabled={saving}
                        >
                            {saving ? "Saving..." : "Confirm & Submit"}
                        </button>
                    </div>
                </div>
            </div>

            <TeachingTimeClock
                isOpen={Boolean(clockPicker)}
                value={clockValue}
                title={clockTitle || "Set time"}
                onClose={() => setClockPicker(null)}
                onConfirm={(value) => {
                    if (clockPicker) {
                        const ok = updateDayTime(
                            clockPicker.subjectIndex,
                            clockPicker.day,
                            clockPicker.field,
                            value,
                        );
                        if (!ok) {
                            setClockPicker(null);
                            return;
                        }
                    }
                    setClockPicker(null);
                }}
            />

            <DynamicFooter />
        </>
    );
}

function SubjectBlock({
    subject,
    isLast,
    onTitleChange,
    onDescriptionChange,
    onAddSubject,
    onToggleDay,
    onOpenClock,
    onMaterialsChange,
    onImageChange,
    materialsCount,
    hasImage,
}) {
    return (
        <div className="specialistSubjectFormBlock">
            <div className="specialistSubjectFormTop">
               
                {isLast && (
                    <button type="button" className="specialistSubjectFormAddBtn" onClick={onAddSubject}>
                        + Add Another Specialist Subject
                    </button>
                )}
            </div>
             <div className="specialistSubjectFormTitleWrap">
                    <label
                        className="specialistSubjectFormTitleLabel"
                        htmlFor={`subject-title-${subject.id}`}
                    >
                        Specialist Subject Title:
                    </label>
                    <input
                        id={`subject-title-${subject.id}`}
                        type="text"
                        className="specialistSubjectFormTitleInput"
                        value={subject.title}
                        onChange={(e) => onTitleChange(e.target.value)}
                    />
                </div>

            <div className="specialistSubjectFormPanel">
                <div className="specialistSubjectFormColumns">
                    <div className="specialistSubjectFormCol specialistSubjectFormCol--left">
                        <div className="specialistSubjectFormField">
                            <h3 className="specialistSubjectFormFieldTitle">
                                Brief Description<span>:</span>
                            </h3>
                            <p className="specialistSubjectFormFieldSub">
                                What will students learn from this subject?
                            </p>
                            <textarea
                                className="specialistSubjectFormTextarea"
                                value={subject.description}
                                onChange={(e) => onDescriptionChange(e.target.value)}
                                rows={6}
                            />
                        </div>

                        <div className="specialistSubjectFormField specialistSubjectFormField--schedule">
                            <p className="specialistSubjectFormScheduleLead">
                                Which <span>2 days</span> are you available to teach per week and
                                what is your preferred fixed teaching <span>time slot</span> for
                                each day?
                            </p>
                            <div className="specialistSubjectFormDayRow">
                                {WEEKDAYS.map((day) => {
                                    const isSelected = Boolean(subject.days[day]);
                                    const slot = subject.days[day];
                                    return (
                                        <div
                                            key={day}
                                            className={`specialistSubjectFormDayColumn ${isSelected ? "hasTimes" : ""}`}
                                        >
                                            <button
                                                type="button"
                                                className={`specialistSubjectFormDayBtn ${isSelected ? "selected" : ""}`}
                                                onClick={() => onToggleDay(day)}
                                            >
                                                {day}
                                            </button>
                                            {isSelected && slot && (
                                                <DayTimes
                                                    day={day}
                                                    slot={slot}
                                                    onOpenClock={onOpenClock}
                                                />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="specialistSubjectFormCol specialistSubjectFormCol--right">
                        <div className="specialistSubjectFormField specialistSubjectFormField2">
                            <h3 className="specialistSubjectFormFieldTitle specialistSubjectFormFieldTitle2">
                                Upload Your Materials<span>:</span>
                            </h3>
                            <UploadBox
                                inputId={`materials-${subject.id}`}
                                accept=".pdf,.ppt,.pptx,.doc,.docx"
                                multiple
                                onChange={onMaterialsChange}
                                ariaLabel="Upload teaching materials"
                            />
                            <p className="specialistSubjectFormUploadMeta">multiple files accepted</p>
                            <p className="specialistSubjectFormUploadFormats">
                                Accepted formats: PDF · PPT · PPTX · DOC · DOCX
                            </p>
                            {materialsCount > 0 && (
                                <p className="specialistSubjectFormUploadCount">
                                    {materialsCount} file{materialsCount !== 1 ? "s" : ""} selected
                                </p>
                            )}
                            <p className="specialistSubjectFormDisclaimer">
                                All outside materials are reviewed and approved by BMEssentia before
                                being made available to students.
                            </p>
                        </div>

                        <div className="specialistSubjectFormImageSection">
                            <div className="specialistSubjectFormImageRow">
                                <UploadBox
                                    inputId={`image-${subject.id}`}
                                    accept="image/*"
                                    multiple={false}
                                    onChange={onImageChange}
                                    ariaLabel="Upload subject image"
                                    compact
                                />
                                <div className="specialistSubjectFormImageCopy">
                                    <h3 className="specialistSubjectFormFieldTitle specialistSubjectFormFieldTitle--image">
                                        Subject Image
                                    </h3>
                                    <p className="specialistSubjectFormImageText">
                                        This image appears on your tutor card and public profile for
                                        this subject.
                                    </p>
                                    <p className="specialistSubjectFormImageText">
                                        Upload a clear relevant image that represents this topic. No
                                        placeholder images. A subject without an approved image cannot
                                        go live.
                                    </p>
                                    {hasImage && (
                                        <p className="specialistSubjectFormUploadCount">Image selected</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
