import React, { useEffect, useRef, useState, useCallback } from "react";
import { gsap } from "gsap";
import confetti from "canvas-confetti";
import "./progressBar.css";
// Badges
import silverBadge from "../../assets/badges/silver.png";
import goldBadge from "../../assets/badges/gold.png";
import platinumBadge from "../../assets/badges/platinium.png";
import CustomProgressBar from "./customProgressBar";
import {
  doc,
  onSnapshot,
  updateDoc,
  getDoc,
  addDoc,
  collection,
  query,
  where,
  getDocs,
  setDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { firestore } from "../../firebase";
// Floating points trigger
import { showFloatingPoints } from "./FloatingPoints";
import { useLocation, useNavigate } from "react-router-dom";
import ProductTour from "../ProductTour/ProductTour";

const EPProgressBar = ({ currentEP: propEP = 1840 }) => {
  const [currentEP, setCurrentEP] = useState(propEP);
  const [currentTier, setCurrentTier] = useState("normal");
  const [isLoading, setIsLoading] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({
    x: 0,
    y: 0,
    width: 220,
  });
  const [screenSize, setScreenSize] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 1390,
    height: typeof window !== "undefined" ? window.innerHeight : 800,
  });
  const navigate = useNavigate();
  const location = useLocation();

  const userId = localStorage.getItem("uid");
  const prevEPRef = useRef(currentEP);
  const prevHiddenPointsRef = useRef(0);
  const prevTotalEPRef = useRef(0);
  const streakProcessedRef = useRef(false);
  const userDocRef = useRef(null);
  const containerRef = useRef(null);
  const dropdownRef = useRef(null);
  const fillRef = useRef(null);
  const lastFullPosRef = useRef(null);
  const lastFloatingPointsTimeRef = useRef(0);
  const pendingPointsRef = useRef(0);
  const debounceTimeoutRef = useRef(null);
  const lastShownEPRef = useRef(0); // Track last EP value we showed floating points for

  // ██████████████████████████████████████████████████████████████████
  // 🎯 CONTAINER & POSITION SETTINGS
  // ██████████████████████████████████████████████████████████████████

  // Maximum width of your website container
  const MAX_CONTAINER_WIDTH = 1390;

  // === FIXED DIMENSIONS - These will NOT change on resize ===
  const FULL_WIDTH = 400; // Base width when expanded
  const FULL_HEIGHT = 140; // Base height when expanded
  const MINIMIZED_WIDTH = 56; // Base width when minimized
  const MINIMIZED_HEIGHT = 45; // Base height when minimized

  // === FULL SIZE (Expanded) Position Settings ===
  const FULL_SIZE_MARGIN_RIGHT = 140;
  const FULL_SIZE_TOP = 40;

  // === MINIMIZED Position Settings ===
  const MINIMIZED_MARGIN_LEFT = 190;
  const MINIMIZED_LEFT_PERCENTAGE = null;
  const MINIMIZED_TOP = location.pathname === "/userDashboard" ? 30 : 50;

  const getExpandedDimensions = useCallback(() => {
    if (typeof window === "undefined") {
      return { width: FULL_WIDTH, height: FULL_HEIGHT };
    }

    const viewportWidth = window.innerWidth;
    // Heights are minimum targets for animation; expanded state uses height:auto after.
    if (viewportWidth <= 420) {
      return { width: Math.min(300, viewportWidth - 20), height: 168 };
    }
    if (viewportWidth <= 640) {
      return { width: Math.min(330, viewportWidth - 24), height: 172 };
    }
    if (viewportWidth <= 900) {
      return { width: Math.min(360, viewportWidth - 28), height: 150 };
    }
    return { width: FULL_WIDTH, height: FULL_HEIGHT };
  }, []);

  const getMinimizedDimensions = useCallback(() => {
    if (typeof window === "undefined") {
      return { width: MINIMIZED_WIDTH, height: MINIMIZED_HEIGHT };
    }

    if (window.innerWidth <= 480) {
      return { width: 50, height: 40 };
    }
    return { width: MINIMIZED_WIDTH, height: MINIMIZED_HEIGHT };
  }, []);

  // ██████████████████████████████████████████████████████████████████
  // Store relative position (as ratio 0-1) to maintain position on resize
  // ██████████████████████████████████████████████████████████████████
  const relativePositionRef = useRef({
    xRatio: null,
    yRatio: null,
    isSet: false,
  });

  // ██████████████████████████████████████████████████████████████████
  // Helper function to get the virtual container bounds (max 1390px, centered)
  // ██████████████████████████████████████████████████████████████████
  const getContainerBounds = useCallback(() => {
    const screenWidth = window.innerWidth;
    const containerWidth = Math.min(screenWidth, MAX_CONTAINER_WIDTH);
    const containerLeft = (screenWidth - containerWidth) / 2;
    const containerRight = containerLeft + containerWidth;

    return {
      left: containerLeft,
      right: containerRight,
      width: containerWidth,
      screenWidth: screenWidth,
    };
  }, []);

  // ██████████████████████████████████████████████████████████████████
  // Get current dimensions based on minimized state
  // ██████████████████████████████████████████████████████████████████
  const getCurrentDimensions = useCallback(() => {
    const expanded = getExpandedDimensions();
    const minimized = getMinimizedDimensions();
    return {
      width: isMinimized ? minimized.width : expanded.width,
      height: isMinimized ? minimized.height : expanded.height,
    };
  }, [isMinimized, getExpandedDimensions, getMinimizedDimensions]);

  // ██████████████████████████████████████████████████████████████████
  // Calculate positions relative to the container bounds
  // ██████████████████████████████████████████████████████████████████
  const getDefaultFullX = useCallback(() => {
    const bounds = getContainerBounds();
    const expanded = getExpandedDimensions();
    const fullRightMargin =
      bounds.screenWidth <= 900 ? 12 : FULL_SIZE_MARGIN_RIGHT;
    return bounds.right - expanded.width - fullRightMargin;
  }, [getContainerBounds, getExpandedDimensions]);

  const getDefaultMinX = useCallback(() => {
    const bounds = getContainerBounds();
    const minimized = getMinimizedDimensions();

    if (MINIMIZED_LEFT_PERCENTAGE !== null) {
      const calculated = bounds.left + bounds.width * MINIMIZED_LEFT_PERCENTAGE;
      const maxAllowed =
        bounds.left + bounds.width / 2 - minimized.width;
      return Math.max(bounds.left + 20, Math.min(calculated, maxAllowed));
    }

    // Keep the orb on-screen on narrow phones (190px margin overflows ~320–390vw).
    if (bounds.screenWidth <= 640) {
      return Math.max(
        bounds.left + 12,
        Math.min(bounds.left + 16, bounds.right - minimized.width - 12),
      );
    }

    return Math.min(
      bounds.left + MINIMIZED_MARGIN_LEFT,
      bounds.right - minimized.width - 12,
    );
  }, [getContainerBounds, getMinimizedDimensions]);

  // ██████████████████████████████████████████████████████████████████
  // Convert pixel position to relative ratio
  // ██████████████████████████████████████████████████████████████████
  const positionToRatio = useCallback(
    (x, y) => {
      const bounds = getContainerBounds();
      const dims = getCurrentDimensions();

      const effectiveWidth = bounds.width - dims.width - 20;
      const xRatio = Math.max(
        0,
        Math.min(1, (x - bounds.left - 10) / effectiveWidth),
      );
      const yRatio = Math.max(
        0,
        Math.min(1, y / (window.innerHeight - dims.height)),
      );

      return { xRatio, yRatio };
    },
    [getContainerBounds, getCurrentDimensions],
  );

  // ██████████████████████████████████████████████████████████████████
  // Convert relative ratio to pixel position
  // ██████████████████████████████████████████████████████████████████
  const ratioToPosition = useCallback(
    (xRatio, yRatio) => {
      const bounds = getContainerBounds();
      const dims = getCurrentDimensions();

      const effectiveWidth = bounds.width - dims.width - 20;
      const x = bounds.left + 10 + xRatio * effectiveWidth;
      const y = yRatio * (window.innerHeight - dims.height);

      const minX = bounds.left + 10;
      const maxX = bounds.right - dims.width - 10;
      const maxY = window.innerHeight - dims.height - 10;

      return {
        x: Math.max(minX, Math.min(maxX, x)),
        y: Math.max(10, Math.min(maxY, y)),
      };
    },
    [getContainerBounds, getCurrentDimensions],
  );

  const currentPosRef = useRef({
    x: typeof window !== "undefined" ? getDefaultFullX() : 0,
    y: FULL_SIZE_TOP,
  });

  // Drag state refs
  const isDraggingRef = useRef(false);
  const isClickRef = useRef(false);
  const clickTimerRef = useRef(null);
  const dragStartRef = useRef({ x: 0, y: 0, elemX: 0, elemY: 0 });
  const animationFrameRef = useRef(null);
  const touchIdentifierRef = useRef(null);
  const hasDraggedRef = useRef(false);
  const dropdownOpenRef = useRef(false);
  const touchMovedRef = useRef(false);
  const suppressMouseUntilRef = useRef(0);

  const LONG_CLICK_DURATION = 150;

  const highestAppliedDiscountRef = useRef(0);
  const discountCelebrationShownRef = useRef(false);
  const freezeInitializedRef = useRef(false);

  useEffect(() => {
    dropdownOpenRef.current = dropdownOpen;
  }, [dropdownOpen]);

  // ██████████████████████████████████████████████████████████████████
  // Screen size detection - maintains position, dimensions stay FIXED
  // ██████████████████████████████████████████████████████████████████
  useEffect(() => {
    const handleResize = () => {
      const newWidth = window.innerWidth;
      const newHeight = window.innerHeight;

      if (newWidth === screenSize.width && newHeight === screenSize.height) {
        return;
      }

      setScreenSize({ width: newWidth, height: newHeight });

      const container = containerRef.current;
      if (!container || isLoading) return;

      const bounds = getContainerBounds();
      const dims = getCurrentDimensions();

      let newX, newY;

      if (relativePositionRef.current.isSet) {
        const newPos = ratioToPosition(
          relativePositionRef.current.xRatio,
          relativePositionRef.current.yRatio,
        );
        newX = newPos.x;
        newY = newPos.y;
      } else {
        if (isMinimized) {
          newX = getDefaultMinX();
          newY = MINIMIZED_TOP;
        } else {
          newX = getDefaultFullX();
          newY = window.innerWidth <= 900 ? 12 : FULL_SIZE_TOP;
        }
      }

      const minX = bounds.left + 10;
      const maxX = bounds.right - dims.width - 10;
      const maxY = window.innerHeight - dims.height - 10;

      newX = Math.max(minX, Math.min(newX, maxX));
      newY = Math.max(10, Math.min(newY, maxY));

      currentPosRef.current = { x: newX, y: newY };

      // Only animate position, NOT dimensions (they stay fixed)
      gsap.to(container, {
        left: newX,
        top: newY,
        duration: 0.3,
        ease: "power2.out",
      });

      if (!isMinimized) {
        lastFullPosRef.current = { x: newX, y: newY };
      }
    };

    let resizeTimeout;
    const debouncedResize = () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(handleResize, 100);
    };

    window.addEventListener("resize", debouncedResize);
    return () => {
      window.removeEventListener("resize", debouncedResize);
      clearTimeout(resizeTimeout);
    };
  }, [
    screenSize,
    isMinimized,
    isLoading,
    getContainerBounds,
    getDefaultMinX,
    getDefaultFullX,
    ratioToPosition,
    getCurrentDimensions,
  ]);

  // ────────────────────────────── All your existing logic (unchanged) ──────────────────────────────

  const pointFields = [
    "AddNewFriend",
    "AiVoice",
    "ChapterComplete",
    "CommentOnCommunityPost",
    "Course100",
    "Course25",
    "Course50",
    "CreateCommunityPost",
    "DailyLogin",
    "DailyNews",
    "DailySearch",
    "Device100",
    "Device25",
    "Device50",
    "DeviceImageSaved",
    "DeviceOfTheDay",
    "DeviceSlideInteraction",
    "DeviceStudy",
    "DigitalNotePad",
    "FillInTheeBlanksQuiz",
    "MCQS",
    "ReactOnCommunityPost",
    "ReplyOnComment",
    "SaveCourseNotePad",
    "SaveDeviceNotePad",
    "audio",
    "openCourse",
  ];

  const getTierFreezes = (tier) => {
    const tierFreezeMap = {
      silver: 0,
      gold: 2,
      platinum: 5,
    };
    return tierFreezeMap[tier] || 0;
  };

  const getNextMonthSameDay = () => {
    const now = new Date();
    const currentDay = now.getDate();
    now.setMonth(now.getMonth() + 1);
    const daysInNextMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
    ).getDate();
    const adjustedDay = Math.min(currentDay, daysInNextMonth);
    now.setDate(adjustedDay);
    return Timestamp.fromDate(now);
  };

  const giveStreakFreezes = async (tier) => {
    if (!userId || !userDocRef.current) return;

    const freezesToGive = getTierFreezes(tier);
    if (freezesToGive <= 0) return;

    try {
      const snap = await getDoc(userDocRef.current);
      if (!snap.exists()) return;

      const freezeData = {
        streakFreeze: freezesToGive,
        freezesGiven: true,
        freezesGivenAt: serverTimestamp(),
        freezeRenewalDate: getNextMonthSameDay(),
        freezesUsed: 0,
        totalFreezesGiven: freezesToGive,
        tierAtFreezeGiven: tier,
        freezesLastUpdated: serverTimestamp(),
      };

      await updateDoc(userDocRef.current, freezeData);

      if (freezesToGive > 0) {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors:
            tier === "gold"
              ? ["#FFD700", "#FFEC8B"]
              : tier === "platinum"
                ? ["#E5E4E2", "#FFFFFF"]
                : ["#C0C0C0", "#E8E8E8"],
        });

        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const position = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          };
          showFloatingPoints(freezesToGive, position, {
            text: `${freezesToGive} Streak Freezes!`,
            color:
              tier === "gold"
                ? "#FFD700"
                : tier === "platinum"
                  ? "#E5E4E2"
                  : "#C0C0C0",
          });
        }
      }
    } catch (error) {
      console.error(`Error giving streak freezes for ${tier} tier:`, error);
    }
  };

  const checkAndRenewFreezes = async (tier) => {
    if (!userId || !userDocRef.current) return;

    try {
      const snap = await getDoc(userDocRef.current);
      if (!snap.exists()) return;

      const data = snap.data();
      const freezesGiven = data.freezesGiven || false;
      const renewalDate = data.freezeRenewalDate;

      if (!freezesGiven) {
        await giveStreakFreezes(tier);
        return;
      }

      if (renewalDate) {
        const now = Timestamp.now();
        const renewalTimestamp =
          renewalDate instanceof Timestamp
            ? renewalDate
            : Timestamp.fromDate(new Date(renewalDate));

        if (now.seconds >= renewalTimestamp.seconds) {
          const freezesToGive = getTierFreezes(tier);

          const updateData = {
            streakFreeze: freezesToGive,
            freezesGivenAt: serverTimestamp(),
            freezeRenewalDate: getNextMonthSameDay(),
            freezesUsed: 0,
            totalFreezesGiven: freezesToGive,
            tierAtFreezeGiven: tier,
            freezesLastUpdated: serverTimestamp(),
          };

          await updateDoc(userDocRef.current, updateData);

          confetti({
            particleCount: 80,
            spread: 60,
            origin: { y: 0.6 },
            colors: ["#03dac6", "#018786"],
          });
        }
      }
    } catch (error) {
      console.error("Error checking/renewing streak freezes:", error);
    }
  };

  const updateFreezesForTier = async (tier) => {
    if (!userId || tier === "normal" || tier === "silver") return;

    try {
      const snap = await getDoc(userDocRef.current);
      if (!snap.exists()) return;

      const data = snap.data();
      const freezesGiven = data.freezesGiven || false;
      const tierAtFreezeGiven = data.tierAtFreezeGiven;
      const freezesToGive = getTierFreezes(tier);

      if (!freezesGiven) {
        await giveStreakFreezes(tier);
        return;
      }

      if (
        tier !== tierAtFreezeGiven &&
        freezesToGive > getTierFreezes(tierAtFreezeGiven || "silver")
      ) {
        const updateData = {
          streakFreeze: freezesToGive,
          freezesGivenAt: serverTimestamp(),
          freezeRenewalDate: getNextMonthSameDay(),
          freezesUsed: 0,
          totalFreezesGiven: freezesToGive,
          tierAtFreezeGiven: tier,
          freezesLastUpdated: serverTimestamp(),
        };

        await updateDoc(userDocRef.current, updateData);

        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 },
          colors:
            tier === "platinum"
              ? ["#E5E4E2", "#FFFFFF", "#FFD700"]
              : ["#FFD700", "#FFEC8B"],
        });
      }
    } catch (error) {
      console.error("Error updating freezes for tier:", error);
    }
  };

  useEffect(() => {
    const initializeStreakFreezes = async () => {
      if (!userId || freezeInitializedRef.current) return;

      try {
        if (!userDocRef.current) {
          userDocRef.current = doc(firestore, "EssentiaPoints", userId);
        }

        const snap = await getDoc(userDocRef.current);
        if (!snap.exists()) {
          const initialData = {
            streakFreeze: 0,
            freezesGiven: false,
            freezesGivenAt: null,
            freezeRenewalDate: null,
            freezesUsed: 0,
            totalFreezesGiven: 0,
            tierAtFreezeGiven: null,
            freezesLastUpdated: null,
          };

          await setDoc(userDocRef.current, initialData, { merge: true });
        }

        freezeInitializedRef.current = true;
      } catch (error) {
        console.error("Error initializing streak freezes:", error);
      }
    };

    initializeStreakFreezes();
  }, [userId]);

  useEffect(() => {
    if (!userId || currentTier === "normal" || !freezeInitializedRef.current)
      return;

    const handleFreezesForTier = async () => {
      try {
        await checkAndRenewFreezes(currentTier);
        await updateFreezesForTier(currentTier);
      } catch (error) {
        console.error("Error handling freezes for tier:", error);
      }
    };

    handleFreezesForTier();
  }, [currentTier, userId]);

  const getTier = (ep) => {
    if (ep >= 10000) return "platinum";
    if (ep >= 4000) return "gold";
    if (ep >= 1500) return "silver";
    return "normal";
  };

  const getTierDiscountPercentage = (tier) => {
    const tierDiscountMap = {
      silver: 5,
      gold: 10,
      platinum: 20,
    };
    return tierDiscountMap[tier] || 0;
  };

  const findExistingTierDiscount = async () => {
    if (!userId) return null;

    try {
      const discountsDocRef = doc(firestore, "Discounts", userId);
      const discountsSnap = await getDoc(discountsDocRef);

      if (discountsSnap.exists()) {
        const discountsData = discountsSnap.data();
        const permanentDiscounts = discountsData.permanent || [];

        // Find tier-based discount (highest percentage)
        let highestDiscount = null;
        let highestPercentage = 0;

        permanentDiscounts.forEach((discount) => {
          if (
            discount.discountType === "tier_based" &&
            discount.discountPercentage > highestPercentage
          ) {
            highestPercentage = discount.discountPercentage;
            highestDiscount = discount;
          }
        });

        return highestDiscount;
      }
      return null;
    } catch (error) {
      console.error("Error finding existing tier discount:", error);
      return null;
    }
  };

  const createOrUpdateTierDiscount = async (tier, isTemporaryTier = false) => {
    if (!userId) return;

    // Only create/update discount if user has actually reached this tier (not temporary)
    if (isTemporaryTier) {
      // Don't create permanent discount for temporary tier
      return;
    }

    const userDocRefLocal = doc(firestore, "EssentiaPoints", userId);
    const userSnap = await getDoc(userDocRefLocal);
    if (!userSnap.exists()) return;

    const userData = userSnap.data();
    const userTotalEP = userData.totalPoints || userData.totalEP || 0;
    const userCurrentTier = getTier(userTotalEP);

    // Verify user has reached the tier before applying discount
    const tierOrder = { normal: 0, silver: 1, gold: 2, platinum: 3 };
    const userTierLevel = tierOrder[userCurrentTier] || 0;
    const targetTierLevel = tierOrder[tier] || 0;

    if (userTierLevel < targetTierLevel) {
      // User hasn't reached this tier yet, don't apply discount
      console.log(
        `User hasn't reached ${tier} tier yet. Current tier: ${userCurrentTier}`,
      );
      return;
    }

    const discountPercentage = getTierDiscountPercentage(tier);
    if (!discountPercentage) return;

    if (highestAppliedDiscountRef.current >= discountPercentage) {
      return;
    }

    let shouldCelebrate = false;

    try {
      const discountsDocRef = doc(firestore, "Discounts", userId);
      const discountsSnap = await getDoc(discountsDocRef);

      const permanentDiscount = {
        couponCode: "",
        discountPercentage: discountPercentage,
        discountType: "tier_based",
        tier: tier,
        createdAt: Timestamp.now(), // Can't use serverTimestamp() in array elements
        isActive: true,
      };

      if (discountsSnap.exists()) {
        const discountsData = discountsSnap.data();
        const permanentDiscounts = discountsData.permanent || [];

        // Check if tier discount already exists
        const existingTierDiscountIndex = permanentDiscounts.findIndex(
          (d) => d.discountType === "tier_based" && d.tier === tier,
        );

        if (existingTierDiscountIndex >= 0) {
          // Update existing tier discount
          const updatedPermanent = [...permanentDiscounts];
          updatedPermanent[existingTierDiscountIndex] = {
            ...permanentDiscount,
            createdAt:
              permanentDiscounts[existingTierDiscountIndex].createdAt ||
              Timestamp.now(),
          };

          await updateDoc(discountsDocRef, {
            permanent: updatedPermanent,
            updatedAt: serverTimestamp(),
          });

          shouldCelebrate =
            discountPercentage >
            (permanentDiscounts[existingTierDiscountIndex].discountPercentage ||
              0);
        } else {
          // Add new tier discount
          await updateDoc(discountsDocRef, {
            permanent: [...permanentDiscounts, permanentDiscount],
            updatedAt: serverTimestamp(),
          });
          shouldCelebrate = true;
        }
      } else {
        // Create new document
        await setDoc(discountsDocRef, {
          userId: userId,
          permanent: [permanentDiscount],
          oneTime: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        shouldCelebrate = true;
      }

      highestAppliedDiscountRef.current = discountPercentage;

      if (shouldCelebrate && !discountCelebrationShownRef.current) {
        discountCelebrationShownRef.current = true;

        confetti({
          particleCount: 150,
          spread: 100,
          origin: { y: 0.6 },
          colors:
            tier === "silver"
              ? ["#C0C0C0", "#E8E8E8"]
              : tier === "gold"
                ? ["#FFD700", "#FFEC8B"]
                : ["#E5E4E2", "#FFFFFF"],
        });

        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const position = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          };
          showFloatingPoints(discountPercentage, position, {
            text: `${discountPercentage}% ${
              tier.charAt(0).toUpperCase() + tier.slice(1)
            } Discount!`,
            color:
              tier === "silver"
                ? "#C0C0C0"
                : tier === "gold"
                  ? "#FFD700"
                  : "#E5E4E2",
          });
        }
      }
    } catch (error) {
      console.error(`Error creating/updating ${tier} tier discount:`, error);
    }
  };

  useEffect(() => {
    const initializeDiscountTracking = async () => {
      if (!userId) return;

      try {
        // Get user's current tier first
        const userDocRefLocal = doc(firestore, "EssentiaPoints", userId);
        const userSnap = await getDoc(userDocRefLocal);
        if (!userSnap.exists()) return;

        const userData = userSnap.data();
        const userTotalEP = userData.totalPoints || userData.totalEP || 0;
        const userCurrentTier = getTier(userTotalEP);

        // Check if user has temporary tier
        const tierUpgradeActive = userData.tierUpgradeActive;
        const tierUpgradeExpiresAt = userData.tierUpgradeExpiresAt;
        let isTemporaryTierActive = false;

        if (tierUpgradeActive && tierUpgradeExpiresAt) {
          let expiryMs;
          if (tierUpgradeExpiresAt.toDate) {
            expiryMs = tierUpgradeExpiresAt.toDate().getTime();
          } else if (tierUpgradeExpiresAt instanceof Date) {
            expiryMs = tierUpgradeExpiresAt.getTime();
          } else {
            expiryMs = new Date(tierUpgradeExpiresAt).getTime();
          }
          isTemporaryTierActive = Date.now() < expiryMs;
        }

        // If temporary tier is active, remove tier-based discount from permanent array
        if (isTemporaryTierActive) {
          const discountsDocRef = doc(firestore, "Discounts", userId);
          const discountsSnap = await getDoc(discountsDocRef);

          if (discountsSnap.exists()) {
            const discountsData = discountsSnap.data();
            const permanentDiscounts = discountsData.permanent || [];

            // Remove tier-based discounts (they should not exist for temporary tiers)
            const filteredPermanent = permanentDiscounts.filter(
              (d) => d.discountType !== "tier_based",
            );

            if (filteredPermanent.length !== permanentDiscounts.length) {
              await updateDoc(discountsDocRef, {
                permanent: filteredPermanent,
                updatedAt: serverTimestamp(),
              });
              console.log("Removed tier-based discount due to temporary tier");
            }
          }
          highestAppliedDiscountRef.current = 0;
          discountCelebrationShownRef.current = false;
          return;
        }

        // For permanent tiers, check and set discount
        const existingDiscount = await findExistingTierDiscount();
        if (existingDiscount) {
          // Only keep discount if user has reached that tier or higher
          const discountTier = existingDiscount.tier || "normal";
          const tierOrder = { normal: 0, silver: 1, gold: 2, platinum: 3 };
          const userTierLevel = tierOrder[userCurrentTier] || 0;
          const discountTierLevel = tierOrder[discountTier] || 0;

          if (userTierLevel >= discountTierLevel) {
            // User has reached the tier, keep the discount
            highestAppliedDiscountRef.current =
              existingDiscount.discountPercentage;
            discountCelebrationShownRef.current = true;
          } else {
            // User hasn't reached the tier yet, remove the discount
            const discountsDocRef = doc(firestore, "Discounts", userId);
            const discountsSnap = await getDoc(discountsDocRef);

            if (discountsSnap.exists()) {
              const discountsData = discountsSnap.data();
              const permanentDiscounts = discountsData.permanent || [];

              const filteredPermanent = permanentDiscounts.filter(
                (d) =>
                  !(d.discountType === "tier_based" && d.tier === discountTier),
              );

              await updateDoc(discountsDocRef, {
                permanent: filteredPermanent,
                updatedAt: serverTimestamp(),
              });
            }
            highestAppliedDiscountRef.current = 0;
            discountCelebrationShownRef.current = false;
          }
        } else {
          discountCelebrationShownRef.current = false;
        }
      } catch (error) {
        console.error("Error initializing discount tracking:", error);
      }
    };

    initializeDiscountTracking();
  }, [userId]);

  useEffect(() => {
    if (!userId || currentTier === "normal") return;

    // Check if current tier is temporary
    const checkTierType = async () => {
      try {
        const userDocRefLocal = doc(firestore, "EssentiaPoints", userId);
        const userSnap = await getDoc(userDocRefLocal);
        if (!userSnap.exists()) return;

        const userData = userSnap.data();
        const tierUpgradeActive = userData.tierUpgradeActive;
        const tierUpgradeExpiresAt = userData.tierUpgradeExpiresAt;
        const temporaryTier = userData.tier;

        let isTemporaryTierActive = false;
        if (
          tierUpgradeActive &&
          tierUpgradeExpiresAt &&
          temporaryTier === currentTier
        ) {
          let expiryMs;
          if (tierUpgradeExpiresAt.toDate) {
            expiryMs = tierUpgradeExpiresAt.toDate().getTime();
          } else if (tierUpgradeExpiresAt instanceof Date) {
            expiryMs = tierUpgradeExpiresAt.getTime();
          } else {
            expiryMs = new Date(tierUpgradeExpiresAt).getTime();
          }
          isTemporaryTierActive = Date.now() < expiryMs;
        }

        // Only create permanent discount if tier is not temporary
        if (!isTemporaryTierActive) {
          createOrUpdateTierDiscount(currentTier, false);
        } else {
          // Remove tier discount if temporary tier is active
          const discountsDocRef = doc(firestore, "Discounts", userId);
          const discountsSnap = await getDoc(discountsDocRef);

          if (discountsSnap.exists()) {
            const discountsData = discountsSnap.data();
            const permanentDiscounts = discountsData.permanent || [];

            const filteredPermanent = permanentDiscounts.filter(
              (d) => d.discountType !== "tier_based",
            );

            if (filteredPermanent.length !== permanentDiscounts.length) {
              await updateDoc(discountsDocRef, {
                permanent: filteredPermanent,
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
      } catch (error) {
        console.error("Error checking tier type:", error);
      }
    };

    checkTierType();
  }, [currentTier, userId]);

  useEffect(() => {
    if (!userId || currentTier === "normal") return;

    const applyBoost = async () => {
      const epPointsRef = doc(firestore, "EPPoints", userId);
      const snap = await getDoc(epPointsRef);

      if (!snap.exists()) return;

      const data = snap.data();
      let updates = {};
      let shouldUpdate = false;

      if (currentTier === "gold" && data.isGoldBoost !== true) {
        pointFields.forEach((field) => {
          const value = Number(data[field]) || 0;
          if (value > 0) {
            const boostedValue = Math.round(value * 1.04);
            updates[field] = Math.max(boostedValue, value + 1);
          }
        });
        updates.isGoldBoost = true;
        shouldUpdate = true;
      }

      if (currentTier === "platinum" && data.isPlatinumBoost !== true) {
        pointFields.forEach((field) => {
          const value = Number(data[field]) || 0;
          if (value > 0) {
            updates[field] = Math.ceil(value * 1.04);
          }
        });
        updates.isPlatinumBoost = true;
        shouldUpdate = true;
      }

      if (shouldUpdate) {
        try {
          await updateDoc(epPointsRef, updates);

          confetti({
            particleCount: 150,
            spread: 100,
            origin: { y: 0.6 },
            colors:
              currentTier === "gold"
                ? ["#ffd700", "#ffec8b"]
                : ["#e5e5e5", "#ffffff"],
          });
        } catch (error) {
          console.error("Error applying tier boost:", error);
        }
      }
    };

    applyBoost();
  }, [currentTier, userId]);

  const celebrateStreak = (newStreak) => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#bb86fc", "#03dac6", "#ffd700"],
    });
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      const position = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      showFloatingPoints(1, position, {
        text: `+1 Streak! (${newStreak})`,
        color: "#ffd700",
      });
    }
  };

  useEffect(() => {
    if (!userId) {
      setCurrentEP(0);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    userDocRef.current = doc(firestore, "EssentiaPoints", userId);
    const unsubscribe = onSnapshot(
      userDocRef.current,
      async (snap) => {
        try {
          if (snap.exists()) {
            const data = snap.data();
            const liveEP = data.totalPoints || data.totalEP || 0;
            const liveHiddenPoints = Number(data.hiddenPoints) || 0;
            const dailyEarned = Number(data.dailyEP) || 0;
            const streakAddedToday = data.streakAdded === true;

            // Set EP immediately so UI updates right away
            setCurrentEP(liveEP);

            // Check for temporary tier upgrade
            const tierUpgradeActive = data.tierUpgradeActive;
            const tierUpgradeExpiresAt = data.tierUpgradeExpiresAt;
            const tierUpgradeType = data.tierUpgradeType;
            const currentTierField = data.tier;

            // Use tier field if set, otherwise fallback to tierUpgradeType
            const temporaryTier = currentTierField || tierUpgradeType;

            // Check if temporary tier is expired
            let isTemporaryTierExpired = true;
            if (tierUpgradeActive && tierUpgradeExpiresAt) {
              let expiryMs;
              if (tierUpgradeExpiresAt.toDate) {
                expiryMs = tierUpgradeExpiresAt.toDate().getTime();
              } else if (tierUpgradeExpiresAt instanceof Date) {
                expiryMs = tierUpgradeExpiresAt.getTime();
              } else {
                expiryMs = new Date(tierUpgradeExpiresAt).getTime();
              }
              isTemporaryTierExpired = Date.now() >= expiryMs;
            }

            // Run async tier updates in background (don't block UI)
            (async () => {
              try {
                // Fix: If tierUpgradeType exists and is active, but tier field doesn't match, update it
                if (
                  tierUpgradeActive &&
                  !isTemporaryTierExpired &&
                  tierUpgradeType &&
                  currentTierField !== tierUpgradeType
                ) {
                  await updateDoc(userDocRef.current, {
                    tier: tierUpgradeType,
                  });

                  // Also update users collection with temporary tier
                  const usersDocRef = doc(firestore, "users", userId);
                  await updateDoc(usersDocRef, {
                    currentTier: tierUpgradeType,
                    tierUpdatedAt: serverTimestamp(),
                  });

                  console.log(
                    `✅ Fixed tier field: Updated from ${currentTierField} to ${tierUpgradeType} in both collections`,
                  );
                }

                // Ensure users collection has temporary tier when tier upgrade is active
                if (
                  tierUpgradeActive &&
                  !isTemporaryTierExpired &&
                  temporaryTier
                ) {
                  const usersDocRef = doc(firestore, "users", userId);
                  const usersSnap = await getDoc(usersDocRef);
                  if (usersSnap.exists()) {
                    const usersData = usersSnap.data();
                    if (usersData.currentTier !== temporaryTier) {
                      await updateDoc(usersDocRef, {
                        currentTier: temporaryTier,
                        tierUpdatedAt: serverTimestamp(),
                      });
                      console.log(
                        `✅ Updated users collection currentTier to ${temporaryTier}`,
                      );
                    }
                  }
                }

                // If temporary tier expired, restore tier based on current EP points
                if (tierUpgradeActive && isTemporaryTierExpired) {
                  const currentTierBasedOnPoints = getTier(liveEP);
                  const updateData = {
                    tier: currentTierBasedOnPoints,
                    tierUpgradeActive: false,
                    tierUpgradeType: null,
                    tierUpgradeExpiresAt: null,
                  };
                  await updateDoc(userDocRef.current, updateData);

                  // Also update users collection
                  const usersDocRef = doc(firestore, "users", userId);
                  await updateDoc(usersDocRef, {
                    currentTier: currentTierBasedOnPoints,
                    tierUpdatedAt: serverTimestamp(),
                  });

                  // Restore tier-based discount for permanent tier
                  if (currentTierBasedOnPoints !== "normal") {
                    createOrUpdateTierDiscount(currentTierBasedOnPoints, false);
                  }

                  console.log(
                    `✅ Temporary tier expired. Restored tier to ${currentTierBasedOnPoints} based on ${liveEP} EP points.`,
                  );
                }
              } catch (error) {
                console.error("Error in tier update operations:", error);
              }
            })();

            // Initialize prevTotalEPRef on first load
            if (prevTotalEPRef.current === 0 && liveEP > 0) {
              prevTotalEPRef.current = liveEP;
            }

            // Track visible EP increases (totalEP) for floating points animation
            const prevTotalEP = prevTotalEPRef.current;
            const totalEPIncrease = liveEP - prevTotalEP;

            // Only show floating points for visible point increases (not hidden points)
            // Prevent duplicate animations by checking if we've already shown for this EP value
            if (totalEPIncrease > 0 && liveEP !== lastShownEPRef.current) {
              const now = Date.now();
              const timeSinceLastAnimation =
                now - lastFloatingPointsTimeRef.current;

              // Clear any pending debounce timeout
              if (debounceTimeoutRef.current) {
                clearTimeout(debounceTimeoutRef.current);
                debounceTimeoutRef.current = null;
              }

              // If it's been more than 500ms since last animation, show immediately
              // Otherwise, accumulate points and show after debounce
              if (timeSinceLastAnimation > 500) {
                const rect = containerRef.current?.getBoundingClientRect();
                const position = rect
                  ? {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                    }
                  : null;
                showFloatingPoints(totalEPIncrease, position);
                lastFloatingPointsTimeRef.current = now;
                lastShownEPRef.current = liveEP; // Mark this EP value as shown
                pendingPointsRef.current = 0;
              } else {
                // Accumulate points if snapshots fire rapidly
                pendingPointsRef.current += totalEPIncrease;
                // Debounce: show accumulated points after 500ms of no new updates
                debounceTimeoutRef.current = setTimeout(() => {
                  if (pendingPointsRef.current > 0) {
                    const rect = containerRef.current?.getBoundingClientRect();
                    const position = rect
                      ? {
                          x: rect.left + rect.width / 2,
                          y: rect.top + rect.height / 2,
                        }
                      : null;
                    showFloatingPoints(pendingPointsRef.current, position);
                    lastFloatingPointsTimeRef.current = Date.now();
                    lastShownEPRef.current = liveEP; // Mark this EP value as shown
                    pendingPointsRef.current = 0;
                  }
                  debounceTimeoutRef.current = null;
                }, 500);
              }
            }

            prevTotalEPRef.current = liveEP;

            // Still track hidden points for reference (but don't show floating points for them)
            if (prevHiddenPointsRef.current === 0 && liveHiddenPoints > 0) {
              prevHiddenPointsRef.current = liveHiddenPoints;
            } else if (liveHiddenPoints !== prevHiddenPointsRef.current) {
              prevHiddenPointsRef.current = liveHiddenPoints;
            }

            if (
              dailyEarned >= 30 &&
              !streakAddedToday &&
              !streakProcessedRef.current
            ) {
              streakProcessedRef.current = true;
              const currentStreak = Number(data.streak);
              // Streaks are unlimited - no maximum cap. Users can continue building streaks beyond 100, 200, etc.
              const newStreak = isNaN(currentStreak) ? 1 : currentStreak + 1;
              updateDoc(userDocRef.current, {
                streak: newStreak,
                streakAdded: true,
                streakUpdatedAt: serverTimestamp(),
              })
                .then(() => {
                  celebrateStreak(newStreak);
                })
                .catch((error) => {
                  console.error("Failed to update streak:", error);
                  streakProcessedRef.current = false;
                });
            }

            if (data.streak == null || isNaN(data.streak)) {
              updateDoc(userDocRef.current, { streak: 0 });
            }

            prevEPRef.current = liveEP;
          }
        } catch (error) {
          console.error("Error in onSnapshot callback:", error);
        } finally {
          setIsLoading(false);
        }
      },
      (err) => {
        console.error("EP fetch error:", err);
        setIsLoading(false);
      },
    );

    return () => {
      unsubscribe();
      streakProcessedRef.current = false;
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
        debounceTimeoutRef.current = null;
      }
    };
  }, [userId]);

  useEffect(() => {
    const updateUserTierInFirestore = async (newTier) => {
      if (!userId) return;
      try {
        const userDocRefLocal = doc(firestore, "users", userId);
        await updateDoc(userDocRefLocal, {
          currentTier: newTier,
          tierUpdatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.error("Error updating user tier:", error);
      }
    };

    const checkAndUpdateTier = async () => {
      if (!userId || !userDocRef.current) return;

      try {
        const snap = await getDoc(userDocRef.current);
        if (!snap.exists()) return;

        const data = snap.data();
        const tierUpgradeActive = data.tierUpgradeActive;
        const tierUpgradeExpiresAt = data.tierUpgradeExpiresAt;
        const tierUpgradeType = data.tierUpgradeType;
        // Use tier field if set, otherwise fallback to tierUpgradeType
        const temporaryTier = data.tier || tierUpgradeType;

        // Check if temporary tier is active and not expired
        let isTemporaryTierActive = false;
        if (tierUpgradeActive && tierUpgradeExpiresAt && temporaryTier) {
          let expiryMs;
          if (tierUpgradeExpiresAt.toDate) {
            expiryMs = tierUpgradeExpiresAt.toDate().getTime();
          } else if (tierUpgradeExpiresAt instanceof Date) {
            expiryMs = tierUpgradeExpiresAt.getTime();
          } else {
            expiryMs = new Date(tierUpgradeExpiresAt).getTime();
          }
          isTemporaryTierActive = Date.now() < expiryMs;
        }

        // Use temporary tier if active, otherwise use tier based on points
        const tierToUse = isTemporaryTierActive
          ? temporaryTier
          : getTier(currentEP);

        if (tierToUse !== currentTier) {
          setCurrentTier(tierToUse);
          // Always update users collection to ensure it matches
          updateUserTierInFirestore(tierToUse);
        } else if (isTemporaryTierActive) {
          // Even if tier hasn't changed, ensure users collection has temporary tier
          const usersDocRef = doc(firestore, "users", userId);
          const usersSnap = await getDoc(usersDocRef);
          if (usersSnap.exists()) {
            const usersData = usersSnap.data();
            if (usersData.currentTier !== temporaryTier) {
              await updateDoc(usersDocRef, {
                currentTier: temporaryTier,
                tierUpdatedAt: serverTimestamp(),
              });
            }
          }
        }
      } catch (error) {
        console.error("Error checking tier:", error);
      }
    };

    checkAndUpdateTier();
  }, [currentEP, userId, currentTier]);

  const tierData = {
    normal: {
      start: 0,
      end: 1500,
      nextName: "Silver",
      nextColor: "#b3bfcb",
      badge: null,
      target: 1500,
    },
    silver: {
      start: 1500,
      end: 4000,
      nextName: "Gold",
      nextColor: "#ae6711",
      badge: silverBadge,
      target: 4000,
    },
    gold: {
      start: 4000,
      end: 10000,
      nextName: "Platinum",
      nextColor: "#6fccef",
      badge: goldBadge,
      target: 10000,
    },
    platinum: { start: 10000, end: Infinity, badge: platinumBadge },
  };

  const data = tierData[currentTier];
  const nextThreshold = currentTier !== "platinum" ? data.end : null;
  const epNeeded = nextThreshold ? Math.max(0, nextThreshold - currentEP) : 0;
  const progress =
    currentTier === "platinum"
      ? 100
      : Math.round(((currentEP - data.start) / (data.end - data.start)) * 100);

  const showBadge = currentTier !== "normal";
  const currentBadge = data.badge;
  const targetEP = currentTier !== "platinum" ? data.target || data.end : null;

  useEffect(() => {
    if (!fillRef.current || isLoading) return;
    const wasTierUp = getTier(prevEPRef.current) !== currentTier;
    gsap.to(fillRef.current, {
      width: `${progress}%`,
      duration: wasTierUp ? 3.5 : 1.8,
      ease: wasTierUp ? "elastic.out(1.2, 0.3)" : "power3.out",
      onComplete: () => {
        if (wasTierUp) {
          fillRef.current.parentElement.classList.add("celebrate-pulse");
          setTimeout(
            () =>
              fillRef.current.parentElement.classList.remove("celebrate-pulse"),
            1000,
          );
        }
      },
    });
    prevEPRef.current = currentEP;
  }, [currentEP, progress, currentTier, isLoading]);

  // ██████████████████████████████████████████████████████████████████
  // MINIMIZE / MAXIMIZE ANIMATION - FIXED DIMENSIONS
  // ██████████████████████████████████████████████████████████████████
  useEffect(() => {
    const container = containerRef.current;
    if (!container || isLoading) return;

    const bounds = getContainerBounds();

    if (isMinimized) {
      const currentLeft =
        parseFloat(container.style.left) || currentPosRef.current.x;
      const currentTop =
        parseFloat(container.style.top) || currentPosRef.current.y;
      lastFullPosRef.current = { x: currentLeft, y: currentTop };

      const minimized = getMinimizedDimensions();
      const targetX = getDefaultMinX();
      const targetY = MINIMIZED_TOP;

      gsap.to(container, {
        left: targetX,
        top: targetY,
        width: minimized.width,
        height: minimized.height,
        padding: 0,
        borderRadius: 16,
        duration: 0.5,
        ease: "power3.out",
        onComplete: () => {
          currentPosRef.current = { x: targetX, y: targetY };
          const ratio = positionToRatio(targetX, targetY);
          relativePositionRef.current = {
            xRatio: ratio.xRatio,
            yRatio: ratio.yRatio,
            isSet: true,
          };
        },
      });
    } else {
      let targetX = lastFullPosRef.current?.x ?? getDefaultFullX();
      let targetY =
        lastFullPosRef.current?.y ?? (window.innerWidth <= 900 ? 12 : FULL_SIZE_TOP);
      const expanded = getExpandedDimensions();
      const isMobileExpand = window.innerWidth <= 640;
      const expandPadding = isMobileExpand ? "0.75rem" : "1rem";
      const expandRadius = isMobileExpand ? 18 : 24;

      const minX = bounds.left + 10;
      const maxX = bounds.right - expanded.width - 10;
      targetX = Math.max(minX, Math.min(targetX, maxX));
      targetY = Math.max(10, Math.min(targetY, window.innerHeight - expanded.height - 10));

      gsap.to(container, {
        left: targetX,
        top: targetY,
        width: expanded.width,
        height: expanded.height,
        padding: expandPadding,
        borderRadius: expandRadius,
        duration: 0.6,
        ease: "power3.out",
        onStart: () => {
          container.style.transition = "none";
        },
        onComplete: () => {
          // Let content define height so badge + progress aren't clipped on mobile.
          container.style.height = "auto";
          container.style.minHeight = `${expanded.height}px`;
          container.style.maxHeight = "none";
          container.style.overflow = "visible";
          currentPosRef.current = { x: targetX, y: targetY };
          lastFullPosRef.current = { x: targetX, y: targetY };
          container.style.transition = "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)";
          const ratio = positionToRatio(targetX, targetY);
          relativePositionRef.current = {
            xRatio: ratio.xRatio,
            yRatio: ratio.yRatio,
            isSet: true,
          };
        },
      });
    }
  }, [
    isMinimized,
    isLoading,
    getContainerBounds,
    getDefaultMinX,
    getDefaultFullX,
    positionToRatio,
    getExpandedDimensions,
    getMinimizedDimensions,
  ]);

  // Clear all timers and reset drag state
  const resetDragState = useCallback(() => {
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    isClickRef.current = false;
    hasDraggedRef.current = false;
    touchMovedRef.current = false;
    touchIdentifierRef.current = null;
  }, []);

  const startDrag = useCallback((clientX, clientY) => {
    isDraggingRef.current = true;
    hasDraggedRef.current = false;
    dragStartRef.current = {
      x: clientX,
      y: clientY,
      elemX: currentPosRef.current.x,
      elemY: currentPosRef.current.y,
    };

    const container = containerRef.current;
    if (container) {
      container.style.transition = "none";
      container.style.cursor = "grabbing";
    }
    document.body.style.userSelect = "none";

    if (dropdownOpenRef.current) {
      setDropdownOpen(false);
    }
  }, []);

  const performDrag = useCallback(
    (clientX, clientY) => {
      if (!isDraggingRef.current || !containerRef.current) return;

      const dx = clientX - dragStartRef.current.x;
      const dy = clientY - dragStartRef.current.y;

      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        hasDraggedRef.current = true;
      }

      const dims = getCurrentDimensions();
      const bounds = getContainerBounds();

      const minX = bounds.left + 10;
      const maxX = bounds.right - dims.width - 10;
      const maxY = window.innerHeight - dims.height - 10;

      const newX = Math.max(
        minX,
        Math.min(dragStartRef.current.elemX + dx, maxX),
      );
      const newY = Math.max(
        10,
        Math.min(dragStartRef.current.elemY + dy, maxY),
      );

      containerRef.current.style.left = `${newX}px`;
      containerRef.current.style.top = `${newY}px`;

      currentPosRef.current = { x: newX, y: newY };
    },
    [getCurrentDimensions, getContainerBounds],
  );

  const endDrag = useCallback(() => {
    const container = containerRef.current;
    if (container) {
      container.style.transition = "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)";
      container.style.cursor = isMinimized ? "pointer" : "grab";
    }
    document.body.style.userSelect = "";

    if (container) {
      const finalX =
        parseFloat(container.style.left) || currentPosRef.current.x;
      const finalY = parseFloat(container.style.top) || currentPosRef.current.y;
      currentPosRef.current = { x: finalX, y: finalY };

      const ratio = positionToRatio(finalX, finalY);
      relativePositionRef.current = {
        xRatio: ratio.xRatio,
        yRatio: ratio.yRatio,
        isSet: true,
      };

      if (!isMinimized) {
        lastFullPosRef.current = { x: finalX, y: finalY };
      }
    }

    isDraggingRef.current = false;
  }, [isMinimized, positionToRatio]);

  const handleClickAction = useCallback(
    (e) => {
      if (isMinimized) {
        setIsMinimized(false);
        return;
      }

      if (e?.target?.closest && e.target.closest(".minimize-btn")) return;

      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        // Desktop needs enough width for Shrikhand labels on one line
        // ("Your Rank & Perks", "Ways to Earn EP", etc.)
        const dropdownWidth =
          vw <= 640 ? Math.min(vw - 20, 320) : vw <= 1024 ? 300 : 320;
        const estimatedHeight = vw <= 640 ? 230 : 210;
        let x = rect.left + rect.width / 2 - dropdownWidth / 2;
        x = Math.max(10, Math.min(x, vw - dropdownWidth - 10));

        let y = rect.bottom + 10;
        if (y + estimatedHeight > vh - 8) {
          y = Math.max(8, rect.top - estimatedHeight - 10);
        }

        setDropdownPosition({ x, y, width: dropdownWidth });
        setDropdownOpen((prev) => !prev);
      }
    },
    [isMinimized],
  );

  // Mouse handlers
  const handleMouseDown = useCallback(
    (e) => {
      if (Date.now() < suppressMouseUntilRef.current) return;
      if (e.target.closest(".minimize-btn") || isLoading) return;

      e.preventDefault();

      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        elemX: currentPosRef.current.x,
        elemY: currentPosRef.current.y,
      };

      isClickRef.current = true;
      hasDraggedRef.current = false;

      clickTimerRef.current = setTimeout(() => {
        isClickRef.current = false;
        startDrag(e.clientX, e.clientY);
      }, LONG_CLICK_DURATION);
    },
    [isLoading, startDrag],
  );

  const handleMouseMove = useCallback(
    (e) => {
      if (Date.now() < suppressMouseUntilRef.current) return;
      if (!isDraggingRef.current) return;
      e.preventDefault();

      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }

      animationFrameRef.current = requestAnimationFrame(() => {
        performDrag(e.clientX, e.clientY);
      });
    },
    [performDrag],
  );

  const handleMouseUp = useCallback(
    (e) => {
      if (Date.now() < suppressMouseUntilRef.current) return;
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }

      if (isDraggingRef.current) {
        endDrag();
        resetDragState();
        return;
      }

      if (isClickRef.current && !hasDraggedRef.current) {
        handleClickAction(e);
      }

      resetDragState();
    },
    [endDrag, handleClickAction, resetDragState],
  );

  // Touch handlers
  const handleTouchStart = useCallback(
    (e) => {
      if (e.target.closest(".minimize-btn") || isLoading) return;
      e.preventDefault();

      const touch = e.touches[0];
      touchIdentifierRef.current = touch.identifier;
      isClickRef.current = true;
      hasDraggedRef.current = false;
      touchMovedRef.current = false;
      suppressMouseUntilRef.current = Date.now() + 600;

      dragStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        elemX: currentPosRef.current.x,
        elemY: currentPosRef.current.y,
      };

      clickTimerRef.current = setTimeout(() => {
        isClickRef.current = false;
        startDrag(touch.clientX, touch.clientY);
      }, LONG_CLICK_DURATION);
    },
    [isLoading, startDrag],
  );

  const handleTouchMove = useCallback(
    (e) => {
      let touch = null;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === touchIdentifierRef.current) {
          touch = e.touches[i];
          break;
        }
      }

      if (!touch) return;

      const dx = touch.clientX - dragStartRef.current.x;
      const dy = touch.clientY - dragStartRef.current.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance > 6) {
        touchMovedRef.current = true;
      }

      if (distance > 8 && !isDraggingRef.current) {
        if (clickTimerRef.current) {
          clearTimeout(clickTimerRef.current);
          clickTimerRef.current = null;
        }
        isClickRef.current = false;
        startDrag(dragStartRef.current.x, dragStartRef.current.y);
      }

      if (!isDraggingRef.current) return;

      e.preventDefault();
      e.stopPropagation();

      performDrag(touch.clientX, touch.clientY);
    },
    [startDrag, performDrag],
  );

  const handleTouchEnd = useCallback(
    (e) => {
      let isOurTouch = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchIdentifierRef.current) {
          isOurTouch = true;
          break;
        }
      }

      if (!isOurTouch) return;

      suppressMouseUntilRef.current = Date.now() + 600;

      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }

      if (isDraggingRef.current) {
        endDrag();
        resetDragState();
        return;
      }

      if (
        isClickRef.current &&
        !hasDraggedRef.current &&
        !touchMovedRef.current
      ) {
        handleClickAction(e);
      }

      resetDragState();
    },
    [endDrag, handleClickAction, resetDragState],
  );

  const handleTouchCancel = useCallback(() => {
    if (isDraggingRef.current) {
      endDrag();
    }
    resetDragState();
  }, [endDrag, resetDragState]);

  // Setup event listeners + initial position with FIXED dimensions
  useEffect(() => {
    const container = containerRef.current;
    if (!container || isLoading) return;

    const bounds = getContainerBounds();
    const dims = getCurrentDimensions();

    let initialX = currentPosRef.current.x;
    let initialY = currentPosRef.current.y;

    if (isMinimized) {
      initialX = getDefaultMinX();
      initialY = MINIMIZED_TOP;
    } else {
      const minX = bounds.left + 10;
      const maxX = bounds.right - dims.width - 10;
      initialX = Math.max(minX, Math.min(initialX, maxX));
    }

    currentPosRef.current = { x: initialX, y: initialY };

    const ratio = positionToRatio(initialX, initialY);
    relativePositionRef.current = {
      xRatio: ratio.xRatio,
      yRatio: ratio.yRatio,
      isSet: true,
    };

    // Set initial position and FIXED dimensions
    container.style.transition = "none";
    container.style.position = "fixed";
    container.style.left = `${initialX}px`;
    container.style.top = `${initialY}px`;
    container.style.width = `${dims.width}px`;
    container.style.height = `${dims.height}px`;
    container.style.cursor = isMinimized ? "pointer" : "grab";
    container.style.touchAction = "none";
    container.style.overflow = "hidden"; // Prevent content from affecting size

    requestAnimationFrame(() => {
      container.style.transition = "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)";
    });

    if (!lastFullPosRef.current && !isMinimized) {
      lastFullPosRef.current = { ...currentPosRef.current };
    }

    // Add event listeners
    container.addEventListener("mousedown", handleMouseDown, {
      passive: false,
    });
    document.addEventListener("mousemove", handleMouseMove, { passive: false });
    document.addEventListener("mouseup", handleMouseUp);

    container.addEventListener("touchstart", handleTouchStart, {
      passive: false,
    });
    document.addEventListener("touchmove", handleTouchMove, { passive: false });
    document.addEventListener("touchend", handleTouchEnd, { passive: false });
    document.addEventListener("touchcancel", handleTouchCancel, {
      passive: false,
    });

    return () => {
      container.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      container.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
      document.removeEventListener("touchcancel", handleTouchCancel);
      resetDragState();
    };
  }, [
    isMinimized,
    isLoading,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleTouchCancel,
    resetDragState,
    getContainerBounds,
    getDefaultMinX,
    positionToRatio,
    getCurrentDimensions,
  ]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isDraggingRef.current) return;

      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        if (
          containerRef.current &&
          !containerRef.current.contains(event.target)
        ) {
          setDropdownOpen(false);
        }
      }
    };

    if (dropdownOpen) {
      const timeoutId = setTimeout(() => {
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside, {
          passive: true,
        });
      }, 50);

      return () => {
        clearTimeout(timeoutId);
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("touchstart", handleClickOutside);
      };
    }
  }, [dropdownOpen]);

  const handleMinimizeClick = (e) => {
    e.stopPropagation();
    e.preventDefault();
    setIsMinimized(!isMinimized);
    if (dropdownOpen) setDropdownOpen(false);
  };

  const goToEarnEP = () => {
    navigate("/earned-essentia-points");
    setDropdownOpen(false);
  };

  const goToRankPerks = () => {
    navigate("/rank-perks");
    setDropdownOpen(false);
  };

  const goToStreakHistory = () => {
    navigate("/streak-history");
    setDropdownOpen(false);
  };
  const goToStreakHistoryGift = () => {
    navigate("/streak-gift-history");
    setDropdownOpen(false);
  };

  // ██████████████████████████████████████████████████████████████████
  // EP PROGRESS BAR PRODUCT TOUR
  // ██████████████████████████████████████████████████████████████████

  const tourSteps = [
    {
      selector: ".ep-header",
      title: "Essentia Points (EP) Bar",
      description:
        "This is your EP tracker! It displays your tier badge and total Essentia Points. Earn EP by studying courses & devices, taking quizzes, and engaging with the community.",
      position: "bottom",
    },
    ...(currentTier !== "platinum"
      ? [
          {
            selector: ".next-tier-text",
            title: "Next Tier Progress",
            description:
              "Shows how many EP you need to reach the next tier. Tiers include Silver (1,500 EP), Gold (4,000 EP), and Platinum (10,000 EP)—each with exclusive perks and discounts.",
            position: "bottom",
          },
        ]
      : []),
    ...(currentTier !== "platinum"
      ? [
          {
            selector: ".liquid-progress-wrapper",
            title: "Tier Progress Bar",
            description:
              "This progress bar visualizes how close you are to the next tier. Watch it fill up as you earn more EP!",
            position: "bottom",
          },
        ]
      : []),
    {
      selector: ".current-ep-info",
      title:
        currentTier === "platinum" ? "Platinum Tier Achieved" : "EP Target",
      description:
        currentTier === "platinum"
          ? "Congratulations! You've reached Platinum—the highest tier. Enjoy maximum discounts, EP boosts, and streak freezes!"
          : "Your EP target for the next tier. Keep earning to unlock discounts, streak freezes, and point multiplier boosts!",
      position: "left",
    },
    {
      selector: ".minimize-btn",
      title: "Minimize & Drag",
      description:
        "Click here to collapse the EP bar into a compact floating icon. Tap the icon to expand it back. Long-press and drag to reposition the bar anywhere on screen!",
      position: "bottom",
    },
  ];

  useEffect(() => {
    const checkEPBarTourStatus = async () => {
      if (!userId) return;
      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", userId);
        const snap = await getDoc(userTutorialDocRef);
        if (snap.exists()) {
          const data = snap.data();
          setShowTour(!data.EPProgressBar);
        } else {
          setShowTour(true);
        }
      } catch (error) {
        console.error("Error checking EP bar tour status:", error);
        setShowTour(true);
      }
    };
    checkEPBarTourStatus();
  }, [userId]);

  const markEPBarTourCompleted = async () => {
    if (!userId) return;
    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(
        userTutorialDocRef,
        { EPProgressBar: true },
        { merge: true },
      );
      setShowTour(false);
    } catch (error) {
      console.error("Error marking EP bar tour as completed:", error);
    }
  };

  useEffect(() => {
    if (showTour && isMinimized && !isLoading) {
      setIsMinimized(false);
    }
  }, [showTour, isMinimized, isLoading]);

  return (
    <>
      <div
        ref={containerRef}
        className={`ep-bar-wrapper ${currentTier} ${
          isMinimized ? "minimized" : ""
        } ${currentTier === "platinum" ? "ep-bar-wrapperNew" : ""} ${
          isLoading ? "shimmer-loading" : ""
        }`}
        style={
          isMinimized
            ? {
                width: getCurrentDimensions().width,
                height: getCurrentDimensions().height,
                minWidth: getCurrentDimensions().width,
                maxWidth: getCurrentDimensions().width,
                minHeight: getCurrentDimensions().height,
                maxHeight: getCurrentDimensions().height,
                overflow: "hidden",
              }
            : {
                width: getCurrentDimensions().width,
                maxWidth: getCurrentDimensions().width,
                minWidth: 0,
                height: "auto",
                minHeight: getCurrentDimensions().height,
                maxHeight: "none",
                overflow: "visible",
              }
        }
      >
        {isLoading && <div className="shimmer-overlay"></div>}
        {!isMinimized && !isLoading && (
          <button
            className="minimize-btn"
            onClick={handleMinimizeClick}
            onTouchEnd={(e) => {
              e.stopPropagation();
              e.preventDefault();
              handleMinimizeClick(e);
            }}
            aria-label="Minimize progress bar"
          >
            {isMinimized ? "+" : "−"}
          </button>
        )}
        {isMinimized && !isLoading && (
          <div className="minimized-ep-label">EP</div>
        )}
        <div className="ep-header">
          <div
            className={
              currentTier === "platinum" ? "platinumBadge" : "ep-title-badge"
            }
          >
            {showBadge && currentBadge && !isLoading ? (
              <img
                src={currentBadge}
                alt={`${currentTier} Badge`}
                style={{
                  width: currentTier === "platinum" ? "100%" : "80px",
                  height: currentTier === "platinum" ? "100%" : "80px",
                  objectFit: "contain",
                  display: "block",
                  maxWidth: "100%",
                  maxHeight: "100%",
                }}
                draggable={false}
              />
            ) : isLoading ? (
              <div className="shimmer-placeholder badge-shimmer"></div>
            ) : (
              <div className="no-badge-placeholder">
                <span className="no-badge-text"></span>
              </div>
            )}
          </div>
          <div
            className={currentTier === "platinum" ? "platinumText" : "ep-value"}
          >
            {isLoading ? (
              <div className="shimmer-placeholder text-shimmer"></div>
            ) : (
              <>
                {currentEP.toLocaleString()}
                <span>EP</span>
              </>
            )}
          </div>
        </div>
        {currentTier !== "platinum" && !isMinimized && !isLoading && (
          <div className="next-tier-text">
            {epNeeded.toLocaleString()} EP Needed for{" "}
            <span style={{ color: data.nextColor }}>{data.nextName} Tier</span>
          </div>
        )}
        {currentTier !== "platinum" && !isLoading && (
          <CustomProgressBar progress={progress} height={30} />
        )}
        <div className="ep-progress-container">
          <div
            ref={fillRef}
            className={`ep-progress-fill ${currentTier} ${
              isLoading ? "progress-shimmer" : ""
            }`}
          ></div>
          <div
            className={`ep-progress-gloss ${isLoading ? "opacity-0" : ""}`}
          ></div>
        </div>
        {!isMinimized && !isLoading && (
          <div className="tier-label">
            <div
              className={
                currentTier === "platinum"
                  ? "platinumtarget current-ep-info"
                  : "current-ep-info"
              }
              style={{
                color: currentTier === "platinum" ? "#6fccef" : data.nextColor,
              }}
            >
              {currentTier === "platinum" ? (
                <>
                  Platinum Tier<span>.</span>
                </>
              ) : (
                <>
                  Target <span className="dotmark">.</span>{" "}
                  {targetEP.toLocaleString()} EP
                </>
              )}
            </div>
          </div>
        )}
        {isMinimized && isLoading && (
          <div className="minimized-loading">...</div>
        )}
      </div>

      {dropdownOpen && (
        <div
          ref={dropdownRef}
          className="ep-progress-dropdown-container-xyz987"
          style={{
            left: `${dropdownPosition.x}px`,
            top: `${dropdownPosition.y}px`,
            width: dropdownPosition.width
              ? `${dropdownPosition.width}px`
              : undefined,
            position: "fixed",
            touchAction: "manipulation",
          }}
        >
          <div className="ep-progress-dropdown-xyz987">
            <button
              type="button"
              className="ep-progress-dropdown-item-xyz987"
              onClick={goToEarnEP}
            >
              <span className="ep-progress-dropdown-item-text-xyz987">
                Ways to Earn EP
              </span>
            </button>
            <button
              type="button"
              className="ep-progress-dropdown-item-xyz987"
              onClick={goToRankPerks}
            >
              <span className="ep-progress-dropdown-item-text-xyz987">
                Your Rank & Perks
              </span>
            </button>
            <button
              type="button"
              className="ep-progress-dropdown-item-xyz987"
              onClick={goToStreakHistory}
            >
              <span className="ep-progress-dropdown-item-text-xyz987">
                Streak & History
              </span>
            </button>
            <button
              type="button"
              className="ep-progress-dropdown-item-xyz987"
              onClick={goToStreakHistoryGift}
            >
              <span className="ep-progress-dropdown-item-text-xyz987">
                Streak Gifts
              </span>
            </button>
          </div>
        </div>
      )}

      {showTour && !isLoading && !isMinimized && (
        <ProductTour steps={tourSteps} onComplete={markEPBarTourCompleted} />
      )}
    </>
  );
};

export default EPProgressBar;
