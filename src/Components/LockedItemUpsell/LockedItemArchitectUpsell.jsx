import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import knife from "../../B2B/assets/t.webp";
import "./lockedItemUpsell.css";
import { goToCheckoutPayment } from "../../utils/stripeCheckoutNav";

const DESIGN_WIDTH = 1750;

const STATS_LINE =
  "70+ medical devices. 31+ Essentials masterclasses. 25+ full courses. 3,800+ custom illustrations. 231+ guides: troubleshooting, career architecture, business mastery. 13,000+ Practice questions. The world's first BME AI.";

/**
 * Monthly / 3-month locked-item upsell — Canva page 2
 * (documentations/canva iamges/2.png)
 */
export default function LockedItemArchitectUpsell({ open, onClose }) {
  const navigate = useNavigate();
  const overlayRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const updateScale = () => {
      const el = overlayRef.current;
      if (!el) return;
      const scaleFactor =
        window.innerWidth <= 800 ? 1 : window.innerWidth / DESIGN_WIDTH;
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

  const handleUpgradeArchitect = () => {
    localStorage.setItem("bme_paid_source", "cycle_locked_item");
    goToCheckoutPayment(navigate, "/payment/yearly");
    if (typeof onClose === "function") onClose();
  };

  return (
    <div
      ref={overlayRef}
      className="locked-item-upsell-overlay locked-item-upsell-overlay--arch"
      role="dialog"
      aria-modal="true"
      aria-label="You just found the edge of your stack"
    >
      <div className="locked-item-upsell-shell locked-item-upsell-shell--cycle">
        <button
          type="button"
          className="locked-item-upsell-close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>

        <div className="locked-item-upsell-body locked-item-upsell-body--cycle">
          <header className="locked-item-upsell-cycle-header">
            <h2 className="locked-item-upsell-cycle-headline">
              You just found the edge of your stack.{" "}
              <span className="locked-item-upsell-cycle-headline-accent">
                Architect has no edges.
              </span>
            </h2>
          </header>

          <div
            className="locked-item-upsell-architect-card locked-item-upsell-architect-card--cycle"
            role="button"
            tabIndex={0}
            onClick={handleUpgradeArchitect}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") handleUpgradeArchitect();
            }}
          >
            <div className="locked-item-upsell-cycle-sword">
              <img src={knife} alt="" />
            </div>
            <div className="locked-item-upsell-architect-name locked-item-upsell-architect-name--cycle">
              Yearly · Essentia <span>Architect</span>
            </div>
            <div className="locked-item-upsell-architect-master locked-item-upsell-architect-master--cycle">
              Master <span>Biomedical Engineering completely.</span>
            </div>
            <p className="locked-item-upsell-card-desc locked-item-upsell-card-desc--arch locked-item-upsell-card-desc--cycle">
              Unlock the full BMEssentia system. Step into Essentia Architect
              status, with complete access and direct influence on how the
              platform evolves.
            </p>
            <div className="locked-item-upsell-btn locked-item-upsell-btn--arch locked-item-upsell-btn--cycle">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleUpgradeArchitect();
                }}
              >
                Upgrade to Essentia Architect
              </button>
            </div>
          </div>

          <p className="locked-item-upsell-trial-stats locked-item-upsell-cycle-stats">
            {STATS_LINE}
          </p>
          <p className="locked-item-upsell-trial-tagline locked-item-upsell-cycle-tagline">
            One decision.
          </p>
          <p className="locked-item-upsell-cycle-fineprint">
            Full access starts today. Your remaining days are added to your
            Architect year, nothing you&apos;ve paid for is lost.
          </p>
        </div>
      </div>
    </div>
  );
}
