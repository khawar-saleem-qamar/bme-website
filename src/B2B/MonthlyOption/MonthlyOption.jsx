import React, { useLayoutEffect } from "react";
import "./MonthlyOption.css";
import { useNavigate, useSearchParams } from "react-router-dom";
import knife from "../assets/t.webp";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { goToCheckoutPayment } from "../../utils/stripeCheckoutNav";

const DESIGN_WIDTH = 1750;

const MonthlyOption = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const LearnNaviagte = () => {
    navigate("/learn-stack-system");
  };

  const handleCardButton = (cardId) => {
    // Same flow as BMECycles higher tab: set localStorage "stack" then go to payment.
    // Success page redirects based on "stack":
    //   customStack   → /stack/prebuild-stack?tab=choose (create new stack)
    //   prebuildStack → /stack/prebuild-stack (prebuilt stack)
    if (cardId === 1) {
      localStorage.setItem("stack", "customStack");
    } else if (cardId === 2) {
      localStorage.setItem("stack", "prebuildStack");
    }
    goToCheckoutPayment(navigate, "/payment/monthly");
  };

  const defaultContent = {
    headerText: (
      <>
        <span> Choose which </span> monthly option{" "}
        <span>
          {" "}
          you'd like to start your <br />
          BMEssentia Experience with.
        </span>
      </>
    ),
    monthlyCards: [
      {
        id: 1,
        title: (
          <>
            Build your own <span>learning stack</span>
          </>
        ),
        description:
          "Choose your own courses and medical devices, shape your first learning stack exactly around your interests before you begin.",
        buttonText: "Build New Monthly Stack",
      },
      {
        id: 2,
        title: (
          <>
            <span>Learn with</span> a proven structure
          </>
        ),
        description: (
          <>
            Choose <span>1/5</span> expertly built learning stacks, each
            designed around a core biomedical engineering focus.
          </>
        ),
        buttonText: "Choose a Pre-Built Stack",
      },
    ],
    yearlyButtonText: "Become an Essentia Architect",
  };

  const content = defaultContent;

  const MonthlyCard = ({ id, title, description, buttonText }) => (
    <div className="preview_bme_text_mained_life">
      <div className="preview_bme_countss">{id})</div>
      <div className="preview_bme_montly">Monthly</div>
      <div className="preview_bme_month">{title}</div>
      <div className="preview_bme_focused">{description}</div>
      <div className="preview_bme_button_sip">
        <button onClick={() => handleCardButton(id)}>{buttonText}</button>
      </div>
    </div>
  );

  useLayoutEffect(() => {
    const updateScale = () => {
      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty(
        "--scale",
        String(scaleFactor)
      );
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  const previousNavigate = () => {
    navigate("/bme-experience");
  };

  return (
    <div className="monthly_option_page_root">
      <div className="preview_bme_expectaions">
        <div className="preview_bme_text_mained">
          <div className="preview_bme_text">{content.headerText}</div>
        </div>
        <div style={{ height: "30px" }}></div>
        <div className="preview_bme_raza">
          <div className="preview_bme_text_mained_classify">
            {content.monthlyCards.slice(0, 2).map((card) => (
              <MonthlyCard key={card.id} {...card} />
            ))}
          </div>
        </div>
        <div className="preview_bme_month" onClick={LearnNaviagte}>
          Learn How the BMEssentia Stack System Works
        </div>
        <div className="bme_last_Section_button margin-rgiht_finsih">
          <button onClick={previousNavigate}>Previous page </button>
        </div>
      </div>
      <DynamicFooter />
    </div>
  );
};

export default MonthlyOption;