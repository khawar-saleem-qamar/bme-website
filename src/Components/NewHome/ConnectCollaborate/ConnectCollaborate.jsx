import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import "./connect.css";
import connect_a from "../../NewHome/assets/homeHD/p1.png";
import connect_b from "../../NewHome/assets/homeHD/p2.png";
import connect_c from "../../NewHome/assets/homeHD/p3.png";

gsap.registerPlugin(ScrollTrigger);

const ConnectCollaborate = () => {
  const sectionRef = useRef(null);
  const navigate = useNavigate();

  const handleJoinNetwork = () => {
    const isLoggedIn = !!localStorage.getItem("uid");
    navigate(isLoggedIn ? "/community" : getTasteEntryPath() || "/taste");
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
            trigger: ".connect-collab__inner",
            start: "top 78%",
            once: true,
          },
        })
        .from(".connect-collab__title:not(.connect-collab__title--sub)", {
          autoAlpha: 0,
          y: 44,
          duration: 0.9,
          ease: easeOut,
        })
        .from(
          ".connect-collab__title--sub",
          {
            autoAlpha: 0,
            y: 32,
            duration: 0.82,
            ease: easeOut,
          },
          "-=0.48"
        );

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".connect-collab__grid",
            start: "top 72%",
            once: true,
          },
        })
        .from(".connect-collab__subtitle", {
          autoAlpha: 0,
          y: 28,
          duration: 0.78,
          ease: easeSnap,
        })
        .from(
          ".connect-collab__card",
          {
            autoAlpha: 0,
            y: 52,
            scale: 0.94,
            duration: 0.8,
            stagger: { each: 0.17, from: "center" },
            ease: easeOut,
          },
          "-=0.35"
        )
        .fromTo(
          ".connect-collab__cta",
          { autoAlpha: 0, scale: 0.86 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.56,
            ease: "back.out(1.45)",
          },
          "-=0.28"
        )
        .from(
          ".connect-collab__footer",
          {
            autoAlpha: 0,
            y: 16,
            duration: 0.58,
            ease: easeSnap,
          },
          "-=0.34"
        );

      const { signal } = hoverAbort;
      section.querySelectorAll(".connect-collab__card").forEach((card) => {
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
    <section ref={sectionRef} className="connect-collab">
      <div className="connect-collab__inner">
        <h2 className="connect-collab__title">
          Connect, Collaborate, and Unlock Your Potential
          <span className="assests_name">.</span>
        </h2>
        <h3 className="connect-collab__title connect-collab__title--sub">
          <span className="accent">The Network</span> Every Medical Sector
          Professional Needs<span className="assests_name">.</span>
        </h3>
        <div className="connect-collab__grid">
          <p className="connect-collab__subtitle">
            Join a thriving network where collaboration and connection take
            center stage. Share certifications, showcase research, celebrate
            milestones with peers who understand your field.
          </p>

          <div className="connect-collab__card connect-collab__card--a">
            <img src={connect_a} alt="Professional profile preview" />
          </div>

          <div className="connect-collab__card connect-collab__card--b">
            <img src={connect_b} alt="Experience and education preview" />
          </div>

          <div className="connect-collab__card connect-collab__card--c">
            <img src={connect_c} alt="Certificates and awards preview" />
          </div>

          <div className="connect-collab__cta-wrap">
            <button
              className="connect-collab__cta"
              type="button"
              onClick={handleJoinNetwork}
            >
              Join The Network
            </button>
            <p className="connect-collab__footer">
              Join Thousands of Biomedical Engineers Building Careers Together
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ConnectCollaborate;
