import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import "./cognitive.css";
import cognitive_a from "../../NewHome/assets/homeHD/mod1.png";
import cognitive_b from "../../NewHome/assets/homeHD/mod2.png";
import cognitive_c from "../../NewHome/assets/homeHD/mod3.png";

gsap.registerPlugin(ScrollTrigger);

const CognitiveOperating = () => {
  const sectionRef = useRef(null);
  const navigate = useNavigate();

  const handleModulesAccess = () => {
    const isLoggedIn = !!localStorage.getItem("uid");
    navigate(isLoggedIn ? "/bmessentials-series" : getTasteEntryPath() || "/taste");
  };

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
          scrollTrigger: {
            trigger: ".cognitive-operating__title",
            start: "top 78%",
            once: true,
          },
        })
        .from(".cognitive-operating__title", {
          autoAlpha: 0,
          y: 44,
          duration: 0.92,
          ease: easeOut,
        })
        .from(
          ".cognitive-operating__series",
          {
            autoAlpha: 0,
            y: 32,
            scale: 0.97,
            duration: 0.82,
            ease: easeOut,
          },
          "-=0.5"
        )
        .from(
          ".cognitive-operating__subtitle",
          {
            autoAlpha: 0,
            y: 26,
            duration: 0.78,
            ease: easeSnap,
          },
          "-=0.42"
        );

      gsap.from(".cognitive-operating__card", {
        scrollTrigger: {
          trigger: ".cognitive-operating__cards",
          start: "top 74%",
          once: true,
        },
        autoAlpha: 0,
        y: 56,
        scale: 0.94,
        x: (index) => (index - 1) * 36,
        rotation: (index) => (index - 1) * 2.5,
        duration: 0.82,
        stagger: { each: 0.14, from: "center" },
        ease: easeOut,
      });

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".cognitive-operating__cta",
            start: "top 86%",
            once: true,
          },
        })
        .fromTo(
          ".cognitive-operating__cta",
          { autoAlpha: 0, scale: 0.86 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.58,
            ease: "back.out(1.45)",
          }
        )
        .from(
          ".cognitive-operating__footer",
          {
            autoAlpha: 0,
            y: 20,
            duration: 0.65,
            ease: easeSnap,
          },
          "-=0.32"
        );

      const { signal } = hoverAbort;
      section
        .querySelectorAll(".cognitive-operating__card")
        .forEach((card) => {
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
    <section ref={sectionRef} className="cognitive-operating">
      <div className="cognitive-operating__inner">
        <h2 className="cognitive-operating__title">
          The <span className="accent">Cognitive Operating System</span> of
          Biomedical Engineering<span className="accent">.</span>
        </h2>
        <h3 className="cognitive-operating__series">
          BM<span className="accent">Essentials</span> Series
          <span className="accent">.</span>
        </h3>
        <p className="cognitive-operating__subtitle">
          31+ structured modules across 4 phases &mdash; designed to train
          diagnostic thinking, decision clarity, execution discipline, and
          long-term career control inside biomedical engineering.
        </p>

        <div className="cognitive-operating__cards">
          <article className="cognitive-operating__card">
            <div className="cognitive-operating__card-head">
              <div className="cognitive-operating__num">31 +</div>
              <div className="cognitive-operating__label">Video Modules</div>
            </div>
            <div className="cognitive-operating__media">
              <img
                src={cognitive_a}
                alt="Founder-led cognitive module preview"
              />
            </div>
            <p className="cognitive-operating__caption">
              Founder explains each cognitive protocol in detail
            </p>
          </article>

          <article className="cognitive-operating__card">
            <div className="cognitive-operating__card-head">
              <div className="cognitive-operating__num">31 +</div>
              <div className="cognitive-operating__label">Presentations</div>
            </div>
            <div className="cognitive-operating__media">
              <img src={cognitive_b} alt="Slide deck framework preview" />
            </div>
            <p className="cognitive-operating__caption">
              Slide decks breaking down mental frameworks step-by-step
            </p>
          </article>

          <article className="cognitive-operating__card">
            <div className="cognitive-operating__card-head">
              <div className="cognitive-operating__num">31 +</div>
              <div className="cognitive-operating__label">Playbooks</div>
            </div>
            <div className="cognitive-operating__media">
              <img src={cognitive_c} alt="Actionable playbook preview" />
            </div>
            <p className="cognitive-operating__caption">
              Executable protocols you apply instantly
            </p>
          </article>
        </div>

        <button
          className="cognitive-operating__cta"
          type="button"
          onClick={handleModulesAccess}
        >
          Access All 31+ Modules
        </button>

        <p className="cognitive-operating__footer">
          Transform how you think about biomedical systems in 31+ structured
          protocols
        </p>
      </div>
    </section>
  );
};

export default CognitiveOperating;
