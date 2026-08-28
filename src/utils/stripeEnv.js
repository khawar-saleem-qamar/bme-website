/**
 * Localhost → Stripe TEST mode; production hosts → live mode.
 * Used by checkout / billing callers so Cloud Functions pick the right secret key.
 */
export function isLocalhostPlatform() {
  if (typeof window === "undefined") return false;
  const host = String(window.location.hostname || "").toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "[::1]" ||
    host.endsWith(".localhost")
  );
}

/**
 * Include in createCheckoutSession / billing portal payloads.
 * returnOrigin keeps Stripe success/cancel on localhost during local testing.
 */
export function getStripeTestModePayload() {
  if (!isLocalhostPlatform()) {
    return { stripeTestMode: false };
  }
  return {
    stripeTestMode: true,
    returnOrigin: window.location.origin,
  };
}
