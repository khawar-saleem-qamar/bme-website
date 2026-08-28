import {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import {
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
} from "firebase/storage";
import toast from "react-hot-toast";
import { auth, firestore, storage } from "../../../../firebase";
import cloudIcon from "../../../tutorAssets/cloud.png";
import "./specialistAboutSection4.css";

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPTED_TYPES = ".pdf,.jpg,.jpeg,.png";

const CONFIRMATION_ITEMS = [
    {
        id: "accurate",
        text: "I confirm that all information provided in this application is accurate and truthful to the best of my knowledge.",
    },
    {
        id: "verify",
        text: "I understand that BMEssentia will verify my credentials and contact me to schedule an onboarding meeting before my account is activated.",
    },
    {
        id: "agreement",
        text: "I understand that a formal tutor agreement will be shared with me during the onboarding meeting and must be signed before I can go live on the platform.",
    },
    {
        id: "legal",
        text: "I confirm that I have read and agree to BMEssentia's Privacy Policy and Terms of Service.",
    },
];

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

function fileExtension(file, fallback = "bin") {
    const name = file?.name ?? "";
    const idx = name.lastIndexOf(".");
    if (idx === -1) return fallback;
    return name.slice(idx + 1).toLowerCase() || fallback;
}

function CredentialUploadStep({ files, onFilesChange }) {
    const inputRef = useRef(null);

    const handleChange = (e) => {
        const all = Array.from(e.target.files ?? []);
        const picked = [];
        for (const f of all) {
            if (f.size > MAX_FILE_BYTES) {
                toast.error(`"${f.name}" exceeds the 20MB limit.`);
                continue;
            }
            picked.push(f);
        }
        if (picked.length) onFilesChange(picked);
    };

    return (
        <div className="specialistAboutVerification">
            <p className="specialistAboutVerificationSectionTag">
                Section <span>1</span>/3
            </p>

            <h2 className="specialistAboutVerificationTitle">
                Academic or Professional Credential<span>.</span>
            </h2>

            <div className="specialistAboutVerificationInstructions">
                <p>
                    Upload Your Degree(s) Certificate(s) or Professional Certification(s). This is
                    your primary credential verification.
                </p>
                <p>
                    Upload the document(s) that best represents your expertise and qualifications.
                </p>
                <p className="specialistAboutVerificationFormats">
                    Accepted formats: PDF · JPG · PNG
                </p>
                <p className="specialistAboutVerificationFormats">Max size: 20MB</p>
            </div>

            <button
                type="button"
                className="specialistAboutVerificationUpload"
                onClick={() => inputRef.current?.click()}
                aria-label="Upload credential documents"
            >
                <img src={cloudIcon} alt="" className="specialistAboutVerificationUploadIcon" />
            </button>
            <input
                ref={inputRef}
                type="file"
                className="specialistAboutVerificationFileInput"
                accept={ACCEPTED_TYPES}
                multiple
                onChange={handleChange}
            />
            {files.length > 0 && (
                <p className="specialistAboutVerificationFileCount">
                    {files.length} file{files.length !== 1 ? "s" : ""} selected
                </p>
            )}
        </div>
    );
}

function IdUploadColumn({ label, inputId, file, onFileChange, ariaLabel }) {
    const inputRef = useRef(null);

    const handleChange = (e) => {
        const picked = e.target.files?.[0];
        if (!picked) return;
        if (picked.size > MAX_FILE_BYTES) {
            toast.error(`"${picked.name}" exceeds the 20MB limit.`);
            return;
        }
        onFileChange(picked);
    };

    return (
        <div className="specialistAboutVerificationIdCol">
            <h3 className="specialistAboutVerificationIdLabel">{label}</h3>
            <p className="specialistAboutVerificationFormats specialistAboutVerificationIdMeta">
                Accepted formats: PDF · JPG · PNG
            </p>
            <p className="specialistAboutVerificationFormats specialistAboutVerificationIdMeta">
                Max size: 20MB
            </p>
            <button
                type="button"
                className="specialistAboutVerificationIdUpload"
                onClick={() => inputRef.current?.click()}
                aria-label={ariaLabel}
            >
                <img src={cloudIcon} alt="" className="specialistAboutVerificationUploadIcon" />
            </button>
            <input
                ref={inputRef}
                id={inputId}
                type="file"
                className="specialistAboutVerificationFileInput"
                accept={ACCEPTED_TYPES}
                onChange={handleChange}
            />
            {file && <p className="specialistAboutVerificationFileCount">1 file selected</p>}
        </div>
    );
}

function GovernmentalIdStep({ frontFile, backFile, onFrontChange, onBackChange }) {
    return (
        <div className="specialistAboutVerification">
            <p className="specialistAboutVerificationSectionTag">
                Section <span>2</span>/3
            </p>

            <h2 className="specialistAboutVerificationTitle specialistAboutVerificationTitle--plain">
                Governmental
            </h2>

            <div className="specialistAboutVerificationIdRow">
                <IdUploadColumn
                    label="Upload Government-Issued ID – Front."
                    inputId="gov-id-front"
                    file={frontFile}
                    onFileChange={onFrontChange}
                    ariaLabel="Upload government ID front"
                />
                <IdUploadColumn
                    label="Upload Government-Issued ID – Back"
                    inputId="gov-id-back"
                    file={backFile}
                    onFileChange={onBackChange}
                    ariaLabel="Upload government ID back"
                />
            </div>
        </div>
    );
}

function ConfirmCheckbox({ checked, onChange, labelId }) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            aria-labelledby={labelId}
            className={`specialistAboutConfirmCheck ${checked ? "checked" : ""}`}
            onClick={() => onChange(!checked)}
        />
    );
}

function ConfirmationStep({ checked, onToggle, onSubmit, allChecked, submitting }) {
    return (
        <div className="specialistAboutVerification specialistAboutVerification--confirm">
            <p className="specialistAboutVerificationSectionTag specialistAboutVerificationSectionTag--confirm">
                Section 3<span>/3</span>
            </p>

            <h2 className="specialistAboutVerificationTitle specialistAboutVerificationTitle--confirm">
                Academic or Professional Credentials
            </h2>

            <p className="specialistAboutConfirmLead">
                Before submitting your application please confirm the following:
            </p>

            <ul className="specialistAboutConfirmList">
                {CONFIRMATION_ITEMS.map((item) => (
                    <li key={item.id} className="specialistAboutConfirmItem">
                        <ConfirmCheckbox
                            checked={Boolean(checked[item.id])}
                            onChange={(value) => onToggle(item.id, value)}
                            labelId={`confirm-label-${item.id}`}
                        />
                        <p id={`confirm-label-${item.id}`} className="specialistAboutConfirmText">
                            {item.text}
                        </p>
                    </li>
                ))}
            </ul>

            <div className="specialistAboutConfirmFooter">
                <div className="specialistAboutConfirmSubmitWrap">
                    <button
                        type="button"
                        className="specialistAboutConfirmSubmit"
                        onClick={onSubmit}
                        disabled={!allChecked || submitting}
                    >
                        {submitting ? "Submitting..." : "Submit My Application"}
                    </button>
                </div>
            </div>
        </div>
    );
}

const SpecialistAboutSection4 = forwardRef(function SpecialistAboutSection4(_, ref) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const sub = Number(searchParams.get("sub") || "1");
    const [credentialFiles, setCredentialFiles] = useState([]);
    const [govIdFront, setGovIdFront] = useState(null);
    const [govIdBack, setGovIdBack] = useState(null);
    const [confirmations, setConfirmations] = useState({});
    const [submittingConfirm, setSubmittingConfirm] = useState(false);

    const allConfirmationsChecked = CONFIRMATION_ITEMS.every(
        (item) => confirmations[item.id]
    );

    useEffect(() => {
        if (sub === 1) {
            setCredentialFiles([]);
        }
        if (sub === 2) {
            setGovIdFront(null);
            setGovIdBack(null);
        }
    }, [sub]);

    const handleToggleConfirm = (id, value) => {
        setConfirmations((prev) => ({ ...prev, [id]: value }));
    };

    const uploadCredentials = async (uid) => {
        const uploaded = [];
        const batchTs = Date.now();
        for (const file of credentialFiles) {
            const path = `tutorAccounts/${uid}/verification/credentials/${batchTs}-${file.name}`;
            const fileRef = storageRef(storage, path);
            await uploadBytes(fileRef, file);
            const url = await getDownloadURL(fileRef);
            uploaded.push({ name: file.name, size: file.size, url });
        }
        return uploaded;
    };

    const uploadGovernmentId = async (uid) => {
        const ts = Date.now();
        const frontExt = fileExtension(govIdFront, "pdf");
        const frontPath = `tutorAccounts/${uid}/verification/governmentId/front-${ts}.${frontExt}`;
        const frontRef = storageRef(storage, frontPath);
        await uploadBytes(frontRef, govIdFront);
        const frontUrl = await getDownloadURL(frontRef);

        const backExt = fileExtension(govIdBack, "pdf");
        const backPath = `tutorAccounts/${uid}/verification/governmentId/back-${ts}.${backExt}`;
        const backRef = storageRef(storage, backPath);
        await uploadBytes(backRef, govIdBack);
        const backUrl = await getDownloadURL(backRef);

        return {
            front: { name: govIdFront.name, size: govIdFront.size, url: frontUrl },
            back: { name: govIdBack.name, size: govIdBack.size, url: backUrl },
        };
    };

    useImperativeHandle(ref, () => ({
        save: async () => {
            const uid = getUid();
            if (!uid) {
                toast.error(
                    "You're not signed in. Please create your tutor account first."
                );
                return { success: false };
            }

            if (sub === 1) {
                if (!credentialFiles.length) {
                    toast.error("Please upload at least one credential document.");
                    return { success: false };
                }
                try {
                    const uploaded = await uploadCredentials(uid);
                    await setDoc(
                        doc(firestore, "tutorAccounts", uid),
                        {
                            verification: { credentials: uploaded },
                            verification_credentials_completed_at: serverTimestamp(),
                        },
                        { merge: true }
                    );
                    return { success: true };
                } catch (err) {
                    console.error("Failed to upload credentials:", err);
                    toast.error(
                        err?.message ||
                            "Failed to upload your credentials. Please try again."
                    );
                    return { success: false };
                }
            }

            if (sub === 2) {
                if (!govIdFront || !govIdBack) {
                    toast.error(
                        "Please upload both the front and back of your government-issued ID."
                    );
                    return { success: false };
                }
                try {
                    const govId = await uploadGovernmentId(uid);
                    await setDoc(
                        doc(firestore, "tutorAccounts", uid),
                        {
                            verification: {
                                governmentIdFront: govId.front,
                                governmentIdBack: govId.back,
                            },
                            verification_governmentId_completed_at: serverTimestamp(),
                        },
                        { merge: true }
                    );
                    return { success: true };
                } catch (err) {
                    console.error("Failed to upload government ID:", err);
                    toast.error(
                        err?.message ||
                            "Failed to upload your government ID. Please try again."
                    );
                    return { success: false };
                }
            }

            return { success: true };
        },
    }));

    const handleSubmitApplication = async () => {
        if (!allConfirmationsChecked) {
            toast.error("Please confirm all four statements before submitting.");
            return;
        }
        const uid = getUid();
        if (!uid) {
            toast.error(
                "You're not signed in. Please create your tutor account first."
            );
            return;
        }
        if (submittingConfirm) return;

        try {
            setSubmittingConfirm(true);
            await setDoc(
                doc(firestore, "tutorAccounts", uid),
                {
                    verification: {
                        confirmations: { ...confirmations },
                    },
                    verification_confirmations_completed_at: serverTimestamp(),
                    application_submitted_at: serverTimestamp(),
                    application_status: "submitted",
                },
                { merge: true }
            );
            localStorage.setItem("tutorApplicationSubmitted", "true");
            toast.success("Application submitted.");
            setSubmittingConfirm(false);
            navigate("/tutor-application-received");
        } catch (err) {
            console.error("Failed to submit application:", err);
            toast.error(
                err?.message || "Failed to submit your application. Please try again."
            );
            setSubmittingConfirm(false);
        }
    };

    if (sub === 2) {
        return (
            <GovernmentalIdStep
                frontFile={govIdFront}
                backFile={govIdBack}
                onFrontChange={setGovIdFront}
                onBackChange={setGovIdBack}
            />
        );
    }
    if (sub === 3) {
        return (
            <ConfirmationStep
                checked={confirmations}
                onToggle={handleToggleConfirm}
                onSubmit={handleSubmitApplication}
                allChecked={allConfirmationsChecked}
                submitting={submittingConfirm}
            />
        );
    }

    return (
        <CredentialUploadStep
            files={credentialFiles}
            onFilesChange={setCredentialFiles}
        />
    );
});

export default SpecialistAboutSection4;
