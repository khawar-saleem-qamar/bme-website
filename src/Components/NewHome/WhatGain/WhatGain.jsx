import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./gain.css";
import { homeScrollTrigger } from "../utils/scrollTriggerMobile";
import gain_doc from "../assets/gain_doc.png";
import gain_arrow_point from "../assets/gain_arrow_point.png";
import gain_group_idea from "../assets/gain_group_idea.png";
import gain_hand_shake from "../assets/gain_hand_shake.png";

gsap.registerPlugin(ScrollTrigger);

const WhatGain = () => {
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
      const easeSnap = "power2.out";

      gsap.from(".what-gain__title", {
        scrollTrigger: homeScrollTrigger(".what-gain__title", "top 78%"),
        autoAlpha: 0,
        y: 46,
        duration: 0.95,
        ease: easeOut,
      });

      gsap.from(".what-gain__card", {
        scrollTrigger: homeScrollTrigger(".what-gain__grid", "top 74%"),
        autoAlpha: 0,
        y: 52,
        scale: 0.95,
        x: (index) => (index % 2 === 0 ? -34 : 34),
        rotation: (index) => (index % 2 === 0 ? -2 : 2),
        duration: 0.78,
        stagger: { each: 0.12, from: "start" },
        ease: easeOut,
      });

      gsap
        .timeline({
          scrollTrigger: homeScrollTrigger(
            ".what-gain__discussion-title",
            "top 82%",
          ),
        })
        .from(".what-gain__discussion-title", {
          autoAlpha: 0,
          y: 28,
          duration: 0.75,
          ease: easeOut,
        })
        .from(
          ".what-gain__discussion",
          {
            autoAlpha: 0,
            y: 40,
            scale: 0.98,
            duration: 0.8,
            stagger: 0.22,
            ease: easeOut,
          },
          "-=0.38"
        );

      const { signal } = hoverAbort;
      section.querySelectorAll(".what-gain__card").forEach((card) => {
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
    <section ref={sectionRef} className="what-gain">
      <div className="what-gain__inner">
        <h2 className="what-gain__title">
          What You Gain from the BMEssentia Network
          <span className="assests_name">.</span>
        </h2>

        <div className="what-gain__grid">
          <article className="what-gain__card">
            <img className="what-gain__icon" src={gain_doc} alt="" />
            <h3 className="what-gain__card-title">
              Build a Visible Engineering Portfolio
            </h3>
            <p className="what-gain__card-text">
              Showcase completed certifications, work experiment, research and
              applied projects. Your work isn't buried in a PDF - it's
              structured and seen.
            </p>
          </article>

          <article className="what-gain__card">
            <img
              className="what-gain__icon what-gain__icon_point"
              src={gain_arrow_point}
              alt=""
            />
            <h3 className="what-gain__card-title">
              Career Access &amp; Visibility
            </h3>
            <p className="what-gain__card-text">
              Connect directly with engineers, hiring managers, and founders
              inside MedTech. Credibility compounds when the right people see
              your thinking.
            </p>
          </article>

          <article className="what-gain__card">
            <img
              className="what-gain__icon what-gain__icon_idea"
              src={gain_group_idea}
              alt=""
            />
            <h3 className="what-gain__card-title">Mentorship in Context</h3>
            <p className="what-gain__card-text">
              Ask real device questions. Get resume feedback. Learn how
              engineers 5-10 years ahead actually make decisions under pressure.
            </p>
          </article>

          <article className="what-gain__card">
            <img
              className="what-gain__icon what-gain__icon_shake"
              src={gain_hand_shake}
              alt=""
            />
            <h3 className="what-gain__card-title">
              Collaborative System Learning
            </h3>
            <p className="what-gain__card-text">
              Study in structured groups. Break down devices together. Build
              shared clarity instead of isolated knowledge.
            </p>
          </article>
        </div>

        <h3 className="what-gain__discussion-title">
          Active Discussions This Week.
        </h3>

        <div className="what-gain__discussion">
          <div className="what-gain__discussion-name">Michael K.</div>
          <div className="what-gain__discussion-time">2 hours ago</div>
          <p className="what-gain__discussion-text">
            Just landed an offer at a prestigious medical company! The interview
            question was &quot;Explain T1 vs T2 relaxation and when you'd use
            each for soft tissue imaging.&quot; Literally covered this in the
            Medical Imaging course last week. Walked through gradient echo vs
            spin echo sequences like I'd been working there for years. Thank you
            BMEssentia!
          </p>
          <div className="what-gain__discussion-meta">
            <span className="what-gain__meta-item">
              <span className="what-gain__meta-icon what-gain__meta-icon--like">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9.5 21c-.83 0-1.5-.67-1.5-1.5V11c0-.55.45-1 1-1h2.87l.76-3.83c.1-.5.54-.87 1.05-.87h.44c.66 0 1.18.55 1.13 1.2L15 10h3.6c1.16 0 2.1.94 2.1 2.1 0 .15-.02.3-.06.44l-1.5 5.7c-.25.95-1.11 1.61-2.09 1.61H9.5zM4 11h2.5c.55 0 1 .45 1 1v7.5c0 .83-.67 1.5-1.5 1.5H4c-.83 0-1.5-.67-1.5-1.5V12.5C2.5 11.67 3.17 11 4 11z" />
                </svg>
              </span>
              245 reactions
            </span>
            <span className="what-gain__meta-item">
              <span className="what-gain__meta-icon what-gain__meta-icon--comment">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v9c0 1.1-.9 2-2 2H9l-5 4v-4H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                </svg>
              </span>
              38 comments
            </span>
          </div>
        </div>

        <div className="what-gain__discussion">
          <div className="what-gain__discussion-name">Ahmed S.</div>
          <div className="what-gain__discussion-time">8 hours ago</div>
          <p className="what-gain__discussion-text">
            For anyone considering clinical engineering vs R&amp;D: I made the
            switch from hospital work to device development 2 years ago. The
            Finance Fundamentals course gave me the hospital budget literacy
            that made me valuable on both sides. Happy to answer questions!
          </p>
          <div className="what-gain__discussion-meta">
            <span className="what-gain__meta-item">
              <span className="what-gain__meta-icon what-gain__meta-icon--like">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9.5 21c-.83 0-1.5-.67-1.5-1.5V11c0-.55.45-1 1-1h2.87l.76-3.83c.1-.5.54-.87 1.05-.87h.44c.66 0 1.18.55 1.13 1.2L15 10h3.6c1.16 0 2.1.94 2.1 2.1 0 .15-.02.3-.06.44l-1.5 5.7c-.25.95-1.11 1.61-2.09 1.61H9.5zM4 11h2.5c.55 0 1 .45 1 1v7.5c0 .83-.67 1.5-1.5 1.5H4c-.83 0-1.5-.67-1.5-1.5V12.5C2.5 11.67 3.17 11 4 11z" />
                </svg>
              </span>
              189 reactions
            </span>
            <span className="what-gain__meta-item">
              <span className="what-gain__meta-icon what-gain__meta-icon--comment">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v9c0 1.1-.9 2-2 2H9l-5 4v-4H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                </svg>
              </span>
              53 comments
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default WhatGain;
