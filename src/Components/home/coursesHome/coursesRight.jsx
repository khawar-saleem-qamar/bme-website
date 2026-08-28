import { useEffect } from "react";
import { gsap } from "gsap";
import "./coursesRight.css";

export default function CoursesRight() {
    useEffect(() => {
        const timeline = gsap.timeline();

        timeline
            .fromTo(
                ".courseRightHeading p",
                { x: 100, opacity: 0 }, // Start position (off-screen right, invisible)
                { x: 0, opacity: 1, duration: 1, ease: "power3.out" } // End position (on-screen, fully visible)
            )
            .fromTo(
                ".courseRightDec p",
                { x: 100, opacity: 0 },
                { x: 0, opacity: 1, duration: 1, ease: "power3.out" }
            )
            .fromTo(
                ".courseRightPoints li",
                { x: 100, opacity: 0 },
                { x: 0, opacity: 1, duration: 0.8, ease: "power3.out", stagger: 0.3 } // Staggered animation for list items
            );
    }, []);

    return (
        <>
            <div className="courseRight">
                <div className="courseRightHeading">
                    <p>
                        Unlock Expertise through 22 specialized BME courses <span>!</span>
                    </p>
                </div>
                <div className="courseRightDec">
                    <p>
                    Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering and various related medical sectors such as medicine and radiology to give you a competitive edge.
                    </p>
                </div>
                <div className="courseRightPoints">
                    <ul>
                        <li>University-level depth</li>
                        <li>Engaging and practical</li>
                        <li>Exam-ready content</li>
                    </ul>
                </div>
            </div>
        </>
    );
}
