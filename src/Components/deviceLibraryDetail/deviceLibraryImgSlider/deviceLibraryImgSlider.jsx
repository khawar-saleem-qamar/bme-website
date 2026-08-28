import React, { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import "./deviceLibraryImgSlider.css";
import device from "../../../assets/courseSlider1.png";
import device2 from "../../../assets/courseSlider2.png";
import device3 from "../../../assets/courseSlider3.png";
import device4 from "../../../assets/courseSlider4.png";


export default function DeviceLibrarySlider() {
  const images = [device, device2, device3, device4];
  const [selectedImage, setSelectedImage] = useState(images[0]);
  const sliderRef = useRef(null);
  const openedImageRef = useRef(null);

  const handleWheel = (e) => {
    if (sliderRef.current) {
      e.preventDefault();
      sliderRef.current.scrollLeft += e.deltaY;
      gsap.to(".sliderImgBox", { x: "+=0", duration: 0.2, ease: "power2.out" });
    }
  };

  useEffect(() => {
    const slider = sliderRef.current;

    if (slider) {
      slider.addEventListener("wheel", handleWheel, { passive: false });
      return () => slider.removeEventListener("wheel", handleWheel);
    }
  }, []);

  useEffect(() => {
    if (openedImageRef.current) {
      gsap.fromTo(
        openedImageRef.current,
        { scale: 0.8, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.6, ease: "power3.out" }
      );
    }
  }, [selectedImage]);

  useEffect(() => {
    const boxes = gsap.utils.toArray(".sliderImgBox");
    gsap.fromTo(
      boxes,
      { x: -20, opacity: 0 },
      {
        x: 0,
        opacity: 1,
        duration: 0.8,
        stagger: 0.2,
        ease: "power3.out",
      }
    );
  }, []);

  return (
    <div className="deviceSliderMain">
      <div className="deviceSlider">
        <div className="deviceSliderImgOpened">
          <img ref={openedImageRef} src={selectedImage} alt="Selected device" />
        </div>
        <div className="deviceSliderSliderImages" ref={sliderRef}>
          {images.map((image, index) => (
            <div
              className="sliderImgBox"
              key={index}
              onClick={() => setSelectedImage(image)}
            >
              <img src={image} alt={`Device ${index}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
