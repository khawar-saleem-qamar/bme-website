import { useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { collection, getDocs } from "firebase/firestore";
import "./2ndSlide.css";
import { firestore } from "../../../../firebase";

export default function SecondSlide() {
    const cardRefs = useRef([]);
    const [courses, setCourses] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const navigate = useNavigate();

    // List of desired course titles
    const desiredCourses = [
        "Therapeutic Devices",
        "Medical Imaging",
        "MRI Physics",
        "Prosthetic Devices",
        "Neuro-Engineering",
        "Rehabilitation Engineering"
    ];

    // Fetch courses from Firestore
    useEffect(() => {
        const fetchCourses = async () => {
            setIsLoading(true);
            try {
                const coursesSnapshot = await getDocs(collection(firestore, "courses"));
                const fetchedCourses = coursesSnapshot.docs
                    .filter((doc) => doc.data().isDeleted !== true)
                    .map((doc) => ({
                        id: doc.id,
                        title: doc.data().title,
                        description: doc.data().description,
                        icon: doc.data().icon || "default-icon-url",
                    }))
                    .filter(course => desiredCourses.includes(course.title));

                // Sort courses to match the order in desiredCourses
                const sortedCourses = desiredCourses
                    .map(title => fetchedCourses.find(course => course.title === title))
                    .filter(course => course !== undefined);

                setCourses(sortedCourses);
            } catch (error) {
                console.error("Error fetching courses:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchCourses();
    }, []);

    const handleCourseNavigate = (courseId, title) => {
        // const safeTitle = title.replace(/\//g, "-");
        // navigate(`/course-intro/${courseId}/${safeTitle}`);
    };

    const hoverAnimation = {
        scale: 1.1,
        boxShadow: "0px 10px 20px rgba(0, 0, 0, 0.2)",
        transition: { duration: 0.1 },
    };

    const tapAnimation = {
        scale: 0.95,
        transition: { duration: 0.1 },
    };

    // Chunk courses for layout: 1 in first row, 2 in second, 3 in third
    const firstRow = courses.slice(0, 1);
    const secondRow = courses.slice(1, 3);
    const thirdRow = courses.slice(3, 6);

        const truncateHeading = (text, maxLength = 60) => {
        if (text.length > maxLength) {
            return text.slice(0, maxLength) + "...";
        }
        return text;
    };


    return (
        <div className="secondSlideMain">
            <div className="firstSlideCardsMainText">
                <p>
                    Master Biomedical Engineering with these Courses<span>!</span>
                </p>
            </div>

            <div className="secondSlideCard">
                {/* First row - 1 card */}
                <div className="rowSignUp">
                    {isLoading ? (
                        <motion.div className="coursesCards shimmer">
                            <div className="courseCardCont">
                                <div className="courseCardImg shimmer"></div>
                                <div className="courseCardHeading shimmer-text"></div>
                                <div className="courseCardDesc shimmer-text"></div>
                            </div>
                            <button className="shimmer-button">Loading...</button>
                        </motion.div>
                    ) : (
                        firstRow.map((course, index) => (
                            <motion.div
                                key={course.id}
                                className="coursesCards"
                                onClick={() => handleCourseNavigate(course.id, course.title)}
                                layout
                                whileHover={hoverAnimation}
                                whileTap={tapAnimation}
                                ref={(el) => (cardRefs.current[index] = el)}
                            >
                                <div className="courseCardCont">
                                    <div className="courseCardImg">
                                        <img className="skipopen" src={course.icon} alt={course.title} />
                                    </div>
                                    <div className="courseCardHeading">
                                        <p>{course.title}</p>
                                    </div>
                                    <div className="courseCardDesc">
                                        <p>{truncateHeading(course.description)}</p>
                                    </div>
                                </div>
                                <button>Start Course</button>
                            </motion.div>
                        ))
                    )}
                </div>

                {/* Second row - 2 cards */}
                <div className="rowSignUp">
                    {isLoading ? (
                        Array(2).fill(0).map((_, index) => (
                            <motion.div key={index} className="coursesCards shimmer">
                                <div className="courseCardCont">
                                    <div className="courseCardImg shimmer"></div>
                                    <div className="courseCardHeading shimmer-text"></div>
                                    <div className="courseCardDesc shimmer-text"></div>
                                </div>
                                <button className="shimmer-button">Loading...</button>
                            </motion.div>
                        ))
                    ) : (
                        secondRow.map((course, index) => (
                            <motion.div
                                key={course.id}
                                className="coursesCards"
                                onClick={() => handleCourseNavigate(course.id, course.title)}
                                layout
                                whileHover={hoverAnimation}
                                whileTap={tapAnimation}
                                ref={(el) => (cardRefs.current[index + 1] = el)}
                            >
                                <div className="courseCardCont">
                                    <div className="courseCardImg">
                                        <img className="skipopen" src={course.icon} alt={course.title} />
                                    </div>
                                    <div className="courseCardHeading">
                                        <p>{course.title}</p>
                                    </div>
                                    <div className="courseCardDesc">
                                        <p>{truncateHeading(course.description)}</p>
                                    </div>
                                </div>
                                <button>Start Course</button>
                            </motion.div>
                        ))
                    )}
                </div>

                {/* Third row - 3 cards */}
                <div className="rowSignUp">
                    {isLoading ? (
                        Array(3).fill(0).map((_, index) => (
                            <motion.div key={index} className="coursesCards shimmer">
                                <div className="courseCardCont">
                                    <div className="courseCardImg shimmer"></div>
                                    <div className="courseCardHeading shimmer-text"></div>
                                    <div className="courseCardDesc shimmer-text"></div>
                                </div>
                                <button className="shimmer-button">Loading...</button>
                            </motion.div>
                        ))
                    ) : (
                        thirdRow.map((course, index) => (
                            <motion.div
                                key={course.id}
                                className="coursesCards"
                                onClick={() => handleCourseNavigate(course.id, course.title)}
                                layout
                                whileHover={hoverAnimation}
                                whileTap={tapAnimation}
                                ref={(el) => (cardRefs.current[index + 3] = el)}
                            >
                                <div className="courseCardCont">
                                    <div className="courseCardImg">
                                        <img className="skipopen" src={course.icon} alt={course.title} />
                                    </div>
                                    <div className="courseCardHeading">
                                        <p>{course.title}</p>
                                    </div>
                                    <div className="courseCardDesc">
                                        <p>{truncateHeading(course.description)}</p>
                                    </div>
                                </div>
                                <button>Start Course</button>
                            </motion.div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}