import React, { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore } from "../../firebase";
import { useNavigate } from "react-router-dom";
import { RiArrowGoBackFill } from "react-icons/ri";
import { MdDashboard } from "react-icons/md";
import {
  FaCoins,
  FaTicketAlt,
  FaCrown,
  FaShieldAlt,
  FaSnowflake,
  FaBolt,
  FaFrown,
  FaGift,
  FaBook,
  FaMicroscope,
  FaStar,
} from "react-icons/fa";
import "./StreakGiftHistory.css";

const StreakGiftHistory = () => {
  const [giftHistory, setGiftHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const userId = localStorage.getItem("uid");
  const navigate = useNavigate();

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const userDocRef = doc(firestore, "EssentiaPoints", userId);
    const unsubscribe = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const history = data.streakGiftHistory || [];

          // Sort by timestamp (most recent first)
          const sortedHistory = [...history]
            .filter((gift) => gift.received === true)
            .sort((a, b) => {
              const timeA = a.timestamp?.toDate
                ? a.timestamp.toDate()
                : new Date(0);
              const timeB = b.timestamp?.toDate
                ? b.timestamp.toDate()
                : new Date(0);
              return timeB - timeA;
            });

          setGiftHistory(sortedHistory);
        }
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching gift history:", error);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [userId]);

  const getRewardIcon = (type) => {
    switch (type) {
      case "essentia_points":
        return <FaCoins className="history-icon ep-icon" />;
      case "discount_code":
        return <FaTicketAlt className="history-icon discount-icon" />;
      case "tier_upgrade":
        return <FaCrown className="history-icon tier-icon" />;
      case "ep_boost":
        return <FaBolt className="history-icon boost-icon" />;
      case "streak_protection":
        return <FaShieldAlt className="history-icon protection-icon" />;
      case "streak_freeze_token":
        return <FaSnowflake className="history-icon freeze-icon" />;
      case "course_unlock_month":
        return <FaBook className="history-icon course-icon" />;
      case "device_unlock_month":
        return <FaMicroscope className="history-icon device-icon" />;
      case "bme_module_unlock_month":
        return <FaStar className="history-icon module-icon" />;
      case "free_subscription":
      case "unlucky":
        return <FaFrown className="history-icon legacy-icon" />;
      default:
        return <FaGift className="history-icon" />;
    }
  };

  const formatRewardDescription = (gift) => {
    const rewardData = gift.rewardData || {};

    switch (gift.rewardType) {
      case "essentia_points":
        return `${rewardData.value || 0} Essentia Points`;
      case "discount_code":
        return `${rewardData.percentage || 0}% Discount Code: ${
          rewardData.code || "N/A"
        }`;
      case "tier_upgrade":
        return `Temporary ${
          (rewardData.tier || "").charAt(0).toUpperCase() +
          (rewardData.tier || "").slice(1)
        } Tier (${rewardData.durationDays || 0} days)`;
      case "ep_boost":
        return `24h EP Boost (×${rewardData.multiplier || 1.2})`;
      case "streak_protection":
        return "48h Streak Protection";
      case "streak_freeze_token":
        return "Streak Freeze Token";
      case "course_unlock_month":
        return `Course Unlock (${rewardData.courses ?? 1} this month)`;
      case "device_unlock_month":
        return `Medical Device Unlock (${rewardData.devices ?? 2})`;
      case "bme_module_unlock_month":
        return `BMEssentials Module Unlock (${rewardData.modules ?? 1})`;
      case "free_subscription":
      case "unlucky":
        return rewardData.description || "Legacy reward";
      default:
        return rewardData.description || "Unknown Reward";
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return "Unknown date";

    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (error) {
      return "Invalid date";
    }
  };

  const getRarityClass = (rarity) => {
    if (!rarity) return "";
    return `rarity-${rarity.replace("_", "-")}`;
  };

  const handleBackNavigate = () => {
    navigate(-1);
  };

  const handleDashboardNavigate = () => {
    navigate("/userDashboard");
  };

  if (loading) {
    return (
      <div className="streak-gift-history-container">
        <div className="loading-message">Loading gift history...</div>
      </div>
    );
  }

  return (
    <div className="streak-gift-history-container">
      <div className="streak-gift-history-content">
        <div className="history-header">
          <div className="epBackButton">
            <button onClick={handleBackNavigate}>
              Back <RiArrowGoBackFill />
            </button>
          </div>
          <div className="rank_perk_heading">
            <h2>
              Streak Gift History<span>.</span>
            </h2>
          </div>
          <div className="epBackButton">
            <button onClick={handleDashboardNavigate}>
              Dashboard <MdDashboard />
            </button>
          </div>
        </div>

        <div className="history-info">
          <p>Every 10-day streak milestone earns you a chance-based reward!</p>
        </div>

        {giftHistory.length === 0 ? (
          <div className="empty-history">
            <FaGift className="empty-icon" />
            <p>No gift rewards received yet.</p>
            <p className="empty-subtitle">
              Complete 10-day streaks to start earning rewards!
            </p>
          </div>
        ) : (
          <div className="gift-history-list">
            {giftHistory.map((gift, index) => (
              <div
                key={index}
                className={`gift-history-item ${
                  gift.rewardType === "unlucky" ? "unlucky-item" : ""
                } ${getRarityClass(gift.rewardData?.rarity)}`}
              >
                <div className="gift-item-icon">
                  {getRewardIcon(gift.rewardType)}
                </div>
                <div className="gift-item-content">
                  <div className="gift-item-header">
                    <span className="gift-streak-day">
                      {gift.streakDay}-Day Streak
                    </span>
                    {gift.rewardData?.rarity &&
                      gift.rewardType !== "unlucky" && (
                        <span
                          className={`gift-rarity-badge ${getRarityClass(
                            gift.rewardData.rarity,
                          )}`}
                        >
                          {gift.rewardData.rarity
                            .replace("_", " ")
                            .toUpperCase()}
                        </span>
                      )}
                  </div>
                  <div className="gift-item-description">
                    {formatRewardDescription(gift)}
                  </div>
                  <div className="gift-item-date">
                    {formatDate(gift.timestamp)}
                  </div>
                  {gift.rewardType === "discount_code" &&
                    gift.rewardData?.code && (
                      <div className="discount-code-display">
                        <span className="code-label">Code:</span>
                        <span className="code-value">
                          {gift.rewardData.code}
                        </span>
                        {gift.rewardData.expiresAt && (
                          <span className="code-expiry">
                            Expires:{" "}
                            {new Date(
                              gift.rewardData.expiresAt.toDate
                                ? gift.rewardData.expiresAt.toDate()
                                : gift.rewardData.expiresAt,
                            ).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StreakGiftHistory;
