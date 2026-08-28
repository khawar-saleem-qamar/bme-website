import React, { useEffect, useState } from "react";
import "./rankperk.css";
import profile from "../epbar/profile.png";
import gold from "../assets/badges/gold.png";
import platinium from "../assets/badges/platinium.png";
import silver from "../assets/badges/silver.png";
import CustomProgressBar from "../customComponents/XP-ProgressBar/customProgressBar";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore } from "../firebase";
import { RiArrowGoBackFill } from "react-icons/ri";
import { MdDashboard } from "react-icons/md";
import { useNavigate } from "react-router-dom";

const RankPerks = () => {
  const [currentEP, setCurrentEP] = useState(7210);
  const [tier, setTier] = useState("gold");
  const [epNeeded, setEpNeeded] = useState(0);
  const [progress, setProgress] = useState(0);
  const userId = localStorage.getItem("uid");
  const navigate = useNavigate();

  // EXACT SAME TIER LOGIC AS EPProgressBar.jsx
  const getTier = (ep) => {
    if (ep >= 10000) return "platinum";
    if (ep >= 4000) return "gold";
    if (ep >= 1500) return "silver";
    return "normal";
  };

  // EXACT SAME TIER DATA AS EPProgressBar.jsx
  const tierData = {
    normal: { start: 0, end: 1500, nextName: "Silver", nextColor: "#b3bfcb" },
    silver: { start: 1500, end: 4000, nextName: "Gold", nextColor: "#ae6711" },
    gold: {
      start: 4000,
      end: 10000,
      nextName: "Platinum",
      nextColor: "#6fccef",
    },
    platinum: { start: 10000, end: Infinity },
  };

  // EXACT SAME Firebase listener as EPProgressBar.jsx
  useEffect(() => {
    if (!userId) {
      setCurrentEP(0);
      calculateTierInfo(0);
      return;
    }
    const userDocRef = doc(firestore, "EssentiaPoints", userId);
    const unsubscribe = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const liveEP = data.totalPoints || data.totalEP || 0;
          setCurrentEP(liveEP);
          calculateTierInfo(liveEP);
        }
      },
      (err) => console.error("EP fetch error:", err),
    );
    return () => unsubscribe();
  }, [userId]);

  // EXACT SAME calculations as EPProgressBar.jsx
  const calculateTierInfo = (ep) => {
    const currentTier = getTier(ep);
    setTier(currentTier);
    const data = tierData[currentTier];
    const nextThreshold = currentTier !== "platinum" ? data.end : null;
    const needed = nextThreshold ? Math.max(0, nextThreshold - ep) : 0;
    const progressPercent =
      currentTier === "platinum"
        ? 100
        : ((ep - data.start) / (data.end - data.start)) * 100;
    setEpNeeded(needed);
    setProgress(progressPercent);
  };

  // Format EP with commas (same as EPProgressBar)
  const formatEP = (ep) => {
    return ep.toLocaleString();
  };

  // Get tier color (using the same colors from EPProgressBar)
  const getTierColor = (tierName) => {
    const tierKey = tierName.toLowerCase();
    if (tierKey === "silver") return "#b3bfcb";
    if (tierKey === "gold") return "#ae6711";
    if (tierKey === "platinum") return "#6fccef";
    return "#b3bfcb";
  };

  // Check if this is the EXACT current tier (not previous tiers)
  const isExactCurrentTier = (tierName) => {
    return tier.toLowerCase() === tierName.toLowerCase();
  };

  // Get current badge based on tier
  const getCurrentBadge = () => {
    if (tier === "gold") return gold;
    if (tier === "platinum") return platinium;
    return silver; // silver for both normal and silver tiers
  };

  // Get next tier badge
  const getNextBadge = () => {
    if (tier === "normal") return silver;
    if (tier === "silver") return gold;
    if (tier === "gold") return platinium;
    return null;
  };

  // Get next tier name
  const getNextTierName = () => {
    if (tier !== "platinum") {
      return tierData[tier].nextName;
    }
    return "";
  };

  // Get current tier display name
  const getCurrentTierDisplayName = () => {
    if (tier === "normal") return "NORMAL";
    return tier.toUpperCase();
  };

  // Get perks description based on tier
  const getCurrentPerks = () => {
    if (tier === "silver")
      return "Perks: 5% discount, silver badge, silver UI colors";
    if (tier === "gold")
      return "Perks: 10% discount, gold badge, exclusive content";
    if (tier === "platinum")
      return "Perks: 20% discount, platinum badge, VIP access";
    return "Perks: Basic features, normal badge";
  };

  const getNextPerks = () => {
    if (tier === "normal")
      return "Perks: 5% discount, silver badge, silver UI colors";
    if (tier === "silver")
      return "Perks: 10% discount, gold badge, exclusive content";
    if (tier === "gold")
      return "Perks: 20% discount, platinum badge, VIP access";
    return "";
  };

  // Check if current tier is gold to apply gold-span class
  const isCurrentTierGold = () => {
    return tier === "gold";
  };

  // Dynamic class for the bottom large triangle container
  const getTriangleContainerClass = () => {
    if (tier === "platinum") return "terinagle_cointainer_platinum_tier";
    if (tier === "gold") return "terinagle_cointainer_gold_tier";
    return "terinagle_cointainer_silver_tier"; // silver or normal
  };
  const handleBackNavigate = () => {
    navigate(-1);
  };
  const handleDashboardNavigate = () => {
    navigate("/userDashboard");
  };

  return (
    <div className="rank_perk_main_container">
      <div className="ways_to_earn_points">
        <div className="epBackButton">
          <button onClick={handleBackNavigate}>
            Back <RiArrowGoBackFill />
          </button>
        </div>

        <div className="epBackButton">
          <button onClick={handleDashboardNavigate}>
            Dashboard <MdDashboard />
          </button>
        </div>
      </div>
      <div className="rank_perk_main">
        <div className="rank_perk_twos"></div>
        <div className="rank_perk_heading rank_histiry_monog">
          <h2>
            Your Rank & Perks<span>.</span>
          </h2>
        </div>
        <div className="rank_perk_profile_clip">
          <div className="rank_perk_profile">
            <img src={profile} alt="" />
          </div>
          <div className="rank_perk_collide_main">
            <div className="cuurent_tooltip_main">
              <div className="current_tier_migrate">
                <div className="current_tier_silver_imged_mill">
                  <div className="current_yield_current">
                    {/* <div className="triangle-container">
                      <svg className="triangle" viewBox="0 0 200 173">
                        <path
                          d="M100,20 L25,140"
                          stroke="#5ce1e6"
                          strokeWidth="20"
                          strokeLinecap="round"
                          fill="none"
                        />
                        <path
                          d="M100,20 L175,140"
                          stroke="#5ce1e6"
                          strokeWidth="20"
                          strokeLinecap="round"
                          fill="none"
                        />
                        <polygon
                          points="100,20 20,153 180,153"
                          fill="#1e3951"
                          stroke="none"
                        />
                      </svg>
                    </div> */}
                  </div>
                  <div className="current_tier_silver_imged">
                    {tier !== "normal" && (
                      <div className="current_tier_silver_img">
                        <img src={getCurrentBadge()} alt="" />
                      </div>
                    )}
                    <div className="curtrent_tier_silver_mink">
                      <div className="curtrent_tier_silver_tooltip">
                        CURRENT TIER:{" "}
                        <span style={{ color: getTierColor(tier) }}>
                          {getCurrentTierDisplayName()}
                        </span>
                      </div>
                      <div className="current_tier_perks_lam">
                        {getCurrentPerks()}
                      </div>
                    </div>
                  </div>
                </div>
                {tier !== "platinum" && (
                  <div className="current_tier_silver_imged_mill">
                    <div className="current_yield_current crowd_elextra">
                      {/* <div className="triangle-container">
                        <svg className="triangle" viewBox="0 0 200 173">
                          <path
                            d="M100,20 L25,140"
                            stroke="#5ce1e6"
                            strokeWidth="20"
                            strokeLinecap="round"
                            fill="none"
                          />
                          <path
                            d="M100,20 L175,140"
                            stroke="#5ce1e6"
                            strokeWidth="20"
                            strokeLinecap="round"
                            fill="none"
                          />
                          <polygon
                            points="100,20 20,153 180,153"
                            fill="#1e3951"
                            stroke="none"
                          />
                        </svg>
                      </div> */}
                    </div>
                    <div className="current_tier_silver_imged">
                      <div className="current_tier_silver_img">
                        <img src={getNextBadge()} alt="" />
                      </div>
                      <div className="curtrent_tier_silver_mink">
                        <div
                          className={`curtrent_tier_silver_tooltip ${
                            isCurrentTierGold() ? "current_tier_gold_span" : ""
                          }`}
                        >
                          {formatEP(epNeeded)} EP Needed for{" "}
                          <span style={{ color: tierData[tier].nextColor }}>
                            {getNextTierName().toUpperCase()}
                          </span>
                        </div>
                        <div className="current_tier_perks_lam">
                          {getNextPerks()}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="rank_perk_collide">
              <div
                className={`rank_perk_silver_contains ${
                  isExactCurrentTier("silver") ? "rank_perk_silver_ben" : ""
                }`}
              >
                <div className="rank_perk_silver_img">
                  <img src={silver} alt="" />
                </div>
                <div className="rank_perk_silver_text">
                  <h2>
                    Silver <br /> 1,500 EP
                  </h2>
                </div>
              </div>
              <div className="rank_perk_bar"></div>
              <div
                className={`rank_perk_silver_contains ${
                  isExactCurrentTier("gold") ? "rank_perk_gold_ben" : ""
                }`}
              >
                <div className="rank_perk_silver_img">
                  <img src={gold} alt="" />
                </div>
                <div className="rank_perk_silver_text gold-shown">
                  <h2>
                    Gold <br /> 4,000 EP
                  </h2>
                </div>
              </div>
              <div className="rank_perk_bar"></div>
              <div
                className={`rank_perk_silver_contains ${
                  isExactCurrentTier("platinum")
                    ? "rank_perk_gold_platinum"
                    : ""
                }`}
              >
                <div className="rank_perk_silver_img">
                  <img src={platinium} alt="" />
                </div>
                <div className="rank_perk_silver_text platinum_shown">
                  <h2>
                    Platinum <br /> 10,000 EP
                  </h2>
                </div>
              </div>
            </div>
            <div className="rank_perk_progressbar">
              {/* <div
                className={`triangle-container ${getTriangleContainerClass()}`}
              >
                <svg className="triangle" viewBox="0 0 200 173">
                  <path
                    d="M100,20 L20,153"
                    stroke="#5ce1e6"
                    strokeWidth="20"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M100,20 L180,153"
                    stroke="#5ce1e6"
                    strokeWidth="20"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <polygon
                    points="100,20 20,153 180,153"
                    fill="#ff8c42"
                    stroke="none"
                  />
                </svg>
              </div> */}
              <CustomProgressBar progress={progress} height={50} />
            </div>
            <div className="rank_perk_mountain_main">
              <div className="rank_perk_mountain">
                <div
                  className="rank_perk_signature"
                  style={{ color: getTierColor(tier) }}
                >
                  {getCurrentTierDisplayName()}
                </div>
                <div className="small_div_dot"></div>
                <div
                  className="rank_perk_signature_ep"
                  style={{ color: getTierColor(tier) }}
                >
                  {formatEP(currentEP)} EP
                </div>
                <div className="small_div_dot"></div>
                <div className="rank_perk_ground">
                  {tier !== "platinum" ? (
                    <>
                      {formatEP(epNeeded)} EP Needed for{" "}
                      <span style={{ color: tierData[tier].nextColor }}>
                        {getNextTierName().toUpperCase()} TIER
                      </span>
                    </>
                  ) : (
                    <>
                      You've reached{" "}
                      <span style={{ color: "#6fccef" }}>PLATINUM TIER</span>!
                      Max rank achieved.
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RankPerks;
