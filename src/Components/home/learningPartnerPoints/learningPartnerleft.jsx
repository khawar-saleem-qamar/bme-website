import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./learningpartnerLeft.css";

gsap.registerPlugin(ScrollTrigger);

export default function LearningPartnerLeft() {
  const listItemsRef = useRef([]);

  useEffect(() => {
    // GSAP animation for list items
    gsap.fromTo(
      listItemsRef.current,
      { opacity: 0, x: -50 },
      {
        opacity: 1,
        x: 0,
        duration: 0.8,
        stagger: 0.2,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".learnignPartnerLeft",
          start: "top 70%",
          toggleActions: "play none none reset",
        },
      }
    );

    return () => {
      ScrollTrigger.killAll(); // Clean up ScrollTrigger instances
    };
  }, []);

  return (
    <>
      <div className="learnignPartnerLeft">
        <div className="learningPartnerDesc">
          <ul>
            <li ref={(el) => (listItemsRef.current[0] = el)}>
            Built for Biomedical Engineers and the medical sector as a whole:
              <p>
              Specialized resources designed to tackle the challenges unique to biomedical engineering and the related medical sectors, from mastering devices to acing exams.
              </p>
            </li>
            <li ref={(el) => (listItemsRef.current[1] = el)}>
              Your Knowledge, Anytime, Anywhere:
              <p>
                Seamlessly access courses, devices, and tools on the go, whether
                you're commuting, traveling, or preparing for a big meeting.
              </p>
            </li>
            <li ref={(el) => (listItemsRef.current[2] = el)}>
              Always Ahead, Never Outdated:
              <p>
                Stay at the forefront of biomedical innovation with constantly
                updated content tailored to the latest industry advancements.
              </p>
            </li>
            <li ref={(el) => (listItemsRef.current[3] = el)}>
              The Ultimate Device Library at Your Fingertips:
              <p>
              Explore and master over 100+ medical devices with detailed insights that no other platform offers.
              </p>
            </li>
            <li ref={(el) => (listItemsRef.current[4] = el)}>
              Interactive Learning, Simplified:
              <p>
                Transform complex concepts into engaging lessons with quizzes,
                visuals, and tools that make understanding effortless.
              </p>
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}
