import React, { useState, useRef, useMemo, useCallback, lazy, Suspense } from "react";
import Slider from "react-slick";
import "./homeHeaderAnimation.css";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import arrowLeft from "../../../assets/arrowLeft.svg";
import arrowRight from "../../../assets/arrowRight.svg";

// Lazy load components to improve initial load time
const CourseHome = lazy(() => import("../coursesHome/coursesHomeMain"));
const DeviceLibraryMain = lazy(() => import("../deviceLibrary/deviceLibraryMain"));
const MasterMain = lazy(() => import("../master/master"));
const CompanionMain = lazy(() => import("../companion/companion"));

// Loading fallback component
const SlideLoader = () => (
  <div style={{ 
    display: 'flex', 
    justifyContent: 'center', 
    alignItems: 'center', 
    minHeight: '400px',
    width: '100%'
  }}>
    <div></div>
  </div>
);

export default function HomeHeaderAnimation() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState(new Set([0])); // Track which slides have been loaded
  const sliderRef = useRef(null); // Reference for the slider

  // Slick settings - memoized to prevent recreation
  const settings = useMemo(() => ({
    infinite: true,
    speed: 1500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: false,
    autoplaySpeed: 5000,
    dots: false, // Disable the default dots
    arrows: false,
    lazyLoad: 'ondemand', // Enable lazy loading for slides
    beforeChange: (oldIndex, newIndex) => {
      setCurrentIndex(newIndex);
      // Mark the new slide as loaded
      setLoadedSlides(prev => new Set([...prev, newIndex]));
    },
  }), []);

  const handleDotClick = useCallback((index) => {
    if (sliderRef.current) {
      sliderRef.current.slickGoTo(index); // Go to the clicked index
      setLoadedSlides(prev => new Set([...prev, index]));
    }
  }, []);

  const handleNext = useCallback(() => {
    if (sliderRef.current) {
      sliderRef.current.slickNext(); // Go to the next slide
    }
  }, []);

  const handlePrev = useCallback(() => {
    if (sliderRef.current) {
      sliderRef.current.slickPrev(); // Go to the previous slide
    }
  }, []);

  // Memoize custom dots to prevent recreation
  const customDots = useMemo(() => {
    const dots = [];
    for (let i = 0; i < 4; i++) {
      dots.push(
        <div
          key={i}
          className={`home-header-custom-dot ${currentIndex === i ? "active" : ""}`}
          onClick={() => handleDotClick(i)}
        />
      );
    }
    return dots;
  }, [currentIndex, handleDotClick]);

  // Render slide content only if it's been loaded or is currently visible
  const renderSlide = useCallback((index, Component) => {
    if (!loadedSlides.has(index)) {
      return <div style={{ minHeight: '400px', width: '100%' }} />;
    }
    return (
      <Suspense fallback={<SlideLoader />}>
        <Component />
      </Suspense>
    );
  }, [loadedSlides]);

  return (
    <div className="home-header-slider-container">
      <Slider ref={sliderRef} {...settings}>
        <div>
          {renderSlide(0, CourseHome)}
        </div>
        <div>
          {renderSlide(1, DeviceLibraryMain)}
        </div>
        <div>
          {renderSlide(2, MasterMain)}
        </div>
        <div>
          {renderSlide(3, CompanionMain)}
        </div>
      </Slider>
      <div className="home-header-custom-dots-container">
        <button onClick={handlePrev}>
          <img className="skipopen" src={arrowLeft} alt="Previous" />
        </button>
        {customDots}
        <button onClick={handleNext}>
          <img className="skipopen" src={arrowRight} alt="Next" />
        </button>
      </div>
    </div>
  );
}
