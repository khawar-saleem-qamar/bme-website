import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import TasteAccountPrompt from "../TasteAccountPrompt/TasteAccountPrompt";
import {
  TASTE_CONFIG,
  consumeTastePendingNav,
  getActiveTasteType,
  getTasteProgress,
  isInTasteMode,
  isTasteHardLocked,
  markTasteHardLocked,
  resolveTastePromptGate,
  setTastePendingNav,
  setTasteProgress,
  trackTasteEvent,
  updateTasteResumeUrl,
} from "../../utils/tasteSystem";
import { isUserAuthenticated } from "../../utils/visitorTracking";
import { restoreDocumentScroll, restoreDocumentScrollSoon } from "../../utils/restoreDocumentScroll";

/**
 * Taste account gates.
 *
 * Soft (dismissible): free section/lesson Next, allowed tab switches, counted
 * image-scroll Softs. Navbar + locked taps still show Soft but are uncounted.
 * Hard (no dismiss): soft limit exceeded / forceHard / free-complete / hard lock.
 *
 * Guide timers (meeting): Soft @10, Soft @20, Soft @30, then Hard.
 * User/meeting: Hard at ~30 min. Scroll past page 7 = silent cap only.
 *
 * Events:
 *   bme-taste-unit        { depth, hard?, count?, variant?, pendingNav? }
 *   bme-taste-locked-tap  { hard?, variant? }
 *   bme-taste-nav-tap     { tab }  — show only, do not count
 *   bme-taste-ai-prompt   { promptNumber, hard? }
 */
export default function TasteSessionController() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [prompt, setPrompt] = useState({
    open: false,
    gate: "soft",
    variant: null,
  });
  const guideIntervalRef = useRef(null);
  const guideHardFiredRef = useRef(false);

  const tasteParam = searchParams.get("taste");
  const activeType = useMemo(() => {
    if (
      tasteParam === "device" ||
      tasteParam === "course" ||
      tasteParam === "guide"
    ) {
      return tasteParam;
    }
    return getActiveTasteType();
  }, [tasteParam]);

  const inTaste =
    !isUserAuthenticated() &&
    !location.pathname.startsWith("/signup") &&
    !location.pathname.startsWith("/login") &&
    !location.pathname.startsWith("/auth") &&
    (isInTasteMode(activeType) || !!tasteParam);

  // Close soft/hard account popups as soon as user reaches signup (or leaves taste UI)
  useEffect(() => {
    const path = location.pathname || "";
    if (
      path.startsWith("/signup") ||
      path.startsWith("/login") ||
      path.startsWith("/auth") ||
      path.startsWith("/success") ||
      path.startsWith("/stack")
    ) {
      setPrompt((p) => (p.open ? { ...p, open: false } : p));
      restoreDocumentScrollSoon();
    }
  }, [location.pathname]);

  // Authenticated (post Soft signup / free trial) → never keep Soft/Hard lock or overflow
  useEffect(() => {
    if (isUserAuthenticated()) {
      setPrompt((p) => (p.open ? { ...p, open: false } : p));
      restoreDocumentScrollSoon();
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (inTaste) return undefined;
    restoreDocumentScrollSoon();
    return undefined;
  }, [inTaste]);

  useEffect(() => {
    if (!inTaste || !activeType || !tasteParam) return;
    if (isTasteHardLocked()) return;
    const resume = `${location.pathname}${location.search}`;
    updateTasteResumeUrl(resume);
  }, [inTaste, activeType, tasteParam, location.pathname, location.search]);

  const openPrompt = useCallback((gate = "soft", variant = null) => {
    // Hard clears any Soft-pending navigation
    if (gate === "hard") {
      setTastePendingNav("");
      try {
        sessionStorage.removeItem("bme_taste_pending_hard");
      } catch {
        /* ignore */
      }
    }
    setPrompt({ open: true, gate, variant });
  }, []);

  const handleSoftDismiss = useCallback(() => {
    if (prompt.gate === "hard") return;
    setPrompt((p) => ({ ...p, open: false }));
    restoreDocumentScroll();

    // Soft Next: after Later / close → open next unlocked lesson/section
    const pending = consumeTastePendingNav();
    if (pending) {
      navigate(pending);
      return;
    }

    // Guide Soft@30 → Hard wall next (meeting Soft Soft Soft then Hard @30)
    try {
      if (sessionStorage.getItem("bme_taste_pending_hard") === "1") {
        sessionStorage.removeItem("bme_taste_pending_hard");
        markTasteHardLocked();
        setTasteProgress({ guideHardTimerFired: true });
        openPrompt("hard", "guide_30min");
      }
    } catch {
      /* ignore */
    }
  }, [prompt.gate, navigate, openPrompt]);

  // Every-2 Next: navigate immediately without Soft dialog
  useEffect(() => {
    const onNavigateNow = (e) => {
      const url = e.detail?.url;
      if (!url) return;
      navigate(url);
    };
    window.addEventListener("bme-taste-navigate-now", onNavigateNow);
    return () => {
      window.removeEventListener("bme-taste-navigate-now", onNavigateNow);
    };
  }, [navigate]);

  // Hard-locked guest somehow still on taste content → force hard wall
  useEffect(() => {
    if (isUserAuthenticated()) return;
    if (!isTasteHardLocked()) return;
    const path = location.pathname || "";
    if (
      path.startsWith("/signup") ||
      path.startsWith("/login") ||
      path.startsWith("/auth") ||
      path === "/" ||
      path.startsWith("/about") ||
      path.startsWith("/Contact") ||
      path.startsWith("/contact")
    ) {
      return;
    }
    const onTasteContent =
      path.startsWith("/device-details") ||
      path.startsWith("/course-details") ||
      path.startsWith("/course-intro") ||
      path.startsWith("/bmessence-series") ||
      !!tasteParam;
    if (!onTasteContent) return;
    openPrompt("hard", "hard_locked");
  }, [location.pathname, location.search, tasteParam, openPrompt]);

  // Guide: Soft @10 / @20 / @30 (meeting Soft×3), then Hard at 30 (user + meeting)
  useEffect(() => {
    if (!inTaste || activeType !== "guide") {
      if (guideIntervalRef.current) {
        clearInterval(guideIntervalRef.current);
        guideIntervalRef.current = null;
      }
      guideHardFiredRef.current = false;
      return undefined;
    }

    const softEvery = Number(TASTE_CONFIG.guide.softDialogMinutes || 10);
    const hardAt = Number(TASTE_CONFIG.guide.hardDialogMinutes || 30);
    const softCheckpoints = [softEvery, softEvery * 2, softEvery * 3];

    const progress = getTasteProgress();
    let startedAt = Number(progress.guideTimerStartedAt || 0);
    const now = Date.now();
    if (!startedAt) {
      startedAt = now;
      setTasteProgress({ guideTimerStartedAt: now });
    }
    guideHardFiredRef.current = !!progress.guideHardTimerFired;

    const tick = () => {
      if (isUserAuthenticated()) return;
      if (isTasteHardLocked()) {
        openPrompt("hard", "guide_hard_locked");
        return;
      }

      const elapsedMin = (Date.now() - startedAt) / (60 * 1000);
      const firedRaw = getTasteProgress().guideSoftFiredAt;
      const fired = Array.isArray(firedRaw) ? firedRaw.map(Number) : [];

      // Soft every 10 minutes (10 / 20 / 30)
      for (const minute of softCheckpoints) {
        if (elapsedMin < minute || fired.includes(minute)) continue;
        const nextFired = [...fired, minute];
        setTasteProgress({ guideSoftFiredAt: nextFired });
        const gate = resolveTastePromptGate({ count: true });
        openPrompt(gate, `guide_${minute}min`);
        // Meeting Soft Soft Soft then Hard; user: Hard at 30 → after Soft@30, queue Hard
        if (minute >= hardAt && gate === "soft") {
          try {
            sessionStorage.setItem("bme_taste_pending_hard", "1");
          } catch {
            /* ignore */
          }
        }
        if (gate === "hard") {
          guideHardFiredRef.current = true;
          setTasteProgress({ guideHardTimerFired: true });
        }
        return;
      }

      // Hard at 30 once Soft@30 already shown (or Soft counter already Hard)
      if (
        elapsedMin >= hardAt &&
        !guideHardFiredRef.current &&
        (fired.includes(hardAt) || isTasteHardLocked())
      ) {
        guideHardFiredRef.current = true;
        setTasteProgress({ guideHardTimerFired: true });
        markTasteHardLocked();
        openPrompt("hard", "guide_30min");
      }
    };

    tick();
    guideIntervalRef.current = setInterval(tick, 10_000);

    return () => {
      if (guideIntervalRef.current) {
        clearInterval(guideIntervalRef.current);
        guideIntervalRef.current = null;
      }
    };
  }, [inTaste, activeType, openPrompt]);

  useEffect(() => {
    if (!inTaste) return undefined;

    const onUnit = (e) => {
      const depth = e.detail?.depth || "unit";
      const variant = e.detail?.variant || null;
      const forceHard = !!e.detail?.hard;
      const shouldCount = e.detail?.count !== false;
      setTasteProgress({ depth, lastUnitAt: Date.now() });
      trackTasteEvent("taste_depth", {
        type: activeType,
        depth,
        hard: forceHard,
      });
      // count:false = progress-only (no dialog). Used for taste entry / section landings.
      if (!shouldCount && !forceHard) return;
      const gate = resolveTastePromptGate({
        count: shouldCount && !forceHard,
        forceHard,
      });
      openPrompt(gate, variant);
    };

    const onLocked = (e) => {
      const forceHard = !!e.detail?.hard;
      // Locked tabs / locked images still show Soft, but do NOT count toward Hard.
      const gate = resolveTastePromptGate({
        count: false,
        forceHard,
      });
      trackTasteEvent("taste_locked_tap", {
        type: activeType,
        hard: gate === "hard",
      });
      openPrompt(gate, e.detail?.variant || null);
    };

    const onNav = (e) => {
      // Navbar dialogs show but are NOT counted toward the hard wall
      const gate = resolveTastePromptGate({ count: false });
      trackTasteEvent("taste_nav_tap", {
        type: activeType,
        tab: e.detail?.tab || null,
        hard: false,
      });
      openPrompt(gate, e.detail?.variant || "navbar");
    };

    const onAi = (e) => {
      const gate = e.detail?.hard ? "hard" : "soft";
      if (gate === "hard") markTasteHardLocked();
      trackTasteEvent("taste_depth", {
        type: activeType,
        depth: `ai_prompt_${e.detail?.promptNumber || 0}`,
        hard: gate === "hard",
      });
      openPrompt(gate, "ai_prompt");
    };

    window.addEventListener("bme-taste-unit", onUnit);
    window.addEventListener("bme-taste-locked-tap", onLocked);
    window.addEventListener("bme-taste-nav-tap", onNav);
    window.addEventListener("bme-taste-ai-prompt", onAi);
    return () => {
      window.removeEventListener("bme-taste-unit", onUnit);
      window.removeEventListener("bme-taste-locked-tap", onLocked);
      window.removeEventListener("bme-taste-nav-tap", onNav);
      window.removeEventListener("bme-taste-ai-prompt", onAi);
    };
  }, [inTaste, activeType, openPrompt]);

  if (!inTaste) return null;

  return (
    <TasteAccountPrompt
      open={prompt.open}
      gate={prompt.gate}
      type={activeType}
      variant={prompt.variant}
      onDismiss={handleSoftDismiss}
    />
  );
}
