import React, { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./problem.css";
import sword from "../../../B2B/assets/t.webp";

gsap.registerPlugin(ScrollTrigger);

export default function Problem() {
    const sectionRef = useRef(null);

    const cardsData = [
        {
            buttonText: "Traditional Biomedical Education",
            items: [
                {
                    title: "Medical Devices",
                    desc: "Memorized. Feature-focused. Mechanism-unclear."
                },
                {
                    title: "Signals & Imaging",
                    desc: "Math-dense. Separate. Non-diagnostic."
                },
                {
                    title: "Medical Imaging",
                    desc: "Modality-specific. Not integrated. Outcome-uncertain."
                },
                {
                    title: "Clinical Engineering",
                    desc: "Maintenance-oriented. Procedural. Non-strategic."
                },
                {
                    title: "Prosthetics & Biomechanics",
                    desc: "Design-theoretical. Not performance-mapped."
                },
                {
                    title: "Control Systems",
                    desc: "Equation-driven. Not device-embedded."
                },
                {
                    title: "Career Development",
                    desc: "Assumed. Undefined. Non-existent."
                }
            ]
        },
        {
            buttonText: "The BMEssentia Mastery System",
            items: [
                {
                    title: "Medical Devices",
                    desc: " You don’t describe components.",
                    desc2: " You understand how the system behaves under load, under failure, under change."
                },
                {
                    title: "Signals and Imaging",
                    desc: " You don’t read numbers.",
                    desc2: " You interpret patterns, noise, artifacts, and clinical meaning.",
                },
                {
                    title: "Medical Imaging",
                    desc: " You understand how images are formed, what affects quality, and how to interpret them clinically.",
                },
                {
                    title: "Clinical Engineering",
                    desc: " You understand reliability, risk, and performance in real environments.",
                    desc2: " You think in uptime, safety margins, and system behavior.",
                },
                {
                    title: "Prosthetics & Biomechanics",
                    desc: " You don’t design in theory.",
                    desc2: " You understand forces, motion, and how devices perform on real human bodies.",
                },
                {
                    title: "Control Systems",
                    desc: " You see feedback loops everywhere.",
                    desc2: " You understand stability, drift, correction, and breakdown before it happens.",
                },
                {
                    title: "Career Development",
                    desc: " You build visible proof of competence across devices and systems.",
                    desc2: " You think in positioning, leverage, and long-term strategic growth.",
                },
            ]
        }
    ];
    const bricksData = [
        {
            percent: "67",
            label: "Average BME Pass Rate\n(Traditional Learning)",
            variant: "average",
        },
        {
            percent: "92",
            label: "BMEssentia User\nPass Rate",
            variant: "bmessentia",
        },
        {
            percent: "41",
            label: "Job Placement Within\n6 Months (Average)",
            variant: "average",
        },
        {
            percent: "73",
            label: "BMEssentia User\nJob Placement",
            variant: "bmessentia",
        },
    ];

    useLayoutEffect(() => {
        const section = sectionRef.current;
        if (!section) return;

        const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const ctx = gsap.context(() => {
            if (prefersReducedMotion) return;

            const titleTl = gsap.timeline({
                scrollTrigger: {
                    trigger: section,
                    start: "top 78%",
                    once: true,
                },
            });

            titleTl
                .from(".problemTitle", {
                    autoAlpha: 0,
                    y: 60,
                    duration: 1,
                    ease: "power3.out",
                })
                .from(".problemTitle span", {
                    autoAlpha: 0,
                    scale: 0,
                    duration: 0.5,
                    ease: "back.out(2)",
                }, "-=0.4");

            const cards = gsap.utils.toArray(".problemCard");
            cards.forEach((card, index) => {
                const direction = index % 2 === 0 ? -1 : 1;

                gsap.from(card, {
                    scrollTrigger: {
                        trigger: card,
                        start: "top 85%",
                        once: true,
                    },
                    autoAlpha: 0,
                    x: 90 * direction,
                    y: 40,
                    scale: 0.96,
                    duration: 1,
                    ease: "power3.out",
                });

                const button = card.querySelector("button");
                if (button) {
                    gsap.from(button, {
                        scrollTrigger: {
                            trigger: card,
                            start: "top 82%",
                            once: true,
                        },
                        autoAlpha: 0,
                        scale: 0.7,
                        duration: 0.6,
                        ease: "back.out(1.7)",
                        delay: 0.1,
                    });
                }

                const items = card.querySelectorAll(".problemCardInner");
                if (items.length) {
                    gsap.from(items, {
                        scrollTrigger: {
                            trigger: card,
                            start: "top 80%",
                            once: true,
                        },
                        autoAlpha: 0,
                        y: 26,
                        duration: 0.7,
                        stagger: 0.08,
                        ease: "power2.out",
                        delay: 0.15,
                    });
                }

                const badge = card.querySelector("img");
                if (badge) {
                    gsap.from(badge, {
                        scrollTrigger: {
                            trigger: card,
                            start: "top 85%",
                            once: true,
                        },
                        autoAlpha: 0,
                        rotation: -55,
                        scale: 0.2,
                        duration: 1,
                        ease: "back.out(2)",
                    });

                    // No scrub here — continuous scrub on badges fights page scroll inertia.
                }
            });

            gsap.from(".problemBrick", {
                scrollTrigger: {
                    trigger: ".problemBricks",
                    start: "top 82%",
                    once: true,
                },
                autoAlpha: 0,
                y: 70,
                scale: 0.9,
                rotationX: -12,
                transformOrigin: "top center",
                duration: 0.9,
                stagger: 0.12,
                ease: "power3.out",
            });

            gsap.from(".problemBrick h2", {
                scrollTrigger: {
                    trigger: ".problemBricks",
                    start: "top 80%",
                    once: true,
                },
                autoAlpha: 0,
                y: 18,
                duration: 0.6,
                stagger: 0.1,
                ease: "power2.out",
                delay: 0.1,
            });

            gsap.from(".problemBrickLine", {
                scrollTrigger: {
                    trigger: ".problemBricks",
                    start: "top 78%",
                    once: true,
                },
                autoAlpha: 0,
                y: 14,
                duration: 0.6,
                stagger: 0.06,
                ease: "power2.out",
                delay: 0.2,
            });
        }, section);

        return () => ctx.revert();
    }, []);

    return (
        <div className="problemMain" ref={sectionRef}>
            <h1 className="problemTitle">
                The Fragmentation Problem We All Face in BME<span>.</span>
            </h1>

            <div className="problemCardsParent">
                <div className="problemCardsMain">

                    {cardsData.map((card, index) => (
                        <div key={index} className="problemCard">
                            <img src={sword} alt="BME Mastery" />
                            <button>{card.buttonText}</button>
                            {card.items.map((item, i) => (
                                <div key={i} className="problemCardInner">
                                    <h2>{item.title}</h2>
                                    <p>{item.desc}</p>
                                    <p>
                                        {item.desc2 ? item.desc2 : null}
                                    </p>
                                </div>
                            ))}

                        </div>
                    ))}

                </div>
                <h1></h1>
            </div>
            <div className="problemBricks">
                {bricksData.map((brick, index) => (
                    <div
                        key={`${brick.percent}-${index}`}
                        className={`problemBrick problemBrick--${brick.variant}`}
                    >
                        <h2>
                            {brick.percent}
                            <span className="problemBrickPercentSymbol">%</span>
                        </h2>
                        <p>
                            {brick.label.split("\n").map((line, lineIndex) => (
                                <span key={lineIndex} className="problemBrickLine">
                                    {line}
                                </span>
                            ))}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
}
