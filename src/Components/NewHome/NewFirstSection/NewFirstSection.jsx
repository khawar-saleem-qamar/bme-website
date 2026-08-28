import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import "./first.css";
import HomeHeroCarousel from "./HomeHeroCarousel";
import logo from "../../../assets/vite.svg";

gsap.registerPlugin(ScrollTrigger);

const NewFirstSection = () => {
  const sectionRef = useRef(null);
  const imageRef = useRef(null);
  const navigate = useNavigate();

  const handleOperatingSystemAccess = () => {
    const isLoggedIn = !!localStorage.getItem("uid");
    navigate(isLoggedIn ? "/userDashboard" : getTasteEntryPath() || "/taste");
  };

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isNarrowLayout = window.matchMedia("(max-width: 1100px)").matches;
    const introSlide = isNarrowLayout ? 36 : 80;
    const enableImageParallax = window.matchMedia("(min-width: 768px)").matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        gsap.set([
          ".new-first__left",
          ".new-first__right",
          ".new-first__title",
          ".new-first__desc",
          ".new-first__tagline",
          ".new-first__cta",
          ".new-first__stat",
          ".new-first__carousel",
          ".new-first__image-wrap",
          ".new-first__caption",
          ".new-first__pill",
          ".new-first__watermark",
        ], { clearProps: "all" });
        return;
      }

      // Play immediately — ScrollTrigger + leftover page scroll left the hero at opacity 0.
      const introTl = gsap.timeline();

      introTl
        // Watermark first (subtle)
        .from(".new-first__watermark", {
          autoAlpha: 0,
          scale: 0.6,
          rotation: -8,
          duration: 1.2,
          ease: "power3.out",
        }, 0)

        // Left & Right panels slide in with slight delay
        .from(".new-first__left", {
          autoAlpha: 0,
          x: -introSlide,
          duration: 1.1,
          ease: "power3.out",
        }, 0.2)
        .from(".new-first__right", {
          autoAlpha: 0,
          x: introSlide,
          duration: 1.1,
          ease: "power3.out",
        }, 0.2)

        // Title with character-like pop (y + slight scale)
        .from(".new-first__title", {
          autoAlpha: 0,
          y: 60,
          scale: 0.95,
          duration: 0.9,
          ease: "power3.out",
        }, 0.4)

        // Description + Tagline
        .from(".new-first__desc", {
          autoAlpha: 0,
          y: 30,
          duration: 0.7,
          ease: "power2.out",
        }, "-=0.4")
        .from(".new-first__tagline", {
          autoAlpha: 0,
          y: 25,
          duration: 0.7,
          ease: "power2.out",
        }, "-=0.35")

      

        // Stats stagger
        .from(".new-first__stat", {
          autoAlpha: 0,
          y: 20,
          stagger: 0.12,
          duration: 0.5,
          ease: "power2.out",
        }, "-=0.25")

        // Image container with slight scale + parallax prep
        .from(".new-first__carousel", {
          autoAlpha: 0,
          scale: 0.92,
          y: 40,
          duration: 1.1,
          ease: "power3.out",
        }, 0.3)

        .from(".new-first__caption", {
          autoAlpha: 0,
          y: 25,
          duration: 0.6,
          ease: "power2.out",
        }, "-=0.5");

      // Pills reveal (horizontal stagger with tiny rotation)
      gsap.from(".new-first__pill", {
        scrollTrigger: {
          trigger: ".new-first__pills",
          start: "top 85%",
          once: true,
        },
        autoAlpha: 0,
        y: 40,
        rotation: -6,
        scale: 0.85,
        duration: 0.7,
        stagger: {
          amount: 0.8,
          from: "start",
        },
        ease: "power2.out",
      });

      // === Light parallax (desktop only). Avoid laggy scrub — it feels like stuck scroll. ===
      if (enableImageParallax && imageRef.current) {
        gsap.to(imageRef.current, {
          yPercent: -8,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
            invalidateOnRefresh: true,
          },
        });
      }

      // Pin intentionally disabled — pinning traps page scroll and feels stuck on touch/mouse.

    }, section); // scope to section

    const failSafe = window.setTimeout(() => {
      const left = section.querySelector(".new-first__left");
      if (left && getComputedStyle(left).opacity === "0") {
        gsap.set(
          [
            ".new-first__left",
            ".new-first__right",
            ".new-first__title",
            ".new-first__desc",
            ".new-first__tagline",
            ".new-first__cta",
            ".new-first__stat",
            ".new-first__carousel",
            ".new-first__image-wrap",
            ".new-first__caption",
            ".new-first__pill",
            ".new-first__watermark",
          ],
          { clearProps: "opacity,visibility,transform" },
        );
      }
    }, 1600);

    const onLandingReset = () => {
      window.scrollTo(0, 0);
      gsap.set(
        [
          ".new-first__left",
          ".new-first__right",
          ".new-first__title",
          ".new-first__desc",
          ".new-first__tagline",
          ".new-first__cta",
          ".new-first__stat",
          ".new-first__carousel",
          ".new-first__image-wrap",
          ".new-first__caption",
          ".new-first__pill",
          ".new-first__watermark",
        ],
        { clearProps: "opacity,visibility,transform" },
      );
    };
    window.addEventListener("bme-landing-reset", onLandingReset);

    return () => {
      window.clearTimeout(failSafe);
      window.removeEventListener("bme-landing-reset", onLandingReset);
      ctx.revert();
    };
  }, []);

  return (
    <section className="new-first" ref={sectionRef}>
      <div className="new-first__inner">
        <div className="new-first__left">
          <div className="new-first__watermark" aria-hidden="true">
            <img src={logo} alt="" width={801} height={876} decoding="async" />
          </div>
          <div className="new-first__content">
            <h1 className="new-first__title">
              The <span className="accent">Operating System</span> for
              <br />
              Biomedical Engineering &amp; MedTech Education{" "}
              <span className="accent">.</span>
            </h1>
            <p className="new-first__desc">
              There are two kinds of biomedical engineers and medtech
              professionals. The ones who memorized the degree, and the ones who
              get called when the machine goes down. This is where you become the
              second one.
            </p>
            <p className="new-first__tagline">
              The engineer you&apos;re trying to become is already in here
            </p>
            <button
              className="new-first__cta"
              type="button"
              onClick={handleOperatingSystemAccess}
            >
              Access the Operating System
            </button>
         
          </div>
        </div>

        <div className="new-first__right">
          <div className="new-first__image-wrap" ref={imageRef}>
            <HomeHeroCarousel />
          </div>
          <p className="new-first__caption">
            The world&apos;s first unified Biomedical Engineering &amp; MedTech
            education system. Built to make you the engineer they call.
          </p>
        </div>
      </div>

      <div className="new-first__pills">
        <span className="new-first__pill">
          Master BME Course Curriculum (22 <span className="accent">+</span>)
        </span>
        <span className="new-first__pill">
          Medical Device Library (70 <span className="accent">+</span>)
        </span>
        <span className="new-first__pill">
          BMEssentials Cognitive Engine Series <span className="accent">.</span>
        </span>
        <span className="new-first__pill">
          Custom Visual Illustration Gallery (3,500{" "}
          <span className="accent">+</span>)
        </span>
        <span className="new-first__pill">
          Learning Stack Systems <span className="accent">.</span>
        </span>
        <span className="new-first__pill">
          Expand Your Expertise Business Mastery Series{" "}
          <span className="accent">.</span>
        </span>
        <span className="new-first__pill">
          BMEssence Vault : 162 + Guides
          <span className="accent">.</span>
        </span>
      </div>
    </section>
  );
};

export default NewFirstSection;