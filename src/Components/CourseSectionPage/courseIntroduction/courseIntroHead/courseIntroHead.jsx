import { FaHeart } from "react-icons/fa";
import CourseIntroAbout from "../courseIntroAbout/courseIntroAbout";
import CourseIntroChaptersMain from "../courseIntroChapters/courseIntroChapters";
import "./courseIntroHead.css";
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import {
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { firestore } from "../../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import { getCourseDisplayTitle } from "../../../../utils/courseTitles";

export default function CourseIntroSectionHead() {
  const [activeTab, setActiveTab] = useState(0);
  const [isSaved, setIsSaved] = useState(false); // Track if course is saved
  const [liveTitle, setLiveTitle] = useState("");
  const { courseId, title, courseName } = useParams();
  const tabBars = ["About", "Chapters"];
  const uid = localStorage.getItem("uid"); // Get current user ID
  const fallbackTitle = title || courseName || "";

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    const loadTitle = async () => {
      try {
        const courseSnap = await getDoc(doc(firestore, "courses", courseId));
        if (cancelled) return;
        if (courseSnap.exists()) {
          setLiveTitle(getCourseDisplayTitle(courseSnap.data()));
        }
      } catch (err) {
        console.error("Error fetching course title:", err);
      }
    };
    loadTitle();
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  // Check if course is already saved when component mounts
  useEffect(() => {
    const checkSavedCourse = async () => {
      if (uid && courseId) {
        const userDocRef = doc(firestore, "users", uid);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          const savedCourses = userDoc.data().saved_courses || [];
          setIsSaved(savedCourses.includes(courseId));
        }
      }
    };
    checkSavedCourse();
  }, [uid, courseId]);

  // Handle heart button click to save/remove course
  const handleHeartClick = async () => {
    if (!uid) {
      toast.error("Please log in to save courses.");
      return;
    }

    const userDocRef = doc(firestore, "users", uid);
    try {
      if (isSaved) {
        // Remove courseId from saved_courses
        await updateDoc(userDocRef, {
          saved_courses: arrayRemove(courseId),
        });
        setIsSaved(false);
        toast.success("Course removed from favorites!");
      } else {
        // Add courseId to saved_courses
        await updateDoc(userDocRef, {
          saved_courses: arrayUnion(courseId),
        });
        setIsSaved(true);
        toast.success("Course added to favorites!");
      }
    } catch (error) {
      console.error("Error updating saved courses:", error);
    }
  };

  const handleTabClick = (tabIndex) => {
    setActiveTab(tabIndex);
    if (tabIndex === 1) {
      window.scrollTo({
        top: window.scrollY + 500,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="courseIntroHeaderMain">
      <Toaster position="bottom-center" reverseOrder={true} />
      <div className="courseIntroHeader">
        <p className="courseIntroHeading">{liveTitle || fallbackTitle}</p>
        <div className="tabBarHeartButton">
          <div className="courseIntroHeadTabBar">
            {tabBars.map((tab, index) => (
              <button
                key={index}
                className={`courseIntroTabButton ${
                  activeTab === index ? "active" : ""
                }`}
                onClick={() => handleTabClick(index)}
              >
                {tab}
              </button>
            ))}
          </div>
          <button
            className="courseHeadrtButton"
            onClick={handleHeartClick}
            style={{ color: isSaved ? "var(--secondColor)" : "white" }} // Active color if saved
          >
            <FaHeart />
          </button>
        </div>
        {activeTab === 0 ? <CourseIntroAbout /> : <CourseIntroChaptersMain />}
      </div>
    </div>
  );
}
