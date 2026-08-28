import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getActiveTasteResumeOrBuild,
  getActiveTasteType,
  getPickedTasteType,
  getTasteProgress,
  getTasteResumeUrl,
  isTasteHardLocked,
} from "../../utils/tasteSystem";
import { isUserAuthenticated } from "../../utils/visitorTracking";
import "./tasteReturnFab.css";

/**
 * Persistent "Back to exploration" control for About / Contact / Home /
 * Login / Signup while an anonymous visitor is mid-taste (so browser Back
 * doesn't strand them). Hidden after the Hard account wall has opened.
 */
export default function TasteReturnFab() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const sync = () => {
      if (isUserAuthenticated() || isTasteHardLocked()) {
        setVisible(false);
        return;
      }
      const type = getActiveTasteType() || getPickedTasteType();
      const progress = getTasteProgress();
      const hasProgress = !!(progress?.type || progress?.startedAt);
      if (progress?.signupGate === "hard") {
        setVisible(false);
        return;
      }
      setVisible(!!(type || hasProgress));
    };

    sync();
    window.addEventListener("authChange", sync);
    return () => window.removeEventListener("authChange", sync);
  }, []);

  if (!visible) return null;

  const handleClick = () => {
    const url =
      getActiveTasteResumeOrBuild() ||
      getTasteResumeUrl() ||
      "/taste";
    navigate(url);
  };

  return (
    <button
      type="button"
      className="taste-return-fab"
      onClick={handleClick}
    >
      Back to exploration
    </button>
  );
}
