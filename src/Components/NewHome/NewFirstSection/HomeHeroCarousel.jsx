import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BlurUpImage from "../../../customComponents/BlurUpImage/BlurUpImage";
import {
  HOME_HERO_CAROUSEL_IMAGES,
  HOME_HERO_FIRST_SLIDE_ASPECT,
} from "../../../data/homeHeroCarouselImages";
import firstHeroImage from "../newHomeImg/newDashboard.png";

const AUTOPLAY_MS = 5000;

function preloadSrc(src) {
  if (!src) return;
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = typeof src === "string" ? src : String(src);
  } catch {
    /* ignore */
  }
}

const HomeHeroCarousel = ({ className = "" }) => {
  const slides = useMemo(
    () => [firstHeroImage, ...HOME_HERO_CAROUSEL_IMAGES],
    [],
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [mountedIndexes, setMountedIndexes] = useState(
    () => new Set([0, 1, 2]),
  );
  const timerRef = useRef(null);

  const goTo = useCallback(
    (index) => {
      const next = (index + slides.length) % slides.length;
      setActiveIndex(next);
    },
    [slides.length],
  );

  const goNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const goPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  useEffect(() => {
    const nearby = [
      activeIndex,
      (activeIndex + 1) % slides.length,
      (activeIndex + 2) % slides.length,
      (activeIndex - 1 + slides.length) % slides.length,
    ];
    setMountedIndexes((prev) => {
      const next = new Set(prev);
      nearby.forEach((i) => next.add(i));
      return next;
    });
    nearby.forEach((i) => preloadSrc(slides[i]));
  }, [activeIndex, slides]);

  useEffect(() => {
    [0, 1, 2].forEach((i) => preloadSrc(slides[i]));
  }, [slides]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }

    timerRef.current = window.setInterval(goNext, AUTOPLAY_MS);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [goNext]);

  const resetAutoplay = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timerRef.current = window.setInterval(goNext, AUTOPLAY_MS);
  }, [goNext]);

  const handlePrev = () => {
    goPrev();
    resetAutoplay();
  };

  const handleNext = () => {
    goNext();
    resetAutoplay();
  };

  const handleDotClick = (index) => {
    goTo(index);
    resetAutoplay();
  };

  return (
    <div
      className={`new-first__carousel ${className}`.trim()}
      aria-live="polite"
    >
      <div className="new-first__carousel-frame">
        <button
          type="button"
          className="new-first__carousel-arrow new-first__carousel-arrow--prev"
          onClick={handlePrev}
          aria-label="Previous platform preview"
        >
          <span aria-hidden="true">&lsaquo;</span>
        </button>

        {/* Fixed large frame (first dashboard aspect) — never shrinks with other slides */}
        <div
          className="new-first__carousel-stage"
          style={{ "--hero-carousel-aspect": HOME_HERO_FIRST_SLIDE_ASPECT }}
        >
          {slides.map((src, index) => {
            if (!mountedIndexes.has(index)) return null;
            const isActive = index === activeIndex;
            return (
              <BlurUpImage
                key={`hero-slide-${index}`}
                src={src}
                alt={
                  index === 0
                    ? "BMEssentia platform dashboard preview"
                    : `BMEssentia platform preview ${index + 1}`
                }
                className={`blur-up-image--carousel${isActive ? " is-active-slide" : ""}`}
                objectFit="fill"
                loading={index < 3 ? "eager" : "lazy"}
                fetchPriority={
                  isActive || index < 2 ? "high" : index < 4 ? "low" : undefined
                }
              />
            );
          })}
        </div>

        <button
          type="button"
          className="new-first__carousel-arrow new-first__carousel-arrow--next"
          onClick={handleNext}
          aria-label="Next platform preview"
        >
          <span aria-hidden="true">&rsaquo;</span>
        </button>
      </div>

      <div
        className="new-first__carousel-dots"
        role="tablist"
        aria-label="Platform preview slides"
      >
        {slides.map((_, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={`hero-dot-${index}`}
              type="button"
              role="tab"
              className={`new-first__carousel-dot${isActive ? " is-active" : ""}`}
              aria-label={`Go to slide ${index + 1}`}
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => handleDotClick(index)}
            />
          );
        })}
      </div>
    </div>
  );
};

export default HomeHeroCarousel;
