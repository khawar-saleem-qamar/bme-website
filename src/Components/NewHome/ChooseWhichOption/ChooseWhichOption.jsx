import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import "./option.css";
import sword from "../../../B2B/assets/t.webp";

gsap.registerPlugin(ScrollTrigger);

const ChooseWhichOption = () => {
  const sectionRef = useRef(null);
  const navigate = useNavigate();

  const handleChooseOptionClick = () => {
    const isLoggedIn = !!localStorage.getItem("uid");
    navigate(
      isLoggedIn
        ? "/bme-cycles?tab=montly-cycle&from=choose-option"
        : getTasteEntryPath() || "/taste",
    );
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

      gsap.timeline({
        scrollTrigger: {
          trigger: ".choose-option-header",
          start: "top 78%",
          once: true, 
        },
      }).from(".choose-option-title", {
        autoAlpha: 0,
        y: 48,
        duration: 0.95,
        ease: easeOut,
      });

      gsap.from(".choose-option-grid .choose-option-card", {
        scrollTrigger: {
          trigger: ".choose-option-grid",
          start: "top 74%",
          once: true,
        },
        autoAlpha: 0,
        y: 56,
        scale: 0.94,
        x: (index) => (index === 0 ? -36 : 36),
        rotation: (index) => (index === 0 ? -2.5 : 2.5),
        duration: 0.82,
        stagger: 0.16,
        ease: easeOut,
      });

      gsap.from(".choose-option-yearly-card", {
        scrollTrigger: {
          trigger: ".choose-option-yearly-card",
          start: "top 78%",
          once: true,
        },
        autoAlpha: 0,
        y: 60,
        scale: 0.96,
        duration: 0.9,
        ease: easeOut,
      });

      const { signal } = hoverAbort;
      section
        .querySelectorAll(
          ".choose-option-card, .choose-option-yearly-card"
        )
        .forEach((el) => {
          const enter = () => {
            gsap.to(el, {
              autoAlpha: 1,
              y: 0,
              scale: 1.012,
              duration: 0.42,
              ease: "power2.out",
              overwrite: "auto",
            });
          };
          const leave = () => {
            gsap.to(el, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.5,
              ease: "power3.out",
              overwrite: "auto",
            });
          };
          el.addEventListener("mouseenter", enter, { signal });
          el.addEventListener("mouseleave", leave, { signal });
        });
    }, section);

    return () => {
      hoverAbort.abort();
      ctx.revert();
    };
  }, []);

  return (
    <section ref={sectionRef} className="choose-option-root">
      <div className="choose-option-wrap">
        <div className="choose-option-header">
          <h2 className="choose-option-title">
            Choose which option you'd like to{" "}
            <span className="choose-option-title-accent">start your</span>{" "}
            BMEssentia<br/> Experience with<span className="choose-option-dot">.</span>
          </h2>
        </div>

        <div className="choose-option-grid">
          <div
            className="choose-option-card choose-option-card--teal"
            onClick={handleChooseOptionClick}
          >
            <div className="choose-option-count">1)</div>
            <div className="choose-option-tag">Monthly</div>
            <div className="choose-option-card-title">
              Build your own <span>learning stack</span>
            </div>
            <div className="choose-option-card-desc">
              Choose your own courses and medical devices, <br/> shape your first
              learning stack exactly around <br/> your interests before you begin.
            </div>
            <div className="choose-option-card-action">
              <button type="button">Build New Monthly Stack</button>
            </div>
          </div>

          <div
            className="choose-option-card choose-option-card--teal"
            onClick={handleChooseOptionClick}
          >
            <div className="choose-option-count">2)</div>
            <div className="choose-option-tag">Monthly</div>
            <div className="choose-option-card-title">
              <span>Learn with</span> a proven structure
            </div>
            <div className="choose-option-card-desc">
              Choose <span>1/5</span> expertly built learning stacks, each
              designed around a core biomedical engineering <br/>focus.
            </div>
            <div className="choose-option-card-action">
              <button type="button">Choose a Pre-Built Stack</button>
            </div>
          </div>
        </div>

        <div className="choose-option-yearly-card" onClick={handleChooseOptionClick}>
          <div className="choose-option-count choose-option-count--purple">
            3)
          </div>
          <div className="choose-option-yearly-title">
            <img src={sword} alt="" className="choose-option-sword" />
            Yearly · Essentia <span>Architect</span>
          </div>
          <div className="choose-option-yearly-subtitle">
            Master <span>Biomedical Engineering completely.</span>
          </div>
          <div className="choose-option-yearly-desc">
            Unlock the full BMEssentia system. Step into Essentia Architect
            status, with complete access and direct influence on how the
            platform evolves.
          </div>
          <div className="choose-option-card-action choose-option-card-action--purple">
            <button type="button">Become an Essentia Architect</button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ChooseWhichOption;
