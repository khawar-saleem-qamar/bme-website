import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import "./cycle.css";
import knife from "../assets/t.webp";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { firestore } from "../../firebase";
import { doc, getDoc } from "firebase/firestore";
import { markStackChooseSession } from "../../utils/stackOnboarding";
import { goToCheckoutPayment } from "../../utils/stripeCheckoutNav";

const DESIGN_WIDTH = 1750;

const BMECycles = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [previousStackMeta, setPreviousStackMeta] = useState({
    stackId: null,
    isFreeTrial: false,
  });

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
          // eslint-disable-next-line no-console
          console.error("BMECycles: load previous stack meta", err);
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  // Prevent back or leaving until user selects an option
  useEffect(() => {
    const preventBack = (e) => {
      window.history.pushState(null, "", window.location.pathname + window.location.search);
    };
    window.history.pushState(null, "", window.location.pathname + window.location.search);
    window.addEventListener("popstate", preventBack);
    return () => window.removeEventListener("popstate", preventBack);
  }, []);

  const tab = searchParams.get("tab");
  const fromChooseOption = searchParams.get("from") === "choose-option";
  // tab=higher: go to payment first, then success page redirects (box 1 → prebuild, box 2 → yearly → dashboard, box 3 → custom).
  // Other tabs: go directly to stack system, no payment.
  const isHigherTab = tab === "higher";

  const handleOption1 = () => {
    if (isHigherTab) {
      localStorage.setItem("stack", "prebuildStack");
      goToCheckoutPayment(navigate, "/payment/monthly");
    } else {
      navigate("/stack/prebuild-stack");
    }
  };

  /** Second card (Modify previous) or when showYearlyCard=true this is the third card (Create new). */
  const handleOption2 = () => {
    if (isHigherTab) {
      // higher tab: cards[1] is "Create New Stack" → payment monthly, success → custom stack
      localStorage.setItem("stack", "customStack");
      goToCheckoutPayment(navigate, "/payment/monthly");
    } else {
      const stackId = previousStackMeta.stackId
        ? `&stackId=${previousStackMeta.stackId}`
        : "";
      markStackChooseSession();
      navigate(`/stack/prebuild-stack?tab=choose&from=previousStack${stackId}`);
    }
  };

  /** Third card: Create new learning stack (used when showYearlyCard is false). */
  const handleOption3 = () => {
    markStackChooseSession();
    navigate("/stack/prebuild-stack?tab=choose");
  };

  useEffect(() => {
    const updateScale = () => {
      const isCompact = window.innerWidth <= 800;
      const scaleFactor = isCompact ? 1 : window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty("--scale", String(scaleFactor));
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  // Default Data
  const defaultData = {
    header: {
      title: "Your First of Three 30-Day Learning Cycles Is Now Complete.",
      subtitle:
        "Decide how you'd like to continue building on it. Choose your next 30-day cycle path.",
      showSubtitle: true,
    },
    cards: [
      {
        count: "1)",
        monthText: (
          <>
            <span>Learn with</span> a proven structure
          </>
        ),
        description: (
          <>
            Choose <span>1/5</span> expertly built learning stacks, each
            designed around a core biomedical engineering <br /> focus.
          </>
        ),
        buttonText: "Choose a Pre-Built Stack",
        monthClass: "learning_Stack_live_mean_alot",
      },
      {
        count: "2)",
        monthText: (
          <>
            Modify{" "}
            <span>
              your previous learning <br /> stack
            </span>
          </>
        ),
        description:
          "Keep what's working and adjust your stack by swapping courses or devices.",
        buttonText: "Modify Stack",
        cardClass: "width_grip_three",
        monthClass: "learning_Stack_live_mean_alot",
      },
      {
        count: "3)",
        monthText: (
          <>
            Create <span>a new learning stack</span>
          </>
        ),
        description:
          "Choose your own courses and medical devices, shape your first learning stack exactly around your interests before you begin.",
        buttonText: "Create New Stack",
        monthClass: "learning_Stack_live_mean_alot",
      },
    ],
    showYearlyCard: false,
  };

  // Higher Tab Data
  const higherData = {
    header: {
      title: "Your 3 month Learning Cycle Is Complete.",
      subtitle: (
        <>
          You've completed <span>three</span> 30-day cycles with real skill
          acquisition. This is the natural point to either refine your learning
          path, or step into a higher level designed for long-term mastery,
          continuity, and influence<span>.</span>
        </>
      ),
      showSubtitle: true,
    },
    cards: [
      {
        count: "1)",
        monthText: (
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
        monthClass: "learning_Stack_live_mean_alot",
      },
      {
        count: "3)",
        monthText: (
          <>
            Create <span>a new learning stack</span>
          </>
        ),
        description:
          "Begin a new monthly cycle and explore different biomedical engineering topics.",
        buttonText: "Create New Stack",
        monthClass: "learning_Stack_live_mean_alot",
      },
    ],
    showYearlyCard: true,
  };

  // Monthly Cycle Tab Data
  const montlyCycleData = {
    header: {
      title: (
        <>
          <span>You're transitioning from</span> Architect access{" "}
          <span>to a focused monthly cycle.</span>
        </>
      ),
      subtitle: null,
      showSubtitle: false,
    },
    cards: [
      {
        count: "1)",
        monthText: (
          <>
            <span>Continue with</span> a focused structure
          </>
        ),
        description: (
          <>
            Select <span>1/5</span> expertly built stacks to continue your
            learning with clarity and direction.
          </>
        ),
        buttonText: "Continue Stack",
        monthClass: "learning_Stack_live_mean_alot",
      },
      {
        count: "3)",
        monthText: (
          <>
            Create <span>a new learning stack</span>
          </>
        ),
        description:
          "Begin a new monthly cycle and explore different biomedical engineering topics.",
        buttonText: "Create New Stack", monthClass: "learning_Stack_live_mean_alot",
      },
    ],
    showYearlyCard: true,
  };

  // Cycle Two Complete Tab Data (same layout as default, different header)
  const cycleTwoCompleteData = {
    ...defaultData,
    header: {
      ...defaultData.header,
      title: "Your second of Three 30-Day Learning Cycles Is Now Complete.",
    },
  };

  // Select data based on tab
  const getContentData = () => {
    switch (tab) {
      case "higher":
        return higherData;
      case "montly-cycle":
        return fromChooseOption
          ? {
              ...montlyCycleData,
              header: {
                ...montlyCycleData.header,
                title: null,
              },
            }
          : montlyCycleData;
      case "cycle-two-complete":
        return cycleTwoCompleteData;
      default:
        return defaultData;
    }
  };

  const contentData = getContentData();

  const Card = ({ data, onClick }) => (
    <div
      className={`preview_bme_text_mained_life ${data.cardClass || ""}`.trim()}
    >
      <div className="preview_bme_countss">{data.count}</div>
      <div className="preview_bme_montly">Monthly</div>
      <div className={`preview_bme_month ${data.monthClass || ""}`.trim()}>
        {data.monthText}
      </div>
      <div className="preview_bme_focused">{data.description}</div>
      <div className="preview_bme_button_sip button_fined_alot_jot">
        <button type="button" onClick={onClick}>{data.buttonText}</button>
      </div>
    </div>
  );

  const handleYearlyClick = () => {
    goToCheckoutPayment(navigate, "/payment/yearly");
  };

  const YearlyArchitectCard = () => (
    <div className="bme_yearly_img_mained_climb kilo_knide">
      <div className="bme_star_point_text">2)</div>
      <div className="bme_yearly_img_mained">
        <div className="bme_yearly_img">
          <img src={knife} alt="" />
        </div>
        <div  className="bme_yearly_assistance bme_preview_iron">
          Yearly · Essentia <span>Architect</span>
        </div>
      </div>
      <div className="bme_yealry_master_pine master_goon">
        Master <span> Biomedical Engineering completely.</span>
      </div>
      <div className="bme_yearlu_jonathan master_gin_flciker">
        Unlock the full BMEssentia system. Step into Essentia Architect status,
        with complete access and direct influence on how the platform evolves.
      </div>
      <div className="bme_yealry_button_text_clime upgrade_mania_dot_com">
        <button onClick={handleYearlyClick}>
          Upgrade to Essentia Architect
        </button>
      </div>
    </div>
  );

  return (
    <div className="bme_cycles_page_root">
      <div className="preview_bme_expectaions">
        <div className="preview_bme_text_mained">
          {contentData.header.title ? (
            <div className="preview_bme_text">{contentData.header.title}</div>
          ) : null}
          {contentData.header.showSubtitle && (
            <div className="preview_bme_title">
              {contentData.header.subtitle}
            </div>
          )}
        </div>
        <div className="preview_bme_raza">
          <div className="preview_bme_text_mained_classify">
            <div className="preview_bme_text_mainia_Set">
              <div className="preview_bme_text_mainia">
                {contentData.showYearlyCard ? (
                  <>
                    <Card data={contentData.cards[0]} onClick={handleOption1} />
                    <Card data={contentData.cards[1]} onClick={handleOption2} />
                  </>
                ) : (
                  <>
                    <Card data={contentData.cards[0]} onClick={handleOption1} />
                    <Card data={contentData.cards[2]} onClick={handleOption3} />
                  </>
                )}
              </div>
              {contentData.showYearlyCard ? (
                <YearlyArchitectCard />
              ) : (
                <Card data={contentData.cards[1]} onClick={handleOption2} />
              )}
            </div>
          </div>
        </div>
      </div>
      <DynamicFooter />
    </div>
  );
};

export default BMECycles;
