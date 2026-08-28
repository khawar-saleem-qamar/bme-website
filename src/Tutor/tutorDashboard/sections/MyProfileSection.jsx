import { useEffect, useMemo, useRef, useState } from "react";
import {
    collection,
    doc,
    getDocs,
    onSnapshot,
    serverTimestamp,
    setDoc,
} from "firebase/firestore";
import {
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
} from "firebase/storage";
import toast, { Toaster } from "react-hot-toast";
import courseFallback from "../../tutorAssets/Defibrillators.png";
import { auth, firestore, storage } from "../../../firebase";
import "./tutorDashboardSections.css";
import "./myProfileSection.css";

const DEFAULT_AVATAR =
    "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=60";

const SPECIALIST_TYPE_LABELS = {
    industry: "Industry Specialist",
    academic: "Academic Specialist",
};

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
];

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

function formatSpecialistType(value) {
    if (!value) return "";
    const key = String(value).toLowerCase();
    if (SPECIALIST_TYPE_LABELS[key]) return SPECIALIST_TYPE_LABELS[key];
    return `${value.charAt(0).toUpperCase()}${value.slice(1)} Specialist`;
}

export default function MyProfileSection() {
    const fileInputRef = useRef(null);

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [tutorDoc, setTutorDoc] = useState(null);
    const [subjects, setSubjects] = useState([]);

    const [teachingStyle, setTeachingStyle] = useState("");
    const [linkedinProfile, setLinkedinProfile] = useState("");
    const [oneLineBio, setOneLineBio] = useState("");
    const [about, setAbout] = useState("");

    const [photoFile, setPhotoFile] = useState(null);
    const [photoPreview, setPhotoPreview] = useState(null);

    useEffect(() => {
        const uid = getUid();
        if (!uid) {
            setIsLoading(false);
            return undefined;
        }

        let cancelled = false;

        const unsubTutor = onSnapshot(
            doc(firestore, "tutorAccounts", uid),
            (snap) => {
                if (cancelled) return;
                setTutorDoc(snap.exists() ? snap.data() : null);
                setIsLoading(false);
            },
            (err) => {
                console.error("Failed to load tutor profile:", err);
                if (!cancelled) setIsLoading(false);
            }
        );

        (async () => {
            try {
                const collected = [];
                for (const sub of SUBJECT_SUBCOLLECTIONS) {
                    const snap = await getDocs(
                        collection(firestore, "tutorAccounts", uid, sub)
                    );
                    snap.forEach((d) => {
                        const data = d.data();
                        if (!data?.itemName) return;
                        collected.push({
                            id: d.id,
                            itemName: data.itemName,
                            imageUrl: data.imageUrl || "",
                            type: data.type || sub,
                        });
                    });
                }
                if (!cancelled) setSubjects(collected);
            } catch (err) {
                console.error("Failed to load tutor subjects:", err);
            }
        })();

        return () => {
            cancelled = true;
            unsubTutor();
        };
    }, []);

    useEffect(() => {
        if (!tutorDoc) return;
        setTeachingStyle(
            tutorDoc.teachingStyle ||
                formatSpecialistType(tutorDoc.specialistType)
        );
        setLinkedinProfile(tutorDoc.professional?.linkedinUrl ?? "");

        const profBio = tutorDoc.professional?.professionalBio ?? "";
        setOneLineBio(
            (tutorDoc.oneLineBio ?? profBio).toString().slice(0, 100)
        );
        setAbout(tutorDoc.professional?.about ?? profBio);
    }, [tutorDoc]);

    const profilePhoto = useMemo(() => {
        if (photoPreview) return photoPreview;
        return (
            tutorDoc?.personal?.photoUrl ||
            tutorDoc?.photoUrl ||
            DEFAULT_AVATAR
        );
    }, [tutorDoc, photoPreview]);

    const displayedSubjects = useMemo(() => {
        if (subjects.length) return subjects;
        const fromArray = Array.isArray(tutorDoc?.teachingSelections)
            ? tutorDoc.teachingSelections
                  .filter((s) => s?.itemName)
                  .map((s, idx) => ({
                      id: s.selectedItemId || `${s.type || "subject"}-${idx}`,
                      itemName: s.itemName,
                      imageUrl: s.imageUrl || "",
                      type: s.type || "course",
                  }))
            : [];
        return fromArray;
    }, [subjects, tutorDoc]);

    const handleBioChange = (e) => {
        setOneLineBio(e.target.value.slice(0, 100));
    };

    const handleEditPhotoClick = () => {
        if (isSaving) return;
        fileInputRef.current?.click();
    };

    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            toast.error("Photo must be 5MB or smaller.");
            return;
        }
        setPhotoFile(file);
        const reader = new FileReader();
        reader.onload = () => setPhotoPreview(reader.result);
        reader.readAsDataURL(file);
    };

    const handleSave = async () => {
        const uid = getUid();
        if (!uid) {
            toast.error("You're not signed in. Please sign in again.");
            return;
        }

        setIsSaving(true);
        const toastId = toast.loading("Saving your profile...");

        try {
            let nextPhotoUrl = null;
            if (photoFile) {
                const extension = (
                    photoFile.name.split(".").pop() || "jpg"
                ).toLowerCase();
                const path = `tutorAccounts/${uid}/profile/profile-${Date.now()}.${extension}`;
                const fileRef = storageRef(storage, path);
                await uploadBytes(fileRef, photoFile);
                nextPhotoUrl = await getDownloadURL(fileRef);
            }

            const payload = {
                teachingStyle: teachingStyle.trim(),
                oneLineBio: oneLineBio.trim(),
                professional: {
                    linkedinUrl: linkedinProfile.trim(),
                    about: about.trim(),
                },
                profile_updated_at: serverTimestamp(),
            };

            if (nextPhotoUrl) {
                payload.photoUrl = nextPhotoUrl;
                payload.personal = { photoUrl: nextPhotoUrl };
            }

            await setDoc(
                doc(firestore, "tutorAccounts", uid),
                payload,
                { merge: true }
            );

            setPhotoFile(null);
            setPhotoPreview(null);
            toast.success("Profile updated.", { id: toastId });
        } catch (err) {
            console.error("Failed to save tutor profile:", err);
            toast.error(
                err?.message || "Failed to save your profile. Please try again.",
                { id: toastId }
            );
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="tutorDashboardSection myProfileSection">
            <Toaster position="top-center" />
            <h2>
                My Profile<span>.</span>
            </h2>
            <p className="tutorDashboardSectionLead">
                This is exactly what students see when they view your tutor card. Keep it sharp.
            </p>

            <div className="myProfileBoard">
                <div className="myProfileTopRow">
                    <div className="myProfilePhotoGroup">
                        <div className="myProfilePhotoRow">
                            <p className="myProfileLabel myProfileLabel--photo">Profile Photo</p>

                            {isLoading ? (
                                <div className="myProfileAvatar myProfileShimmer myProfileShimmer--avatar" />
                            ) : (
                                <img
                                    className="myProfileAvatar"
                                    src={profilePhoto}
                                    alt="Tutor profile"
                                />
                            )}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                style={{ display: "none" }}
                                onChange={handlePhotoChange}
                            />
                            <button
                                type="button"
                                className="myProfileOutlineBtn myProfileEditPhotoBtn"
                                onClick={handleEditPhotoClick}
                                disabled={isLoading || isSaving}
                            >
                                Edit Photo
                            </button>
                        </div>
                    </div>

                    <div className="myProfileTopFields">
                        <label className="myProfileFieldGroup">
                            <span className="myProfileLabel">Teaching Style:</span>
                            {isLoading ? (
                                <div className="myProfileShimmer myProfileShimmer--input" />
                            ) : (
                                <input
                                    type="text"
                                    className="myProfileInput"
                                    value={teachingStyle}
                                    onChange={(e) => setTeachingStyle(e.target.value)}
                                    placeholder="------"
                                    disabled={isSaving}
                                />
                            )}
                        </label>
                        <label className="myProfileFieldGroup">
                            <span className="myProfileLabel">Linkedin Profile:</span>
                            {isLoading ? (
                                <div className="myProfileShimmer myProfileShimmer--input" />
                            ) : (
                                <input
                                    type="text"
                                    className="myProfileInput"
                                    value={linkedinProfile}
                                    onChange={(e) => setLinkedinProfile(e.target.value)}
                                    placeholder="------"
                                    disabled={isSaving}
                                />
                            )}
                        </label>
                    </div>
                </div>

                <div className="myProfileBlockMain">
                    <div className="myProfileBioBlock">
                        <div className="myProfileBioHeader">
                            <span className="myProfileLabel">One Line Bio</span>
                            <span className="myProfileBioHint">text input — 100 character max</span>
                        </div>
                        {isLoading ? (
                            <div className="myProfileShimmer myProfileShimmer--input myProfileShimmer--full" />
                        ) : (
                            <input
                                type="text"
                                className="myProfileInput myProfileInput--full"
                                value={oneLineBio}
                                onChange={handleBioChange}
                                maxLength={100}
                                placeholder="Add a one line bio..."
                                disabled={isSaving}
                            />
                        )}
                    </div>
                </div>

                <div className="myProfileAboutMain">
                    <div className="myProfileAboutBlock">
                        <span className="myProfileLabel">About</span>
                        {isLoading ? (
                            <div className="myProfileShimmer myProfileShimmer--textarea" />
                        ) : (
                            <textarea
                                className="myProfileTextarea"
                                value={about}
                                onChange={(e) => setAbout(e.target.value)}
                                placeholder="...."
                                rows={6}
                                disabled={isSaving}
                            />
                        )}
                    </div>
                </div>

                <div className="myProfileSubjects">
                    <h3 className="myProfileSubjectsTitle">Subjects Teaching:</h3>
                    <div className="myProfileSubjectCards">
                        {isLoading ? (
                            Array.from({ length: 2 }).map((_, idx) => (
                                <div key={idx} className="myProfileSubjectCol">
                                    <div className="myProfileSubjectCard myProfileSubjectCard--loading">
                                        <div className="myProfileShimmer myProfileShimmer--subjectImg" />
                                        <div className="myProfileShimmer myProfileShimmer--subjectText" />
                                    </div>
                                    <div className="myProfileShimmer myProfileShimmer--subjectBtn" />
                                </div>
                            ))
                        ) : displayedSubjects.length ? (
                            displayedSubjects.map((subject) => (
                                <div key={subject.id} className="myProfileSubjectCol">
                                    <div className="myProfileSubjectCard">
                                        <img
                                            src={subject.imageUrl || courseFallback}
                                            alt={subject.itemName}
                                            onError={(e) => {
                                                e.currentTarget.src = courseFallback;
                                            }}
                                        />
                                        <p>{subject.itemName}</p>
                                    </div>
                                    <button
                                        type="button"
                                        className="myProfileOutlineBtn myProfileSubjectChangeBtn"
                                    >
                                        Request to change subject
                                    </button>
                                </div>
                            ))
                        ) : (
                            <p className="myProfileSubjectsEmpty">
                                No subjects selected yet.
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        className="myProfileOutlineBtn myProfileAddSubjectBtn"
                        disabled={isLoading || isSaving}
                    >
                        Request to Add Subject
                    </button>
                </div>

                <div className="myProfileSaveRow">
                    <button
                        type="button"
                        className="myProfileOutlineBtn myProfileSaveBtn"
                        onClick={handleSave}
                        disabled={isLoading || isSaving}
                    >
                        {isSaving ? (
                            <span className="myProfileSaveBtnInner">
                                <span className="myProfileSpinner" aria-hidden="true" />
                                Saving...
                            </span>
                        ) : (
                            "Save Changes"
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
