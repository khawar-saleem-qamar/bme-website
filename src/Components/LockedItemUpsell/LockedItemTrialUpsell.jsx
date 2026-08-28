import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import knife from "../../B2B/assets/t.webp";
import "./lockedItemUpsell.css";
import { goToCheckoutPayment } from "../../utils/stripeCheckoutNav";

const DESIGN_WIDTH = 1750;

const TRIAL_STATS_LINE =
  "70+ medical devices. 31+ Essentials masterclasses. 25+ full courses. 3,800+ custom illustrations. 231+ guides: troubleshooting, career architecture, business mastery. 13,000+ Practice questions. The world's first BME AI.";

/**
 * Free-trial locked-item upsell — Canva page 1 (documentations/canva iamges/1.png)
 */
export default function LockedItemTrialUpsell({ open, onClose }) {
  const navigate = useNavigate();
  const overlayRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const updateScale = () => {
      const el = overlayRef.current;
      if (!el) return;
      const isCompact = window.innerWidth <= 800;
      const scaleFactor = isCompact ? 1 : window.innerWidth / DESIGN_WIDTH;
      el.style.setProperty("--scale", String(scaleFactor));
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", updateScale);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const goMonthly = (stackType) => {
    localStorage.setItem("stack", stackType);
    localStorage.setItem("bme_paid_source", "mid_trial");
    // Capture the locked-item page BEFORE closing the overlay / navigating.
    goToCheckoutPayment(navigate, "/payment/monthly");
    if (typeof onClose === "function") onClose();
  };

  const goYearly = () => {
    localStorage.setItem("bme_paid_source", "mid_trial");
    goToCheckoutPayment(navigate, "/payment/yearly");
    if (typeof onClose === "function") onClose();
  };

  return (
    <div
      ref={overlayRef}
      className="locked-item-upsell-overlay locked-item-upsell-overlay--trial"
      role="dialog"
      aria-modal="true"
      aria-label="You just found the edge of your trial"
    >
      <div className="locked-item-upsell-shell locked-item-upsell-shell--trial">
        <button
          type="button"
          className="locked-item-upsell-close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>

        <div className="locked-item-upsell-body">
          <header className="locked-item-upsell-trial-header">
            <h2 className="locked-item-upsell-trial-headline">
              You just found the edge of your trial
              <span className="locked-item-upsell-trial-headline-dot">.</span>{" "}
              There&apos;s a lot more on the other side.
            </h2>
          </header>

          <div className="locked-item-upsell-trial-grid">
            <div className="locked-item-upsell-trial-left">
              {/* 1) Pre-built */}
              <div
                className="locked-item-upsell-monthly-card locked-item-upsell-monthly-card--one"
                role="button"
                tabIndex={0}
                onClick={() => goMonthly("prebuildStack")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    goMonthly("prebuildStack");
                  }
                }}
              >
                <div className="locked-item-upsell-count">1)</div>
                <div className="locked-item-upsell-card-title">
                  <span>Learn with</span> a proven structure
                </div>
                <p className="locked-item-upsell-card-desc">
                  Choose <span>1 of 5</span> expertly built learning stacks,
                  each designed around a core biomedical engineering focus.
                </p>
                <div className="locked-item-upsell-btn">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goMonthly("prebuildStack");
                    }}
                  >
                    Choose a Pre-Built Stack
                  </button>
                </div>
              </div>

              {/* 2) Create new */}
              <div
                className="locked-item-upsell-monthly-card locked-item-upsell-monthly-card--two"
                role="button"
                tabIndex={0}
                onClick={() => goMonthly("customStack")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    goMonthly("customStack");
                  }
                }}
              >
                <div className="locked-item-upsell-count">2)</div>
                <div className="locked-item-upsell-card-title">
                  Create <span>a new learning stack</span>
                </div>
                <p className="locked-item-upsell-card-desc locked-item-upsell-card-desc--plain">
                  Choose your own courses and medical devices, shape your first
                  learning stack exactly around your interests before you begin.
                </p>
                <div className="locked-item-upsell-btn">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goMonthly("customStack");
                    }}
                  >
                    Create New Stack
                  </button>
                </div>
              </div>
            </div>

            <div className="locked-item-upsell-trial-right">
              {/* 3) Architect */}
              <div
                className="locked-item-upsell-architect-card locked-item-upsell-architect-card--three"
                role="button"
                tabIndex={0}
                onClick={goYearly}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") goYearly();
                }}
              >
                <div className="locked-item-upsell-count locked-item-upsell-count--arch">
                  3)
                </div>
                <div className="locked-item-upsell-architect-brand">
                  <img src={knife} alt="" />
                  <div className="locked-item-upsell-architect-name">
                    Yearly · Essentia <span>Architect</span>
                  </div>
                </div>
                <div className="locked-item-upsell-architect-master">
                  Master <span>Biomedical Engineering completely.</span>
                </div>
                <p className="locked-item-upsell-card-desc locked-item-upsell-card-desc--arch">
                  Unlock the full BMEssentia system. Step into Essentia Architect
                  status, with complete access and direct influence on how the
                  platform evolves.
                </p>
                <div className="locked-item-upsell-btn locked-item-upsell-btn--arch">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goYearly();
                    }}
                  >
                    Upgrade to Essentia Architect
                  </button>
                </div>
              </div>

              <p className="locked-item-upsell-trial-stats">{TRIAL_STATS_LINE}</p>
              <p className="locked-item-upsell-trial-tagline">One decision.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
