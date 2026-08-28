import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./medical.css";
import image1 from "../../NewHome/assets/homeHD/mag.png";
import image2 from "../../NewHome/assets/homeHD/eq.png";
import image3 from "../../NewHome/assets/homeHD/br.png";
import image4 from "../../NewHome/assets/homeHD/am.png";

gsap.registerPlugin(ScrollTrigger);

const MedicalDeviceSix = () => {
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

      gsap.timeline({
        scrollTrigger: {
          trigger: ".medical-six__title",
          start: "top 80%",
          once: true,
        },
      }).from(".medical-six__title", {
        autoAlpha: 0,
        y: 44,
        duration: 0.95,
        ease: easeOut,
      });

      gsap.from(".medical-six__card", {
        scrollTrigger: {
          trigger: ".medical-six__grid",
          start: "top 76%",
          once: true,
        },
        autoAlpha: 0,
        y: 56,
        scale: 0.94,
        x: (index) => (index % 2 === 0 ? -36 : 36),
        rotation: (index) => (index % 2 === 0 ? -2.5 : 2.5),
        duration: 0.78,
        stagger: { each: 0.12, from: "start" },
        ease: easeOut,
      });

      gsap.from(".medical-six__footer", {
        scrollTrigger: {
          trigger: ".medical-six__footer",
          start: "top 88%",
          once: true,
        },
        autoAlpha: 0,
        y: 28,
        duration: 0.8,
        ease: "power2.out",
      });

      const { signal } = hoverAbort;
      section.querySelectorAll(".medical-six__card").forEach((card) => {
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
    <section ref={sectionRef} className="medical-six">
      <div className="medical-six__inner">
        <h2 className="medical-six__title">
          Inside the <span className="accent">Medical Device</span> Mastery
          Architecture.
        </h2>

        <div className="medical-six__grid">
          <div className="medical-six__card">
            <img src={image1} alt="Unique features of the device preview" />
          </div>
          <div className="medical-six__card">
            <img src={image2} alt="Precision frequency section preview" />
          </div>
          <div className="medical-six__card">
            <img src={image3} alt="Musculoskeletal system preview" />
          </div>
          <div className="medical-six__card">
            <img src={image4} alt="Operating mechanism preview" />
          </div>
        </div>

        <p className="medical-six__footer">
          Every device is broken down through a fixed engineering structure — so
          you don't just recognize components, you understand behavior, failure,
          physiology, and clinical impact as one system.
        </p>
      </div>
    </section>
  );
};

export default MedicalDeviceSix;
