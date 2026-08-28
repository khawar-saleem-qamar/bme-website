import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./bmeexperience.css";
import login from "../assets/login.webp";
import dashboard from "../assets/dashboard.webp";
import stack from "../assets/stack.webp";
import quiz from "../assets/quiz.webp";
import module from "../assets/module.webp";
import course from "../assets/course.webp";
import bmessential from "../assets/homeHD/bmessence.png";
import bmessence from "../../NewHome/assets/homeHD/mod2.png";
import phone from "../assets/phones.webp";
import arrow from "../assets/orange_arrow.svg";
import curvedArrow from "../assets/orange_arrow_curve.png";

gsap.registerPlugin(ScrollTrigger);

export default function BmeExperience() {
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

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".bmeExp__header",
            start: "top 78%",
            once: true,
          },
        })
        .from(".bmeExp__header h1", {
          autoAlpha: 0,
          y: 44,
          duration: 0.92,
          ease: easeOut,
        })
        .from(
          ".bmeExp__header p",
          {
            autoAlpha: 0,
            y: 26,
            duration: 0.78,
            ease: easeSnap,
          },
          "-=0.48"
        );

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".bmeExp__rows",
            start: "top 72%",
            once: true,
          },
        })
        .from(".bmeExp__item", {
          autoAlpha: 0,
          y: 52,
          scale: 0.95,
          duration: 0.76,
          stagger: 0.1,
          ease: easeOut,
        })
        .from(
          ".bmeExp__arrow",
          {
            autoAlpha: 0,
            duration: 0.4,
            stagger: { each: 0.07, from: "random" },
            ease: "back.out(1.35)",
          },
          "-=1.05"
        )
        .from(
          ".bmeExp__curvedArrow",
          {
            autoAlpha: 0,
            duration: 0.48,
            stagger: 0.18,
            ease: easeSnap,
          },
          "-=0.4"
        );

      const { signal } = hoverAbort;
      section.querySelectorAll(".bmeExp__item").forEach((item) => {
        const enter = () => {
          gsap.to(item, {
            autoAlpha: 1,
            y: 0,
            scale: 1.015,
            duration: 0.4,
            ease: "power2.out",
            overwrite: "auto",
          });
        };
        const leave = () => {
          gsap.to(item, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.5,
            ease: "power3.out",
            overwrite: "auto",
          });
        };
        item.addEventListener("mouseenter", enter, { signal });
        item.addEventListener("mouseleave", leave, { signal });
      });
    }, section);

    return () => {
      hoverAbort.abort();
      ctx.revert();
    };
  }, []);

  return (
    <section ref={sectionRef} className="bmeExp">
      <div className="bmeExp__header">
        <h1>
          Inside the <span>BMEssentia Experience</span>.
        </h1>
        <p>See exactly how structure replaces chaos from day one.</p>
      </div>

      <div className="bmeExp__rows">
        <div className="bmeExp__row">
          <div className="bmeExp__item">
            <h3>Login Screen</h3>
            <div className="bmeExp__imageFrame">
              <img src={login} alt="Login screen" />
            </div>
          </div>
          <img className="bmeExp__arrow" src={arrow} alt="Arrow" />
          <div className="bmeExp__item">
            <h3>Dashboard</h3>
            <div className="bmeExp__imageFrame">
              <img src={dashboard} alt="Dashboard" />
            </div>
          </div>
          <img className="bmeExp__arrow" src={arrow} alt="Arrow" />
          <div className="bmeExp__item">
            <h3>View your Stack</h3>
            <div className="bmeExp__imageFrame">
              <img src={stack} alt="Stack interface" />
            </div>
          </div>
        </div>

        <div className="bmeExp__row">
          <div className="bmeExp__item">
            <h3>Quiz Screen</h3>
            <div className="bmeExp__imageFrame">
              <img src={quiz} alt="Quiz screen" />
            </div>
          </div>
          <img
            className="bmeExp__arrow bmeExp__arrow--left"
            src={arrow}
            alt="Arrow"
          />
          <div className="bmeExp__item">
            <h3>Device Module View</h3>
            <div className="bmeExp__imageFrame">
              <img src={module} alt="Device module view" />
            </div>
          </div>
          <img
            className="bmeExp__arrow bmeExp__arrow--left"
            src={arrow}
            alt="Arrow"
          />
          <div className="bmeExp__item">
            <h3>Continue Learning Course</h3>
            <div className="bmeExp__imageFrame">
              <img src={course} alt="Course view" />
            </div>
          </div>
        </div>

        <div className="bmeExp__row bmeExp__row--bottom">
          <div className="bmeExp__item">
            <h3>Essentials Module</h3>
            <div className="bmeExp__imageFrame">
              <img src={bmessence} alt="Essentials module" />
            </div>
          </div>
          <img className="bmeExp__arrow bmeExp__arrow2" src={arrow} alt="Arrow" />

          <div className="bmeExp__item">
            <h3>Essence Guide</h3>
            <div className="bmeExp__imageFrame">
              <img src={bmessential} alt="Essentials module" />
            </div>
          </div>
         

        </div>
        <div className="bmeExp__row bmeExp__row--bottom bmeExp__row--bottom2">
                    <div className="bmeExp__item bmeExp__item--phones">
            <div className="bmeExp__imageFrame bmeExp__imageFrame--phones">
              <img src={phone} alt="Mobile app screens" />
            </div>
          </div>
           <div className=" bmeExp__item--transition">
            <h3>Mobile App Transition</h3>
           
            <button className="bmeExp__cta" type="button">
              Start your Experience
            </button>
          </div>
        </div>
      </div>

      <img
        className="bmeExp__curvedArrow"
        src={curvedArrow}
        alt="Curved arrow"
      />
      <img
        className="bmeExp__curvedArrow bmeExp__curvedArrow2"
        src={curvedArrow}
        alt="Curved arrow"
      />
      <img
        className="bmeExp__curvedArrow bmeExp__curvedArrow3"
        src={curvedArrow}
        alt="Curved arrow"
      />
    </section>
  );
}