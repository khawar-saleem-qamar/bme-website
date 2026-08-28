import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import "./full.css";
import integrate_img from "../../NewHome/assets/homeHD/courses.png";
import orange_arrow from "../assets/orange_arrow.svg";
import orange_arrow_curve from "../assets/orange_arrow_curve.png";

gsap.registerPlugin(ScrollTrigger);

const DESIGN_CANVAS_WIDTH = 800;

const FullyIntegratedA = () => {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const navigate = useNavigate();

  const handleStartJourney = () => {
    const isLoggedIn = !!localStorage.getItem("uid");
    navigate(isLoggedIn ? "/courses" : getTasteEntryPath() || "/taste");
  };

  // Keep arrows over the image at original % positions; scale size with canvas width.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) return;

    const updateOverlayScale = () => {
      const width = canvas.offsetWidth || DESIGN_CANVAS_WIDTH;
      const scale = Math.min(1, Math.max(0.28, width / DESIGN_CANVAS_WIDTH));
      canvas.style.setProperty("--overlay-scale", String(scale));
    };

    updateOverlayScale();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateOverlayScale)
        : null;

    if (resizeObserver) {
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener("resize", updateOverlayScale);
    }

    if (image.complete) {
      updateOverlayScale();
    } else {
      image.addEventListener("load", updateOverlayScale);
    }

    return () => {
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener("resize", updateOverlayScale);
      }
      image.removeEventListener("load", updateOverlayScale);
    };
  }, []);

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

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".fully-integrated__title",
            start: "top 78%",
            once: true,
          },
        })
        .from(".fully-integrated__title", {
          autoAlpha: 0,
          y: 48,
          duration: 0.95,
          ease: easeOut,
        })
        .from(
          ".fully-integrated__subtitle",
          {
            autoAlpha: 0,
            y: 28,
            duration: 0.8,
            ease: easeSnap,
          },
          "-=0.48"
        );

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".fully-integrated__panel-wrap",
            start: "top 72%",
            once: true,
          },
        })
        .from(".fully-integrated__count", {
          autoAlpha: 0,
          x: -24,
          duration: 0.55,
          ease: easeOut,
        })
        .from(
          ".fully-integrated__panel",
          {
            autoAlpha: 0,
            y: 50,
            scale: 0.96,
            duration: 0.82,
            ease: easeOut,
          },
          "-=0.22"
        )
        .from(
          ".fully-integrated__image",
          {
            autoAlpha: 0,
            y: 36,
            scale: 1.03,
            duration: 0.85,
            ease: easeOut,
          },
          "-=0.52"
        )
        .from(
          ".fully-integrated__note",
          {
            autoAlpha: 0,
            y: 22,
            duration: 0.72,
            ease: easeSnap,
          },
          "-=0.28"
        )
        .fromTo(
          ".fully-integrated__cta",
          { autoAlpha: 0, scale: 0.88 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.58,
            ease: "back.out(1.45)",
          },
          "-=0.36"
        );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="fully-integrated">
      <div className="fully-integrated__inner">
        <h2 className="fully-integrated__title">
          <span className="accent">22+ Fully Integrated</span> Biomedical
          Engineering Mastery Courses.
        </h2>
        <p className="fully-integrated__subtitle">
          Each course builds into the next &mdash; linking physiology to
          devices, physics to imaging, signals to diagnosis, electronics to
          control, <br /> and theory to clinical reality.
        </p>

        <div className="fully-integrated__panel-wrap">
          <div className="fully-integrated__count">8/22</div>
          <div className="fully-integrated__panel">
            <div
              ref={canvasRef}
              className="fully-integrated__canvas"
              style={{ "--overlay-scale": 1 }}
            >
              <img
                ref={imageRef}
                className="fully-integrated__image"
                src={integrate_img}
                alt="Integrated biomedical engineering curriculum map"
              />

              <img
                className="fully-integrated__arrow fully-integrated__arrow--top-1"
                src={orange_arrow}
                alt=""
                aria-hidden="true"
                width={84}
                height={25}
              />
              <img
                className="fully-integrated__arrow fully-integrated__arrow--top-2"
                src={orange_arrow}
                alt=""
                aria-hidden="true"
                width={84}
                height={25}
              />
              <img
                className="fully-integrated__arrow fully-integrated__arrow--top-3"
                src={orange_arrow}
                alt=""
                aria-hidden="true"
                width={84}
                height={25}
              />

              <img
                className="fully-integrated__arrow fully-integrated__arrow--bottom-1"
                src={orange_arrow}
                alt=""
                aria-hidden="true"
                width={84}
                height={25}
              />
              <img
                className="fully-integrated__arrow fully-integrated__arrow--bottom-2"
                src={orange_arrow}
                alt=""
                aria-hidden="true"
                width={84}
                height={25}
              />
              <img
                className="fully-integrated__arrow fully-integrated__arrow--bottom-3"
                src={orange_arrow}
                alt=""
                aria-hidden="true"
                width={84}
                height={25}
              />

              <img
                className="fully-integrated__curve fully-integrated__curve--left"
                src={orange_arrow_curve}
                alt=""
                aria-hidden="true"
              />
              <img
                className="fully-integrated__curve fully-integrated__curve--right"
                src={orange_arrow_curve}
                alt=""
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <p className="fully-integrated__note">
          Built using our Patented <span className="accent">Systems-First</span>{" "}
          Learning Architecture.
        </p>

        <button
          className="fully-integrated__cta"
          type="button"
          onClick={handleStartJourney}
        >
          Start Your Integrated Learning Journey
        </button>
      </div>
    </section>
  );
};

export default FullyIntegratedA;
