/**
 * Disposable / temp-mail block — production only.
 * Localhost and 127.0.0.1 are never blocked (signup testing).
 */

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** Domain after @, lowercase, no trailing dot. */
const DENY_DOMAINS = new Set([
  "temp-mail.org",
  "tempmail.org",
  "temp-mail.io",
  "tempmail.com",
  "guerrillamail.com",
  "guerrillamail.org",
  "guerrillamail.net",
  "sharklasers.com",
  "grr.la",
  "mailinator.com",
  "mailinator.net",
  "yopmail.com",
  "yopmail.fr",
  "10minutemail.com",
  "10minutemail.net",
  "minutemail.com",
  "throwaway.email",
  "discard.email",
  "discardmail.com",
  "trashmail.com",
  "trashmail.de",
  "getnada.com",
  "nada.email",
  "maildrop.cc",
  "fakeinbox.com",
  "tempail.com",
  "tmpmail.org",
  "tmpmail.net",
  "moakt.com",
  "emailondeck.com",
  "getairmail.com",
  "dispostable.com",
  "mailnesia.com",
  "inboxkitten.com",
]);

export const TEMP_MAIL_BLOCK_MESSAGE =
  "Please use a real email address. Temporary / disposable emails are not allowed.";

export function isLocalSignupHost(hostname) {
  const host = String(hostname || "")
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
  return LOCAL_HOSTS.has(host);
}

export function shouldBlockTempMailOnThisHost(hostname) {
  if (typeof hostname !== "string") return false;
  return !isLocalSignupHost(hostname);
}

export function getEmailDomain(email) {
  const raw = String(email || "").trim().toLowerCase();
  const at = raw.lastIndexOf("@");
  if (at < 1 || at === raw.length - 1) return "";
  return raw.slice(at + 1).replace(/\.$/, "");
}

export function isDeniedTempMailDomain(domain) {
  const d = String(domain || "").toLowerCase();
  if (!d) return false;
  if (DENY_DOMAINS.has(d)) return true;
  // subdomains of a denied host (e.g. mail.temp-mail.org)
  for (const denied of DENY_DOMAINS) {
    if (d.endsWith(`.${denied}`)) return true;
  }
  return false;
}

/**
 * True = reject signup (production + denied domain).
 * False = allow (localhost, or a real email on production).
 */
export function shouldBlockSignupEmail(email, hostname) {
  if (!shouldBlockTempMailOnThisHost(hostname)) return false;
  return isDeniedTempMailDomain(getEmailDomain(email));
}

export function getSignupHost() {
  if (typeof window === "undefined") return "";
  return window.location.hostname || "";
}
