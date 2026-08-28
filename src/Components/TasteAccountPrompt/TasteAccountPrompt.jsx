import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  trackTasteEvent,
  updateTasteResumeUrl,
  setTasteProgress,
  markTasteHardLocked,
  setTastePendingNav,
} from "../../utils/tasteSystem";
import { restoreDocumentScroll, restoreDocumentScrollSoon } from "../../utils/restoreDocumentScroll";
import "./TasteAccountPrompt.css";
import lock from "./unlock.png";
import logo from "../../assets/vite.svg";

/**
 * Account gate used inside taste sessions.
 * Soft = dismissible Canva prompt ("Open it" / "Later")
 * Hard = indefinite Canva wall ("Make my free account") — no dismiss
 */
export default function TasteAccountPrompt({
  open,
  gate = "soft",
  type,
  variant,
  onDismiss,
}) {
  const navigate = useNavigate();
  const isHard = gate === "hard";

  useEffect(() => {
    if (!open) {
      restoreDocumentScroll();
      return undefined;
    }
    trackTasteEvent("taste_account_prompt", {
      type,
      gate: isHard ? "hard" : "soft",
      variant,
    });
    // Never restore a prior "hidden" value — that left pages unscrollable
    // after Soft → signup → free trial → resume (testing guide §G).
    document.body.style.overflow = "hidden";
    return () => {
      restoreDocumentScroll();
    };
  }, [open, type, variant, isHard]);

  if (!open) return null;

  const handleSignup = () => {
    const resume = `${window.location.pathname}${window.location.search}`;
    // Signup from Soft should resume current page (not skip ahead via pending Next)
    setTastePendingNav("");
    try {
      sessionStorage.removeItem("bme_taste_pending_hard");
    } catch {
      /* ignore */
    }
    if (isHard) {
      // Hard wall: lock taste and do not restore free content via Back
      markTasteHardLocked();
    } else {
      updateTasteResumeUrl(resume);
      sessionStorage.setItem("bme_taste_return", resume);
    }
    const signupGate = isHard ? "hard" : "soft";
    setTasteProgress({ signupGate });
    trackTasteEvent("taste_account_signup_click", {
      type,
      gate: signupGate,
      variant,
    });
    restoreDocumentScrollSoon();
    navigate(`/signup?from=taste&tasteType=${type || ""}`);
  };

  const handleDismiss = () => {
    if (isHard) return;
    trackTasteEvent("taste_account_dismiss", { type, gate: "soft" });
    restoreDocumentScrollSoon();
    onDismiss?.();
  };

  return (
    <div
      className={`taste-prompt${isHard ? " taste-prompt--hard" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="taste-prompt-title"
    >
      <div className="taste-prompt__backdrop" onClick={handleDismiss} />
      <div className={`taste-prompt__panel${isHard ? " is-hard" : ""}`}>
        
        {isHard ? (
          <>
          <div id="taste-prompt-titleImg">
          <img
            src={logo}
            alt=""
            width={801}
            height={876}
            decoding="async"
          /> | <h2><span>BME</span>ssentia<span>.</span></h2>
        </div>
            <h3 id="taste-prompt-title">That&apos;s the taste<span>.</span></h3>
            <h3 id="taste-prompt-title" className="taste-prompt-title2">The depth starts now<span>.</span></h3>
            <p className="promptTitlte2">
             You've hit the end of what's open without an account. What's behind it is the part that actually makes you good.{" "} <br />
             Every section, every device, the AI, all of it.
              <br /> <strong>Free account. 7 days. cancel whenever.</strong>
            </p>
            <div className="taste-prompt__actions">
              <button
                type="button"
                className="taste-prompt__primary taste-prompt__primary2"
                onClick={handleSignup}
              >
                Make my free account
              </button>
            </div>
          </>
        ) : (
          <>
          <div id="taste-prompt-titleImg">
          <img src={lock} alt="" />
        </div>
            <h3 id="taste-prompt-title">
              This one&apos;s free — you just need an account.
            </h3>
            <p>
              Make one and it opens, along with everything else in here.{" "}
              <br /> <strong>7 days free. No card.</strong>
            </p>
            <div className="taste-prompt__actions">
              <button
                type="button"
                className="taste-prompt__primary"
                onClick={handleSignup}
              >
                Open it
              </button>
              <button
                type="button"
                className="taste-prompt__secondary"
                onClick={handleDismiss}
              >
                Later
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
