import React, { useState, useRef, useEffect, useCallback, memo } from "react";
import gsap from "gsap";
import "./courseIntroLesson.css";
import close from "../../../assets/close.svg";
import { useNavigate, useParams } from "react-router-dom";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  arrayUnion,
  getDoc,
} from "firebase/firestore";
import { firestore } from "../../../firebase";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

// Shimmer Card Component
const ShimmerCard = () => (
  <div className="cardCourseIntroLesson shimmer">
    <div className="shimmer-title" />
    <div className="shimmer-description" />
  </div>
);

// Shimmer Section Component
const ShimmerSection = () => (
  <div className="section shimmer-section">
    <div className="courseIntroCloseable">
      <div className="shimmer-header" />
    </div>
  </div>
);

// Memoized Card Component
const Card = memo(
  ({
    title,
    truncatedDescription,
    fullDescription,
    lessonId,
    chapterId,
    topicRead,
    onTopicClick,
    design,
  }) => {
    const navigate = useNavigate();
    const { courseId, courseName, basicCourse } = useParams();
    const isBasicCourse = basicCourse === "basicCourse" || courseName === "basicCourse";
    const currentUserUid = localStorage.getItem("uid");
    const tooltipRef = useRef(null);
    const cardRef = useRef(null);

    const handleCourseNavigate = useCallback(() => {
      const navigatePath = isBasicCourse
        ? `/course-details/${design}/${courseId}/${chapterId}/${lessonId}/basicCourse`
        : `/course-details/${design}/${courseId}/${chapterId}/${lessonId}`;
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
      onTopicClick(courseId, chapterId);
    }, [navigate, courseId, chapterId, lessonId, onTopicClick, design, isBasicCourse]);

    const isTopicRead =
      currentUserUid && topicRead && topicRead.includes(currentUserUid);

    useEffect(() => {
      const tooltip = tooltipRef.current;
      const card = cardRef.current;
      if (!tooltip || !card) return;

      const adjustTooltipPosition = () => {
        // Start centered on this lesson card so the arrow aims at the card ("circuit box")
        tooltip.style.left = "50%";
        tooltip.style.right = "auto";
        tooltip.style.transform = "translateX(-50%)";
        tooltip.style.setProperty("--arrow-left", "50%");

        const tooltipWidth = tooltip.offsetWidth;
        if (!tooltipWidth) return;

        const cardRect = card.getBoundingClientRect();
        const padding = 12;
        const container =
          card.closest(".cardsContainer") ||
          card.closest(".courseIntroContent");
        const bounds = container
          ? container.getBoundingClientRect()
          : { left: 0, right: window.innerWidth };
        const boundsLeft = bounds.left + padding;
        const boundsRight = bounds.right - padding;

        const cardCenterX = cardRect.left + cardRect.width / 2;
        let tooltipLeft = cardCenterX - tooltipWidth / 2;
        let shift = 0;

        if (tooltipLeft + tooltipWidth > boundsRight) {
          shift = boundsRight - (tooltipLeft + tooltipWidth);
        } else if (tooltipLeft < boundsLeft) {
          shift = boundsLeft - tooltipLeft;
        }

        if (shift === 0) return;

        // Clamp within the row without leaving the card — keep arrow on this card's center
        const leftPx = cardRect.width / 2 - tooltipWidth / 2 + shift;
        tooltip.style.left = `${leftPx}px`;
        tooltip.style.right = "auto";
        tooltip.style.transform = "none";

        let arrowLeft = cardRect.width / 2 - leftPx;
        arrowLeft = Math.max(14, Math.min(tooltipWidth - 14, arrowLeft));
        tooltip.style.setProperty("--arrow-left", `${arrowLeft}px`);
      };

      const onEnter = () => {
        // Measure after tooltip becomes visible so width is accurate
        requestAnimationFrame(adjustTooltipPosition);
      };

      adjustTooltipPosition();
      card.addEventListener("mouseenter", onEnter);
      window.addEventListener("resize", adjustTooltipPosition);

      return () => {
        card.removeEventListener("mouseenter", onEnter);
        window.removeEventListener("resize", adjustTooltipPosition);
      };
    }, []);

    return (
      <div
        className="cardCourseIntroLesson tooltip-container"
        onClick={handleCourseNavigate}
        aria-describedby={`tooltip-${title.replace(/\s+/g, "-").toLowerCase()}`}
        ref={cardRef}
      >
        {isTopicRead && (
          <div className="checkMarkCompleted" aria-hidden="true">
            <CheckCircleIcon className="lesson-complete-check" />
          </div>
        )}
        <h3 className="cardTitleIntroLesson">{title}</h3>
        <p className="cardDescriptionintroLesson">{truncatedDescription}</p>
        <div
          role="tooltip"
          id={`tooltip-${title.replace(/\s+/g, "-").toLowerCase()}`}
          className="tooltip"
          ref={tooltipRef}
        >
          <i></i> {fullDescription}
        </div>
      </div>
    );
  }
);

// Memoized Section Component
const Section = memo(({ section, isOpen, onToggle, design }) => {
  const contentRef = useRef(null);
  const arrowRef = useRef(null);
  const sectionRef = useRef(null);

  useEffect(() => {
    const cards =
      contentRef.current?.querySelectorAll(".cardCourseIntroLesson") || [];

    if (isOpen) {
      gsap.to(contentRef.current, {
        height: "auto",
        opacity: 1,
        duration: 0.5,
        ease: "power2.out",
        onComplete: () => {
          if (contentRef.current) {
            gsap.set(contentRef.current, { overflow: "visible", height: "auto" });
          }
          if (sectionRef.current) {
            const rect = sectionRef.current.getBoundingClientRect();
            const scrollTop =
              window.pageYOffset || document.documentElement.scrollTop;
            const offsetTop = rect.top + scrollTop;
            const headerOffset = 200;

            if (rect.top > headerOffset + 50 || rect.top < 0) {
              window.scrollTo({
                top: offsetTop - headerOffset,
                behavior: "smooth",
              });
            }
          }
        },
      });

      gsap.to(arrowRef.current, {
        rotation: 180,
        duration: 0.5,
        ease: "power2.out",
      });

      if (section.cards && cards.length > 0) {
        gsap.killTweensOf(cards);
        gsap.fromTo(
          cards,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.2,
            ease: "power2.out",
            delay: 0.3,
          }
        );
      }
    } else {
      gsap.set(contentRef.current, { overflow: "hidden" });
      gsap.to(contentRef.current, {
        height: 0,
        opacity: 0,
        duration: 0.5,
        ease: "power2.in",
      });

      gsap.to(arrowRef.current, {
        rotation: 0,
        duration: 0.5,
        ease: "power2.in",
      });

      if (section.cards && cards.length > 0) {
        gsap.to(cards, {
          opacity: 0,
          y: 20,
          duration: 0.3,
          ease: "power2.in",
        });
      }
    }
  }, [isOpen, section.cards]);

  const truncateHeading = (text) => {
    if (!text) return "";
    const limit =
      typeof window !== "undefined" && window.innerWidth <= 768 ? 48 : 35;
    return text.length > limit ? `${text.slice(0, limit)}...` : text;
  };

  return (
    <div className="section" ref={sectionRef}>
      <div
        className="courseIntroCloseable"
        onClick={onToggle}
        style={{ cursor: "pointer" }}
      >
        <p>{section.header}</p>
        <img
          className="skipopen"
          ref={arrowRef}
          src={close}
          alt="Toggle"
          style={{ transformOrigin: "center" }}
        />
      </div>

      <div
        className={`courseIntroContent ${section.customClass}`}
        ref={contentRef}
        style={{ height: 0, overflow: "hidden", opacity: 0 }}
      >
        {section.cards && (
          <div className="cardsContainer">
            {section.cards.map((card, idx) => (
              <Card
                key={idx}
                title={card.title}
                truncatedDescription={truncateHeading(card.description)}
                fullDescription={card.description}
                lessonId={card.lessonId}
                chapterId={section.chapterId}
                topicRead={card.topicRead}
                onTopicClick={section.onTopicClick}
                design={design}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export default function CourseIntroLesson({ scrollToTabs }) {
  const [sections, setSections] = useState([]);
  const [openIndex, setOpenIndex] = useState(null);
  const [design, setDesign] = useState("a");
  const { courseId, courseName, basicCourse } = useParams();
  const isBasicCourse = basicCourse === "basicCourse" || courseName === "basicCourse";
  const [loading, setLoading] = useState(false);
  const [isFetched, setIsFetched] = useState(false);
  const currentUserUid = localStorage.getItem("uid");

  const checkAndUpdateChapterCompletion = useCallback(
    async (courseId, chapterId) => {
      if (!currentUserUid) return;

      try {
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;

        const topicsRef = collection(
          firestore,
          collectionName,
          courseId,
          "chapters",
          chapterId,
          "chapterTopics"
        );
        const topicsSnapshot = await getDocs(topicsRef);
        const topicsData = topicsSnapshot.docs.map((topicDoc) => ({
          lessonId: topicDoc.id,
          topicRead: topicDoc.data().topicRead || [],
        }));

        const allTopicsRead = topicsData.every(
          (topic) => topic.topicRead && topic.topicRead.includes(currentUserUid)
        );

        if (allTopicsRead) {
          const userDocRef = doc(firestore, "users", currentUserUid);
          const chapterData = {
            courseId,
            chapterId,
            totalLessons: topicsData.length,
            chapterCompleted: true,
          };

          await updateDoc(userDocRef, {
            completedChapters: arrayUnion(chapterData),
          });
        }
      } catch (error) {
        console.error("Error updating chapter completion:", error);
      }
    },
    [currentUserUid, isBasicCourse]
  );

  const handleTopicClick = useCallback(
    async (courseId, chapterId) => {
      if (!currentUserUid) return;

      try {
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;

        const userDocRef = doc(firestore, "users", currentUserUid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          const gainedPoints = userData.GainedPoints || [];

          const chapterPointExists = gainedPoints.some(
            (point) =>
              point.CourseId === courseId &&
              point.ChapterId === chapterId &&
              point.points >= 1
          );

          if (!chapterPointExists) {
            const newPointEntry = {
              CourseId: courseId,
              ChapterId: chapterId,
              points: 1,
              timestamp: new Date(),
              userId: currentUserUid,
            };

            await updateDoc(userDocRef, {
              GainedPoints: arrayUnion(newPointEntry),
            });
          }
        } else {
          console.error("User document does not exist");
        }

        await checkAndUpdateChapterCompletion(courseId, chapterId);
      } catch (error) {
        console.error("Error handling topic click:", error);
      }
    },
    [currentUserUid, checkAndUpdateChapterCompletion, isBasicCourse]
  );

  useEffect(() => {
    if (isFetched || !courseId) return;

    const fetchCourseContent = async () => {
      setLoading(true);
      try {
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
        console.log("Fetching course from collection:", collectionName);

        // Fetch course design
        const courseRef = doc(firestore, collectionName, courseId);
        const courseSnap = await getDoc(courseRef);
        if (courseSnap.exists()) {
          setDesign(courseSnap.data().design || "a");
        } else {
          console.warn(`Course not found in ${collectionName}/${courseId}`);
        }

        // Fetch chapters
        const chaptersRef = collection(
          firestore,
          collectionName,
          courseId,
          "chapters"
        );
        const chaptersSnapshot = await getDocs(chaptersRef);

        const chaptersData = await Promise.all(
          chaptersSnapshot.docs.map(async (chapterDoc) => {
            const chapterData = {
              id: chapterDoc.id,
              chapterNo: chapterDoc.data().chapterNo || 0,
              ...chapterDoc.data(),
            };

            const topicsRef = collection(
              firestore,
              collectionName,
              courseId,
              "chapters",
              chapterDoc.id,
              "chapterTopics"
            );
            const topicsSnapshot = await getDocs(topicsRef);

            const topicsData = topicsSnapshot.docs
              .map((topicDoc) => ({
                lessonId: topicDoc.id,
                title: `Lesson ${topicDoc.data().topicNumb}`,
                description: topicDoc.data().topicTitle,
                topicRead: topicDoc.data().topicRead || [],
              }))
              .sort((a, b) => {
                const aNum = parseInt(a.title.split(" ")[1]);
                const bNum = parseInt(b.title.split(" ")[1]);
                return aNum - bNum;
              });

            await checkAndUpdateChapterCompletion(courseId, chapterDoc.id);

            return {
              header: `${chapterData.title}`,
              chapterId: chapterDoc.id,
              chapterNo: chapterData.chapterNo,
              cards: topicsData,
              customClass: "cardsContent",
              onTopicClick: handleTopicClick,
            };
          })
        );

        const sortedChapters = chaptersData.sort((a, b) => {
          return (a.chapterNo || 0) - (b.chapterNo || 0);
        });

        setSections(sortedChapters);
        setIsFetched(true);
      } catch (error) {
        console.error("Error fetching course content:", error);
      } finally {
        setLoading(false);
        if (scrollToTabs) {
          scrollToTabs(true); // Call scrollToTabs after data is loaded
        }
      }
    };

    fetchCourseContent();
  }, [
    courseId,
    handleTopicClick,
    isFetched,
    checkAndUpdateChapterCompletion,
    scrollToTabs,
    isBasicCourse,
  ]);

  const handleToggle = useCallback((index) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  }, []);

  return (
    <div className="courseIntroLesson">
      <div className="courseIntroLessonHeading">
        <p>Course Content:</p>
      </div>
      {loading ? (
        <div className="shimmer-container">
          {Array(3)
            .fill()
            .map((_, idx) => (
              <ShimmerSection key={idx} />
            ))}
        </div>
      ) : (
        <>
          {sections.map((section, index) => (
            <Section
              key={index}
              section={section}
              isOpen={openIndex === index}
              onToggle={() => handleToggle(index)}
              design={design}
            />
          ))}
        </>
      )}
    </div>
  );
}