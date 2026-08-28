import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs } from "firebase/firestore";
import gsap from "gsap";
import "./thirdSlide.css";
import { firestore } from "../../../../firebase";

export default function ThirdSlide() {
  const cardRefs = useRef([]);
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  const originalBoxShadows = [
    "-3px 4px 4px 3px #2C2371B2",
    "-3px 4px 4px 3px #027FBDB2",
    "-3px 4px 4px 3px #660066B2",
  ];

  // Fetch three expertise courses from Firestore
  useEffect(() => {
    const fetchCourses = async () => {
      setIsLoading(true);
      try {
        const expertiesSnapshot = await getDocs(
          collection(firestore, "expertiesCourse"),
        );
        const expertiseCourses = expertiesSnapshot.docs
          .filter((doc) => doc.data().isDeleted !== true)
          .map((doc) => ({
            id: doc.id,
            title: doc.data().title,
            description: doc.data().description,
            icon: doc.data().icon || "default-icon-url",
            order: doc.data().order || 0,
          }))
          .sort((a, b) => a.order - b.order)
          .slice(0, 3); // Limit to three courses

        setCourses(expertiseCourses);
      } catch (error) {
        console.error("Error fetching expertise courses:", error);
      } finally {
        setIsLoading(false); 
      }
    };

    fetchCourses();
  }, []);

  const handleMouseEnter = (index) => {
    const animations = [
      { scale: 1.1, rotate: 0 }, // First card: Only scale
      { scale: 1.1, rotate: 0 }, // Second card: Only scale
      { scale: 1.1, rotate: 0 }, // Third card: Only scale
    ];

    gsap.to(cardRefs.current[index], {
      ...animations[index],
      duration: 0.3,
      ease: "power3.out",
    });
  };

  const handleMouseLeave = (index) => {
    gsap.to(cardRefs.current[index], {
      scale: 1,
      rotate: 0,
      duration: 0.3,
      ease: "power3.inOut",
    });

    // Restore the original shadow after the animation ends
    gsap.to(cardRefs.current[index], {
      delay: 0.3,
      duration: 0,
      boxShadow: originalBoxShadows[index],
    });
  };

  const handleCourseNavigate = (courseId, title) => {
    // const safeTitle = title.replace(/\//g, "-");
    // navigate(`/course-introduction/${courseId}/basicCourse`);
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
    <div className="firstSlideMain">
      <div className="firstSlideCardsMainText">
        <p>
          Courses that will Set You Apart<span>!</span>
        </p>
      </div>
      <div className="thirdSlideCards">
        <div className="masterRight">
          {isLoading
            ? [...Array(3)].map((_, index) => (
                <div className="masterCardParent" key={index}>
                  <div
                    className="masterRightCards shimmer"
                    ref={(el) => (cardRefs.current[index] = el)}
                  >
                    <div className="masterCardsImg shimmer"></div>
                    <div className="masterCardHeading shimmer-text"></div>
                    <div className="masterCardDescription shimmer-text"></div>
                    <div className="masterCardButton">
                      <button className="shimmer-button">Loading...</button>
                    </div>
                  </div>
                </div>
              ))
            : courses.map((course, index) => (
                <div
                  className="masterCardParent"
                  key={course.id}
                  onMouseEnter={() => handleMouseEnter(index)}
                  onMouseLeave={() => handleMouseLeave(index)}
                >
                  <div
                    className="masterRightCards"
                    ref={(el) => (cardRefs.current[index] = el)}
                    onClick={() =>
                      handleCourseNavigate(course.id, course.title)
                    }
                  >
                    <div className="masterCardsImg">
                      <img
                        className="skipopen"
                        src={course.icon}
                        alt={course.title}
                      />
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
              ))}
        </div>
      </div>
    </div>
  );
}
