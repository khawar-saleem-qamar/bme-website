import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./six.css";
import cardiac_group from "../NewFifthSection/phoneImages/device.png";
import arrow from "../assets/arrow.svg";
import right_above from "../assets/homeHD/newhdSS.png";
import right_above2 from "../assets/homeHD/newhdSS2.png";
import right_down from "../assets/homeHD/newhdSS3.png";
import eq from "../assets/homeHD/newhdSS4.png";
import arrowOr from "../assets/arrowor.png";

gsap.registerPlugin(ScrollTrigger);

const NewSixSection = () => {
  const sectionRef = useRef(null);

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
            trigger: ".new-six__header",
            start: "top 78%",
            once: true,
          },
        })
        .from(".new-six__kicker", {
          autoAlpha: 0,
          y: 44,
          duration: 0.95,
          ease: easeOut,
        })
        .from(
          ".new-six__title",
          {
            autoAlpha: 0,
            y: 36,
            duration: 0.88,
            ease: easeOut,
          },
          "-=0.52"
        );

      gsap
        .timeline({
          scrollTrigger: {
            trigger: ".new-six__content",
            start: "top 72%",
            once: true,
          },
        })
        .fromTo(
          ".new-six__arrow",
          { autoAlpha: 0, scale: 0.55, rotation: 0 },
          {
            autoAlpha: 1,
            scale: 1,
            rotation: 25,
            duration: 0.82,
            ease: easeSnap,
          }
        )
        .from(
          ".new-six__carousel img",
          {
            autoAlpha: 0,
            y: 48,
            scale: 0.97,
            duration: 0.82,
            ease: easeOut,
          },
          "-=0.42"
        )
        .fromTo(
          ".new-six__cta",
          { autoAlpha: 0, scale: 0.88 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.58,
            ease: "back.out(1.45)",
          },
          "-=0.38"
        )
        .from(
          ".new-six__right-title",
          {
            autoAlpha: 0,
            y: 32,
            duration: 0.9,
            ease: easeOut,
          },
          "-=0.45"
        )
        .from(
          ".new-six__screens > img:first-of-type",
          {
            autoAlpha: 0,
            y: 36,
            scale: 0.96,
            duration: 0.75,
            ease: easeOut,
          },
          "-=0.35"
        )
        .from(
          ".new_six_heading_title_six",
          {
            autoAlpha: 0,
            scale: 0.35,
            rotation: -10,
            duration: 0.62,
            ease: "back.out(1.7)",
          },
          "-=0.4"
        )
        .from(
          ".new-six__screens_right_b img",
          {
            autoAlpha: 0,
            y: 28,
            duration: 0.68,
            ease: easeSnap,
          },
          "-=0.32"
        );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="new-six">
      <div className="new-six__inner">
        <div className="new-six__header">
          <p className="new-six__kicker">
            The World's Only Structured{" "}
            <span className="accent">Medical Device Breakdown System.</span>
          </p>
          <h2 className="new-six__title">
            The Medical Device Library<span className="accent">.</span>
          </h2>
        </div>
        {/* <div className="titleNewLIne">
          <p className="new-six__right-title">
            Every medical device. Mastered completely. Not described — understood
            <span className="accent"> 13</span> foundational sections cover how it works, why it works, and what happens when it fails. Then 19 proprietary angles go where no textbook or platform has ever gone — the physics that should make the device impossible, the manufacturer limitations nobody publishes, the silent variables that alter performance without warning, the data the device hides from the clinical team, and the invisible degradation that harms patients before anyone notices.</p>

        </div> */}

        <div className="new-six__content">
          <div className="new-six__left">
            <img
              className="new-six__arrow"
              src={arrowOr}
              alt=""
              aria-hidden="true"
            />
            <img
              className="new-six__arrow six__arrowSecond"
              src={arrowOr}
              alt=""
              aria-hidden="true"
            />
            <div className="new-six__carousel">
              <img src={cardiac_group} alt="Cardiac pacemaker overview" />
            </div>

           
          </div>

          <div className="new-six__right">
<div className="newSixRightP">
   <p>Every device = <span>13</span> engineering sections & <span>19</span> Teaching angles</p>
              <p>
                 The depth engineers gain after years in the field—structured for day one mastery
              </p>
</div>
            <div className="new-six__screens">
              
              <div className="new-six__screens_right_b">
                <img src={right_above} alt="Device section preview" />
                <img src={right_above2} alt="Device section preview" />
              </div>

              <div className="new-six__screens_right_b new-six__screens_right_b2">
                <div className="new_six_heading_title_six">2</div>
                <img className="lastImageSix" src={right_down} alt="Procedure section preview" />
                <div className="new_six_heading_title_six new_six_heading_title_four">4</div>

                <img src={eq} alt="Procedure section preview" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default NewSixSection;
