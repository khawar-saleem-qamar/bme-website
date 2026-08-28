import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import { httpsCallable } from "firebase/functions";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { auth, firestore, functions } from "../../firebase";
import { restoreDocumentScrollSoon } from "../../utils/restoreDocumentScroll";
import { getStripeTestModePayload } from "../../utils/stripeEnv";
import {
  redirectToStripeCheckout,
  seedCheckoutReturnFromReferrer,
} from "../../utils/stripeCheckoutNav";
import "./paymentCards.css";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import logo from "../../assets/vite.svg";
import sword from "../assets/t.webp";

const SUBSCRIPTION_DOC_IDS = {
  "free-trial": "bmessentia_preview",
  monthly: "monthly",
  quarterly: "3month_quarterly",
  yearly: "essentia_architect_yearly",
};
const CHECKOUT_HTTP_FALLBACK_URL =
  "https://us-central1-biomedica-609f0.cloudfunctions.net/createCheckoutSessionHttp";

export default function PaymentCards() {
  const { plan } = useParams();
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasUsedFreeTrial, setHasUsedFreeTrial] = useState(false);
  const [checkingFreeTrialStatus, setCheckingFreeTrialStatus] = useState(false);
  const [planData, setPlanData] = useState({
    features: [],
    price: 0,
    buttonText: "",
  });
  const [monthlyData, setMonthlyData] = useState({
    features: [],
    price: 0,
    buttonText: "",
  });
  const [quarterlyData, setQuarterlyData] = useState({
    features: [],
    price: 0,
    buttonText: "",
  });
  const withVat = (price) => {
    const base = typeof price === "number" ? price : 0;
    return base * 1.05;
  };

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
    restoreDocumentScrollSoon();
    window.scrollTo(0, 0);
    // Keep the page they came from (courses, preview, etc.) for Stripe cancel/back.
    seedCheckoutReturnFromReferrer();
  }, []);

  useEffect(() => {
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
      return { features: [], price: 0, buttonText: "" };
    };

    const run = async () => {
      if (plan === "free-trial") {
        const data = await fetchPlan(SUBSCRIPTION_DOC_IDS["free-trial"]);
        setPlanData(data);
        setMonthlyData({ features: [], price: 0, buttonText: "" });
        setQuarterlyData({ features: [], price: 0, buttonText: "" });
      } else if (plan === "yearly") {
        const data = await fetchPlan(SUBSCRIPTION_DOC_IDS.yearly);
        setPlanData(data);
        setMonthlyData({ features: [], price: 0, buttonText: "" });
        setQuarterlyData({ features: [], price: 0, buttonText: "" });
      } else if (plan === "monthly" || plan === "quarterly") {
        const [m, q] = await Promise.all([
          fetchPlan(SUBSCRIPTION_DOC_IDS.monthly),
          fetchPlan(SUBSCRIPTION_DOC_IDS.quarterly),
        ]);
        setMonthlyData(m);
        setQuarterlyData(q);
        setPlanData({ features: [], price: 0, buttonText: "" });
      }
    };
    run();
  }, [plan]);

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

  /**
   * Stripe checkout requires a Firebase Auth session (the callable validates
   * context.auth.uid === userId). Bulk (free one-month) users have no auth
   * account — they were created by the admin with the Firestore doc id as uid and
   * log in via localStorage. To let them purchase, promote them to a real auth
   * account here using their stored email + password, migrate their user doc to
   * the new auth uid, and return the authenticated user.
   *
   * Returns the authenticated Firebase user, or null if promotion isn't possible
   * (caller then falls back to the login page).
   */
  const promoteBulkUserToAuth = async () => {
    const lsUid = localStorage.getItem("uid");
    const isBulk = localStorage.getItem("bulkUser") === "true";
    if (!lsUid || !isBulk) return null;

    let oldData = null;
    try {
      const oldSnap = await getDoc(doc(firestore, "users", lsUid));
      if (!oldSnap.exists()) return null;
      oldData = oldSnap.data();
    } catch (e) {
      console.error("Failed to read bulk user doc:", e);
      return null;
    }

    const email = (oldData.email || "").trim();
    const password = oldData.password;
    if (!email || !password) return null;

    // Create the auth account (or sign in if it already exists).
    let authUser = null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      authUser = cred.user;
    } catch (err) {
      if (err?.code === "auth/email-already-in-use") {
        try {
          const cred = await signInWithEmailAndPassword(auth, email, password);
          authUser = cred.user;
        } catch (signInErr) {
          console.error("Bulk user sign-in failed:", signInErr);
          return null;
        }
      } else {
        console.error("Bulk user auth creation failed:", err);
        return null;
      }
    }

    if (!authUser?.uid) return null;
    const newUid = authUser.uid;

    // Migrate the user document to the new auth uid so the platform, checkout,
    // and post-payment confirmation all key off the same uid. Don't clobber an
    // existing real account that may already live at newUid.
    try {
      if (newUid !== lsUid) {
        const newRef = doc(firestore, "users", newUid);
        const newSnap = await getDoc(newRef);
        if (!newSnap.exists()) {
          await setDoc(newRef, { ...oldData, uid: newUid });
        }
        // Disable the old bulk doc so it can't be reused for bulk login.
        try {
          await updateDoc(doc(firestore, "users", lsUid), {
            bulkUser: false,
            migratedTo: newUid,
          });
        } catch (e) {
          console.warn("Could not flag old bulk doc as migrated:", e);
        }
      }
    } catch (e) {
      console.error("Bulk user doc migration failed:", e);
      return null;
    }

    // They are now a normal authenticated user.
    localStorage.setItem("uid", newUid);
    localStorage.setItem("userId", newUid);
    localStorage.removeItem("bulkUser");
    window.dispatchEvent(new CustomEvent("authChange"));

    return authUser;
  };

  const handleCheckout = async (planId) => {
    if (planId === SUBSCRIPTION_DOC_IDS["free-trial"] && hasUsedFreeTrial) {
      setError("Free trial is already used on this account.");
      return;
    }

    setLoading(true);
    setError(null);

    // Resolve the authenticated user. Bulk users are promoted to a real auth
    // account on the fly so Stripe checkout (which requires auth) can proceed.
    let activeUser = user;
    if (!activeUser) {
      try {
        activeUser = await promoteBulkUserToAuth();
      } catch (e) {
        console.error("Bulk user promotion error:", e);
        activeUser = null;
      }
      if (!activeUser) {
        setLoading(false);
        if (planId === SUBSCRIPTION_DOC_IDS["free-trial"] || plan === "free-trial") {
          navigate("/signup");
          return;
        }
        navigate(`/login?redirect=/payment/${plan}`);
        return;
      }
    }

    try {
      // Free trial: activate in Firestore directly — no Stripe
      if (planId === SUBSCRIPTION_DOC_IDS["free-trial"] || plan === "free-trial") {
        const { activateFreeTrial } = await import(
          "../../utils/activateFreeTrial"
        );
        await activateFreeTrial(activeUser.uid);
        localStorage.setItem("uid", activeUser.uid);
        setLoading(false);
        navigate("/success?plan_type=free-trial", { replace: true });
        return;
      }

      // Check externaluserdisocunt map in user document
      let useExternalDiscount = false;
      const userDocRef = doc(firestore, "users", activeUser.uid);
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

      const createCheckoutSession = httpsCallable(
        functions,
        "createCheckoutSession",
      );
      const payload = {
        planId,
        userId: activeUser.uid,
        couponCode: null,
        useExternalDiscount,
        ...getStripeTestModePayload(),
      };
      let checkoutUrl = null;

      try {
        const result = await createCheckoutSession(payload);
        checkoutUrl = result?.data?.url || null;
      } catch (callableErr) {
        const token = await activeUser.getIdToken();
        const fallbackResponse = await fetch(CHECKOUT_HTTP_FALLBACK_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const fallbackData = await fallbackResponse.json().catch(() => ({}));
        if (!fallbackResponse.ok) {
          throw new Error(
            fallbackData?.error ||
              callableErr?.message ||
              "Checkout service error",
          );
        }
        checkoutUrl = fallbackData?.url || null;
      }

      const url = checkoutUrl;
      if (url) {
        redirectToStripeCheckout(url);
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (err) {
      console.error("Checkout error:", err);
      const errorCode = err?.code || "";
      const errorMessage = err?.message || "";
      const isCorsOrNetworkIssue =
        errorCode === "functions/internal" &&
        (/cors/i.test(errorMessage) ||
          /failed to fetch/i.test(errorMessage) ||
          /network/i.test(errorMessage));

      if (isCorsOrNetworkIssue) {
        setError(
          "Checkout service is temporarily unreachable due to a server CORS configuration issue. Please try again shortly or contact support if it persists.",
        );
      } else {
        setError(errorMessage || "An error occurred. Please try again.");
      }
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
        : planData.buttonText || "Start My Journey";

  return (
    <>
      <div className="paymentCardsMain">
        <div className="paymentCards">
          {error && (
            <div className="paymentError" role="alert">
              {error}
            </div>
          )}
          {plan === "free-trial" && (
            <>
              <div className="freePlanCard">
                <h1>
                  <span>BME</span>ssentia Preview (<p>7-DAY</p> STARTER STACK)
                </h1>
                <h1>
                  Price: <span className="paymentSpan">$</span>
                  {(typeof planData?.price === "number" ? planData.price : 0).toFixed(2)}
                </h1>
                <p>No credit card required</p>
                <p className="PyementWorking">How it works:</p>
                <div className="freeTrialHighlight">
                  <p>
                    You start inside <span>a guided Starter Stack</span>{" "}
                    designed to introduce how learning is structured inside
                    BMEssentia.
                  </p>
                </div>
                <div className="paymentPoints">
                  <ul>
                    {(planData?.features?.length
                      ? planData.features
                      : freeTrial
                    ).map((point, index) => (
                      <li key={index}>{point}</li>
                    ))}
                  </ul>
                </div>
                <div className="freeTrialHighlight freeTrialHighlight2">
                  <p>
                    Explore freely for 7 days. Follow the structure, interact
                    with the system, and experience the learning design before
                    committing.
                  </p>
                </div>
              </div>
              <div className="planButton">
                <button
                  onClick={() =>
                    handleCheckout(SUBSCRIPTION_DOC_IDS["free-trial"])
                  }
                  disabled={
                    loading || checkingFreeTrialStatus || isFreeTrialLocked
                  }
                >
                  {freeTrialButtonText}
                </button>
              </div>
            </>
          )}
          {(plan === "monthly" || plan === "quarterly") && (
            <>
              <div className="monthlyCardsMain">
                <div className="monthlyCardMain2">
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
                    <p className="PyementWorking PyementWorking2">
                      How it works:
                    </p>
                    <div className="freeTrialHighlight freeTrialHighlightMonth ">
                      <p>
                        <span>One focused 30-day</span>learning cycle. At the
                        end, you decide what’s next.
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

                  <div className="planButton planButtonCard">
                    <button
                      onClick={() => handleCheckout(SUBSCRIPTION_DOC_IDS.monthly)}
                      disabled={loading}
                      className="paymentCardBtn monthlyBtn"
                    >
                      {loading
                        ? "Processing..."
                        : monthlyData.buttonText ||
                          "Start Monthly Learning Stack"}
                    </button>
                  </div>
                </div>
                <p className="middle">OR</p>
                <div className="monthlyCardMain2">
                  <div className="quarterlyCard">
                    <h1>
                      <span>QUARTERLY</span> LEARNING PLAN
                    </h1>
                    <h1 className="monthlyCardPrice">
                      Price: <span className="paymentSpan">$</span>
                      {(
                        typeof quarterlyData?.price === "number"
                          ? quarterlyData.price
                          : 57.99
                      ).toFixed(2)}
                      / <p>mo</p>
                    </h1>
                    <p>Best for focused, flexible monthly learning</p>
                    <p className="PyementWorking PyementWorking2">
                      How it works:
                    </p>
                    <div className="freeTrialHighlight freeTrialHighlightMonth freeTrialHighlightQuar">
                      <p>
                        <span>Three independent 30-day </span>learning cycles.
                        Choose a different learning path for each 30 day cycle
                        without resetting progress.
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
                  <div className="planButton planButtonCard">
                    <button
                      onClick={() =>
                        handleCheckout(SUBSCRIPTION_DOC_IDS.quarterly)
                      }
                      disabled={loading}
                      className="paymentCardBtn quarterlyBtn"
                    >
                      {loading
                        ? "Processing..."
                        : quarterlyData.buttonText || "Start 3-Month Plan"}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
          {plan === "yearly" && (
            <>
              <div className="freePlanCard yearlyCard">
                <h1>
                  <img
                    src={sword}
                    alt="BMEssentia Logo"
                    className="paymentLogo"
                  />
                  Yearly · Essentia Architect
                </h1>
                <h1 className="monthlyCardPrice yearlyCardPrice">
                  Price: <span className="paymentSpan">$</span>
                  {(typeof planData?.price === "number" ? planData.price : 199.0).toFixed(2)}
                  /<p>yr</p>
                </h1>
                <p>One payment · No cycles · No limits</p>
                <p className="PyementWorking">
                  Master biomedical engineering with full access, full control,
                  and real influence.
                </p>
                <div className="freeTrialHighlight yearlyHighlight">
                  <p>
                    You unlock the entire BMEssentia system. Nothing is gated.
                    Nothing resets.
                  </p>
                </div>
                <div className="paymentPoints">
                  <ul>
                    {(planData?.features?.length
                      ? planData.features
                      : yearly
                    ).map((point, index) => (
                      <li key={index}>{point}</li>
                    ))}
                  </ul>
                </div>
                {/* <div className="freeTrialHighlight freeTrialHighlight2">
                                    <p>
                                        Explore freely for 7 days. Follow the structure, interact with the system, and experience the learning design before committing.
                                    </p>
                                </div> */}
              </div>
              <div className="planButton planButtonYearly">
                <button
                  onClick={() => handleCheckout(SUBSCRIPTION_DOC_IDS.yearly)}
                  disabled={loading}
                >
                  {loading
                    ? "Processing..."
                    : planData.buttonText || "Become an Essentia Architect"}
                </button>
              </div>
            </>
          )}
        </div>
        <div className="dynamicFooterPaymentCards">
          <DynamicFooter />
        </div>
      </div>
    </>
  );
}
