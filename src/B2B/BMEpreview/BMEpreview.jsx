import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import "./preview.css";
import "../../Pages/Home/home.css";
import knife from "../assets/t.webp";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { firestore } from "../../firebase";
import { doc, getDoc } from "firebase/firestore";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import { markTrialDay4Shown } from "../../utils/freeTrialUpsell";
import { trackTrialUpsellEvent } from "../../utils/tasteSystem";
import { goToCheckoutPayment } from "../../utils/stripeCheckoutNav";

const DESIGN_WIDTH = 1750;

const TRIAL_UPSELL_HEADINGS = {
  headerText: "You're just getting started.",
  subtitle:
    "You've felt how this works. Here's how to keep going — pick the path that fits where you're headed.",
};

/**
 * 4-plan preview / free-trial upsell.
 *
 * Existing route callers (/bme-preview, ?upsell=day4|day7, ?tab=complete-cycle)
 * keep working. Optional props support embed / custom headings without breaking them.
 */
const BMEpreview = ({
  mode,
  headerText: headerTextProp,
  subtitle: subtitleProp,
  dismissible: dismissibleProp,
  showHeader: showHeaderProp,
  showFooter: showFooterProp,
  backgroundVariant: backgroundVariantProp,
  hideMainHeading = false,
  embed = false,
  onDismiss,
} = {}) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const upsellParam = searchParams.get("upsell"); // day4 | day7 | null
  const resolvedMode =
    mode ||
    (upsellParam === "day4"
      ? "day4"
      : upsellParam === "day7"
        ? "day7"
        : embed
          ? "embed"
          : "default");

  const isDay4 =
    resolvedMode === "day4" ||
    (resolvedMode === "default" && upsellParam === "day4");
  const isDay7 =
    resolvedMode === "day7" ||
    (resolvedMode === "default" && upsellParam === "day7");
  const isTrialUpsell = isDay4 || isDay7;
  // Day4 = dismissible close; day7 + plain /bme-preview (trial end) = hard (no X)
  const isTrialHard =
    isDay7 ||
    (resolvedMode === "default" && !upsellParam && !embed);

  const showClose =
    typeof dismissibleProp === "boolean"
      ? dismissibleProp
      : isDay4;
  const showHeader =
    typeof showHeaderProp === "boolean"
      ? showHeaderProp
      : !embed;
  const showFooter =
    typeof showFooterProp === "boolean"
      ? showFooterProp
      : !embed;

  const backgroundVariant =
    backgroundVariantProp ||
    (isTrialUpsell ? "header" : embed ? "subscription" : "default");

  const [previousStackMeta, setPreviousStackMeta] = useState({
    stackId: null,
    isFreeTrial: false,
  });
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    if (isDay4) {
      markTrialDay4Shown();
    }
  }, [isDay4]);

  // Same scroll → navbar background behavior as other platform routes
  useEffect(() => {
    if (!showHeader) return undefined;
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [showHeader]);

  useEffect(() => {
    let cancelled = false;
    const uid = localStorage.getItem("uid");
    if (!uid) return;

    const run = async () => {
      try {
        const userRef = doc(firestore, "users", uid);
        const userSnap = await getDoc(userRef);
        if (cancelled || !userSnap.exists()) return;
        const data = userSnap.data();
        const selected = data.selectedPrebuildStack;
        if (!selected?.stackId || !selected.customStack) return;

        const stackRef = doc(
          firestore,
          "users",
          uid,
          "customStack",
          selected.stackId,
        );
        const stackSnap = await getDoc(stackRef);
        if (cancelled || !stackSnap.exists()) return;
        const stackData = stackSnap.data();

        setPreviousStackMeta({
          stackId: selected.stackId,
          isFreeTrial: !!stackData.isFreeTrialStack,
        });
      } catch (err) {
        if (!cancelled) {
          console.error("BMEpreview: load previous stack meta", err);
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (embed) return undefined;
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
  }, [embed]);

  const isCompleteCycle = searchParams.get("tab") === "complete-cycle";

  const defaultContent = {
    headerText: "Your BMEssentia Preview Is Complete.",
    subtitle: (
      <>
        You've seen how learning works inside BMEssentia<span>.</span> Choose
        how you want to continue<span>.</span>
      </>
    ),
    monthlyCards: [
      {
        id: 1,
        title: (
          <>
            Continue <span>the preview's learning stack.</span>
          </>
        ),
        description:
          "Turn the 7-day focused preview stack into your first monthly learning stack, add more courses and devices to it & continue from where you left off.",
        buttonText: "Continue Monthly",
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
      {
        id: 3,
        title: (
          <>
            Build your own <span>learning stack</span>
          </>
        ),
        description:
          "Choose your own courses and medical devices, shape your first learning stack exactly around your interests before you begin.",
        buttonText: "Build New Monthly Stack",
      },
    ],
    yearlyButtonText: "Become an Essentia Architect",
  };

  const completeCycleContent = {
    headerText: "Your 30-Day Learning Cycle Is Complete.",
    subtitle:
      "You've made real progress during this cycle. Decide how you'd like to continue building on it.",
    monthlyCards: [
      {
        id: 1,
        title: (
          <>
            {" "}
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
      {
        id: 2,
        title: (
          <>
            Modify <span>your previous learning stack</span>{" "}
          </>
        ),
        description:
          "Keep what's working and adjust your stack by swapping courses or devices.",
        buttonText: "Modify Stack",
      },
      {
        id: 3,
        title: (
          <>
            Create <span>a new learning stack</span>{" "}
          </>
        ),
        description:
          "Begin a new monthly cycle and explore different biomedical engineering topics.",
        buttonText: "Create New Stack",
      },
    ],
    yearlyButtonText: "Upgrade to Essentia Architect",
  };

  let content = isCompleteCycle ? completeCycleContent : defaultContent;
  if (isTrialUpsell) {
    content = {
      ...content,
      headerText: TRIAL_UPSELL_HEADINGS.headerText,
      subtitle: TRIAL_UPSELL_HEADINGS.subtitle,
    };
  }
  if (resolvedMode === "embed" || embed) {
    content = {
      ...content,
      headerText: "",
      subtitle:
        subtitleProp ||
        "You're on your free trial — here's how to keep going.",
    };
  }
  if (headerTextProp != null) content = { ...content, headerText: headerTextProp };
  if (subtitleProp != null) content = { ...content, subtitle: subtitleProp };

  const setStackAndGoToPayment = (stackType) => {
    localStorage.setItem("stack", stackType);
    if (isDay4) {
      trackTrialUpsellEvent("trial_upsell_day4_clicked", { source: "day4" });
      localStorage.setItem("bme_paid_source", "day4");
    } else if (isDay7) {
      trackTrialUpsellEvent("trial_upsell_day7_clicked", { source: "day7" });
      localStorage.setItem("bme_paid_source", "day7");
    } else if (isTrialHard) {
      localStorage.setItem("bme_paid_source", "after_trial");
      trackTrialUpsellEvent("trial_upsell_day7_clicked", { source: "after_trial" });
    } else {
      localStorage.setItem("bme_paid_source", "mid_trial");
    }
    goToCheckoutPayment(navigate, "/payment/monthly");
  };

  const handleCard1Click = () => {
    if (previousStackMeta.stackId && previousStackMeta.isFreeTrial) {
      setStackAndGoToPayment("freeTrialContinue");
      return;
    }

    if (previousStackMeta.stackId && !previousStackMeta.isFreeTrial) {
      setStackAndGoToPayment("previousStack");
      return;
    }

    setStackAndGoToPayment("previewStack");
  };

  const handleCard2Click = () => {
    setStackAndGoToPayment("prebuildStack");
  };

  const handleCard3Click = () => {
    setStackAndGoToPayment("customStack");
  };

  const handleYearlyClick = () => {
    if (isDay4) {
      trackTrialUpsellEvent("trial_upsell_day4_clicked", {
        source: "day4",
        plan: "yearly",
      });
      localStorage.setItem("bme_paid_source", "day4");
    } else if (isDay7) {
      trackTrialUpsellEvent("trial_upsell_day7_clicked", {
        source: "day7",
        plan: "yearly",
      });
      localStorage.setItem("bme_paid_source", "day7");
    } else if (isTrialHard) {
      localStorage.setItem("bme_paid_source", "after_trial");
      trackTrialUpsellEvent("trial_upsell_day7_clicked", {
        source: "after_trial",
        plan: "yearly",
      });
    } else {
      localStorage.setItem("bme_paid_source", "mid_trial");
    }
    goToCheckoutPayment(navigate, "/payment/yearly");
  };

  const handleCloseDay4 = () => {
    markTrialDay4Shown();
    if (typeof onDismiss === "function") {
      onDismiss();
      return;
    }
    navigate("/userDashboard", { replace: true });
  };

  const MonthlyCard = ({ id, title, description, buttonText }) => {
    let onClick;

    if (!isCompleteCycle) {
      if (id === 1) onClick = handleCard1Click;
      else if (id === 2) onClick = handleCard2Click;
      else if (id === 3) onClick = handleCard3Click;
    } else {
      if (id === 1) onClick = handleCard2Click;
      else if (id === 2) onClick = handleCard1Click;
      else if (id === 3) onClick = handleCard3Click;
    }

    return (
      <div className="preview_bme_text_mained_life">
        <div className="preview_bme_countss">{id})</div>
        <div className="preview_bme_montly">Monthly</div>
        <div className="preview_bme_month">{title}</div>
        <div className="preview_bme_focused">{description}</div>
        <div className="preview_bme_button_sip">
          <button onClick={onClick}>{buttonText}</button>
        </div>
      </div>
    );
  };

  const rootClass = [
    "bme_preview_page_root",
    showHeader ? "bme_preview_page_root--with-header" : "",
    embed ? "bme_preview_page_root--embed" : "",
    backgroundVariant === "header"
      ? "bme_preview_page_root--bg-header"
      : "",
    backgroundVariant === "subscription"
      ? "bme_preview_page_root--bg-subscription"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const showHeadingBlock =
    !hideMainHeading &&
    !(embed || resolvedMode === "embed") &&
    !!content.headerText;

  return (
    <div className={rootClass}>
      {showHeader && (
        <div className="navbarMain">
          <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
            <div className="nabarHomeMain">
              <div className="navbarHome">
                <NavBarImg />
                <div className="navbarHead">
                  <NavBar />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showClose && (
        <button
          type="button"
          className="bme_preview_close"
          onClick={handleCloseDay4}
          aria-label="Close"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          >
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      )}

      <div className="preview_bme_expectaions">
        <div className="preview_bme_text_mained">
          {showHeadingBlock && (
            <div className="preview_bme_text">{content.headerText}</div>
          )}
          {content.subtitle && (
            <div className="preview_bme_title">{content.subtitle}</div>
          )}
        </div>

        <div className="preview_bme_raza">
          <div className="preview_bme_text_mained_classify">
            {content.monthlyCards.slice(0, 2).map((card) => (
              <MonthlyCard key={card.id} {...card} />
            ))}
          </div>

          <div className="preview_bme_text_mained_classify">
            <MonthlyCard {...content.monthlyCards[2]} />

            <div className="bme_yearly_img_mained_climb kilo_knide max-wisth-set-container">
              <div className="bme_star_point_text">4)</div>
              <div className="bme_yearly_img_mained">
                <div className="bme_yearly_img">
                  <img src={knife} alt="" />
                </div>
                <div className="bme_yearly_assistance bme_preview_iron">
                  Yearly · Essentia <span>Architect</span>
                </div>
              </div>
              <div className="bme_yealry_master_pine master_goon">
                Master <span>Biomedical Engineering completely.</span>
              </div>
              <div className="bme_yearlu_jonathan">
                Unlock the full BMEssentia system. Step into Essentia Architect
                status, with complete access and direct influence on how the
                platform evolves.
              </div>
              <div className="bme_yealry_button_text_clime">
                <button onClick={handleYearlyClick}>
                  {content.yearlyButtonText}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      {showFooter && <DynamicFooter />}
    </div>
  );
};

export default BMEpreview;
