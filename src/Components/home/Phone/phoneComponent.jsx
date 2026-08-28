import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./phone.css";
import iphone from "../../../assets/phone1.png";
import iphone2 from "../../../assets/phone2.png";
import iphone3 from "../../../assets/phone3.png";
import iphone4 from "../../../assets/phone4.png";
import PlayButtons from "../../playButtons/playbuttons";
import firstbg from "../../../assets/phonebg.png";
import secondbg from "../../../assets/phonebg3.png";
import logo from "../../../assets/vite.svg";

gsap.registerPlugin(ScrollTrigger);

export default function PhoneComponent() {
  const imagesRef = useRef([]);

  useEffect(() => {
    // Animate each image when the component enters the viewport
    gsap.fromTo(
      imagesRef.current,
      { opacity: 0, scale: 0.8 },
      {
        opacity: 1,
        scale: 1,
        duration: 0.8,
        stagger: 0.2,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".phoneComponent",
          start: "top 60%", // Trigger when the top of the component is at 80% of the viewport height
          toggleActions: "play none none reset", // Restart animation on scroll
        },
      }
    );

    return () => {
      ScrollTrigger.killAll(); // Clean up ScrollTrigger instances on unmount
    };
  }, []);

  return (
    <>
      <div className="phoneComponent">
      
       <div className="phonecomp1">
        <h1>
          The World’s Only Ecosystem Built Exclusively for <span>Biomedical Engineers.</span>
        </h1>
        <p>
          Courses. Medical Devices. Custom slides. AI Tools. Personalized Profiles. Quizzes. Presentations. Daily Industry Updates. And a Private Community. All Inside One Unified Platform.
        </p>
     
           <img
          src={iphone}
          alt="iPhone 1"
          ref={(el) => (imagesRef.current[0] = el)}
        />
        
    
       </div>
       <div className="phonecomp1">
         <img
          src={iphone2}
          alt="iPhone 2"
          ref={(el) => (imagesRef.current[1] = el)}
        />
          <h1>
          Expert Crafted Smart courses — With <span> 3000+</span> Interactive Slides<span>.</span>
        </h1>
        <p>
          Tap any custom slide — and watch complex BME ideas come alive instantly.
        </p>
       </div>
        <div className="phonecomp1">
            <h1>
          Explore the World’s <span>Only</span> Biomedical <span>Device Library.</span> 
        </h1>
        <p>
          Over 70 real-world devices — from MRI devices to dialysis systems — fully deconstructed with structure, function, physics and alot more...
        </p>
          <img
          src={iphone3}
          alt="iPhone 3"
          ref={(el) => (imagesRef.current[2] = el)}
        />
        </div>
      <div className="phonecomp1">
          <h1>
          The World’s <span>First Verified Portfolio</span> for Biomedical Engineers.
        </h1>
        <p>
          A complete record of your biomedical journey — skills, education, research, and innovation all in one evolving, credible profile.
        </p>
          <img
          src={iphone4}
          alt="iPhone 4"
          ref={(el) => (imagesRef.current[3] = el)}
        />
      </div>
         <div className="firstBg">
          <img src={firstbg} alt="" />
        </div>
         <div className="seconfBg">
          <img src={secondbg} alt="" />
        </div>
         <div className="logobg">
          <img src={logo} alt="" />
        </div>
      </div>
        
      <div className="phoneComponentPlayButton">
        <PlayButtons />
       
      </div>
    </>
  );
}
