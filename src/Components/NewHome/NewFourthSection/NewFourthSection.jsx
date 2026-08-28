import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./four.css";
import four_a from "../../NewHome/assets/homeHD/ma.png";
import four_b from "../../NewHome/assets/homeHD/magg.PNG";
import four_c from "../../NewHome/assets/homeHD/magd.png";
import four_book from "../assets/booksNew.png";
import four_book_pages from "../assets/four_e.webp";
import arrow_curve from "../assets/orange_arrow_curve.png";
import arrow_straight from "../assets/orange_arrow.svg";

gsap.registerPlugin(ScrollTrigger);

const NewFourthSection = () => {
  const sectionRef = useRef(null);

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

      gsap.timeline({
        scrollTrigger: {
          trigger: ".new-fourth__header",
          start: "top 78%",
          once: true,
        },
      })
        .from(".new-fourth__headline", {
          autoAlpha: 0,
          y: 56,
          duration: 1.05,
          ease: easeOut,
        })
        .from(
          ".new-fourth__pill-wrap",
          {
            autoAlpha: 0,
            y: 36,
            scale: 0.94,
            skewY: -2,
            transformOrigin: "50% 100%",
            duration: 0.95,
            ease: "power4.out",
          },
          "-=0.55"
        );

      const contentTl = gsap.timeline({
        scrollTrigger: {
          trigger: ".new-fourth__content",
          start: "top 72%",
          once: true,
        },
      });

      contentTl
        .from(".new-fourth__card", {
          autoAlpha: 0,
          y: 70,
          scale: 0.96,
          duration: 0.95,
          ease: easeOut,
        })
        .from(
          ".new_fourth_arrow_top_straight",
          {
            autoAlpha: 0,
            scale: 0.4,
            duration: 0.35,
            stagger: { each: 0.055, from: "random" },
            ease: "back.out(1.6)",
          },
          "-=0.45"
        )
        .from(
          ".new-fourth__card-inner > img",
          {
            autoAlpha: 0,
            scale: 1.05,
            duration: 0.75,
            ease: easeSnap,
          },
          "-=0.35"
        )
        .from(
          ".new-fourth__card-caption",
          {
            autoAlpha: 0,
            y: 22,
            duration: 0.65,
            ease: easeSnap,
          },
          "-=0.4"
        )
        .from(
          ".new-fourth__left-note",
          {
            autoAlpha: 0,
            y: 28,
            duration: 0.75,
            ease: easeOut,
          },
          "-=0.35"
        )
        .from(
          ".new-fourth__book-stack",
          {
            autoAlpha: 0,
            y: 40,
            x: -20,
            rotation: -4,
            duration: 0.72,
            ease: easeOut,
          },
          "-=0.15"
        )
        .from(
          ".new-fourth__book-pages",
          {
            autoAlpha: 0,
            y: 28,
            x: 16,
            duration: 0.58,
            ease: easeSnap,
          },
          "-=0.5"
        )
        .from(
          ".new-fourth__chaos-arrow",
          {
            autoAlpha: 0,
            scale: 0.5,
            duration: 0.5,
            ease: "back.out(1.4)",
          },
          "-=0.45"
        )
        .from(
          ".new-fourth__chaos-text",
          {
            autoAlpha: 0,
            y: 18,
            duration: 0.65,
            ease: easeSnap,
          },
          "-=0.4"
        )
        .from(
          ".new-fourth__vs",
          {
            autoAlpha: 0,
            scale: 0.2,
            rotation: -12,
            duration: 0.65,
            ease: "back.out(2)",
          },
          "-=0.25"
        )
        .from(
          ".new-fourth__solution-card",
          {
            autoAlpha: 0,
            x: -30,
            scale: 0.94,
            duration: 0.7,
            ease: easeOut,
          },
          "-=0.55"
        )
        .from(
          ".new-fourth__tap-arrow",
          {
            autoAlpha: 0,
            scale: 0.6,
            duration: 0.45,
            ease: "power2.out",
          },
          "-=0.45"
        )
        .from(
          ".new-fourth__tap",
          {
            autoAlpha: 0,
            y: -12,
            duration: 0.5,
            ease: easeSnap,
          },
          "-=0.35"
        )
        .from(
          ".new-fourth__phone-card",
          {
            autoAlpha: 0,
            y: 24,
            scale: 0.92,
            duration: 0.65,
            ease: easeOut,
          },
          "-=0.4"
        )
        .from(
          ".new-fourth__solution-text",
          {
            autoAlpha: 0,
            y: 20,
            duration: 0.65,
            ease: easeSnap,
          },
          "-=0.35"
        );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="new-fourth">
      <div className="new-fourth__inner">
        <div className="new-fourth__header">
          <p className="new-fourth__headline">
            No more jumping between lectures, PDFs, YouTube videos, internships,
            lab sessions, device manuals, and exam prep.
          </p>
          <div className="new-fourth__pill-wrap">
            <p className="new-fourth__pill">
              <span className="new-fourth__brand">BMEssentia</span> fixes that
              by installing a structured operating system across{" "}
              <span className="accent">every aspect Biomedical education.</span>
            </p>
          </div>
        </div>

        <div className="new-fourth__content">
          <div className="new-fourth__left">
            <div className="new-fourth__card">
              <div className="new-fourth__card-inner">
                {/* <div className="new_fourth_arrow_top_straight">
                  <img src={arrow_straight} alt="" />
                </div>{" "} */}
                {/* <div className="new_fourth_arrow_top_straight new_curver_second_sraight_arrow">
                  <img src={arrow_straight} alt="" />
                </div>
                <div className="new_fourth_arrow_top_straight new_curver_third_sraight_arrow">
                  <img src={arrow_straight} alt="" />
                </div>{" "}
                <div className="new_fourth_arrow_top_straight new_curver_four_sraight_arrow">
                  <img src={arrow_straight} alt="" />
                </div>{" "}
                <div className="new_fourth_arrow_top_straight new_curver_five_sraight_arrow">
                  <img src={arrow_straight} alt="" />
                </div>{" "}
                <div className="new_fourth_arrow_top_straight new_curver_six_sraight_arrow">
                  <img src={arrow_straight} alt="" />
                </div>{" "}
                <div className="new_fourth_arrow_top_straight new_curver_seven_sraight_arrow">
                  <img src={arrow_straight} alt="" />
                </div> */}
                <img src={four_a} alt="Prosthetics and Orthotics course view" />
              </div>
             
            </div>
            <p className="new-fourth__left-note">
              A place where devices made sense, where physiology linked to
              engineering without friction, where diagrams didn't contradict
              each other, where learning felt cinematic instead of chaotic.
            </p>
          </div>

          <div className="new-fourth__right">
            <div className="new-fourth__chaos">
              <div className="new-fourth__books">
                <img
                  className="new-fourth__book-stack"
                  src={four_book}
                  alt="Stack of books"
                />
                <img
                  className="new-fourth__book-pages"
                  src={four_book_pages}
                  alt=""
                  aria-hidden="true"
                />
              </div>
              <img
                className="new-fourth__chaos-arrow"
                src={arrow_straight}
                alt=""
                aria-hidden="true"
              />
              <p className="new-fourth__chaos-text">
                Scattered notes from 100 different 
                sources, Stress, and fear kick in, only way to pass is to
                memorize anything quickly
              </p>
            </div>

            <div className="new-fourth__vs">VS</div>

            <div className="new-fourth__solution">
              <div className="new-fourth__solution-left">
                <img
                  className="new-fourth__tap-arrow"
                  src={arrow_curve}
                  alt=""
                  aria-hidden="true"
                />
                <div className="new-fourth__solution-right">
                  <div className="new-fourth__tap">
                    <p className="new-fourth__tap-text">Tap to explain</p>
                  </div>
                  <div className="new-fourth__phone-card">
                    <img src={four_c} alt="Tap to explain preview" />
                  </div>
                </div>
                <div className="new-fourth__solution-card">
                  <img src={four_b} alt="Unified system lesson preview" />
                </div>
                 <img
                className="new-fourth__chaos-arrow new-fourth__chaos-arrow2"
                src={arrow_straight}
                alt=""
                aria-hidden="true"
              />
                <p className="new-fourth__solution-text">
                  A unified system that simplifies &amp; explains every
                 
                  aspect of BME.
                 
                  No more stress about finding any information.
                 
                  <span>It's all in your hands.</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default NewFourthSection;
