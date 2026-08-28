import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../../assets/vite.svg";
import platformLogo from "../../assets/MainLogo.png";
import guideImage from "../../assets/guide.webp";
import courseImage from "../../assets/course.webp";
import deviceImage from "../../assets/device.webp";
import { isUserAuthenticated } from "../../utils/visitorTracking";
import {
  TASTE_CARD_COPY,
  buildTasteResumeUrl,
  commitTastePick,
  getTasteEntryPath,
  hasCompletedTasteMenu,
  hasUsedTasteOnce,
  isTasteHardLocked,
  resolveAllTasteItems,
  trackTasteEvent,
} from "../../utils/tasteSystem";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import "./TastingMenu.css";

const CARD_ORDER = ["device", "course", "guide"];
const AUTO_ASSIGN_SECONDS = 10;

const CARD_IMAGES = {
  device: deviceImage,
  course: courseImage,
  guide: guideImage,
};

/** Prefetch tiny local card art immediately (do not wait for React paint / Firestore). */
if (typeof window !== "undefined") {
  Object.values(CARD_IMAGES).forEach((src) => {
    if (!src) return;
    const img = new Image();
    img.decoding = "sync";
    img.src = src;
  });
}

export default function TastingMenu() {
  const navigate = useNavigate();
  const [items, setItems] = useState({
    device: null,
    course: null,
    guide: null,
  });
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(null);
  const [hovered, setHovered] = useState("device");
  const [secondsLeft, setSecondsLeft] = useState(AUTO_ASSIGN_SECONDS);
  const autoFiredRef = useRef(false);
  const startingRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.add("taste-menu-active");
    document.body.classList.add("taste-menu-active");
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    return () => {
      document.documentElement.classList.remove("taste-menu-active");
      document.body.classList.remove("taste-menu-active");
    };
  }, []);

  useEffect(() => {
    if (isUserAuthenticated()) {
      navigate("/userDashboard", { replace: true });
      return;
    }

    // Hard wall: cannot reopen free taste
    if (isTasteHardLocked()) {
      navigate("/signup?from=taste", { replace: true });
      return;
    }

    // Taste menu is one-time only → after tasting, gated actions go to auth
    if (hasUsedTasteOnce() || hasCompletedTasteMenu()) {
      navigate(getTasteEntryPath() || "/signup", { replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        // Fire analytics in parallel — do not block card art / UI on it
        void trackTasteEvent("taste_menu_view");
        const resolved = await resolveAllTasteItems();
        if (!cancelled) setItems(resolved);
      } catch (err) {
        console.error("Failed to load taste items:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const cards = useMemo(
    () =>
      CARD_ORDER.map((type) => {
        const item = items[type];
        // Local webps are ready on first paint — never gate on Firestore
        const image = CARD_IMAGES[type] || "";
        return {
          type,
          copy: TASTE_CARD_COPY[type],
          image,
          item,
        };
      }),
    [items],
  );

  const handleExplore = useCallback(
    async (type) => {
      if (startingRef.current) return;
      const item = items[type];
      if (!item?.id) return;

      startingRef.current = type;
      setStarting(type);
      autoFiredRef.current = true;
      const resumeUrl = buildTasteResumeUrl(type, item);
      commitTastePick(type, resumeUrl);
      await trackTasteEvent("taste_started", {
        type,
        itemId: item.id,
        itemTitle: item.title,
      });
      navigate(resumeUrl, { replace: true });
    },
    [items, navigate],
  );

  // Comment #1: 10s timer → auto MRI Device Taste if no choice
  useEffect(() => {
    if (loading || starting) return undefined;
    if (!items.device?.id) return undefined;
    if (autoFiredRef.current) return undefined;

    setSecondsLeft(AUTO_ASSIGN_SECONDS);
    const startedAt = Date.now();
    const tick = window.setInterval(() => {
      const left = Math.max(
        0,
        AUTO_ASSIGN_SECONDS - Math.floor((Date.now() - startedAt) / 1000),
      );
      setSecondsLeft(left);
      if (left <= 0) {
        window.clearInterval(tick);
        if (!autoFiredRef.current && !startingRef.current) {
          autoFiredRef.current = true;
          void handleExplore("device");
        }
      }
    }, 250);

    return () => window.clearInterval(tick);
  }, [loading, starting, items.device?.id, handleExplore]);

  return (
    <div className="taste-menu-page">
    <div className="taste-menu">
      <div className="taste-menu__glow taste-menu__glow--a" aria-hidden />
      <div className="taste-menu__glow taste-menu__glow--b" aria-hidden />

      <button
        type="button"
        className="taste-menu__back"
        onClick={() => {
          // Prefer the previous route (courses/devices/etc.); fall back to home
          if (typeof window !== "undefined" && window.history.length > 1) {
            navigate(-1);
          } else {
            navigate("/");
          }
        }}
        aria-label="Go back"
      >
        ← Back
      </button>

      <header className="taste-menu__brand">
        {/* Desktop: circled mark + wordmark */}
        <img
          src={logo}
          alt=""
          className="taste-menu__brand-icon"
          width={52}
          height={57}
          decoding="async"
          loading="lazy"
          fetchPriority="low"
        />
        <span className="taste-menu__brand-divider" aria-hidden />
        <span className="taste-menu__brand-text">
          <em className="taste-menu__brand-bme">BME</em>
          <em className="taste-menu__brand-rest">ssentia.</em>
        </span>
        {/* Mobile web only: same MainLogo as navbar */}
        <img
          src={platformLogo}
          alt="BMEssentia"
          className="taste-menu__brand-platform"
          decoding="async"
          loading="eager"
          fetchPriority="high"
        />
      </header>

      <div className="taste-menu__badge">No Account · No Card · Nothing to Lose</div>

      <h1 className="taste-menu__headline">
        Feel a decade of Biomedical engineering experience
        <br />
        in the next <span>10 minutes.</span>
      </h1>

      <p className="taste-menu__sub">
        Pick one thing to explore in full — this is how learning actually works
        inside BMEssentia.
      </p>

      {!loading && !starting && items.device?.id ? (
        <p className="taste-menu__timer" aria-live="polite">
          Starting Medical Device taste in <strong>{secondsLeft}s</strong> if
          you don’t choose
        </p>
      ) : null}

      <div
        className={`taste-menu__cards${loading ? " is-loading" : ""}`}
        onMouseLeave={() => {
          if (!starting) setHovered("device");
        }}
      >
        {cards.map(({ type, copy, image, item }) => (
          <article
            key={type}
            className={`taste-menu__card${hovered === type ? " is-active" : ""}${
              type === "device" ? " taste-menu__card--device-nudge" : ""
            }`}
            onMouseEnter={() => setHovered(type)}
            onFocus={() => setHovered(type)}
          >
            {image ? (
              <img
                src={image}
                alt=""
                className="taste-menu__card-shadow"
                draggable={false}
                decoding="sync"
                loading="eager"
                fetchPriority="high"
              />
            ) : (
              <div
                className={`taste-menu__card-shadow taste-menu__card-shadow--fallback taste-menu__card-shadow--${type}`}
                aria-hidden
              />
            )}

            <div className="taste-menu__card-inner">
              <div className="taste-menu__card-number">{copy.number}</div>
              <h2 className="taste-menu__card-title">{copy.title}</h2>
              <p className="taste-menu__card-desc">{copy.description}</p>
              <button
                type="button"
                className={`taste-menu__card-btn${
                  type === "device" ? " taste-menu__card-btn--nudge" : ""
                }`}
                disabled={loading || !!starting || !item?.id}
                onClick={() => handleExplore(type)}
              >
                {starting === type ? "Opening…" : copy.button}
              </button>
            </div>
          </article>
        ))}
      </div>

      <footer className="taste-menu__footer">
        Already have an account?{" "}
        <button type="button" onClick={() => navigate("/login")}>
          Log in
        </button>
        <span className="taste-menu__dot"> · </span>
        For universities:{" "}
        <button
          type="button"
          onClick={() => navigate("/learn-institutional-license")}
        >
          Institutional access
        </button>
        <div className="signupfooterNew">
          <button type="button" onClick={() => navigate("/signup")}>
            Sign up now
          </button>
        </div>
      </footer>
    </div>
    <NewHomeFooter />
    </div>
  );
}
