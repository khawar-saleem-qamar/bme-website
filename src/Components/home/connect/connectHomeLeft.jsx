import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./connectHomeLeft.css";

gsap.registerPlugin(ScrollTrigger);

export default function ConnectHomeLeft() {
  const headingRef = useRef(null);
  const descRef = useRef(null);

  useEffect(() => {
    // Animate the heading
    gsap.fromTo(
      headingRef.current,
      { opacity: 0, y: 50 },
      {
        opacity: 1,
        y: 0,
        duration: 1,
        ease: "power3.out",
        scrollTrigger: {
          trigger: headingRef.current,
          start: "top 80%",
          toggleActions: "play none none reset",
        },
      }
    );

    // Animate the description
    gsap.fromTo(
      descRef.current,
      { opacity: 0, y: 50 },
      {
        opacity: 1,
        y: 0,
        duration: 1,
        delay: 0.3,
        ease: "power3.out",
        scrollTrigger: {
          trigger: descRef.current,
          start: "top 80%",
          toggleActions: "play none none reset",
        },
      }
    );

    return () => {
      ScrollTrigger.killAll();
    };
  }, []);

  return (
    <>
      <div className="connectHomeLeft">
        <div className="connectHomeLeftHeading" ref={headingRef}>
          <p>
          Connect, Collaborate, and Unlock Your Potential: The Network Every individual in the medical sector Needs<span>!</span>
          </p>
        </div>
        <div className="connectHomeLeftDesc" ref={descRef}>
          <p>
          Join a thriving network where collaboration and connection take center stage. This is your space to share your certifications, showcase your research, and celebrate professional milestones with peers who understand your field. Dive into discussions on the latest advancements, exchange ideas with experts, and uncover exciting opportunities to grow your career. Build meaningful connections while establishing your presence in a dynamic community tailored to support and inspire professionals.
          </p>
        </div>
      </div>
    </>
  );
}
