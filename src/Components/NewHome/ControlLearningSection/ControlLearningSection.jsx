import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import "./ControlLearningSection.css";
import { homeScrollTrigger } from "../utils/scrollTriggerMobile";

gsap.registerPlugin(ScrollTrigger);

export default function ControlLearningSection() {
  const sectionRef = useRef(null);
  const navigate = useNavigate();

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) return;

      const easeOut = "power3.out";
      const easeSnap = "power2.out";

      gsap
        .timeline({
          scrollTrigger: homeScrollTrigger(".control-learning__inner", "top 76%"),
        })
        .from(".control-learning__inner h2", {
          autoAlpha: 0,
          y: 38,
          duration: 0.88,
          ease: easeOut,
        })
        .fromTo(
          ".control-learning__cta",
          { autoAlpha: 0, scale: 0.88 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.58,
            ease: "back.out(1.45)",
          },
          "-=0.38"
        )
        .from(
          ".control-learning__sub",
          {
            autoAlpha: 0,
            y: 18,
            duration: 0.68,
            ease: easeSnap,
          },
          "-=0.28"
        )
        .from(
          ".control-learning__list li",
          {
            autoAlpha: 0,
            x: -22,
            duration: 0.42,
            stagger: 0.075,
            ease: easeSnap,
          },
          "-=0.32"
        );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="control-learning">
      <div className="control-learning__inner">
        <h2>
          Thousands of engineers are already building structured mastery. The question
          is whether you will.
        </h2>
        <button
          type="button"
          className="control-learning__cta"
          onClick={() => navigate("/signup")}
        >
          Take control of my learning
        </button>
        <p className="control-learning__sub">
          7-Day Free Trial <span>.</span> No Credit Card Required
        </p>
        <ul className="control-learning__list">
          <li>
            <span className="control-learning__check">✓ </span> 2 complete
            Master BME courses
          </li>
          <li>
            <span className="control-learning__check">✓ </span>5 medical devices
            Explorations
          </li>
          <li>
            <span className="control-learning__check">✓ </span>3 BMEssentials
            video modules
          </li>
          <li>
            <span className="control-learning__check">
              ✓{" "}
            </span>
            7 BMEssence Actionable Guides
          </li>
          <li>
            <span className="control-learning__check">✓ </span>Full study tools
            (Essentia AI Assistant, Illustrations, notes, quizzes, AI narration,
            latest news)
          </li>{" "}
          <li>
            <span className="control-learning__check">✓ </span>Experience the
            complete learning system
          </li>
          <li>
            <span className="control-learning__check">✓ </span>Cancel any time before day 7
          </li>
        </ul>
      </div>
    </section>
  );
}
