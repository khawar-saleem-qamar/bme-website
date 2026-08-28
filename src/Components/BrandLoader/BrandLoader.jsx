import MainLogo from "../../assets/MainLogo.png";
import "./BrandLoader.css";

/**
 * Full-screen loading state: platform logo gently comes closer.
 * Used while a page/session check resolves so the screen is never empty.
 */
export default function BrandLoader({ label = "Loading" }) {
  return (
    <div
      className="brandLoader"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <img
        src={MainLogo}
        alt="BMEssentia"
        className="brandLoader__logo"
        width={180}
        height={203}
        decoding="async"
        fetchPriority="high"
      />
    </div>
  );
}
