import CourseCard from "./CourseCard";
import img from "../../assets/prosthetic.png";
import anatomy from "../../assets/anatomy.png";
import double_arrow from "../../assets/double_arrow.svg";
import bio_medics from "../../assets/bio-medics.png";
import "./Courses.css";
import { firestore } from "../../firebase";
import { doc, getDoc, getDocs, collection } from "firebase/firestore";
import { useEffect, useState } from "react";
import { FaAngleDoubleRight, FaAngleDoubleLeft } from "react-icons/fa";

const FriendsCourses = ({ userid }) => {
  const [savedCourses, setSavedCourses] = useState([]);
  const [showAll, setShowAll] = useState(false);

  const truncateDescription = (description) => {
    if (!description) return "";
    const words = description.split(" ");
    if (words.length > 15) {
      return words.slice(0, 15).join(" ") + "...";
    }
    return description;
  };

  useEffect(() => {
    const fetchSavedCourses = async () => {
      try {
        const userDocRef = doc(firestore, "users", userid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          const savedCourseIds = userData.activeCourses || [];
          const completedChapters = userData.completedChapters || [];
          const quizzes = userData.quizzes || [];

          const coursesCollection = collection(firestore, "courses");
          const coursesSnapshot = await getDocs(coursesCollection);

          const matchedCourses = await Promise.all(
            coursesSnapshot.docs
              .filter((doc) => savedCourseIds.includes(doc.id))
              .map(async (doc) => {
                const courseId = doc.id;

                const obtainedQuizCount = quizzes.filter(
                  (quiz) => quiz.courseId === courseId
                ).length;

                let totalQuizCount = 0;
                const quizCollection = collection(
                  firestore,
                  "courses",
                  courseId,
                  "quiz"
                );
                const quizSnapshot = await getDocs(quizCollection);
                totalQuizCount = quizSnapshot.size;

                const quizPercentage =
                  totalQuizCount > 0
                    ? Math.round((obtainedQuizCount / totalQuizCount) * 100)
                    : 0;

                console.log(
                  `Course ${courseId}: obtainedQuizCount=${obtainedQuizCount}, totalQuizCount=${totalQuizCount}, quizPercentage=${quizPercentage}`
                );

                const obtainedCount = completedChapters.filter(
                  (chapter) =>
                    chapter.courseId === courseId && chapter.chapterCompleted
                ).length;

                let totalCount = 0;
                const chaptersCollection = collection(
                  firestore,
                  "courses",
                  courseId,
                  "chapters"
                );
                const chaptersSnapshot = await getDocs(chaptersCollection);
                totalCount = chaptersSnapshot.size;

                const chapterPercentage =
                  totalCount > 0
                    ? Math.round((obtainedCount / totalCount) * 100)
                    : 0;

                console.log(
                  `Course ${courseId}: obtainedCount=${obtainedCount}, totalCount=${totalCount}, chapterPercentage=${chapterPercentage}`
                );

                return {
                  id: courseId,
                  ...doc.data(),
                  quizPercentage,
                  chapterPercentage,
                  obtainedCount,
                  totalCount,
                };
              })
          );

          setSavedCourses(matchedCourses);
        } else {
          console.warn("User document does not exist for userid:", userid);
          setSavedCourses([]);
        }
      } catch (error) {
        console.error("Error fetching saved courses:", error);
        setSavedCourses([]);
      }
    };

    if (userid) {
      fetchSavedCourses();
    }
  }, [userid]);

  const defaultImages = {
    "Prosthetic Surgery": img,
    "Bio-Materials": bio_medics,
    Anatomy: anatomy,
  };

  const handleToggleShowAll = () => {
    setShowAll(!showAll);
  };

  const displayedCourses = showAll ? savedCourses : savedCourses.slice(0, 6);

  return (
    <div className="courses-container">
      <div className="courses-heading">
        <div className="edit-header">
          <h3>
            Courses From BMEssentia<span className="semi">:</span>
          </h3>
        </div>
      </div>

      <div className="courses-section-edit-profile">
        {displayedCourses.map((course, index) => (
          <div key={course.id} className="course-card-wrapper">
            <CourseCard
              title={course.title}
              description={truncateDescription(course.description)}
              percentage1={course.chapterPercentage || 0}
              percentage2={course.quizPercentage || 0}
              borderColor={course.borderColor || "#0090FFB2"}
              image={course.courseImage || defaultImages[course.title] || img}
            />
            {index % 3 !== 2 && index < displayedCourses.length - 1 && (
              <img
                className="double-arrows"
                src={double_arrow}
                alt="arrow"
              />
            )}
          </div>
        ))}
      </div>

      <hr
        style={{ backgroundColor: "#004B8580", height: "2px", border: "none" }}
      />
      <div
        className="show-all"
        onClick={handleToggleShowAll}
        style={{ cursor: "pointer" }}
      >
        <p>{showAll ? "Show fewer courses" : "Show all current courses"}</p>
        {showAll ? (
          <FaAngleDoubleLeft className="more-button" />
        ) : (
          <FaAngleDoubleRight className="more-button" />
        )}
      </div>
    </div>
  );
};

export default FriendsCourses;