import React, { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./standOutCourses.css";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import { useBulkUserAccess } from "../../../hooks/useBulkUserAccess";

// Register ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger);

// Static titles to match
const STATIC_TITLES = [
  "Clinical Engineering",
  "Biomaterials",
  "Human Anatomy"
];

// Courses accessible during free trial (none of the static titles are accessible)
const freeTrialAccessibleCourses = [];

export default function StandOutCourses() {
  const cardsRef = useRef([]);
  const linesRef = useRef([]);
  const tooltipsRef = useRef([]);
  const navigate = useNavigate();
  const [courseData, setCourseData] = useState([]);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const { checkCourseAccess } = useBulkUserAccess();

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

        const querySnapshot = await getDocs(collection(firestore, "expertiesCourse"));
        const allCourses = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          image: doc.data().icon || "default-image-url",
          description: doc.data().description || "No description available"
        }));

        // Filter out courses where isDeleted is true
        const activeCourses = allCourses.filter(course => !course.isDeleted);

       

        // Create display array starting with matched courses
        let displayCourses = [...activeCourses];

        // If we have fewer than 3 courses, fill with random active courses
        if (displayCourses.length < 3) {
          const remainingCourses = activeCourses.filter(course => 
            !matchedCourses.some(matched => matched.id === course.id)
          );
          
          // Shuffle remaining courses and pick needed amount
          const shuffled = remainingCourses.sort(() => 0.5 - Math.random());
          const additionalCourses = shuffled.slice(0, 3 - displayCourses.length);
          displayCourses = [...displayCourses, ...additionalCourses];
        }

        // Ensure we only take first 3 courses
        setCourseData(displayCourses.slice(0, 3));
      } catch (error) {
        console.error("Error fetching expertise courses:", error);
        setCourseData([]);
      }
    };

    fetchCourses();
  }, []);

  useEffect(() => {
    if (!courseData.length) return;

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".standCoutCourses",
        start: "top 70%",
        end: "bottom 30%",
        toggleActions: "play none none reset",
      },
    });

    cardsRef.current.forEach((card, index) => {
      if (card) {
        tl.fromTo(
          card,
          { opacity: 0, x: -150 },
          { opacity: 1, x: 0, duration: 0.8, ease: "power3.out" },
          index * 0.5
        );

        if (linesRef.current[index]) {
          tl.fromTo(
            linesRef.current[index],
            { opacity: 0 },
            { opacity: 1, duration: 0.4, ease: "power3.out" },
            index * 0.5 + 0.8
          );
        }
      }
    });
  }, [courseData]);

  useEffect(() => {
    const adjustTooltipPosition = (index) => {
      const tooltip = tooltipsRef.current[index];
      const card = cardsRef.current[index];
      if (!tooltip || !card) return;

      const cardRect = card.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      const container = card.closest(".standOutCoursesCards");
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const tooltipWidth = tooltipRect.width;
      const cardCenterX = cardRect.left + cardRect.width / 2 - containerRect.left;
      const containerWidth = containerRect.width;

      // Default tooltip position: centered below the card
      tooltip.style.left = "50%";
      tooltip.style.right = "auto";
      tooltip.style.transform = "translateX(-50%) translateY(10px)";
      tooltip.style.setProperty("--arrow-left", "50%");

      // Handle overflow on the right
      if (cardCenterX + tooltipWidth / 2 > containerWidth - 10) {
        const overflow = cardCenterX + tooltipWidth / 2 - (containerWidth - 10);
        tooltip.style.left = "auto";
        tooltip.style.right = "10px";
        tooltip.style.transform = "translateX(0) translateY(10px)";

        // Adjust arrow to point to card center
        const tooltipNewLeft = containerWidth - tooltipWidth - 10;
        let arrowLeft = cardCenterX - tooltipNewLeft;
        arrowLeft = Math.max(10, Math.min(tooltipWidth - 10, arrowLeft));
        tooltip.style.setProperty("--arrow-left", `${arrowLeft}px`);
      }
      // Handle overflow on the left
      else if (cardCenterX - tooltipWidth / 2 < 0) {
        tooltip.style.left = "10px";
        tooltip.style.right = "auto";
        tooltip.style.transform = "translateX(0) translateY(10px)";

        // Adjust arrow to point to card center
        let arrowLeft = cardCenterX - 10;
        arrowLeft = Math.max(10, Math.min(tooltipWidth - 10, arrowLeft));
        tooltip.style.setProperty("--arrow-left", `${arrowLeft}px`);
      }
    };

    courseData.forEach((_, index) => {
      if (
        !isCourseAccessible(courseData[index]?.title, courseData[index]?.id)
      ) {
        adjustTooltipPosition(index);
        window.addEventListener("resize", () => adjustTooltipPosition(index));
      }
    });

    return () => {
      courseData.forEach((_, index) => {
        if (
          !isCourseAccessible(courseData[index]?.title, courseData[index]?.id)
        ) {
          window.removeEventListener("resize", () => adjustTooltipPosition(index));
        }
      });
    };
  }, [courseData]);

  const handleMouseEnter = (index) => {
    const animations = [
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
    ];

    gsap.to(cardsRef.current[index], {
      ...animations[index],
      duration: 0.5,
      ease: "power3.out",
    });
  };

  const handleMouseLeave = (index) => {
    gsap.to(cardsRef.current[index], {
      scale: 1,
      rotate: 0,
      duration: 0.5,
      ease: "power3.inOut",
    });
  };

  const isCourseAccessible = (courseTitle, courseId) => {
    let accessible = false;
    if (subscriptionStatus === "active") {
      accessible = true;
    } else if (isFreeTrialActive) {
      accessible = freeTrialAccessibleCourses.includes(courseTitle);
    }
    return checkCourseAccess(accessible, { id: courseId, title: courseTitle });
  };

  const handleCourseNavigate = (courseId, title) => {
    const userId = localStorage.getItem("uid");
    if (!userId) {
      // User not logged in - show signup/login popup
      setShowDialog(true);
      return;
    }
    
    // Check if user has active subscription or free trial
    if (subscriptionStatus === "none") {
      setShowDialog(true);
      return;
    }

    if (!isCourseAccessible(title, courseId)) {
      setShowDialog(true);
      return;
    }

    const safeTitle = title.replace(/\//g, "-");
    navigate(`/course-intro/${courseId}/${safeTitle}/basicCourse`);
  };

const truncateDescription = (text) => {
  if (text.length > 60) {
    return text.slice(0, 60) + "...";
  }
  return text;
};

const truncateTitle = (text) => {
  if (text.length > 25) {
    return text.slice(0, 28) + "...";
  }
  return text;
};

  return (
    <div className="standCoutCourses">
      <div className="standOutCoursesCards">
        {courseData.length > 0 ? (
          courseData.map((course, index) => (
            <React.Fragment key={course.id || index}>
              <div
                className="standOutCards tooltip-container"
                onMouseEnter={() => handleMouseEnter(index)}
                onMouseLeave={() => handleMouseLeave(index)}
                onClick={() => handleCourseNavigate(course.id, course.title)}
                ref={(el) => (cardsRef.current[index] = el)}
              >
                <div className="standOutCardsImg">
                  <img className="skipopen" src={course.image} alt={course.title} />
                </div>
                <div className="standOutCardsHeading">
                  <p>{truncateTitle(course.title)}</p>
                </div>
                <div className="standOutCardsDesc">
                  <p>{truncateDescription(course.description)}</p>
                </div>
                <div className="standOutCardsButton">
                  <button>Start Course</button>
                </div>
              </div>

              {index < courseData.length - 1 && (
                <div className={`middleStandOutCard middleCard-${index}`}>
                  <div className="standOutCardsLineMain" ref={(el) => (linesRef.current[index] = el)}>
                    <div className={`standOutCardsLine${index === 1 ? "2" : ""}`}></div>
                  </div>
                </div>
              )}
            </React.Fragment>
          ))
        ) : (
          // Fallback UI while loading or if no courses are fetched
          [...Array(3)].map((_, index) => (
            <React.Fragment key={index}>
              <div
                className="standOutCards tooltip-container"
                ref={(el) => (cardsRef.current[index] = el)}
              >
                <div className="standOutCardsImg">
                  <img className="skipopen" src="default-image-url" alt="Loading" />
                </div>
                <div className="standOutCardsHeading">
                  <p>Loading...</p>
                </div>
                <div className="standOutCardsDesc">
                  <p>Loading course details...</p>
                </div>
                <div className="standOutCardsButton">
                  <button disabled>Start Course</button>
                </div>
              </div>
              {index < 2 && (
                <div className={`middleStandOutCard middleCard-${index}`}>
                  <div className="standOutCardsLineMain" ref={(el) => (linesRef.current[index] = el)}>
                    <div className={`standOutCardsLine${index === 1 ? "2" : ""}`}></div>
                  </div>
                </div>
              )}
            </React.Fragment>
          ))
        )}
      </div>
      {showDialog && (
        <div className="standOut-customDialogOverlay" onClick={() => setShowDialog(false)}>
          <div className="standOut-customDialog" onClick={(e) => e.stopPropagation()} style={{ position: "relative" }}>
            <button
              className="standOut-congratsCrossIcon"
              onClick={() => setShowDialog(false)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
              </svg>
            </button>
            <div className="standOut-congratsDilogHeading">
              <h2>Create an Account to Access</h2>
            </div>
            <div className="standOut-congratsDilogText">
              <p>Join us to access all courses and unlock your 7-day free trial!</p>
              <p>Create your account now and start learning with full access to our comprehensive course library.</p>
            </div>
            <div className="dilogBoxCongratsButtons" style={{ display: "flex", justifyContent: "center", gap: "10px", marginTop: "20px", flexWrap: "wrap" }}>
              <button
                onClick={() => {
                  setShowDialog(false);
                  navigate("/signup");
                }}
                className="standOut-quizGalleryMcqsNextButton"
              >
                Sign Up for Free Trial
              </button>
              <button
                onClick={() => {
                  setShowDialog(false);
                  navigate("/login");
                }}
                className="standOut-quizGalleryMcqsQuitButton"
              >
                Login
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}