import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./field.css";
import { homeScrollTrigger } from "../utils/scrollTriggerMobile";
import knife from "../../../B2B/assets/t.webp";

gsap.registerPlugin(ScrollTrigger);

const FieldComplete = () => {
  const sectionRef = useRef(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const hoverAbort = new AbortController();

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) return;

      const easeOut = "power3.out";
      const easeSnap = "power2.out";

      gsap
        .timeline({
          scrollTrigger: homeScrollTrigger(".field-complete__header", "top 78%"),
        })
        .from(".field-complete__title", {
          autoAlpha: 0,
          y: 44,
          duration: 0.92,
          ease: easeOut,
        })
        .from(
          ".field-complete__sub",
          {
            autoAlpha: 0,
            y: 24,
            duration: 0.78,
            ease: easeSnap,
          },
          "-=0.42"
        );

      gsap
        .timeline({
          scrollTrigger: homeScrollTrigger(".field-complete__mid", "top 82%"),
        })
        .from(".field-complete__mid-title", {
          autoAlpha: 0,
          y: 32,
          duration: 0.82,
          ease: easeOut,
        })
        .from(
          ".field-complete__mid-sub",
          {
            autoAlpha: 0,
            y: 18,
            duration: 0.7,
            ease: easeSnap,
          },
          "-=0.4"
        );

      gsap
        .timeline({
          scrollTrigger: homeScrollTrigger(".field-complete__cards", "top 72%"),
        })
        .fromTo(
          ".field-complete__card--left",
          { opacity: 0, x: -52 },
          { opacity: 0.5, x: 0, duration: 0.85, ease: easeOut }
        )
        .from(
          ".field-complete__card--right",
          {
            autoAlpha: 0,
            x: 52,
            duration: 0.85,
            ease: easeOut,
          },
          "-=0.72"
        )
        .fromTo(
          ".field-complete__knife",
          { autoAlpha: 0, scale: 0.55, rotation: 0 },
          {
            autoAlpha: 1,
            scale: 1,
            rotation: -23,
            duration: 0.52,
            ease: "back.out(1.35)",
          },
          "-=0.55"
        )
        .from(
          ".field-complete__card--left .field-complete__item",
          {
            autoAlpha: 0,
            x: -10,
            duration: 0.4,
            stagger: 0.055,
            ease: easeSnap,
          },
          "-=0.45"
        )
        .from(
          ".field-complete__card--right .field-complete__item",
          {
            autoAlpha: 0,
            x: 12,
            duration: 0.4,
            stagger: 0.055,
            ease: easeSnap,
          },
          "-=0.75"
        );

      const { signal } = hoverAbort;
      section
        .querySelectorAll(".field-complete__card")
        .forEach((card) => {
          const enter = () => {
            gsap.to(card, {
              autoAlpha: 1,
              y: 0,
              scale: 1.01,
              duration: 0.4,
              ease: "power2.out",
              overwrite: "auto",
            });
          };
          const leave = () => {
            gsap.to(card, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.48,
              ease: "power3.out",
              overwrite: "auto",
            });
          };
          card.addEventListener("mouseenter", enter, { signal });
          card.addEventListener("mouseleave", leave, { signal });
        });
    }, section);

    return () => {
      hoverAbort.abort();
      ctx.revert();
    };
  }, []);

  const leftItems = [
    "Struggle through fragmented textbooks that don't connect to real devices",
    "Memorize isolated theory you'll forget 3 months after the exam",
    "Graduate with scattered knowledge but no practical device mastery",
    "Freeze during clinical rotations when professors' abstract lectures don't translate",
    "Compete for entry-level jobs with 200 other generic BME graduates",
    "Spend first 2-3 years on the job catching up on what you should've learned",
    "Watch colleagues with business knowledge get promoted past you",
  ];

  const rightItems = [
    "Master the complete field through integrated system architecture",
    "Predict device behavior when variables change—not memorize Wikipedia definitions",
    "Learn through 3,000+ proprietary illustrations that show mechanisms, not just labeled diagrams",
    "Make critical decisions under pressure using cognitive protocols elite engineers rely on",
    "Start your career 2-3 years ahead with structured engineering ability",
    "Command premium salaries with business mastery courses most engineers never access",
    'Build a portfolio that proves technical depth and business acumen. Showcase certifications, projects, and expertise that set you apart in competitive markets."',
  ];

  return (
    <section ref={sectionRef} className="field-complete">
      <div className="field-complete__inner">
        <div className="field-complete__header">
          <h2 className="field-complete__title">
            The Field Is Complex.
            <br />
            <span className="accent">Your Learning System Shouldn't Be.</span>
          </h2>
          <p className="field-complete__sub">
            Join Thousands of Biomedical Engineers who chose structure over
            fragmentation.
            <br />
            Start your 7-day free trial{" "}
            <span className="accent">No credit card required.</span>
          </p>
        </div>

        <div className="field-complete__mid">
          <h3 className="field-complete__mid-title">Two Paths. One Choice.</h3>
          <p className="field-complete__mid-sub">
            You already know which one leads to the career you want.
          </p>
        </div>

        <div className="field-complete__cards">
          <div className="field-complete__card field-complete__card--left">
            <div className="field-complete__pill">without BMEssentia</div>
            <ul className="field-complete__list">
              {leftItems.map((item) => (
                <li className="field-complete__item" key={item}>
                  <span className="field-complete__text">
                    {" "}
                    <span className="field-complete__icon field-complete__icon--bad">
                      ✕
                    </span>
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="field-complete__card field-complete__card--right">
            <div className="field-complete__pill field-complete__pill--right">
              With BMEssentia
            </div>
            <img
              className="field-complete__knife"
              src={knife}
              alt=""
              aria-hidden="true"
            />
            <ul className="field-complete__list">
              {rightItems.map((item) => (
                <li className="field-complete__item" key={item}>
                  <span className="field-complete__text">
                    {" "}
                    <span className="field-complete__icon field-complete__icon--good">
                      ✓
                    </span>
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FieldComplete;
