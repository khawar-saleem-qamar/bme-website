import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./connectHomeRight.css";
import connectProfile from "../../../assets/connectProfile.png";
import connectSkills from "../../../assets/connectSkills.png";
import connectExperince from "../../../assets/connectExperience.png";
import connectExperince2 from "../../../assets/connectExperience2.png";
import connectCertficate from "../../../assets/connectCertificate.png";
import Slider from "react-slick";
import arrowLeft from "../../../assets/arrowLeft.svg"; // Import left arrow icon
import arrowRight from "../../../assets/arrowRight.svg";
import ConnectCertificate from "./connectCertificate";

gsap.registerPlugin(ScrollTrigger);

export default function ConnectHomeRight() {
    const sliderRef = useRef(null); // Reference for the slider
  const imgRef = useRef(null);

  useEffect(() => {
    // Animate the image
    gsap.fromTo(
      imgRef.current,
      { opacity: 0, scale: 0.8 },
      {
        opacity: 1,
        scale: 1,
        duration: 1,
        ease: "power3.out",
        scrollTrigger: {
          trigger: imgRef.current,
          start: "top 80%",
          toggleActions: "play none none reset",
        },
      }
    );

    return () => {
      ScrollTrigger.killAll();
    };
  }, []);
  const settings = {
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: false,
    autoplaySpeed: 3000,
    arrows: false,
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

  // Create array of 10 elements for slides
  const slides = Array(10).fill(null);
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
  const stopPropagation = (e) => {
    e.stopPropagation();
  };
  return (
    <>
      <div className="connectHomeRight">
      <Slider ref={sliderRef} {...settings} style={{paddingBottom:"10px"}}>
        <div className="connectHomeRightImg" ref={imgRef}>
          <div className="connectProfileImg">
            <img src={connectProfile} alt="" />
          </div>
          <div className="connectSkillImg">
            <img src={connectSkills} alt="" />
          </div>
        </div>
        <div className="connectHomeRightImg" ref={imgRef}>
          <div className="connectExperinceImg">
            <img src={connectExperince} alt="" />
          </div>
          <div className="connectExperinceImg">
            <img src={connectExperince2} alt="" />
          </div>
        </div>
        <div className="connectHomeRightImgCerticate" ref={imgRef}>
          <div className="connectCertificate">
            <ConnectCertificate/>
          </div>
         
        </div>
        </Slider>
      </div>
    </>
  );
}
