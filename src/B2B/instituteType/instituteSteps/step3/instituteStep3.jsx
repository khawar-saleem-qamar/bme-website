import { useState, useMemo, useEffect } from "react";
import CustomInput from "./custominput";
import "./instituteStep3.css";
import { Country, City } from "country-state-city";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";

// Firebase imports
import { createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, setDoc, getDoc, updateDoc, collection, addDoc, query, where, getDocs, deleteDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { getFunctions, httpsCallable } from "firebase/functions";
import { auth, firestore, storage } from "../../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import { useNavigate } from "react-router-dom";

const DESIGN_WIDTH = 2200;

const ORGANIZATION_TYPES = [
  "Academic Institution",
  "Healthcare Institution",
  "Industry Organization",
];

/** Not used in signup; contract duration is set by admin on approval. Kept for any legacy/cached reference. */
const CONTRACT_DURATION_OPTIONS = [
  "1 month",
  "3 months",
  "12 months",
  "custom date range",
];

const INSTITUTE_STEP3_DRAFT_KEY = "institute_step3_draft";

/** Only these fields are required for Save; new fields (seat, logo, contract, license) are optional */
const REQUIRED_FIELD_KEYS = [
  "organizationBusinessLicense",
  "organizationName",
  "organizationType",
  "country",
  "city",
  "organizationAddress",
  "organizationPOBox",
  "organizationWebsite",
  "fullName",
  "jobTitle",
  "phoneNumber",
  "workEmail",
  "password",
];

export const InstituteStep3 = () => {
  const [formData, setFormData] = useState({
    organizationBusinessLicense: "",
    organizationName: "",
    organizationType: "",
    country: "",
    city: "",
    organizationAddress: "",
    organizationPOBox: "",
    organizationWebsite: "",
    fullName: "",
    jobTitle: "",
    phoneNumber: "",
    workEmail: "",
    password: "",
    seatCount: "",
    seatType: "",
    organizationLogo: "",
    licenseStartDate: "",
    licenseEndDate: "",
  });

  const [logoFile, setLogoFile] = useState(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [showEmailOtpModal, setShowEmailOtpModal] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [otpDocId, setOtpDocId] = useState(null);
  const navigate = useNavigate();

  const functions = getFunctions();

  // Use only uid (current user) so we never show another user's institute data
  const uid = localStorage.getItem("uid");

  // Load step 3 data on mount: from Firebase if user exists, else from localStorage draft (so data is not lost when going back)
  useEffect(() => {
    let mounted = true;

    const loadStep3Data = async () => {
      if (uid) {
        try {
          const docRef = doc(firestore, "Institutional", uid);
          const docSnap = await getDoc(docRef);
          if (!mounted || !docSnap.exists()) return;
          const d = docSnap.data();
          setFormData({
            organizationBusinessLicense: d.organizationBusinessLicense ?? "",
            organizationName: d.organizationName ?? "",
            organizationType: d.organizationType ?? d.institutionType ?? "",
            country: d.country ?? "",
            city: d.city ?? "",
            organizationAddress: d.organizationAddress ?? "",
            organizationPOBox: d.organizationPOBox ?? "",
            organizationWebsite: d.organizationWebsite ?? "",
            fullName: d.fullName ?? "",
            jobTitle: d.jobTitle ?? "",
            phoneNumber: d.phoneNumber ?? "",
            workEmail: d.email ?? "",
            password: "",
            seatCount: d.seatCount != null ? String(d.seatCount) : "",
            seatType: d.seatType ?? "",
            organizationLogo: d.organizationLogo ?? "",
            licenseStartDate: d.licenseStartDate ?? "",
            licenseEndDate: d.licenseEndDate ?? "",
          });
          if (d.organizationLogo) {
            setLogoPreviewUrl(d.organizationLogo);
          }
        } catch (err) {
          console.error("Failed to load step 3 data:", err);
        }
        return;
      }
      const draft = localStorage.getItem(INSTITUTE_STEP3_DRAFT_KEY);
      if (draft) {
        try {
          const parsed = JSON.parse(draft);
          const { password: _p, ...rest } = parsed;
          setFormData((prev) => ({ ...prev, ...rest, password: "" }));
          if (parsed.organizationLogo && parsed.organizationLogo.startsWith("http")) {
            setLogoPreviewUrl(parsed.organizationLogo);
          }
        } catch (_) {}
      } else {
        const savedType = localStorage.getItem("InstitutionType");
        if (savedType && ORGANIZATION_TYPES.includes(savedType)) {
          setFormData((prev) => ({ ...prev, organizationType: savedType }));
        }
      }
    };

    loadStep3Data();
    return () => { mounted = false; };
  }, [uid]);

  // Persist step 3 draft to localStorage when formData changes (so data is not lost when navigating away before submit)
  useEffect(() => {
    if (uid) return;
    const { password: _p, ...rest } = formData;
    try {
      localStorage.setItem(INSTITUTE_STEP3_DRAFT_KEY, JSON.stringify(rest));
    } catch (_) {}
  }, [formData, uid]);

  // Clean up logo preview object URL on unmount
  useEffect(() => {
    return () => {
      if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [logoPreviewUrl]);

  // Country/city data from country-state-city package
  const countryList = useMemo(() => Country.getAllCountries(), []);
  const countries = useMemo(
    () =>
      countryList
        .filter((c) => c.isoCode !== "IL") // ← removes Israel
        .map((c) => c.name)
        .sort(),
    [countryList],
  );
  const getCitiesByCountry = (countryName) => {
    const country = countryList.find((c) => c.name === countryName);
    if (!country?.isoCode) return [];

    // If you ever want to block cities of certain countries completely:
    if (country.isoCode === "IL") return [];

    const cities = City.getCitiesOfCountry(country.isoCode) || [];
    return cities.map((c) => c.name).sort();
  };

  const filteredCountries = useMemo(
    () =>
      countryList
        .filter((c) => c.isoCode !== "IL")
        .map((c) => c.name)
        .sort(),
    [countryList],
  );

  // Scaling logic
  useEffect(() => {
    const updateScale = () => {
      if (window.innerWidth <= 800) {
        document.documentElement.style.removeProperty("--scale");
        return;
      }
      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty(
        "--scale",
        String(scaleFactor),
      );
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  const handleInputChange = (field) => (e) => {
    let value = e.target.value;
    // seatCount: numeric only, store as string for input then save as number
    if (field === "seatCount") {
      value = value.replace(/\D/g, "");
    }
    setFormData((prev) => {
      const newData = { ...prev, [field]: value };
      if (field === "country") {
        newData.city = "";
      }
      return newData;
    });
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (e.g. JPG, PNG)");
      return;
    }
    if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoFile(file);
    setLogoPreviewUrl(URL.createObjectURL(file));
    setFormData((prev) => ({ ...prev, organizationLogo: "" }));
  };

  const clearLogo = () => {
    if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoFile(null);
    setLogoPreviewUrl("");
    setFormData((prev) => ({ ...prev, organizationLogo: "" }));
  };

  // Validation functions
  const isEmpty = (value) => !value || value.trim() === "";

  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const isStrongPassword = (password) => {
    // At least 8 chars, 1 uppercase, 1 lowercase, 1 number (you can adjust rules)
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    return strongRegex.test(password);
  };

  const isPhoneNumeric = (phone) => {
    if (!phone || !String(phone).trim()) return false;
    const digits = String(phone).replace(/\D/g, "");
    return digits.length >= 10 && /^\d+$/.test(digits);
  };

  const generateOtp = () =>
    Math.floor(100000 + Math.random() * 900000).toString();

  const sendEmailOtpToCloud = async (email, otp) => {
    const sendOtpEmailFn = httpsCallable(functions, "sendOtpEmail");
    await sendOtpEmailFn({ email, otp, otpType: "signup_verification" });
  };

  const getFormErrors = () => {
    const errors = [];
    const isExistingUser =
      !!localStorage.getItem("uid");
    const requiredKeys = isExistingUser
      ? REQUIRED_FIELD_KEYS.filter((k) => k !== "password")
      : REQUIRED_FIELD_KEYS;

    const missingRequired = requiredKeys.some((key) => isEmpty(formData[key]));
    if (missingRequired) {
      errors.push("Please fill in all required fields");
    }

    if (formData.phoneNumber && !isPhoneNumeric(formData.phoneNumber)) {
      errors.push("Please enter a valid phone number (digits only, at least 6 digits)");
    }

    if (formData.workEmail && !isValidEmail(formData.workEmail)) {
      errors.push("Please enter a valid email address");
    }

    if (
      !isExistingUser &&
      formData.password &&
      !isStrongPassword(formData.password)
    ) {
      errors.push(
        "Password is weak (min 8 chars, 1 uppercase, 1 lowercase, 1 number)",
      );
    }

    return errors;
  };

  const isFormCompletelyValid = () => {
    const isExistingUser =
      !!localStorage.getItem("uid");
    const requiredKeys = isExistingUser
      ? REQUIRED_FIELD_KEYS.filter((k) => k !== "password")
      : REQUIRED_FIELD_KEYS;
    return (
      !requiredKeys.some((key) => isEmpty(formData[key])) &&
      isPhoneNumeric(formData.phoneNumber) &&
      isValidEmail(formData.workEmail) &&
      (isExistingUser || isStrongPassword(formData.password))
    );
  };

  const handleSave = async () => {
    const errors = getFormErrors();
    if (errors.length > 0) {
      toast.error(errors[0], {
        duration: 4000,
        position: "top-center",
      });
      return;
    }

    const workEmail = formData.workEmail.trim();
    setLoading(true);
    try {
      const newOtp = generateOtp();
      const docRef = await addDoc(collection(firestore, "otp_verification"), {
        workEmail,
        emailOtp: newOtp,
        createdAt: new Date().toISOString(),
      });
      setOtpDocId(docRef.id);
      await sendEmailOtpToCloud(workEmail, newOtp);
      setShowEmailOtpModal(true);
      toast.success("OTP sent to your email. Please verify to continue.", {
        duration: 4000,
        position: "top-center",
      });
    } catch (err) {
      console.error("Failed to send OTP:", err);
      toast.error(err?.message || "Failed to send OTP. Please try again.", {
        duration: 4000,
        position: "top-center",
      });
    } finally {
      setLoading(false);
    }
  };

  const verifyEmailOtp = async () => {
    const workEmail = formData.workEmail.trim();
    if (!emailOtp || emailOtp.length !== 6) {
      toast.error("Please enter the 6-digit OTP.", {
        duration: 4000,
        position: "top-center",
      });
      return;
    }
    setLoading(true);
    try {
      const q = query(
        collection(firestore, "otp_verification"),
        where("workEmail", "==", workEmail),
        where("emailOtp", "==", emailOtp.trim())
      );
      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        toast.error("Invalid OTP. Please try again.", {
          duration: 4000,
          position: "top-center",
        });
        setLoading(false);
        return;
      }
      const otpDoc = snapshot.docs[0];
      await deleteDoc(doc(firestore, "otp_verification", otpDoc.id));
      setShowEmailOtpModal(false);
      setEmailOtp("");
      setOtpDocId(null);
      await doActualSave();
    } catch (err) {
      console.error("OTP verification error:", err);
      toast.error(err?.message || "Verification failed. Please try again.", {
        duration: 4000,
        position: "top-center",
      });
    } finally {
      setLoading(false);
    }
  };

  const doActualSave = async () => {
    setLoading(true);
    const { workEmail, password, ...restFormData } = formData;
    const existingUid = localStorage.getItem("uid");

    try {
      let uid;

      if (existingUid) {
        await signOut(auth);
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          workEmail,
          password,
        );
        uid = userCredential.user.uid;
      } else {
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          workEmail,
          password,
        );
        uid = userCredential.user.uid;
      }

      let organizationLogoUrl = restFormData.organizationLogo || "";
      if (logoFile) {
        try {
          const timestamp = Date.now();
          const ext = logoFile.name.split(".").pop() || "jpg";
          const storagePath = `Institutional/${uid}/organizationLogo_${timestamp}.${ext}`;
          const storageRef = ref(storage, storagePath);
          await uploadBytes(storageRef, logoFile);
          organizationLogoUrl = await getDownloadURL(storageRef);
        } catch (uploadErr) {
          console.error("Logo upload error:", uploadErr);
          toast.error("Failed to upload logo. Please try again.");
          setLoading(false);
          return;
        }
      }

      const instituteData = {
        ...restFormData,
        organizationLogo: organizationLogoUrl || null,
        seatCount: restFormData.seatCount !== "" ? parseInt(restFormData.seatCount, 10) : null,
        seatType: restFormData.seatType || null,
        licenseStartDate: restFormData.licenseStartDate || null,
        licenseEndDate: restFormData.licenseEndDate || null,
      };

      const institutionType = localStorage.getItem("InstitutionType");
      const LicenseType = localStorage.getItem("LicenseType");

      await setDoc(doc(firestore, "Institutional", uid), {
        uid,
        email: workEmail,
        createdAt: new Date().toISOString(),
        ...instituteData,
        institutionType: institutionType || undefined,
        LicenseType: LicenseType || undefined,
        isInstitute: true,
        approved: "pending",
      });
      await setDoc(doc(firestore, "users", uid), {
        GainedPoints: [],
        MessagesSeen: false,
        all_notification_seen: false,
        bio: "",
        chapters: 0,
        courses: [],
        created_at: new Date(),
        email: workEmail,
        friends: [],
        is_blocked: false,
        is_deleted: false,
        licenseType: LicenseType || null,
        name: instituteData.organizationName,
        pfp: "",
        quiz: 0,
        quizzes: [],
        saved_courses: [],
        token: "",
        uid: uid,
        user_in_chat: false,
        phone: "",
        region: "",
        isInstitute: true,
      });

      localStorage.removeItem("LicenseFor");
      localStorage.removeItem("InstitutionType");
      const savedLicenseType = localStorage.getItem("LicenseType") || "";
      localStorage.removeItem("LicenseType");
      localStorage.setItem("uid", uid);
      localStorage.setItem("institute", "true");
      localStorage.setItem("isInstitute", "true");
      localStorage.setItem("instituteId", uid);
      localStorage.setItem("instituteLicenseType", savedLicenseType);
      localStorage.setItem("licenseType", savedLicenseType);
      localStorage.removeItem(INSTITUTE_STEP3_DRAFT_KEY);
      window.dispatchEvent(new CustomEvent("authChange"));
      navigate("/institute/4");

      toast.success(
        "Registration successful! Your institutional profile has been created.",
        {
          duration: 5000,
          position: "top-center",
        },
      );
    } catch (err) {
      console.error("Registration error:", err);
      let message = "An error occurred during registration";
      switch (err.code) {
        case "auth/email-already-in-use":
          message = "This email is already registered";
          break;
        case "auth/invalid-email":
          message = "Invalid email format";
          break;
        case "auth/weak-password":
          message = "Password is too weak";
          break;
        case "auth/too-many-requests":
          message = "Too many attempts. Please try again later.";
          break;
        default:
          message = err.message;
      }
      toast.error(message, {
        duration: 5000,
        position: "top-center",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = async (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (isFormCompletelyValid() && !loading) {
        handleSave();
      } else {
        const errors = getFormErrors();
        if (errors.length > 0) {
          toast.error(errors[0], {
            duration: 4000,
            position: "top-center",
          });
        }
      }
    }
  };

  const showSubmitHint = isFormCompletelyValid() && !loading;

  return (
    <div className="institute-step-3" onKeyDown={handleKeyDown}>
      <Toaster position="top-center" />

      <div className="inststep3Parent">
        <div className="inst3heading">
          <h2>
            <span>Step 3: </span>Institutional Access Request Form
          </h2>
        </div>

        {/* Floating hint when form is valid */}
        {showSubmitHint && (
          <div
            style={{
              position: "fixed",
              top: "clamp(96px, 14vw, 120px)",
              left: "50%",
              transform: "translateX(-50%)",
              backgroundColor: "#05233c",
              color: "white",
              padding: "12px 28px",
              borderRadius: "8px",
              fontSize: "15px",
              fontWeight: "500",
              zIndex: 1000,
              boxShadow: "0 4px 14px rgba(255, 117, 5, 0.3)",
              pointerEvents: "none",
            }}
          >
            Press <strong>Enter</strong> to submit your request
          </div>
        )}

        <form onSubmit={(e) => e.preventDefault()}>
          <div className="inststep1Block position_Realative_Set">
            <div className="instblock1">
              <CustomInput
                label="Organization Business License:"
                placeholder="Enter Business License"
                width="80%"
                height="20px"
                value={formData.organizationBusinessLicense}
                onChange={handleInputChange("organizationBusinessLicense")}
              />
            </div>
            <div className="instblock1 position_Absolute_set">
              <h1>1</h1>
              <p>Organization Identification</p>
              <p>Required fields:</p>
            </div>
          </div>

          <div className="organizationMain">
            <div className="inststap2Block">
              <CustomInput
                label="Organization name:"
                placeholder="Enter Organization Name"
                width="25%"
                height="20px"
                labelPosition="top"
                value={formData.organizationName}
                onChange={handleInputChange("organizationName")}
              />
              <CustomInput
                label="Organization Type:"
                labelPosition="top"
                width="25%"
                isDropdown={true}
                options={ORGANIZATION_TYPES}
                placeholder="Select organization type..."
                value={formData.organizationType}
                onChange={handleInputChange("organizationType")}
              />
              <CustomInput
                label="Country:"
                labelPosition="top"
                width="25%"
                isDropdown={true}
                options={filteredCountries} // ← use this instead of countries
                placeholder="Select country..."
                value={formData.country}
                onChange={handleInputChange("country")}
              />
              <CustomInput
                label="City:"
                labelPosition="top"
                width="25%"
                isDropdown={true}
                options={
                  formData.country ? getCitiesByCountry(formData.country) : []
                }
                placeholder={
                  formData.country ? "Select city..." : "Select country first"
                }
                value={formData.city}
                onChange={handleInputChange("city")}
                disabled={!formData.country}
              />
            </div>
          </div>

          <div className="inststap3Block">
            <CustomInput
              label="Organization Address:"
              placeholder="Enter Organization Address"
              width="40%"
              height="20px"
              labelPosition="left"
              value={formData.organizationAddress}
              onChange={handleInputChange("organizationAddress")}
            />
            <CustomInput
              label="Organization P.O BOX:"
              placeholder="Enter P.O Box"
              width="40%"
              height="20px"
              labelPosition="left"
              value={formData.organizationPOBox}
              onChange={handleInputChange("organizationPOBox")}
            />
          </div>

          <div className="inststap4Block">
            <CustomInput
              label="Organization website:"
              placeholder="Enter Website URL[](http://...)"
              width="55%"
              height="20px"
              labelPosition="left"
              value={formData.organizationWebsite}
              onChange={handleInputChange("organizationWebsite")}
            />
          </div>

          <div className="inststap2Block inststep3_row_three">
            <CustomInput
              label="Seat count:"
              placeholder="e.g. 34"
              width="100%"
              height="20px"
              labelPosition="top"
              type="text"
              inputMode="numeric"
              value={formData.seatCount}
              onChange={handleInputChange("seatCount")}
            />
            <div className="inststep3_logo_block inststep3_logo_inline">
              <label className="custom-input-label label-align-left">Organization logo:</label>
              <div className="inststep3_logo_row">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="inststep3_file_input"
                />
                {(logoPreviewUrl || formData.organizationLogo) && (
                  <div className="inststep3_logo_preview_wrap">
                    <img
                      src={logoPreviewUrl || formData.organizationLogo}
                      alt="Organization logo preview"
                      className="inststep3_logo_preview"
                    />
                    <button
                      type="button"
                      className="inststep3_logo_clear"
                      onClick={clearLogo}
                      aria-label="Remove logo"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="inststap2Block inststep3_row_three">
            <CustomInput
              label="License start date:"
              labelPosition="top"
              width="100%"
              type="date"
              value={formData.licenseStartDate}
              onChange={handleInputChange("licenseStartDate")}
            />
            <CustomInput
              label="License end date:"
              labelPosition="top"
              width="100%"
              type="date"
              value={formData.licenseEndDate}
              onChange={handleInputChange("licenseEndDate")}
            />
          </div>

          <div className="inststap5Block">
            <h1>2</h1>
            <p>Primary Contact Information</p>
            <p>Required fields:</p>
          </div>

          <div className="inststap2Block">
            <CustomInput
              label="Full name:"
              placeholder="Enter Full Name"
              width="25%"
              height="20px"
              labelPosition="top"
              value={formData.fullName}
              onChange={handleInputChange("fullName")}
            />
            <CustomInput
              label="Job title / role:"
              placeholder="Enter Job Title"
              width="25%"
              height="20px"
              labelPosition="top"
              value={formData.jobTitle}
              onChange={handleInputChange("jobTitle")}
            />
            <div className="inst_phone_input_wrapper custom-input-wrapper label-top">
              <label className="custom-input-label label-align-left">Phone number :</label>
              <PhoneInput
                country="us"
                value={formData.phoneNumber}
                onChange={(phone) =>
                  setFormData((prev) => ({ ...prev, phoneNumber: phone || "" }))
                }
                placeholder="Enter phone number"
                excludeCountries={["il"]}
                inputClass="inst_phone_input_el"
                containerClass="inst_phone_input_container"
                buttonClass="inst_phone_input_btn"
              />
            </div>
          </div>

          <div className="b2bPassword">
            <div className="inststap2Block inststap2Block6">
              <CustomInput
                label="Work email (no personal domains):"
                placeholder="Enter Work Email"
                width="75%"
                height="20px"
                labelPosition="left"
                type="email"
                value={formData.workEmail}
                onChange={handleInputChange("workEmail")}
              />
              <CustomInput
                label="Enter New Password"
                placeholder="Enter your password"
                width="75%"
                height="20px"
                labelPosition="left"
                type="password"
                value={formData.password}
                onChange={handleInputChange("password")}
              />
            </div>
          </div>
        </form>

        <div className="institute_step3_save_wrapper">
          <button
            type="button"
            className="institute_step3_save_btn"
            onClick={handleSave}
            disabled={loading}
          >
            Save
          </button>
        </div>

        {loading && (
          <p
            style={{
              color: "var(--secondColor)",
              textAlign: "center",
              marginTop: "20px",
            }}
          >
            Creating your account... Please wait
          </p>
        )}
      </div>

      {showEmailOtpModal && (
        <div className="inst_otp_modal" onClick={() => setShowEmailOtpModal(false)}>
          <div className="inst_otp_content" onClick={(e) => e.stopPropagation()}>
            <h2 className="inst_otp_title">Verify your email</h2>
            <p className="inst_otp_subtitle">
              A 6-digit OTP has been sent to {formData.workEmail}
            </p>
            <input
              type="text"
              placeholder="Enter 6-digit OTP"
              value={emailOtp}
              onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              maxLength={6}
              className="inst_otp_input"
              autoFocus
            />
            <div className="inst_otp_buttons">
              <button
                type="button"
                className="institute_step3_save_btn"
                onClick={verifyEmailOtp}
                disabled={loading || emailOtp.length !== 6}
              >
                {loading ? "Verifying..." : "Verify & Continue"}
              </button>
              <button
                type="button"
                className="inst_otp_cancel_btn"
                onClick={() => {
                  setShowEmailOtpModal(false);
                  setEmailOtp("");
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
