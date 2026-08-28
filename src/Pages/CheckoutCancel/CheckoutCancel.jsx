import { useEffect } from "react";
import { resolveCheckoutCancelTarget } from "../../utils/stripeCheckoutNav";
import { purgeStackChooseArtifacts } from "../../utils/stackOnboarding";

/**
 * Stripe cancel_url lands here when the user backs out of Checkout.
 * Send them to the same page they came from — not payment/preview/404.
 */
export default function CheckoutCancel() {
  useEffect(() => {
    try {
      const plan = new URLSearchParams(window.location.search || "").get(
        "plan",
      );
      const normalized = String(plan || "").toLowerCase();
      if (
        normalized === "yearly" ||
        normalized.includes("architect") ||
        normalized.includes("year")
      ) {
        // Yearly upgrade never uses stack-choose; drop any lock from a glitch.
        purgeStackChooseArtifacts();
      }
    } catch {
      /* ignore */
    }

    const target = resolveCheckoutCancelTarget();

    try {
      window.history.replaceState(null, "", target);
      window.history.pushState(null, "", target);
    } catch {
      /* ignore */
    }

    window.location.replace(target);
  }, []);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#00213a",
        color: "#fff",
        fontFamily: "Poppins, sans-serif",
        fontSize: 16,
        padding: 24,
        textAlign: "center",
      }}
    >
      Taking you back…
    </div>
  );
}
