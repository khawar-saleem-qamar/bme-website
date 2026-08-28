import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import "./step2.css";
import crown from "../../../assets/crown.png";
import { firestore } from "../../../../firebase";

const DESIGN_WIDTH = 1950;

const InstituteStep2 = () => {
  const navigate = useNavigate();

  const [selectedLicense, setSelectedLicense] = useState(null); // "Advanced License" or "Enterprise License"
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Use only uid (current user) so we never show another user's institute data
  const uid = localStorage.getItem("uid");

  // Scaling logic
  useEffect(() => {
    const updateScale = () => {
      if (window.innerWidth <= 800) {
        document.documentElement.style.removeProperty("--scale");
        return;
      }
      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty("--scale", String(scaleFactor));
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  // Load saved license type from institute collection only. If uid exists but no institute doc, do not use localStorage.
  useEffect(() => {
    const loadLicenseType = async () => {
      if (uid) {
        try {
          const docRef = doc(firestore, "Institutional", uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data?.licenseType) {
              setSelectedLicense(data.licenseType);
            }
          }
          setLoading(false);
          return;
        } catch (err) {
          console.error("Error fetching license type:", err);
        }
      }
      // Only use localStorage when there is no uid (draft before signup)
      const fromStorage = localStorage.getItem("LicenseType");
      if (fromStorage) setSelectedLicense(fromStorage);
      setLoading(false);
    };

    loadLicenseType();
  }, [uid]);

  const handleSelectLicense = async (type) => {


    // Confirmation when changing existing selection
    if (selectedLicense && selectedLicense !== type) {
      const confirmed = window.confirm(
        `Change license type from "${selectedLicense}" to "${type}"?\n\nThis will update your previous choice.`
      );
      if (!confirmed) return;
    }

    setSaving(true);

    localStorage.setItem("LicenseType", type);
    console.log("id", localStorage.getItem("LicenseType"));
    setSaving(false);
    navigate("/institute/3");

  };

  return (
    <>
      <div className="instStap1Heading_container_moon">
        <div className="instStap1Heading_container">
          <div className="instStap1Heading">
            <h2>
              <span>Step 2: </span>Select your License Type
            </h2>
          </div>
          <div className="learn_institue_insta">
            Learning content, depth, and All Features are identical across all
            licenses.
          </div>
        </div>

        <div className="license_type_advanced_reigns_clip_word">
          {/* Advanced License Card */}
          <div className="license_type_advanced_reigns_clip"
            onClick={() => handleSelectLicense("Advanced License")}
          >
            <div
              className={`license_type_advanced_reigns ${selectedLicense === "Advanced License" ? "selected-license" : ""
                }`}
            >
              <div className="license_type_advanced_button_mained">
                <div className="license_type_advanced_button">
                  <button>Advanced License</button>
                </div>
                <div className="license_type_points">
                  Full BMEssentia access with essential organizational <br />{" "}
                  oversight.
                </div>
              </div>

              <div className="licencse_types_dots_flicked_mained">
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Access to the BMEssentia platform and Application.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Organizational dashboard & seat management.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Progress tracking & completion visibility.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Standard BMEssentia certificates.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Contract-based learning pathway control.
                  </div>
                </div>
              </div>

              <div className="license_trimmer_me">
                Designed for institutions that need clarity, structure, and{" "}
                <br /> control without complexity.
              </div>
            </div>

            <div className="license_type_advanced_button select_Advance_licensed">
              <button
                onClick={() => handleSelectLicense("Advanced License")}
                disabled={saving}
              >
                {saving ? "Saving..." : "Select Advanced License"}
              </button>
            </div>
          </div>

          {/* Enterprise License Card */}
          <div className="license_type_advanced_reigns_clip"
            onClick={() => handleSelectLicense("Enterprise License")}
          >
            <div
              className={`license_type_advanced_reigns border_licenesed_changed ${selectedLicense === "Enterprise License" ? "selected-license" : ""
                }`}
            >
              <div className="licenced_biggere_img">
                <div className="licenesed_insityite_img">
                  <img src={crown} alt="Enterprise" />
                </div>
              </div>

              <div className="license_type_advanced_button_mained">
                <div className="license_type_advanced_button border_licenesed_changed">
                  <button>Enterprise License</button>
                </div>
                <div className="license_type_points">
                  Advanced institutional access with expanded visibility,
                  <br /> reporting, and governance.
                </div>
              </div>

              <div className="licencse_types_dots_flicked_mained">
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Everything included in the Advanced License.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Time-based engagement analytics (trends over time).
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Completion and progress trend visibility.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Engagement rankings across users and content.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Deeper time-spent insights at the aggregate level.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Exportable reports (CSV / PDF) for internal use.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Branded certificates with organization identity.
                  </div>
                </div>
                <div className="licencse_types_dots_flicked">
                  <div className="licencse_types_dots"></div>
                  <div className="licencse_types_dots_flick">
                    Priority support and flexible contract configuration.
                  </div>
                </div>
              </div>

              <div className="license_trimmer_me">
                Enterprise enhances insight and reporting without <br />{" "}
                altering the learning experience.
              </div>
            </div>

            <div
              className="license_type_advanced_button select_Advance_licensed border_licenesed_changed"
            >
              <button
                onClick={() => handleSelectLicense("Enterprise License")}
                disabled={saving}
              >
                {saving ? "Saving..." : "Select Enterprise License"}
              </button>
            </div>
          </div>
        </div>

        <div className="learn_institue_insta_container_flin">
          <div className="learn_institue_insta_container">
            <div className="learn_institue_insta">
              Both Support all contract timeframes:
            </div>
            <div className="learn_support_span">
              {" "}
              <span>•</span> 1 month <span>•</span> 3 months <span>•</span> 1
              year
            </div>
          </div>{" "}
          <div className="learn_institue_insta_container">
            <div className="learn_institue_insta">
              Both Support all learning pathways:
            </div>
            <div className="learn_support_span">
              <span>•</span> Full access <span>•</span> Device Library focused{" "}
              <span>•</span> Course focused <br /> <span>•</span> Custom stack
              creation <span>•</span>
              Prebuilt stacks
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default InstituteStep2;