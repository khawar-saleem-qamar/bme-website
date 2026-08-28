import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, addDoc, serverTimestamp, doc, getDoc } from "firebase/firestore";
import { firestore, auth } from "../../firebase";
import "./stack.css";
import knife from "../assets/t.webp";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import {
  exitStackOnboarding,
  isSacredStackOnboardingPlan,
  markStackChooseSession,
  needsSacredStackOnboarding,
  saveStackChooseSelections,
  setStackChooseWizardStep,
} from "../../utils/stackOnboarding";
import {
  getNormalizedPlanType,
  isYearlySubscriptionPlan,
} from "../../utils/bulkAccessUtils";

const DESIGN_WIDTH = 1950;

const DURATION_PRESETS = [14, 30, 60, 90, 120];

const StackDuration = () => {
  const navigate = useNavigate();
  const [stackName, setStackName] = useState("");
  const [learningGoal, setLearningGoal] = useState("");
  const [selectedDuration, setSelectedDuration] = useState(null); // number or null if using custom
  const [customDuration, setCustomDuration] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [canExitToDashboard, setCanExitToDashboard] = useState(true);

  useEffect(() => {
    // Duration page is a valid stack-creation entry
    markStackChooseSession();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          if (!cancelled) setCanExitToDashboard(true);
          return;
        }
        const snap = await getDoc(doc(firestore, "users", user.uid));
        if (cancelled) return;
        if (!snap.exists()) {
          setCanExitToDashboard(true);
          return;
        }
        const data = snap.data() || {};
        const plan =
          getNormalizedPlanType(data.subscriptionPlan) ||
          data.subscriptionPlan?.plan ||
          null;
        // Monthly / 3-month closed flow: no Exit until a stack exists
        setCanExitToDashboard(
          !isSacredStackOnboardingPlan(plan) ||
            !needsSacredStackOnboarding(data),
        );
      } catch {
        if (!cancelled) setCanExitToDashboard(true);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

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

  const getDurationDays = () => {
    if (selectedDuration != null) return selectedDuration;
    const n = parseInt(customDuration.trim(), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const handleChooseStackContent = async () => {
    setError(null);
    const durationDays = getDurationDays();
    if (durationDays == null) {
      setError("Please select a duration or enter a custom number of days.");
      return;
    }
    const user = auth.currentUser;
    if (!user) {
      navigate("/login");
      return;
    }
    setSaving(true);
    try {
      const userDocRef = doc(firestore, "users", user.uid);
      const userSnap = await getDoc(userDocRef);
      const subscriptionPlan = userSnap.exists()
        ? userSnap.data().subscriptionPlan
        : null;
      const isYearlyPlan = isYearlySubscriptionPlan(subscriptionPlan);
      const customStackRef = collection(
        firestore,
        "users",
        user.uid,
        "customStack"
      );
      const newStackRef = await addDoc(customStackRef, {
        stackName: (stackName || "My Focus Stack").trim(),
        learningGoal: (learningGoal || "").trim(),
        duration: durationDays,
        createdAt: serverTimestamp(),
        active: true,
        ...(isYearlyPlan ? { yearlyStack: true } : {}),
        courses: [],
        devices: [],
        bmessentials: [],
        bmessence: [],
        expertiseCourse: null,
      });
      saveStackChooseSelections({
        courses: [],
        expertise: [],
        devices: [],
        bmessentials: [],
        bmessence: [],
        stackId: newStackRef.id,
        stackName: (stackName || "My Focus Stack").trim(),
      });
      setStackChooseWizardStep("courses", newStackRef.id);
      markStackChooseSession();
      navigate(`/courses?from=stack-choose&stackId=${newStackRef.id}`);
    } catch (err) {
      console.error("Error saving focus stack:", err);
      setError("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack_duration_page_root">
      <div className="stack_duration_arch_mained_maina">
        <div className="stack_duration_arch_mained">
          <div className="stack_duration_arch">
            Architect,<span>Configure</span> your Focus Stack!{" "}
          </div>
          <div className="stack_duration_arch stack_duraion_paragrapgh">
            Focus Stacks help you organize your learning by defining a focus and
            a time window, not by limiting content. You always have full <br />{" "}
            access, and you can add courses and devices to a stack at any time
            as your mastery deepens.
          </div>
        </div>
        <div className="define_focus_duration_iron">
          <div className="define_focus_duration_flex_mained">
            <div className="define_focus_duration_flex">
              <div className="define_focus_duration">1</div>
              <div className="stack_duration_arch define_focus_arch">
                Define your Focus<span>:</span>
              </div>
            </div>
            <div className="define_gourgeous_Stack_mained">
              <div className="define_gourgeous_Stack">
                <div className="define_Stack_name_text">Stack name:</div>
                <div className="define_Stack_name_text">Learning goal:</div>
              </div>{" "}
              <div className="define_gourgeous_Stack">
                <input
                  type="text"
                  className="define_stack_name_input"
                  value={stackName}
                  onChange={(e) => setStackName(e.target.value)}
                  placeholder="e.g. Imaging focus"
                />
                <textarea
                  name=""
                  id=""
                  className="textarea_edit_Stack_mained"
                  value={learningGoal}
                  onChange={(e) => setLearningGoal(e.target.value)}
                  placeholder="What do you want to achieve?"
                />
              </div>
            </div>
          </div>{" "}
          <div className="define_focus_duration_flex_mained">
            <div className="define_focus_duration_flex">
              <div className="define_focus_duration">2</div>
              <div className="stack_duration_arch define_focus_arch">
                Choose your Focus Stack Duration<span>:</span>
              </div>
            </div>
            <div className="fourteen_days_stack_mained">
              {DURATION_PRESETS.map((days) => (
                <div key={days} className="fourteen_days_stack">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDuration(days);
                      setCustomDuration("");
                    }}
                    className={selectedDuration === days ? "selected" : ""}
                  >
                    {days} days
                  </button>
                </div>
              ))}
            </div>{" "}
            <div className="fourteen_days_stack_mained">
              <div className="fourteen_kilo">
                <div className="define_Stack_name_text">Custom:</div>{" "}
                <input
                  type="text"
                  className="define_stack_name_input input_collide_duraion_sharp"
                  value={customDuration}
                  onChange={(e) => {
                    setCustomDuration(e.target.value);
                    setSelectedDuration(null);
                  }}
                  placeholder="Days"
                />
              </div>
            </div>
          </div>
        </div>
        <div className="choose_kite_Snap">
          <img src={knife} alt="" />
        </div>
        {error && <p className="stack_duration_error" style={{ color: "var(--secondColor)", marginBottom: 8 }}>{error}</p>}
        <div className="fourteen_days_stack choose_ant_Stack">
          <button type="button" onClick={handleChooseStackContent} disabled={saving}>
            {saving ? "Saving…" : "Choose Stack Content"}
          </button>
          {canExitToDashboard && (
            <button
              type="button"
              className="stackDurationExit"
              onClick={() => exitStackOnboarding(navigate)}
              disabled={saving}
            >
              Exit to dashboard
            </button>
          )}
        </div>
      </div>
      <DynamicFooter />
    </div>
  );
};

export default StackDuration;
