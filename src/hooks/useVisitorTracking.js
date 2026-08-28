import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import {
  isAnonymousVisitor,
  shouldTrackVisitor,
  isUserAuthenticated,
  initVisitorSession,
  buildClickPayload,
  trackLandingClick,
  markVisitorAuthenticated,
} from "../utils/visitorTracking";
import { captureReferralFromUrl } from "../utils/referralSystem";

/**
 * Initializes anonymous visitor tracking for non-authenticated users.
 * When trackLandingClicks is true, records every button/link click on the landing page.
 */
export function useVisitorTracking({ trackLandingClicks = false } = {}) {
  const location = useLocation();
  const onLandingPage =
    location.pathname === "/" || location.pathname === "/new";

  useEffect(() => {
    captureReferralFromUrl(location.search);
  }, [location.search]);

  useEffect(() => {
    if (!isAnonymousVisitor()) return undefined;
    initVisitorSession();
    return undefined;
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!trackLandingClicks || !onLandingPage) return undefined;

    const handleClick = (event) => {
      if (!shouldTrackVisitor()) return;
      const payload = buildClickPayload(event);
      if (payload) {
        trackLandingClick(payload);
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [trackLandingClicks, onLandingPage, location.pathname]);

  useEffect(() => {
    const handleAuthChange = () => {
      if (isUserAuthenticated()) {
        markVisitorAuthenticated(localStorage.getItem("uid"));
      }
    };

    window.addEventListener("authChange", handleAuthChange);
    return () => window.removeEventListener("authChange", handleAuthChange);
  }, []);
}
