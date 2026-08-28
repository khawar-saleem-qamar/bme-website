import React, { useEffect } from "react";
import "./auth.css";
import logo from "../../assets/MainLogo.png";
import { useNavigate } from "react-router-dom";
import { collection, doc, setDoc } from "firebase/firestore";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { firestore } from "../../firebase";
import { hasUsedTasteOnce } from "../../utils/tasteSystem";

const DESIGN_WIDTH = 1750;

const ChooseAuth = () => {
  const navigate = useNavigate();
  const userId = localStorage.getItem("institutionalUserId");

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


  const handleinstNavigate = async () => {
    navigate("/learn-institutional-license");

    localStorage.setItem("institute", "true");
    console.log("id", localStorage.getItem("Institution"));
  };

  const handleIndividual = () => {
    localStorage.setItem("individual", "true");
    // From auth chooser: taste once, then free-trial signup (never loop back to /auth)
    if (hasUsedTasteOnce()) {
      navigate("/signup?from=taste");
      return;
    }
    navigate("/taste");
  };
  const handleTutor = () => {
    localStorage.setItem("specialist", "true");
    console.log("spec", localStorage.getItem("specialist"));
    navigate("/specialist-info");
  };

  return (
    <div className="auth_page_root">
      <div className="choose_auth_logo_mained_para">
        <div className="choose_auth_collied_iron_main">
          <div className="choose_auth_collied">
            <div className="choose_auth_logo">
              <img src={logo} alt="" />
            </div>
            <div className="choose_auth_paragrapgh">
              Choose How You'll Access <span>BME</span>ssentia<span>.</span>
            </div>
          </div>
          <div className="choose_Auth_column_wise">
            <div
              className="choose_Auth_individual_line_mained"
              onClick={handleIndividual}
            >
              <div className="choose_Auth_individual_line">
                <div className="choose_auth_individual">1</div>
                <div className="choose_auth_individual_text">Individual</div>
                <div className="choose_auth_dots">.</div>
              </div>
              <div className="choose_auth_master_art">
                Master The Art of biomedical engineering as a complete system.
              </div>
              <div className="choose_auth_biomedial_text">
                Fragmented biomedical knowledge Transformed into complete
                system-level <br /> understanding.
              </div>
            </div>{" "}
            <div
              className="choose_Auth_individual_line_mained"
              onClick={handleinstNavigate}
            >
              <div className="choose_Auth_individual_line">
                <div className="choose_auth_individual">2</div>
                <div className="choose_auth_individual_text">Institution</div>
                <div className="choose_auth_dots">.</div>
              </div>
              <div className="choose_auth_master_art">
                Set the structure behind biomedical engineering education.
              </div>
              <div className="choose_auth_biomedial_text">
                Structured Workspaces, enforced pathways, institutional command
                &
                <br /> Oversight.
              </div>
            </div>
            <div
              className="choose_Auth_individual_line_mained"
              onClick={handleTutor}
            >
              <div className="choose_Auth_individual_line">
                <div className="choose_auth_individual">3</div>
                <div className="choose_auth_individual_text">Tutor</div>
                <div className="choose_auth_dots">.</div>
              </div>
              <div className="choose_auth_master_art">
                Teach BME at the highest level. Get paid for your expertise.
              </div>
              <div className="choose_auth_biomedial_text">
                You're an academic, engineer, or clinician ready to teach what you know. Join a verified network of BME specialists and build your student base on the world's only BME-dedicated platform.

              </div>
            </div>
          </div>
        </div>
      </div>
      <DynamicFooter isMid={true} />
    </div>
  );
};

export default ChooseAuth;
