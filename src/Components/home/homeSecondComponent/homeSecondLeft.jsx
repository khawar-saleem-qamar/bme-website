import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./homeSecondLeft.css";

// Register ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger);

export default function HomeSecondLeft() {
  // Refs for animation targets
  const headingRef = useRef(null);
  const descRef = useRef(null);

  useEffect(() => {
    // GSAP animation with ScrollTrigger
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".homeSecondLeft", // Element that triggers the animation
        start: "top 80%", // Animation starts when the top of the element reaches 80% of viewport height
        end: "bottom 20%", // Animation can run until this point
        toggleActions: "play none none reset", // Replays when scrolled into view again
      },
    });

    tl.fromTo(
      headingRef.current,
      { opacity: 0, y: -50 },
      { opacity: 1, y: 0, duration: 1, ease: "power3.out" }
    )
      .fromTo(
        descRef.current,
        { opacity: 0, x: -50 },
        { opacity: 1, x: 0, duration: 1, ease: "power3.out" },
        "-=0.5" // Overlap animation by 0.5 seconds
      );
  }, []);

  return (
    <div className="homeSecondLeft">
      <div className="homeSecondLeftHeading">
        <p>
          Shaping tomorrow’s leaders in Biomedical Engineering <span>.</span>
        </p>
      </div>
      <div className="homeSecondLeftDesc" ref={descRef}>
        <ul>
          <li>
          In a field where progress never slows and traditional resources leave you overwhelmed, BMEssentia is the only solution built for biomedical engineers and individuals from various related medical sectors. Say goodbye to outdated textbooks, scattered information, and complex concepts that hold you back. With interactive lessons, the world’s only medical device library, and tools tailored for your success, we make mastering biomedical engineering faster, smarter, and more engaging. Whether you're a student striving to excel or a professional pushing boundaries, BMEssentia gives you everything you need to stay ahead, thrive, and lead. No compromises, no guesswork, just results.
          </li>
        </ul>
      </div>
    </div>
  );
}
