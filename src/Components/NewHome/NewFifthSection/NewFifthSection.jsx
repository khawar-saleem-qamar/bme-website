import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import "./five.css";
import phone_group from "./phoneImages/phoneImages/phone.png";
import phone_group3 from "./phoneImages/phoneImages/phone3.png";
import phone_group2 from "./phoneImages/phoneImages/phone2.png";
import phone_group4 from "./phoneImages/phoneImages/phone4.png";
import playstore from "../../../assets/playstore.svg";
import apple from "../../../assets/appleIcon.svg";

gsap.registerPlugin(ScrollTrigger);

const NewFifthSection = () => {
  const sectionRef = useRef(null);
  const navigate = useNavigate();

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

      gsap.timeline({
        scrollTrigger: {
          trigger: ".new-fifth__title",
          start: "top 80%",
          once: true,
        },
      }).from(".new-fifth__title", {
        autoAlpha: 0,
        y: 48,
        duration: 0.95,
        ease: easeOut,
      });

      gsap.from(".new-fifth__grid--learning .new-fifth__card", {
        scrollTrigger: {
          trigger: ".new-fifth__grid--learning",
          start: "top 76%",
          once: true,
        },
        autoAlpha: 0,
        y: 72,
        scale: 0.95,
        duration: 0.74,
        stagger: { each: 0.065, from: "start" },
        ease: easeOut,
      });

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".new-fifth__top-grid",
            start: "top 76%",
            once: true,
          },
        })
        .from(".new-fifth__top-grid > article:first-child", {
          autoAlpha: 0,
          y: 52,
          x: -32,
          duration: 0.85,
          ease: easeOut,
        })
        .from(
          ".new-fifth__top-grid > article:last-child",
          {
            autoAlpha: 0,
            y: 52,
            x: 32,
            duration: 0.85,
            ease: easeOut,
          },
          "-=0.48"
        )
        .from(
          ".new-fifth__card--stores .skipopen",
          {
            autoAlpha: 0,
            y: -18,
            scale: 0.86,
            duration: 0.48,
            stagger: 0.14,
            ease: "back.out(1.35)",
          },
          "-=0.52"
        );

      gsap.from(".new-fifth__card--center", {
        scrollTrigger: {
          trigger: ".new-fifth__card--center",
          start: "top 80%",
          once: true,
        },
        autoAlpha: 0,
        y: 58,
        scale: 0.96,
        duration: 0.88,
        ease: easeOut,
      });

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".new-fifth__bottom",
            start: "top 78%",
            once: true,
          },
        })
        .from(".new-fifth__phones img", {
          autoAlpha: 0,
          y: 52,
          scale: 0.93,
          duration: 1,
          ease: easeOut,
        })
        .from(
          ".new-fifth__cta-text",
          {
            autoAlpha: 0,
            y: 32,
            duration: 0.72,
            ease: easeSnap,
          },
          "-=0.58"
        )
        .fromTo(
          ".new-fifth__cta-btn",
          { autoAlpha: 0, scale: 0.82 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.58,
            ease: "back.out(1.45)",
          },
          "-=0.42"
        )
        .from(
          ".new-fifth__cta-sub",
          {
            autoAlpha: 0,
            y: 18,
            duration: 0.58,
            ease: easeSnap,
          },
          "-=0.36"
        );

      const { signal } = hoverAbort;
      section.querySelectorAll(".new-fifth__card").forEach((card) => {
        const enter = () => {
          gsap.to(card, {
            autoAlpha: 1,
            y: 0,
            scale: 1.015,
            duration: 0.45,
            ease: "power2.out",
            overwrite: "auto",
          });
        };
        const leave = () => {
          gsap.to(card, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.55,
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
    <section ref={sectionRef} id="what-you-get" className="new-fifth">
      <div className="new-fifth__inner">
        <h2 className="new-fifth__title">
          What You Get<span className="accent">.</span>
        </h2>

        <div className="new-fifth__grid new-fifth__grid--learning">
          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--learning">
              LEARNING INFRASTRUCTURE
            </div>
            <h3 className="new-fifth__card-title">
              Master BME Course Curriculum (22+ Expert-
              <br />
              Curated interconnected courses)
            </h3>
            <p className="new-fifth__card-text">
              Master every core biomedical discipline with step-by-step,
              visually immersive learning--crafted and taught by real engineers
              and clinical experts. Go deeper than any textbook or YouTube video
              and finally connect the dots across every system.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--learning">
              LEARNING INFRASTRUCTURE
            </div>
            <h3 className="new-fifth__card-title">
              The World's First Interactive Medical
              <br />
              Device Library
            </h3>
            <p className="new-fifth__card-text">
              70+ medical devices broken down at a depth that does not exist
              anywhere else in biomedical engineering education. Every device
              deconstructed across 13 engineering sections and deepened through
              19 proprietary angles — from the physics that should make it
              impossible to the failures nobody warns you about and the thinking
              that solves them. Each device includes a complete visual booklet,
              custom illustrations, and integrated assessments. This is not a
              device overview. This is device mastery.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--cognitive">
              COGNITIVE ADVANTAGE
            </div>
            <h3 className="new-fifth__card-title">
              BMEssentials Series: The Cognitive Engine
              <br />
              (Founder Taught)
            </h3>
            <p className="new-fifth__card-text">
              The cognitive side of biomedical engineering that no university
              teaches. Filmed lectures, annotated presentations, and execution
              playbooks that diagnose why the field feels impossible, dismantle
              the study habits keeping you stuck, and install the thinking
              systems, learning protocols, and career strategy that compress
              years of struggle into structured mastery.
            </p>
          </article>
          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--career">
              CAREER DEVELOPMENT
            </div>
            <h3 className="new-fifth__card-title">The BMEssence Vault</h3>
            <p className="new-fifth__card-text">
              162+ masterclass guides that tear open every major medical device
              at the engineering level, hand you complete mastery of this
              industry's machinery — how its devices work, how its money moves,
              how its markets operate, and how its careers are built — so that
              you understand and control this industry from all 4 aspects, its
              devices, its money, its power & its politics.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--learning">
              LEARNING INFRASTRUCTURE
            </div>
            <h3 className="new-fifth__card-title">Learning Stack System</h3>
            <p className="new-fifth__card-text">
              Design your own 30-day specialization inside biomedical
              engineering. Choose the niche you want to master, align the right
              courses, devices, and assessments around it, and build focused
              depth instead of scattered exposure. Each cycle is structured,
              intentional, and cumulative--so you don't just study more, you
              master one domain at a time.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--learning">
              LEARNING INFRASTRUCTURE
            </div>
            <h3 className="new-fifth__card-title">
              3,500+ Custom Visual illustration Gallery
            </h3>
            <p className="new-fifth__card-text">
              Explore concepts through stunning, interactive visuals. Each
              handcrafted illustration simplifies the complex--so you actually
              "get it". Every illustration includes a one-tap "detailed
              explanation" feature--just tap and instantly access a full,
              expertly written breakdown of the illustration, context and every
              concept inside.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--learning">
              LEARNING INFRASTRUCTURE
            </div>
            <h3 className="new-fifth__card-title">
              13,000+ Exam-Ready Practice
              <br />
              Question Gallery
            </h3>
            <p className="new-fifth__card-text">
              Test yourself on realistic, BME-specific questions--no random
              trivia here. Practice with the same rigor, format, and challenge
              as real-world exams, across every medical system and technology in
              5 different question formats.
            </p>
          </article>
        
          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--career">
              CAREER DEVELOPMENT
            </div>
            <h3 className="new-fifth__card-title">
              Business Mastery Expand Your Expertise
              <br />
              Series.
            </h3>
            <p className="new-fifth__card-text">
              Master the art of selling for biomedical engineering. Finance for
              Biomedical engineering & and medical device logistics, supply
              chain, regulations and trade. Unlock MedTech power skills no
              classroom or lecture covers. Get industry-ready to lead, scale,
              and launch your BME career.
            </p>
          </article>
            <article className="new-fifth__card">
            <div className="new-fifth__pill pill--platform">
              PLATFORM FEATURES
            </div>
            <h3 className="new-fifth__card-title">
              Your BMEssentia Assistant
            </h3>
            <p className="new-fifth__card-text">
             The world's first AI built exclusively for biomedical engineering. Upload any image — a device diagram, an equation, a slide you don't understand — and get an instant expert-level explanation in the style you choose. Technical depth, dummy terms, or anything in between. Ask device questions, career questions, concept breakdowns, or anything else. Always on. Always with you. Always yours.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--career">
              CAREER DEVELOPMENT
            </div>
            <h3 className="new-fifth__card-title">
              Your Own Professional MedTech Portfolio
              <br />
              Builder
            </h3>
            <p className="new-fifth__card-text">
              Build and showcase your BME journey. Stand out with a dynamic,
              achievement-driven profile--your credentials, progress, and
              expertise all in one place to impress recruiters, colleagues, and
              mentors.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--career">
              CAREER DEVELOPMENT
            </div>
            <h3 className="new-fifth__card-title">
              Private Global BME Community
            </h3>
            <p className="new-fifth__card-text">
              Belong to the world's only private network just for biomedical
              engineers, innovators, and medtech leaders. No noise. No off-topic
              spam. Just real conversations and connections that elevate your
              future.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--career">
              CAREER DEVELOPMENT
            </div>
            <h3 className="new-fifth__card-title">
              Connect & Grow with True Peers
            </h3>
            <p className="new-fifth__card-text">
              Add friends and chat with BME minds worldwide. Every connection is
              a step closer to breakthrough projects, internships, and career
              opportunities.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--platform">
              PLATFORM FEATURES
            </div>
            <h3 className="new-fifth__card-title">
              Daily Biomedical Innovation News
            </h3>
            <p className="new-fifth__card-text">
              Stay ahead of the curve with curated, digestible daily news and
              updates on the latest and greatest in biomedical technology, right
              inside your dashboard.
            </p>
          </article>

          <article className="new-fifth__card">
            <div className="new-fifth__pill pill--cognitive">
              COGNITIVE ADVANTAGE
            </div>
            <h3 className="new-fifth__card-title">
              Real-Time AI Voice Narration
            </h3>
            <p className="new-fifth__card-text">
              Too busy to read? Instantly listen to any lesson, slide, or
              term--AI-powered audio narration lets you learn anytime, anywhere,
              hands-free.
            </p>
          </article>
        </div>

        <div className="new-fifth__top-grid">
          <article className="new-fifth__card new-fifth__card--wide">
            <div className="new-fifth__pill pill--cognitive">
              COGNITIVE ADVANTAGE
            </div>
            <h3 className="new-fifth__card-title">
              Built-In Digital Notepad for Effortless
              <br />
              Learning
            </h3>
            <p className="new-fifth__card-text">
              Jot ideas, synthesize concepts, save highlights--your learning is
              always captured, organized, and searchable, directly inside every
              lesson.
            </p>
          </article>

          <article className="new-fifth__card new-fifth__card--wide new-fifth__card--stores">
            <div className="socialLogin social_login_new_fifith_cards">
              <img className="skipopen" src={playstore} alt="Playstore" />
              <img className="skipopen" src={apple} alt="Apple Store" />
            </div>
            <div className="new-fifth__pill pill--platform">
              PLATFORM FEATURES
            </div>
            <h3 className="new-fifth__card-title">
              BMEssentia Mobile App: Your Ecosystem On
              <br />
              The Go
            </h3>
            <p className="new-fifth__card-text">
              All your courses, devices, community, and tools--accessible
              seamlessly from your phone or tablet. Real learning, in real time,
              wherever you are.
            </p>
          </article>
        </div>

        <article className="new-fifth__card new-fifth__card--center">
          <div className="new-fifth__pill pill--platform">
            PLATFORM FEATURES
          </div>
          <h3 className="new-fifth__card-title">
            Essentia Points & Reward System
          </h3>
          <p className="new-fifth__card-text">
            Earn Essentia Points through daily engagement, completed stacks,
            streak consistency, and real progress. Track your growth, unlock
            tier status, access exclusive perks, and compound discipline over
            time. Your effort is measured, your consistency is rewarded, and
            your mastery becomes visible.
          </p>
        </article>

        <div className="new-fifth__bottom">
          <div className="new-fifth__phones">
            <img className="newFifth1" src={phone_group} alt="Mobile app previews" />
            <img className="newFifth2" src={phone_group2} alt="Mobile app previews" />
            <img className="newFifth3" src={phone_group3} alt="Mobile app previews" />
            <img className="newFifth4" src={phone_group4} alt="Mobile app previews" />
          </div>
          <div className="new-fifth__cta">
            <p className="new-fifth__cta-text">
              Everything You Need to Master Biomedical Engineering.
              <br />
              One Structured System. One Decision.
            </p>
            <button
              className="new-fifth__cta-btn"
              type="button"
              onClick={() => navigate("/signup")}
            >
              Start Your 7-Day Free Trial
            </button>
            <p className="new-fifth__cta-sub">
              No credit card required{" "}
              <div className="new-fifth__cta-sub_dot"></div> Full platform
            
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default NewFifthSection;
