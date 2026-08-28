import React, {
  useRef,
  useState,
  useCallback,
  useMemo,
  useEffect,
} from "react";
import { gsap } from "gsap";
import confetti from "canvas-confetti";
import {
  FaGift,
  FaTimes,
  FaCoins,
  FaTicketAlt,
  FaCrown,
  FaShieldAlt,
  FaSnowflake,
  FaBolt,
  FaBook,
  FaMicroscope,
  FaStar,
} from "react-icons/fa";
import {
  doc,
  updateDoc,
  Timestamp,
  serverTimestamp,
  arrayUnion,
  collection,
  addDoc,
} from "firebase/firestore";
import { firestore } from "../../firebase";
import { REWARD_TYPES } from "../../utils/streakGiftUtils";
import "./StreakGiftModal.css";

const StreakGiftModal = ({ reward, streakDay, onClose, onRewardProcessed }) => {
  const [showSpinning, setShowSpinning] = useState(true);
  const [showResult, setShowResult] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasWheelStopped, setHasWheelStopped] = useState(false);
  const rewardProcessedRef = useRef(false);

  // Predefined gift system: wheel segments cover all possible rewards (EP 100/150/200/300, boosts, tiers, etc.)
  const wheelSegments = useMemo(() => {
    return [
      { type: "essentia_points", label: "100 EP", icon: FaCoins, value: 100, tier: "good" },
      { type: "essentia_points", label: "150 EP", icon: FaCoins, value: 150, tier: "good" },
      { type: "essentia_points", label: "200 EP", icon: FaCoins, value: 200, tier: "good" },
      { type: "essentia_points", label: "300 EP", icon: FaCoins, value: 300, tier: "rare" },
      { type: "essentia_points", label: "500 EP", icon: FaCoins, value: 500, tier: "rare" },
      { type: "ep_boost", label: "EP Boost ×1.2", icon: FaBolt, value: null, tier: "good" },
      { type: "tier_upgrade", label: "Tier Up", icon: FaCrown, value: null, tier: "rare" },
      { type: "streak_freeze_token", label: "Freeze", icon: FaSnowflake, value: null, tier: "good" },
      { type: "streak_protection", label: "Protection", icon: FaShieldAlt, value: null, tier: "good" },
      { type: "discount_code", label: "Discount", icon: FaTicketAlt, value: null, tier: "good" },
      { type: "course_unlock_month", label: "Course", icon: FaBook, value: null, tier: "rare" },
      { type: "device_unlock_month", label: "Devices", icon: FaMicroscope, value: null, tier: "rare" },
      { type: "bme_module_unlock_month", label: "BME Module", icon: FaStar, value: null, tier: "rare" },
      { type: "essentia_points", label: "150 EP", icon: FaCoins, value: 150, tier: "good" },
      { type: "essentia_points", label: "200 EP", icon: FaCoins, value: 200, tier: "good" },
      { type: "essentia_points", label: "100 EP", icon: FaCoins, value: 100, tier: "good" },
      { type: "essentia_points", label: "300 EP", icon: FaCoins, value: 300, tier: "rare" },
    ];
  }, []);

  const TOTAL_SEGMENTS = wheelSegments.length;
  const SEGMENT_ANGLE = 360 / TOTAL_SEGMENTS;
  const wheelRef = useRef(null);
  const spinAnimationRef = useRef(null);

  // Find matching segment index for the reward
  const getRewardSegmentIndex = useCallback(() => {
    if (!reward) return 0;

    if (reward.type === "essentia_points") {
      const exactMatch = wheelSegments.findIndex(
        (seg) => seg.type === "essentia_points" && seg.value === reward.value
      );
      if (exactMatch !== -1) return exactMatch;

      // Find closest value
      const epSegments = wheelSegments
        .map((seg, idx) => ({ ...seg, idx }))
        .filter((seg) => seg.type === "essentia_points");

      const closest = epSegments.reduce((prev, curr) => {
        return Math.abs(curr.value - reward.value) <
          Math.abs(prev.value - reward.value)
          ? curr
          : prev;
      });
      return closest.idx;
    }

    const index = wheelSegments.findIndex((seg) => seg.type === reward.type);
    return index !== -1 ? index : 0;
  }, [reward, wheelSegments]);

  // Auto-spin wheel when component mounts
  useEffect(() => {
    if (
      !reward ||
      !showSpinning ||
      rewardProcessedRef.current ||
      !wheelRef.current
    )
      return;

    const targetIndex = getRewardSegmentIndex();
    const segmentCenterAngle = targetIndex * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
    const correctionAngle = 360 - segmentCenterAngle;
    const fullSpins = 8 + Math.floor(Math.random() * 3);
    const totalRotation = fullSpins * 360 + correctionAngle;

    // Kill existing animation
    if (spinAnimationRef.current) {
      spinAnimationRef.current.kill();
    }

    // Reset wheel
    gsap.set(wheelRef.current, { rotation: 0 });
    setHasWheelStopped(false);

    // Animate the spin
    spinAnimationRef.current = gsap.to(wheelRef.current, {
      rotation: totalRotation,
      duration: 6,
      ease: "power4.out",
      onComplete: () => {
        if (wheelRef.current) {
          gsap.set(wheelRef.current, { rotation: totalRotation });
        }

        setTimeout(() => {
          setHasWheelStopped(true);
          setTimeout(() => handleWheelFinished(), 1500);
        }, 100);
      },
    });

    return () => {
      if (spinAnimationRef.current) {
        spinAnimationRef.current.kill();
      }
    };
  }, [reward, showSpinning, getRewardSegmentIndex, SEGMENT_ANGLE]);

  // Handle wheel finish
  const handleWheelFinished = useCallback(async () => {
    setShowSpinning(false);
    setShowResult(true);

    if (!rewardProcessedRef.current && onRewardProcessed) {
      rewardProcessedRef.current = true;
      setIsProcessing(true);

      try {
        await onRewardProcessed(reward, streakDay);
        setTimeout(() => triggerConfetti(), 300);
      } catch (error) {
        console.error("Error processing reward:", error);
      } finally {
        setIsProcessing(false);
      }
    } else {
      triggerConfetti();
    }
  }, [reward, streakDay, onRewardProcessed]);

  const triggerConfetti = () => {
    if (!reward || reward.type === "unlucky") return;

    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#5ce1e6", "#bb86fc", "#ffd700", "#ff6b6b", "#4ecdc4"],
    });[]

    if (
      ["rare", "very_rare", "legendary", "ultra_rare"].includes(reward.rarity)
    ) {
      setTimeout(() => {
        confetti({
          particleCount: 100,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
        });
        confetti({
          particleCount: 100,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
        });
      }, 300);
    }
  };

  const getRarityLabel = (rarity) => {
    const labels = {
      very_common: { text: "Very Common", class: "rarity-very-common" },
      common: { text: "Common", class: "rarity-common" },
      uncommon: { text: "Uncommon", class: "rarity-uncommon" },
      rare: { text: "Rare", class: "rarity-rare" },
      very_rare: { text: "Very Rare", class: "rarity-very-rare" },
      legendary: { text: "Legendary", class: "rarity-legendary" },
      ultra_rare: { text: "Ultra Rare", class: "rarity-ultra-rare" },
    };
    return labels[rarity] || { text: "", class: "" };
  };

  const getRewardIcon = (type) => {
    const icons = {
      essentia_points: <FaCoins className="reward-icon ep-icon" />,
      discount_code: <FaTicketAlt className="reward-icon discount-icon" />,
      tier_upgrade: <FaCrown className="reward-icon tier-icon" />,
      ep_boost: <FaBolt className="reward-icon boost-icon" />,
      streak_protection: (
        <FaShieldAlt className="reward-icon protection-icon" />
      ),
      streak_freeze_token: <FaSnowflake className="reward-icon freeze-icon" />,
      course_unlock_month: <FaBook className="reward-icon course-icon" />,
      device_unlock_month: <FaMicroscope className="reward-icon device-icon" />,
      bme_module_unlock_month: <FaStar className="reward-icon module-icon" />,
    };
    return icons[type] || <FaGift className="reward-icon" />;
  };

  const renderRewardContent = () => {
    if (!reward) return null;

    switch (reward.type) {
      case "essentia_points":
        return (
          <div className="reward-content ep-reward">
            <div className="reward-value-large">{reward.value}</div>
            <div className="reward-label">Essentia Points</div>
            <div className="reward-description">
              Added to your account balance!
            </div>
          </div>
        );
      case "discount_code":
        return (
          <div className="reward-content discount-reward">
            <div className="reward-discount-percentage">
              {reward.percentage}%
            </div>
            <div className="reward-label">Discount Code</div>
            <div className="reward-code-box">
              <div className="discount-code">{reward.code}</div>
            </div>
          </div>
        );
      case "tier_upgrade":
        return (
          <div className="reward-content tier-reward">
            <div className="reward-tier-name">{reward.tier} Tier</div>
            <div className="reward-label">Temporary Upgrade</div>
            <div className="reward-description">
              Enjoy for {reward.durationDays} days!
            </div>
          </div>
        );
      case "ep_boost":
        return (
          <div className="reward-content boost-reward">
            <div className="reward-multiplier">×{reward.multiplier ?? 1.2}</div>
            <div className="reward-label">EP Boost</div>
            <div className="reward-description">Active for {reward.durationHours ?? 24} hours!</div>
          </div>
        );
      case "streak_protection":
        return (
          <div className="reward-content protection-reward">
            <div className="reward-label">Streak Protection</div>
            <div className="reward-description">One missed day forgiven!</div>
          </div>
        );
      case "streak_freeze_token":
        return (
          <div className="reward-content freeze-reward">
            <div className="reward-label">Streak Freeze Token</div>
            <div className="reward-description">
              Freeze your streak when needed!
            </div>
          </div>
        );
      case "course_unlock_month":
        return (
          <div className="reward-content course-unlock-reward">
            <div className="reward-label">Course Unlock</div>
            <div className="reward-description">
              {reward.courses ?? 1} extra course this month!
            </div>
          </div>
        );
      case "device_unlock_month":
        return (
          <div className="reward-content device-unlock-reward">
            <div className="reward-label">Medical Device Unlock</div>
            <div className="reward-description">
              {reward.devices ?? 2} devices this month!
            </div>
          </div>
        );
      case "bme_module_unlock_month":
        return (
          <div className="reward-content module-unlock-reward">
            <div className="reward-label">BMEssentials Module Unlock</div>
            <div className="reward-description">
              {reward.modules ?? 1} module this month!
            </div>
          </div>
        );
      default:
        return (
          <div className="reward-content">
            <div className="reward-description">{reward.description || "Congratulations!"}</div>
          </div>
        );
    }
  };

  if (!reward) return null;

  const rarity = getRarityLabel(reward.rarity);
  const isUnlucky = reward.type === "unlucky";

  return (
    <div
      className="streak-gift-modal-overlay"
      onClick={!showSpinning && !isProcessing ? onClose : undefined}
    >
      <div
        className={`streak-gift-modal ${isUnlucky ? "unlucky-modal" : ""} ${
          rarity.class
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="modal-close-btn"
          onClick={onClose}
          disabled={showSpinning || isProcessing}
        >
          <FaTimes />
        </button>

        <div className="gift-modal-header">
          <div className="streak-milestone-badge">
            {reward?.source === "referral_spin"
              ? "🎁 Referral Gift! 🎁"
              : `🎁 ${streakDay}-Day Streak Gift! 🎁`}
          </div>
        </div>

        {showSpinning && (
          <div className="spinning-wheel-container">
            <div className="wheel-wrapper">
              {/* Pointer */}
              <div className="wheel-pointer">
                <div className="pointer-arrow"></div>
              </div>

              {/* SVG Wheel */}
              <svg
                ref={wheelRef}
                className="wheel-svg"
                viewBox="0 0 360 360"
                width="100%"
                height="100%"
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  <filter id="glow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                    <feMerge>
                      <feMergeNode in="coloredBlur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <g className="wheel-container">
                  {wheelSegments.map((segment, index) => {
                    const IconComponent = segment.icon;
                    const isWinner =
                      hasWheelStopped && index === getRewardSegmentIndex();
                    const startAngle = index * SEGMENT_ANGLE - 90;
                    const endAngle = (index + 1) * SEGMENT_ANGLE - 90;
                    const centerX = 180;
                    const centerY = 180;
                    const radius = 180;

                    const startRad = (startAngle * Math.PI) / 180;
                    const endRad = (endAngle * Math.PI) / 180;

                    const x1 = centerX + radius * Math.cos(startRad);
                    const y1 = centerY + radius * Math.sin(startRad);
                    const x2 = centerX + radius * Math.cos(endRad);
                    const y2 = centerY + radius * Math.sin(endRad);

                    const largeArc = SEGMENT_ANGLE > 180 ? 1 : 0;

                    const pathData = [
                      `M ${centerX} ${centerY}`,
                      `L ${x1} ${y1}`,
                      `A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`,
                      "Z",
                    ].join(" ");

                    const labelAngle = (startAngle + endAngle) / 2;
                    const labelRadius = radius * 0.65;
                    const labelX =
                      centerX +
                      labelRadius * Math.cos((labelAngle * Math.PI) / 180);
                    const labelY =
                      centerY +
                      labelRadius * Math.sin((labelAngle * Math.PI) / 180);

                    // Color coding by tier for clear visual organization
                    // Colors are designed to make "good" tier feel dominant and rewarding
                    // Baseline is subtle, Good is prominent, Rare is premium, Unlucky is isolated
                    const getSegmentColor = (tier) => {
                      if (tier === "unlucky") return "#2a0a0a"; // Dark red-black for unlucky (isolated, rare)
                      if (tier === "rare") return "#0a1a3a"; // Deep blue-purple for rare (premium, special)
                      if (tier === "good") return "#002a4a"; // Brighter blue-cyan for good (dominant, feels rewarding)
                      return "#001a2a"; // Darkest for baseline (minimal, subtle presence)
                    };

                    const color = getSegmentColor(segment.tier || "baseline");

                    // Enhanced visual separator between tiers - makes tier boundaries crystal clear
                    // This helps users perceive the organization: Baseline → Good → Rare
                    const isTierBoundary = 
                      index > 0 && 
                      segment.tier && 
                      wheelSegments[index - 1].tier && 
                      segment.tier !== wheelSegments[index - 1].tier;
                    
                    // Tier boundaries are highly visible to show clear separation
                    // This reinforces that "good" tier is the dominant, rewarding section
                    const boundaryStroke = isTierBoundary 
                      ? "rgba(219, 92, 0, 0.9)" // Orange accent for tier boundaries (matches theme)
                      : "rgba(255, 255, 255, 0.25)"; // Subtle white for regular segment borders
                    const boundaryWidth = isTierBoundary ? "3" : "1.5";
                    
                    return (
                      <g key={index}>
                        <path
                          d={pathData}
                          fill={color}
                          stroke={boundaryStroke}
                          strokeWidth={boundaryWidth}
                          className={isWinner ? "winner-segment" : ""}
                          filter={isWinner ? "url(#glow)" : undefined}
                          opacity={isWinner ? 1 : 1}
                        />
                        {/* Icon - always visible */}
                        <foreignObject
                          x={labelX - 15}
                          y={labelY - 15}
                          width="30"
                          height="30"
                          transform={`rotate(${
                            labelAngle + 90
                          }, ${labelX}, ${labelY})`}
                        >
                          <div
                            className={`segment-icon-wrapper ${
                              isWinner ? "winner-icon-wrapper" : ""
                            }`}
                          >
                            <IconComponent
                              style={{
                                color: isWinner
                                  ? "var(--secondColor)"
                                  : "white",
                                filter: isWinner
                                  ? "drop-shadow(0 0 8px rgba(255,215,0,1))"
                                  : undefined,
                                transition: "all 0.3s ease",
                              }}
                            />
                          </div>
                        </foreignObject>
                      </g>
                    );
                  })}
                </g>
                {/* Center circle */}
                <circle
                  cx="180"
                  cy="180"
                  r="40"
                  fill="#001221"
                  stroke="rgba(255, 255, 255, 0.3)"
                  strokeWidth="4"
                />
                <foreignObject x="160" y="160" width="40" height="40">
                  <div className="center-icon-wrapper">
                    <FaGift
                      style={{ fontSize: "24px", color: "var(--secondColor)" }}
                    />
                  </div>
                </foreignObject>
              </svg>

              {/* Outer ring decoration */}
              <div className="wheel-outer-ring"></div>

              {/* Winner Label Popup - Outside SVG for proper z-index */}
              {hasWheelStopped &&
                (() => {
                  const winningIndex = getRewardSegmentIndex();
                  const winningSegment = wheelSegments[winningIndex];

                  // When wheel stops, winning segment is at the top (0 degrees)
                  // Calculate position based on wheel center
                  const wheelSize = 360;
                  const labelRadius = wheelSize * 0.32; // Position above the icon
                  const centerX = wheelSize / 2;
                  const centerY = wheelSize / 2;

                  // Position at top center where the pointer is
                  const popupX = centerX;
                  const popupY = centerY - labelRadius;

                  // Convert to percentage for absolute positioning
                  const percentX = (popupX / wheelSize) * 100;
                  const percentY = (popupY / wheelSize) * 100;

                  return (
                    <div
                      className="winner-label-popup-container"
                      style={{
                        left: `${percentX}%`,
                        top: `${percentY}%`,
                        transform: "translate(-50%, -50%)",
                      }}
                    >
                      <div className="winner-label-popup">
                        <span className="winner-label-text">
                          {winningSegment.label}
                        </span>
                      </div>
                    </div>
                  );
                })()}
            </div>

            {/* <div className="spinning-text">
              <span>Spinning</span>
              <span className="dots"></span>
            </div> */}
          </div>
        )}

        {showResult && (
          <div className="result-container">
            {isProcessing && (
              <div className="processing-overlay">
                <div className="processing-spinner"></div>
                <div className="processing-text">Processing Reward...</div>
              </div>
            )}

            <div
              className={`gift-modal-body ${
                isUnlucky ? "unlucky-body" : ""
              } result-popup`}
            >
              {!isUnlucky && rarity.text && (
                <div className={`rarity-badge ${rarity.class} badge-popup`}>
                  {rarity.text}
                </div>
              )}
              <div className="reward-icon-container icon-popup">
                {getRewardIcon(reward.type)}
              </div>
              <div className="reward-title title-popup">
                {reward.description || "Congratulations!"}
              </div>
              <div className="content-popup">{renderRewardContent()}</div>
            </div>

            <div className="gift-modal-footer footer-popup">
              <button
                className="claim-button"
                onClick={onClose}
                disabled={isProcessing}
              >
                {isProcessing
                  ? "Processing..."
                  : isUnlucky
                  ? "Continue Journey"
                  : "Claim Reward"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StreakGiftModal;
