import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import "./types.css";
import { homeScrollTrigger } from "../utils/scrollTriggerMobile";
import crown from "../../../B2B/assets/crown.png";

gsap.registerPlugin(ScrollTrigger);

const LicenseTwotypes = () => {
  const sectionRef = useRef(null);
  const navigate = useNavigate();

  const handleLicenseSelect = () => {
    const isLoggedIn = !!localStorage.getItem("uid");
    navigate(isLoggedIn ? "/learn-institutional-license" : "/login");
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
          scrollTrigger: homeScrollTrigger(
            ".license-two-types-heading",
            "top 78%",
          ),
        })
        .from(".license-two-types-heading h2", {
          autoAlpha: 0,
          y: 44,
          duration: 0.92,
          ease: easeOut,
        })
        .from(
          ".license-two-types-subtext",
          {
            autoAlpha: 0,
            y: 26,
            duration: 0.78,
            ease: easeSnap,
          },
          "-=0.45"
        );

      gsap
        .timeline({
          scrollTrigger: homeScrollTrigger(
            ".license-two-types-cards",
            "top 72%",
          ),
        })
        .from(".license-two-types-card-wrap", {
          autoAlpha: 0,
          y: 52,
          scale: 0.96,
          x: (index) => (index === 0 ? -44 : 44),
          duration: 0.85,
          stagger: 0.22,
          ease: easeOut,
        })
        .from(
          ".license-two-types-item",
          {
            autoAlpha: 0,
            x: -14,
            duration: 0.38,
            stagger: 0.035,
            ease: easeSnap,
          },
          "-=0.55"
        )
        .fromTo(
          ".license-two-types-crown img",
          { autoAlpha: 0, scale: 0.45, rotation: 0 },
          {
            autoAlpha: 1,
            scale: 1,
            rotation: 30,
            duration: 0.55,
            ease: "back.out(1.4)",
          },
          "-=0.65"
        )
        .fromTo(
          ".license-two-types-action button",
          { autoAlpha: 0, scale: 0.88 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.52,
            stagger: 0.14,
            ease: "back.out(1.45)",
          },
          "-=0.45"
        );

      gsap.from(".license-two-types-footer-block", {
        scrollTrigger: homeScrollTrigger(
          ".license-two-types-footer",
          "top 86%",
        ),
        autoAlpha: 0,
        y: 28,
        duration: 0.72,
        stagger: 0.18,
        ease: easeOut,
      });

      const { signal } = hoverAbort;
      section
        .querySelectorAll(".license-two-types-card-wrap")
        .forEach((wrap) => {
          const enter = () => {
            gsap.to(wrap, {
              autoAlpha: 1,
              y: 0,
              scale: 1.01,
              duration: 0.4,
              ease: "power2.out",
              overwrite: "auto",
            });
          };
          const leave = () => {
            gsap.to(wrap, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.48,
              ease: "power3.out",
              overwrite: "auto",
            });
          };
          wrap.addEventListener("mouseenter", enter, { signal });
          wrap.addEventListener("mouseleave", leave, { signal });
        });
    }, section);

    return () => {
      hoverAbort.abort();
      ctx.revert();
    };
  }, []);

  return (
    <section ref={sectionRef} className="license-two-types-root">
      <div className="license-two-types-inner">
        <div className="license-two-types-heading">
          <h2>
            License Types<span>.</span>
          </h2>
          <p className="license-two-types-subtext">
           Learning content, depth, and all platform features are identical across all licenses. Institutional control &  <br/>visibility is what changes
          </p>
        </div>

        <div className="license-two-types-cards">
          <div className="license-two-types-card-wrap">
            <div className="license-two-types-card">
              <div className="license-two-types-card-header">
                <div className="license-two-types-chip">Advanced License</div>
                <div className="license-two-types-tagline">
                  Full BMEssentia access with essential organizational <br />
                  oversight.
                </div>
              </div>

              <div className="license-two-types-list">
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>
                    Access to the BMEssentia platform and Application.
                  </span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Organizational dashboard & seat management.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Progress tracking & completion visibility.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Standard BMEssentia certificates.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Contract-based learning pathway control.</span>
                </div>
              </div>

              <div className="license-two-types-foot">
                Designed for institutions that need clarity, structure, and
                <br />
                control without complexity.
              </div>
            </div>

            <div className="license-two-types-action">
              <button type="button" onClick={handleLicenseSelect}>
                Select Advanced License
              </button>
            </div>
          </div>

          <div className="license-two-types-card-wrap">
            <div className="license-two-types-card license-two-types-card--enterprise">
              <div className="license-two-types-crown">
                <img src={crown} alt="Enterprise" />
              </div>

              <div className="license-two-types-card-header">
                <div className="license-two-types-chip license-two-types-chip--enterprise">
                  Enterprise License
                </div>
                <div className="license-two-types-tagline">
                  Advanced institutional access with expanded visibility,
                  <br />
                  reporting, and governance.
                </div>
              </div>

              <div className="license-two-types-list">
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Everything included in the Advanced License.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Time-based engagement analytics (trends over time).</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Completion and progress trend visibility.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Engagement rankings across users and content.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Deeper time-spent insights at the aggregate level.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Exportable reports (CSV / PDF) for internal use.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Branded certificates with organization identity.</span>
                </div>
                <div className="license-two-types-item">
                  <span className="license-two-types-dot"></span>
                  <span>Priority support and flexible contract configuration.</span>
                </div>
              </div>

              <div className="license-two-types-foot">
                Enterprise enhances insight and reporting without <br />
                altering the learning experience.
              </div>
            </div>

            <div className="license-two-types-action license-two-types-action--enterprise">
              <button type="button" onClick={handleLicenseSelect}>
                Select Enterprise License
              </button>
            </div>
          </div>
        </div>

        <div className="license-two-types-footer">
          <div className="license-two-types-footer-block">
            <div className="license-two-types-footer-title">
              Both Support all contract timeframes:
            </div>
            <div className="license-two-types-footer-text">
              <span>•</span> 1 month <span>•</span> 3 months <span>•</span> 1
              year
            </div>
          </div>
          <div className="license-two-types-footer-block">
            <div className="license-two-types-footer-title">
              Both Support all learning pathways:
            </div>
            <div className="license-two-types-footer-text">
              <span>•</span> Full access <span>•</span> Device Library focused{" "}
              <span>•</span> Course focused <br /> <span>•</span> Custom stack
              creation <span>•</span> Prebuilt stacks
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default LicenseTwotypes;
