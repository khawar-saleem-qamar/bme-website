import React, { useEffect } from "react";
import "./arc.css";
import knife from "../assets/t.webp";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { useNavigate } from "react-router-dom";
import { goToCheckoutPayment } from "../../utils/stripeCheckoutNav";

const DESIGN_WIDTH = 1750;

const EssentiaArch = () => {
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

  const handleRenewArchitect = () => {
    goToCheckoutPayment(navigate, "/payment/yearly");
  };
  const handleDowngrade = () => {
    navigate("/bme-cycles?tab=montly-cycle"); 
  };

  return (
    <div className="essentia_arch_page_root">
      <div className="preview_bme_expectaions">
        <div className="preview_bme_text_mained">
          <div className="preview_bme_text">
            Continue as an Essentia Architect
          </div>
          <div className="preview_bme_title_companyyy">
            You’ve completed a full year with unrestricted access and direct
            influence inside <br /> BMEssentia<span>.</span>
          </div>
        </div>
        <div onClick={handleRenewArchitect} className="bme_yearly_img_mained_climb suplly_mania_set">
          <div className="bme_star_point_text supplu_clown">1)</div>
          <div className="bme_yearly_img_mained">
            <div className="bme_yearly_img supply_knife_sand">
              <img src={knife} alt="" />
            </div>
            <div className="bme_yearly_assistance bme_preview_iron">
              Yearly · Essentia <span>Architect</span>
            </div>
          </div>
          <div className="bme_yealry_master_pine master_goon">
            Master <span> Biomedical Engineering completely.</span>
          </div>
          <div className="bme_yearlu_jonathan pine_last_roxana">
            Unlock the full BMEssentia system. Step into Essentia Architect
            status, with complete access and direct influence on how the
            platform evolves.
          </div>
          <div className="bme_yealry_button_text_clime master_gone_roxana">
            <button>Renew Architect Access</button>
          </div>
        </div>
        <div className="bme_ask_lime_mained">
          <div className="bme_ask_lime">
            <div className="bme_Ask_canva">
              Most Architects choose to continue yearly.
            </div>
            <div className="bme_ask_canva_text">
              Your progress, access history, and Architect status remain
              preserved.
            </div>
          </div>
          <div className="bme_downgrade_bme">
            <button onClick={handleDowngrade}>downgrade to monthly</button>
          </div>
        </div>
      </div>
      <DynamicFooter  />
    </div>
  );
};

export default EssentiaArch;
