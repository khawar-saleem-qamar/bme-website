import React, { useState, useRef, useEffect } from "react";
import "./step6.css";
import CustomCheckbox from "../stap5/CustomCheckbox";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { firestore } from "../../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import { useNavigate } from "react-router-dom";

const DESIGN_WIDTH = 1900;

const MIN_TEXT_LENGTH = 50;

const checkboxOptions = [
  {
    name: "privacyPolicy",
    label: (
      <>
        I have reviewed and agree to BMEssentia's Privacy Policy and <br />{" "}
        understand how institutional and user data is handled.
      </>
    ),
    labelClassName: "last_bme_insititue",
  },
  {
    name: "institutionalReview",
    label: (
      <>
        I understand that this request initiates an institutional review and{" "}
        <br /> alignment process, including discussion of license structure,
        contract <br /> duration, learning pathways, and pricing prior to
        activation.
      </>
    ),
    labelClassName: "last_bme_insititue",
  },
  {
    name: "acknowledgment",
    label: (
      <>
        I acknowledge that platform access, pricing, and learning <br />{" "}
        configurations are finalized only after review and confirmation by the{" "}
        <br /> BMEssentia team.
      </>
    ),
    labelClassName: "last_bme_insititue",
  },
];

const InstituteStep6 = () => {
  const [overviewText, setOverviewText] = useState("");
  const [checkboxValues, setCheckboxValues] = useState({
    privacyPolicy: false,
    institutionalReview: false,
    acknowledgment: false,
  });
  const [loading, setLoading] = useState(false);
  const hasSubmitted = useRef(false);

  const allCheckboxesSelected = Object.values(checkboxValues).every(Boolean);
  const isTextValid = overviewText.trim().length >= MIN_TEXT_LENGTH;
  const isFormValid = isTextValid && allCheckboxesSelected;

  const navigate = useNavigate();

  // Load saved step 6 data on mount (so data is not lost when going back)
  useEffect(() => {
    // Use only uid (current user) so we never load another user's institute data
    const uid = localStorage.getItem("uid");
    if (!uid) return;

    const load = async () => {
      try {
        const docRef = doc(firestore, "Institutional", uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists() && docSnap.data().step6) {
          const step6 = docSnap.data().step6;
          setOverviewText(step6.institutionalOverview ?? "");
          if (step6.confirmations) {
            setCheckboxValues((prev) => ({ ...prev, ...step6.confirmations }));
          }
        }
      } catch (err) {
        console.error("Failed to load step 6:", err);
      }
    };
    load();
  }, []);

  const saveData = async () => {
    if (loading || hasSubmitted.current) return;

    // Use only uid (current user) so we never save another user's data
    const uid = localStorage.getItem("uid");
    if (!uid) return;

    const docRef = doc(firestore, "Institutional", uid);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      toast.error("Please complete Step 3 to create your institute profile first.", {
        duration: 4000,
        position: "top-center",
      });
      return;
    }

    hasSubmitted.current = true;
    setLoading(true);

    try {
      await updateDoc(docRef, {
        step6: {
          institutionalOverview: overviewText.trim(),
          confirmations: checkboxValues,
        },
        step6UpdatedAt: new Date().toISOString(),
        approved: "pending",
      });
      localStorage.setItem("intitute", "intitute");
      toast.success("Your request has been submitted successfully!", {
        duration: 5000,
        position: "top-center",
      });
      navigate("/bme-institute-request");
    } catch (err) {
      console.error("Step 6 save error:", err);
      hasSubmitted.current = false;
      toast.error("Failed to submit. Please try again.", {
        duration: 4000,
        position: "top-center",
      });
    } finally {
      setLoading(false);
    }
  };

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

  const handleCheckboxChange = (name, value) => {
    setCheckboxValues((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  return (
    <>
      <div className="institue_fourth_Section_mained">
        <Toaster position="top-center" />
        <div className="institue_fourth_color_white">
          <div className="institue_fourth_Section_filmed">
            <div className="institue_fourth_Section">
              7 <br />
              <span>
                Institutional Overview & Strategic <br /> Intent.
              </span>
            </div>
            <div className="last_bme_insititue_mained">
              <div className="last_bme_insititue">
                Kindly provide a comprehensive overview of your institution and
                its objectives.
              </div>
              <div className="last_bme_insititue">
                This may include who you are as an organization, what you do,
                the teams or
                <br />
                learners involved, and what you aim to achieve through
                BMEssentia. You may
                <br />
                also share the challenges you are addressing, the outcomes you
                are targeting,
                <br />
                and how you discovered BMEssentia.
              </div>
              <div className="last_bme_insititue">
                The more context you provide, the better we can align the
                platform, licensing <br /> structure, and learning pathways to
                your institution's goals.
              </div>
            </div>
            <textarea
              className="last_bme_insitittue_textarea_mained"
              value={overviewText}
              onChange={(e) => setOverviewText(e.target.value)}
              placeholder={`Please provide at least ${MIN_TEXT_LENGTH} characters...`}
            />
            {overviewText.trim().length > 0 && overviewText.trim().length < MIN_TEXT_LENGTH && (
              <div
                style={{
                  color: "var(--secondColor, #ff7505)",
                  fontSize: "14px",
                  marginTop: "4px",
                }}
              >
                {MIN_TEXT_LENGTH - overviewText.trim().length} more characters
                required
              </div>
            )}
          </div>
          <div className="institute_height_line_white"></div>
          <div className="institue_fourth_Section_iron">
            <div className="institue_fourth_Section">
              8 <br />
              <span>
                Review, Confirmation & <br /> Authorization
              </span>
            </div>

            <div className="institute_check_box_checked_filled custom_jine">
              {checkboxOptions.map((option) => (
                <CustomCheckbox
                  key={option.name}
                  label={option.label}
                  layoutClassName="layput_bme_insititute_column"
                  labelClassName={option.labelClassName}
                  defaultChecked={checkboxValues[option.name]}
                  onChange={(value) => handleCheckboxChange(option.name, value)}
                />
              ))}
            </div>
            <div className="institute_step6_save_wrapper">
              <div className="institute_tolly_cars">
                <button
                  type="button"
                  onClick={saveData}
                  disabled={loading || !isFormValid}
                >
                  Initiate Institutional Review
                </button>
              </div>
            </div>
            {loading && (
              <p style={{ color: "var(--secondColor)", textAlign: "center", marginTop: "8px" }}>
                Submitting...
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default InstituteStep6;