import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import sliderArrowLeft from "../../../assets/sliderArrowLeft.svg";
import sliderArrowRight from "../../../assets/sliderArrowRight.svg";
import "./care.css";

gsap.registerPlugin(ScrollTrigger);

const primaryTestimonials = [
  {
    name: "Omar H.",
    role: "Biomedical Engineering Student",
    text: "I used to study chapters. Now I study systems. BMEssentia forced me to connect physiology to device to physics to outcome every time. After one 30-day stack, I stopped memorizing and started reasoning. Biomedical engineering finally made structural sense.",
    tag: "Concept retention doubled",
  },
  {
    name: "Asma W.",
    role: "Junior Clinical Engineer",
    text: "Before BMEssentia, I knew facts. Under pressure, I hesitated. The stack structure trained me to isolate the controlling variable inside a device fast. Now I decide with logic, not guesswork.",
    tag: "Faster troubleshooting",
  },
  {
    name: "Daniel M.",
    role: "ICU Biomedical Technician",
    text: "I used to freeze when monitors showed irregular patterns. Too many numbers, too much noise. The cognitive modules trained me to filter artifact from physiology before reacting. I don't panic anymore. I assess, isolate, and act.",
    tag: "Higher confidence in critical settings",
  },
  {
    name: "Sara K.",
    role: "Biomedical Engineering Graduate",
    text: "In interviews, I stopped repeating definitions. I started explaining failure logic, tradeoffs, and system behavior. The conversation shifted immediately. I wasn't trying to impress them. I was thinking like an engineer.",
    tag: "Stronger technical interviews",
  },
];

const secondaryTestimonials = [
  {
    name: "Marcus T.",
    role: "Clinical Engineering Manager",
    text: "Device manuals used to overwhelm me. Now I open a system and immediately map what drives it, what fails first, and what protects the patient. The structured breakdown changed how I approach equipment entirely.",
    tag: "Faster device analysis",
  },
  {
    name: "Jennifer K.",
    role: "Biomedical Engineering Student",
    text: "I failed Instrumentation twice. Memorized formulas, passed practice exams, but completely froze on the actual test. Used BMEssentia for 30 days before my retake - the visual diagrams made everything click that my professor couldn't explain. Got an A-. First time I actually understood WHY sensors work, not just how to calculate their specs.",
    tag: "Visual learning breakthrough",
  },
  {
    name: "Dr. Dave Nguyen",
    role: "Hospital Biomedical Technician",
    text: "The BMEssentials cognitive modules are what I wish someone taught me in year one. \"Signal vs Noise\" alone changed how I approach clinical data. I used to panic when ICU monitors showed irregular patterns - now I systematically filter artifact from real physiological changes. This isn't content. It's mental architecture.",
    tag: "Mental model mastery",
  },
  {
    name: "Mohammed R.",
    role: "R&D Engineer",
    text: "I mentioned the Medical Device Import/Export course in my interview. The hiring manager asked specific questions about FDA 510k vs CE Mark pathways. I answered them all because I'd just completed that exact module. She actually said, \"Most candidates can't explain regulatory frameworks this clearly.\" Got the offer two days later.",
    tag: "Regulatory knowledge advantage",
  },
  {
    name: "Hasan K.",
    role: "Hospital CFO",
    text: 'The Finance Fundamentals course changed my career trajectory. I went from "engineer who designs devices" to "engineer who speaks hospital CFO language." Now I justify equipment purchases, navigate procurement committees, and understand ROI models. This knowledge literally doubled my salary in 18 months.',
    tag: "Career trajectory shift",
  },
  {
    name: "Mark Kowalski",
    role: "Biomedical Engineering Student",
    text: 'I graduated with a 3.8 GPA but couldn\'t answer "what if" questions during my first internship. I knew equations, not device behavior. BMEssentia\'s visuals changed that. At my Medtronic interview, I explained ventilator failure modes in under 2 minutes. The hiring manager said, "Most candidates can\'t do that. When can you start?" Offer came the next day.',
    tag: "Job offer secured",
  },
];

const featuredTestimonial = {
  name: "Carlos R.",
  role: "Lead Biomedical Engineer",
  text: "BMEssentia isn\u2019t just better than my university courses. It\u2019s a completely different category. My professors taught fragmented subjects. BMEssentia taught me how to think like a biomedical engineer. The cognitive modules on \u201CSystem Entry Points\u201D and \u201CJudgment Under Disturbance\u201D are worth more than entire semesters of lectures. This is the education I wish I had from day one.",
  tag: "Career trajectory shift",
  featured: true,
};

const allSliderTestimonials = [
  ...primaryTestimonials,
  ...secondaryTestimonials,
  featuredTestimonial,
];

const SliderArrow = ({ direction, onClick, className }) => (
  <button
    className={`dont-care__slider-arrow dont-care__slider-arrow--${direction} ${className || ""}`}
    onClick={onClick}
    aria-label={direction === "left" ? "Previous" : "Next"}
  >
    <img
      src={direction === "left" ? sliderArrowLeft : sliderArrowRight}
      alt=""
    />
  </button>
);

const stats = [
  {
    value: "2.3",
    suffix: "x",
    suffixClass: "dont-care__stat-suffix--blue",
    label: "Faster Career Advancement",
  },
  {
    value: "92",
    suffix: "%",
    suffixClass: "dont-care__stat-suffix--orange",
    label: "BMEssentia User Pass Rate",
  },

  {
    value: "73",
    suffix: "%",
    suffixClass: "dont-care__stat-suffix--orange",
    label: "BMEssentia User Job Placement",
  },
];

const DontCareSection = ({ enableSlider }) => {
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
            trigger: ".dont-care__header",
            start: "top 78%",
            once: true,
          },
        })
        .from(".dont-care__title", {
          autoAlpha: 0,
          y: 44,
          duration: 0.92,
          ease: easeOut,
        })
        .from(
          ".dont-care__subtitle",
          {
            autoAlpha: 0,
            y: 26,
            duration: 0.78,
            ease: easeSnap,
          },
          "-=0.45"
        );

      gsap.from(
        ".dont-care__grid:not(.dont-care__grid--secondary) .dont-care__card",
        {
          scrollTrigger: {
            trigger: ".dont-care__grid:not(.dont-care__grid--secondary)",
            start: "top 76%",
            once: true,
          },
          autoAlpha: 0,
          y: 48,
          // scale: 0.96,
          x: (index) => (index % 2 === 0 ? -28 : 28),
          rotation: (index) => (index % 2 === 0 ? -1.5 : 1.5),
          duration: 0.78,
          stagger: 0.14,
          ease: easeOut,
        }
      );

      gsap.from(".dont-care__grid--secondary .dont-care__card", {
        scrollTrigger: {
          trigger: ".dont-care__grid--secondary",
          start: "top 78%",
          once: true,
        },
        autoAlpha: 0,
        y: 40,
        // scale: 0.97,
        duration: 0.72,
        stagger: { each: 0.09, from: "start" },
        ease: easeOut,
      });

      gsap.from(".dont-care__featured", {
        scrollTrigger: {
          trigger: ".dont-care__featured",
          start: "top 76%",
          once: true,
        },
        autoAlpha: 0,
        y: 52,
        scale: 0.98,
        duration: 0.9,
        ease: easeOut,
      });

      gsap.from(".dont-care__stat", {
        scrollTrigger: {
          trigger: ".dont-care__stats",
          start: "top 82%",
          once: true,
        },
        autoAlpha: 0,
        y: 36,
        scale: 0.94,
        duration: 0.7,
        stagger: { each: 0.11, from: "center" },
        ease: easeOut,
      });

      const { signal } = hoverAbort;
      section.querySelectorAll(".dont-care__card, .dont-care__featured").forEach((el) => {
        const enter = () => {
          gsap.to(el, {
            autoAlpha: 1,
            duration: 0.4,
            ease: "power2.out",
            overwrite: "auto",
          });
        };
        const leave = () => {
          gsap.to(el, {
            autoAlpha: 1,
            y: 0,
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

  const sliderSettings = {
    dots: false,
    infinite: true,
    speed: 500,
    slidesToShow: 2,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: 2000,
    prevArrow: <SliderArrow direction="left" />,
    nextArrow: <SliderArrow direction="right" />,
    responsive: [
      {
        breakpoint: 900,
        settings: { slidesToShow: 1, slidesToScroll: 1 },
      },
    ],
  };

  const renderCard = (item) => (
    <article
      className={`dont-care__card${item.featured ? " dont-care__card--featured-slide" : ""}`}
      key={item.name}
    >
      {item.featured && (
        <div className="dont-care__featured-badge">Featured Success Story</div>
      )}
      <div className="dont-care__card-top">
        <div>
          <div className="dont-care__name">{item.name}</div>
          <div className="dont-care__role">{item.role}</div>
        </div>
        <div className="dont-care__stars">★★★★★</div>
      </div>
      <p className="dont-care__text">{item.text}</p>
      <div
        className={`dont-care__tag${item.featured ? " dont-care__tag--blue" : ""}`}
      >
        {item.tag}
      </div>
    </article>
  );

  return (
    <section
      ref={sectionRef}
      className={`dont-care${enableSlider ? " dont-care--slider-mode" : ""}`}
    >
      <div className="dont-care__inner">
        <div className="dont-care__header">
          <h2 className="dont-care__title">
            Don&apos;t Take Our Word<span className="accent">.</span> Take
            Theirs<span className="accent">.</span>
          </h2>
          <p className="dont-care__subtitle">
            From scattered knowledge to engineering control. From exam anxiety
            to confident performance. From generic graduates to hired
            specialists.
          </p>
        </div>

        {enableSlider ? (
          <div className="dont-care__slider">
            <Slider {...sliderSettings}>
              {allSliderTestimonials.map((item) => (
                <div key={item.name} className="dont-care__slide-item">
                  {renderCard(item)}
                </div>
              ))}
            </Slider>
          </div>
        ) : (
          <>
            <div className="dont-care__grid">
              {primaryTestimonials.map((item) => (
                <article className="dont-care__card" key={item.name}>
                  <div className="dont-care__card-top">
                    <div>
                      <div className="dont-care__name">{item.name}</div>
                      <div className="dont-care__role">{item.role}</div>
                    </div>
                    <div className="dont-care__stars">★★★★★</div>
                  </div>
                  <p className="dont-care__text">{item.text}</p>
                  <div className="dont-care__tag">{item.tag}</div>
                </article>
              ))}
            </div>

            <div className="dont-care__grid dont-care__grid--secondary">
              {secondaryTestimonials.map((item) => (
                <article className="dont-care__card" key={item.name}>
                  <div className="dont-care__card-top">
                    <div>
                      <div className="dont-care__name">{item.name}</div>
                      <div className="dont-care__role">{item.role}</div>
                    </div>
                    <div className="dont-care__stars">★★★★★</div>
                  </div>
                  <p className="dont-care__text">{item.text}</p>
                  <div className="dont-care__tag">{item.tag}</div>
                </article>
              ))}
            </div>

            <div className="dont-care__featured">
              <div className="dont-care__featured-badge">
                Featured Success Story
              </div>
              <div className="dont-care__featured-top">
                <div>
                  <div className="dont-care__name">Carlos R.</div>
                  <div className="dont-care__role">
                    Lead Biomedical Engineer
                  </div>
                </div>
                <div className="dont-care__stars">★★★★★</div>
              </div>
              <p className="dont-care__featured-text">
                BMEssentia isn&apos;t just better than my university courses.
                It&apos;s a completely different category. My professors taught
                fragmented subjects. BMEssentia taught me how to think like a
                biomedical engineer. The cognitive modules on &quot;System Entry
                Points&quot; and &quot;Judgment Under Disturbance&quot; are
                worth more than entire semesters of lectures. This is the
                education I wish I had from day one.
              </p>
              <div className="dont-care__tag dont-care__tag--blue">
                Career trajectory shift
              </div>
            </div>
          </>
        )}
        {enableSlider ? (
          <>
          </>
        ) : (
          <>
            <div className="dont-care__stats">
          {stats.map((stat) => (
            <div className="dont-care__stat" key={stat.label}>
              <div className="dont-care__stat-value">
                {stat.value}
                <span
                  className={`dont-care__stat-suffix ${stat.suffixClass}`}
                >
                  {stat.suffix}
                </span>
              </div>
              <div className="dont-care__stat-label">{stat.label}</div>
            </div>
          ))}
        </div>
          </>
        )}

      </div>
    </section>
  );
};

export default DontCareSection;
