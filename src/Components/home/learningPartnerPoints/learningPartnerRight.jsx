import React, { useRef } from "react";
import Slider from "react-slick";
import partner1 from "../../../assets/learningPartner1.png";
import partner2 from "../../../assets/learningpartner2.png";
import partner3 from "../../../assets/learningPartner3.png";
import "./learningPartnerRight.css";
import arrowLeft from "../../../assets/arrowLeft.svg"; // Import left arrow icon
import arrowRight from "../../../assets/arrowRight.svg"; // Import right arrow icon

export default function LearningpartnerRight() {
  const sliderRef = useRef(null); // Reference for the slider

  const settings = {
    dots: true, // Enable navigation dots
    infinite: true, // Loop slides
    speed: 500, // Animation speed in ms
    slidesToShow: 1, // Show one slide at a time
    slidesToScroll: 1, // Scroll one slide at a time
    autoplay: true, // Enable autoplay
    autoplaySpeed: 3000, // Time between slide transitions in ms
    arrows: false, // Disable navigation arrows
    customPaging: (i) => <div className="custom-dot" />,
    appendDots: (dots) => (
      <div style={{ display: "flex", justifyContent: "center", gap: "4px" }}>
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
            <img src={arrowLeft} alt="Previous" />
          </button>
          {dots}
          <button onClick={handleNext} className="customArrowRight">
            <img src={arrowRight} alt="Next" />
          </button>
        </div>
      </div>
    ),
  };

  const handleNext = () => {
    if (sliderRef.current) {
      sliderRef.current.slickNext(); // Go to the next slide
    }
  };

  const handlePrev = () => {
    if (sliderRef.current) {
      sliderRef.current.slickPrev(); // Go to the previous slide
    }
  };

  return (
    <div className="learningPartnerRight">
      <Slider ref={sliderRef} {...settings} style={{ height: "100%" }}>
        <div className="learningPartnerRightImg">
          <img className="skipopen" src={partner1} alt="Partner 1" />
        </div>
        <div className="learningPartnerRightImg">
          <img className="skipopen" src={partner2} alt="Partner 2" />
        </div>
        <div className="learningPartnerRightImg">
          <img className="skipopen" src={partner3} alt="Partner 3" />
        </div>
      </Slider>
    </div>
  );
}