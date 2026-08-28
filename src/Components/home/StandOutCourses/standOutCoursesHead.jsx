import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./standOutCoursesHead.css";

// Register ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger);

export default function StandOutCoursesHead() {
  const headingRef = useRef(null);
  const descRef = useRef(null);

  useEffect(() => {
    // GSAP animation with ScrollTrigger
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".standOutCoursesheadMain", // Watch this container for scroll
        start: "top 80%", // Start animation when top of container reaches 80% of viewport
        end: "bottom 20%", // Animation can run until bottom of container is at 20% of viewport
        toggleActions: "play none none reset", // Replays animation when scrolled back into view
      },
    });

    tl.fromTo(
      headingRef.current,
      { opacity: 0, y: -50 }, // Fade in from above
      { opacity: 1, y: 0, duration: 1, ease: "power3.out" }
    )
      .fromTo(
        descRef.current,
        { opacity: 0, x: -50 }, // Slide in from the left
        { opacity: 1, x: 0, duration: 1, ease: "power3.out" },
        "-=0.5" // Overlap animation by 0.5 seconds
      );
  }, []);

  return (
    <div className="standOutCoursesheadMain">
      <div className="standOutCoursesHead">
        <div className="standOutCoursesHeading" ref={headingRef}>
          <p>Stand out with courses you won’t see anywhere else <span>.</span></p>
        </div>
        <div className="standOutCoursesDesc" ref={descRef}>
          <ul>
            <li>
              These aren’t just courses. They’re your advantage. From mastering
              the art of selling in the medical field to understanding global
              device trade, these expert-led, module-stacked programs are
              designed to make you indispensable as a biomedical engineer.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
