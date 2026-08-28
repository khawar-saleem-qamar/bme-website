import Slider from "react-slick";
import "./signUpSlider.css";
import { useRef, useState } from "react";
import FirstSlide from "./1stSlide/1stSlide";
import arrowLeft from "../../../assets/arrowLeft.svg";
import arrowRight from "../../../assets/arrowRight.svg";
import SecondSlide from "./2ndSlide/2ndSlide";
import ThirdSlide from "./3rdSlide/thirdSlide";

export default function SignUpSlider() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const sliderRef = useRef(null); // Reference for the slider
  const settings = {
    infinite: true,
    speed: 1500,
    slidesToShow: 1,
    slidesToScroll: 1,

    autoplay: false,

    autoplaySpeed: 3000,
    dots: false, // Disable the default dots
    arrows: false,
    beforeChange: (oldIndex, newIndex) => setCurrentIndex(newIndex),
  };

  const handleDotClick = (index) => {
    if (sliderRef.current) {
      sliderRef.current.slickGoTo(index); // Go to the clicked index
    }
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

  const customDots = (dotsCount) => {
    const dots = [];
    for (let i = 0; i < dotsCount; i++) {
      dots.push(
        <div
          key={i}
          className={`signup-custom-dot ${currentIndex === i ? "active" : ""}`}
          onClick={() => handleDotClick(i)}
        />,
      );
    }
    return dots;
  };
  return (
    <>
      <div className="signUpSliderMain">
        <Slider ref={sliderRef} {...settings}>
          <div className="signUpEachSlide">
            <FirstSlide />
          </div>
          <div className="signUpEachSlide">
            <SecondSlide />
          </div>
          <div className="signUpEachSlide">
            <ThirdSlide />
          </div>
        </Slider>
        <div
          className="signup-custom-dots-container"
          style={{ width: "100%", marginTop: "0px" }}
        >
          <button onClick={handlePrev}>
            <img className="skipopen" src={arrowLeft} alt="Previous" />
          </button>
          {customDots(3)} {/* Adjust the number based on your slides count */}
          <button onClick={handleNext}>
            <img className="skipopen" src={arrowRight} alt="Next" />
          </button>
        </div>
      </div>
    </>
  );
}
