import React, { useEffect } from "react";
import "./request.css";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../firebase";

const DESIGN_WIDTH = 1750;

const BMEInstituteRequest = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const updateScale = () => {
      const scaleFactor =
        window.innerWidth <= 800 ? 1 : window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty("--scale", String(scaleFactor));
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  const navigateByLicenseType = async () => {
    const uid = localStorage.getItem("uid") || localStorage.getItem("uid");
    if (!uid) return;
    try {
      const institutionalRef = doc(firestore, "Institutional", uid);
      const snap = await getDoc(institutionalRef);
      if (!snap.exists()) {
        navigate("/dashboard/enterprise");
        return;
      }
      const licenseType = snap.data().LicenseType;
      if (licenseType === "Enterprise License") {
        navigate("/dashboard/enterprise");
      } else if (licenseType === "Advanced License") {
        navigate("/dashboard/advanced");
      } else {
        navigate("/dashboard/enterprise");
      }
    } catch (err) {
      console.error("BMEInstituteRequest license check:", err);
      navigate("/dashboard/enterprise");
    }
  };

  const handleNavigateToRequest = () => {
    navigateByLicenseType();
  };

  return (
    <div className="bme_institute_request_page_root">
      <div className="bme_institute_request_mained_height">
        <div className="bme_institute_request_mained">
          <div className="bme_institute_request">
            Institutional Request Received <span>!</span>
          </div>
          <div className="bme_institute_request_thanks">
            Thank you for your interest in institutional licensing with{" "}
            <p>
              <span>BME</span>ssentia <span>.</span>
            </p>
          </div>{" "}
        </div>
        <div className="bme_institute_request_colour">
          <div className="bme_institute_request_thanks request_mained_climed_text">
            Your submission has been securely received and is now under review
            by our institutional partnerships team.
          </div>
          <div className="bme_Request_time_br_mained_flex">
            <div className="bme_Request_time_br_mained">
              <div className="bme_Request_time_br">
                <span>1</span>
                <br />
                What Happens <br /> Next <span>?</span>
              </div>
              <div className="bme_request_tripple">
                Over the next 2–3 business days, our team will review your{" "}
                <br /> information and reach out to schedule an alignment
                discussion.
              </div>{" "}
              <div className="bme_request_tripple">
                During this process, we finalize license structure, access{" "}
                <br /> duration, learning pathways, and commercial terms to
                ensure <br /> your institution receives a configuration that
                fits its exact <br /> needs.
              </div>
            </div>
            <div className="bme_request_line_height_white"></div>{" "}
            <div className="bme_Request_time_br_mained">
              <div className="bme_Request_time_br">
                <span>2</span>
                <br />
                Temporary Dashboard <br /> Explanation<span>.</span>
              </div>
              <div className="bme_request_tripple">
                In the meantime, you now have access to a temporary <br />{" "}
                institutional Workspace.
              </div>{" "}
              <div className="bme_request_tripple">
                This Workspace allows you to understand where your institution
                will <br /> operate from, including organizational structure,
                visibility layers, and <br /> administrative flow once your
                license is activated.
              </div>{" "}
              <div className="bme_request_tripple">
                Full activation and contract-based access will be applied once{" "}
                <br /> your institutional configuration is finalized.
              </div>
            </div>
          </div>
          <div className="institute_tolly_cars">
            <button onClick={handleNavigateToRequest}>Enter Institutional Workspace</button>
          </div>
        </div>
      </div>
      <DynamicFooter />
    </div>
  );
};

export default BMEInstituteRequest;
