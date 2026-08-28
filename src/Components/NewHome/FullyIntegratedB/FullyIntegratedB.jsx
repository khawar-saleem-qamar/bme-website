import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./full.css";
import integrate_b_a from "../../NewHome/assets/homeHD/cur1.png";
import integrate_b_b from "../../NewHome/assets/homeHD/cur2.png";
import integrate_b_c from "../../NewHome/assets/homeHD/cur3.png";
import integrate_b_d from "../../NewHome/assets/homeHD/ma.png";

gsap.registerPlugin(ScrollTrigger);

const FullyIntegratedB = () => {
  const sectionRef = useRef(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const isMobile = window.matchMedia("(max-width: 800px)").matches;

    const hoverAbort = new AbortController();

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) return;

      const easeOut = "power3.out";

      gsap.timeline({
        scrollTrigger: {
          trigger: ".fully-integrated-b__title",
          start: "top 78%",
          once: true,
        },
      }).from(".fully-integrated-b__title", {
        autoAlpha: 0,
        y: isMobile ? 18 : 46,
        duration: isMobile ? 0.55 : 0.95,
        ease: easeOut,
      });

      // Mobile / iOS: no x/rotate/scale — those transforms overlap image boxes in Safari.
      gsap.from(".fully-integrated-b__card", {
        scrollTrigger: {
          trigger: ".fully-integrated-b__grid",
          start: "top 74%",
          once: true,
        },
        autoAlpha: 0,
        y: isMobile ? 20 : 52,
        scale: isMobile ? 1 : 0.94,
        x: isMobile ? 0 : (index) => (index % 2 === 0 ? -40 : 40),
        rotation: isMobile ? 0 : (index) => (index % 2 === 0 ? -2 : 2),
        duration: isMobile ? 0.55 : 0.8,
        stagger: { each: isMobile ? 0.08 : 0.13, from: "start" },
        ease: easeOut,
        clearProps: isMobile ? "transform" : "",
      });

      gsap.from(".fully-integrated-b__footer", {
        scrollTrigger: {
          trigger: ".fully-integrated-b__footer",
          start: "top 88%",
          once: true,
        },
        autoAlpha: 0,
        y: isMobile ? 14 : 26,
        duration: isMobile ? 0.5 : 0.78,
        ease: "power2.out",
      });

      if (isMobile) return;

      const { signal } = hoverAbort;
      section.querySelectorAll(".fully-integrated-b__card").forEach((card) => {
        const enter = () => {
          gsap.to(card, {
            autoAlpha: 1,
            y: 0,
            scale: 1.02,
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
    <section ref={sectionRef} className="fully-integrated-b">
      <div className="fully-integrated-b__inner">
        <h2 className="fully-integrated-b__title">
          The <span className="accent">BME</span>ssentia Curriculum Architecture.
        </h2>

        <div className="fully-integrated-b__grid">
          <div className="fully-integrated-b__card">
            <img
              src={integrate_b_a}
              alt="Biomedical equipment technology course preview"
            />
          </div>
          <div className="fully-integrated-b__card">
            <img
              src={integrate_b_b}
              alt="Bioinstrumentation course preview"
            />
          </div>
          <div className="fully-integrated-b__card">
            <img src={integrate_b_c} alt="Biomaterials course preview" />
          </div>
          <div className="fully-integrated-b__card">
            <img src={integrate_b_d} alt="Hemodialysis course preview" />
          </div>
        </div>

        <p className="fully-integrated-b__footer">
          Every course is built inside a connected engineering architecture —
          not isolated lectures, but a system that builds thinking across
          disciplines.
        </p>
      </div>
    </section>
  );
};

export default FullyIntegratedB;
