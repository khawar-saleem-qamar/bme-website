import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaPlus, FaChevronLeft, FaChevronRight, FaTimes } from "react-icons/fa";
import "./CommunityImageGallery.css";

/**
 * Multi-image community grid:
 * - 1 image: plain image (no slider control)
 * - 2–4 images: show all + open-slider control
 * - 5+ images: show first 4, last cell is +N open-slider control
 * Modal slider lists every image (ported to body so parents can't clip it).
 */
export default function CommunityImageGallery({
  images = [],
  className = "",
  compact = false,
  /** Open the multi-image slider immediately (activity / deep-link). */
  startOpen = false,
  /** Only render the slider modal (no inline grid). */
  sliderOnly = false,
  /** Called when the slider modal closes. */
  onClose,
}) {
  const list = Array.isArray(images) ? images.filter(Boolean) : [];
  const [sliderOpen, setSliderOpen] = useState(
    () => Boolean(startOpen) && list.length >= 2,
  );
  const [slideIndex, setSlideIndex] = useState(0);
  const thumbsRef = useRef(null);
  const activeThumbRef = useRef(null);

  useEffect(() => {
    if (startOpen && list.length >= 2) {
      setSliderOpen(true);
      setSlideIndex(0);
    }
  }, [startOpen, list.length]);

  const closeSlider = () => {
    setSliderOpen(false);
    if (typeof onClose === "function") onClose();
  };

  useEffect(() => {
    if (!sliderOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") closeSlider();
      if (e.key === "ArrowRight") {
        setSlideIndex((i) => (i + 1) % list.length);
      }
      if (e.key === "ArrowLeft") {
        setSlideIndex((i) => (i - 1 + list.length) % list.length);
      }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev || "";
    };
  }, [sliderOpen, list.length]);

  // Keep active thumbnail centered in the strip
  useEffect(() => {
    if (!sliderOpen || !activeThumbRef.current) return;
    activeThumbRef.current.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [sliderOpen, slideIndex]);

  if (list.length === 0) return null;

  const openSlider = (startIndex = 0) => {
    if (list.length < 2) return;
    setSlideIndex(Math.max(0, Math.min(startIndex, list.length - 1)));
    setSliderOpen(true);
  };

  const goPrev = () =>
    setSlideIndex((i) => (i - 1 + list.length) % list.length);
  const goNext = () => setSlideIndex((i) => (i + 1) % list.length);

  const countClass =
    list.length === 1
      ? "cig-count-1"
      : list.length === 2
        ? "cig-count-2"
        : list.length === 3
          ? "cig-count-3"
          : list.length === 4
            ? "cig-count-4"
            : "cig-count-many";

  const cells =
    list.length > 4
      ? list.slice(0, 3).map((src, index) => ({ src, index, overlay: false }))
      : list.map((src, index) => ({ src, index, overlay: false }));

  if (list.length > 4) {
    cells.push({
      src: list[3],
      index: 3,
      overlay: true,
      remaining: list.length - 4,
    });
  }

  const modal =
    sliderOpen && list.length >= 2
      ? createPortal(
          <div
            className="cig-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Image slider"
            onClick={closeSlider}
          >
            <div
              className="cig-modal__panel"
              onClick={(e) => e.stopPropagation()}
            >
              <header className="cig-modal__header">
                <p className="cig-modal__title">Photos</p>
                <p className="cig-modal__counter" aria-live="polite">
                  {slideIndex + 1} <span>/</span> {list.length}
                </p>
                <button
                  type="button"
                  className="cig-modal__close"
                  onClick={closeSlider}
                  aria-label="Close"
                >
                  <FaTimes />
                </button>
              </header>

              <div className="cig-modal__viewer">
                <button
                  type="button"
                  className="cig-modal__nav cig-modal__nav--prev"
                  onClick={goPrev}
                  aria-label="Previous image"
                >
                  <FaChevronLeft />
                </button>

                <div className="cig-modal__stage">
                  <img
                    className="cig-modal__image"
                    src={list[slideIndex]}
                    alt={`Slide ${slideIndex + 1} of ${list.length}`}
                  />
                </div>

                <button
                  type="button"
                  className="cig-modal__nav cig-modal__nav--next"
                  onClick={goNext}
                  aria-label="Next image"
                >
                  <FaChevronRight />
                </button>
              </div>

              <div className="cig-modal__thumbs" ref={thumbsRef}>
                <div className="cig-modal__thumbs-inner" role="list">
                  {list.map((src, index) => (
                    <button
                      key={`thumb-${src}-${index}`}
                      ref={index === slideIndex ? activeThumbRef : null}
                      type="button"
                      className={`cig-modal__thumb${
                        index === slideIndex ? " is-active" : ""
                      }`}
                      onClick={() => setSlideIndex(index)}
                      aria-label={`Go to image ${index + 1}`}
                      aria-current={index === slideIndex ? "true" : undefined}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  if (sliderOnly) {
    return <>{modal}</>;
  }

  return (
    <>
      <div
        className={`community-image-gallery ${countClass} ${compact ? "is-compact" : ""} ${className}`.trim()}
      >
        {list.length === 1 ? (
          <div className="cig-single">
            <img src={list[0]} alt="Post" loading="lazy" />
          </div>
        ) : (
          <div className={`cig-grid ${countClass}`}>
            {cells.map((cell) => (
              <button
                key={`${cell.src}-${cell.index}`}
                type="button"
                className={`cig-cell${cell.overlay ? " cig-cell--more" : ""}`}
                onClick={() => openSlider(cell.index)}
                aria-label={
                  cell.overlay
                    ? `View all ${list.length} images`
                    : `Open image ${cell.index + 1} in slider`
                }
              >
                <img src={cell.src} alt={`Image ${cell.index + 1}`} loading="lazy" />
                {cell.overlay && (
                  <span className="cig-more-overlay">
                    <FaPlus aria-hidden />
                    <span>
                      {cell.remaining > 0 ? `+${cell.remaining}` : "View"}
                    </span>
                  </span>
                )}
              </button>
            ))}

            {list.length >= 2 && list.length <= 4 && (
              <button
                type="button"
                className="cig-open-slider"
                onClick={() => openSlider(0)}
                aria-label="Open image slider"
                title="View in slider"
              >
                <FaPlus />
                <span>View all</span>
              </button>
            )}
          </div>
        )}
      </div>
      {modal}
    </>
  );
}
