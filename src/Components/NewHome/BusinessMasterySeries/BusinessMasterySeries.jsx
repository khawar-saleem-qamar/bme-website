import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import "./BusinessMasterySeries.css";
import arrow from "../assets/orange_arrow.svg";
import sellingImg from "../assets/bussinesArt.webp";
import financeImg from "../assets/bussinesFinancial.webp";
import tradeImg from "../assets/bussinesMedical.webp";

gsap.registerPlugin(ScrollTrigger);

export default function BusinessMasterySeries() {
  const sectionRef = useRef(null);
  const navigate = useNavigate();

  const handleStartBusinessMastery = () => {
    const isLoggedIn = !!localStorage.getItem("uid");
    navigate(isLoggedIn ? "/courses?tab=expertise" : getTasteEntryPath() || "/taste");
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
            trigger: ".business-mastery__headline",
            start: "top 78%",
            once: true,
          },
        })
        .from(".business-mastery__title", {
          autoAlpha: 0,
          y: 36,
          duration: 0.85,
          stagger: 0.12,
          ease: easeOut,
        })
        .from(
          ".business-mastery__subtitle",
          {
            autoAlpha: 0,
            y: 22,
            duration: 0.75,
            ease: easeSnap,
          },
          "-=0.35"
        )
        .from(
          ".business-mastery__series",
          {
            autoAlpha: 0,
            y: 20,
            duration: 0.72,
            ease: easeOut,
          },
          "-=0.38"
        );

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".business-mastery__salary",
            start: "top 76%",
            once: true,
          },
        })
        .from(".business-mastery__salary-card", {
          autoAlpha: 0,
          y: 40,
          scale: 0.96,
          x: (index) => (index === 0 ? -32 : 32),
          duration: 0.78,
          stagger: 0.18,
          ease: easeOut,
        })
        .from(
          ".business-mastery__arrow",
          {
            autoAlpha: 0,
            duration: 0.42,
            ease: "back.out(1.35)",
          },
          "-=0.55"
        );

      gsap.from(".business-mastery__card", {
        scrollTrigger: {
          trigger: ".business-mastery__tracks",
          start: "top 72%",
          once: true,
        },
        autoAlpha: 0,
        duration: 0.75,
        stagger: { each: 0.16, from: "center" },
        ease: easeSnap,
      });

      gsap.fromTo(
        ".business-mastery__cta",
        { autoAlpha: 0, scale: 0.88 },
        {
          autoAlpha: 1,
          scale: 1,
          duration: 0.58,
          ease: "back.out(1.45)",
          scrollTrigger: {
            trigger: ".business-mastery__cta",
            start: "top 88%",
            once: true,
          },
        }
      );

      const { signal } = hoverAbort;
      section
        .querySelectorAll(
          ".business-mastery__salary-card, .business-mastery__card:not(.business-mastery__card--featured)"
        )
        .forEach((el) => {
          const enter = () => {
            gsap.to(el, {
              autoAlpha: 1,
              y: 0,
              scale: 1.012,
              duration: 0.4,
              ease: "power2.out",
              overwrite: "auto",
            });
          };
          const leave = () => {
            gsap.to(el, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.48,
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
    <section ref={sectionRef} className="business-mastery">
      <div className="business-mastery__inner">
        <div className="business-mastery__headline">
          <h2 className="business-mastery__title">
            Technical Competence Gets You Hired
            <span className="assests_name">.</span>
          </h2>
          <h2 className="business-mastery__title">
            <span className="business-mastery__title--accent">
              Business Mastery
            </span>{" "}
            Gets You Promoted<span className="assests_name">.</span>
          </h2>
          <p className="business-mastery__subtitle">
            Three specialized mastery tracks that turn technical engineers into
            decision-makers inside hospitals, MedTech companies, and global
            markets.
          </p>
          <h3 className="business-mastery__series">
            Business Mastery <span>Expand Your Expertise</span> Series.
          </h3>
        </div>

        <div className="business-mastery__salary">
          <div className="business-mastery__salary-card">
            <h4>Technical Skills Only</h4>
            <div className="business-mastery__salary-amount business-mastery__salary-amount--low">
              75-85k
            </div>
            <p>Entry-level BME engineer</p>
            <p>Limited career ceiling</p>
          </div>
          <img
            className="business-mastery__arrow"
            src={arrow}
            alt=""
            aria-hidden="true"
          />
          <div className="business-mastery__salary-card">
            <h4>Technical + Business Mastery</h4>
            <div className="business-mastery__salary-amount business-mastery__salary-amount--high">
              150k+
            </div>
            <p>Manager/Director</p>
            <p>Multiple advancement paths</p>
          </div>
        </div>

        <div className="business-mastery__tracks">
          <article className="business-mastery__card">
            <div className="business-mastery__card-title">
              The Art of Selling for BME
            </div>
            <div className="business-mastery__media">
              <img src={sellingImg} alt="The Art of Selling for BME" />
            </div>
            <p>
              $650B global MedTech market. Learn to translate technical specs
              into business value and close hospital deals.
            </p>
          </article>

          <article className="business-mastery__card business-mastery__card--featured">
            <div className="business-mastery__card-title">
              Financial Literacy For BME
            </div>
            <div className="business-mastery__media">
              <img src={financeImg} alt="Financial Literacy for BME" />
            </div>
            <p>
              Hospital budgets and VC funding decisions. Learn to read P&amp;Ls,
              build ROI models, and speak the language CFOs use.
            </p>
          </article>

          <article className="business-mastery__card">
            <div className="business-mastery__card-title">
              The Medical Device Import-Export Blueprint
            </div>
            <div className="business-mastery__media">
              <img
                src={tradeImg}
                alt="The Medical Device Import-Export Blueprint"
              />
            </div>
            <p>
              $650B global device trade across 190+ countries. Learn to navigate
              customs, regulations, and international distribution.
            </p>
          </article>
        </div>

        <button
          className="business-mastery__cta"
          type="button"
          onClick={handleStartBusinessMastery}
        >
          Start Business Mastery
        </button>
      </div>
    </section>
  );
}
