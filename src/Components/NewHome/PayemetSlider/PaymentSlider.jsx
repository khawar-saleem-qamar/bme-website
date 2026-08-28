import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import { getFunctions, httpsCallable } from "firebase/functions";
import { doc, getDoc } from "firebase/firestore";
import { auth, firestore } from "../../../firebase";
import { getStripeTestModePayload } from "../../../utils/stripeEnv";
import {
  redirectToStripeCheckout,
  rememberCheckoutReturnPath,
} from "../../../utils/stripeCheckoutNav";
import "./payment.css";
import sword from "../../../B2B/assets/t.webp";
import forword_arrow from "../../../B2B/assets/inspect.svg";

const SUBSCRIPTION_DOC_IDS = {
  "free-trial": "bmessentia_preview",
  monthly: "monthly",
  quarterly: "3month_quarterly",
  yearly: "essentia_architect_yearly",
};

const EMPTY_PLAN = {
  features: [],
  price: 0,
  buttonText: "",
};

const PaymentSlider = () => {
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasUsedFreeTrial, setHasUsedFreeTrial] = useState(false);
  const [checkingFreeTrialStatus, setCheckingFreeTrialStatus] = useState(false);
  const [freeTrialData, setFreeTrialData] = useState(EMPTY_PLAN);
  const [monthlyData, setMonthlyData] = useState(EMPTY_PLAN);
  const [quarterlyData, setQuarterlyData] = useState(EMPTY_PLAN);
  const [yearlyData, setYearlyData] = useState(EMPTY_PLAN);
  const viewportRef = useRef(null);
  const slideRefs = useRef([]);

  const freeTrial = [
    "Guided access to selected biomedical engineering courses and medical device masterclasses through a prebuilt Starter Stack.",
    "Access to 2 BMESSENTIALS Series modules, structured cognitive frameworks designed to introduce how biomedical engineering actually works, helping you navigate the field with mental clarity, structural coherence, and professional mastery.",
    "Experience tap-to-expand slide explanations, structured device breakdowns, and AI-supported study tools.",
    "Read-only access to daily BME news and a preview of the private global community.",
    "Designed to help you understand the platform structure before building your own learning path.",
  ];

  const monthly = [
    "Build a custom learning stack with 4 Master BME courses, 1 Expand Your Expertise course, and 10 medical devices for the cycle",
    "Choose 5 BMESSENTIALS Series modules (biomedical-engineering-specific mental models and cognitive frameworks that build structural understanding and guide how you think, interpret difficulty, and progress in BME)",
    "Expert-level biomedical engineering courses supported by thousands of custom slides with integrated explanations",
    "Medical devices studied as complete systems, deconstructed across engineering, physics, design, and clinical function",
    "Full access to AI-supported study tools, 5000+ quiz questions, notes, voice narration, and smart search within your active stack",
    "Access to the portfolio builder, daily BME news, and private community during the learning cycle",
  ];

  const quarterly = [
    "Complete freedom across three separate 30-day cycles, each with its own learning direction and focus",
    "Rebuild your learning stack every month while maintaining a consistent long-term study intent",
    "Access to courses, devices, slides, and AI-supported study tools within a stable learning framework",
    "Choose 5 BMESSENTIALS Series modules per cycle — structured cognitive libraries that reinforce mental clarity, coherence, and professional judgment as you navigate different domains",
    "Progress preserved across courses, medical devices, practice questions, notes, and portfolio work",
    "Continuous access to daily BME news and the private global community across all three cycles",
  ];

  const yearly = [
    "Full access to all BMEssentia courses, medical devices, slides, AI study tools, quizzes, notes, voice narration, smart search, portfolio builder, daily BME news, private community, and all future platform releases.",
    "Complete access to the entire BMESSENTIALS Series library, including biomedical-engineering–specific mental models, cognitive frameworks, calibration systems, and professional judgment protocols.",
    "Unlimited creation, editing, and removal of Focus Stacks to organize learning goals without restricting access to any content.",
    "Access to 22+ expert biomedical engineering courses, including exclusive programs in finance, medical device sales, and medical device import/export.",
    "Access to 70+ medical devices fully deconstructed across engineering principles, physical operation, design architecture, and clinical function.",
    "Use of the full advanced study system, including 5,000+ practice questions, AI-supported study tools, tap-to-expand explanation system and more.",
    "Permanent Essentia Architect status with a visible Architect badge across the platform and early access to new content and system updates.",
    "Founder-level access through monthly private Architect meetings, a private Architect group, and direct participation in discussions influencing platform direction.",
  ];

  useEffect(() => {
    let cancelled = false;

    const fetchPlan = async (docId) => {
      const ref = doc(firestore, "subscription_Set", docId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const d = snap.data();
        return {
          features: Array.isArray(d.features) ? d.features : [],
          price: typeof d.price === "number" ? d.price : 0,
          buttonText: typeof d.buttonText === "string" ? d.buttonText : "",
        };
      }
      return { ...EMPTY_PLAN };
    };

    const run = async () => {
      try {
        const [freeData, monthlyPlan, quarterlyPlan, yearlyPlan] =
          await Promise.all([
            fetchPlan(SUBSCRIPTION_DOC_IDS["free-trial"]),
            fetchPlan(SUBSCRIPTION_DOC_IDS.monthly),
            fetchPlan(SUBSCRIPTION_DOC_IDS.quarterly),
            fetchPlan(SUBSCRIPTION_DOC_IDS.yearly),
          ]);
        if (cancelled) return;
        setFreeTrialData(freeData);
        setMonthlyData(monthlyPlan);
        setQuarterlyData(quarterlyPlan);
        setYearlyData(yearlyPlan);
      } catch (err) {
        console.error("Error fetching payment plans:", err);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const checkFreeTrialUsage = async () => {
      if (!user) {
        setHasUsedFreeTrial(false);
        setCheckingFreeTrialStatus(false);
        return;
      }
      setCheckingFreeTrialStatus(true);
      try {
        const userDocRef = doc(firestore, "users", user.uid);
        const userDocSnap = await getDoc(userDocRef);
        if (!userDocSnap.exists() || cancelled) return;
        const userData = userDocSnap.data();
        const subscriptionPlan = userData.subscriptionPlan?.plan;
        const freeTrialExpired = userData.freeTrialExpired === true;
        setHasUsedFreeTrial(
          subscriptionPlan === "free_trial" || freeTrialExpired,
        );
      } catch (err) {
        console.error("Error checking free trial usage:", err);
      } finally {
        if (!cancelled) {
          setCheckingFreeTrialStatus(false);
        }
      }
    };

    checkFreeTrialUsage();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleCheckout = async (planId, planSlug) => {
    if (planId === SUBSCRIPTION_DOC_IDS["free-trial"] && hasUsedFreeTrial) {
      setError("Free trial is already used on this account.");
      return;
    }
    if (!user) {
      if (planSlug === "free-trial" || planId === SUBSCRIPTION_DOC_IDS["free-trial"]) {
        navigate("/signup");
        return;
      }
      rememberCheckoutReturnPath(undefined, { force: true });
      navigate(`/login?redirect=/payment/${planSlug}`);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Free trial: Firestore only — no Stripe
      if (planSlug === "free-trial" || planId === SUBSCRIPTION_DOC_IDS["free-trial"]) {
        const { activateFreeTrial } = await import("../../../utils/activateFreeTrial");
        await activateFreeTrial(user.uid);
        localStorage.setItem("uid", user.uid);
        navigate("/success?plan_type=free-trial", { replace: true });
        return;
      }

      let useExternalDiscount = false;
      const userDocRef = doc(firestore, "users", user.uid);
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        const userData = userDocSnap.data();
        const extDiscount = userData.externaluserdisocunt;
        if (
          extDiscount &&
          extDiscount.value &&
          extDiscount.type === "percentage"
        ) {
          useExternalDiscount = true;
        }
      }

      const functions = getFunctions();
      const createCheckoutSession = httpsCallable(
        functions,
        "createCheckoutSession",
      );
      const result = await createCheckoutSession({
        planId,
        userId: user.uid,
        couponCode: null,
        useExternalDiscount,
        ...getStripeTestModePayload(),
      });
      const { url } = result.data;
      if (url) {
        redirectToStripeCheckout(url);
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (err) {
      console.error("Checkout error:", err);
      setError(err.message || "An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const isFreeTrialLocked = Boolean(user) && hasUsedFreeTrial;
  const freeTrialButtonText = loading
    ? "Processing..."
    : checkingFreeTrialStatus
      ? "Checking eligibility..."
      : isFreeTrialLocked
        ? "Free Trial Already Used"
        : freeTrialData.buttonText || "Start My Journey";

  const slides = [
    {
      id: "free-trial",
      accent: "green",
      buttonText: freeTrialButtonText,
      onClick: () =>
        handleCheckout(SUBSCRIPTION_DOC_IDS["free-trial"], "free-trial"),
      content: (
        <div className="freePlanCard">
          <h1>
            <span>BME</span>ssentia Preview (<p>7-DAY</p> STARTER STACK)
          </h1>
          <h1>
            Price: <span className="paymentSpan">$</span>
            {(typeof freeTrialData?.price === "number"
              ? freeTrialData.price
              : 0
            ).toFixed(2)}
          </h1>
          <p>No credit card required</p>
          <p className="PyementWorking">How it works:</p>
          <div className="freeTrialHighlight">
            <p>
              You start inside <span>a guided Starter Stack</span> designed to
              introduce how learning is structured inside BMEssentia.
            </p>
          </div>
          <div className="paymentPoints">
            <ul>
              {(freeTrialData?.features?.length
                ? freeTrialData.features
                : freeTrial
              ).map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </div>
          <div className="freeTrialHighlight freeTrialHighlight2">
            <p>
              Explore freely for 7 days. Follow the structure, interact with the
              system, and experience the learning design before committing.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "monthly",
      accent: "blue",
      buttonText: loading
        ? "Processing..."
        : monthlyData.buttonText || "Start Monthly Learning Stack",
      onClick: () => handleCheckout(SUBSCRIPTION_DOC_IDS.monthly, "monthly"),
      content: (
        <div className="monthlyCard">
          <h1>
            <span>MONTHLY</span> LEARNING STACK
          </h1>
          <h1 className="monthlyCardPrice">
            Price: <span className="paymentSpan">$</span>
            {(typeof monthlyData?.price === "number"
              ? monthlyData.price
              : 24.99
            ).toFixed(2)}
            / <p>mo</p>
          </h1>
          <p>Best for focused, flexible monthly learning</p>
          <p className="PyementWorking PyementWorking2">How it works:</p>
          <div className="freeTrialHighlight freeTrialHighlightMonth">
            <p>
              <span>One focused 30-day</span> learning cycle. At the end, you
              decide what’s next.
            </p>
          </div>
          <div className="paymentPoints">
            <ul>
              {(monthlyData?.features?.length
                ? monthlyData.features
                : monthly
              ).map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </div>
        </div>
      ),
    },
    {
      id: "quarterly",
      accent: "orange",
      buttonText: loading
        ? "Processing..."
        : quarterlyData.buttonText || "Start 3-Month Plan",
      onClick: () => handleCheckout(SUBSCRIPTION_DOC_IDS.quarterly, "monthly"),
      content: (
        <div className="quarterlyCard">
          <h1>
            <span>QUARTERLY</span> LEARNING PLAN
          </h1>
          <h1 className="monthlyCardPrice">
            Price: <span className="paymentSpan">$</span>
            {(typeof quarterlyData?.price === "number"
              ? quarterlyData.price
              : 57.99
            ).toFixed(2)}
            / <p>mo</p>
          </h1>
          <p className="PyementWorking2_flow_main">
            Billed $57.99 every 3 months . <span>Save 22%</span>
          </p>
          <p className="PyementWorking PyementWorking2">How it works:</p>
          <div className="freeTrialHighlight freeTrialHighlightMonth freeTrialHighlightQuar">
            <p>
              <span>Three independent 30-day </span>learning cycles. Choose a
              different learning path for each 30 day cycle without resetting
              progress.
            </p>
          </div>
          <div className="paymentPoints">
            <ul>
              {(quarterlyData?.features?.length
                ? quarterlyData.features
                : quarterly
              ).map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </div>
        </div>
      ),
    },
    {
      id: "yearly",
      accent: "purple",
      buttonText: loading
        ? "Processing..."
        : yearlyData.buttonText || "Become an Essentia Architect",
      onClick: () => handleCheckout(SUBSCRIPTION_DOC_IDS.yearly, "yearly"),
      content: (
        <div className="freePlanCard yearlyCard">
          <h1>
            <img src={sword} alt="BMEssentia Logo" className="paymentLogo" />
            Yearly · Essentia Architect
          </h1>
          <h1 className="monthlyCardPrice yearlyCardPrice">
            Price: <span className="paymentSpan">$</span>
            {(typeof yearlyData?.price === "number"
              ? yearlyData.price
              : 199.0
            ).toFixed(2)}
            / <p>yr</p>
          </h1>
          <p>One payment · No cycles · No limits</p>
          <p className="PyementWorking">
            Master biomedical engineering with full access, full control, and
            real influence.
          </p>
          <div className="freeTrialHighlight yearlyHighlight">
            <p>
              You unlock the entire BMEssentia system. Nothing is gated. Nothing
              resets.
            </p>
          </div>
          <div className="paymentPoints">
            <ul>
              {(yearlyData?.features?.length
                ? yearlyData.features
                : yearly
              ).map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </div>
        </div>
      ),
    },
  ];

  const totalSlides = slides.length;

  useEffect(() => {
    const updateViewportHeight = () => {
      const viewport = viewportRef.current;
      const activeSlide = slideRefs.current[activeIndex];
      if (!viewport || !activeSlide) return;
      viewport.style.height = `${activeSlide.offsetHeight}px`;
    };

    updateViewportHeight();

    const activeSlide = slideRefs.current[activeIndex];
    let resizeObserver;
    if (activeSlide && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateViewportHeight);
      resizeObserver.observe(activeSlide);
    }

    window.addEventListener("resize", updateViewportHeight);
    return () => {
      window.removeEventListener("resize", updateViewportHeight);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [
    activeIndex,
    freeTrialData,
    monthlyData,
    quarterlyData,
    yearlyData,
    loading,
    checkingFreeTrialStatus,
    hasUsedFreeTrial,
  ]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  };
  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  };

  return (
    <section id="pricing-plans" className="payment-slider-section">
      <h2 className="payment-slider-title">
        Choose Your Plan. Same system. <span>Different depths.</span>
      </h2>
      {error && (
        <div className="paymentError" role="alert">
          {error}
        </div>
      )}

      <div className="payment-slider-shell">
        <button
          type="button"
          className="payment-slider-nav"
          onClick={goPrev}
          aria-label="Previous plan"
        >
          <img
            src={forword_arrow}
            alt=""
            className="arrow_forward_one_piece arrow_Forward_one_left_Scale"
          />
        </button>

        <div className="payment-slider-viewport" ref={viewportRef}>
          <div
            className="payment-slider-track"
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {slides.map((slide, index) => (
              <div
                className="payment-slider-slide"
                key={slide.id}
                ref={(element) => {
                  slideRefs.current[index] = element;
                }}
              >
                <div
                  className={`payment-slider-card payment-slider-card--${slide.accent}`}
                >
                  {slide.content}
                  <div className="planButton payment-slider-button">
                    <button
                      type="button"
                      onClick={slide.onClick}
                      disabled={
                        loading ||
                        (slide.id === "free-trial" &&
                          (checkingFreeTrialStatus || isFreeTrialLocked))
                      }
                    >
                      {slide.buttonText}
                    </button>
                  </div>
                </div>
                <span className="sr-only">
                  {index + 1} of {totalSlides}
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="payment-slider-nav"
          onClick={goNext}
          aria-label="Next plan"
        >
          <img src={forword_arrow} alt="" className="arrow_forward_one_piece" />
        </button>
      </div>
    </section>
  );
};

export default PaymentSlider;
