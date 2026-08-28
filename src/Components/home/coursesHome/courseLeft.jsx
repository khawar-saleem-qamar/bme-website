import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./coursesLeft.css";
import { firestore } from "../../../firebase";
import { useBulkUserAccess } from "../../../hooks/useBulkUserAccess";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import gsap from "gsap";
import { useNavigate } from "react-router-dom";
import {
  FREE_TRIAL_ACCESSIBLE_COURSES,
  isFreeTrialCourseId,
  isTitleInFreeTrialList,
} from "../../../utils/freeTrialContent";
import {
  getCourseDisplayTitle,
  findOrderedCourseIndex,
} from "../../../utils/courseTitles";
import { openLockedItemUpsellIfNeeded } from "../../../utils/lockedItemUpsell";

// Updated course arrangement based on user-specified layout
const orderedCourses = [
    // Row 1
    "Intro to BME",
    "Therapeutic Devices",
    "Medical Imaging",
    "Medical Imaging Physics",
    "MRI Physics",

    // Row 2
    "Prosthetic Devices",
    "Rehabilitation Engineering",
    "Bio-Nanotechnology",
   "Human physiology",
    "Bio-Mechanics",

    // Row 3
     "Biomaterials",
    "Clinical Engineering",
    "BioStatistics",
    "Signals and Systems",
    "Instrumentation",
    // Row 4
    "Medical Imaging",
    "MRI Physics",
    "Rehabilitation Engineering",
    "Prosthetic Devices",
    "Neuro-Engineering",
    // Row 5
    "Bio-Nanotechnology",
    "Clinical Engineering"
];

// Static year-to-course mapping reflecting the natural progression
const yearCourseMap = {
    "year-1": [
        "Intro to BME",
        "Human Anatomy",
        "Chemistry of Life",
        "Intro to Biology"
    ],
    "year-2": [
        "Human Physiology",
        "Bio-Mechanics",
        "Biomaterials",
        "Signals and Systems"
    ],
    "year-3": [
        "Biostatistics",
        "Modeling & Simulation",
        "Instrumentation",
        "Cell and Tissue Engineering"
    ],
    "year-4": [
        "Therapeutic Devices",
        "Medical Imaging Physics",
        "Device Design",
        "Medical Imaging",
        "MRI Physics",
        "Rehabilitation Engineering",
        "Prosthetic Devices",
        "Neuro-Engineering",
        "Bio-Nanotechnology",
        "Clinical Engineering"
    ]
};

// Courses accessible during free trial
const freeTrialAccessibleCourses = FREE_TRIAL_ACCESSIBLE_COURSES;

export default function CoursesLeft({ root }) {
    const [courseData, setCourseData] = useState([]);
    const [rows, setRows] = useState([]);
    const [nextRowIndex, setNextRowIndex] = useState(0);
    const [isVisible, setIsVisible] = useState(false);
    const [itemsPerRow, setItemsPerRow] = useState(5);
    const [isAnimationPaused, setIsAnimationPaused] = useState(false);
    const [subscriptionStatus, setSubscriptionStatus] = useState(null);
    const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
    const [subscriptionPlan, setSubscriptionPlan] = useState(null);
    const [showDialog, setShowDialog] = useState(false);
    const cardRefs = useRef([]);
    const containerRef = useRef(null);
    const navigate = useNavigate();
    const { checkCourseAccess } = useBulkUserAccess();

    // Fetch courses and user's subscription status from Firestore
    useEffect(() => {
        const fetchCourses = async () => {
            try {
                let subscription = null;
                let freeTrialExpired = false;

                const userId = localStorage.getItem("uid");
                if (userId) {
                    const userDocRef = doc(firestore, "users", userId);
                    const userDoc = await getDoc(userDocRef);
                    if (userDoc.exists()) {
                        const userData = userDoc.data();
                        subscription = userData.subscriptionPlan;
                        freeTrialExpired = userData.freeTrialExpired || false;
                    }
                }

                // Determine subscription status
                let isActiveSubscription = false;
                let isFreeTrial = false;

                if (subscription && subscription.status === "active" && subscription.expiryDate) {
                    const expiryDate = subscription.expiryDate.toDate();
                    const currentDate = new Date();
                    if (expiryDate > currentDate) {
                        isActiveSubscription = subscription.plan !== "free_trial";
                        isFreeTrial = subscription.plan === "free_trial" && !freeTrialExpired;
                    }
                }

                setSubscriptionStatus(isActiveSubscription ? "active" : isFreeTrial ? "free_trial" : "none");
                setIsFreeTrialActive(isFreeTrial);
                setSubscriptionPlan(subscription);

                const querySnapshot = await getDocs(collection(firestore, "courses"));
                let courses = querySnapshot.docs
                    .map((doc) => {
                        const data = doc.data();
                        const title = getCourseDisplayTitle(data);
                        return {
                            id: doc.id,
                            ...data,
                            title,
                            order: findOrderedCourseIndex(title, orderedCourses),
                        };
                    })
                    .filter((course) => !course.isDeleted && course.order !== -1); // Filter out deleted courses and those not in orderedCourses

                // Sort courses based on subscription status
                if (isFreeTrial) {
                    courses = [
                        ...courses.filter(course => isTitleInFreeTrialList(course.title, freeTrialAccessibleCourses)),
                        ...courses
                            .filter(course => !isTitleInFreeTrialList(course.title, freeTrialAccessibleCourses))
                            .sort((a, b) => a.order - b.order)
                    ];
                } else {
                    courses = courses.sort((a, b) => a.order - b.order);
                }

                setCourseData(courses);
            } catch (error) {
                console.error("Error fetching courses:", error);
            }
        };

        fetchCourses();
    }, []);

    // Update rows based on fetched data, itemsPerRow, and screen width
    useEffect(() => {
        if (courseData.length === 0) return;

        const updateRows = () => {
            const width = window.innerWidth;
            let totalRows = 3; // Default to 3 rows

            if (width > 900 && itemsPerRow === 4) {
                totalRows = 2; // 2 rows when width > 900 and itemsPerRow is 4
            } else if (width <= 900) {
                totalRows = 2; // 2 rows when width <= 900
            }

            const newRows = [];
            for (let i = 0; i < totalRows; i++) {
                let row = courseData.slice(i * itemsPerRow, (i + 1) * itemsPerRow);
                if (row.length < itemsPerRow) {
                    row = [
                        ...row,
                        ...courseData.slice(0, itemsPerRow - row.length),
                    ];
                }
                newRows.push(row);
            }
            setRows(newRows);
            setNextRowIndex(totalRows * itemsPerRow);
        };

        updateRows();
    }, [courseData, itemsPerRow]);

    // Handle window resize for responsive items per row
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth <= 750) {
                setItemsPerRow(2);
            } else if (window.innerWidth <= 950) {
                setItemsPerRow(3);
            } else {
                setItemsPerRow(5);
            }
        };

        handleResize();
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    // Intersection Observer for visibility
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => setIsVisible(entry.isIntersecting),
            { root: null, threshold: 0.5 }
        );

        if (containerRef.current) observer.observe(containerRef.current);
        return () => {
            if (containerRef.current) observer.unobserve(containerRef.current);
        };
    }, []);

    // Auto-scroll rows
    useEffect(() => {
        if (!isVisible || isAnimationPaused || courseData.length === 0) return;

        const interval = setInterval(() => {
            setRows((prevRows) => {
                let newRow = courseData.slice(nextRowIndex, nextRowIndex + itemsPerRow);
                if (newRow.length < itemsPerRow) {
                    newRow = [
                        ...newRow,
                        ...courseData.slice(0, itemsPerRow - newRow.length),
                    ];
                }
                setNextRowIndex(
                    (prevIndex) => (prevIndex + itemsPerRow) % courseData.length
                );
                const width = window.innerWidth;
                let totalRows = width > 900 && itemsPerRow === 4 ? 2 : width <= 900 ? 2 : 3;
                return [
                    ...prevRows.slice(1, totalRows),
                    newRow,
                ].slice(-totalRows);
            });
        }, 3000);

        return () => clearInterval(interval);
    }, [isVisible, nextRowIndex, courseData, itemsPerRow, isAnimationPaused]);

    const rowVariants = {
        initial: { opacity: 0, y: 100 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -100 },
    };

    const handleMouseEnter = (rowIndex, index) => {
        setIsAnimationPaused(true);
        const globalIndex = rowIndex * itemsPerRow + index;
        if (cardRefs.current[globalIndex]) {
            gsap.to(cardRefs.current[globalIndex], {
                scale: 1.1,
                boxShadow: "2px 2px 10px 0px rgba(68, 96, 255, 1)",
                duration: 0.5,
                ease: "power3.out",
                zIndex: 10,
            });
        }
    };

    const handleMouseLeave = (rowIndex, index) => {
        setIsAnimationPaused(false);
        const globalIndex = rowIndex * itemsPerRow + index;
        if (cardRefs.current[globalIndex]) {
            gsap.to(cardRefs.current[globalIndex], {
                scale: 1,
                boxShadow: "2px 2px 4px 0px rgba(68, 96, 255, 1)",
                duration: 0.5,
                ease: "power3.inOut",
                zIndex: 0,
            });
        }
    };

    const isCourseAccessible = (courseTitle, courseId) => {
        let accessible = false;
        if (subscriptionStatus === "active") {
            accessible = true;
        } else if (isFreeTrialActive) {
            accessible =
              isFreeTrialCourseId(courseId) ||
              isTitleInFreeTrialList(courseTitle, freeTrialAccessibleCourses);
        }
        return checkCourseAccess(accessible, { id: courseId, title: courseTitle });
    };

    const handleCourseNavigate = (courseId, title) => {
        const userId = localStorage.getItem("uid");
        // If user is not logged in, show dialog
        if (!userId) {
            setShowDialog(true);
            return;
        }
        
        const safeTitle = title.replace(/\//g, "-");
        if (!isCourseAccessible(title, courseId)) {
            if (
              openLockedItemUpsellIfNeeded({
                isFreeTrialActive,
                subscriptionPlan,
              })
            ) {
              return;
            }
            setShowDialog(true);
            return;
        }
        navigate(`/course-intro/${courseId}/${safeTitle}`);
        console.log("Navigating to course:", courseId);
    };

    const truncateHeading = (text, maxLength = 60) => {
        if (text.length > maxLength) {
            return text.slice(0, maxLength) + "...";
        }
        return text;
    };

    return (
        <div className="coursesLeft" ref={containerRef}>
            <div className="rowsContainer">
                <AnimatePresence>
                    {rows.map((row, rowIndex) => (
                        <motion.div
                            key={row.map((card) => card.id).join("-")}
                            className="row"
                            layout
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            variants={rowVariants}
                            transition={{ duration: 0.8 }}
                        >
                            {row.map((course, index) => {
                                const globalIndex = rowIndex * itemsPerRow + index;
                                const userId = localStorage.getItem("uid");
                                const isAccessible = isCourseAccessible(
                                    course.title,
                                    course.id,
                                );
                                // Only show lock if user is logged in AND has free trial but course is not accessible
                                const shouldShowLock = userId && !isAccessible && isFreeTrialActive;
                                return (
                                    <motion.div
                                        key={course.id}
                                        className={`coursesCards ${shouldShowLock ? "locked-course" : ""}`}
                                        onMouseEnter={() => handleMouseEnter(rowIndex, index)}
                                        onMouseLeave={() => handleMouseLeave(rowIndex, index)}
                                        onClick={() => handleCourseNavigate(course.id, course.title)}
                                        layout
                                    >
                                        <div
                                            className="courseCardCont"
                                            ref={(el) => (cardRefs.current[globalIndex] = el)}
                                        >
                                            {shouldShowLock && (
                                                <div className="lock-overlayHome">
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        width="24"
                                                        height="24"
                                                        viewBox="0 0 24 24"
                                                        fill="var(--secondColor)"
                                                    >
                                                        <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
                                                    </svg>
                                                </div>
                                            )}
                                            <div className="courseCardImg">
                                                <img
                                                    className="skipopen"
                                                    src={course.icon}
                                                    alt={course.title}
                                                />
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
                                );
                            })}
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
          
        </div>
    );
}