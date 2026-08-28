const normalize = (value) => (value || "").toString().trim().toLowerCase();

const toDate = (value) => {
  if (!value) return null;
  if (value.toDate) return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const hasBulkLimitedAccessConfig = (bulkAccessConfig) => {
  const la = bulkAccessConfig?.limitedAccess;
  if (!la?.enabled) return false;
  return (
    (la.courses?.length || 0) > 0 ||
    (la.devices?.length || 0) > 0 ||
    (la.bmessentials?.length || 0) > 0 ||
    (la.bmessence?.length || 0) > 0
  );
};

export const isBulkLimitedAccessActive = (bulkAccessConfig) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return false;
  const expiry = toDate(bulkAccessConfig.limitedAccess.expiryDate);
  if (!expiry) return true;
  return expiry.getTime() > Date.now();
};

export const isBulkLimitedAccessExpired = (bulkAccessConfig) =>
  hasBulkLimitedAccessConfig(bulkAccessConfig) &&
  !isBulkLimitedAccessActive(bulkAccessConfig);

const matchesItem = (list, { id, title, name }) => {
  if (!Array.isArray(list) || list.length === 0) return false;
  const idNorm = normalize(id);
  const titleNorm = normalize(title || name);
  return list.some((item) => {
    const itemId = normalize(item?.id);
    const itemTitle = normalize(item?.title || item?.name);
    return (
      (idNorm && itemId && idNorm === itemId) ||
      (titleNorm && itemTitle && titleNorm === itemTitle)
    );
  });
};

export const isBulkCourseAllowed = (bulkAccessConfig, { id, title } = {}) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return null;
  if (!isBulkLimitedAccessActive(bulkAccessConfig)) return false;
  return matchesItem(bulkAccessConfig.limitedAccess.courses, { id, title });
};

export const isBulkDeviceAllowed = (bulkAccessConfig, { id, title, name } = {}) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return null;
  if (!isBulkLimitedAccessActive(bulkAccessConfig)) return false;
  return matchesItem(bulkAccessConfig.limitedAccess.devices, {
    id,
    title,
    name,
  });
};

export const isBulkBmessentialAllowed = (
  bulkAccessConfig,
  { id, title } = {},
) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return null;
  if (!isBulkLimitedAccessActive(bulkAccessConfig)) return false;
  return matchesItem(bulkAccessConfig.limitedAccess.bmessentials, { id, title });
};

export const isBulkBmessenceAllowed = (bulkAccessConfig, { id, title } = {}) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return null;
  if (!isBulkLimitedAccessActive(bulkAccessConfig)) return false;
  return matchesItem(bulkAccessConfig.limitedAccess.bmessence, { id, title });
};

/**
 * Bulk admin free plan: full yearly (Architect) access granted for free by an admin.
 * Stored with plan "yearly" and marked via displayPlan "one_month_free".
 */
export const isBulkOneMonthFreePlan = (subscriptionPlan) =>
  subscriptionPlan?.bulkUser === true &&
  subscriptionPlan?.displayPlan === "one_month_free";

/**
 * True for any yearly / Essentia Architect subscription, including admin bulk grants
 * that store custom slugs (e.g. essentia_architect_yearly) or 12_months intervals.
 */
export const isYearlySubscriptionPlan = (subscriptionPlan) => {
  if (!subscriptionPlan) return false;
  const plan = normalize(subscriptionPlan.plan);
  const interval = normalize(subscriptionPlan.interval);
  if (plan === "yearly") return true;
  if (plan.includes("yearly") || plan.includes("architect")) return true;
  if (interval === "year" || interval === "12_months") return true;
  return false;
};

/** Canonical plan slug used for routing and UI (yearly | monthly | 3_months | …). */
export const getNormalizedPlanType = (subscriptionPlan) => {
  if (!subscriptionPlan?.plan && !subscriptionPlan?.interval) return null;
  if (isYearlySubscriptionPlan(subscriptionPlan)) return "yearly";
  const plan = normalize(subscriptionPlan.plan);
  const interval = normalize(subscriptionPlan.interval);
  if (
    plan === "monthly" ||
    plan === "month" ||
    plan === "1_month"
  ) {
    return "monthly";
  }
  if (
    plan === "3_months" ||
    plan === "quarterly" ||
    plan === "3month_quarterly"
  ) {
    return "3_months";
  }
  if (
    interval === "3_months" ||
    interval === "3_month" ||
    interval === "quarter"
  ) {
    return "3_months";
  }
  if (interval === "month" || interval === "1_month") return "monthly";
  return subscriptionPlan.plan || null;
};

/** Plan slug for /mystack/1|2|3 routing and stack UI. */
export const getMyStackRoutePlan = (subscriptionPlan) =>
  getNormalizedPlanType(subscriptionPlan);

/** True yearly (Architect) subscription — includes admin-granted bulk yearly accounts. */
export const isArchitectYearlyPlan = (subscriptionPlan) => {
  if (!subscriptionPlan || subscriptionPlan.status !== "active") return false;
  return isYearlySubscriptionPlan(subscriptionPlan);
};

/** Parse Firestore Timestamp / Date / string expiry safely. */
export const toSubscriptionExpiryDate = (value) => toDate(value);

/**
 * Catalog content-gate status for courses / devices / series / quizzes.
 * Returns "active" | "free_trial" | "none".
 * Active paid plans (incl. Yearly Architect) count even when expiryDate is missing.
 */
export const resolveContentSubscriptionStatus = (
  subscriptionPlan,
  freeTrialExpired = false,
) => {
  if (!subscriptionPlan || subscriptionPlan.status !== "active") return "none";

  const plan = normalize(subscriptionPlan.plan);
  const expiry = toSubscriptionExpiryDate(subscriptionPlan.expiryDate);
  if (expiry && expiry.getTime() <= Date.now()) return "none";

  if (plan === "free_trial") {
    return freeTrialExpired ? "none" : "free_trial";
  }

  // monthly / 3_months / yearly / architect / bulk paid grants
  return "active";
};

export const applyBulkCourseAccess = (
  bulkAccessConfig,
  defaultAccessible,
  { id, title } = {},
) => {
  const bulkResult = isBulkCourseAllowed(bulkAccessConfig, { id, title });
  if (bulkResult !== null) return bulkResult;
  return defaultAccessible;
};

export const applyBulkDeviceAccess = (
  bulkAccessConfig,
  defaultAccessible,
  { id, title, name } = {},
) => {
  const bulkResult = isBulkDeviceAllowed(bulkAccessConfig, { id, title, name });
  if (bulkResult !== null) return bulkResult;
  return defaultAccessible;
};

export const applyBulkBmessentialAccess = (
  bulkAccessConfig,
  defaultAccessible,
  mod,
) => {
  const bulkResult = isBulkBmessentialAllowed(bulkAccessConfig, {
    id: mod?.id,
    title: mod?.title,
  });
  if (bulkResult !== null) return bulkResult;
  return defaultAccessible;
};

export const applyBulkBmessenceAccess = (
  bulkAccessConfig,
  defaultAccessible,
  mod,
) => {
  const bulkResult = isBulkBmessenceAllowed(bulkAccessConfig, {
    id: mod?.id,
    title: mod?.title,
  });
  if (bulkResult !== null) return bulkResult;
  return defaultAccessible;
};

const getConfigIndex = (configItems, { id, title, name }) => {
  if (!Array.isArray(configItems)) return -1;
  const idNorm = normalize(id);
  const titleNorm = normalize(title || name);
  return configItems.findIndex((item) => {
    const itemId = normalize(item?.id);
    const itemTitle = normalize(item?.title || item?.name);
    return (
      (idNorm && itemId && idNorm === itemId) ||
      (titleNorm && itemTitle && titleNorm === itemTitle)
    );
  });
};

const prioritizeByConfigList = (list, configItems, getIdentifiers) => {
  if (!Array.isArray(list) || !configItems?.length) return list;
  const allowed = [];
  const locked = [];
  list.forEach((item) => {
    const ids = getIdentifiers(item);
    if (matchesItem(configItems, ids)) allowed.push(item);
    else locked.push(item);
  });
  allowed.sort((a, b) => {
    const aIdx = getConfigIndex(configItems, getIdentifiers(a));
    const bIdx = getConfigIndex(configItems, getIdentifiers(b));
    return (aIdx === -1 ? 9999 : aIdx) - (bIdx === -1 ? 9999 : bIdx);
  });
  return [...allowed, ...locked];
};

/** Put admin-allowed courses first, then locked courses. */
export const prioritizeBulkCourses = (list, bulkAccessConfig) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return list;
  return prioritizeByConfigList(
    list,
    bulkAccessConfig.limitedAccess.courses,
    (course) => ({ id: course?.id, title: course?.title }),
  );
};

/** Put admin-allowed devices first, then locked devices. */
export const prioritizeBulkDevices = (list, bulkAccessConfig, getName) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return list;
  const nameFn =
    getName || ((device) => device?.productName || device?.title || device?.name);
  return prioritizeByConfigList(
    list,
    bulkAccessConfig.limitedAccess.devices,
    (device) => ({ id: device?.id, name: nameFn(device) }),
  );
};

/** Put admin-allowed BMEssentials modules first, then locked modules. */
export const prioritizeBulkBmessentials = (list, bulkAccessConfig) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return list;
  return prioritizeByConfigList(
    list,
    bulkAccessConfig.limitedAccess.bmessentials,
    (mod) => ({ id: mod?.id, title: mod?.title }),
  );
};

/** Put admin-allowed BMEssence modules first, then locked modules. */
export const prioritizeBulkBmessence = (list, bulkAccessConfig) => {
  if (!hasBulkLimitedAccessConfig(bulkAccessConfig)) return list;
  return prioritizeByConfigList(
    list,
    bulkAccessConfig.limitedAccess.bmessence,
    (mod) => ({ id: mod?.id, title: mod?.title }),
  );
};
