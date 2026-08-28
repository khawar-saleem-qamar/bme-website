import { useEffect } from "react";
import { logoutToGuest } from "../utils/sessionLogout";
import { clearAccountDeletedGate } from "../utils/accountDeletedGate";
import logo from "../assets/MainLogo.png";
import "./AccountDeletedScreen.css";

/**
 * Hard gate when Auth/localStorage has a uid but users/{uid} no longer exists.
 * Cannot dismiss, navigate away, or use browser back — only the CTAs below.
 * Copy aligned to client Voice 8 (deleted-user / session flow).
 */
export default function AccountDeletedScreen() {
  useEffect(() => {
    const lockPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;

    const trapBack = () => {
      window.history.pushState({ accountDeletedGate: 1 }, "", lockPath);
    };

    trapBack();
    const onPopState = () => {
      trapBack();
    };

    const blockKeys = (e) => {
      if (e.key === "Escape" || e.key === "Esc") {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", blockKeys, true);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", blockKeys, true);
    };
  }, []);

  const clearSessionAndGo = async (path) => {
    clearAccountDeletedGate();
    await logoutToGuest();
    window.location.replace(path);
  };

  const handleFreeTrial = async () => {
    await clearSessionAndGo("/signup");
  };

  const handleLoginAgain = async () => {
    await clearSessionAndGo("/login");
  };

  return (
    <div
      className="accountDeletedOverlay"
      role="presentation"
      onClick={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
    >
      <div
        className="accountDeletedModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-deleted-heading"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="accountDeletedBrand">
          <div className="accountDeletedLogoRing" aria-hidden="true">
            <img src={logo} alt="BMEssentia" className="accountDeletedLogo" />
          </div>
        </div>

        <div className="accountDeletedDivider" aria-hidden="true" />

        <h2 id="account-deleted-heading" className="accountDeletedTitle">
          Your session has expired
        </h2>
        <p className="accountDeletedMessage">
          Your session is going to expire — your session has expired. Please log
          in again.
        </p>
        <p className="accountDeletedMessage accountDeletedMessage--accent">
          This account has been deleted, or there is no such account. You can
          create your 7-day free trial below.
        </p>
        <div className="accountDeletedActions">
          <button
            type="button"
            className="accountDeletedPrimaryBtn"
            onClick={handleFreeTrial}
          >
            Create your 7-day free trial
          </button>
          <button
            type="button"
            className="accountDeletedSecondaryBtn"
            onClick={handleLoginAgain}
          >
            Log in again
          </button>
        </div>
      </div>
    </div>
  );
}
