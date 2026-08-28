import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import "./courseIntroChpaters.css";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  getDoc,
} from "firebase/firestore";
import { firestore } from "../../../../firebase";
import { useApprovedInstitutional } from "../../../../hooks/useApprovedInstitutional";
import { useUserPrebuildStack } from "../../../../hooks/useUserPrebuildStack";
import { useInstitutionalAccessOption } from "../../../../hooks/useInstitutionalAccessOption";
import { useBulkUserAccess } from "../../../../hooks/useBulkUserAccess";
import { useSeatStudentContentLock } from "../../../../hooks/useSeatStudentContentLock";
import { useTutorEnrolledSubjects } from "../../../../hooks/useTutorEnrolledSubjects";
import { isInTasteMode } from "../../../../utils/tasteSystem";
import { isTasteCourseChapterUnlocked, requestTasteSoftPrompt } from "../../../../utils/tasteSystem";
import { TasteLockBadge } from "../../../TasteLock/TasteLockBadge";
import "../../../TasteLock/tasteLock.css";
import { courseTitlesMatch } from "../../../../utils/courseTitles";
import {
  FREE_TRIAL_ACCESSIBLE_COURSES,
  isFreeTrialCourseId,
  isTitleInFreeTrialList,
} from "../../../../utils/freeTrialContent";

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

export default function CourseIntroChaptersMain() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { courseId, courseName, title, basicCourse } = useParams();
  const titleOrName = title || courseName;
  const tasteMode =
    searchParams.get("taste") === "course" || isInTasteMode("course");
  const [expandedChapter, setExpandedChapter] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [courseData, setCourseData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState("");
  const [progress, setProgress] = useState(null);
  const [progressLoading, setProgressLoading] = useState(true);
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const { isApprovedInstitutional } = useApprovedInstitutional();
  const { stackData, subscriptionPlan, isCustomStack } = useUserPrebuildStack();
  const { isInstitutionalUser, accessOption } = useInstitutionalAccessOption();
  const { checkCourseAccess, hasLimitedAccess } = useBulkUserAccess();
  const {
    applySeatCatalogItemLock,
    mustUseLectureAssignmentsOnly,
    isCourseAllowed: isSeatCourseAllowed,
    loading: seatAccessLoading,
  } = useSeatStudentContentLock();
  const { isTutorSubjectByName, isTutorSubjectById } = useTutorEnrolledSubjects();
  const useStackBasedLock =
    stackData &&
    (stackData.courses?.length > 0 ||
      stackData.expertiseCourse ||
      stackData.expandCourseList?.length > 0) &&
    (isInstitutionalUser
      ? accessOption !== "full_platform" &&
        accessOption !== "device_focused" &&
        accessOption !== "course_focused" &&
        accessOption !== "bmessentials_focused"
      : subscriptionPlan !== "yearly" || !isCustomStack);
  const isCourseAccessible = (courseTitle, isExpertiseTab) => {
    if (applySeatCatalogItemLock || mustUseLectureAssignmentsOnly) {
      if (seatAccessLoading) return false;
      return isSeatCourseAllowed(courseId, courseTitle) === true;
    }
    let accessible;
    if (isInstitutionalUser && accessOption === "course_focused") {
      accessible = true;
    } else if (
      isInstitutionalUser &&
      (accessOption === "device_focused" || accessOption === "bmessentials_focused")
    ) {
      accessible = false;
    } else if (subscriptionPlan === "free_trial") {
      const t = (courseTitle || "").trim();
      accessible =
        isFreeTrialCourseId(courseId) ||
        isTitleInFreeTrialList(t, FREE_TRIAL_ACCESSIBLE_COURSES);
    } else if (useStackBasedLock) {
      const t = (courseTitle || "").trim();
      if (isExpertiseTab) {
        const expertList = stackData?.expandCourseList?.length
          ? stackData.expandCourseList
          : stackData?.expertiseCourse
            ? [stackData.expertiseCourse]
            : [];
        accessible = expertList.some((c) => courseTitlesMatch(c, t));
      } else {
        accessible =
          Array.isArray(stackData?.courses) &&
          stackData.courses.some((c) => courseTitlesMatch(c, t));
      }
      if (!accessible) {
        accessible =
          isTutorSubjectByName(t) || isTutorSubjectById(courseId);
      }
    } else {
      accessible = true;
    }
    return checkCourseAccess(accessible, { id: courseId, title: courseTitle });
  };

  useEffect(() => {
    const fetchCourseAndChapters = async () => {
      try {
        setIsLoading(true);
        setProgressLoading(true);

        // Determine collection based on basicCourse
        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;

        console.log("useParams:", { courseId, courseName, basicCourse });
        console.log("Collection queried for course:", collectionName);

        // Fetch course data
        const querySnapshot = await getDocs(
          collection(firestore, collectionName)
        );
        const courses = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        console.log("Fetched courses:", courses);
        const matchedCourse = courses.find((course) =>
          isBasicCourse ? course.courseId === courseId : course.id === courseId
        );

        if (matchedCourse) {
          setCourseData(matchedCourse);
        } else {
          console.warn(
            `No course found with ID: ${courseId} in collection: ${collectionName}`
          );
          setDialogType("courseNotFound");
          setShowDialog(true);
        }

        // Fetch chapters
        const chaptersRef = collection(
          firestore,
          isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION,
          courseId,
          "chapters"
        );
        const chaptersSnapshot = await getDocs(chaptersRef);
        console.log("Chapters snapshot size:", chaptersSnapshot.size);

        const chaptersData = await Promise.all(
          chaptersSnapshot.docs.map(async (chapterDoc) => {
            const topicsRef = collection(
              firestore,
              isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION,
              courseId,
              "chapters",
              chapterDoc.id,
              "chapterTopics"
            );
            const topicsSnapshot = await getDocs(topicsRef);

            const topicsData = topicsSnapshot.docs
              .map((doc) => ({
                id: doc.id,
                topicTitle: doc.data().topicTitle,
                topicNumb: doc.data().topicNumb,
              }))
              .sort((a, b) => a.topicNumb - b.topicNumb);

            return {
              id: chapterDoc.id,
              name: chapterDoc.data().title || "Untitled Chapter",
              chapterNo: chapterDoc.data().chapterNo || 0,
              lessons: topicsData.map((topic) => topic.topicTitle),
              totalLessons: topicsData.length,
            };
          })
        );

        // Sort chapters by chapterNo
        chaptersData.sort((a, b) => a.chapterNo - b.chapterNo);
        setChapters(chaptersData);
        console.log("Chapters fetched:", chaptersData);

        // Fetch user progress
        const uid = localStorage.getItem("uid");
        if (uid) {
          const userDocRef = doc(firestore, "users", uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const activeCourses = userData.activeCourses || [];
            const activeDevices = userData.activeDevices || [];
            const courseProgress = userData.courseProgress?.[courseId] || null;

            if (
              activeCourses.includes(courseId) ||
              activeDevices.includes(courseId)
            ) {
              let completedTopics = 0;
              let totalTopics = 0;
              for (const chapter of chaptersData) {
                const topicsRef = collection(
                  firestore,
                  isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION,
                  courseId,
                  "chapters",
                  chapter.id,
                  "chapterTopics"
                );
                const topicsSnapshot = await getDocs(topicsRef);
                totalTopics += topicsSnapshot.docs.length;
                completedTopics += topicsSnapshot.docs.filter((doc) =>
                  (doc.data().topicRead || []).includes(uid)
                ).length;
              }
              const progressPercentage =
                totalTopics > 0
                  ? Math.round((completedTopics / totalTopics) * 100)
                  : 0;
              setProgress({
                percentage: progressPercentage,
                isDevice: activeDevices.includes(courseId),
              });
            }
          }
        }
      } catch (error) {
        console.error("Error fetching course, chapters, or progress:", error);
        setDialogType("error");
        setShowDialog(true);
      } finally {
        setIsLoading(false);
        setProgressLoading(false);
      }
    };

    fetchCourseAndChapters();
  }, [courseId, basicCourse]);

const handleStartNavigate = async () => {
    if (chapters.length === 0) {
      setDialogType("noChapters");
      setShowDialog(true);
      return;
    }

    const uid = localStorage.getItem("uid");

    // Taste-first: jump straight into Chapter 1 Lesson 1
    if (!uid && tasteMode) {
      try {
        const chaptersSnap = await getDocs(
          collection(firestore, COURSES_COLLECTION, courseId, "chapters"),
        );
        const chapters = chaptersSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.chapterNo || 0) - (b.chapterNo || 0));
        const chapter =
          chapters.find((c) => Number(c.chapterNo) === 1) || chapters[0];
        if (chapter) {
          const lessonsSnap = await getDocs(
            collection(
              firestore,
              COURSES_COLLECTION,
              courseId,
              "chapters",
              chapter.id,
              "chapterTopics",
            ),
          );
          const lessons = lessonsSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.topicNumb || 0) - (b.topicNumb || 0));
          const lesson =
            lessons.find((l) => Number(l.topicNumb) === 1) || lessons[0];
          if (lesson) {
            const courseDoc = await getDoc(
              doc(firestore, COURSES_COLLECTION, courseId),
            );
            const design = courseDoc.exists()
              ? courseDoc.data().design || "a"
              : "a";
            navigate(
              `/course-details/${design}/${courseId}/${chapter.id}/${lesson.id}?taste=course&openImage=1`,
              { replace: true },
            );
            // Entry into lesson 1 does not count — dialog after finishing/advancing lessons
            window.setTimeout(() => {
              window.dispatchEvent(
                new CustomEvent("bme-taste-unit", {
                  detail: { depth: "course_lesson_1", count: false },
                }),
              );
            }, 600);
            return;
          }
        }
      } catch (err) {
        console.error("Taste course deep-link failed:", err);
      }
      const isBasicCourse = basicCourse === "basicCourse";
      const navigatePath = isBasicCourse
        ? `/course-introduction/${courseId}/basicCourse?taste=course`
        : `/course-introduction/${courseId}?taste=course`;
      navigate(navigatePath, { replace: true });
      return;
    }

    if (!uid) {
      setDialogType("login");
      setShowDialog(true);
      return;
    }
    const isBasicCourse = basicCourse === "basicCourse";
    if (
      (useStackBasedLock || hasLimitedAccess || applySeatCatalogItemLock) &&
      !isCourseAccessible(titleOrName, isBasicCourse)
    ) {
      setDialogType(
        hasLimitedAccess || applySeatCatalogItemLock
          ? "paidCourse"
          : "stackLocked"
      );
      setShowDialog(true);
      return;
    }
    if (
      isInstitutionalUser &&
      (accessOption === "device_focused" || accessOption === "bmessentials_focused")
    ) {
      setDialogType("stackLocked");
      setShowDialog(true);
      return;
    }

    // Free-trial unlock: allowlist titles OR free stack membership (IDs kept as legacy fallback)
    const allowedCourseIds = ["RS2EiGEY3q0QlPYel0vS", "xuEIZC0dQXL48gRIzXr9"];
    const courseTitleForMatch = decodeURIComponent(
      String(titleOrName || "").replace(/\+/g, " "),
    );

    try {
      const userDocRef = doc(firestore, "users", uid);
      const userDoc = await getDoc(userDocRef);
      let hasActiveSubscription = false;
      let isFreeTrial = false;
      let updateNeeded = false;

      if (userDoc.exists()) {
        const userData = userDoc.data();
        const subscriptionPlan = userData.subscriptionPlan;
        const activeCourses = userData.activeCourses || [];
        const activeDevices = userData.activeDevices || [];

        if (subscriptionPlan && subscriptionPlan.status === "active") {
          hasActiveSubscription = true;
          // Check if it's a free trial subscription
          if (subscriptionPlan.plan === "free_trial") {
            isFreeTrial = true;
          }
        }
        if (isApprovedInstitutional) {
          hasActiveSubscription = true;
        }

        // Check if courseId is already in activeCourses or activeDevices
        const isCourseActive = isBasicCourse
          ? activeDevices.includes(courseId)
          : activeCourses.includes(courseId);
        console.log(
          `Course ${courseId} is ${
            isCourseActive ? "already" : "not"
          } in ${isBasicCourse ? "activeDevices" : "activeCourses"}`
        );

        if (!isCourseActive) {
          updateNeeded = true;
        }
      } else {
        setDialogType("login");
        setShowDialog(true);
        return;
      }

      const freeTrialUnlocked =
        isFreeTrialCourseId(courseId) ||
        isTitleInFreeTrialList(
          courseTitleForMatch,
          FREE_TRIAL_ACCESSIBLE_COURSES,
        );
      const canStartFreeTrialCourse =
        allowedCourseIds.includes(courseId) ||
        (isFreeTrial && freeTrialUnlocked);

      // If course is free-trial unlocked / legacy allowlist, allow navigation
      if (canStartFreeTrialCourse) {
        // Allow navigation - continue with update logic
      } else if (!hasActiveSubscription && !isBasicCourse) {
        // No subscription at all - show subscription dialog
        setDialogType("paidCourse");
        setShowDialog(true);
        return;
      } else if (isFreeTrial && !isBasicCourse) {
        // Free trial but this course is outside the free stack / allowlist
        setDialogType("paidCourse");
        setShowDialog(true);
        return;
      }
      // If subscription exists and is NOT free trial, allow navigation

      // Update activeCourses or activeDevices if needed
      if (updateNeeded) {
        const isDevice = isBasicCourse;
        console.log(
          `Adding course ${courseId} to ${
            isDevice ? "activeDevices" : "activeCourses"
          }`
        );
        await updateDoc(userDocRef, {
          [isDevice ? "activeDevices" : "activeCourses"]: arrayUnion(courseId),
        });
      }

      // Navigate with basicCourse appended if applicable
      const navigatePath = isBasicCourse
        ? `/course-introduction/${courseId}/basicCourse`
        : `/course-introduction/${courseId}`;
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
    } catch (error) {
      console.error("Error updating active courses/devices:", error);
      // Navigate even on error to ensure user can proceed
      const navigatePath = isBasicCourse
        ? `/course-introduction/${courseId}/basicCourse`
        : `/course-introduction/${courseId}`;
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
    }
  };

  const handleProgressClick = () => {
    setDialogType("progress");
    setShowDialog(true);
  };

  const handleResume = async () => {
    const uid = localStorage.getItem("uid");
    if (!uid) {
      navigate(`/course-introduction/${courseId}`);
      setShowDialog(false);
      return;
    }

    const isBasicCourse = basicCourse === "basicCourse";

    try {
      for (const chapter of chapters) {
        const topicsRef = collection(
          firestore,
          isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION,
          courseId,
          "chapters",
          chapter.id,
          "chapterTopics"
        );
        const topicsSnapshot = await getDocs(topicsRef);
        const topicsData = topicsSnapshot.docs
          .map((doc) => ({
            id: doc.id,
            topicNumb: doc.data().topicNumb || 0,
            topicRead: doc.data().topicRead || [],
          }))
          .sort((a, b) => a.topicNumb - b.topicNumb);

        const firstUnreadTopic = topicsData.find(
          (topic) => !topic.topicRead.includes(uid)
        );

        if (firstUnreadTopic) {
          const design = courseData?.design || "a";
          navigate(
            `/course-details/${design}/${courseId}/${chapter.id}/${firstUnreadTopic.id}`
          );
          setShowDialog(false);
          return;
        }
      }

      navigate(`/course-introduction/${courseId}`);
    } catch (error) {
      console.error("Error finding unread topic:", error);
      navigate(`/course-introduction/${courseId}`);
    }
    setShowDialog(false);
  };

  const handleQuit = async () => {
    const uid = localStorage.getItem("uid");
    if (uid) {
      try {
        const userDocRef = doc(firestore, "users", uid);
        const isDevice = progress?.isDevice;
        await updateDoc(userDocRef, {
          [isDevice ? "activeDevices" : "activeCourses"]: arrayRemove(courseId),
          [`courseProgress.${courseId}`]: {},
        });
        setProgress(null);
      } catch (error) {
        console.error("Error quitting course/device:", error);
      }
    }
    setShowDialog(false);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setDialogType("");
  };

  const handleLoginNavigate = () => {
    navigate(tasteMode ? "/signup?from=taste&tasteType=course" : "/taste");
    setShowDialog(false);
    setDialogType("");
  };

  const handleSubscribeNavigate = () => {
    navigate("/userDashboard/my-subscriptions");
    setShowDialog(false);
    setDialogType("");
  };

  const handleChapterClick = (index) => {
    const chapter = chapters[index];
    if (
      tasteMode &&
      chapter &&
      !isTasteCourseChapterUnlocked(chapter.chapterNo ?? index + 1)
    ) {
      window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
      return;
    }
    const opening = expandedChapter !== index;
    setExpandedChapter(opening ? index : null);
    // Taste: pressing into a free chapter/lesson list → soft create-account prompt
    if (tasteMode && opening) {
      requestTasteSoftPrompt({
        depth: `course_chapter_${chapter?.chapterNo ?? index + 1}`,
        count: true,
        variant: "course_tab",
      });
    }
  };

  const handleSeeMoreClick = () => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "smooth",
    });
  };

  const truncateText = (text) => {
    if (typeof text !== "string") return "";
    return text.length > 40 ? text.slice(0, 40) + "..." : text;
  };

  return (
    <div className="courseIntroChaptersMain">
      <div className="courseIntroHeading">
        <p>{"Course Chapters"}</p>
      </div>
      {isLoading ? (
        <div className="courseIntroChapters">
          {Array(3)
            .fill(0)
            .map((_, index) => (
              <div
                className="courseIntroChapterCards courseIntroChapterCardsshimmer"
                key={index}
              >
                <div className="shimmer-content"></div>
              </div>
            ))}
        </div>
      ) : chapters.length > 0 ? (
        <div className="courseIntroChapters">
          {chapters.map((chapter, index) => {
            const locked =
              tasteMode &&
              !isTasteCourseChapterUnlocked(chapter.chapterNo ?? index + 1);
            return (
            <div
              className={`courseIntroChapterCards ${
                expandedChapter === index ? "expanded" : ""
              }${locked ? " taste-locked" : ""}`}
              key={index}
              onClick={() => handleChapterClick(index)}
              style={{ cursor: locked ? "not-allowed" : "pointer" }}
            >
              {locked && <TasteLockBadge label="Locked for taste" />}
              <div className="chapterContent">
                {expandedChapter !== index && (
                  <p className="chapterTitle fade-in">{chapter.name}</p>
                )}
                {expandedChapter === index && !locked && (
                  <div className="chapterLessons fade-in">
                    {chapter.lessons.slice(0, 3).map((lesson, lessonIndex) => (
                      <p key={lessonIndex} className="lessonItem">
                        <span>{lessonIndex + 1}. </span>
                        {truncateText(lesson) || "No Title"}
                      </p>
                    ))}
                    {chapter.totalLessons > 3 && (
                      <p
                        className="seeMoreText"
                        style={{ color: "var(--secondColor)" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSeeMoreClick();
                        }}
                      >
                        Start to See More
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
            );
          })}
        </div>
      ) : (
        <div className="noChapters">No Chapters Available for this Course</div>
      )}
      <div className="courseIntroAboutStartButton">
      
          <button onClick={handleStartNavigate}>Start</button>
       
      </div>

      {showDialog && (
        <div className="customDialogOverlay" ref={overlayRef}>
          <div className="customDialog" ref={dialogRef}>
            <div className="congratsCrossIcon" onClick={closeDialog}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
              </svg>
            </div>
            {dialogType === "noChapters" ? (
              <>
                <div className="congratsDilogHeading">
                  <h2>No Chapters Available</h2>
                </div>
                <div className="congratsDilogText">
                  <p>This course currently has no chapters available.</p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={closeDialog}>OK</button>
                </div>
              </>
            ) : dialogType === "login" ? (
              <>
                <div className="congratsDilogHeading">
                  <h2>Login Required</h2>
                </div>
                <div className="congratsDilogText">
                  <p>Please login and start your Free Trial to start the course.</p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={closeDialog}>Cancel</button>
                  <button onClick={handleLoginNavigate}>Login</button>
                </div>
              </>
            ) : dialogType === "paidCourse" ? (
              <>
                <div className="congratsDilogHeading">
                  <h2>Subscription Required</h2>
                </div>
                <div className="congratsDilogText">
                  <p>
                    This is a premium course. Please subscribe to a paid plan to
                    access it.
                  </p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={closeDialog}>Cancel</button>
                  <button onClick={handleSubscribeNavigate}>Subscribe</button>
                </div>
              </>
            ) : dialogType === "stackLocked" ? (
              <>
                <div className="congratsDilogHeading">
                  <h2>Not in your stack</h2>
                </div>
                <div className="congratsDilogText">
                  <p>
                    This course is not part of your assigned stack. Only courses in your stack are available to open.
                  </p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={closeDialog}>OK</button>
                </div>
              </>
            ) : dialogType === "courseNotFound" ? (
              <>
                <div className="congratsDilogHeading">
                  <h2>Course Not Found</h2>
                </div>
                <div className="congratsDilogText">
                  <p>The requested course could not be found.</p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={closeDialog}>OK</button>
                </div>
              </>
            ) : dialogType === "error" ? (
              <>
                <div className="congratsDilogHeading">
                  <h2>Error</h2>
                </div>
                <div className="congratsDilogText">
                  <p>An error occurred while fetching course data.</p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={closeDialog}>OK</button>
                </div>
              </>
            ) : (
              <>
                <div className="congratsDilogHeading">
                  <h2>Course Progress</h2>
                </div>
                <div className="congratsDilogText">
                  <p>
                    {progress.percentage > 0
                      ? `You are ${progress.percentage}% through the ${
                          progress.isDevice ? "device" : "course"
                        }.`
                      : `You have started this ${
                          progress.isDevice ? "device" : "course"
                        }.`}
                  </p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={handleQuit}>
                    Quit {progress.isDevice ? "Device" : "Course"}
                  </button>
                  <button onClick={handleResume}>
                    Pick Up Where You Left Off
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}