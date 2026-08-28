import { useEffect, useRef, useState, useCallback } from "react";
import { gsap } from "gsap";
import PropTypes from "prop-types";
import "./courseDetailsDesignCSlider.css";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../../firebase";

export default function CourseDetailsDesignCSlider({
  images = [],
  loading,
  onImageClick,
  device,
  deviceId,
  courseId,
  chapterId,
  deviceTopic,
}) {
  const sliderRef = useRef(null);
  const containerRef = useRef(null);
  const autoAnimation = useRef(null);
  const scrollTimeout = useRef(null);
  const touchStartY = useRef(null);
  const touchCurrentY = useRef(null);
  const isScrolling = useRef(false);
  const animationFrame = useRef(null);
  const [fetchedImages, setFetchedImages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadedImages, setLoadedImages] = useState({});
  const [isAutoScrollPaused, setIsAutoScrollPaused] = useState(false);
  const isAutoScrollPausedRef = useRef(isAutoScrollPaused);

  // Sync state to ref
  useEffect(() => {
    isAutoScrollPausedRef.current = isAutoScrollPaused;
  }, [isAutoScrollPaused]);

  // Fetch images (unchanged)
  useEffect(() => {
    const fetchImages = async () => {
      setIsLoading(true);
      try {
        if (device && deviceId && deviceTopic) {
          const deviceDocRef = doc(firestore, "products", deviceId);
          const deviceDoc = await getDoc(deviceDocRef);
          if (deviceDoc.exists()) {
            const deviceData = deviceDoc.data();
            const topicImages = deviceData.images || [];
            setFetchedImages(
              topicImages
                .filter((item) => item.image && isValidURL(item.image))
                .map((item) => ({
                  image: item.image,
                  lowQualityImage: item.lowQualityImage || item.image || "https://via.placeholder.com/150",
                  description: item.description || "",
                }))
            );
          } else {
            console.error("No such device document!");
            setFetchedImages([]);
          }
        } else if (courseId && chapterId) {
          const chapterRef = doc(
            firestore,
            "courses",
            courseId,
            "chapters",
            chapterId
          );
          const chapterSnap = await getDoc(chapterRef);
          if (chapterSnap.exists()) {
            const topicImages = chapterSnap.data().topicImages || [];
            setFetchedImages(
              topicImages
                .filter((item) => item.image && isValidURL(item.image))
                .map((item) => ({
                  image: item.image,
                  lowQualityImage: item.lowQualityImage || item.image || "https://via.placeholder.com/150",
                  description: item.description || "",
                }))
            );
          } else {
            console.error("No such chapter document!");
            setFetchedImages([]);
          }
        } else {
          console.error("Missing courseId or chapterId for course fetch");
          setFetchedImages([]);
        }
      } catch (error) {
        console.error("Error fetching images:", error);
        setFetchedImages([]);
      } finally {
        setIsLoading(false);
      }
    };
    const isValidURL = (url) => {
      try {
        new URL(url);
        return true;
      } catch {
        return false;
      }
    };
    if (images.length > 0) {
      setFetchedImages(
        images.map((item) => ({
          image: item.image,
          lowQualityImage: item.lowQualityImage || item.image || "https://via.placeholder.com/150",
          description: item.description || "",
        }))
      );
    } else {
      fetchImages();
    }
  }, [images, device, deviceId, courseId, chapterId, deviceTopic]);

  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 768px)").matches
      : false,
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 768px)");
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  const handleImageLoad = useCallback((imageSrc) => {
    setLoadedImages((prev) => ({ ...prev, [imageSrc]: true }));
  }, []);

  const startAnimation = useCallback((fromY) => {
    if (isMobileViewport) return;
    if (autoAnimation.current) autoAnimation.current.kill();

    const imagesElements = sliderRef.current?.children;
    if (!imagesElements || imagesElements.length === 0) return;

    const imageHeight = imagesElements[0].offsetHeight + 10 || 300;
    const singleSetHeight = imageHeight * fetchedImages.length;

    const targetY = fromY - singleSetHeight;
    const distance = Math.abs(targetY - fromY);
    const duration = (distance / (imageHeight * fetchedImages.length)) * (fetchedImages.length * 6);

    autoAnimation.current = gsap.to(sliderRef.current, {
      y: targetY,
      duration,
      ease: "none",
      repeat: -1,
      onRepeat: () => {
        const currentY = gsap.getProperty(sliderRef.current, "y");
        gsap.set(sliderRef.current, { y: currentY + singleSetHeight });
      },
      onStart: () => {
        if (sliderRef.current) sliderRef.current.style.willChange = "transform";
      },
    });
  }, [fetchedImages, isMobileViewport]);

  // GSAP animation and interaction — desktop / tablet only.
  // Mobile renders a static image list (no auto-scroll overlay on text).
  useEffect(() => {
    if (isMobileViewport) {
      if (autoAnimation.current) autoAnimation.current.kill();
      if (sliderRef.current) {
        gsap.set(sliderRef.current, { clearProps: "transform,y" });
        sliderRef.current.style.willChange = "auto";
      }
      return undefined;
    }

    if (!sliderRef.current || fetchedImages.length === 0) return;
    const imagesElements = sliderRef.current.children;
    const imageHeight = imagesElements[0]?.offsetHeight + 10 || 300;
    const singleSetHeight = imageHeight * fetchedImages.length;

    // Initialize at middle
    gsap.set(sliderRef.current, { y: -singleSetHeight });
    startAnimation(-singleSetHeight);

    // Wheel handler
    const handleWheel = (e) => {
      e.preventDefault();
      if (!isScrolling.current) {
        isScrolling.current = true;
        if (autoAnimation.current) autoAnimation.current.pause();
      }
      const delta = e.deltaY * 0.5;
      if (animationFrame.current) cancelAnimationFrame(animationFrame.current);
      animationFrame.current = requestAnimationFrame(() => {
        let currentY = gsap.getProperty(sliderRef.current, "y");
        let newY = currentY - delta;
        if (newY > 0) {
          newY = newY - singleSetHeight;
        } else if (newY < -2 * singleSetHeight) {
          newY = newY + singleSetHeight;
        }
        gsap.set(sliderRef.current, { y: newY, force3D: true });
      });
      clearTimeout(scrollTimeout.current);
      scrollTimeout.current = setTimeout(() => {
        isScrolling.current = false;
        if (!isAutoScrollPausedRef.current && !isScrolling.current) {
          const currentY = gsap.getProperty(sliderRef.current, "y");
          startAnimation(currentY);
        }
      }, 150);
    };

    // Touch handlers
    const handleTouchStart = (e) => {
      if (autoAnimation.current) autoAnimation.current.pause();
      isScrolling.current = true;
      touchStartY.current = e.touches[0].clientY;
      touchCurrentY.current = gsap.getProperty(sliderRef.current, "y");
    };
    const handleTouchMove = (e) => {
      if (touchStartY.current === null) return;
      e.preventDefault();
      if (animationFrame.current) cancelAnimationFrame(animationFrame.current);
      animationFrame.current = requestAnimationFrame(() => {
        const touchY = e.touches[0].clientY;
        const deltaY = touchStartY.current - touchY;
        let newY = touchCurrentY.current - deltaY;
        if (newY > 0) {
          newY = newY - singleSetHeight;
          touchCurrentY.current = newY;
          touchStartY.current = touchY;
        } else if (newY < -2 * singleSetHeight) {
          newY = newY + singleSetHeight;
          touchCurrentY.current = newY;
          touchStartY.current = touchY;
        } else {
          touchCurrentY.current = newY;
          touchStartY.current = touchY;
        }
        gsap.set(sliderRef.current, { y: newY, force3D: true });
      });
    };
    const handleTouchEnd = () => {
      touchStartY.current = null;
      touchCurrentY.current = null;
      clearTimeout(scrollTimeout.current);
      scrollTimeout.current = setTimeout(() => {
        isScrolling.current = false;
        if (!isAutoScrollPausedRef.current && !isScrolling.current) {
          const currentY = gsap.getProperty(sliderRef.current, "y");
          startAnimation(currentY);
        }
      }, 150);
    };

    const handleMouseEnter = () => {
      if (autoAnimation.current && !isAutoScrollPausedRef.current) {
        autoAnimation.current.pause();
      }
    };

    const handleMouseLeave = () => {
      if (!isAutoScrollPausedRef.current) {
        const currentY = gsap.getProperty(sliderRef.current, "y");
        startAnimation(currentY);
      }
    };

    const container = containerRef.current;
    container.addEventListener("wheel", handleWheel, { passive: false });
    container.addEventListener("touchstart", handleTouchStart, { passive: true });
    container.addEventListener("touchmove", handleTouchMove, { passive: false });
    container.addEventListener("touchend", handleTouchEnd, { passive: true });
    container.addEventListener("mouseenter", handleMouseEnter);
    container.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      container.removeEventListener("wheel", handleWheel);
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleTouchEnd);
      container.removeEventListener("mouseenter", handleMouseEnter);
      container.removeEventListener("mouseleave", handleMouseLeave);
      if (autoAnimation.current) autoAnimation.current.kill();
      if (animationFrame.current) cancelAnimationFrame(animationFrame.current);
      if (sliderRef.current) sliderRef.current.style.willChange = "auto";
      clearTimeout(scrollTimeout.current);
    };
  }, [fetchedImages, startAnimation, isMobileViewport]);

  const toggleAutoScroll = useCallback(() => {
    if (isMobileViewport) return;
    const newPausedState = !isAutoScrollPaused;
    setIsAutoScrollPaused(newPausedState);

    if (newPausedState) {
      // PAUSE: Freeze at current position (like mouse enter)
      if (autoAnimation.current) {
        autoAnimation.current.pause();
      }
    } else {
      // RESUME: Restart from current position (like mouse leave)
      if (autoAnimation.current) {
        autoAnimation.current.kill();
      }
      const currentY = gsap.getProperty(sliderRef.current, "y");
      startAnimation(currentY);
    }
  }, [isAutoScrollPaused, startAnimation, isMobileViewport]);

  if (isLoading || loading) {
    return <div className="courseDetailsDesignCSliderMain"></div>;
  }

  if (fetchedImages.length === 0) {
    return <div className="courseDetailsDesignCSliderMain"></div>;
  }

  const imagesToRender = isMobileViewport
    ? fetchedImages
    : [...fetchedImages, ...fetchedImages, ...fetchedImages];

  return (
    <div
      className={`courseDetailsDesignCSliderMain${isMobileViewport ? " courseDetailsDesignCSliderMain--static" : ""}`}
      ref={containerRef}
    >
      <div className={`sliderWrapper${isMobileViewport ? " sliderWrapper--static" : ""}`}>
        <div
          className={`courseDetailsDesignCSlider${isMobileViewport ? " courseDetailsDesignCSlider--static" : ""}`}
          ref={sliderRef}
        >
          {imagesToRender.map((item, index) => {
            const isLoaded = loadedImages[item.image];
            return (
              <div
                key={isMobileViewport ? item.image || index : index}
                className="image-wrapper"
                onClick={() => onImageClick(item.image, item.description)}
                style={{ cursor: "pointer", userSelect: "none", position: "relative" }}
              >
                <div className="image-border">
                  {!isLoaded && (
                    <img
                      src={item.lowQualityImage}
                      alt={`Low quality slide ${index + 1}`}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        filter: "blur(10px)",
                        zIndex: 0,
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  )}
                  <img
                    src={item.image}
                    alt={`Slide ${index + 1}`}
                    style={{
                      opacity: isLoaded ? 1 : 0,
                      transition: "opacity 0.3s",
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                    onLoad={() => handleImageLoad(item.image)}
                  />
                </div>
              </div>
            );
          })}
        </div>
        {!isMobileViewport && (
          <button
            onClick={toggleAutoScroll}
            className="scroll-toggle-btn scroll-toggle-btn--designC"
            type="button"
            style={{
              background: isAutoScrollPaused ? "#00944aff" : "#ff4444",
            }}
            title={
              isAutoScrollPaused ? "Start Scrolling" : "Stop auto-scrolling"
            }
          >
            {isAutoScrollPaused ? "Start Scrolling" : "Stop Scrolling"}
          </button>
        )}
      </div>
    </div>
  );
}

CourseDetailsDesignCSlider.propTypes = {
  images: PropTypes.arrayOf(
    PropTypes.shape({
      image: PropTypes.string.isRequired,
      description: PropTypes.string,
    })
  ),
  loading: PropTypes.bool,
  onImageClick: PropTypes.func,
  device: PropTypes.string,
  deviceId: PropTypes.string,
  courseId: PropTypes.string,
  chapterId: PropTypes.string,
  deviceTopic: PropTypes.string,
};

CourseDetailsDesignCSlider.defaultProps = {
  images: [],
  loading: false,
  onImageClick: () => {},
  device: "",
  deviceId: "",
  courseId: "",
  chapterId: "",
  deviceTopic: "",
};
