import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./education.css";
import { homeScrollTrigger } from "../utils/scrollTriggerMobile";
import cap from "../assets/cap.png";
import location from "../assets/location.png";
import building from "../assets/building.svg";

gsap.registerPlugin(ScrollTrigger);

const EducationInfra = () => {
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
          scrollTrigger: homeScrollTrigger(".education-infra__inner", "top 78%"),
        })
        .from(".education-infra__title", {
          autoAlpha: 0,
          y: 46,
          duration: 0.95,
          ease: easeOut,
        })
        .from(
          ".education-infra__subtitle",
          {
            autoAlpha: 0,
            y: 28,
            duration: 0.78,
            ease: easeSnap,
          },
          "-=0.45"
        );

      gsap.from(".education-infra__card", {
        scrollTrigger: homeScrollTrigger(".education-infra__grid", "top 74%"),
        autoAlpha: 0,
        y: 54,
        scale: 0.95,
        x: (index) =>
          index === 2 ? 0 : index === 0 ? -36 : 36,
        rotation: (index) =>
          index === 2 ? 0 : index === 0 ? -2 : 2,
        duration: 0.82,
        stagger: 0.16,
        ease: easeOut,
      });

      const { signal } = hoverAbort;
      section
        .querySelectorAll(".education-infra__card")
        .forEach((card) => {
          const enter = () => {
            gsap.to(card, {
              autoAlpha: 1,
              y: 0,
              scale: 1.015,
              duration: 0.42,
              ease: "power2.out",
              overwrite: "auto",
            });
          };
          const leave = () => {
            gsap.to(card, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.5,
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

  return (
    <section ref={sectionRef} className="education-infra">
      <div className="education-infra__inner">
        <h2 className="education-infra__title">
          The <span className="accent">Educational Infrastructure</span> for{" "}
          <br />
          Universities, Hospitals, and MedTech Companies
          <span className="assests_name">.</span>
        </h2>
        <p className="education-infra__subtitle">
          License BMEssentia as institutional infrastructure. Scale biomedical
          engineering education and training across entire organizations with
          advanced &amp; enterprise-grade oversight and analytics.
        </p>

        <div className="education-infra__grid">
          <article className="education-infra__card">
            <img className="education-infra__icon" src={cap} alt="" />
            <h3 className="education-infra__card-title">Universities</h3>
            <p className="education-infra__card-text">
              Supplement curriculum with structured BME education. Track student
              progress, completion rates, and learning outcomes across cohorts.
            </p>
          </article>

          <article className="education-infra__card">
            <img
              className="education-infra__icon education-infra__icon_location"
              src={location}
              alt=""
            />
            <h3 className="education-infra__card-title">Hospitals</h3>
            <p className="education-infra__card-text">
              Train clinical engineering staff on 70+ medical devices. Ensure
              compliance with safety protocols and device mastery standards.
            </p>
          </article>

          <article className="education-infra__card education-infra__card--wide">
            <img
              className="education-infra__icon education-infra__icon_building"
              src={building}
              alt=""
            />
            <h3 className="education-infra__card-title">MedTech Companies</h3>
            <p className="education-infra__card-text">
              Onboard new engineers faster. Standardize device knowledge across
              teams. Demonstrate training compliance to regulatory bodies.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
};

export default EducationInfra;
