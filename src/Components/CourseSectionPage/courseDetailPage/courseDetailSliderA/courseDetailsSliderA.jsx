import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import "./courseDetailsSliderA.css";
import arrowLeft from "../../../../assets/sliderArrowLeft.svg";
import arrowRight from "../../../../assets/sliderArrowRight.svg";
import { isTasteDeviceImageUnlocked } from "../../../../utils/tasteSystem";
import { TasteLockBadge } from "../../../TasteLock/TasteLockBadge";
import "../../../TasteLock/tasteLock.css";
import BlurUpImage from "../../../../customComponents/BlurUpImage/BlurUpImage";

const PLACEHOLDER_SLIDE_COUNT = 5;
const AUTOPLAY_MS = 3500;

function preloadImage(src) {
  if (!src || typeof src !== "string") return;
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
  } catch {
    /* ignore */
  }
}

export default function CourseDetailsSliderA({
  sliderImages = [],
  thumbnailImages = [],
  loading,
  onImageClick,
  tasteLockImages = false,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const intervalRef = useRef(null);

  const slides = useMemo(
    () => (Array.isArray(sliderImages) ? sliderImages.filter(Boolean) : []),
    [sliderImages],
  );
  const slidesKey = useMemo(() => slides.join("\0"), [slides]);

  const showPlaceholders = Boolean(loading) && slides.length === 0;
  const slideCount = showPlaceholders ? PLACEHOLDER_SLIDE_COUNT : slides.length;
  const useThumbnails =
    thumbnailImages.length > 0 && thumbnailImages.length === slides.length;

  const stopAutoSlide = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startAutoSlide = useCallback(() => {
    stopAutoSlide();
    if (slides.length <= 1) return;
    intervalRef.current = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, AUTOPLAY_MS);
  }, [slides.length, stopAutoSlide]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [slidesKey]);

  useEffect(() => {
    startAutoSlide();
    return () => stopAutoSlide();
  }, [startAutoSlide, stopAutoSlide, slidesKey]);

  // Warm active + neighbours so autoplay does not land on an unloaded slide.
  useEffect(() => {
    if (!slides.length) return;
    const nearbyOffsets = [0, 1, 2, -1, -2];
    nearbyOffsets.forEach((offset) => {
      const i = (currentIndex + offset + slides.length) % slides.length;
      preloadImage(slides[i]);
      if (useThumbnails) preloadImage(thumbnailImages[i]);
    });
  }, [currentIndex, slides, thumbnailImages, useThumbnails]);

  const handleMouseEnter = () => stopAutoSlide();
  const handleMouseLeave = () => startAutoSlide();

  const handleNext = () => {
    if (slideCount === 0) return;
    setCurrentIndex((prev) => (prev + 1) % slideCount);
    startAutoSlide();
  };

  const handlePrev = () => {
    if (slideCount === 0) return;
    setCurrentIndex((prev) => (prev === 0 ? slideCount - 1 : prev - 1));
    startAutoSlide();
  };

  const isNearbyIndex = (index) => {
    if (slideCount <= 1) return index === currentIndex;
    const dist = Math.min(
      Math.abs(index - currentIndex),
      slideCount - Math.abs(index - currentIndex),
    );
    return dist <= 2;
  };

  const renderSlide = (url, index) => {
    const isActive = index === currentIndex;
    const isPrev = index === (currentIndex - 1 + slideCount) % slideCount;
    const isNext = index === (currentIndex + 1) % slideCount;
    const isMorePrev =
      slideCount >= 5 &&
      index === (currentIndex - 2 + slideCount) % slideCount;
    const isMoreNext =
      slideCount >= 5 && index === (currentIndex + 2) % slideCount;
    const nearby = isNearbyIndex(index);
    const imageLocked =
      Boolean(url) &&
      tasteLockImages &&
      !isTasteDeviceImageUnlocked(index, slides.length);

    return (
      <div
        key={url ? `${url}-${index}` : `placeholder-${index}`}
        className={`slide ${isActive ? "active" : ""} 
          ${isPrev ? "prev" : ""} 
          ${isNext ? "next" : ""} 
          ${isMorePrev ? "morePrev" : ""} 
          ${isMoreNext ? "moreNext" : ""}`}
      >
        <div
          className={`image-container${imageLocked ? " taste-img-locked" : ""}`}
          onClick={() => {
            if (imageLocked || !url || typeof onImageClick !== "function") {
              return;
            }
            onImageClick(url);
          }}
          style={{ cursor: imageLocked ? "not-allowed" : url ? "pointer" : "default" }}
        >
          {imageLocked && <TasteLockBadge label="Locked" />}
          {url ? (
            <BlurUpImage
              src={url}
              alt={`Slide ${index + 1}`}
              className="blur-up-image--intro-slide blur-up-image--intro-slide-main"
              objectFit="fill"
              loading={nearby ? "eager" : "lazy"}
              fetchPriority={
                isActive ? "high" : nearby ? "low" : undefined
              }
            />
          ) : (
            <div
              className="intro-carousel-shimmer shimmer-placeholderSlider"
              aria-hidden="true"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="courseDetailsSliderMain"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {!loading && slides.length === 0 ? (
        <div className="noImages">No images available</div>
      ) : (
        <div className="courseDetailsSliderA">
          <div className="courseSliderArrow">
            <img
              src={arrowLeft}
              alt="Previous"
              className="skipopen"
              onClick={handlePrev}
            />
          </div>
          <div className="courseDetailsSliderAComp">
            <section id="slider">
              {showPlaceholders
                ? Array.from({ length: PLACEHOLDER_SLIDE_COUNT }, (_, index) =>
                    renderSlide(null, index),
                  )
                : slides.map((url, index) => renderSlide(url, index))}
            </section>
          </div>
          <div className="courseSliderArrow">
            <img
              className="skipopen"
              src={arrowRight}
              alt="Next"
              onClick={handleNext}
            />
          </div>
        </div>
      )}
    </div>
  );
}
