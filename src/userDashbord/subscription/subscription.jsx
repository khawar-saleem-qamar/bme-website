import { useEffect, useRef, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { useAuthState } from "react-firebase-hooks/auth";
import { getFunctions, httpsCallable } from "firebase/functions";
import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
  collection,
  getDocs,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import "./subscripition.css";
import arrowLeft from "../../assets/sliderArrowLeft.svg";
import arrowRight from "../../assets/sliderArrowRight.svg";
import crown from "../../assets/Vector.svg";
import crown2 from "../../assets/crown2.svg";
import crown3 from "../../assets/crown3.svg";
import point from "../../assets/point.svg";
import point4 from "../../assets/point4.svg";
import point2 from "../../assets/point2.svg";
import point3 from "../../assets/point3.svg";
import { auth, firestore } from "../../firebase";
import { useParams, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import Testimonial from "../../Components/Testimonial/testimonial";
import { getStripeTestModePayload } from "../../utils/stripeEnv";
import { redirectToStripeCheckout } from "../../utils/stripeCheckoutNav";

gsap.registerPlugin(ScrollToPlugin);

// Stripe publishable key — set VITE_STRIPE_PUBLISHABLE_KEY in .env.local (pk_live_... for production)
const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripePublishableKey
  ? loadStripe(stripePublishableKey)
  : null;

// Helper functions
const formatHexColor = (hex) => {
  if (hex && hex.startsWith("0xff")) {
    return `#${hex.slice(4)}`;
  }
  return hex || "#000000";
};

const hexToRgb = (hex) => {
  hex = formatHexColor(hex).replace(/^#/, "");
  if (hex.length === 6 || hex.length === 8) {
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    return { r, g, b };
  }
  return { r: 0, g: 0, b: 0 };
};

const getSvgFilter = (hexColor) => {
  const { r, g, b } = hexToRgb(hexColor);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h,
    s,
    l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
      default:
        h = 0;
    }
    h /= 6;
  }

  const hueRotate = (h * 360 - 30) % 360;
  const saturation = Math.min(s * 200 + 50, 1000);
  const brightness = Math.min(l * 100 + 50, 150);

  return `invert(${r * 100}%) sepia(100%) saturate(${saturation}%) hue-rotate(${hueRotate}deg) brightness(${brightness}%)`;
};

const PrevArrow = ({ onClick }) => (
  <div
    className="subscriptionSliderArrow"
    onClick={onClick}
    role="button"
    aria-label="Previous slide"
  >
    <img src={arrowLeft} alt="Previous" className="arrow" />
  </div>
);

const NextArrow = ({ onClick }) => (
  <div
    className="subscriptionSliderArrow"
    onClick={onClick}
    role="button"
    aria-label="Next slide"
  >
    <img src={arrowRight} alt="Next" className="arrow" />
  </div>
);

const CustomScrollbar = ({ children, backgroundColor, buttonColor }) => {
  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const thumbRef = useRef(null);

  useEffect(() => {
    const box = containerRef.current;
    const content = contentRef.current;
    const thumb = thumbRef.current;

    if (!box || !content || !thumb) return;

    const updateScrollbar = () => {
      const contentHeight = content.scrollHeight;
      const containerHeight = box.clientHeight;
      const maxScroll = contentHeight - containerHeight;

      if (maxScroll <= 0) {
        thumb.style.height = "0px";
        thumb.style.display = "none";
        return;
      } else {
        thumb.style.display = "block";
      }

      const thumbHeight = Math.max(20, (containerHeight * containerHeight) / contentHeight);
      thumb.style.height = `${thumbHeight}px`;

      const scrollRatio = content.scrollTop / maxScroll;
      const maxThumbTop = containerHeight - thumbHeight;
      const thumbTop = scrollRatio * maxThumbTop;
      thumb.style.top = `${thumbTop}px`;
    };

    content.addEventListener("scroll", updateScrollbar);
    updateScrollbar();

    const resizeObserver = new ResizeObserver(updateScrollbar);
    resizeObserver.observe(box);
    resizeObserver.observe(content);

    let isDragging = false;
    let startY = 0;

    const onMouseDown = (e) => {
      e.preventDefault();
      isDragging = true;
      startY = e.clientY - thumb.getBoundingClientRect().top;
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    };

    const onMouseMove = (e) => {
      if (!isDragging) return;
      const y = e.clientY - box.getBoundingClientRect().top - startY;
      const containerHeight = box.clientHeight;
      const thumbHeight = parseFloat(thumb.style.height);
      const maxThumbTop = containerHeight - thumbHeight;
      const newTop = Math.max(0, Math.min(y, maxThumbTop));
      thumb.style.top = `${newTop}px`;

      const scrollRatio = newTop / maxThumbTop;
      const maxScroll = content.scrollHeight - containerHeight;
      content.scrollTop = scrollRatio * maxScroll;
    };

    const onMouseUp = () => {
      isDragging = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    thumb.addEventListener("mousedown", onMouseDown);

    return () => {
      content.removeEventListener("scroll", updateScrollbar);
      resizeObserver.disconnect();
      thumb.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="subscriptionTierBox"
      style={{
        backgroundColor,
        "--scrollbar-color": buttonColor,
      }}
    >
      <div ref={contentRef} className="customScrollContent">
        {children}
      </div>
      <div className="customScrollBar">
        <div className="customScrollTrack">
          <div ref={thumbRef} className="customScrollThumb" />
        </div>
      </div>
    </div>
  );
};

export default function SubscriptionDashboard() {
  const currentUserUid = localStorage.getItem("uid");
  const { userid } = useParams();
  const paramsid = userid;
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [userPlanId, setUserPlanId] = useState(null);
  const [freeTrialExpired, setFreeTrialExpired] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [coupon, setCoupon] = useState(null);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [subscriptionTiers, setSubscriptionTiers] = useState([]);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [subscriptionText, setSubscriptionText] = useState('');
  // Bulk (free one-month) users: shown as a "One Month Free Subscription" — never as yearly.
  const [bulkFreeInfo, setBulkFreeInfo] = useState(null);

  const sliderRef = useRef(null);
  const currentInterval = useRef(null);
  const currentScrollListener = useRef(null);

  // Fetch subscription text with onSnapshot
  useEffect(() => {
    const subTextRef = doc(firestore, 'SubscriptionText', 'SubTextDoc');
    const unsubscribe = onSnapshot(subTextRef, (docSnap) => {
      if (docSnap.exists()) {
        setSubscriptionText(docSnap.data().text || '');
      } else {
        setSubscriptionText('');
      }
    });
    return () => unsubscribe();
  }, []);

  // Detect bulk (free one-month) user via localStorage uid (they have no Firebase Auth session)
  useEffect(() => {
    const isBulk = localStorage.getItem("bulkUser") === "true";
    if (!currentUserUid || !isBulk) {
      setBulkFreeInfo(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const userDoc = await getDoc(doc(firestore, "users", currentUserUid));
        if (cancelled) return;
        if (userDoc.exists()) {
          const sub = userDoc.data().subscriptionPlan || {};
          if (sub.bulkUser === true || sub.displayPlan === "one_month_free") {
            const expiry = sub.expiryDate?.toDate
              ? sub.expiryDate.toDate()
              : sub.expiryDate
              ? new Date(sub.expiryDate)
              : null;
            const expired = expiry ? expiry.getTime() < Date.now() : false;
            setBulkFreeInfo({ expiry, expired });
          } else {
            setBulkFreeInfo(null);
          }
        }
      } catch (err) {
        console.error("Error loading bulk free subscription info:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserUid]);

  // Log initial user and params
  useEffect(() => {
    console.log("Current User UID:", currentUserUid);
    console.log("Params ID:", paramsid);
    console.log("Authenticated User:", user);
    if (currentUserUid && paramsid && currentUserUid !== paramsid) {
      console.log("Setting isAuthModalOpen to true due to UID mismatch");
      setIsAuthModalOpen(true);
    }
  }, [currentUserUid, paramsid, user]);

  // Fetch subscription plans
  useEffect(() => {
    const fetchSubscriptionPlans = async () => {
      try {
        console.log("Fetching subscription plans from Firestore...");
        const subscriptionPlansSnapshot = await getDocs(
          collection(firestore, "subscription_Set")
        );
        console.log(
          "Firestore subscription_Set docs:",
          subscriptionPlansSnapshot.docs.map((doc) => doc.data())
        );

        if (subscriptionPlansSnapshot.empty) {
          console.warn("No subscription plans found in subscription_Set");
          setError("No subscription plans available");
          return;
        }

        const plans = subscriptionPlansSnapshot.docs.map((doc) => {
          const data = doc.data();
          console.log("Processing Firestore doc:", data);
          const discount =
            data.discount && typeof data.discount === "object"
              ? data.discount.title
              : "";
          return {
            name: data.title || "Untitled Plan",
            price: `$${data.price.toFixed(2)}`,
            secondPrice: data.discount?.note || "",
            subtitle: data.subTitle || "",
            features: data.features || [],
            point: getPointIcon(data.slug),
            buttonText: data.buttonText || "Subscribe",
            planId: data.slug,
            save: discount,
            backgroundColor: formatHexColor(data.backgroundColor) || "#ffffff",
            buttonColor: formatHexColor(data.buttonColor) || "#009cff",
            textColor: formatHexColor(data.textColor) || "#ffffff",
            priceColor: formatHexColor(data.priceColor) || "#000000",
          };
        });

        console.log("Processed Subscription Tiers:", plans);
        setSubscriptionTiers(plans);
      } catch (err) {
        console.error("Error fetching subscription plans:", err);
        setError("Failed to fetch subscription plans");
      }
    };

    fetchSubscriptionPlans();
  }, []);

  const getPointIcon = (slug) => {
    const icon = (() => {
      switch (slug) {
        case "free_trial":
          return point4;
        case "premium_tier_1":
          return point2;
        case "premium_tier_2":
          return point;
        case "premium_tier_3":
          return point3;
        default:
          return point;
      }
    })();
    console.log(`getPointIcon for slug ${slug}:`, icon);
    return icon;
  };

  // Fetch subscription status
  useEffect(() => {
    const fetchSubscriptionStatus = async () => {
      if (user) {
        try {
          console.log("Fetching subscription status for user:", user.uid);
          const userDocRef = doc(firestore, "users", user.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            console.log("User document data:", userData);
            const subscription = userData.subscriptionPlan;
            if (subscription) {
              console.log("Subscription data:", subscription);
              setSubscriptionStatus(subscription.status);
              setUserPlanId(subscription.plan);
            }
            setFreeTrialExpired(userData.freeTrialExpired || false);
            console.log("Free trial expired:", userData.freeTrialExpired);
          } else {
            console.warn("User document does not exist");
          }
        } catch (error) {
          console.error("Error fetching subscription status:", error);
        }
      } else {
        console.log("No authenticated user found");
      }
    };

    fetchSubscriptionStatus();
  }, [user]);

  const checkForDiscount = async (planId) => {
    if (!user) {
      console.log("No user authenticated, cannot check for discounts");
      setError("Please sign in to subscribe");
      return;
    }

    try {
      console.log("Checking for discounts for user:", user.uid, "planId:", planId);

      // Check externaluserdisocunt map in user document FIRST (takes priority)
      const userDocRef = doc(firestore, "users", user.uid);
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        const userData = userDocSnap.data();
        const extDiscount = userData.externaluserdisocunt;
        if (extDiscount && extDiscount.value && extDiscount.type === "percentage") {
          console.log("External user discount found, applying directly to checkout:", extDiscount);
          handleSubscribe(planId, true, "", 'external', -1, true);
          return;
        }
      }

      // If no external discount, check Discounts collection (existing logic)
      const discountsDocRef = doc(firestore, "Discounts", user.uid);
      const discountsSnap = await getDoc(discountsDocRef);
      
      let bestDiscount = null;
      let discountType = null; // 'permanent' or 'oneTime'
      let discountIndex = -1;
      
      if (discountsSnap.exists()) {
        const discountsData = discountsSnap.data();
        const permanentDiscounts = discountsData.permanent || [];
        const oneTimeDiscounts = discountsData.oneTime || [];
        
        // Filter active discounts and find the best one
        const now = Date.now();
        
        // Check permanent discounts (tier-based)
        permanentDiscounts.forEach((discount, index) => {
          if (discount.isActive && discount.discountPercentage) {
            if (!bestDiscount || discount.discountPercentage > bestDiscount.discountPercentage) {
              bestDiscount = discount;
              discountType = 'permanent';
              discountIndex = index;
            }
          }
        });
        
        // Check one-time discounts (gift/wheel)
        oneTimeDiscounts.forEach((discount, index) => {
          if (discount.isActive) {
            // Check if expired
            let isExpired = false;
            if (discount.expiresAt) {
              let expiryMs;
              if (discount.expiresAt.toDate) {
                expiryMs = discount.expiresAt.toDate().getTime();
              } else if (discount.expiresAt instanceof Date) {
                expiryMs = discount.expiresAt.getTime();
              } else {
                expiryMs = new Date(discount.expiresAt).getTime();
              }
              isExpired = now >= expiryMs;
            }
            
            if (!isExpired && discount.discountPercentage) {
              if (!bestDiscount || discount.discountPercentage > bestDiscount.discountPercentage) {
                bestDiscount = discount;
                discountType = 'oneTime';
                discountIndex = index;
              }
            }
          }
        });
      }
      
      if (bestDiscount) {
        console.log("Discount found:", bestDiscount, "Type:", discountType);
        
        if (discountType === 'permanent') {
          console.log("Permanent discount found, applying directly to checkout");
          handleSubscribe(planId, true, bestDiscount.couponCode || "", discountType, discountIndex);
        } else {
          // If one-time discount, show dialog with coupon code
          console.log("One-time discount found, showing dialog");
          setCoupon({
            code: bestDiscount.couponCode || "",
            percentage: bestDiscount.discountPercentage,
            discountType: discountType,
            discountIndex: discountIndex,
          });
          setSelectedPlanId(planId);
          setIsModalOpen(true);
        }
      } else {
        console.log("No discounts found, proceeding with subscription");
        handleSubscribe(planId);
      }
    } catch (err) {
      console.error("Error checking discounts:", err);
      setError("Failed to check for discounts");
    }
  };

  const handleSubscribe = async (planId, useCoupon = false, couponCode = null, discountType = null, discountIndex = -1, useExternalDiscount = false) => {
    if (!user) {
      console.log("No user authenticated, cannot subscribe");
      setError("Please sign in to subscribe");
      return;
    }

    setLoading(true);
    setError(null);
    console.log("Initiating subscription for planId:", planId, "useCoupon:", useCoupon, "couponCode:", couponCode, "discountType:", discountType, "useExternalDiscount:", useExternalDiscount);

    try {
      const functions = getFunctions();
      const createCheckoutSession = httpsCallable(functions, "createCheckoutSession");
      const result = await createCheckoutSession({
        planId,
        userId: user.uid,
        couponCode: useCoupon ? couponCode : null,
        discountType: useCoupon ? discountType : null,
        discountIndex: useCoupon ? discountIndex : -1,
        useExternalDiscount,
        ...getStripeTestModePayload(),
      });
      console.log("Checkout session result:", result.data);

      const { url } = result.data;
      if (url) {
        console.log("Redirecting to checkout URL:", url);
        redirectToStripeCheckout(url);
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (err) {
      console.error("Subscription error:", err);
      setError(err.message || "An error occurred while creating the checkout session");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelSubscription = async (planId) => {
    if (!user) {
      console.log("No user authenticated, cannot cancel subscription");
      setError("Please sign in to cancel subscription");
      return;
    }

    const confirmCancel = window.confirm(
      "Are you sure you want to cancel your subscription? This action will set your subscription status to expired."
    );

    if (!confirmCancel) {
      console.log("Subscription cancellation aborted by user");
      return;
    }

    setLoading(true);
    setError(null);
    console.log("Cancelling subscription for planId:", planId);

    try {
      const userDocRef = doc(firestore, "users", user.uid);
      await updateDoc(userDocRef, {
        "subscriptionPlan.status": "expired",
        "subscriptionPlan.updatedAt": serverTimestamp(),
      });
      setSubscriptionStatus("expired");
      console.log("Subscription cancelled successfully");
    } catch (err) {
      console.error("Error cancelling subscription:", err);
      setError(err.message || "An error occurred while cancelling the subscription");
    } finally {
      setLoading(false);
    }
  };

  const handleUseNow = () => {
    console.log("Using discount now for planId:", selectedPlanId, "coupon:", coupon);
    setIsModalOpen(false);
    handleSubscribe(selectedPlanId, true, coupon?.code, coupon?.discountType, coupon?.discountIndex);
  };

  const handleUseLater = () => {
    console.log("Using discount later for planId:", selectedPlanId);
    setIsModalOpen(false);
    handleSubscribe(selectedPlanId, false);
  };

  const handleLoginRedirect = () => {
    console.log("Redirecting to login with paramsid:", paramsid);
    setIsAuthModalOpen(false);
    navigate(`/login/${paramsid}`);
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && isModalOpen) {
        console.log("Escape key pressed, closing discount modal");
        setIsModalOpen(false);
      }
      if (event.key === "Escape" && isAuthModalOpen) {
        console.log("Escape key pressed, closing auth modal");
        setIsAuthModalOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen, isAuthModalOpen]);

  // Log assets to ensure they are loaded
  console.log("Assets:", { arrowLeft, arrowRight, crown, crown2, crown3, point, point2, point3, point4 });

  // Log states
  console.log("States:", {
    loading,
    error,
    subscriptionStatus,
    userPlanId,
    freeTrialExpired,
    isModalOpen,
    coupon,
    selectedPlanId,
    subscriptionTiers,
    isAuthModalOpen,
  });

  const setupScrollAnimation = (index) => {
    // Clean up previous interval and listener
    if (currentInterval.current) {
      clearInterval(currentInterval.current);
      currentInterval.current = null;
    }
    if (currentScrollListener.current) {
      currentScrollListener.current();
      currentScrollListener.current = null;
    }

    const slide = document.querySelector(`.slick-slide[data-index="${index}"]`);
    if (!slide) return;

    const content = slide.querySelector('.customScrollContent');
    if (!content) return;

    // Reset scroll to top initially
    content.scrollTop = 0;

    const maxScroll = content.scrollHeight - content.clientHeight;

    // Check if scroll is needed
    if (maxScroll <= 0) {
      console.log(`No scroll needed for slide ${index}`);
      return;
    }

    console.log(`Setting up scroll animation for slide ${index}`);

    let isAnimating = false;

    const bounce = () => {
      const tl = gsap.timeline({
        onStart: () => { isAnimating = true; },
        onComplete: () => { isAnimating = false; },
        onInterrupt: () => { isAnimating = false; }
      });

      tl.to(content, {
        duration: 0.5,
        scrollTo: { y: Math.min(90, maxScroll), autoKill: true },
        ease: 'power2.out'
      });

      tl.to(content, {
        duration: 0.5,
        scrollTo: { y: 0, autoKill: true },
        ease: 'power2.in'
      });
    };

    // One-time instant animation when box "opens" (slide becomes active)
    bounce();

    // Repeat every 5 seconds
    currentInterval.current = setInterval(bounce, 5000);

    // Stop repeating if user scrolls manually (when not animating)
    const stopListener = () => {
      if (!isAnimating) {
        if (currentInterval.current) {
          clearInterval(currentInterval.current);
          currentInterval.current = null;
        }
        content.removeEventListener('scroll', stopListener);
      }
    };
    content.addEventListener('scroll', stopListener);
    currentScrollListener.current = () => content.removeEventListener('scroll', stopListener);
  };

  // Slick Slider settings
  const sliderSettings = {
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    arrows: true,
    prevArrow: <PrevArrow />,
    nextArrow: <NextArrow />,
    afterChange: (current) => {
      setupScrollAnimation(current);
    },
    appendDots: (dots) => (
      <div className="subscriptionDots">
        <div className="subscriptionDotsArrows">
          <img
            src={arrowLeft}
            alt="Previous Dot"
            className="dotArrow dotArrowLeft"
            onClick={() => sliderRef.current.slickPrev()}
          />
          <ul style={{ margin: "0px" }}> {dots} </ul>
          <img
            src={arrowRight}
            alt="Next Dot"
            className="dotArrow dotArrowRight"
            onClick={() => sliderRef.current.slickNext()}
          />
        </div>
      </div>
    ),
    customPaging: (i) => (
      <button className="subscriptionDot" aria-label={`Slide ${i + 1}`}></button>
    ),
  };

  // Trigger initial animation for first slide after tiers load
  useEffect(() => {
    if (subscriptionTiers.length > 0 && sliderRef.current) {
      setupScrollAnimation(0);
    }
  }, [subscriptionTiers]);

  return (
    <div className="subscriptionContainer">
      {error && <div className="errorMessage">{error}</div>}

      {bulkFreeInfo && (
        <div className="bulkFreeBanner">
          <p className="bulkFreeBannerTitle">
            {bulkFreeInfo.expired
              ? "Your One Month Free Subscription has expired"
              : "You're on a One Month Free Subscription"}
          </p>
          <p className="bulkFreeBannerText">
            {bulkFreeInfo.expired
              ? "Choose a plan below to continue using the platform."
              : bulkFreeInfo.expiry
              ? `Full platform access — expires on ${bulkFreeInfo.expiry.toLocaleDateString(
                  "en-US",
                  { day: "numeric", month: "short", year: "numeric" }
                )}.`
              : "Enjoy full access to the platform."}
          </p>
        </div>
      )}
      <div className="subscriptionSliderContainer">
        {subscriptionTiers.length === 0 ? (
          <div></div>
        ) : (
        <Slider {...sliderSettings} className="subscriptionSlider" ref={sliderRef}>
  {subscriptionTiers.map((tier) => {
    const isUserPlan = tier.planId === userPlanId;
    const showCancelButton = isUserPlan && subscriptionStatus === "active";
    const isFreeTrialExpired = tier.planId === "free_trial" && freeTrialExpired;
    console.log(`Rendering tier: ${tier.name}`, {
      isUserPlan,
      showCancelButton,
      isFreeTrialExpired,
      planId: tier.planId,
    });

    return (
      <CustomScrollbar
        key={tier.planId}
        backgroundColor={tier.backgroundColor}
        buttonColor={tier.buttonColor}
      >
        <div className="subscriptionHeader">
          {tier.save && (
            <div className="subscriptionHeaderIcon">
              {tier.planId !== "free_trial_7_days_free" ?
                <img
                  src={getCrownIcon(tier.planId)}
                  alt="Crown"
                  className="crownIcon"
                  style={{ filter: getSvgFilter(tier.buttonColor) }}
                />
              :
                <div className="EmptyCrown"></div>
              }
              <div
                className="subcriptionHeaderSave"
                style={{
                  backgroundColor: tier.buttonColor,
                  color: "#ffffff",
                }}
              >
                {tier.save}
              </div>
            </div>
          )}
        </div>
        <div className="subscriptionName" style={{ color: tier.textColor }}>
          <p>{tier.name}</p>
        </div>
        {tier.subtitle && (
          <div className="subscriptionDesc" style={{ color: tier.textColor }}>
            {tier.subtitle}
          </div>
        )}
        <div
          className="subscriptionPriceBox"
          style={{ backgroundColor: tier.buttonColor }}
        >
          <p style={{ color: tier.priceColor }}>
            <strong>Price:</strong> {tier.price}
            {tier.planId !== "free_trial_7_days_free" && <span>/month</span>}
          </p>
          {tier.secondPrice && (
            <p style={{ color: tier.priceColor }}>{tier.secondPrice}</p>
          )}
        </div>
        <div className="subscriptionFeatures" style={{ color: tier.textColor }}>
          <ul>
            {tier.features.map((feature, i) => (
              <li key={i}>
                <img
                  src={tier.point}
                  alt="Point"
                  className="featureBullet"
                  style={{ filter: getSvgFilter(tier.buttonColor) }}
                />
                {feature}
              </li>
            ))}
          </ul>
        </div>
        <div className="subcriptionButton">
          <button
            onClick={() =>
              showCancelButton
                ? handleCancelSubscription(tier.planId)
                : checkForDiscount(tier.planId)
            }
            disabled={loading || isFreeTrialExpired}
            style={{
              backgroundColor: tier.buttonColor,
              color: "#ffffff",
            }}
          >
            {loading
              ? "Processing..."
              : showCancelButton
              ? "Cancel Subscription"
              : isFreeTrialExpired
              ? "Already Subscribed"
              : tier.buttonText}
              
          </button>
        </div>
      </CustomScrollbar>
    );
  })}
</Slider>
        )}
      </div>

      {isModalOpen && (
        <div className="customDialogOverlay" onClick={handleUseLater}>
          <div
            className="customDialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-labelledby="dialog-heading"
          >
            <div className="congratsDilogHeading" id="dialog-heading">
              <h2>Discount Available!</h2>
            </div>
            <div className="congratsDilogText">
              <p>
                {coupon
                  ? `A ${coupon.percentage}% discount is available! Use coupon code: ${coupon.code}.`
                  : "No discount details available."}
              </p>
            </div>
            <div className="dilogBoxCongratsButtons">
              <button onClick={handleUseLater} aria-label="Use Later">
                Use Later
              </button>
              <button onClick={handleUseNow} aria-label="Use Now">
                Use Now
              </button>
            </div>
          </div>
        </div>
      )}

      {isAuthModalOpen && (
        <div className="customDialogOverlay" onClick={() => setIsAuthModalOpen(false)}>
          <div
            className="customDialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-labelledby="auth-dialog-heading"
          >
            <div className="congratsDilogHeading" id="auth-dialog-heading">
              <h2>Authentication Required</h2>
            </div>
            <div className="congratsDilogText">
              <p>You are not logged in. Please log in to continue.</p>
            </div>
            <div className="dilogBoxCongratsButtons">
              <button onClick={handleLoginRedirect} aria-label="Log In">
                Log In
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="subscriptionTestimonialsText">
       <p>{subscriptionText}</p>
      </div>
     <div className="subscriptionTestimonials">
       <Testimonial/>
     </div>
    </div>
    
  );
}

const getCrownIcon = (planId) => {
  const icon = (() => {
    switch (planId) {
      case "premium_tier_1":
        return crown2;
      case "premium_tier_2":
        return crown;
      case "premium_tier_3":
        return crown3;
      default:
        return null;
    }
  })();
  return icon;
};