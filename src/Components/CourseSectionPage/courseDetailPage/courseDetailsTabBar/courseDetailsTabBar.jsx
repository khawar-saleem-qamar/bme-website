import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import "./courseDetailsTabBar.css";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  onSnapshot,
} from "firebase/firestore";
import { firestore } from "../../../../firebase";
import checkmark from "../../../../assets/check.png";
import { buildStyles, CircularProgressbar } from "react-circular-progressbar";
import {
  isInTasteMode,
  isTasteCourseChapterUnlocked,
  isTasteDeviceTopicFree,
  getTasteGuestProgress,
  tasteCourseProgressKey,
  tasteDeviceProgressKey,
  orderDeviceTopicsForTasteDisplay,
  requestTasteSoftThenNavigate,
  requestTasteSoftPrompt,
  finalizeTasteGuestLessonProgress,
} from "../../../../utils/tasteSystem";
import { TasteLockBadge } from "../../../TasteLock/TasteLockBadge";
import "../../../TasteLock/tasteLock.css";

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

const deviceTopics = [
  { id: 1, title: "Overview", topic: "overview" },
  { id: 2, title: "Operations", topic: "operations" },
  { id: 3, title: "Importance", topic: "importance" },
  { id: 4, title: "Physics", topic: "physics" },
  { id: 5, title: "Features", topic: "features" },
  { id: 6, title: "Applications", topic: "applications" },
  { id: 7, title: "Physiology", topic: "physiology" },
  { id: 8, title: "Safety", topic: "safety" },
  { id: 9, title: "Advancements", topic: "advancements" },
  { id: 10, title: "In Research", topic: "research" },
  { id: 11, title: "Logistics", topic: "logistics" },
  { id: 12, title: "Alternatives", topic: "alternative" },
  { id: 13, title: "Ethical", topic: "ethical" },
];

/** Horizontal chapter tabs: taste MRI shows Importance before Operations only */
function getDeviceTopicsForBar() {
  const tasteDevice =
    typeof window !== "undefined" &&
    (new URLSearchParams(window.location.search).get("taste") === "device" ||
      isInTasteMode("device"));
  return tasteDevice
    ? orderDeviceTopicsForTasteDisplay(deviceTopics)
    : deviceTopics;
}

export default function CourseDetailsTabBar() {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dropdownPosition, setDropdownPosition] = useState({ left: 0 });
  const [tooltip, setTooltip] = useState({
    show: false,
    content: '',
    position: { left: 0, top: 0 },
    arrowPosition: 'left',
  });
  const dropdownRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const tabRefs = useRef([]);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const { courseId, chapterId, topicId, deviceId, device, lessonId, deviceTopic, design, basicCourse } = useParams();
  const navigate = useNavigate();
  const userId = localStorage.getItem("uid");

  const unsubscribeRef = useRef([]);

  const updateDropdownPosition = (index) => {
    const tabButton = tabRefs.current[index];
    const container = scrollContainerRef.current;
    if (tabButton && container) {
      const tabRect = tabButton.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const scrollLeft = container.scrollLeft;
      const leftPosition = tabButton.offsetLeft + tabRect.width / 2 - scrollLeft;
      const containerWidth = containerRect.width;
      const dropdownWidth = 200;
      let adjustedLeft = leftPosition;
      if (leftPosition < dropdownWidth / 2) {
        adjustedLeft = dropdownWidth / 2;
      } else if (leftPosition > containerWidth - dropdownWidth / 2) {
        adjustedLeft = containerWidth - dropdownWidth / 2;
      }
      setDropdownPosition({ left: adjustedLeft });
    }
  };

  const fetchCourseContent = () => {
    setLoading(true);
    try {
      const isBasicCourse = basicCourse === "basicCourse";
      const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
      console.log(`Fetching chapters from collection: ${collectionName}`);

      const chaptersRef = collection(firestore, collectionName, courseId, "chapters");
      const userDocRef = userId ? doc(firestore, "users", userId) : null;

      const unsubscribeChapters = onSnapshot(chaptersRef, async (chaptersSnapshot) => {
        const chaptersData = await Promise.all(
          chaptersSnapshot.docs.map(async (chapterDoc) => {
            const chapterData = {
              id: chapterDoc.id,
              chapterNumb: chapterDoc.data().chapterNo,
              title: chapterDoc.data().title,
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

            const topicsData = topicsSnapshot.docs.map((topicDoc) => {
              const topicData = topicDoc.data();
              return {
                lessonId: topicDoc.id,
                title: `Lesson ${topicData.topicNumb}`,
                description: topicData.topicTitle,
                topicRead: topicData.topicRead || [],
                totalPages: topicData.totalPages || 1,
              };
            });

            return {
              chapterNumb: chapterData.chapterNumb,
              chapterId: chapterData.id,
              header: `${chapterData.title}`,
              cards: topicsData.sort((a, b) => {
                const aNum = parseInt(a.title.split(" ")[1]);
                const bNum = parseInt(b.title.split(" ")[1]);
                return aNum - bNum;
              }),
              customClass: "cardsContent",
            };
          })
        );

        const sortedChapters = chaptersData.sort((a, b) => a.chapterNumb - b.chapterNumb);

        if (userDocRef) {
          const unsubscribeUser = onSnapshot(userDocRef, (userDoc) => {
            const userData = userDoc.exists() ? userDoc.data() : {};
            const pagesRead = userData.pagesRead || [];
            const completedTopics = userData.completedTopics || [];

            const updatedSections = sortedChapters.map((chapter) => ({
              ...chapter,
              cards: chapter.cards.map((topic) => {
                const topicPagesReadEntry = pagesRead.find(
                  (entry) =>
                    entry.courseId.trim() === courseId.trim() &&
                    entry.chapterId.trim() === chapter.chapterId.trim() &&
                    entry.topicId.trim() === topic.lessonId.trim()
                );

                const totalPages = topicPagesReadEntry?.totalPages || topic.totalPages || 1;
                const pagesReadArray = topicPagesReadEntry?.pages || [];
                const scrollProgress = topicPagesReadEntry?.scrollProgress || {};

                let totalProgress = 0;
                for (let page = 1; page <= totalPages; page++) {
                  totalProgress += Math.min(scrollProgress[page] || 0, 99);
                }

                let progressPercentage = totalPages > 0 ? (totalProgress / totalPages) : 0;
                progressPercentage = Math.min(progressPercentage, 99);

                const allPagesComplete = Array.from({ length: totalPages }, (_, i) => i + 1).every(
                  (page) => scrollProgress[page] === 100
                );
                if (allPagesComplete) {
                  progressPercentage = 100;
                }

                const isCompleted = completedTopics.some(
                  (t) =>
                    t.courseId === courseId &&
                    t.chapterId === chapter.chapterId &&
                    t.topicId === topic.lessonId
                );

                return {
                  ...topic,
                  totalPages,
                  pagesRead: pagesReadArray,
                  scrollProgress,
                  progressPercentage,
                  isCompleted,
                };
              }),
            }));

            setSections(updatedSections);

            if (chapterId) {
              const chapterIndex = updatedSections.findIndex(
                (chapter) => chapter.chapterId === chapterId
              );
              if (chapterIndex !== -1) {
                setActiveTab(chapterIndex);
                updateDropdownPosition(chapterIndex);
                setTimeout(() => scrollToTab(chapterIndex), 0);
              }
            }
            setLoading(false);
          });

          unsubscribeRef.current.push(unsubscribeUser);
        } else {
          const guestSections = sortedChapters.map((chapter) => ({
            ...chapter,
            cards: (chapter.cards || []).map((topic) => {
              const guest = getTasteGuestProgress(
                tasteCourseProgressKey(courseId, chapter.chapterId, topic.lessonId),
              );
              const progressPercentage = Number(guest?.progressPercentage) || 0;
              return {
                ...topic,
                totalPages: topic.totalPages || guest?.totalPages || 1,
                pagesRead: guest?.pagesRead || [],
                scrollProgress: guest?.scrollProgress || {},
                progressPercentage,
                isCompleted: progressPercentage >= 100 || !!guest?.isCompleted,
              };
            }),
          }));
          setSections(guestSections);
          if (chapterId) {
            const chapterIndex = guestSections.findIndex(
              (chapter) => chapter.chapterId === chapterId
            );
            if (chapterIndex !== -1) {
              setActiveTab(chapterIndex);
              updateDropdownPosition(chapterIndex);
              setTimeout(() => scrollToTab(chapterIndex), 0);
            }
          }
          setLoading(false);
        }
      });

      unsubscribeRef.current.push(unsubscribeChapters);
    } catch (error) {
      console.error("Error setting up course content listener:", error);
      setLoading(false);
    }
  };

  const fetchDeviceContent = () => {
    setLoading(true);
    try {
      const deviceDocRef = doc(firestore, "products", deviceId);
      const userDocRef = userId ? doc(firestore, "users", userId) : null;

      const unsubscribeDevice = onSnapshot(deviceDocRef, async (deviceDoc) => {
        const deviceData = deviceDoc.exists()
          ? deviceDoc.data()
          : { topicsRead: [] };
        const topicsRead = deviceData.topicsRead || [];

        const topicsForBar = getDeviceTopicsForBar();
        const deviceSections = topicsForBar.map((topic) => {
          const guest = !userId
            ? getTasteGuestProgress(
                tasteDeviceProgressKey(deviceId, topic.topic),
              )
            : null;
          const guestPct = Number(guest?.progressPercentage) || 0;
          const doneFromUser = topicsRead.some(
            (item) => item.topic === topic.topic && item.userId === userId
          );
          const progressPercentage = userId
            ? doneFromUser
              ? 99
              : 0
            : guestPct;
          return {
          chapterId: deviceId,
          header: topic.title,
          cards: [
            {
              lessonId: topic.topic,
              title: topic.title,
              description: topic.title,
              topicRead: topicsRead
                .filter(
                  (item) => item.topic === topic.topic && item.userId === userId
                )
                .map((item) => userId),
              totalPages: 1,
              pagesRead: doneFromUser || guestPct > 0 ? [1] : [],
              progressPercentage,
              isCompleted: doneFromUser || guestPct >= 100,
            },
          ],
          customClass: "cardsContent",
        };
        });

        setSections(deviceSections);

        const topicIndex = topicsForBar.findIndex(
          (topic) => topic.topic === deviceTopic
        );
        if (topicIndex !== -1) {
          setActiveTab(topicIndex);
          setShowDropdown(false);
          setTimeout(() => scrollToTab(topicIndex), 0);
          updateDropdownPosition(topicIndex);
        }

        if (deviceTopic && topicIndex !== -1 && userDocRef) {
          const userTopicsRead = topicsRead.filter(
            (item) => item.userId === userId
          );
          const allTopics = deviceTopics.map((card) => card.topic);
          const hasReadAllTopics = allTopics.every((topic) =>
            userTopicsRead.some((item) => item.topic === topic)
          );

          if (hasReadAllTopics) {
            await updateDoc(userDocRef, {
              activeDevices: arrayRemove(deviceId),
            });
          }
        }
        setLoading(false);
      });

      unsubscribeRef.current.push(unsubscribeDevice);
    } catch (error) {
      console.error("Error setting up device content listener:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    unsubscribeRef.current.forEach(
      (unsubscribe) => unsubscribe && unsubscribe()
    );
    unsubscribeRef.current = [];

    if (device) {
      fetchDeviceContent();
    } else if (courseId) {
      fetchCourseContent();
    } else {
      setSections([]);
      setLoading(false);
    }

    return () => {
      unsubscribeRef.current.forEach(
        (unsubscribe) => unsubscribe && unsubscribe()
      );
      unsubscribeRef.current = [];
    };
  }, [courseId, chapterId, lessonId, deviceId, device, userId, deviceTopic, basicCourse]);

  // Live-update guest/taste progress rings as the visitor scrolls
  useEffect(() => {
    if (userId) return undefined;
    const onGuestProgress = (e) => {
      const detailKey = e?.detail?.key;
      const detailProgress = e?.detail?.progress;
      setSections((prev) =>
        (prev || []).map((chapter) => ({
          ...chapter,
          cards: (chapter.cards || []).map((topic) => {
            const key = device
              ? tasteDeviceProgressKey(deviceId, topic.lessonId)
              : tasteCourseProgressKey(courseId, chapter.chapterId, topic.lessonId);
            const guest =
              detailKey === key && detailProgress
                ? detailProgress
                : getTasteGuestProgress(key);
            if (!guest) return topic;
            const progressPercentage = Number(guest.progressPercentage) || 0;
            return {
              ...topic,
              scrollProgress: guest.scrollProgress || topic.scrollProgress,
              progressPercentage,
              isCompleted: progressPercentage >= 100 || !!guest.isCompleted,
            };
          }),
        })),
      );
    };
    window.addEventListener("bme-taste-guest-progress", onGuestProgress);
    return () =>
      window.removeEventListener("bme-taste-guest-progress", onGuestProgress);
  }, [userId, device, deviceId, courseId]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (activeTab !== null && showDropdown) {
        updateDropdownPosition(activeTab);
      }
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [activeTab, showDropdown]);

  const handleTabClick = async (index) => {
    const section = sections[index];
    const tasteDevice =
      searchParams.get("taste") === "device" || isInTasteMode("device");
    const tasteCourse =
      searchParams.get("taste") === "course" || isInTasteMode("course");

    if (device && tasteDevice) {
      const topicId = section?.cards?.[0]?.lessonId;
      if (topicId && !isTasteDeviceTopicFree(topicId)) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
    }

    if (!device && tasteCourse) {
      const chapterNo = section?.chapterNumb ?? index + 1;
      if (!isTasteCourseChapterUnlocked(chapterNo)) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
    }

    if (device) {
      const topicId = section.cards[0].lessonId;
      setActiveTab(index);

      // Taste guest: changing section via tab (not Next) → counted Soft, then navigate
      if (tasteDevice && !userId) {
        if (topicId && topicId !== deviceTopic) {
          finalizeTasteGuestLessonProgress(
            tasteDeviceProgressKey(deviceId, deviceTopic),
            1,
          );
          requestTasteSoftThenNavigate(
            `/device-details/${design}/${deviceId}/${topicId}/device?taste=device`,
            {
              depth: `device_tab_${topicId}`,
              variant: "device_tab",
            },
          );
        }
        return;
      }

      try {
        if (!userId) {
          navigate(
            `/device-details/${design}/${deviceId}/${topicId}/device?taste=device`,
          );
          return;
        }
        const deviceDocRef = doc(firestore, "products", deviceId);
        const userDocRef = doc(firestore, "users", userId);
        const deviceDoc = await getDoc(deviceDocRef);
        const deviceData = deviceDoc.data();
        const topicsRead = deviceData.topicsRead || [];

        const userTopicsRead = topicsRead.filter(
          (item) => item.userId === userId
        );
        const allTopics = deviceTopics.map((card) => card.topic);
        const hasReadAllTopics = allTopics.every((topic) =>
          userTopicsRead.some((item) => item.topic === topic)
        );

        if (hasReadAllTopics) {
          await updateDoc(userDocRef, {
            activeDevices: arrayRemove(deviceId),
          });
        }

        navigate(
          `/device-details/${design}/${deviceId}/${topicId}/device${
            tasteDevice ? "?taste=device" : ""
          }`,
        );
      } catch (error) {
        console.error("Error in handleTabClick:", error);
        navigate(
          `/device-details/${design}/${deviceId}/${topicId}/device${
            tasteDevice ? "?taste=device" : ""
          }`,
        );
      }
    } else {
      // Course chapter tab: Soft when switching chapter (taste guest)
      if (
        tasteCourse &&
        !userId &&
        index !== activeTab &&
        isTasteCourseChapterUnlocked(section?.chapterNumb ?? index + 1)
      ) {
        requestTasteSoftPrompt({
          depth: `course_chapter_tab_${section?.chapterNumb ?? index + 1}`,
          count: true,
          variant: "course_tab",
        });
      }
      setActiveTab(index);
      setShowDropdown(true);
      updateDropdownPosition(index);
    }
    scrollToTab(index);
  };

  const handleTopicClick = (nextChapterId, nextTopicId) => {
    const tasteCourse =
      searchParams.get("taste") === "course" || isInTasteMode("course");
    if (tasteCourse) {
      const section = sections.find((s) => s.chapterId === nextChapterId);
      const chapterNo = section?.chapterNumb;
      if (chapterNo != null && !isTasteCourseChapterUnlocked(chapterNo)) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
    }
    setShowDropdown(false);
    setTooltip({ show: false, content: '', position: { left: 0, top: 0 }, arrowPosition: 'left' });
    const navigatePath = basicCourse === "basicCourse"
      ? `/course-details/${design}/${courseId}/${nextChapterId}/${nextTopicId}/basicCourse${tasteCourse ? "?taste=course" : ""}`
      : `/course-details/${design}/${courseId}/${nextChapterId}/${nextTopicId}${tasteCourse ? "?taste=course" : ""}`;

    // Taste guest: changing lesson via dropdown/tab (not Next) → counted Soft
    if (tasteCourse && !userId) {
      if (
        String(nextTopicId) === String(lessonId) &&
        String(nextChapterId) === String(chapterId)
      ) {
        return;
      }
      finalizeTasteGuestLessonProgress(
        tasteCourseProgressKey(courseId, chapterId, lessonId),
        getTasteGuestProgress(
          tasteCourseProgressKey(courseId, chapterId, lessonId),
        )?.totalPages || 1,
      );
      requestTasteSoftThenNavigate(navigatePath, {
        depth: `course_tab_${nextTopicId}`,
        variant: "course_tab",
      });
      return;
    }

    console.log(`Navigating to: ${navigatePath}`);
    navigate(navigatePath);
    setShowDropdown(true);
  };

  const handleClickOutside = (event) => {
    if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
      if (!device) {
        setShowDropdown(false);
        setTooltip({ show: false, content: '', position: { left: 0, top: 0 }, arrowPosition: 'left' });
      }
    }
  };

  useEffect(() => {
    const handleClickOutsideBound = (event) => handleClickOutside(event);
    document.addEventListener("mousedown", handleClickOutsideBound);
    return () => document.removeEventListener("mousedown", handleClickOutsideBound);
  }, [device]);

  const truncateHeading = (text) => {
    const words = text.split(" ");
    return words.length > 3 ? words.slice(0, 3).join(" ") + "..." : text;
  };

  const scrollToTab = (index) => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const tab = container.children[index];
    if (!tab) return;

    const containerWidth = container.offsetWidth;
    const tabWidth = tab.offsetWidth;
    const tabLeft = tab.offsetLeft;
    const scrollPosition = tabLeft - containerWidth / 2 + tabWidth / 2;

    container.scrollTo({ left: scrollPosition, behavior: "smooth" });
  };

  const handlePrev = () => {
    const container = scrollContainerRef.current;
    if (container) {
      const scrollAmount = container.offsetWidth * 0.8;
      container.scrollBy({ left: -scrollAmount, behavior: "smooth" });
    }
  };

  const handleNext = () => {
    const container = scrollContainerRef.current;
    if (container) {
      const scrollAmount = container.offsetWidth * 0.8;
      container.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setStartX(e.pageX - scrollContainerRef.current.offsetLeft);
    setScrollLeft(scrollContainerRef.current.scrollLeft);
    scrollContainerRef.current.style.cursor = "grabbing";
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    scrollContainerRef.current.style.cursor = "grab";
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    scrollContainerRef.current.style.cursor = "grab";
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    e.preventDefault();
    const x = e.pageX - scrollContainerRef.current.offsetLeft;
    const walk = (x - startX) * 2;
    scrollContainerRef.current.scrollLeft = scrollLeft - walk;
  };

  const tabVariants = {
    initial: { opacity: 0, scale: 0.9, y: 10 },
    animate: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { duration: 0.3, ease: "easeOut" },
    },
    exit: {
      opacity: 0,
      scale: 0.9,
      y: -10,
      transition: { duration: 0.2, ease: "easeIn" },
    },
    active: { scale: 1.05, transition: { duration: 0.2, ease: "easeOut" } },
    inactive: { scale: 1, transition: { duration: 0.2, ease: "easeOut" } },
  };

  return (
    <div className="courseDetailsTabbarMain" ref={dropdownRef}>
      <div className="courseDetailsTabbar">
        <motion.button
          className="slider-arrow left-arrow"
          onClick={handlePrev}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
        >
          <motion.svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M15 18L9 12L15 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.svg>
        </motion.button>

        <div
          className="tabs-container"
          ref={scrollContainerRef}
          onMouseDown={handleMouseDown}
          onMouseLeave={handleMouseLeave}
          onMouseUp={handleMouseUp}
          onMouseMove={handleMouseMove}
        >
          {loading ? (
            <div className="shimmer-container">
              {[...Array(4)].map((_, index) => (
                <div key={index} className="shimmer-tab"></div>
              ))}
            </div>
          ) : (
            sections.map((section, index) => {
              const tasteDevice =
                !!device &&
                (searchParams.get("taste") === "device" ||
                  isInTasteMode("device"));
              const tasteCourse =
                !device &&
                (searchParams.get("taste") === "course" ||
                  isInTasteMode("course"));
              const topicLocked =
                tasteDevice &&
                section?.cards?.[0]?.lessonId &&
                !isTasteDeviceTopicFree(section.cards[0].lessonId);
              const chapterLocked =
                tasteCourse &&
                !isTasteCourseChapterUnlocked(
                  section?.chapterNumb ?? index + 1,
                );
              const locked = topicLocked || chapterLocked;

              return (
              <motion.div
                key={index}
                className={`tab-section${locked ? " taste-locked-dull" : ""}`}
                variants={tabVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {locked && <TasteLockBadge label="Locked" />}
                <motion.button
                  className={`tab-button ${activeTab === index ? "active" : ""} chapterColor-${index % 3}`}
                  onClick={() => handleTabClick(index)}
                  variants={tabVariants}
                  animate={activeTab === index ? "active" : "inactive"}
                  whileTap={{ scale: locked ? 1 : 0.95 }}
                  ref={(el) => (tabRefs.current[index] = el)}
                  style={{ cursor: locked ? "not-allowed" : "pointer" }}
                >
                  {section.header}
                </motion.button>
                {!device && activeTab === index && showDropdown && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.9 }}
                    transition={{ duration: 0.3 }}
                    className={`lesson-dropdown dropdownColor-${index % 3}`}
                    style={{ left: `${dropdownPosition.left}px` }}
                  >
                    {section.cards.map((lesson, idx) => (
                      <div
                        key={idx}
                        className="lesson-item-container"
                        onMouseEnter={(e) => {
                          const lessonItem = e.currentTarget;
                          const dropdown = lessonItem.closest('.lesson-dropdown');
                          const dropdownRect = dropdown.getBoundingClientRect();
                          const lessonRect = lessonItem.getBoundingClientRect();

                          // Measure tooltip width dynamically
                          const tempTooltip = document.createElement('div');
                          tempTooltip.className = 'lessonTooltip';
                          tempTooltip.style.visibility = 'hidden';
                          tempTooltip.style.position = 'absolute';
                          tempTooltip.style.padding = '12px 20px';
                          tempTooltip.style.fontSize = '14px';
                          tempTooltip.style.fontFamily = 'Poppins';
                          tempTooltip.textContent = lesson.description;
                          document.body.appendChild(tempTooltip);
                          const tooltipWidth = tempTooltip.offsetWidth + 10; // margin for safety
                          document.body.removeChild(tempTooltip);

                          const viewportWidth = window.innerWidth;
                          const minGap = 12;
                          const arrowSize = 8;

                          // Determine if this chapter is among the last three
                          const totalChapters = sections.length;
                          const isLastThree = index >= totalChapters - 3;

                          let leftPosition;
                          let arrowPosition;

                          if (isLastThree) {
                            // Tooltip on LEFT side for last 3 chapters
                            leftPosition = dropdownRect.left - tooltipWidth - minGap - arrowSize;
                            arrowPosition = 'right'; // arrow points right → tooltip on left

                            if (leftPosition < minGap) {
                              leftPosition = minGap;
                            }
                          } else {
                            // Tooltip on RIGHT side for all other chapters
                            leftPosition = dropdownRect.right + minGap + arrowSize;
                            arrowPosition = 'left'; // arrow points left → tooltip on right

                            if (leftPosition + tooltipWidth > viewportWidth - minGap) {
                              leftPosition = viewportWidth - tooltipWidth - minGap;
                            }
                          }

                          setTooltip({
                            show: true,
                            content: lesson.description,
                            position: {
                              left: leftPosition,
                              top:
                                dropdownRect.top +
                                (lessonRect.top - dropdownRect.top) +
                                lessonRect.height / 2,
                            },
                            arrowPosition,
                          });
                        }}
                        onMouseLeave={() =>
                          setTooltip({
                            show: false,
                            content: '',
                            position: { left: 0, top: 0 },
                            arrowPosition: 'left',
                          })
                        }
                      >
                        <div
                          className={`lesson-item dropdownListColor-${index % 3} ${
                            lesson.lessonId === lessonId ? 'active-topic' : ''
                          }`}
                          onClick={() => handleTopicClick(section.chapterId, lesson.lessonId)}
                          style={{ cursor: 'pointer' }}
                        >
                          {truncateHeading(lesson.description)}
                          <div className="circularBarTabs">
                            {Number(lesson.progressPercentage) === 100 ? (
                              <img src={checkmark} alt="Completed" />
                            ) : (
                              <CircularProgressbar
                                value={Number(lesson.progressPercentage) || 0}
                                text={`${Math.round(Number(lesson.progressPercentage) || 0)}%`}
                                styles={buildStyles({
                                  textColor: 'white',
                                  pathColor: '#0090FF',
                                  trailColor: '#2f3d54',
                                  textSize: '22px',
                                  fontFamily: 'Poppins',
                                })}
                                strokeWidth={10}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </motion.div>
                )}
              </motion.div>
              );
            })
          )}
        </div>

        <motion.button
          className="slider-arrow right-arrow"
          onClick={handleNext}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
        >
          <motion.svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M9 18L15 12L9 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.svg>
        </motion.button>
      </div>
      {tooltip.show && (
        <div
          className={`lessonTooltip ${tooltip.arrowPosition === 'right' ? 'arrow-right' : 'arrow-left'}`}
          style={{
            position: 'fixed',
            left: `${tooltip.position.left}px`,
            top: `${tooltip.position.top}px`,
            transform: 'translateY(-50%)',
            zIndex: 2000,
          }}
        >
          {tooltip.content}
        </div>
      )}
    </div>
  );
}