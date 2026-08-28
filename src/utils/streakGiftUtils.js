/**
 * 10-Day Streak Gift System Utilities
 * Predefined rewards per streak day (no luck-based selection).
 * After Day 500, cycle restarts at Day 10 (same table, repeat).
 *
 * REWARD RULES (Essentia Points, Tiers, Discounts, etc.):
 * - EP: 20, 30, 50, 75, 100, 150, 200, 300, 500. Stacks normally, no lifetime cap.
 * - Tiers: Silver 7d, Gold 5d, Platinum 3d. Temporary only, max 1 active, no stacking.
 * - Discounts: 5%, 10%, 20%, 30%, 40%. 24–72h, one active at a time.
 * - EP Boost: ×1.2 hard cap, 24h, cannot stack.
 * - No free subscriptions, no permanent unlocks, no "nothing" rewards.
 */

// Allowed Essentia Points values (non-transferable, stacks normally, no lifetime cap)
export const ALLOWED_EP_VALUES = [20, 30, 50, 75, 100, 150, 200, 300, 500];

// Allowed discount percentages (24–72h, one active at a time)
export const ALLOWED_DISCOUNT_PERCENTAGES = [5, 10, 20, 30, 40];

// Tier upgrade options: Silver 7d, Gold 5d, Platinum 3d (temporary only, max 1 active)
export const TIER_UPGRADE_OPTIONS = {
  silver: { durationDays: 7 },
  gold: { durationDays: 5 },
  platinum: { durationDays: 3 },
};

// Reward Types (used by hook and modal)
export const REWARD_TYPES = {
  ESSENTIA_POINTS: "essentia_points",
  DISCOUNT_CODE: "discount_code",
  TIER_UPGRADE: "tier_upgrade",
  EP_BOOST: "ep_boost",
  STREAK_PROTECTION: "streak_protection",
  STREAK_FREEZE_TOKEN: "streak_freeze_token",
  COURSE_UNLOCK_MONTH: "course_unlock_month",
  DEVICE_UNLOCK_MONTH: "device_unlock_month",
  BME_MODULE_UNLOCK_MONTH: "bme_module_unlock_month",
};

// Predefined gift table: Day 10 → Day 500. After 500, cycle restarts at 10.
// Keys are streak days (10, 20, 30, ... 500). Value is reward definition for selectReward output shape.
const PREDEFINED_GIFTS_BY_DAY = {
  10: {
    type: "essentia_points",
    value: 150,
    description: "150 Essentia Points",
  },
  20: {
    type: "ep_boost",
    multiplier: 1.2,
    durationHours: 24,
    description: "24h EP Boost ×1.2",
  },
  30: {
    type: "tier_upgrade",
    tier: "platinum",
    durationDays: 3,
    description: "Platinum Tier — 3 days",
  },
  40: {
    type: "streak_freeze_token",
    expiresInDays: 30,
    description: "Streak Freeze Token",
  },
  50: {
    type: "course_unlock_month",
    courses: 1,
    description: "Course Unlock — 1 extra course (this month only)",
  },
  60: {
    type: "tier_upgrade",
    tier: "gold",
    durationDays: 5,
    description: "Gold Tier — 5 days",
  },
  70: {
    type: "essentia_points",
    value: 100,
    description: "100 Essentia Points",
  },
  80: {
    type: "device_unlock_month",
    devices: 2,
    description: "Medical Device Unlock — 2 devices (this month only)",
  },
  90: {
    type: "discount_code",
    percentage: 30,
    durationHours: 48,
    description: "30% Discount — 48h",
  },
  100: {
    type: "essentia_points",
    value: 300,
    description: "300 Essentia Points",
  },
  // 110–200
  110: {
    type: "essentia_points",
    value: 150,
    description: "150 Essentia Points",
  },
  120: {
    type: "tier_upgrade",
    tier: "platinum",
    durationDays: 3,
    description: "Platinum Tier — 3 days",
  },
  130: {
    type: "bme_module_unlock_month",
    modules: 1,
    description: "BMEssentials Module Unlock — 1 module (this month only)",
  },
  140: {
    type: "streak_freeze_token",
    expiresInDays: 30,
    description: "Streak Freeze Token",
  },
  150: {
    type: "essentia_points",
    value: 300,
    description: "300 Essentia Points",
  },
  160: {
    type: "ep_boost",
    multiplier: 1.2,
    durationHours: 24,
    description: "24h EP Boost ×1.2",
  },
  170: {
    type: "device_unlock_month",
    devices: 2,
    description: "Medical Device Unlock — 2 devices",
  },
  180: {
    type: "tier_upgrade",
    tier: "gold",
    durationDays: 5,
    description: "Gold Tier — 5 days",
  },
  190: {
    type: "discount_code",
    percentage: 30,
    durationHours: 48,
    description: "30% Discount — 48h",
  },
  200: {
    type: "essentia_points",
    value: 300,
    description: "300 Essentia Points",
  },
  // 210–300
  210: {
    type: "essentia_points",
    value: 150,
    description: "150 Essentia Points",
  },
  220: {
    type: "streak_protection",
    durationHours: 48,
    description: "48h Streak Protection",
  },
  230: {
    type: "course_unlock_month",
    courses: 1,
    description: "Course Unlock — 1 extra course",
  },
  240: {
    type: "essentia_points",
    value: 100,
    description: "100 Essentia Points",
  },
  250: {
    type: "tier_upgrade",
    tier: "platinum",
    durationDays: 3,
    description: "Platinum Tier — 3 days",
  },
  260: {
    type: "ep_boost",
    multiplier: 1.2,
    durationHours: 24,
    description: "24h EP Boost ×1.2",
  },
  270: {
    type: "device_unlock_month",
    devices: 2,
    description: "Medical Device Unlock — 2 devices",
  },
  280: {
    type: "essentia_points",
    value: 150,
    description: "150 Essentia Points",
  },
  290: {
    type: "discount_code",
    percentage: 20,
    durationHours: 48,
    description: "20% Discount — 48h",
  },
  300: {
    type: "essentia_points",
    value: 300,
    description: "300 Essentia Points",
  },
  // 310–400
  310: {
    type: "essentia_points",
    value: 150,
    description: "150 Essentia Points",
  },
  320: {
    type: "streak_freeze_token",
    expiresInDays: 30,
    description: "Streak Freeze Token",
  },
  330: {
    type: "bme_module_unlock_month",
    modules: 1,
    description: "BMEssentials Module Unlock — 1 module",
  },
  340: {
    type: "ep_boost",
    multiplier: 1.2,
    durationHours: 24,
    description: "24h EP Boost ×1.2",
  },
  350: {
    type: "tier_upgrade",
    tier: "gold",
    durationDays: 5,
    description: "Gold Tier — 5 days",
  },
  360: {
    type: "essentia_points",
    value: 200,
    description: "200 Essentia Points",
  },
  370: {
    type: "device_unlock_month",
    devices: 2,
    description: "Medical Device Unlock — 2 devices",
  },
  380: {
    type: "discount_code",
    percentage: 20,
    durationHours: 48,
    description: "20% Discount — 48h",
  },
  390: {
    type: "essentia_points",
    value: 150,
    description: "150 Essentia Points",
  },
  400: {
    type: "tier_upgrade",
    tier: "platinum",
    durationDays: 3,
    description: "Platinum Tier — 3 days",
  },
  // 410–500
  410: {
    type: "essentia_points",
    value: 200,
    description: "200 Essentia Points",
  },
  420: {
    type: "streak_protection",
    durationHours: 48,
    description: "48h Streak Protection",
  },
  430: {
    type: "course_unlock_month",
    courses: 1,
    description: "Course Unlock — 1 extra course",
  },
  440: {
    type: "essentia_points",
    value: 150,
    description: "150 Essentia Points",
  },
  450: {
    type: "tier_upgrade",
    tier: "platinum",
    durationDays: 3,
    description: "Platinum Tier — 3 days",
  },
  460: {
    type: "ep_boost",
    multiplier: 1.2,
    durationHours: 24,
    description: "24h EP Boost ×1.2",
  },
  470: {
    type: "device_unlock_month",
    devices: 2,
    description: "Medical Device Unlock — 2 devices",
  },
  480: {
    type: "discount_code",
    percentage: 30,
    durationHours: 48,
    description: "30% Discount — 48h",
  },
  490: {
    type: "essentia_points",
    value: 200,
    description: "200 Essentia Points",
  },
  500: {
    type: "essentia_points",
    value: 500,
    description: "500 Essentia Points",
  },
};

/**
 * Get effective streak day for lookup (post-500: cycle restarts at 10).
 * Day 510 → 10, 520 → 20, … 500 → 500.
 */
function getEffectiveStreakDay(streakDay) {
  if (streakDay <= 500) return streakDay;
  return ((streakDay - 10) % 500) + 10;
}

/**
 * Generate a unique discount code (for predefined discount rewards).
 */
export function generateDiscountCode() {
  const prefix = "STREAK";
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${randomPart}`;
}

/**
 * Get discount expiration (48h from now for predefined rewards).
 */
export function getDiscountExpiration(hours = 48) {
  const expirationDate = new Date();
  expirationDate.setHours(expirationDate.getHours() + hours);
  return expirationDate;
}

/**
 * Select the predefined reward for the given streak day.
 * No randomness: reward is determined solely by the 10–500 day table (and cycle after 500).
 */
export function selectReward(userData, currentStreak) {
  const effectiveDay = getEffectiveStreakDay(currentStreak);
  const def = PREDEFINED_GIFTS_BY_DAY[effectiveDay];

  if (!def) {
    // Fallback: use allowed EP value
    const fallbackEP = ALLOWED_EP_VALUES.includes(150) ? 150 : 100;
    return {
      type: REWARD_TYPES.ESSENTIA_POINTS,
      value: fallbackEP,
      description: `${fallbackEP} Essentia Points`,
      rarity: "common",
    };
  }

  // Build reward in the shape expected by useStreakGiftSystem.applyRewardToFirestore
  switch (def.type) {
    case "essentia_points": {
      const epValue = ALLOWED_EP_VALUES.includes(def.value) ? def.value : 100;
      return {
        type: REWARD_TYPES.ESSENTIA_POINTS,
        value: epValue,
        description: `${epValue} Essentia Points`,
        rarity:
          epValue >= 500 ? "rare" : epValue >= 300 ? "uncommon" : "common",
      };
    }

    case "ep_boost":
      return {
        type: REWARD_TYPES.EP_BOOST,
        multiplier: def.multiplier ?? 1.2,
        durationHours: def.durationHours ?? 24,
        description: def.description,
        rarity: "uncommon",
      };

    case "tier_upgrade": {
      const tierOpt = TIER_UPGRADE_OPTIONS[def.tier];
      const durationDays = tierOpt?.durationDays ?? def.durationDays ?? 3;
      return {
        type: REWARD_TYPES.TIER_UPGRADE,
        tier: def.tier,
        durationDays,
        description: def.description,
        rarity: "rare",
      };
    }

    case "streak_freeze_token":
      return {
        type: REWARD_TYPES.STREAK_FREEZE_TOKEN,
        expiresInDays: def.expiresInDays ?? 30,
        description: def.description,
        rarity: "rare",
      };

    case "streak_protection":
      return {
        type: REWARD_TYPES.STREAK_PROTECTION,
        durationHours: def.durationHours ?? 48,
        description: def.description,
        rarity: "rare",
      };

    case "discount_code": {
      const hours = Math.min(72, Math.max(24, def.durationHours ?? 48)); // 24–72h
      const pct = ALLOWED_DISCOUNT_PERCENTAGES.includes(def.percentage)
        ? def.percentage
        : 20;
      return {
        type: REWARD_TYPES.DISCOUNT_CODE,
        percentage: pct,
        code: generateDiscountCode(),
        expiresAt: getDiscountExpiration(hours),
        description: def.description,
        rarity: pct >= 40 ? "rare" : pct >= 30 ? "uncommon" : "common",
      };
    }

    case "course_unlock_month":
      return {
        type: REWARD_TYPES.COURSE_UNLOCK_MONTH,
        courses: def.courses ?? 1,
        description: def.description,
        rarity: "rare",
      };

    case "device_unlock_month":
      return {
        type: REWARD_TYPES.DEVICE_UNLOCK_MONTH,
        devices: def.devices ?? 2,
        description: def.description,
        rarity: "rare",
      };

    case "bme_module_unlock_month":
      return {
        type: REWARD_TYPES.BME_MODULE_UNLOCK_MONTH,
        modules: def.modules ?? 1,
        description: def.description,
        rarity: "rare",
      };

    default: {
      const fallbackEP = ALLOWED_EP_VALUES.includes(150) ? 150 : 100;
      return {
        type: REWARD_TYPES.ESSENTIA_POINTS,
        value: fallbackEP,
        description: `${fallbackEP} Essentia Points`,
        rarity: "common",
      };
    }
  }
}

const REFERRAL_SPIN_POOL = [
  {
    type: REWARD_TYPES.ESSENTIA_POINTS,
    value: 100,
    description: "100 Essentia Points",
    rarity: "common",
  },
  {
    type: REWARD_TYPES.ESSENTIA_POINTS,
    value: 150,
    description: "150 Essentia Points",
    rarity: "common",
  },
  {
    type: REWARD_TYPES.ESSENTIA_POINTS,
    value: 200,
    description: "200 Essentia Points",
    rarity: "uncommon",
  },
  {
    type: REWARD_TYPES.ESSENTIA_POINTS,
    value: 300,
    description: "300 Essentia Points",
    rarity: "rare",
  },
  {
    type: REWARD_TYPES.EP_BOOST,
    multiplier: 1.2,
    durationHours: 24,
    description: "24h EP Boost ×1.2",
    rarity: "uncommon",
  },
  {
    type: REWARD_TYPES.STREAK_FREEZE_TOKEN,
    expiresInDays: 30,
    description: "Streak Freeze Token",
    rarity: "uncommon",
  },
];

export function selectReferralSpinReward() {
  const pick =
    REFERRAL_SPIN_POOL[Math.floor(Math.random() * REFERRAL_SPIN_POOL.length)];
  if (pick.type === REWARD_TYPES.DISCOUNT_CODE) {
    return {
      ...pick,
      code: generateDiscountCode(),
      percentage: pick.percentage || 10,
      expiresAt: getDiscountExpiration(pick.durationHours || 48),
    };
  }
  return { ...pick };
}

/**
 * Check if a streak milestone is a 10-day milestone (10, 20, 30, …).
 */
export function isTenDayMilestone(streak) {
  return streak > 0 && streak % 10 === 0;
}

/**
 * Check if user has already received reward for this milestone.
 */
export function hasReceivedRewardForStreak(userData, streak) {
  const giftHistory = userData.streakGiftHistory || [];
  return giftHistory.some(
    (gift) => gift.streakDay === streak && gift.received === true,
  );
}

/**
 * Get the predefined gift table (for display or tests). Effective day for day > 500 is handled by getEffectiveStreakDay.
 */
export function getPredefinedGiftForDay(streakDay) {
  const effectiveDay = getEffectiveStreakDay(streakDay);
  return PREDEFINED_GIFTS_BY_DAY[effectiveDay] ?? null;
}
