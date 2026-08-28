import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import "./tier.css";
import img1 from "../epbar/1.png";
import img2 from "../epbar/2.png";
import img3 from "../epbar/3.png";
import gold from "../assets/badges/gold.png";
import silver from "../assets/badges/silver.png";
import platinium from "../assets/badges/platinium.png";
const AcheivedTier = () => {
  const location = useLocation();
  const [currentTier, setCurrentTier] = useState("silver");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tier = params.get("tier") || "silver";
    setCurrentTier(tier);
  }, [location]);
  const isGold = currentTier === "gold";
  const isSilver = currentTier === "silver";
  const isPlat = currentTier === "platinum";
  const getTierContent = () => {
    if (isGold) {
      return {
        title: "GOLD TIER.",
        message: "YOU'VE ACHIEVED GOLD TIER",
        badge: gold,
        image: img2,
        borderClass: "golden_tier_border",
        positionClass: "golden_tier_positon",
        status: "Gold Status unlocked",
        discount: "10%",
        badgeText: "golden badge",
        welcome: "Consistency. Commitment. Momentum...",
        description: "You're now among the top learners in BMEssentia",
        receivedClass: "received_golder_tier",
        textClass: "gold_tier_text_change",
        mainTextClass: "gold_tier_text",
        dashClass: "dash_color_gold",
      };
    } else if (isPlat) {
      return {
        title: "PLATINUM TIER.",
        message: "YOU'VE ASCENDED PLATINUM TIER",
        badge: platinium,
        image: img3,
        borderClass: "platinum_tier_border",
        positionClass: "platinum_tier_positon",
        status: "Platinum Status unlocked",
        discount: "20%",
        badgeText: "Platinum badge",
        welcome: "Exceptional dedication. Ellite mastery",
        description: "You've joined the highest ranks of BMEssentia",
        receivedClass: "received_platinum_tier",
        textClass: "platinum_text_change",
        mainTextClass: "platinum_tier_text",
        dashClass: "dash_color_gold",
        positionTierClass: "dash_position_tier_class",
      };
    } else {
      return {
        title: "SILVER TIER.",
        message: "YOU'VE ACHIEVED SILVER TIER",
        badge: silver,
        image: img1,
        borderClass: "",
        positionClass: "",
        status: "Silver Status unlocked",
        discount: "5%",
        badgeText: "Silver badge",
        welcome: "Your journey has officially begun...",
        description: "Welcome to the next level of BME mastery",
        receivedClass: "",
        textClass: "",
        mainTextClass: "",
      };
    }
  };
  const tierContent = getTierContent();
  return (
    <div className="rank_perk_main_container">
      <div className="acheive_tier_shaper">
        <div className={`acheive_tier_main ${tierContent.borderClass}`}>
          <div
            className={`acheive_left_image ${tierContent.positionTierClass}`}
          >
            <div className="achioeve_left_country">
              <img src={tierContent.badge} alt={`${currentTier} badge`} />
            </div>
          </div>
          <div className={`acheive_right_image ${tierContent.positionClass}`}>
            <div className="acheive_right_drink">
              <img src={tierContent.image} alt="" />
            </div>
          </div>
          <div className="acheive_tier_clip">
            <div className="acheive_tier_mained">
              <div
                className={`acheived_tier_text ${tierContent.mainTextClass}`}
              >
                {tierContent.title}
              </div>
              <div
                className={`acheived_tier_text_achieved ${tierContent.mainTextClass}`}
              >
                {tierContent.message}
              </div>
            </div>
            <div className="your_journey_begins">{tierContent.welcome}</div>
            <div className="siver_dash_status_mained">
              <div className={`siver_dash_status ${tierContent.dashClass}`}>
                <span>-</span> {tierContent.status} <span>-</span>
              </div>
              <div className={`you_now_received ${tierContent.receivedClass}`}>
                {isSilver && "You now receive a "}
                {isGold && "Enjoy your "}
                {isPlat && "Your "}
                <span>lifetime {tierContent.discount}</span> membership discount
                {isGold && ","}
                {isPlat && " is active."}
              </div>
              <div className={`and_your_upgrade ${tierContent.textClass}`}>
                {isSilver && (
                  <>
                    and your <span>{tierContent.badgeText}</span> has been added
                    to your profile.
                  </>
                )}
                {isGold && (
                  <>
                    your new <span>{tierContent.badgeText}</span>, your Streak
                    Freeze <span>x2</span> and elevated visibility across the
                    platform.
                  </>
                )}
                {isPlat && (
                  <>
                    Your <span>{tierContent.badgeText}</span> has been added.
                    You now receive exclusive Platinum perks, Early Feature
                    access, Streak Freeze <span>x5</span> and Priority
                    Visibility.
                  </>
                )}
              </div>
            </div>

            <div className="your_journey_begins">{tierContent.description}</div>

            <div
              className={`continue_trier_learning ${tierContent.mainTextClass}`}
            >
              [Continue Learning]
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default AcheivedTier;
