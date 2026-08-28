/**
 * Logged-in users → in-dashboard privacy tab.
 * Logged-out users → standalone page (no dashboard shell), same content.
 *
 * Uses only `localStorage.uid` as the session signal (same as NavBar `userUID`).
 * Do not fall back to `userId`: logout clears `uid` but previously left `userId` set,
 * which incorrectly kept the dashboard privacy URL after sign-out.
 */
export function getPrivacyPolicyPath() {
  if (typeof window === "undefined") {
    return "/userDashboard/privacy-policy/user";
  }
  const uid = localStorage.getItem("uid");
  return uid
    ? "/userDashboard/privacy-policy"
    : "/userDashboard/privacy-policy/user";
}
