import { useRef, useEffect, useCallback, useLayoutEffect } from "react";
import "./CustomScrollArea.css";

const TRACK_PADDING = 20;
const TRACK_HEIGHT_RATIO = 0.5; // use middle 50% of the track height
const THUMB_COLOR = "#ff7505";
const THUMB_HOVER_COLOR = "#e56a04";

/**
 * Wraps scrollable content and replaces the native scrollbar with a custom one
 * (no arrow buttons, track shortened by padding from top/bottom).
 * Use scrollClassName + outerClassName to match your existing stack styles.
 *
 * Optional thumbColor / thumbHoverColor (e.g. var(--secondColor)) — defaults preserve existing orange thumb. Track rail stays invisible.
 */
export default function CustomScrollArea({
  scrollClassName,
  outerClassName,
  children,
  trackPadding = TRACK_PADDING,
  /** Optional ref to the scrollable element (for selection, scroll listeners, etc.) */ 
  scrollContainerRef,
  thumbColor = THUMB_COLOR,
  thumbHoverColor = THUMB_HOVER_COLOR,
}) {
  const scrollRef = useRef(null);
  const trackRef = useRef(null);
  const thumbRef = useRef(null);
  const isDraggingRef = useRef(false);
  const startYRef = useRef(0);
  const startScrollTopRef = useRef(0);

  const updateThumb = useCallback(() => {
    const el = scrollRef.current;
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!el || !track || !thumb) return;

    const { scrollTop, scrollHeight, clientHeight } = el;
    const trackRect = track.getBoundingClientRect();
    const fullTrackHeight = trackRect.height;
    const innerHeight = Math.max(0, fullTrackHeight - trackPadding * 2);
    const effectiveTrackHeight = innerHeight * TRACK_HEIGHT_RATIO;
    const effectiveTopOffset =
      trackPadding + (innerHeight - effectiveTrackHeight) / 2;
    const scrollable = scrollHeight - clientHeight;

    if (scrollable <= 0) {
      thumb.style.opacity = "0";
      thumb.style.pointerEvents = "none";
      track.style.opacity = "0";
      track.style.pointerEvents = "none";
      return;
    }

    thumb.style.opacity = "1";
    thumb.style.pointerEvents = "auto";
    track.style.opacity = "1";
    track.style.pointerEvents = "auto";

    const thumbHeight = Math.max(
      24,
      (clientHeight / scrollHeight) * effectiveTrackHeight,
    );
    const thumbTravel = effectiveTrackHeight - thumbHeight;
    const ratio = scrollTop / scrollable;
    const top = effectiveTopOffset + ratio * thumbTravel;
    thumb.style.height = `${thumbHeight}px`;
    thumb.style.top = `${top}px`;
  }, [trackPadding]);

  useLayoutEffect(() => {
    updateThumb();
  }, [children, updateThumb]);

  /* Deferred update after first paint so scroll works on initial stack load */
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(updateThumb);
    });
    return () => cancelAnimationFrame(id);
  }, [updateThumb]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const onScroll = () => updateThumb();
    el.addEventListener("scroll", onScroll, { passive: true });

    const ro = new ResizeObserver(() => updateThumb());
    ro.observe(el);

    // First-load fix: content may not have height yet (e.g. first stack slide).
    // Re-measure after layout so scrollHeight is correct and scrollbar works.
    let rafId2;
    const rafId1 = requestAnimationFrame(() => {
      rafId2 = requestAnimationFrame(() => {
        updateThumb();
      });
    });
    const timeoutId = setTimeout(updateThumb, 120);

    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
      cancelAnimationFrame(rafId1);
      if (rafId2 !== undefined) cancelAnimationFrame(rafId2);
      clearTimeout(timeoutId);
    };
  }, [updateThumb]);

  useEffect(() => {
    const el = scrollRef.current;
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!el || !track || !thumb) return;

    const onTrackClick = (e) => {
      if (thumb.contains(e.target)) return;
      const trackRect = track.getBoundingClientRect();
      const y = e.clientY - trackRect.top;
      const innerHeight = Math.max(0, trackRect.height - trackPadding * 2);
      const scrollable = el.scrollHeight - el.clientHeight;
      if (scrollable <= 0 || innerHeight <= 0) return;

      const effectiveTrackHeight = innerHeight * TRACK_HEIGHT_RATIO;
      const effectiveTopOffset =
        trackPadding + (innerHeight - effectiveTrackHeight) / 2;

      const clampedY = Math.max(
        effectiveTopOffset,
        Math.min(effectiveTopOffset + effectiveTrackHeight, y),
      );
      const ratio = Math.max(
        0,
        Math.min(1, (clampedY - effectiveTopOffset) / effectiveTrackHeight),
      );
      el.scrollTop = ratio * scrollable;
    };

    const onThumbMouseDown = (e) => {
      e.preventDefault();
      isDraggingRef.current = true;
      startYRef.current = e.clientY;
      startScrollTopRef.current = el.scrollTop;
    };

    const onMouseMove = (e) => {
      if (!isDraggingRef.current) return;
      const dy = e.clientY - startYRef.current;
      const trackRect = track.getBoundingClientRect();
      const innerHeight = Math.max(0, trackRect.height - trackPadding * 2);
      const scrollable = el.scrollHeight - el.clientHeight;
      if (scrollable <= 0 || innerHeight <= 0) return;

      const effectiveTrackHeight = innerHeight * TRACK_HEIGHT_RATIO;
      if (effectiveTrackHeight <= 0) return;

      const scrollDelta = (dy / effectiveTrackHeight) * scrollable;
      const next = startScrollTopRef.current + scrollDelta;
      el.scrollTop = Math.max(0, Math.min(scrollable, next));
      startYRef.current = e.clientY;
      startScrollTopRef.current = el.scrollTop;
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
    };

    track.addEventListener("click", onTrackClick);
    thumb.addEventListener("mousedown", onThumbMouseDown);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);

    return () => {
      track.removeEventListener("click", onTrackClick);
      thumb.removeEventListener("mousedown", onThumbMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  const setScrollNode = useCallback(
    (node) => {
      scrollRef.current = node;
      if (!scrollContainerRef) return;
      if (typeof scrollContainerRef === "function") scrollContainerRef(node);
      else scrollContainerRef.current = node;
    },
    [scrollContainerRef],
  );

  return (
    <div className={`custom-scroll-outer ${outerClassName || ""}`}>
      <div
        ref={setScrollNode}
        className={`${scrollClassName || ""} custom-scroll-native-hidden`}
      >
        {children}
      </div>
      <div
        ref={trackRef}
        className="custom-scroll-track"
        style={{
          top: `${trackPadding}px`,
          bottom: `${trackPadding}px`,
        }}
        aria-hidden
      >
        <div
          ref={thumbRef}
          className="custom-scroll-thumb"
          style={{
            backgroundColor: thumbColor,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = thumbHoverColor;
          }}
          onMouseLeave={(e) => {
            if (!isDraggingRef.current) e.currentTarget.style.backgroundColor = thumbColor;
          }}
        />
      </div>
    </div>
  );
}
