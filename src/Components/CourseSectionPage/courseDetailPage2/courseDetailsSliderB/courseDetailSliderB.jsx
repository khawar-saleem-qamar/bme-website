import { useState, useEffect, useRef, useCallback } from "react";
import "./courseDetailSliderB.css";
import arrowLeft from "../../../../assets/sliderArrowLeft.svg";
import arrowRight from "../../../../assets/sliderArrowRight.svg";
import gsap from "gsap";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../../firebase";
import {
  isDeviceTasteSessionActive,
  isTasteDeviceImageUnlocked,
} from "../../../../utils/tasteSystem";
import { TasteLockBadge } from "../../../TasteLock/TasteLockBadge";
import "../../../TasteLock/tasteLock.css";
import BlurUpImage from "../../../../customComponents/BlurUpImage/BlurUpImage";

export default function CourseDetailSliderB({
  images = [],
  loading,
  onImageClick,
  device,
  deviceId,
  courseId,
  chapterId,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fetchedImages, setFetchedImages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAutoScrollPaused, setIsAutoScrollPaused] = useState(false);
  const thumbnailRefs = useRef([]);
  const autoSlideInterval = useRef(null); // NEW: Interval ref

  // Fetch images (unchanged)
  useEffect(() => {
    const fetchImages = async () => {
      setIsLoading(true);
      try {
        if (!device && courseId && chapterId && images.length === 0) {
          const chapterRef = doc(firestore, "courses", courseId, "chapters", chapterId);
          const chapterSnap = await getDoc(chapterRef);
          if (chapterSnap.exists()) {
            const data = chapterSnap.data();
            const topicImages = data.topicImages || [];
            const combinedImages = topicImages
              .filter((item) => item.image && isValidURL(item.image))
              .map((item) => ({
                image: item.image,
                lowQualityImage: item.lowQualityImage || item.image || "https://via.placeholder.com/150",
                description: item.description || "",
              }));
            setFetchedImages(combinedImages);
          } else {
            console.error("No such chapter document!");
            setFetchedImages([]);
          }
        } else if (images.length > 0) {
          setFetchedImages(
            images.map((item) => ({
              image: item.image || "https://via.placeholder.com/150",
              lowQualityImage: item.lowQualityImage || item.image || "https://via.placeholder.com/150",
              description: item.description || "",
            }))
          );
        } else {
          console.error("Missing parameters or images for fetch");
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

    fetchImages();
  }, [images, device, deviceId, courseId, chapterId]);

  // Reset currentIndex when images array changes
  useEffect(() => {
    setCurrentIndex(0);
  }, [fetchedImages]);

  // NEW: Start auto-slide interval
  const startAutoSlide = useCallback(() => {
    if (autoSlideInterval.current) {
      clearInterval(autoSlideInterval.current);
    }
    
    if (fetchedImages.length === 0) return;

    autoSlideInterval.current = setInterval(() => {
      const nextIndex = (currentIndex + 1) % fetchedImages.length;
      setCurrentIndex(nextIndex);
      animateThumbnail(nextIndex);
    }, 3000);
  }, [currentIndex, fetchedImages.length]);

  // NEW: Stop auto-slide interval
  const stopAutoSlide = useCallback(() => {
    if (autoSlideInterval.current) {
      clearInterval(autoSlideInterval.current);
      autoSlideInterval.current = null;
    }
  }, []);

  // UPDATED: Auto-slide effect - respects pause state
  useEffect(() => {
    if (fetchedImages.length === 0 || isAutoScrollPaused) {
      stopAutoSlide();
      return;
    }

    startAutoSlide();

    return () => {
      stopAutoSlide();
    };
  }, [fetchedImages.length, isAutoScrollPaused, startAutoSlide, stopAutoSlide]);

  const handleThumbnailClick = (index) => {
    if (index !== currentIndex) {
      setCurrentIndex(index);
      animateThumbnail(index);
    }
  };

  const handleNext = () => {
    const nextIndex =
      fetchedImages.length > 0 ? (currentIndex + 1) % fetchedImages.length : 0;
    setCurrentIndex(nextIndex);
    animateThumbnail(nextIndex);
  };

  const handlePrev = () => {
    const prevIndex =
      fetchedImages.length > 0
        ? (currentIndex - 1 + fetchedImages.length) % fetchedImages.length
        : 0;
    setCurrentIndex(prevIndex);
    animateThumbnail(prevIndex);
  };

  // Animate thumbnail selection
  const animateThumbnail = (index) => {
    thumbnailRefs.current.forEach((thumb, i) => {
      if (i === index) {
        gsap.to(thumb, {
          scale: 1,
          borderColor: "#007bff",
          duration: 0.3,
          ease: "power2.out",
        });
      } else {
        gsap.to(thumb, {
          scale: 1,
          borderColor: "transparent",
          duration: 0.3,
          ease: "power2.out",
        });
      }
    });
  };

  // NEW: Toggle auto-scroll
  const toggleAutoScroll = () => {
    const newPausedState = !isAutoScrollPaused;
    setIsAutoScrollPaused(newPausedState);

    if (!newPausedState) {
      // Resume from current position
      startAutoSlide();
    } else {
      // Stop immediately
      stopAutoSlide();
    }
  };

  // Show loading state or empty state
  if (isLoading || loading) {
    return <div className="courseDetailSliderB"></div>;
  }

  if (fetchedImages.length === 0) {
    return <div className="courseDetailSliderB"></div>;
  }

  const tasteLockDevice = !!device && isDeviceTasteSessionActive();
  const currentLocked =
    tasteLockDevice &&
    !isTasteDeviceImageUnlocked(currentIndex, fetchedImages.length);

  return (
    <div className="courseDetailSliderB">
      {/* Toggle Button - Positioned perfectly */}
      <button
        onClick={toggleAutoScroll}
        className="scroll-toggle-btn"
        type="button"
        style={{
          background: isAutoScrollPaused ? "#00944aff" : "#ff4444",
        }}
        title={isAutoScrollPaused ? "Start Sliding" : "Stop auto-sliding"}
      >
        {isAutoScrollPaused ? "Start Sliding" : "Stop Sliding"}
      </button>

      <div
        className={`courseDetailSliderBOpenedImg${currentLocked ? " taste-img-locked" : ""}`}
      >
        {currentLocked && <TasteLockBadge label="Locked" />}
        <BlurUpImage
          src={fetchedImages[currentIndex].image}
          alt="Selected"
          className="blur-up-image--intro-slide blur-up-image--intro-slide-main"
          objectFit="fill"
          loading="eager"
          onClick={() => {
            if (currentLocked) {
              window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
              return;
            }
            if (typeof onImageClick === "function") {
              onImageClick(
                fetchedImages[currentIndex].image,
                fetchedImages[currentIndex].description
              );
            }
          }}
        />
      </div>
      
      <div className="courseDetailsSliderBMainComp">
        <div className="courseDetailsSliderBSlider">
          {fetchedImages.map((item, index) => {
            const thumbLocked =
              tasteLockDevice &&
              !isTasteDeviceImageUnlocked(index, fetchedImages.length);
            return (
              <div
                key={index}
                className={`courseDetailsSliderBImgBox ${
                  currentIndex === index ? "active" : ""
                }${thumbLocked ? " taste-img-locked" : ""}`}
                onClick={() => {
                  if (thumbLocked) {
                    window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
                    return;
                  }
                  handleThumbnailClick(index);
                }}
                ref={(el) => (thumbnailRefs.current[index] = el)}
              >
                {thumbLocked && <TasteLockBadge label="Locked" />}
                <BlurUpImage
                  src={item.image}
                  alt={`Image ${index + 1}`}
                  objectFit="cover"
                  loading="lazy"
                />
              </div>
            );
          })}
        </div>
        <div className="CourseSliderBArrowsMain">
          <div className="courseSliderBArrows">
            <button onClick={handlePrev} disabled={fetchedImages.length <= 1}>
              <img className="skipopen" src={arrowLeft} alt="Previous" />
            </button>
          </div>
          <div className="courseSliderBArrows">
            <button onClick={handleNext} disabled={fetchedImages.length <= 1}>
              <img className="skipopen" src={arrowRight} alt="Next" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}