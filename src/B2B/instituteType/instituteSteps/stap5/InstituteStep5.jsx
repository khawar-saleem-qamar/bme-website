// InstituteStep5.jsx
import React, { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import "./step.css";
import CustomInput from "../step3/custominput";
import CustomCheckbox from "./CustomCheckbox";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { firestore } from "../../../../firebase";
import toast, { Toaster } from "react-hot-toast";

const InstituteStep5 = forwardRef((props, ref) => {
  const [institutionPreference, setInstitutionPreference] = useState("");
  const [checkboxValues, setCheckboxValues] = useState({
    completionTracking: false,
    usageAnalytics: false,
    exportableReports: false,
    brandedCertificates: false,
    multipleAdmins: false,
  });
  const [loading, setLoading] = useState(false);

  const selectedReportingCount = Object.values(checkboxValues).filter(Boolean).length;
  const isFormValid = institutionPreference.trim() !== "" && selectedReportingCount >= 5;

  // Expose saveAndProceed so parent can save then advance when user clicks next arrow
  useImperativeHandle(ref, () => ({
    saveAndProceed: async () => {
      if (!isFormValid || loading) {
        toast.error("Please fill institution preference and select at least 5 reporting options.", {
          duration: 4000,
          position: "top-center",
        });
        throw new Error("Step 5 form invalid");
      }
      // Use only uid (current user) so we never save/load another user's data
      const uid = localStorage.getItem("uid");
      if (!uid) {
        toast.error("User ID not found.");
        throw new Error("No uid");
      }
      setLoading(true);
      const docRef = doc(firestore, "Institutional", uid);
      try {
        const snap = await getDoc(docRef);
        if (!snap.exists()) {
          toast.error("Please complete Step 3 to create your institute profile first.");
          throw new Error("Institute document does not exist");
        }
        await updateDoc(docRef, {
          step5: {
            institutionPreference,
            reportingGovernance: checkboxValues,
          },
          step5UpdatedAt: new Date().toISOString(),
        });
        toast.success("Saved successfully!", {
          duration: 4000,
          position: "top-center",
        });
      } catch (err) {
        console.error("Step 5 save error:", err);
        toast.error("Failed to save. Please try again.");
        throw err;
      } finally {
        setLoading(false);
      }
    },
  }), [institutionPreference, checkboxValues, isFormValid, loading]);

  // Load saved step 5 data on mount (so data is not lost when going back)
  useEffect(() => {
    // Use only uid (current user) so we never load another user's institute data
    const uid = localStorage.getItem("uid");
    if (!uid) return;

    const load = async () => {
      try {
        const docRef = doc(firestore, "Institutional", uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists() && docSnap.data().step5) {
          const step5 = docSnap.data().step5;
          setInstitutionPreference(step5.institutionPreference ?? "");
          if (step5.reportingGovernance) {
            setCheckboxValues((prev) => ({ ...prev, ...step5.reportingGovernance }));
          }
        }
      } catch (err) {
        console.error("Failed to load step 5:", err);
      }
    };
    load();
  }, []);

  // Scaling logic (unchanged)
  useEffect(() => {
    const updateScale = () => {
      if (window.innerWidth <= 800) {
        document.documentElement.style.removeProperty("--scale");
        return;
      }
      const scaleFactor = window.innerWidth / 2000;
      document.documentElement.style.setProperty("--scale", String(scaleFactor));
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  const handleCheckboxChange = (name, value) => {
    setCheckboxValues((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <>
      <div className="institue_fourth_Section_mained">
        <Toaster position="top-center" />

        <div className="institue_fourth_Section">
          5 <br />
          <span>
            Learning Pathway Preference <br /> <p>Required fields:</p>
          </span>
        </div>

        <div className="custom-itent_span">
          <CustomInput
            label={<>Choose your Institution's <br /> Preference:</>}
            labelAlign="center"
            labelPosition="left"
            width="50%"
            isDropdown={true}
            options={[
              "Self-paced learning",
              "Instructor-led sessions",
              "Blended approach",
              "Custom pathway",
              "Other",
            ]}
            placeholder="Select institution preference..."
            value={institutionPreference}
            onChange={(e) => setInstitutionPreference(e.target.value)}
          />
        </div>

        <div className="institue_fourth_Section_clipped">
          <div className="institue_fourth_Section">
            6 <br />
            <span>
              Reporting & Governance <br /> Needs <br /> <p>Select upto least 5:</p>
            </span>
          </div>

          <div className="institute_check_box_checked_filled">
            {[
              { name: "completionTracking", label: "Completion tracking required" },
              { name: "usageAnalytics", label: "Usage analytics required" },
              { name: "exportableReports", label: "Exportable reports (CSV / PDF)" },
              { name: "brandedCertificates", label: "Branded certificates needed" },
              { name: "multipleAdmins", label: "Multiple admins required" },
            ].map((option) => (
              <CustomCheckbox
                key={option.name}
                label={option.label}
                defaultChecked={checkboxValues[option.name]}
                onChange={(value) => handleCheckboxChange(option.name, value)}
              />
            ))}
          </div>
        </div>

        {loading && (
          <p style={{ color: "var(--secondColor)", textAlign: "center", marginTop: "20px" }}>
            Saving...
          </p>
        )}
      </div>
    </>
  );
});

InstituteStep5.displayName = "InstituteStep5";

export default InstituteStep5;