// InstituteType.jsx
import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../firebase";
import "./instituteType.css";
import arrow from "../assets/inspect.svg";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import InstituteNavbar from "./InstituteNavbar";
import InstituteStep1 from "./instituteSteps/stap1/instituteStep1";
import InstituteStep2 from "./instituteSteps/stap2/InstituteStep2";
import InstituteStep4 from "./instituteSteps/stap4/InstituteStep4";
import { InstituteStep3 } from "./instituteSteps/step3/instituteStep3";
import InstituteStep5 from "./instituteSteps/stap5/InstituteStep5";
import InstituteStep6 from "./instituteSteps/stap6/InstituteStep6";

const DESIGN_WIDTH = 1750;
const INSTITUTE_COLLECTION = "Institutional";
const maxStep = 6;

export default function InstituteType() {
  const { step } = useParams(); // string or undefined
  const navigate = useNavigate();
  const refStep4 = useRef(null);
  const refStep5 = useRef(null);
  const [instituteDocChecked, setInstituteDocChecked] = useState(false);

  // Scaling logic
  useLayoutEffect(() => {
    const updateScale = () => {
      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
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

  const initialStep = Number(step) || 1;
  const safeInitial = Math.max(1, Math.min(initialStep, maxStep));

  const [current, setCurrent] = useState(safeInitial);
  const isInternalChange = useRef(false); // Track if change is from user interaction

  // Sync URL when current step changes from user interaction (goPrev/goNext)
  useEffect(() => {
    if (isInternalChange.current) {
      const newStep = Math.max(1, Math.min(current, maxStep));
      navigate(`/institute/${newStep}`, { replace: true });
      isInternalChange.current = false; // Reset flag
    }
  }, [current, navigate]);

  // Listen to URL changes (browser back/forward or external navigation)
  useEffect(() => {
    const newStep = Number(step) || 1;
    const safe = Math.max(1, Math.min(newStep, maxStep));
    if (safe !== current) {
      isInternalChange.current = false; // This is an external change
      setCurrent(safe);
    }
  }, [step, current]);

  // Do NOT redirect to dashboard from the institute sign-up flow. Let the user complete all 6 steps.
  // Dashboard is reached only via: (1) login.jsx after institute login, or (2) "Enter Institutional Workspace" on /bme-institute-request after step 6.

  // For steps 4–6: only allow access if user has an institute document (signed up via institute collection).
  // Fetch and save use institute collection only; do not rely on users collection or localStorage for institute data.
  useEffect(() => {
    const stepNum = Number(step) || 1;
    if (stepNum < 4) {
      setInstituteDocChecked(true);
      return;
    }
    // Use only uid (current user) so we never load another user's institute data
    const uid = localStorage.getItem("uid");
    if (!uid) {
      setInstituteDocChecked(true);
      return;
    }
    let cancelled = false;
    getDoc(doc(firestore, INSTITUTE_COLLECTION, uid))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          navigate("/institute/1", { replace: true });
        }
      })
      .catch(() => {
        if (!cancelled) navigate("/institute/1", { replace: true });
      })
      .finally(() => {
        if (!cancelled) setInstituteDocChecked(true);
      });
    return () => { cancelled = true; };
  }, [step, navigate]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }, [current]);

  const goPrev = () => {
    if (current > 1) {
      isInternalChange.current = true;
      setCurrent(current - 1);
    }
  };

  const goNext = async () => {
    if (current >= maxStep) return;
    if (current === 4) {
      try {
        await refStep4.current?.saveAndProceed?.();
        isInternalChange.current = true;
        setCurrent(5);
      } catch (_) {
        // Toast already shown by step 4
      }
      return;
    }
    if (current === 5) {
      try {
        await refStep5.current?.saveAndProceed?.();
        isInternalChange.current = true;
        setCurrent(6);
      } catch (_) {
        // Toast already shown by step 5
      }
      return;
    }
    isInternalChange.current = true;
    setCurrent(current + 1);
  };

  return (
    <div className="institute_page_root">
      <InstituteNavbar />

      <div className="instituteMain">
        <div className="institutePrent">
        <div className="instituteNumbers">
          <img
            src={arrow}
            alt="previous"
            onClick={goPrev}
            style={{
              cursor: current === 1 ? "not-allowed" : "pointer",
              opacity: current === 1 ? 0.4 : 1,
            }}
          />

          <p>
            <span>{current}</span> / {maxStep}
          </p>

          <img
            src={arrow}
            alt="next"
            onClick={goNext}
            style={{
              cursor: current === maxStep ? "not-allowed" : "pointer",
              opacity: current === maxStep ? 0.4 : 1,
            }}
          />
        </div>

        {/* Active section only. Steps 4–6 only after confirming institute doc exists (fetch/save use institute collection only). */}
        <div className="section-container">
          {current === 1 && <div key={1}><InstituteStep1 /></div>}
          {current === 2 && <div key={2}><InstituteStep2 /></div>}
          {current === 3 && <div key={3}><InstituteStep3 /></div>}
          {current === 4 && instituteDocChecked && <div key={4}><InstituteStep4 ref={refStep4} /></div>}
          {current === 5 && instituteDocChecked && <div key={5}><InstituteStep5 ref={refStep5} /></div>}
          {current === 6 && instituteDocChecked && <div key={6}><InstituteStep6 /></div>}
        </div>
        </div>
      </div>
      <DynamicFooter />
    </div>
  );
}
