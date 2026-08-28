import "./navbar.css";
import logo from "../../assets/MainLogo.png";
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { isInTasteMode } from "../../utils/tasteSystem";
import { isUserAuthenticated } from "../../utils/visitorTracking";
import { blockSacredStackNavIfNeeded } from "../../utils/stackOnboarding";

function jumpToPageTop() {
  try {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  } catch {
    /* ignore */
  }
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

function getScrollY() {
  return (
    window.scrollY ||
    window.pageYOffset ||
    document.documentElement.scrollTop ||
    document.body.scrollTop ||
    0
  );
}

export default function NavBarImg() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isScrolled, setIsScrolled] = useState(() => getScrollY() > 8);

  const handleHomeNavigate = () => {
    if (isInTasteMode()) {
      window.dispatchEvent(
        new CustomEvent("bme-taste-nav-tap", { detail: { tab: "Logo" } }),
      );
      return;
    }
    // Reset scroll before route change so landing GSAP doesn't measure a mid-page offset.
    jumpToPageTop();
    if (isUserAuthenticated()) {
      if (location.pathname.startsWith("/userDashboard")) {
        return;
      }
      if (blockSacredStackNavIfNeeded(navigate, "/userDashboard")) return;
      navigate("/userDashboard");
      return;
    }
    if (location.pathname === "/" || location.pathname === "/new") {
      window.dispatchEvent(new Event("bme-landing-reset"));
      return;
    }
    if (blockSacredStackNavIfNeeded(navigate, "/")) return;
    navigate("/");
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(getScrollY() > 8);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("scroll", handleScroll, { capture: true });
    };
  }, []);

  return (
    <div className="navbar-img">
      <img
        className={`skipopen navbar-logo${isScrolled ? " navbar-logo--scrolled" : ""}`}
        onClick={handleHomeNavigate}
        src={logo}
        alt="BMEssentia"
        width={1300}
        height={1464}
        decoding="async"
      />
    </div>
  );
}
