import React, { useEffect } from "react";
import "./bme.css";
import knife from "../assets/t.webp";
import { useNavigate } from "react-router-dom";
import logo from "../../assets/vite.svg";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { goToCheckoutPayment } from "../../utils/stripeCheckoutNav";

const DESIGN_WIDTH = 1750;

const BMexperience = () => {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    const updateScale = () => {
      const isCompact = window.innerWidth <= 800;
      const scaleFactor = isCompact ? 1 : window.innerWidth / DESIGN_WIDTH;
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

  const handleFreeTrial = () => {
    navigate("/signup");
  };
  const handleSubscription = () => {
    goToCheckoutPayment(navigate, "/payment/yearly");
  };

  const monthly = () => {
    navigate("/bme-monthly-start");
  };
  return (
    <div className="bme_experience_page_root">
      <div className="bme_experience_text_colume_screen">
        <div className="bme_experience_text_colume">
          <div className="bme_experience_text">
            Welcome to the BMEssentia Experience.{" "}
          </div>
          <div className="bme_steppings_text">
            You’re stepping into the only system designed to take biomedical
            engineers from learning to <br /> mastery<span>.</span> Choose how
            you want to begin<span>.</span>
          </div>
        </div>
        <div className="bme_no_credit_Card" onClick={handleFreeTrial}>
          <div className="bme_card_miles">1)</div>
          <div className="bme_no_card">No credit card required </div>
          <div className="bme_no_card_risk">
            Explore BMEssentia <span>risk-free</span>{" "}
          </div>
          <div className="bme_explore_text_mania">
            Explore BMEssentia for 7 days. Preview expert courses, medical{" "}
            <br />
            devices, and core platform features before deciding.
          </div>
          <div className="bme_start_seven_day">
            <button>Start 7-Day Preview</button>
          </div>
        </div>
        <div className="bme_or_middle">OR</div>
        <div className="privacy_term_text_blue_link">
          <div className="privacy_term_text" style={{ opacity: 0 }}>
            <div className="privacy_policy_image_set">
              <img src={logo} alt="BMEssentia logo" />
            </div>
            {currentYear} BMEssentia L.L.C, All Rights Reserved.
          </div>
          <div
            className="bme_yearly_img_mained_climb"
            onClick={handleSubscription}
          >
            <div className="bme_star_point_text">2)</div>
            <div className="bme_yearly_img_mained">
              <div className="bme_yearly_img">
                <img src={knife} alt="" />{" "}
              </div>
              <div className="bme_yearly_assistance">
                Yearly · Essentia <span>Architect</span>
              </div>
            </div>
            <div className="bme_yealry_master_pine">
              Master Biomedical Engineering <span>completely.</span>
            </div>
            <div className="bme_yearlu_jonathan">
              Unlock the full BMEssentia system and step into Essentia Architect
              status with unrestricted access & direct influence on how the
              platform evolves.
            </div>
            <div className="bme_yealry_button_text_clime">
              <button>Become an Essentia Architect</button>
            </div>
          </div>
          <div className="explore_bme_client_option_geen">
            <div className="explore_bme_client_option">
              <button onClick={monthly}>Explore Monthly Options</button>
            </div>
            {/* <div className="privacy_policy_green_tyext" onClick={LearnNaviagte}>
              Learn How the BMEssentia Stack System Works
            </div> */}
          </div>
        </div>
      </div>
      <DynamicFooter />
    </div>
  );
};

export default BMexperience;
