import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  doc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
  getDoc,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, firestore, app } from "../../firebase";
import {
  isYearlySubscriptionPlan,
  getNormalizedPlanType,
} from "../../utils/bulkAccessUtils";
import { goToCheckoutPayment } from "../../utils/stripeCheckoutNav";
import "./mysubscription.css";
import sword from "../assets/t.webp";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import BMEpreview from "../BMEpreview/BMEpreview";
import { restoreDocumentScrollSoon } from "../../utils/restoreDocumentScroll";
import { getStripeTestModePayload } from "../../utils/stripeEnv";

const DESIGN_WIDTH = 1550;

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getPlanDisplay = (plan) => {
  if (!plan) return "—";
  const map = {
    free_trial: "Free Trial",
    monthly: "Monthly",
    quarterly: "Quarterly",
    "3_months": "Quarterly",
    yearly: "Yearly · Essentia Architect",
    premium_tier_1: "Premium Tier 1",
    premium_tier_2: "Premium Tier 2",
    premium_tier_3: "Premium Tier 3",
  };
  return map[plan] || plan.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};

const getCycleDurationDisplay = (interval) => {
  if (!interval) return "—";
  const map = {
    "7_days": "7 Day Cycle",
    "4_days": "4 Day Cycle",
    month: "30 Day Cycle",
    "3_months": "90 Day Cycle",
    "6_months": "180 Day Cycle",
    year: "365 Day Cycle",
    "12_months": "365 Day Cycle",
  };
  return map[interval] || `${interval} cycle`;
};

const formatPrice = (amount) => {
  if (amount == null || amount === undefined) return "0.00";
  const n = Number(amount);
  // Amount is usually in cents; if < 100 assume already in dollars
  const dollars = n >= 100 ? n / 100 : n;
  return dollars.toFixed(2);
};


export default function MySubscription() {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();
  // Bulk (free one-month) users have no Firebase Auth session — fall back to the
  // uid stored in localStorage so this page still works for them.
  const uid = user?.uid || localStorage.getItem("uid");
  const [isScrolled, setIsScrolled] = useState(false);
  const [subscription, setSubscription] = useState(null);
  const [stackName, setStackName] = useState("");
  const [stackNameInput, setStackNameInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingStack, setSavingStack] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [selectedStackMeta, setSelectedStackMeta] = useState(null);
  const [cycleRemainingDays, setCycleRemainingDays] = useState(null);
  const [billingLoading, setBillingLoading] = useState(false);

  useEffect(() => {
    restoreDocumentScrollSoon();
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const updateScale = () => {
      const scaleFactor =
        window.innerWidth <= 800 ? 1 : window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty("--scale", String(scaleFactor));
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }
    const userRef = doc(firestore, "users", uid);
    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setSubscription(data.subscriptionPlan || null);
          setSelectedStackMeta(data.selectedPrebuildStack || null);
          const name = data.activeStackName || data.stackName || "";
          setStackName(name);
          setStackNameInput(name);
        } else {
          setSubscription(null);
          setStackName("");
          setStackNameInput("");
        }
        setLoading(false);
      },
      (err) => {
        console.error("MySubscription snapshot error:", err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [uid]);

  useEffect(() => {
    let cancelled = false;
    const planType = getNormalizedPlanType(subscription);
    const selected = selectedStackMeta;
    if (!uid || !planType || !selected?.stackId) {
      setCycleRemainingDays(null);
      return () => {
        cancelled = true;
      };
    }

    const run = async () => {
      let durationDays = null;
      let startDate =
        selected?.dateTime?.toDate?.() ||
        (selected?.dateTime ? new Date(selected.dateTime) : null);

      if (planType === "yearly") {
        if (!selected?.yearlyStack) {
          if (!cancelled) setCycleRemainingDays(null);
          return;
        }
        try {
          const stackRef = doc(
            firestore,
            "users",
            uid,
            "customStack",
            selected.stackId,
          );
          const stackSnap = await getDoc(stackRef);
          if (!stackSnap.exists()) {
            if (!cancelled) setCycleRemainingDays(null);
            return;
          }
          const d = stackSnap.data();
          durationDays = typeof d.duration === "number" ? d.duration : null;
          if (!startDate) {
            startDate =
              d.createdAt?.toDate?.() ||
              (d.createdAt ? new Date(d.createdAt) : null);
          }
        } catch (err) {
          console.error("MySubscription: yearly stack fetch error:", err);
          if (!cancelled) setCycleRemainingDays(null);
          return;
        }
      } else if (
        planType === "monthly" ||
        planType === "3_months" ||
        planType === "quarterly"
      ) {
        durationDays = 30;
      }

      if (!durationDays || !startDate) {
        if (!cancelled) setCycleRemainingDays(null);
        return;
      }

      const now = new Date();
      const expiresAt = new Date(startDate.getTime());
      expiresAt.setDate(expiresAt.getDate() + durationDays);
      const remaining = Math.max(
        0,
        Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24)),
      );
      if (!cancelled) setCycleRemainingDays(remaining);
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [
    user?.uid,
    subscription?.plan,
    selectedStackMeta?.stackId,
    selectedStackMeta?.dateTime,
    selectedStackMeta?.yearlyStack,
  ]);

  const handleSaveStackName = async () => {
    if (!uid || stackNameInput === stackName) return;
    setSavingStack(true);
    try {
      await updateDoc(doc(firestore, "users", uid), {
        activeStackName: stackNameInput.trim() || "",
        updatedAt: serverTimestamp(),
      });
      setStackName(stackNameInput.trim());
    } catch (err) {
      console.error("Error saving stack name:", err);
    } finally {
      setSavingStack(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!uid || !subscription) return;
    const hasStripeSub = !!subscription.stripeSubscriptionId;
    const ok = window.confirm(
      hasStripeSub
        ? "Turn off auto-renew? You will keep access until the end of your current cycle."
        : "Are you sure you want to cancel your subscription? Your access will end at the current cycle."
    );
    if (!ok) return;
    setCancelling(true);
    try {
      if (hasStripeSub && user?.uid) {
        const functions = getFunctions(app, "us-central1");
        const cancelAutoRenewSubscription = httpsCallable(
          functions,
          "cancelAutoRenewSubscription"
        );
        await cancelAutoRenewSubscription({});
      } else {
        await updateDoc(doc(firestore, "users", uid), {
          "subscriptionPlan.status": "expired",
          "subscriptionPlan.autoRenew": false,
          "subscriptionPlan.updatedAt": serverTimestamp(),
        });
        if (!localStorage.getItem("institute")) navigate("/bme-preview");
      }
    } catch (err) {
      console.error("Error cancelling subscription:", err);
      window.alert("Unable to cancel auto-renew. Please try again or use Manage billing.");
    } finally {
      setCancelling(false);
    }
  };

  const handleBecomeArchitect = () => {
    try {
      localStorage.setItem("bme_paid_source", "mid_trial");
    } catch {
      /* ignore */
    }
    goToCheckoutPayment(navigate, "/payment/yearly");
  };

  const handleManageBilling = () => {
    if (!user?.uid) {
      navigate("/login");
      return;
    }
    setBillingLoading(true);
    const run = async () => {
      try {
        const functions = getFunctions(app, "us-central1");
        const createBillingPortalSession = httpsCallable(
          functions,
          "createBillingPortalSession",
        );
        const returnUrl = `${window.location.origin}/my-sub`;
        const result = await createBillingPortalSession({
          returnUrl,
          ...getStripeTestModePayload(),
        });
        const url = result?.data?.url;
        if (!url) throw new Error("No billing portal URL returned");
        window.location.href = url;
      } catch (err) {
        console.error("Billing portal error:", err);
        window.alert("Unable to open billing portal. Please try again later.");
      } finally {
        setBillingLoading(false);
      }
    };
    run();
  };

  const isActive = subscription?.status === "active";
  const plan = subscription?.plan;
  const isFreeTrialPlan = plan === "free_trial";
  const isYearly = isYearlySubscriptionPlan(subscription);
  const amount = subscription?.amount;
  const interval = subscription?.interval;
  const expiryDate = subscription?.expiryDate;
  const updatedAt = subscription?.updatedAt;
  const isBulk = subscription?.bulkUser === true;
  const isBulkFree = subscription?.displayPlan === "one_month_free";
  const isBulkLimited = subscription?.displayPlan === "bulk_limited_access";
  const isBulkYearlyFromAdmin = isBulk && isYearly && !isBulkLimited;
  const planLabel = isBulkLimited
    ? "Limited Content Access"
    : isYearly
      ? "Yearly · Essentia Architect"
      : getPlanDisplay(plan);
  const cycleLabel = isYearly
    ? "365 Day Cycle"
    : getCycleDurationDisplay(interval);

  if (!uid) {
    return (
      <>
        <div className="navbarMain">
          <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
            <div className="nabarHomeMain">
              <div className="navbarHome">
                <NavBarImg />
                <div className="navbarHead">
                  <NavBar />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="homeHeadMain">
          <div className="homeHead">
            <p>My Subscriptions Page <span>.</span></p>
          </div>
        </div>
        <div className="mySubscriptionNewMain">
          <div className="nySubscriptionnew">
            <div className="mySubFirstBlock" style={{ justifyContent: "center" }}>
              <p style={{ color: "white", fontFamily: "Poppins" }}>
                Please log in to view your subscription.
              </p>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (loading) {
    return (
      <>
        <div className="navbarMain">
          <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
            <div className="nabarHomeMain">
              <div className="navbarHome">
                <NavBarImg />
                <div className="navbarHead">
                  <NavBar />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="homeHeadMain">
          <div className="homeHead">
            <p>My Subscriptions Page <span>.</span></p>
          </div>
        </div>
        <div className="mySubscriptionNewMain">
          <div className="nySubscriptionnew">
            <p style={{ color: "white", fontFamily: "Poppins" }}>Loading...</p>
          </div>
        </div>
      </> 
    );
  }

 return (
  <>
    <div className="navbarMain">
      <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
        <div className="nabarHomeMain">
          <div className="navbarHome">
            <NavBarImg />
            <div className="navbarHead">
              <NavBar />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div className="homeHeadMain">
      <div className="homeHead">
        <p>My Subscriptions Page <span>.</span></p>
      </div>
    </div>

    <div className="mySubscriptionNewMain">
      <div className="nySubscriptionnew">

        {subscription?.status === "expired" ? (
          // ── Expired state ──
          <div className="mySubFirstBlock" style={{ justifyContent: "center", textAlign: "center" }}>
            <p style={{ color: "white", fontFamily: "Poppins", fontSize: "1.3rem" }}>
              Your subscription has expired.
            </p>
          
          </div>
        ) : (
          // ── Active / non-expired ──
          <>
            <div className="mySubFirstBlock">
              <div className="mySubBlocks">
                <p>Current <br /> Plan<span>.</span></p>
                <div className="mySubBlockBox">
                  <p>
                    Learning Path Duration: <span>{cycleLabel}</span>
                  </p>
                  <p>
                    Subscription Type: <span>{planLabel}</span>
                  </p>
                </div>
              </div>

              <div className="mySubBlocks">
                <p>Billing <br /> Information<span>.</span></p>
                <div className="mySubBlockBox">
                  <p>
                    Subscription price: <span>${formatPrice(amount)} USD</span>
                  </p>
                  <p>
                    Expiry date: <span>{formatDate(expiryDate)}</span>
                  </p>
                </div>
              </div>

              <div className="mySubBlocks">
                <p>Stack <br /> Status<span>.</span></p>
                <div className="mySubBlockBox">
                  <p>
                    Time remaining in learning stack cycle:{" "}
                    <span>
                      {cycleRemainingDays != null
                        ? `${cycleRemainingDays} Day${cycleRemainingDays !== 1 ? "s" : ""}`
                        : "—"}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="mySubStackName">
              <p>Active stack name<span>:</span></p>
              <input
                type="text"
                value={stackNameInput}
                onChange={(e) => setStackNameInput(e.target.value)}
                onBlur={handleSaveStackName}
                onKeyDown={(e) => e.key === "Enter" && handleSaveStackName()}
                placeholder="e.g. Clinical Engineering"
                disabled={savingStack}
              />
            </div>

            <div className="mySubTimeLine">
              <div className="mySubTimeLineLeft">
                <p>Cycle <br /> timeline<span>.</span></p>
                <div className="mySubTimes">
                  <p>
                    Started on: <span>{formatDate(updatedAt)}</span>
                  </p>
                  <p>
                    Expires on: <span>{formatDate(expiryDate)}</span>
                  </p>
                  {!isFreeTrialPlan && (
                    <p>
                      Auto-renew:{" "}
                      <span>
                        {subscription?.autoRenew === true
                          ? "On"
                          : subscription?.autoRenew === false
                            ? "Off"
                            : subscription?.stripeSubscriptionId
                              ? "On"
                              : "—"}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <div className="mySubTimeLineRight">
                <p>Actions<span>.</span></p>

                {/* Yearly (incl. admin-granted bulk yearly) — full Architect access, no upgrade needed */}
                {isYearly ? (
                  <div className="mySubDesc">
                    <p>
                      You're on the{" "}
                      <strong>Yearly · Essentia Architect</strong> plan
                      {isBulkYearlyFromAdmin || isBulkFree
                        ? " granted by your administrator"
                        : ""}{" "}
                      — enjoy full platform access!
                    </p>
                  </div>
                ) : isBulk ? (
                  <>
                    {/* Bulk limited-access users get an upgrade path */}
                    <div className="mySubRightArchi">
                      <img src={sword} alt="" />
                      <button onClick={handleBecomeArchitect}>
                        Upgrade your plan
                      </button>
                    </div>
                    <div className="mySubDesc">
                      <p>
                        {isBulkLimited ? (
                          <>
                            You're on a{" "}
                            <strong>Limited Content Access</strong> plan.
                            Upgrade anytime to unlock the full platform.
                          </>
                        ) : (
                          <>
                            You're on a free subscription with full platform
                            access. Upgrade anytime to keep your access after it
                            ends.
                          </>
                        )}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mySubRightArchi">
                      <img src={sword} alt="" />
                      <button onClick={handleBecomeArchitect}>
                        Become an Essentia Architect
                      </button>
                    </div>
                    <div className="mySubDesc">
                      <p>
                        Unlock custom learning timelines, advanced stack
                        control, and architect-level status across the
                        platform.
                      </p>
                    </div>
                  </>
                )}

                <div className="mySubCancelButton">
                  <button onClick={handleManageBilling} disabled={billingLoading}>
                    {billingLoading ? "Opening billing…" : "View / Manage billing"}
                  </button>

                  {/* Cancel button only shown when status is active (not expired) */}
                  {isActive && (
                    <button
                      onClick={handleCancelSubscription}
                      disabled={cancelling}
                    >
                      {cancelling
                        ? "Cancelling..."
                        : subscription?.stripeSubscriptionId
                          ? "Turn off auto-renew"
                          : "Cancel subscription"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>

    {isFreeTrialPlan && (
      <div className="mySubTrialUpsellEmbed">
        <BMEpreview
          embed
          mode="embed"
          hideMainHeading
          showHeader={false}
          showFooter={false}
          dismissible={false}
          backgroundVariant="subscription"
          subtitle="You're on your free trial — here's how to keep going."
        />
      </div>
    )}
  </>
);
}
