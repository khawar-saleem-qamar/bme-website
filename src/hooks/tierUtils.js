import { borderRadius } from "@mui/system";
import goldBadge from "../assets/badges/gold.png";
import platinumBadge from "../assets/badges/platinium.png";
import silverBadge from "../assets/badges/silver.png";
import defaultShield from "../assets/shield.svg";

export const TIER_CONFIG = {
  normal: {
    borderColor: "transparent",
    badgeImage: null,
    borderWidth: "0px",
    shieldImage: defaultShield,
    usernameColor: "#ffffff",
  },
  silver: {
    borderColor: "#b3bfcb",
    badgeImage: silverBadge,
    borderWidth: "5px",
    shieldImage: null,
    usernameColor: "#b3bfcb",
  },
  gold: {
    borderColor: "#ae6711",
    badgeImage: goldBadge,
    borderWidth: "5px",
    shieldImage: null,
    usernameColor: "#ae6711",
  },
  platinum: {
    borderColor: "#6fccef",
    badgeImage: platinumBadge,
    borderWidth: "5px",
    shieldImage: null,
    usernameColor: "#6fccef",
  },
};

// Your specific style that you want to use sometimes
export const SPECIFIC_BADGE_STYLE = {
  position: "absolute",
  top: "-17px",
  right: "35%",
  zIndex: "100",
  width: "40px",
  height: "40px",
};

export const getTierStyle = (tier) => {
  return TIER_CONFIG[tier] || TIER_CONFIG.normal;
};

export const getProfileImageStyle = (tier) => {
  const { borderColor, borderWidth } = getTierStyle(tier);
  return {
    border: `${borderWidth} solid ${borderColor}`,
    boxSizing: "border-box",
    borderRadius: "50%",
  };
};

export const getMainProfileBadge = (tier, isVerified) => {
  const tierConfig = getTierStyle(tier);

  if (tier !== "normal" && tierConfig.badgeImage) {
    return {
      src: tierConfig.badgeImage,
      alt: `${tier} Badge`,
      isTierBadge: true,
    };
  }

  if (tier === "normal" && isVerified && tierConfig.shieldImage) {
    return {
      src: tierConfig.shieldImage,
      alt: "Verified Shield",
      isTierBadge: false,
    };
  }

  return null;
};

// Updated function with flexible options
export const getBadgeStyle = (
  isTierBadge,
  useSpecificStyle = false,
  customStyle = null
) => {
  // Priority 1: If customStyle is provided, use it
  if (customStyle !== null) {
    return customStyle;
  }

  // Priority 2: If useSpecificStyle is true, use your specific style
  if (useSpecificStyle) {
    return SPECIFIC_BADGE_STYLE;
  }

  // Priority 3: Otherwise, use the default styles
  if (isTierBadge) {
    return {
      position: "absolute",
      top: "-17px",
      right: "35%",
      zIndex: "100",
      width: "40px",
      height: "40px",
    };
  } else {
    return {
      position: "absolute",
      top: "-15px",
      right: "37%",
      zIndex: "100",
      width: "30px",
      height: "30px",
    };
  }
};
export const getUsernameColor = (tier) => {
  const config = getTierStyle(tier);
  return config.usernameColor;
};