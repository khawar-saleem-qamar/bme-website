import { useEffect, useState } from "react";
import { FaTimes } from "react-icons/fa";
import "./MobileWarningDialog.css";
import logo from "../../assets/MainLogo.png";
import { trackTasteEvent } from "../../utils/tasteSystem";

const STORAGE_KEY = "mobileWarningDismissedAt";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MOBILE_BREAKPOINT = 768;

export default function MobileWarningDialog() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hideIfDesktop = () => {
      if (window.innerWidth >= MOBILE_BREAKPOINT) {
        setVisible(false);
        return true;
      }
      return false;
    };

    if (hideIfDesktop()) {
      const onResize = () => hideIfDesktop();
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    const dismissed = localStorage.getItem(STORAGE_KEY);
    if (dismissed) {
      const elapsed = Date.now() - parseInt(dismissed, 10);
      if (elapsed < ONE_DAY_MS) {
        // App tapper return: reopen within window after choosing app
        if (
          localStorage.getItem("bme_mobile_app_tapped") === "true" &&
          localStorage.getItem("bme_mobile_app_return_tracked") !== "true"
        ) {
          localStorage.setItem("bme_mobile_app_return_tracked", "true");
          trackTasteEvent("mobile_popup_app_return");
        }
        const onResize = () => hideIfDesktop();
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
      }
    }

    setVisible(true);
    trackTasteEvent("mobile_popup_shown");

    const onResize = () => hideIfDesktop();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleClose = () => {
    localStorage.setItem(STORAGE_KEY, Date.now().toString());
    setVisible(false);
  };

  const handleStart = () => {
    trackTasteEvent("mobile_popup_start");
    handleClose();
  };

  const handleApp = () => {
    localStorage.setItem("bme_mobile_app_tapped", "true");
    trackTasteEvent("mobile_popup_app");
    handleClose();
  };

  if (!visible) return null;

  return (
    <div className="mwd-overlay" onClick={handleClose}>
      <div className="mwd-dialog" onClick={(e) => e.stopPropagation()}>
        <button className="mwd-close-btn" onClick={handleClose} aria-label="Close">
          <FaTimes />
        </button>

        <div className="mwd-logo-wrap">
          <img
            className="mwd-platform-logo"
            src={logo}
            alt="BMEssentia"
            width={180}
            height={72}
            decoding="async"
          />
        </div>

        <h2 className="mwd-title">
          You&apos;re in<span>.</span>
        </h2>

        <p className="mwd-message">
          BMEssentia works great right here on your phone — dive in whenever
          you&apos;ve got a few minutes.
        </p>
        <p className="mwd-message mwd-message2">
          When you&apos;re ready to go deep — full device breakdowns,
          side-by-side illustrations, long immersive study sessions —
          <strong>
            BMEssentia on a bigger screen is where it really opens up.
          </strong>
        </p>

        <button className="mwd-cta-btn" onClick={handleStart}>
          Start learning now
        </button>
        <button className="mwd-cta-btn mwd-cta-btn2" onClick={handleApp}>
          Get the mobile app
        </button>
      </div>
    </div>
  );
}
