import React, { useState, useEffect, useRef, forwardRef, useImperativeHandle } from "react";
import "./step4.css";
import CustomInput from "../step3/custominput";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { firestore } from "../../../../firebase";
import toast, { Toaster } from "react-hot-toast";

const DESIGN_WIDTH = 1750;

const INTENDED_USE_OPTIONS = [
  "Teaching / Education",
  "Staff training",
  "Internal upskilling",
  "Mixed use",
];

const SEAT_RANGE_OPTIONS = [
  "25-50",
  "50–100",
  "100–250",
  "250+",
];

const LICENSE_TIER_OPTIONS = [
  "Advanced",
  "Enterprise",
  "Not sure (recommendation needed)",
];

const CONTRACT_DURATION_OPTIONS = [
  "1 month",
  "3 months",
  "1 year",
];

const InstituteStep4 = forwardRef((props, ref) => {
  const [formData, setFormData] = useState({
    intendedPrimaryUse: "",
    estimatedNumberOfUsers: "",
    preferredLicenseTier: "",
    preferredContractDuration: "",
  });
  const [loading, setLoading] = useState(false);

  const isFormValid = () =>
    Object.values(formData).every((v) => v && String(v).trim() !== "");

  // Expose saveAndProceed so parent can save then advance when user clicks next arrow
  useImperativeHandle(ref, () => ({
    saveAndProceed: () => {
      if (!isFormValid()) {
        toast.error("Please fill in all required fields.", {
          duration: 4000,
          position: "top-center",
        });
        return Promise.reject(new Error("Step 4 form invalid"));
      }
      // Use only uid (current user) so we never save/load another user's data
      const uid = localStorage.getItem("uid");
      if (!uid) {
        toast.error("User ID not found.");
        return Promise.reject(new Error("No uid"));
      }
      setLoading(true);
      const docRef = doc(firestore, "Institutional", uid);
      return getDoc(docRef)
        .then((snap) => {
          if (!snap.exists()) {
            toast.error("Please complete Step 3 to create your institute profile first.");
            throw new Error("Institute document does not exist");
          }
          return updateDoc(docRef, {
            step4: formData,
            step4UpdatedAt: new Date().toISOString(),
          });
        })
        .then(() => {
          toast.success("Step 4 data saved successfully.", {
            duration: 4000,
            position: "top-center",
          });
        })
        .catch((err) => {
          console.error("Step 4 save error:", err);
          if (err?.message !== "Institute document does not exist") {
            toast.error("Failed to save. Please try again.", {
              duration: 4000,
              position: "top-center",
            });
          }
          throw err;
        })
        .finally(() => setLoading(false));
    },
  }), [formData]);

  // Load saved step 4 data on mount (so data is not lost when going back)
  useEffect(() => {
    // Use only uid (current user) so we never load another user's institute data
    const uid = localStorage.getItem("uid");
    if (!uid) return;

    const load = async () => {
      try {
        const docRef = doc(firestore, "Institutional", uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists() && docSnap.data().step4) {
          const step4 = docSnap.data().step4;
          setFormData((prev) => ({
            ...prev,
            intendedPrimaryUse: step4.intendedPrimaryUse ?? "",
            estimatedNumberOfUsers: step4.estimatedNumberOfUsers ?? "",
            preferredLicenseTier: step4.preferredLicenseTier ?? "",
            preferredContractDuration: step4.preferredContractDuration ?? "",
          }));
        }
      } catch (err) {
        console.error("Failed to load step 4:", err);
      }
    };
    load();
  }, []);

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
    const value = e.target.value;
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <>
      <div className="institue_fourth_Section_mained">
        <Toaster position="top-center" />
        <div className="institue_fourth_Section">
          3 <br />
          <span>
            Intended Use & Scale <br /> <p>Required fields:</p>
          </span>
        </div>
        <div className="custom-itent_span">
          <CustomInput
            label={
              <>
                Intended Primary <br /> Use:
              </>
            }
            labelAlign="center"
            labelPosition="left"
            width="40%"
            isDropdown={true}
            options={INTENDED_USE_OPTIONS}
            placeholder="Select intended use..."
            value={formData.intendedPrimaryUse}
            onChange={handleInputChange("intendedPrimaryUse")}
          />{" "}
          <CustomInput
            label={
              <>
                Estimated Number of Users <br /> (seat range):
              </>
            }
            labelAlign="center"
            labelPosition="left"
            width="43%"
            isDropdown={true}
            options={SEAT_RANGE_OPTIONS}
            placeholder="Select seat range..."
            value={formData.estimatedNumberOfUsers}
            onChange={handleInputChange("estimatedNumberOfUsers")}
          />
        </div>
        <div className="institue_fourth_Section">
          4 <br />
          <span>
            License Direction (Not Final <br /> Selection) <br />{" "}
            <p>Required fields:</p>
          </span>
        </div>
        <div className="custom-itent_span">
          <CustomInput
            label={
              <>
                Preferred License <br /> Tier:
              </>
            }
            labelAlign="center"
            labelPosition="left"
            width="40%"
            isDropdown={true}
            options={LICENSE_TIER_OPTIONS}
            placeholder="Select license tier..."
            value={formData.preferredLicenseTier}
            onChange={handleInputChange("preferredLicenseTier")}
            dropUp={true}
          />{" "}
          <CustomInput
            label={
              <>
                Preferred Contract <br /> Duration:
              </>
            }
            labelAlign="center"
            labelPosition="left"
            width="40%"
            isDropdown={true}
            options={CONTRACT_DURATION_OPTIONS}
            placeholder="Select duration..."
            value={formData.preferredContractDuration}
            onChange={handleInputChange("preferredContractDuration")}
            dropUp={true}
          />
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

InstituteStep4.displayName = "InstituteStep4";

export default InstituteStep4;
