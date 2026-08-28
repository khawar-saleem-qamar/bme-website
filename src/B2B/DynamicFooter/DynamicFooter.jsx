import React from "react";
import "./DynamicFooter.css";
import logo from "../../assets/vite.svg";
import { useNavigate } from "react-router-dom";

const DynamicFooter = ({ isMid = false, isStart = true, isEnd = true }) => {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  const LearnNaviagte = () => {
    navigate("/learn-stack-system")
  }
  return (
    <div className="privacy_policy_auth_mained_outed">
      {isStart && (
        <div className="privacy_term_text">
          <div className="privacy_policy_image_set">
            <img
              src={logo}
              alt="BMEssentia logo"
              width={801}
              height={876}
              decoding="async"
            />
          </div>
          <span className="privacy_term_copy">
            {currentYear} BMEssentia L.L.C, All Rights Reserved.
          </span>
        </div>
      )}

      {isMid && (
        <div className="privacy_policy_auth_mained">
          <div className="privacy_term_text">Privacy Policy</div>
          <div className="privacy_term_text">Terms & Conditions</div>
        </div>
      )}

      {isEnd && (
        <div className="privacy_policy_green_tyext" onClick={LearnNaviagte}>
          Learn How the BMEssentia Stack System Works
        </div>
      )}
    </div>
  );
};

export default DynamicFooter;
