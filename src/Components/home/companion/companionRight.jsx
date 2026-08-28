// src/components/CompanionRight.jsx
import React, { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { gsap } from "gsap";
import "./companionRight.css";
import Slider from "react-slick";
import arrowLeft from "../../../assets/arrowLeft.svg";
import arrowRight from "../../../assets/arrowRight.svg";

// Memoized image component for better performance
const LazyImage = React.memo(({ img, slideIdx, index, onImageClick }) => {
  const [error, setError] = React.useState(false);

  const handleClick = (e) => {
    e.stopPropagation();
    onImageClick(e, img.src);
  };

  if (error) {
    return (
      <img
        src="/placeholder.jpg"
        alt={`Slide ${slideIdx + 1} Img ${index + 1}`}
        onClick={handleClick}
        loading="lazy"
      />
    );
  }

  return (
    <img
      src={img.src}
      alt={`Slide ${slideIdx + 1} Img ${index + 1}`}
      onClick={handleClick}
      loading="lazy"
      decoding="async"
      onError={(e) => {
        setError(true);
        e.target.src = "/placeholder.jpg";
      }}
      style={{ cursor: 'pointer' }}
    />
  );
});

LazyImage.displayName = 'LazyImage';

export default function CompanionRight() {
  const sliderRef = useRef(null);
  const [images, setImages] = useState([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState(new Set([0])); // Track loaded slides

  // ---------- DIALOG STATE (inside the same component) ----------
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedImg, setSelectedImg] = useState("");

  const openDialog = useCallback((src) => {
    setSelectedImg(src);
    setDialogOpen(true);
  }, []);

  const closeDialog = useCallback(() => setDialogOpen(false), []);

  // ---------- IMPORT IMAGES (LAZY LOADING) ----------
  useEffect(() => {
    const importImages = async () => {
      // Change eager to false for lazy loading
      const imageModules = import.meta.glob(
        "../../../assets/60 landing page images-20251023T110045Z-1-001/60 landing page images/60 landing page images/img*.{png,jpg,jpeg,svg}",
        { eager: false } // Changed from true to false for lazy loading
      );
      
      // Load images in batches to prevent blocking
      const imagePaths = Object.keys(imageModules);
      const batchSize = 10;
      const imported = [];

      for (let i = 0; i < imagePaths.length; i += batchSize) {
        const batch = imagePaths.slice(i, i + batchSize);
        const batchPromises = batch.map(async (path, idx) => {
          try {
            const module = await imageModules[path]();
            return {
              id: i + idx + 1,
              src: module.default,
            };
          } catch (error) {
            console.error(`Error loading image ${path}:`, error);
            return null;
          }
        });

        const batchResults = await Promise.all(batchPromises);
        imported.push(...batchResults.filter(img => img !== null));
        
        // Update state incrementally to show progress
        setImages([...imported]);
        
        // Small delay to prevent blocking the main thread
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    };
    importImages();
  }, []);

  const handleNext = useCallback(() => {
    if (sliderRef.current) {
      sliderRef.current.slickNext();
    }
  }, []);

  const handlePrev = useCallback(() => {
    if (sliderRef.current) {
      sliderRef.current.slickPrev();
    }
  }, []);

  // ---------- SLIDER SETTINGS (MEMOIZED) ----------
  const settings = useMemo(() => ({
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: 3000,
    arrows: false,
    lazyLoad: 'ondemand', // Enable lazy loading
    customPaging: () => <div className="custom-dot" />,
    beforeChange: (oldIndex, newIndex) => {
      setCurrentSlide(newIndex);
      // Preload adjacent slides
      setLoadedSlides(prev => {
        const newSet = new Set(prev);
        newSet.add(newIndex);
        // Preload next slide
        if (newIndex + 1 < 10) newSet.add(newIndex + 1);
        // Preload previous slide
        if (newIndex - 1 >= 0) newSet.add(newIndex - 1);
        return newSet;
      });
    },
    appendDots: (dots) => (
      <div
        className="custom-dots-container2"
        style={{
          gap: "5px",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <button onClick={handlePrev} className="customArrow">
          <img src={arrowLeft} alt="Prev" />
        </button>
        {dots}
        <button onClick={handleNext} className="customArrowRight gigigigig">
          <img src={arrowRight} alt="Next" />
        </button>
      </div>
    ),
  }), [handleNext, handlePrev]);

  // ---------- BUILD SLIDES (2 rows × 3 cols) - MEMOIZED ----------
  const slides = useMemo(() => {
    if (images.length === 0) return [];
    return Array(10)
      .fill(null)
      .map((_, slideIdx) => {
        const start = slideIdx * 6;
        return images.slice(start, start + 6);
      });
  }, [images]);

  const stopPropagation = useCallback((e) => e.stopPropagation(), []);

  // Memoized image click handler
  const handleImageClick = useCallback((e, imgSrc) => {
    e.stopPropagation();
    openDialog(imgSrc);
  }, [openDialog]);

  // Memoized slide component
  const SlideContent = useMemo(() => {
    return slides.map((slideImages, slideIdx) => {
      // Only render if slide is loaded or adjacent to current slide
      const shouldRender = loadedSlides.has(slideIdx) || 
                          loadedSlides.has(slideIdx - 1) || 
                          loadedSlides.has(slideIdx + 1) ||
                          slideIdx === 0;

      if (!shouldRender) {
        return (
          <div className="companionRightImgesSlider" key={slideIdx} style={{ minHeight: '400px' }}>
            {/* Placeholder while not loaded */}
          </div>
        );
      }

      return (
        <div className="companionRightImgesSlider" key={slideIdx}>
          {/* ---- ROW 1 ---- */}
          <div className="companionRightImgBox">
            {slideImages.slice(0, 3).map((img, i) => (
              <LazyImage
                key={i}
                img={img}
                slideIdx={slideIdx}
                index={i}
                onImageClick={handleImageClick}
              />
            ))}
            {/* placeholders */}
            {slideImages.slice(0, 3).length < 3 &&
              Array(3 - slideImages.slice(0, 3).length)
                .fill(null)
                .map((_, i) => (
                  <img
                    key={`ph1-${i}`}
                    src="/placeholder.jpg"
                    alt="placeholder"
                    loading="lazy"
                  />
                ))}
          </div>

          {/* ---- ROW 2 ---- */}
          <div className="companionRightImgBox">
            {slideImages.slice(3, 6).map((img, i) => (
              <LazyImage
                key={i + 3}
                img={img}
                slideIdx={slideIdx}
                index={i + 3}
                onImageClick={handleImageClick}
              />
            ))}
            {/* placeholders */}
            {slideImages.slice(3, 6).length < 3 &&
              Array(3 - slideImages.slice(3, 6).length)
                .fill(null)
                .map((_, i) => (
                  <img
                    key={`ph2-${i}`}
                    src="/placeholder.jpg"
                    alt="placeholder"
                    loading="lazy"
                  />
                ))}
          </div>
        </div>
      );
    });
  }, [slides, loadedSlides, handleImageClick]);

  return (
    <>
      {/* ------------------- SLIDER ------------------- */}
      <div
        className="companionRightMain"
        onMouseDown={stopPropagation}
        onTouchStart={stopPropagation}
      >
        <Slider ref={sliderRef} {...settings} style={{ padding: "20px 0" }}>
          {SlideContent}
        </Slider>
      </div>

      {/* ------------------- FULL-SCREEN DIALOG (inline) ------------------- */}
      {dialogOpen && selectedImg && (
        <div className="slider-dialog-outer" onClick={closeDialog}>
          <div
            className="slider-dialog-container slider-dialog-container-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="slider-image-container slider-image-container-full">
              <img
                src={selectedImg}
                alt="Full-screen slide"
                className="slider-dialog-image"
              />
            </div>

            {/* Close button */}
            <span className="slider-close-button" onClick={closeDialog}>
              ×
            </span>
          </div>
        </div>
      )}

   
    </>
  );
}