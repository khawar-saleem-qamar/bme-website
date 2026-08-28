import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import {
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
} from "firebase/storage";
import toast from "react-hot-toast";
import { auth, firestore, storage } from "../../../../firebase";
import cloud from "../../../tutorAssets/cloud.png";
import "./specialistAboutSection1.css";

const SpecialistAboutSection1 = forwardRef(function SpecialistAboutSection1(_, ref) {
    const fileInputRef = useRef(null);
    const [fullName, setFullName] = useState("");
    const [nationality, setNationality] = useState("");
    const [country, setCountry] = useState("");
    const [city, setCity] = useState("");
    const [phone, setPhone] = useState("");
    const [photoPreview, setPhotoPreview] = useState(null);
    const [photoFile, setPhotoFile] = useState(null);

    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];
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

    const validate = () => {
        if (!fullName.trim()) return "Full name is required.";
        if (!nationality.trim()) return "Nationality is required.";
        if (!country.trim()) return "Country of residence is required.";
        if (!city.trim()) return "City is required.";
        if (!phone.trim()) return "Phone number is required.";
        if (phone.trim().replace(/\D/g, "").length < 7) {
            return "Please enter a valid phone number.";
        }
        if (!photoFile) return "Please upload a profile photo.";
        return "";
    };

    useImperativeHandle(ref, () => ({
        save: async () => {
            const validationError = validate();
            if (validationError) {
                toast.error(validationError);
                return { success: false };
            }

            const uid =
                auth.currentUser?.uid ||
                localStorage.getItem("tutorUid") ||
                localStorage.getItem("uid");

            if (!uid) {
                toast.error(
                    "You're not signed in. Please create your tutor account first."
                );
                return { success: false };
            }

            try {
                const extension = (photoFile.name.split(".").pop() || "jpg").toLowerCase();
                const path = `tutorAccounts/${uid}/profile/profile-${Date.now()}.${extension}`;
                const fileRef = storageRef(storage, path);
                await uploadBytes(fileRef, photoFile);
                const photoUrl = await getDownloadURL(fileRef);

                await setDoc(
                    doc(firestore, "tutorAccounts", uid),
                    {
                        personal: {
                            fullName: fullName.trim(),
                            nationality: nationality.trim(),
                            country: country.trim(),
                            city: city.trim(),
                            phone: phone.trim(),
                            photoUrl,
                        },
                        photoUrl,
                        personal_completed_at: serverTimestamp(),
                    },
                    { merge: true }
                );

                return { success: true };
            } catch (err) {
                console.error("Failed to save personal section:", err);
                toast.error(
                    err?.message || "Failed to save your details. Please try again."
                );
                return { success: false };
            }
        },
    }));

    return (
        <div className="specialistAboutSection1">
            <div className="specialistAboutSection1Row specialistAboutSection1Row--three">
                <label className="specialistAboutField">
                    <span className="specialistAboutFieldLabel">Full Name:</span>
                    <input
                        type="text"
                        className="specialistAboutInput"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                    />
                </label>
                <label className="specialistAboutField">
                    <span className="specialistAboutFieldLabel">Nationality:</span>
                    <input
                        type="text"
                        className="specialistAboutInput"
                        value={nationality}
                        onChange={(e) => setNationality(e.target.value)}
                    />
                </label>
                <label className="specialistAboutField">
                    <span className="specialistAboutFieldLabel">Country of Residence:</span>
                    <input
                        type="text"
                        className="specialistAboutInput"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                    />
                </label>
            </div>

            <div className="specialistAboutSection1Row specialistAboutSection1Row--two">
                <label className="specialistAboutField specialistAboutField--wide">
                    <span className="specialistAboutFieldLabel">City:</span>
                    <input
                        type="text"
                        className="specialistAboutInput"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                    />
                </label>
                <label className="specialistAboutField specialistAboutField--wide">
                    <span className="specialistAboutFieldLabel">Phone Number:</span>
                    <input
                        type="tel"
                        className="specialistAboutInput"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                    />
                </label>
            </div>

            <div className="specialistAboutPhotoBlock">
                <p className="specialistAboutFieldLabel specialistAboutPhotoLabel">Profile Photo</p>
                <div className="specialistAboutPhotoRow">
                    <button
                        type="button"
                        className="specialistAboutPhotoUpload"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        {photoPreview ? (
                            <img
                                src={photoPreview}
                                alt="Profile preview"
                                className="specialistAboutPhotoPreview"
                            />
                        ) : (
                            <img src={cloud} alt="" className="specialistAboutPhotoIcon" />
                        )}
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/jpg"
                            className="specialistAboutPhotoInput"
                            onChange={handlePhotoChange}
                        />
                    </button>
                    <p className="specialistAboutPhotoHelp">
                        This is the photo students will see on your tutor card and public profile.
                        <br />
                        Use a clear professional headshot.
                        <br />
                        Accepted formats: JPG - PNG
                        <br />
                        Max size: 5MB
                    </p>
                </div>
            </div>
        </div>
    );
});

export default SpecialistAboutSection1;
