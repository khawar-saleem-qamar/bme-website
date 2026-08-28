import "./successPage.css";
import logo from "../../assets/MainLogo.png";
import { motion } from "framer-motion";
import Confetti from "react-confetti";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getFunctions, httpsCallable } from "firebase/functions";
import { auth } from "../../firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { trackTrialToPaid, trackTasteEvent, normalizePaidPlan } from "../../utils/tasteSystem";
import { getStripeTestModePayload } from "../../utils/stripeEnv";
import {
  clearSacredStackJustCompleted,
  getSacredStackLockTarget,
  getStackChooseWizardStep,
  loadStackChooseSelections,
  markSacredStackClosedFlow,
  purgeStackChooseArtifacts,
  setStackChooseWizardStep,
} from "../../utils/stackOnboarding";
import { clearCycleStackAfterArchitectPurchase } from "../../utils/clearCycleStackAfterArchitectPurchase";

export default function SuccessPage() {
  const [windowSize, setWindowSize] = useState({ width: 0, height: 0 });
  const urlParams = new URLSearchParams(window.location.search);
  const planType = urlParams.get("plan_type");
  const sessionId = urlParams.get("session_id");
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const confirmCalled = useRef(false);
  const paidTrackCalled = useRef(false);

  const trackPaidConversion = (rawPlan) => {
    if (!planType || planType === "free-trial" || planType === "free_trial") {
      return;
    }
    const trackKey = sessionId || planType;
    if (paidTrackCalled.current) return;
    if (localStorage.getItem("bme_trial_paid_tracked") === trackKey) return;
    paidTrackCalled.current = true;
    localStorage.setItem("bme_trial_paid_tracked", trackKey);

    const source = localStorage.getItem("bme_paid_source") || "mid_trial";
    const normalized = normalizePaidPlan(rawPlan || planType);
    trackTrialToPaid({ plan: normalized, source });
    localStorage.removeItem("bme_paid_source");

    // Company Reports (client-side backup; Cloud Function also writes when deployed)
    try {
      const reportKey = `bme_company_paid_${trackKey}`;
      if (localStorage.getItem(reportKey) !== "1") {
        localStorage.setItem(reportKey, "1");
        import("../../utils/companyReports").then(({ reportPaidSubscription }) => {
          void reportPaidSubscription({
            email: auth.currentUser?.email || user?.email || null,
            userId: auth.currentUser?.uid || user?.uid || null,
            plan: normalized,
            amount: null,
          });
        });
      }
    } catch {
      /* optional */
    }
  };

  const MONTHLY_COPY = {
    title: "Your Subscription Is Live. Your Stack Is Loaded. Now Move.",
    messages: [
      "Somewhere right now a biomedical engineer with your same degree is executing the exact system you just unlocked. They are not smarter. They are not more talented. They simply started before you.",
      "That gap closes today.",
      "You now have everything you need to master devices, rebuild how you learn, and execute with the kind of precision that turns a stagnant career into a compounding one. The system is not going to push you. It is going to meet you exactly where you show up — and multiply everything you bring to it.",
      "Show up like you mean it.",
      "Welcome to BMEssentia. Your Learning stack is waiting.",
    ],
    accentIndex: 3,
  };

  const YEARLY_COPY = {
    title: "Your Access Is Live. Every Layer. No Limits. No Ceiling.",
    messages: [
      "You didn't subscribe. You committed. And that distinction matters more than you know right now.",
      "While other engineers are still deciding whether to invest in themselves, you already did. While they are patching together fragments of knowledge from courses that don't connect and platforms that don't understand this field, you just secured the only system built to cover every dimension of a biomedical engineering career — completely, structurally, and without compromise.",
      "Device mastery. Cognitive performance. Career architecture. Business strategy. All of it yours. The web platform. The app. Every guide. Every series. Every tool built into this ecosystem — active, unlocked, and ready the moment you open it.",
      "Essentia Architects don't browse. They build. Systematically. Relentlessly. With full access and zero excuses.",
      "This is your moment. The investment is made. The system is live.",
      "Welcome to BMEssentia. The version of you that closes device deals, commands the salary, and owns the room — that engineer was always in there. This is the system that pulls them out.",
    ],
    accentIndex: 3,
  };

  const FREE_TRIAL_COPY = {
    title: "Your Free Trial Is Active. Welcome to BMEssentia.",
    messages: [
      "Your Starter Stack is live. 2 courses, 5 medical devices, 3 BMEssentials modules, 7 BMEssence guides — and full access to the Essentia Assistant, the world's first AI built exclusively for biomedical engineering.",
      "This is where it begins.",
      "Not with a lecture. Not with a syllabus. With a system designed from the ground up to show you what it feels like when everything finally connects.",
      "Go inside. Explore what's there. Let the platform speak for itself.",
      "This is your complete biomedical engineering ecosystem.",
    ],
    accentIndex: 2,
  };

  const DEFAULT_COPY = {
    title: "Payment Successful, Welcome to Your BMEssentia Experience.",
    messages: [
      "Your subscription is now active, and your full access has been unlocked. Every course, every device, every AI tool all connected and ready inside your personal BMEssentia workspace.",
      "You can continue right here on the platform or take your entire learning journey with you. Just download the BMEssentia App, log in with the same account, and pick up exactly where you left off.",
      "This is your complete biomedical engineering ecosystem.",
      "All in one platform. All in one app.",
    ],
    accentIndex: 3,
  };

  const content =
    planType === "yearly"
      ? YEARLY_COPY
      : planType === "monthly" ||
          planType === "quarterly" ||
          planType === "3_months" ||
          planType === "3month_quarterly"
        ? MONTHLY_COPY
        : planType === "free-trial" || planType === "free_trial"
          ? FREE_TRIAL_COPY
        : DEFAULT_COPY;

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Ensure subscription is applied when returning from Stripe (fallback if webhook hasn't run yet)
  useEffect(() => {
    if (!sessionId || !user || confirmCalled.current) return;
    confirmCalled.current = true;
    const functions = getFunctions();
    const createCheckoutSession = httpsCallable(functions, "createCheckoutSession");
    createCheckoutSession({
      confirmSessionId: sessionId,
      ...getStripeTestModePayload(),
    })
      .then((res) => {
        console.log("Checkout session confirmed; subscription updated to plan:", res.data?.plan);
        trackPaidConversion(res.data?.plan || planType);
      })
      .catch((err) => {
        console.warn("Session confirmation failed (webhook may have already applied):", err.message);
        confirmCalled.current = false;
        trackPaidConversion(planType);
      });
  }, [sessionId, user]);

  // Taste funnel: trial → paid (monthly / quarterly / yearly)
  useEffect(() => {
    if (!planType || planType === "free-trial" || planType === "free_trial") {
      if (planType === "free-trial" || planType === "free_trial") {
        if (localStorage.getItem("bme_trial_start_tracked") !== "true") {
          localStorage.setItem("bme_trial_start_tracked", "true");
          trackTasteEvent("trial_started");
        }
      }
      return;
    }
    // Prefer Stripe confirm (metadata plan) when session_id is present
    if (sessionId) return;
    trackPaidConversion(planType);
  }, [planType, sessionId]);

  const STACK_ACTION_KEY = "afterPaymentStackAction";

  const isSacredPlanType =
    planType === "monthly" ||
    planType === "quarterly" ||
    planType === "3_months" ||
    planType === "3month_quarterly";

  // Closed flow starts on /success for monthly / 3-month — lock site until stack is saved
  useEffect(() => {
    if (!isSacredPlanType) return;
    clearSacredStackJustCompleted();
    markSacredStackClosedFlow();
    try {
      if (!localStorage.getItem("stack")) {
        localStorage.setItem("stack", "customStack");
      }
    } catch {
      /* ignore */
    }
  }, [isSacredPlanType]);

  // Yearly Architect: never enter stack-choose. Clear leftover lock + cycle stack.
  useEffect(() => {
    if (planType !== "yearly") return;
    purgeStackChooseArtifacts();
    const uid =
      user?.uid ||
      (typeof localStorage !== "undefined"
        ? localStorage.getItem("uid")
        : null);
    if (uid) {
      clearCycleStackAfterArchitectPurchase(uid);
    }
  }, [planType, user?.uid]);

  /**
   * Continue from success: redirect by plan_type and (for monthly) by option chosen on /bme-preview.
   * BME-preview sets localStorage "stack" then navigates to /payment/monthly or /payment/yearly.
   * After payment, Stripe redirects to success URL with plan_type (free-trial | monthly | yearly).
   * Monthly redirect depends on localStorage "stack":
   *   previewStack       → /stack/freetrial?from=previewStack
   *   prebuildStack      → /stack/prebuild-stack
   *   customStack        → resume /courses?from=stack-choose (closed flow)
   *   freeTrialContinue  → /stack/prebuild-stack?tab=choose&from=freeTrialContinue
   *   previousStack      → /stack/freetrial?from=previewStack
   */
  const handleContinue = () => {
    // ────────────────────────────────────────────────
    //              Yearly plan → always dashboard
    // ────────────────────────────────────────────────
    if (planType === "yearly") {
      purgeStackChooseArtifacts();
      navigate("/userDashboard");
      return;
    }

    // ────────────────────────────────────────────────
    //              Free trial → guided starter stack
    // ────────────────────────────────────────────────
    if (planType === "free-trial" || planType === "free_trial") {
      navigate("/stack/freetrial");
      return;
    }

    // ────────────────────────────────────────────────
    //   Monthly / 3-month → closed stack-creation flow
    // ────────────────────────────────────────────────
    if (isSacredPlanType) {
      const selectedStack = localStorage.getItem("stack");

      // Clean up old sessionStorage key if it exists (optional transition cleanup)
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.removeItem(STACK_ACTION_KEY);
      }

      markSacredStackClosedFlow();
      const go = (path) => navigate(path, { replace: true });

      if (selectedStack === "previewStack") {
        go("/stack/freetrial?from=previewStack");
      } else if (selectedStack === "prebuildStack") {
        go("/stack/prebuild-stack");
      } else if (selectedStack === "freeTrialContinue") {
        go("/stack/prebuild-stack?tab=choose&from=freeTrialContinue");
      } else if (selectedStack === "previousStack") {
        go("/stack/freetrial?from=previewStack");
      } else {
        // customStack / default: enter (or resume) stack-choose at incomplete step
        try {
          localStorage.setItem("stack", "customStack");
        } catch {
          /* ignore */
        }
        if (!getStackChooseWizardStep() && !loadStackChooseSelections()) {
          setStackChooseWizardStep("courses");
        }
        go(getSacredStackLockTarget());
      }
    }
  };

  return (
    <div className="successPageRoot">
      <motion.div
        className="successMain"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <motion.img
          src={logo}
          alt="Company Logo"
          className="successLogo"
          initial={{ scale: 0 }}
          animate={{ scale: 1, rotate: 360 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
        />
        <motion.h1
          className="successTitle"
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          {content.title}
        </motion.h1>

        {content.messages.map((message, index) => (
          <motion.p
            key={`${content.title}-${index}`}
            className={`successMessage${
              content.accentIndex === index ? " successMessage--accent" : ""
            }`}
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.35 + index * 0.08, duration: 0.5 }}
          >
            {message}
          </motion.p>
        ))}

        <motion.div
          className="successButtons"
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.5 }}
        >
          <button onClick={handleContinue} style={{ backgroundColor: "transparent", border: "none" }}>
            <a className="btnPrimary">
              {planType === "free-trial" || planType === "free_trial"
                ? "Claim your free trial guided stack"
                : "Continue"}
            </a>
          </button>
        </motion.div>
      </motion.div>

      {/* <Confetti width={windowSize.width} height={windowSize.height} /> */}
    </div>
  );
}
