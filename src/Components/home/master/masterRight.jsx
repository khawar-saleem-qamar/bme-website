import "./masterRight.css";
import { gsap } from "gsap";
import { useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import { useBulkUserAccess } from "../../../hooks/useBulkUserAccess";



export default function MasterRight() {
  const cardRefs = useRef([]);
  const navigate = useNavigate();
  const [courseData, setCourseData] = useState([]);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const { checkCourseAccess } = useBulkUserAccess();

  const originalBoxShadows = [
    "-3px 4px 4px 3px #2C2371B2",
    "-3px 4px 4px 3px #027FBDB2",
    "-3px 4px 4px 3px #660066B2",
  ];

  // Fetch expertise courses from Firestore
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

     

        // Ensure we only take the first 3 matched courses
        setCourseData(activeCourses.slice(0, 3));
      } catch (error) {
        console.error("Error fetching expertise courses:", error);
        setCourseData([]);
      }
    };

    fetchCourses();
  }, []);

  // GSAP animation cleanup
  useEffect(() => {
    return () => {
      cardRefs.current.forEach((card) => {
        if (card) gsap.killTweensOf(card);
      });
    };
  }, []);

  const handleMouseEnter = (index) => {
    if (!cardRefs.current[index]) return;
    const animations = [
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
    ];

    gsap.to(cardRefs.current[index], {
      ...animations[index],
      duration: 0.3,
      ease: "power3.out",
    });
  };

  const handleMouseLeave = (index) => {
    if (!cardRefs.current[index]) return;
    gsap.to(cardRefs.current[index], {
      scale: 1,
      rotate: 0,
      duration: 0.3,
      ease: "power3.inOut",
      boxShadow: originalBoxShadows[index],
    });
  };

  const isCourseAccessible = (courseId, title) => {
    const accessible = subscriptionStatus === "active";
    return checkCourseAccess(accessible, { id: courseId, title });
  };

  const handleCourseNavigate = (courseId, title) => {
    const safeTitle = title.replace(/\//g, "-");

    if (!isCourseAccessible(courseId, title) && isFreeTrialActive) {
      setShowDialog(true);
      return;
    }

    if (subscriptionStatus === "active" && !isCourseAccessible(courseId, title)) {
      setShowDialog(true);
      return;
    }

    navigate(`/course-intro/${courseId}/${safeTitle}/basicCourse`);
  };

const truncateDescription = (text) => {
  if (text.length > 60) {
    return text.slice(0, 60) + "...";
  }
  return text;
};

const truncateTitle = (text) => {
  if (text.length > 15) {
    return text.slice(0, 19) + "...";
  }
  return text;
};

  return (
    <div className="masterRightMain">
      <div className="masterRight">
        {courseData.length > 0 ? (
          courseData.map((course, index) => (
            <div
              className="masterCardParent"
              key={course.id || index}
              onMouseEnter={() => handleMouseEnter(index)}
              onMouseLeave={() => handleMouseLeave(index)}
            >
              <div
                className={`masterRightCards ${!isCourseAccessible(course.id, course.title) && (isFreeTrialActive || subscriptionStatus === "active") ? "master-locked-course" : ""}`}
                ref={(el) => (cardRefs.current[index] = el)}
                onClick={() => handleCourseNavigate(course.id, course.title)}
              >
                {/* {!isCourseAccessible() && isFreeTrialActive && (
                  <div className="master-right-lock-overlay">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="44"
                      height="44"
                      viewBox="0 0 24 24"
                      fill="var(--secondColor)"
                    >
                      <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
                    </svg>
                  </div>
                )} */}
                <div className="masterCardsImg">
                  <img className="skipopen" src={course.image} alt={course.title} />
                </div>
                <div className="masterCardHeading">
                  <p>{truncateTitle(course.title)}</p>
                </div>
                <div className="masterCardDescription">
                  <p>{truncateDescription(course.description)}</p>
                </div>
                <div className="masterCardButton">
                  <button>Start Course</button>
                </div>
              </div>
            </div>
          ))
        ) : (
          // Fallback UI while loading or if no courses are fetched
          [...Array(3)].map((_, index) => (
            <div className="masterCardParent" key={index}>
              <div className="masterRightCards">
                <div className="masterCardsImg">
                  <img className="skipopen" src="default-image-url" alt="Loading" />
                </div>
                <div className="masterCardHeading">
                  <p>Loading...</p>
                </div>
                <div className="masterCardDescription">
                  <p>Loading course details...</p>
                </div>
                <div className="masterCardButton">
                  <button disabled>Start Course</button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}