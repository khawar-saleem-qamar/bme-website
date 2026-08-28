import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./TruncatedHoverText.css";

const EDGE_PAD = 12;
/** Prefer opening below when at least this much room remains under the text. */
const MIN_SPACE_BELOW = 96;

/**
 * Truncated text with hover popup showing the full string.
 * - Default: character maxLength truncation (descriptions).
 * - lines={N}: CSS line-clamp; tip only when the text is actually truncated (...).
 * - tipPlacement: "auto" (default) | "above" | "below"
 * Tip opens below near the top of the viewport, and above near the bottom (auto).
 */
export default function TruncatedHoverText({
  text = "",
  maxLength = 47,
  lines = null,
  tipPlacement = "auto",
  className = "",
  as: Tag = "p",
}) {
  const full = String(text || "");
  const useLineClamp = Number.isInteger(Number(lines)) && Number(lines) > 0;
  const lineCount = useLineClamp ? Number(lines) : null;

  const truncated = useLineClamp
    ? full
    : full.length > maxLength
      ? `${full.slice(0, maxLength + 1)}...`
      : full;

  const textRef = useRef(null);
  const tipRef = useRef(null);
  const adjustedRef = useRef(false);
  const [isClamped, setIsClamped] = useState(false);
  const [tip, setTip] = useState(null);

  const measureClamp = () => {
    const el = textRef.current;
    if (!el || !useLineClamp) {
      setIsClamped(false);
      return false;
    }
    const clamped = el.scrollHeight > el.clientHeight + 1;
    setIsClamped(clamped);
    return clamped;
  };

  useLayoutEffect(() => {
    if (!useLineClamp) return undefined;
    measureClamp();
    const el = textRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => measureClamp());
    ro.observe(el);
    window.addEventListener("resize", measureClamp);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measureClamp);
    };
  }, [full, useLineClamp, lineCount]);

  const needsTip = useLineClamp ? isClamped : full.length > maxLength;

  const isTouchPrimary = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(hover: none), (pointer: coarse)").matches;

  useEffect(() => {
    if (!tip) return undefined;
    const hideTip = () => {
      adjustedRef.current = false;
      setTip(null);
    };
    const hideOnOutside = (event) => {
      const t = event.target;
      if (textRef.current?.contains(t) || tipRef.current?.contains(t)) return;
      hideTip();
    };
    window.addEventListener("scroll", hideTip, true);
    window.addEventListener("resize", hideTip);
    window.addEventListener("pointerdown", hideOnOutside, true);
    return () => {
      window.removeEventListener("scroll", hideTip, true);
      window.removeEventListener("resize", hideTip);
      window.removeEventListener("pointerdown", hideOnOutside, true);
    };
  }, [tip]);

  // After paint, nudge once so the tip stays in the viewport (never flip-flop).
  useLayoutEffect(() => {
    if (!tip || !tipRef.current || tip.adjusted || adjustedRef.current) return;
    const tipRect = tipRef.current.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const tipH = tipRect.height;
    const fitsBelow = tip.anchorBottom + 8 + tipH <= vh - EDGE_PAD;
    const fitsAbove = tip.anchorTop - 8 - tipH >= EDGE_PAD;

    let placement = tip.placement;
    let top = tip.top;
    // Honor forced placement when possible; only flip if it truly does not fit
    const forced = tip.preferredPlacement === "above" || tip.preferredPlacement === "below";
    if (forced) {
      if (tip.preferredPlacement === "above" && !fitsAbove && fitsBelow) {
        placement = "below";
        top = tip.anchorBottom + 8;
      } else if (tip.preferredPlacement === "below" && !fitsBelow && fitsAbove) {
        placement = "above";
        top = tip.anchorTop - 8;
      } else if (!fitsBelow && !fitsAbove) {
        top = Math.max(
          EDGE_PAD + (placement === "above" ? tipH : 0),
          Math.min(top, vh - EDGE_PAD - (placement === "below" ? tipH : 0)),
        );
      } else {
        placement = tip.preferredPlacement;
        top =
          placement === "below" ? tip.anchorBottom + 8 : tip.anchorTop - 8;
      }
    } else if (placement === "below" && !fitsBelow && fitsAbove) {
      placement = "above";
      top = tip.anchorTop - 8;
    } else if (placement === "above" && !fitsAbove && fitsBelow) {
      placement = "below";
      top = tip.anchorBottom + 8;
    } else if (!fitsBelow && !fitsAbove) {
      top = Math.max(
        EDGE_PAD + (placement === "above" ? tipH : 0),
        Math.min(top, vh - EDGE_PAD - (placement === "below" ? tipH : 0)),
      );
    }

    const half = tipRect.width / 2;
    const left = Math.min(
      Math.max(tip.left, EDGE_PAD + half),
      vw - EDGE_PAD - half,
    );

    adjustedRef.current = true;
    if (
      placement !== tip.placement ||
      top !== tip.top ||
      left !== tip.left
    ) {
      setTip({ ...tip, placement, top, left, adjusted: true });
    }
  }, [tip]);

  const show = (e) => {
    // Line-clamp mode: tip only when visually truncated (...)
    if (useLineClamp) {
      const clamped = measureClamp();
      if (!clamped) return;
    } else if (full.length <= maxLength) {
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    let placement = "below";
    if (tipPlacement === "above") {
      placement = "above";
    } else if (tipPlacement === "below") {
      placement = "below";
    } else {
      // auto: near bottom → open up; near top → open down
      placement =
        spaceBelow < MIN_SPACE_BELOW && spaceAbove > spaceBelow
          ? "above"
          : "below";
    }

    adjustedRef.current = false;
    setTip({
      text: full,
      left: rect.left + rect.width / 2,
      top: placement === "below" ? rect.bottom + 8 : rect.top - 8,
      placement,
      anchorTop: rect.top,
      anchorBottom: rect.bottom,
      preferredPlacement: tipPlacement,
      adjusted: false,
    });
  };

  const hide = () => {
    adjustedRef.current = false;
    setTip(null);
  };

  const toggleTip = (e) => {
    if (!needsTip) return;
    if (tip) {
      hide();
      return;
    }
    show(e);
  };

  return (
    <>
      <Tag
        ref={textRef}
        className={`bme-trunc-hover ${
          useLineClamp ? `bme-trunc-hover--lines bme-trunc-hover--lines-${lineCount}` : ""
        } ${needsTip ? "bme-trunc-hover--has-tip" : ""} ${className}`.trim()}
        onMouseEnter={(e) => {
          if (isTouchPrimary()) return;
          show(e);
        }}
        onMouseLeave={() => {
          if (isTouchPrimary()) return;
          hide();
        }}
        onFocus={(e) => {
          if (isTouchPrimary()) return;
          show(e);
        }}
        onBlur={() => {
          if (isTouchPrimary()) return;
          hide();
        }}
        onClick={(e) => {
          if (!isTouchPrimary() || !needsTip) return;
          e.preventDefault();
          e.stopPropagation();
          toggleTip(e);
        }}
        tabIndex={needsTip ? 0 : undefined}
        role={needsTip ? "button" : undefined}
        aria-expanded={needsTip ? Boolean(tip) : undefined}
      >
        {truncated}
      </Tag>
      {tip &&
        createPortal(
          <div
            ref={tipRef}
            className={`bme-trunc-hover-tip bme-trunc-hover-tip--${tip.placement}`}
            style={{ left: tip.left, top: tip.top }}
            role="tooltip"
          >
            {tip.text}
          </div>,
          document.body,
        )}
    </>
  );
}
