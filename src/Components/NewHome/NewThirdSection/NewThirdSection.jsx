import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./third.css";

gsap.registerPlugin(ScrollTrigger);

const NewThirdSection = () => {
  const sectionRef = useRef(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) return;

      // ====================== HEADLINE ANIMATION ======================
      const headlineTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top 75%",
          once: true,   // Allows replay on scroll back
        },
      });

      headlineTl
        .from(".new-third__headline", {
          autoAlpha: 0,
          y: 90,
          duration: 1.2,
          ease: "power3.out",
        })
        .from(".new-third__subtitle", {
          autoAlpha: 0,
          y: 50,
          duration: 1,
          ease: "power2.out",
        }, "-=0.6");

      // "WHO IS BMEssentia FOR?" animation
      gsap.from(".new-third__who", {
        scrollTrigger: {
          trigger: ".new-third__who",
          start: "top 80%",
          once: true,
        },
        autoAlpha: 0,
        y: 40,
        scale: 0.95,
        duration: 0.9,
        ease: "power3.out",
      });

      // ====================== CARDS ANIMATION ======================
      gsap.from(".new-third__card", {
        scrollTrigger: {
          trigger: ".new-third__cards",
          start: "top 80%",
          once: true,
        },
        autoAlpha: 0,
        y: 140,
        rotationY: -18,
        scale: 0.92,
        duration: 1.1,
        stagger: {
          amount: 0.7,
          from: "start",
        },
        ease: "power3.out",
      });

      // Number badges (1, 2, 3, 4) - bounce scale effect
    

      // Card titles
      gsap.from(".new-third__card-title", {
        scrollTrigger: {
          trigger: ".new-third__cards",
          start: "top 70%",
          once: true,
        },
        autoAlpha: 0,
        y: 30,
        duration: 0.8,
        stagger: 0.2,
        ease: "power2.out",
      });

      // Card text paragraphs (layered reveal)
      gsap.from(".new-third__card-text", {
        scrollTrigger: {
          trigger: ".new-third__cards",
          start: "top 65%",
          once: true,
        },
        autoAlpha: 0,
        y: 35,
        duration: 0.75,
        stagger: 0.12,
        ease: "power2.out",
      });

      // ====================== SUBTLE HOVER LIFT ON CARDS ======================
      const cards = section.querySelectorAll(".new-third__card");

      cards.forEach((card) => {
        card.addEventListener("mouseenter", () => {
          gsap.to(card, {
            autoAlpha: 1,
            y: 0,
            scale: 1.04,
            rotationY: 4,
            duration: 0.5,
            ease: "power2.out",
            overwrite: "auto",
          });
        });

        card.addEventListener("mouseleave", () => {
          gsap.to(card, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            rotationY: 0,
            duration: 0.7,
            ease: "power3.out",
            overwrite: "auto",
          });
        });
      });

      // Optional: Gentle continuous scale/breathing on numbers when in view
      const numbers = section.querySelectorAll(".new-third__card-num");
      numbers.forEach((num, index) => {
        gsap.to(num, {
          scale: 1.08,
          duration: 2.8 + index * 0.3,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      });

    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section className="new-third" ref={sectionRef}>
      <div className="new-third__inner">
        <div className="new-third__headline-wrap">
          <h2 className="new-third__headline">
            All Your <span className="accent">BME Needs</span> Solved in One{" "}
            <span className="accent">Seamless operating</span>
            <br />
            <span className="accent">ecosystem.</span>
          </h2>
        </div>

        <p className="new-third__subtitle">
          BMEssentia is the first and only complete infrastructure designed by
          biomedical engineers, for building biomedical engineers. Go beyond
          boring courses, shallow learning and scattered notes—get everything
          you need to master core subjects, ace real exams, access interactive
          device libraries, and build a standout career, all from one place.
        </p>

        <h3 className="new-third__who">
          WHO IS BMEssentia FOR<span className="accent">?</span>
        </h3>

        <div className="new-third__cards">
          <article className="new-third__card">
            <div className="new-third__card-num">1</div>
            <h4 className="new-third__card-title">
              Biomedical Engineering
              <br />
              Students
            </h4>
            <p className="new-third__card-text">
              Stop surviving your degree.
              <br />
              Start mastering it.
            </p>
            <p className="new-third__card-text">
              If you're passing exams but can't confidently predict what happens
              when variables change, this is for you. You don't need more notes.
              You need structure.
            </p>
          </article>

          <article className="new-third__card">
            <div className="new-third__card-num">2</div>
            <h4 className="new-third__card-title">
              Biomedical
              <br />
              Professionals
            </h4>
            <p className="new-third__card-text">
              Upgrade how you think under
              <br />
              load.
            </p>
            <p className="new-third__card-text">
              If you work with devices, signals, or systems and know your
              understanding could be sharper, this is for you. Not more
              information. Better integration.
            </p>
          </article>

          <article className="new-third__card">
            <div className="new-third__card-num">3</div>
            <h4 className="new-third__card-title">
              Healthcare
              <br />
              Professionals
            </h4>
            <p className="new-third__card-text">
              Understand the devices you rely
              <br />
              on — beyond the manual.
            </p>
            <p className="new-third__card-text">
              If you use medical technology daily but were never taught how it
              truly works, this is for you. See what the device controls, what
              the body demands, and what changes when parameters shift.
            </p>
          </article>

          <article className="new-third__card">
            <div className="new-third__card-num">4</div>
            <h4 className="new-third__card-title">
              Universities &
              <br />
              Institutions
            </h4>
            <p className="new-third__card-text">
              Install structured engineering
              <br />
              thinking across your programs.
            </p>
            <p className="new-third__card-text">
              Standardize biomedical education and clinical device training in
              one structured system that tracks outcomes, accelerates
              onboarding, and proves compliance.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
};

export default NewThirdSection;