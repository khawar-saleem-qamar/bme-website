import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./placesLeft.css";

gsap.registerPlugin(ScrollTrigger);

export default function PlacesLeft() {
  const headingRef = useRef(null);
  const descRef = useRef(null);

  useEffect(() => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".placesLeft", // Watches the `.placesLeft` container
        start: "top 80%", // Starts animation when 80% of the component is visible
        end: "bottom 20%", // Ends when the component is mostly out of view
        toggleActions: "play none none reset", // Resets the animation on scroll out
      },
    });

    // Animate heading
    tl.fromTo(
      headingRef.current,
      { opacity: 0, x: -100 }, // Start invisible and shifted left
      { opacity: 1, x: 0, duration: 1.2, ease: "power3.out" } // Fade in and slide to original position
    );

    // Animate description
    tl.fromTo(
      descRef.current,
      { opacity: 0, x: -100 }, // Start invisible and shifted left
      { opacity: 1, x: 0, duration: 1.2, ease: "power3.out" }, // Fade in and slide
      "-=0.6" // Overlap animations for a smoother sequence
    );
  }, []);

  return (
    <div className="placesLeft">
      <div className="placesLeftHeading" ref={headingRef}>
        <p>
          The only place in the world where you can explore, learn, and master
          medical devices, from design all the way to real-world applications{" "}
          <span>.</span>
        </p>
      </div>
      <div className="placesLeftDesc" ref={descRef}>
        <ul>
          <li>
            Dive into the most comprehensive database of medical devices.
            Instantly access detailed descriptions, applications, and best
            practices for the devices that save lives on the daily. This isn’t
            just a simple device library, it’s your secret weapon.
          </li>
        </ul>
      </div>
    </div>
  );
}
