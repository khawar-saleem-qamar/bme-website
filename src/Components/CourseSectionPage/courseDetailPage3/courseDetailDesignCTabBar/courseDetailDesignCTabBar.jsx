import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { firestore } from "../../../../firebase";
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
import "./courseDetailDesignCTabBar.css";
import checkmark from "../../../../assets/check.png";
import { buildStyles, CircularProgressbar } from "react-circular-progressbar";
import {
  getTasteGuestProgress,
  tasteCourseProgressKey,
  tasteDeviceProgressKey,
  isInTasteMode,
  isTasteCourseChapterUnlocked,
  isTasteDeviceTopicFree,
  orderDeviceTopicsForTasteDisplay,
  requestTasteSoftThenNavigate,
  requestTasteSoftPrompt,
  finalizeTasteGuestLessonProgress,
} from "../../../../utils/tasteSystem";
import {
  getDeviceContentProgress,
  syncUserDeviceCompletion,
} from "../../../../utils/deviceCompletion";

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

const deviceTopics = [
  { id: 1, title: "Overview", topic: "overview" },
  { id: 2, title: "Operations", topic: "operations" },
  { id: 3, title: "Importance", topic: "importance" },
  { id: 4, title: "Physics", topic: "physics" },
  { id: 4, title: "Features", topic: "features" },
  { id: 5, title: "Applications", topic: "applications" },
  { id: 6, title: "Physiology", topic: "physiology" },
  { id: 7, title: "Safety", topic: "safety" },
  { id: 8, title: "Advancements", topic: "advancements" },
  { id: 9, title: "In Research", topic: "research" },
  { id: 10, title: "Logistics", topic: "logistics" },
  { id: 11, title: "Alternatives", topic: "alternative" },
  { id: 12, title: "Ethical", topic: "ethical" },
];

function getDeviceTopicsForBar() {
  const tasteDevice =
    typeof window !== "undefined" &&
    (new URLSearchParams(window.location.search).get("taste") === "device" ||
      isInTasteMode("device"));
  return tasteDevice
    ? orderDeviceTopicsForTasteDisplay(deviceTopics)
    : deviceTopics;
}

export default function CourseDetailDesignCTabBar({ fetchTrigger }) {
  const [activeChapter, setActiveChapter] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOpen2, setIsOpen2] = useState(false);
  const [tooltip, setTooltip] = useState({
    show: false,
    content: "",
    position: { left: 0, top: 0 },
    button: null,
  });
  const { courseId, chapterId, lessonId, deviceId, deviceTopic, device, design, basicCourse } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const userId = localStorage.getItem("uid");
  const chapterRefs = useRef([]);
  const containerRefs = useRef({ main: null, offcanvas: null });
  const unsubscribeRef = useRef([]);

  // Calculate tooltip position
  const calculateTooltipPosition = useCallback((button) => {
    if (!button) return { left: 0, top: 0 };
    const rect = button.getBoundingClientRect();
    return {
      left: rect.right + 10,
      top: rect.top + rect.height / 2,
    };
  }, []);

  // Update tooltip position on scroll
  const updateTooltipPosition = useCallback(
    (button) => {
      const position = calculateTooltipPosition(button);
      setTooltip((prev) => ({
        ...prev,
        position,
      }));
    },
    [calculateTooltipPosition]
  );

  // Handle scroll events for tooltip
  useEffect(() => {
    const handleScroll = () => {
      if (tooltip.show && tooltip.button) {
        updateTooltipPosition(tooltip.button);
      }
    };

    window.addEventListener("scroll", handleScroll);
    const mainContainer = containerRefs.current.main;
    const offcanvasContainer = containerRefs.current.offcanvas;
    if (mainContainer) mainContainer.addEventListener("scroll", handleScroll);
    if (offcanvasContainer) offcanvasContainer.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (mainContainer) mainContainer.removeEventListener("scroll", handleScroll);
      if (offcanvasContainer) offcanvasContainer.removeEventListener("scroll", handleScroll);
    };
  }, [tooltip.show, tooltip.button, updateTooltipPosition]);

  // Fetch course content and progress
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

            const topicsData = topicsSnapshot.docs.map((topicDoc) => ({
              lessonId: topicDoc.id,
              title: `Lesson ${topicDoc.data().topicNumb}`,
              description: topicDoc.data().topicTitle,
              totalPages: topicDoc.data().totalPages || 1,
            }));

            return {
              chapterId: chapterData.id,
              chapterNumb: chapterData.chapterNumb,
              title: `Chapter ${chapterData.chapterNumb}: ${chapterData.title}`,
              lessons: topicsData.sort((a, b) => {
                const aNum = parseInt(a.title.split(" ")[1]) || 0;
                const bNum = parseInt(b.title.split(" ")[1]) || 0;
                return aNum - bNum;
              }),
            };
          })
        );

        const sortedChapters = chaptersData.sort((a, b) => (a.chapterNumb || 0) - (b.chapterNumb || 0));

        if (userDocRef) {
          const unsubscribeUser = onSnapshot(userDocRef, (userDoc) => {
            const userData = userDoc.exists() ? userDoc.data() : {};
            const pagesRead = userData.pagesRead || [];
            const completedTopics = userData.completedTopics || [];

            const updatedChapters = sortedChapters.map((chapter) => ({
              ...chapter,
              lessons: chapter.lessons.map((lesson) => {
                const topicPagesReadEntry = pagesRead.find(
                  (entry) =>
                    entry.courseId.trim() === courseId.trim() &&
                    entry.chapterId.trim() === chapter.chapterId.trim() &&
                    entry.topicId.trim() === lesson.lessonId.trim()
                );

                const totalPages = topicPagesReadEntry?.totalPages || lesson.totalPages || 1;
                const scrollProgress = topicPagesReadEntry?.scrollProgress || {};
                let totalProgress = 0;
                for (let page = 1; page <= totalPages; page++) {
                  totalProgress += scrollProgress[page] || 0;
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
                    t.topicId === lesson.lessonId
                );

                return {
                  ...lesson,
                  totalPages,
                  pagesRead: topicPagesReadEntry?.pages || [],
                  progressPercentage,
                  isCompleted,
                };
              }),
            }));

            setChapters(updatedChapters);

            if (chapterId) {
              const chapterIndex = updatedChapters.findIndex(
                (chapter) => chapter.chapterId === chapterId
              );
              if (chapterIndex !== -1) {
                setActiveChapter(chapterIndex);
              }
            }
            setLoading(false);
          });

          unsubscribeRef.current.push(unsubscribeUser);
        } else {
          const guestChapters = sortedChapters.map((chapter) => ({
            ...chapter,
            lessons: (chapter.lessons || []).map((lesson) => {
              const guest = getTasteGuestProgress(
                tasteCourseProgressKey(
                  courseId,
                  chapter.chapterId,
                  lesson.lessonId || lesson.id,
                ),
              );
              const progressPercentage = Number(guest?.progressPercentage) || 0;
              return {
                ...lesson,
                totalPages: lesson.totalPages || guest?.totalPages || 1,
                pagesRead: guest?.pagesRead || [],
                scrollProgress: guest?.scrollProgress || {},
                progressPercentage,
                isCompleted: progressPercentage >= 100 || !!guest?.isCompleted,
              };
            }),
          }));
          setChapters(guestChapters);
          if (chapterId) {
            const chapterIndex = guestChapters.findIndex(
              (chapter) => chapter.chapterId === chapterId
            );
            if (chapterIndex !== -1) {
              setActiveChapter(chapterIndex);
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

  // Fetch device content and progress
  const fetchDeviceContent = async () => {
    setLoading(true);
    try {
      const deviceDocRef = doc(firestore, "products", deviceId);
      const userDocRef = userId ? doc(firestore, "users", userId) : null;

      const unsubscribeDevice = onSnapshot(deviceDocRef, async (deviceDoc) => {
        const deviceData = deviceDoc.exists() ? deviceDoc.data() : { topicsRead: [] };
        const topicsRead = deviceData.topicsRead || [];

        const topicsForBar = getDeviceTopicsForBar();
        const deviceChapters = topicsForBar.map((topic, index) => {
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
              ? 100
              : 0
            : guestPct;
          return {
          chapterId: deviceId,
          chapterNumb: index + 1,
          title: topic.title,
          lessons: [
            {
              lessonId: topic.topic,
              title: topic.title,
              description: topic.title,
              totalPages: 1,
              pagesRead: doneFromUser || guestPct > 0 ? [1] : [],
              progressPercentage,
              isCompleted: doneFromUser || guestPct >= 100,
            },
          ],
        };
        });

        setChapters(deviceChapters);

        const topicIndex = topicsForBar.findIndex(
          (topic) => topic.topic === deviceTopic
        );
        if (topicIndex !== -1) {
          setActiveChapter(topicIndex);
        }

        if (deviceTopic && topicIndex !== -1 && userDocRef) {
          const currentTopic = topicsForBar[topicIndex].topic;
          const isTopicRead = topicsRead.some(
            (item) => item.topic === currentTopic && item.userId === userId
          );

          if (!isTopicRead) {
            await updateDoc(deviceDocRef, {
              topicsRead: arrayUnion({
                topic: currentTopic,
                userId,
                timestamp: new Date(),
              }),
            });
            await updateDoc(userDocRef, { activeDevices: arrayUnion(deviceId) });

            const contentProgress = getDeviceContentProgress(
              topicsRead.concat([{ topic: currentTopic, userId }]),
              userId,
            );
            if (contentProgress.isContentComplete) {
              await syncUserDeviceCompletion(firestore, userId, deviceId);
            }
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

  // Fetch data based on route
  useEffect(() => {
    unsubscribeRef.current.forEach((unsubscribe) => unsubscribe && unsubscribe());
    unsubscribeRef.current = [];

    if (device) {
      fetchDeviceContent();
    } else if (courseId) {
      fetchCourseContent();
    } else {
      setChapters([]);
      setLoading(false);
    }

    return () => {
      unsubscribeRef.current.forEach((unsubscribe) => unsubscribe && unsubscribe());
      unsubscribeRef.current = [];
    };
  }, [courseId, chapterId, lessonId, deviceId, device, userId, deviceTopic, fetchTrigger, basicCourse]);

  useEffect(() => {
    if (userId) return undefined;
    const onGuestProgress = (e) => {
      const detailKey = e?.detail?.key;
      const detailProgress = e?.detail?.progress;
      setChapters((prev) =>
        (prev || []).map((chapter) => ({
          ...chapter,
          lessons: (chapter.lessons || []).map((lesson) => {
            const key = device
              ? tasteDeviceProgressKey(deviceId, lesson.lessonId)
              : tasteCourseProgressKey(
                  courseId,
                  chapter.chapterId,
                  lesson.lessonId || lesson.id,
                );
            const guest =
              detailKey === key && detailProgress
                ? detailProgress
                : getTasteGuestProgress(key);
            if (!guest) return lesson;
            const progressPercentage = Number(guest.progressPercentage) || 0;
            return {
              ...lesson,
              scrollProgress: guest.scrollProgress || lesson.scrollProgress,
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

  // Scroll to active chapter within .courseDetailDesignCTabBarChild
  useEffect(() => {
    if (activeChapter !== null && chapterRefs.current[activeChapter]) {
      const scrollToChapter = (containerKey) => {
        const container = containerRefs.current[containerKey];
        const chapterButton = chapterRefs.current[activeChapter];
        if (container && chapterButton) {
          // Calculate the offset to align the chapter button at the top
          const containerRect = container.getBoundingClientRect();
          const buttonRect = chapterButton.getBoundingClientRect();
          const offsetTop = buttonRect.top - containerRect.top + container.scrollTop;

          // Smoothly scroll to the top of the chapter button
          container.scrollTo({
            top: offsetTop,
            behavior: "smooth",
          });
        }
      };

      // Scroll both main and offcanvas containers if open
      scrollToChapter("main");
      if (isOpen2) {
        scrollToChapter("offcanvas");
      }
    }
  }, [activeChapter, chapters, isOpen2]);

  // Toggle chapter expansion
  const toggleChapter = useCallback(
    (index) => {
      const tasteCourse =
        searchParams.get("taste") === "course" || isInTasteMode("course");
      if (tasteCourse && !userId && index !== activeChapter) {
        const chapter = chapters[index];
        const chapterNo = chapter?.chapterNumb ?? index + 1;
        if (!isTasteCourseChapterUnlocked(chapterNo)) {
          window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
          return;
        }
        requestTasteSoftPrompt({
          depth: `course_chapter_tab_${chapterNo}`,
          count: true,
          variant: "course_tab",
        });
      }
      setActiveChapter(index);
    },
    [activeChapter, chapters, searchParams, userId],
  );

  // Handle lesson click with Firestore updates
  const handleLessonClick = async (nextChapterId, nextLessonId, chapterIndex) => {
    setTooltip({ show: false, content: "", position: { left: 0, top: 0 }, button: null });
    setActiveChapter(chapterIndex); // Ensure activeChapter is set for scrolling

    const tasteDevice =
      searchParams.get("taste") === "device" || isInTasteMode("device");
    const tasteCourse =
      searchParams.get("taste") === "course" || isInTasteMode("course");

    // Taste guest: changing section/lesson via tab (not Next) → counted Soft
    if (!userId && (tasteDevice || tasteCourse)) {
      if (device && tasteDevice) {
        if (!isTasteDeviceTopicFree(nextLessonId)) {
          window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
          return;
        }
        if (String(nextLessonId) === String(deviceTopic)) return;
        finalizeTasteGuestLessonProgress(
          tasteDeviceProgressKey(deviceId, deviceTopic),
          1,
        );
        requestTasteSoftThenNavigate(
          `/device-details/${design}/${deviceId}/${nextLessonId}/device?taste=device`,
          {
            depth: `device_tab_${nextLessonId}`,
            variant: "device_tab",
          },
        );
        return;
      }
      if (!device && tasteCourse) {
        const chapter = chapters[chapterIndex];
        const chapterNo = chapter?.chapterNumb ?? chapterIndex + 1;
        if (!isTasteCourseChapterUnlocked(chapterNo)) {
          window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
          return;
        }
        if (
          String(nextLessonId) === String(lessonId) &&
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
        const navigatePath =
          basicCourse === "basicCourse"
            ? `/course-details/${design}/${courseId}/${nextChapterId}/${nextLessonId}/basicCourse?taste=course`
            : `/course-details/${design}/${courseId}/${nextChapterId}/${nextLessonId}?taste=course`;
        requestTasteSoftThenNavigate(navigatePath, {
          depth: `course_tab_${nextLessonId}`,
          variant: "course_tab",
        });
        return;
      }
    }

    if (device) {
      try {
        const deviceDocRef = doc(firestore, "products", deviceId);
        const userDocRef = doc(firestore, "users", userId);
        const deviceDoc = await getDoc(deviceDocRef);
        const deviceData = deviceDoc.data();
        const topicsRead = deviceData.topicsRead || [];
        const isTopicRead = topicsRead.some(
          (item) => item.topic === nextLessonId && item.userId === userId
        );

        if (!isTopicRead) {
          await updateDoc(deviceDocRef, {
            topicsRead: arrayUnion({
              topic: nextLessonId,
              userId,
              timestamp: new Date(),
            }),
          });
          await updateDoc(userDocRef, { activeDevices: arrayUnion(deviceId) });

          const contentProgress = getDeviceContentProgress(
            topicsRead.concat([{ topic: nextLessonId, userId }]),
            userId,
          );
          if (contentProgress.isContentComplete) {
            await syncUserDeviceCompletion(firestore, userId, deviceId);
          }
        }
        navigate(
          `/device-details/${design}/${deviceId}/${nextLessonId}/device${
            tasteDevice ? "?taste=device" : ""
          }`,
        );
      } catch (error) {
        console.error("Error updating Firestore:", error);
      }
    } else {
      try {
        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
        const userDocRef = doc(firestore, "users", userId);
        const topicDocRef = doc(
          firestore,
          collectionName,
          courseId,
          "chapters",
          nextChapterId,
          "chapterTopics",
          nextLessonId
        );
        const topicDoc = await getDoc(topicDocRef);
        let totalPages = 1;

        if (topicDoc.exists()) {
          const topicData = topicDoc.data();
          const topicContent = topicData.topicContent || [];
          const displayableContent = topicContent.filter(
            (item) => item.type === "text" && item.htmlContent.trim() !== ""
          );
          totalPages = displayableContent.length <= 4 ? 1 : Math.ceil(displayableContent.length / 2);
        }

        const userDoc = await getDoc(userDocRef);
        let pagesRead = [];
        let existingEntry = null;

        if (userDoc.exists()) {
          const userData = userDoc.data();
          pagesRead = userData.pagesRead || [];
          existingEntry = pagesRead.find(
            (entry) =>
              entry.courseId === courseId &&
              entry.chapterId === nextChapterId &&
              entry.topicId === nextLessonId
          );
        }

        const pagesReadEntry = {
          courseId,
          chapterId: nextChapterId,
          topicId: nextLessonId,
          pages: existingEntry ? [...new Set([...existingEntry.pages, 1])] : [1],
          totalPages,
          scrollProgress: existingEntry?.scrollProgress || { 1: 0 },
        };

        if (userDoc.exists()) {
          if (!existingEntry) {
            await updateDoc(userDocRef, {
              pagesRead: arrayUnion(pagesReadEntry),
            });
          } else if (!existingEntry.pages.includes(1) || existingEntry.totalPages !== totalPages) {
            await updateDoc(userDocRef, {
              pagesRead: pagesRead.map((entry) =>
                entry.courseId === courseId &&
                  entry.chapterId === nextChapterId &&
                  entry.topicId === nextLessonId
                  ? pagesReadEntry
                  : entry
              ),
            });
          }
        } else {
          await updateDoc(userDocRef, {
            pagesRead: [pagesReadEntry],
          });
        }

        const topicRead = topicDoc.exists() ? topicDoc.data().topicRead || [] : [];
        if (!topicRead.includes(userId)) {
          await updateDoc(topicDocRef, {
            topicRead: arrayUnion(userId),
          });
        }

        const navigatePath = isBasicCourse
          ? `/course-details/${design}/${courseId}/${nextChapterId}/${nextLessonId}/basicCourse`
          : `/course-details/${design}/${courseId}/${nextChapterId}/${nextLessonId}`;
        navigate(
          `${navigatePath}${tasteCourse ? "?taste=course" : ""}`,
        );
      } catch (error) {
        console.error("Error updating Firestore:", error);
      }
    }
    setIsOpen2(false);
  };

  // Truncate lesson description for display
  const truncateDescription = (text) => {
    if (!text) return "";
    const chars = text.slice(0, 20);
    return chars.length < text.length ? chars + "..." : chars;
  };

  // Render sidebar content for main and offcanvas views
  const renderSidebarContent = (isOffcanvas = false) => (
    <div
      className="courseDetailDesignCTabBarChild"
      ref={(el) => (containerRefs.current[isOffcanvas ? "offcanvas" : "main"] = el)}
    >
      {loading ? (
        <div className="shimmer-container">
          {[...Array(4)].map((_, index) => (
            <div key={index} className="shimmer-tab"></div>
          ))}
        </div>
      ) : chapters.length === 0 ? (
        <div>No chapters available</div>
      ) : (
        chapters.map((chapter, index) => (
          <div key={chapter.chapterId} className="chapterWrapper">
            <button
              ref={(el) => (chapterRefs.current[index] = el)}
              onClick={() => {
                if (device) {
                  handleLessonClick(chapter.chapterId, chapter.lessons[0].lessonId, index);
                } else {
                  toggleChapter(index);
                }
              }}
              className={`chapterButton chapterColor-${index % 3} ${activeChapter === index ? "active" : ""
                } ${device && chapter.lessons[0]?.lessonId === deviceTopic ? "active-device" : ""}`}
            >
              <span>{device ? chapter.title : (chapter.title.split(": ")[1] || chapter.title)}</span>
            </button>
            {!device && activeChapter === index && (
              <div className="lessonsContainer">
                {chapter.lessons.map((lesson) => (
                  <div key={lesson.lessonId} className="lessonTooltipContainer">
                    <button
                      className={`lessonButton chapterClick chapterColorShadow-${index % 3} ${lesson.lessonId === lessonId ? "active-topic" : ""
                        }`}
                      onClick={() => handleLessonClick(chapter.chapterId, lesson.lessonId, index)}
                      onMouseEnter={(e) => {
                        const button = e.currentTarget;
                        const position = calculateTooltipPosition(button);
                        setTooltip({
                          show: true,
                          content: lesson.description,
                          position,
                          button,
                        });
                      }}
                      onMouseLeave={() =>
                        setTooltip({
                          show: false,
                          content: "",
                          position: { left: 0, top: 0 },
                          button: null,
                        })
                      }
                    >
                      <span className="LessonDescriptionTabbarC">{truncateDescription(lesson.description)}</span>
                      <div className="circularBarTabs circularBarTabsDesignC">
                        {lesson.isCompleted || Number(lesson.progressPercentage) === 100 ? (
                          <img src={checkmark} alt="Completed" className="checkmark" />
                        ) : (
                          <CircularProgressbar
                            value={Number(lesson.progressPercentage) || 0}
                            text={`${Math.round(Number(lesson.progressPercentage) || 0)}%`}
                            styles={buildStyles({
                              textColor: "white",
                              pathColor: "#0090FF",
                              trailColor: "#2f3d54",
                              textSize: "22px",
                              fontFamily: "Poppins",
                            })}
                            strokeWidth={10}
                          />
                        )}
                      </div>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );

  return (
    <>
      <button
        className="sidebarToggle2"
        onClick={() => setIsOpen2(true)}
        aria-label="Open sidebar"
      >
        ☰
      </button>
      <div className={`offcanvasSidebar2 ${isOpen2 ? "open2" : ""}`}>
        <div className="closeBtnmain2">
          <button
            className="closeBtn2"
            onClick={() => setIsOpen2(false)}
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>
        <div className="courseDetailDesignCTabBar2">
          {renderSidebarContent(true)}
        </div>
      </div>
      <div className="courseDetailDesignCTabBar">
        {renderSidebarContent(false)}
      </div>
      {tooltip.show && tooltip.position && (
        <div
          className="lessonTooltip"
          style={{
            position: "fixed",
            left: `${tooltip.position.left}px`,
            top: `${tooltip.position.top}px`,
            transform: "translateY(-50%)",
            zIndex: 2000,
          }}
        >
          {tooltip.content}
        </div>
      )}
    </>
  );
}