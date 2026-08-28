import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./connectPointsRight.css";

gsap.registerPlugin(ScrollTrigger);

export default function ConnectPointsRight() {
  const listItemsRef = useRef([]);

  useEffect(() => {
    // Animate each list item
    listItemsRef.current.forEach((item, index) => {
      gsap.fromTo(
        item,
        { opacity: 0, y: 50 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          delay: index * 0.2, // Slight stagger between list items
          ease: "power3.out",
          scrollTrigger: {
            trigger: item,
            start: "top 100%",
            toggleActions: "play none none reset",
          },
        }
      );
    });

    return () => {
      ScrollTrigger.killAll();
    };
  }, []);

  return (
    <>
      <div className="connectPointsRight">
        <div className="connectPointsRightDesc">
          <ul>
            <li ref={(el) => (listItemsRef.current[0] = el)}>
            A dedicated professional network for students, researchers , professionals and individuals looking to expand their expertise in different fields of the medical sector.
            </li>
            <li ref={(el) => (listItemsRef.current[1] = el)}>
              Share and showcase your certifications, research topics, and
              professional achievements.
            </li>
            <li ref={(el) => (listItemsRef.current[2] = el)}>
              Highlight career milestones and discuss innovations in biomedical
              engineering.
            </li>
            <li ref={(el) => (listItemsRef.current[3] = el)}>
              Engage with like-minded experts and exchange ideas on recent
              advancements.
            </li>
            <li ref={(el) => (listItemsRef.current[4] = el)}>
              Discover new career opportunities and expand your professional
              connections.
            </li>
            <li ref={(el) => (listItemsRef.current[5] = el)}>
              Build your professional presence in a vibrant, field-specific
              community.
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}
