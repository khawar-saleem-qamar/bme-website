import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./second.css";
import fragment from "../assets/fragment.png";
import brain from "../assets/brain.webp";
import bag from "../assets/bag.webp";

gsap.registerPlugin(ScrollTrigger);

const NewSecondSection = () => {
  const sectionRef = useRef(null);
  const cardsRef = useRef(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        return;
      }

      // Main Timeline for Title + Subtitle
      const mainTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top 75%",
          // once: true,
        },
      });

      mainTl
        // Title - dramatic line-by-line reveal
        .from(".new-second__title", {
          autoAlpha: 0,
          y: 80,
          duration: 1.1,
          ease: "power3.out",
        })
        .from(".new-second__subtitle", {
          autoAlpha: 0,
          y: 40,
          duration: 0.9,
          ease: "power2.out",
        }, "-=0.5");

      // Cards Container Animation
      gsap.from(".new-second__card", {
        scrollTrigger: {
          trigger: ".new-second__cards",
          start: "top 80%",
          once: true,
        },
        autoAlpha: 0,
        y: 120,
        rotationY: -15,
        scale: 0.88,
        duration: 1,
        stagger: {
          amount: 0.6,
          from: "start", // left → middle → right
        },
        ease: "power3.out",
      });

      // Individual Icon Animations (scale + gentle float)
      gsap.from(".new-second__icon", {
        scrollTrigger: {
          trigger: ".new-second__cards",
          start: "top 75%",
          once: true,
        },
        scale: 0.4,
        autoAlpha: 0,
        rotation: -12,
        duration: 1.2,
        stagger: 0.2,
        ease: "back.out(1.6)",
      });

      // Pill tags - nice pop with slight delay
      gsap.from(".new-second__pill", {
        scrollTrigger: {
          trigger: ".new-second__cards",
          start: "top 70%",
          once: true,
        },
        autoAlpha: 0,
        scale: 0.6,
        y: 20,
        duration: 0.7,
        stagger: 0.15,
        ease: "back.out(2)",
      });

      // Text content inside cards (fade up after icons)
      gsap.from(".new-second__card-text, .new-second__card-em, .new-second__list", {
        scrollTrigger: {
          trigger: ".new-second__cards",
          // start: "top 65%",
          once: true,
        },
        autoAlpha: 0,
        y: 35,
        duration: 0.8,
        stagger: 0.25,
        ease: "power2.out",
      });

      // Optional: Continuous subtle floating effect on icons when in view
      const icons = section.querySelectorAll(".new-second__icon img");

      icons.forEach((icon, index) => {
        gsap.to(icon, {
          y: index % 2 === 0 ? -12 : 12,   // alternate direction
          duration: 3.5 + index * 0.3,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
          paused: true,
        }).play(); // start immediately once section is visible
      });

      // Card hover lift effect (mouse interaction)
    

    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section className="new-second" ref={sectionRef}>
      <div className="new-second__inner">
        <h2 className="new-second__title">
          You're Not Behind<span className="accent">.</span>
          <br />
          You Were Trained in Fragments<span className="accent">.</span>
        </h2>

        <p className="new-second__subtitle">
          Biomedical engineering isn't hard because you're incapable.
          <br />
          It's hard because{" "}
          <span className="accent">
            the field is taught in disconnected parts
          </span>{" "}
          and no one installed the structure that holds it together.
        </p>

        <div className="new-second__cards" ref={cardsRef}>
          <article className="new-second__card new-second__card--left">
            <div className="new-second__icon_mained">
              <div className="new-second__icon" aria-hidden="true">
                <img src={fragment} alt="" />
              </div>
            </div>
            <div className="new-second__pill">Fragmented Learning</div>
            <p className="new-second__card-text">
              Your physiology class ignores devices.
              <br />
              Your device class ignores physics.
              <br />
              Your physics class ignores clinical outcomes.
            </p>
            <p className="new-second__card-em">
              You're taught components.
              <br />
              But never the system & structure that
              <br />
              connects them.
            </p>
          </article>

          <article className="new-second__card new-second__card--middle">
            <div className="new-second__icon_mained">
              <div className="new-second__icon new_second_brain" aria-hidden="true">
                <img src={brain} alt="" />
              </div>
            </div>
            <div className="new-second__pill">Cognitive Overload</div>
            <p className="new-second__card-text">
              Medical Imaging. Biomaterials. Signals.
              <br />
              Prosthetics. Control systems. Electronics.
              <br />
              Clinical reasoning.
              <br />
              All overlapping. All isolated.
            </p>
            <p className="new-second__card-em">
              You memorize chapters from disconnected
              <br />
              courses... but you don't know what happens
              <br />
              when one variable changes.
            </p>
          </article>

          <article className="new-second__card new-second__card--right">
            <div className="new-second__icon_mained">
              <div className="new-second__icon new_second_bag" aria-hidden="true">
                <img src={bag} alt="" />
              </div>
            </div>
            <div className="new-second__pill">The Illusion of Competence</div>
            <p className="new-second__card-text">
              You pass exams by recalling information.
              <br />
              But when:
            </p>
            <ul className="new-second__list">
              <li>
                An exam question twists the scenario instead of repeating it —{" "}
                <span className="accent">you stall.</span>
              </li>
              <li>
                A device behaves slightly outside the “normal” parameters —{" "}
                <span className="accent">you freeze.</span>
              </li>
              <li>
                A hiring manager asks you to explain what happens if one
                variable shifts — <span className="accent">you guess.</span>
              </li>
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
};

export default NewSecondSection;