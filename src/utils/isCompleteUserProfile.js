/**
 * True for real platform user profiles (signup / bulk / institute / seat).
 * False for missing data or "zombie" stubs recreated by FCM / lastVisit merges
 * after an admin delete (email + fcmToken + createdAt only).
 */
export function isCompleteUserProfile(data) {
  if (!data || typeof data !== "object") return false;
  if (data.subscriptionPlan && data.subscriptionPlan.plan) return true;
  if (data.bulkUser === true) return true;
  if (data.isInstitute === true) return true;
  if (data.isStudent === true || data.institutionalSeatUser === true) return true;
  if (Array.isArray(data.GainedPoints) || Array.isArray(data.friends)) return true;
  if (Object.prototype.hasOwnProperty.call(data, "is_deleted")) return true;
  if (typeof data.name === "string" && data.name.trim() !== "") return true;
  return false;
}
