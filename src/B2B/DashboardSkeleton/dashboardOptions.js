/**
 * Dashboard options that can be assigned to org admins.
 * Slug must match nameToSlug(tab.name) in DashboardSkeleton (lowercase, spaces to hyphens).
 * Order matches the sidebar; only options the org can have are listed (e.g. Export only for enterprise).
 * Note: "course-configuration" is required for all sub-admins and cannot be removed.
 */

/** Sidebar label for the professor material assignment section. */
export const MATERIAL_CONFIG_TAB_NAME = "Material Configuration";

/** Legacy URL / permissions slug (unchanged for backwards compatibility). */
export const COURSE_CONFIG_SLUG = "course-configuration";

function nameToSlug(name) {
  if (!name) return "";
  if (name === MATERIAL_CONFIG_TAB_NAME || name === "Course Configuration") {
    return COURSE_CONFIG_SLUG;
  }
  return name.toLowerCase().replace(/\s+/g, "-");
}

/** Map a dashboard URL slug back to the sidebar tab display name. */
function slugToTabName(slug) {
  if (!slug) return "";
  if (slug === COURSE_CONFIG_SLUG || slug === "material-configuration") {
    return MATERIAL_CONFIG_TAB_NAME;
  }
  return slug
    .toLowerCase()
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/** Find a tab object from a URL slug (handles legacy course-configuration slug). */
function matchTabBySlug(slug, tabs) {
  const tabName = slugToTabName(slug);
  return (tabs || []).find(
    (tab) => tab.name.toLowerCase() === tabName.toLowerCase()
  );
}

/** Options available for all org types (advanced + enterprise) */
const BASE_OPTIONS = [
  { slug: "dashboard", label: "Dashboard" },
  { slug: "seat-control", label: "Seat control" },
  { slug: "all-users", label: "All users" },
  { slug: "analytics", label: "Analytics" },
  { slug: "course-configuration", label: "Material Configuration" },
  { slug: "feedback", label: "Feedback" },
  { slug: "support-chat", label: "Support Chat" },
  { slug: "student-chat", label: "Student Chat" },
  { slug: "privacy-policy", label: "Privacy Policy" },
  { slug: "terms-&-conditions", label: "Terms & Conditions" },
  { slug: "about-us", label: "About Us" },
  { slug: "org-admins", label: "Org admins" },
];

/** Additional options for enterprise only */
const ENTERPRISE_OPTIONS = [
  { slug: "enterprise-settings", label: "Enterprise settings" },
  { slug: "export", label: "Export" },
];

/**
 * All slugs that can be assigned (for filtering). Internal admin is not assignable.
 */
export function getDashboardOptionSlugs(isEnterprise = false) {
  const list = [...BASE_OPTIONS];
  if (isEnterprise) list.push(...ENTERPRISE_OPTIONS);
  return list.map((o) => o.slug);
}

/**
 * Full list of options with labels for the Org Admins UI.
 */
export function getDashboardOptions(isEnterprise = false) {
  const list = [...BASE_OPTIONS];
  if (isEnterprise) list.push(...ENTERPRISE_OPTIONS);
  return list;
}

export { nameToSlug, slugToTabName, matchTabBySlug };
export default {
  getDashboardOptionSlugs,
  getDashboardOptions,
  nameToSlug,
  slugToTabName,
  matchTabBySlug,
  MATERIAL_CONFIG_TAB_NAME,
  COURSE_CONFIG_SLUG,
};
