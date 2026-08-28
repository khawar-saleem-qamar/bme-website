import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore } from "../../firebase";
import {
  clearSacredStackClosedFlow,
  clearSacredStackJustCompleted,
  getLocationHref,
  getSacredStackLockTarget,
  getStackChooseResumePath,
  getStackChooseWizardStep,
  inferStackChooseStepFromLocation,
  isSacredStackClosedFlowMarked,
  isSacredStackJustCompleted,
  isSacredStackOnboardingAllowedPath,
  isSacredStackOnboardingPlan,
  getStackChooseDeniedRedirect,
  isStackChooseCreationRoute,
  isStackChooseHubPath,
  isStackChooseQuery,
  isStackChooseWizardLocation,
  isUserInStackChooseStage,
  isStackChooseSessionActive,
  loadStackChooseSelections,
  markSacredStackClosedFlow,
  needsSacredStackOnboarding,
  purgeStackChooseArtifacts,
  SACRED_STACK_UNLOCKED_EVENT,
  setStackChooseWizardStep,
  shouldLockSacredStackOnboarding,
  userHasActiveStack,
} from "../../utils/stackOnboarding";

function stackIdFromSearch(search = "") {
  try {
    return new URLSearchParams(search || "").get("stackId") || null;
  } catch {
    return null;
  }
}

function seedCoursesStepIfNeeded() {
  if (!getStackChooseWizardStep() && !loadStackChooseSelections()) {
    setStackChooseWizardStep("courses");
  }
}

function snapToLockTarget(navigateFn) {
  seedCoursesStepIfNeeded();
  const target = getSacredStackLockTarget();
  try {
    navigateFn(target, { replace: true });
  } catch {
    /* ignore */
  }
  return target;
}

/**
 * Monthly / 3-month stack creation — closed flow (point 8).
 * Unlocks when stack Build calls releaseSacredStackClosedFlow().
 */
export default function StackOnboardingLockGuard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [userData, setUserData] = useState(undefined);
  const [sessionLock, setSessionLock] = useState(() =>
    isSacredStackClosedFlowMarked(),
  );

  const needsOnboardingRef = useRef(false);
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    let unsub;
    let currentUid = null;

    const attach = () => {
      const uid = localStorage.getItem("uid") || null;
      if (uid === currentUid && unsub) return;
      if (typeof unsub === "function") {
        unsub();
        unsub = undefined;
      }
      currentUid = uid;
      if (!uid) {
        setUserData(null);
        return;
      }
      setUserData(undefined);
      const ref = doc(firestore, "users", uid);
      unsub = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            setUserData(null);
            return;
          }
          const data = snap.data() || null;
          setUserData(data);

          // Admin assign (or any live plan write) while this tab is open:
          // lock + send to stack-choose immediately, no refresh.
          // After Build, never bounce — dashboard must stay reachable.
          if (isSacredStackJustCompleted()) return;
          if (!needsSacredStackOnboarding(data)) return;
          try {
            if (!localStorage.getItem("uid")) return;
          } catch {
            return;
          }
          markSacredStackClosedFlow();
          const pathname = window.location.pathname || "";
          const search = window.location.search || "";
          if (isSacredStackOnboardingAllowedPath(pathname, search)) return;
          snapToLockTarget(navigateRef.current);
        },
        () => setUserData(null),
      );
    };

    attach();
    window.addEventListener("authChange", attach);
    return () => {
      window.removeEventListener("authChange", attach);
      if (typeof unsub === "function") unsub();
    };
  }, []);

  // Unlock immediately when Build finishes (same tab)
  useEffect(() => {
    const onUnlocked = () => {
      setSessionLock(false);
      needsOnboardingRef.current = false;
    };
    window.addEventListener(SACRED_STACK_UNLOCKED_EVENT, onUnlocked);
    return () =>
      window.removeEventListener(SACRED_STACK_UNLOCKED_EVENT, onUnlocked);
  }, []);

  const fromStackChoose = isStackChooseQuery(location.search);
  const onHub = isStackChooseHubPath(location.pathname, location.search);

  // Sync React lock flag with storage mark (also clears after Build)
  useEffect(() => {
    setSessionLock(isSacredStackClosedFlowMarked());
  }, [location.pathname, location.search, userData]);

  // /success?plan_type=monthly|… → engage lock
  useEffect(() => {
    const path = location.pathname || "";
    if (path !== "/success" && !path.startsWith("/success/")) return;
    try {
      const planType = new URLSearchParams(location.search || "").get(
        "plan_type",
      );
      if (
        planType === "monthly" ||
        planType === "quarterly" ||
        planType === "3_months"
      ) {
        clearSacredStackJustCompleted();
        markSacredStackClosedFlow();
        setSessionLock(true);
      }
    } catch {
      /* ignore */
    }
  }, [location.pathname, location.search]);

  // Engage mark for sacred users who still need a stack (not after Build)
  useLayoutEffect(() => {
    if (userData === undefined || !userData) return;

    // Never re-lock right after a successful Build (Firestore may lag)
    if (isSacredStackJustCompleted()) {
      if (isSacredStackClosedFlowMarked()) clearSacredStackClosedFlow();
      setSessionLock(false);
      return;
    }

    if (!isSacredStackOnboardingPlan(userData.subscriptionPlan)) {
      if (!isStackChooseSessionActive()) {
        purgeStackChooseArtifacts();
      }
      setSessionLock(false);
      return;
    }

    const hasStack = userHasActiveStack(userData);
    const wizardProgress =
      !!getStackChooseWizardStep() || !!loadStackChooseSelections();

    // Stack already saved and not mid-wizard → ensure unlocked
    // Admin monthly / 3-month re-assign still locks (leftover trial stack).
    if (
      hasStack &&
      !needsSacredStackOnboarding(userData) &&
      !fromStackChoose &&
      !onHub &&
      !wizardProgress
    ) {
      if (isSacredStackClosedFlowMarked()) {
        clearSacredStackClosedFlow();
      }
      setSessionLock(false);
      return;
    }

    // Still needs onboarding, or mid trial→paid rebuild
    if (
      needsSacredStackOnboarding(userData) ||
      (hasStack &&
        isSacredStackClosedFlowMarked() &&
        (fromStackChoose || onHub || wizardProgress))
    ) {
      markSacredStackClosedFlow();
      setSessionLock(true);
      return;
    }

    if (
      !hasStack &&
      (fromStackChoose || onHub || isSacredStackClosedFlowMarked())
    ) {
      markSacredStackClosedFlow();
      setSessionLock(true);
    }
  }, [userData, fromStackChoose, onHub]);

  const needsOnboarding = shouldLockSacredStackOnboarding(userData, {
    pathname: location.pathname,
    search: location.search,
  });
  needsOnboardingRef.current = needsOnboarding;

  // Outside stack-creation stage: stack-choose URLs → dashboard (logged-in) or home (guest)
  useLayoutEffect(() => {
    if (
      !isStackChooseCreationRoute(location.pathname, location.search)
    ) {
      return;
    }

    let loggedIn = false;
    try {
      loggedIn = !!localStorage.getItem("uid");
    } catch {
      loggedIn = false;
    }

    // Not logged in → wipe leftover wizard lock and go home (no bounce loop)
    if (!loggedIn) {
      purgeStackChooseArtifacts();
      clearSacredStackJustCompleted();
      setSessionLock(false);
      needsOnboardingRef.current = false;
      if (location.pathname !== "/" || location.search) {
        navigate("/", { replace: true });
      }
      return;
    }

    // Wait for Firestore user before deciding (avoid false deny while loading)
    if (userData === undefined) return;

    // Monthly/3-month closed flow still needs the wizard
    if (needsOnboarding) return;

    if (
      isUserInStackChooseStage(userData, {
        pathname: location.pathname,
        search: location.search,
      })
    ) {
      return;
    }

    navigate(getStackChooseDeniedRedirect(), { replace: true });
  }, [
    userData,
    needsOnboarding,
    location.pathname,
    location.search,
    navigate,
  ]);

  const inWizard = isStackChooseWizardLocation(
    location.pathname,
    location.search,
  );
  const currentHref = getLocationHref(location.pathname, location.search);

  // Persist current wizard step while locked
  useEffect(() => {
    if (!needsOnboarding || !inWizard) return;
    const sid = stackIdFromSearch(location.search);
    const inferred = inferStackChooseStepFromLocation(
      location.pathname,
      location.search,
    );

    if (onHub) {
      const resume = getStackChooseResumePath();
      if (resume && resume.includes("tab=choose")) {
        setStackChooseWizardStep("review", sid);
      }
      return;
    }

    if (inferred === "courses") {
      const existing = getStackChooseWizardStep();
      if (existing?.step === "expertise") return;
      setStackChooseWizardStep("courses", sid);
      return;
    }

    if (inferred) {
      setStackChooseWizardStep(inferred, sid);
    }
  }, [
    needsOnboarding,
    inWizard,
    onHub,
    location.pathname,
    location.search,
  ]);

  // Bounce away from non-wizard routes while locked
  useLayoutEffect(() => {
    if (!needsOnboarding) return;
    // Guests must never be forced into stack-choose
    try {
      if (!localStorage.getItem("uid")) {
        purgeStackChooseArtifacts();
        clearSacredStackJustCompleted();
        setSessionLock(false);
        return;
      }
    } catch {
      return;
    }
    if (
      isSacredStackOnboardingAllowedPath(
        location.pathname,
        location.search,
      )
    ) {
      return;
    }
    snapToLockTarget(navigate);
  }, [
    needsOnboarding,
    location.pathname,
    location.search,
    navigate,
  ]);

  // Capture <a href> clicks
  useEffect(() => {
    if (!needsOnboarding) return undefined;

    const onClickCapture = (event) => {
      if (!needsOnboardingRef.current) return;
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const anchor = event.target?.closest?.("a[href]");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      if (/^(https?:|mailto:|tel:)/i.test(href)) {
        try {
          const abs = new URL(href, window.location.origin);
          if (abs.origin !== window.location.origin) return;
        } catch {
          return;
        }
      }

      let pathname = "";
      let search = "";
      try {
        const url = new URL(href, window.location.origin);
        pathname = url.pathname;
        search = url.search;
      } catch {
        return;
      }

      if (isSacredStackOnboardingAllowedPath(pathname, search)) return;

      event.preventDefault();
      event.stopPropagation();
      snapToLockTarget(navigateRef.current);
    };

    document.addEventListener("click", onClickCapture, true);
    return () => document.removeEventListener("click", onClickCapture, true);
  }, [needsOnboarding]);

  // Trap browser Back / Forward while locked
  useEffect(() => {
    if (!needsOnboarding) return undefined;

    const seal = (url) => {
      const target = url || getSacredStackLockTarget();
      try {
        window.history.pushState({ sacredStackLock: 1 }, "", target);
        window.history.pushState({ sacredStackLock: 2 }, "", target);
      } catch {
        /* ignore */
      }
    };

    const onPopState = () => {
      if (!needsOnboardingRef.current) return;
      const target = snapToLockTarget(navigateRef.current);
      seal(target);
    };

    const allowed = isSacredStackOnboardingAllowedPath(
      location.pathname,
      location.search,
    );
    const initial = allowed ? currentHref : getSacredStackLockTarget();
    if (!allowed) {
      snapToLockTarget(navigate);
    }
    seal(initial);

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsOnboarding]);

  useEffect(() => {
    if (!needsOnboarding) return;
    if (
      !isSacredStackOnboardingAllowedPath(
        location.pathname,
        location.search,
      )
    ) {
      return;
    }
    try {
      window.history.pushState({ sacredStackLock: 1 }, "", currentHref);
    } catch {
      /* ignore */
    }
  }, [needsOnboarding, currentHref, location.pathname, location.search]);

  return null;
}
