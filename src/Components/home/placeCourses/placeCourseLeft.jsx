import React, { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "../place/placesRight.css";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import { useBulkUserAccess } from "../../../hooks/useBulkUserAccess";

gsap.registerPlugin(ScrollTrigger);

// Static titles to match
const STATIC_TITLES = [
  "Neuro-Engineering",
  "Cell and Tissue Engineering",
  "Modelling & Simulation",
  "Device Design",
  "Human Anatomy"
];

// Courses accessible during free trial
const freeTrialAccessibleCourses = [
  "Intro to BME",
  "Medical Imaging Physics"
];

export default function PlacesCourseLeft() {
  const cardsRef = useRef([]);
  const linesRef = useRef([]);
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

        const querySnapshot = await getDocs(collection(firestore, "courses"));
        const allCourses = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          icon: doc.data().icon || "default-icon-url"
        }));

        // Filter out courses where isDeleted is true
        const activeCourses = allCourses.filter(course => !course.isDeleted);

        // Filter courses that match any of the static titles
        const matchedCourses = activeCourses.filter(course => 
          STATIC_TITLES.some(title => 
            course.title === title
          )
        );

        // Ensure we only take first 5 courses
        setCourseData(matchedCourses.slice(0, 5));
      } catch (error) {
        console.error("Error fetching courses:", error);
      }
    };

    fetchCourses();
  }, []);

  useEffect(() => {
    if (!courseData.length) return;

    // Animating cards
    cardsRef.current.forEach((card, index) => {
      if (card) {
        gsap.fromTo(
          card,
          { opacity: 0, y: 50 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            delay: index * 0.2,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 70%",
              toggleActions: "play none none reset",
            },
          }
        );
      }
    });

    // Animating lines
    linesRef.current.forEach((line, index) => {
      if (line) {
        gsap.fromTo(
          line,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 1,
            delay: index * 0.3,
            transformOrigin: "left",
            ease: "power3.out",
            scrollTrigger: {
              trigger: line,
              start: "top 100%",
              toggleActions: "play none none reset",
            },
          }
        );
      }
    });

    return () => {
      ScrollTrigger.killAll();
    };
  }, [courseData]);

  const handleMouseEnter = (index) => {
    const animations = [
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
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

    navigate(`/course-intro/${courseId}/${title}`);
  };

  const truncateHeading = (text) => {
    const words = text.split(" ");
    if (words.length > 10) {
        return words.slice(0, 7).join(" ") + "...";
    }
    return text;
  };

  return (
    <>
      {courseData.length >= 5 && (
        <div className="placesRightMain">
          <div className="placesRight">
            <div className="placesRightTopCards">
              <div
                className="placesTopCards2"
                ref={(el) => (cardsRef.current[0] = el)}
                onMouseEnter={() => handleMouseEnter(0)}
                onMouseLeave={() => handleMouseLeave(0)}
                onClick={() => handleCourseNavigate(courseData[0].id, courseData[0].title)}
              >
                <div className="placesCardsTopCont2">
                  <div className="placesTopCardsImg2">
                    <img className="skipopen" src={courseData[0].icon} alt={courseData[0].title} />
                  </div>
                  <div className="placesTopCardsheading2">
                    <p>{courseData[0].title}</p>
                  </div>
                  <div className="placesTopCardsDesc">
                    <p>{truncateHeading(courseData[0].description)}</p>
                  </div>
                </div>
                <div className="PlcesTopCardsButton2">
                  <button>Start Course</button>
                </div>
              </div>
              <div
                className="placesCardsSLinesMain"
                ref={(el) => (linesRef.current[0] = el)}
              >
                <div className="placesCardsSLines"></div>
              </div>
              <div
                className="placesTopCards2"
                ref={(el) => (cardsRef.current[1] = el)}
                onMouseEnter={() => handleMouseEnter(1)}
                onMouseLeave={() => handleMouseLeave(1)}
                onClick={() => handleCourseNavigate(courseData[1].id, courseData[1].title)}
              >
                <div className="placesCardsTopCont2">
                  <div className="placesTopCardsImg2">
                    <img className="skipopen" src={courseData[1].icon} alt={courseData[1].title} />
                  </div>
                  <div className="placesTopCardsheading2">
                    <p>{courseData[1].title}</p>
                  </div>
                  <div className="placesTopCardsDesc">
                    <p>{truncateHeading(courseData[1].description)}</p>
                  </div>
                </div>
                <div className="PlcesTopCardsButton2">
                  <button>Start Course</button>
                </div>
              </div>
            </div>
            <div className="placesRightcenterLines">
              <div className="placeCardsCenterlines">
                <div className="centerLine"></div>
                <div className="centerLine1"></div>
              </div>
              <div className="emptyLineSepration"></div>
              <div className="placeCardsCenterlines">
                <div className="centerLine"></div>
                <div className="centerLine1"></div>
              </div>
            </div>
            <div className="placesRightTopCards2">
              <div
                className="placesTopCards2"
                ref={(el) => (cardsRef.current[2] = el)}
                onMouseEnter={() => handleMouseEnter(2)}
                onMouseLeave={() => handleMouseLeave(2)}
                onClick={() => handleCourseNavigate(courseData[2].id, courseData[2].title)}
              >
                <div className="placesCardsTopCont2">
                  <div className="placesTopCardsImg2">
                    <img className="skipopen" src={courseData[2].icon} alt={courseData[2].title} />
                  </div>
                  <div className="placesTopCardsheading2">
                    <p>{courseData[2].title}</p>
                  </div>
                  <div className="placesTopCardsDesc">
                    <p>{truncateHeading(courseData[2].description)}</p>
                  </div>
                </div>
                <div className="PlcesTopCardsButton2">
                  <button>Start Course</button>
                </div>
              </div>
              <div
                className="placesCardsSLinesMain"
                ref={(el) => (linesRef.current[1] = el)}
              >
                <div className="placesCardsSLines"></div>
              </div>
              <div
                className="placesTopCards2"
                ref={(el) => (cardsRef.current[3] = el)}
                onMouseEnter={() => handleMouseEnter(3)}
                onMouseLeave={() => handleMouseLeave(3)}
                onClick={() => handleCourseNavigate(courseData[3].id, courseData[3].title)}
              >
                <div className="placesCardsTopCont2">
                  <div className="placesTopCardsImg2">
                    <img className="skipopen" src={courseData[3].icon} alt={courseData[3].title} />
                  </div>
                  <div className="placesTopCardsheading2">
                    <p>{courseData[3].title}</p>
                  </div>
                  <div className="placesTopCardsDesc">
                    <p>{truncateHeading(courseData[3].description)}</p>
                  </div>
                </div>
                <div className="PlcesTopCardsButton2">
                  <button>Start Course</button>
                </div>
              </div>
              <div
                className="placesCardsSLinesMain"
                ref={(el) => (linesRef.current[2] = el)}
              >
                <div className="placesCardsSLines"></div>
              </div>
              <div
                className="placesTopCards2"
                ref={(el) => (cardsRef.current[4] = el)}
                onMouseEnter={() => handleMouseEnter(4)}
                onMouseLeave={() => handleMouseLeave(4)}
                onClick={() => handleCourseNavigate(courseData[4].id, courseData[4].title)}
              >
                <div className Carabinieri="placesCardsTopCont2">
                  <div className="placesTopCardsImg2">
                    <img className="skipopen placeSeprateImg" src={courseData[4].icon}  />
                  </div>
                  <div className="placesTopCardsheading2">
                    <p>{courseData[4].title}</p>
                  </div>
                  <div className="placesTopCardsDesc">
                    <p>{truncateHeading(courseData[4].description)}</p>
                  </div>
                </div>
                <div className="PlcesTopCardsButton2">
                  <button>Start Course</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {showDialog && (
        <div className="places-customDialogOverlay" onClick={() => setShowDialog(false)}>
          <div className="places-customDialog" onClick={(e) => e.stopPropagation()}>
            <button
              className="places-congratsCrossIcon"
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
            <div className="places-congratsDilogHeading">
              <h2>Create an Account to Access</h2>
            </div>
            <div className="places-congratsDilogText">
              <p>Join us to access all courses and unlock your 7-day free trial!</p>
              <p>Create your account now and start learning with full access to our comprehensive course library.</p>
            </div>
            <div className="places-dilogBoxCongratsButtons">
              <button
                onClick={() => {
                  setShowDialog(false);
                  navigate("/signup");
                }}
                className="places-quizGalleryMcqsNextButton"
              >
                Sign Up for Free Trial
              </button>
              <button
                onClick={() => {
                  setShowDialog(false);
                  navigate("/login");
                }}
                className="places-quizGalleryMcqsQuitButton"
              >
                Login
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}