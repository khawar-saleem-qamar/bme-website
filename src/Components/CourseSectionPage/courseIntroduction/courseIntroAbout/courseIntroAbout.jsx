import { useNavigate, useParams } from "react-router-dom";
import "./courseIntroAbout.css";
import { useEffect, useState, useRef } from "react";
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
import LoaderMain from "../../../../customComponents/loader/loader";
import { useApprovedInstitutional } from "../../../../hooks/useApprovedInstitutional";
import { useUserPrebuildStack } from "../../../../hooks/useUserPrebuildStack";
import { useInstitutionalAccessOption } from "../../../../hooks/useInstitutionalAccessOption";
import { useBulkUserAccess } from "../../../../hooks/useBulkUserAccess";
import { useTutorEnrolledSubjects } from "../../../../hooks/useTutorEnrolledSubjects";
import { courseTitlesMatch } from "../../../../utils/courseTitles";
import {
  FREE_TRIAL_ACCESSIBLE_COURSES,
  isFreeTrialCourseId,
  isTitleInFreeTrialList,
} from "../../../../utils/freeTrialContent";

// Define Firestore collection names as constants
const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

export default function CourseIntroAbout() {
  const navigate = useNavigate();
  const { courseId, title, courseName, basicCourse } = useParams();
  const titleOrName = title || courseName;
  const [courseDescription, setCourseDescription] = useState("");
  const [skillsList, setSkillsList] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState("");
  const [progress, setProgress] = useState(null);
  const [progressLoading, setProgressLoading] = useState(true);
  const [showStartButton, setShowStartButton] = useState(false);
  const [design, setDesign] = useState("a");
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const userId = localStorage.getItem("uid");
  const { isApprovedInstitutional } = useApprovedInstitutional();
  const { stackData, subscriptionPlan, isCustomStack } = useUserPrebuildStack();
  const { isInstitutionalUser, accessOption } = useInstitutionalAccessOption();
  const { checkCourseAccess, hasLimitedAccess } = useBulkUserAccess();
  const { isTutorSubjectByName, isTutorSubjectById } = useTutorEnrolledSubjects();
  const useStackBasedLock =
    stackData &&
    (stackData.courses?.length > 0 || stackData.expertiseCourse || (stackData.expandCourseList?.length > 0)) &&
    (isInstitutionalUser
      ? accessOption !== "full_platform" && accessOption !== "device_focused" && accessOption !== "course_focused" && accessOption !== "bmessentials_focused"
      : subscriptionPlan !== "yearly" || !isCustomStack);
  const isCourseAccessible = (courseTitle, isExpertiseTab) => {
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
  console.log(title);

  useEffect(() => {
    const fetchCoursesAndChapters = async () => {
      setProgressLoading(true);
      try {
        console.log("useParams:", { courseId, title, basicCourse });
        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;

        // Fetch course data
        console.log("Fetching course from collection:", collectionName);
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
          setCourseDescription(matchedCourse.description || "");
          if (matchedCourse.design) {
            setDesign(matchedCourse.design);
          }
          if (
            matchedCourse.keypoints &&
            Array.isArray(matchedCourse.keypoints)
          ) {
            setSkillsList(
              matchedCourse.keypoints.map((point) => ({ text: point }))
            );
          }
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
        const chaptersData = chaptersSnapshot.docs
          .map((doc) => ({
            id: doc.id,
            chapterNo: doc.data().chapterNo || 0,
            title: doc.data().title || "Untitled Chapter",
            ...doc.data(),
          }))
          .sort((a, b) => a.chapterNo - b.chapterNo);

        setChapters(chaptersData);
        console.log("Chapters fetched:", chaptersData.length, "length checked");

        // Fetch user progress and check activeCourses
        if (userId) {
          const userDocRef = doc(firestore, "users", userId);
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
              setShowStartButton(false);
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
                  (doc.data().topicRead || []).includes(userId)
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

              // Hide start button if progress is 100%
              if (progressPercentage === 100) {
                setShowStartButton(false);
              }
            } else {
              setShowStartButton(true);
            }
          } else {
            setShowStartButton(true);
          }
        } else {
          setShowStartButton(true);
        }
      } catch (error) {
        console.error("Error fetching courses or chapters:", error);
        setShowStartButton(true);
        setDialogType("error");
        setShowDialog(true);
      } finally {
        setProgressLoading(false);
      }
    };

    fetchCoursesAndChapters();
  }, [courseId, basicCourse, userId]);

const handleStartNavigate = async () => {
    if (chapters.length === 0) {
      setDialogType("noChapters");
      setShowDialog(true);
      return;
    }

    const uid = localStorage.getItem("uid");
    if (!uid) {
      setDialogType("login");
      setShowDialog(true);
      return;
    }

    const isBasicCourse = basicCourse === "basicCourse";
    if (
      (useStackBasedLock || hasLimitedAccess) &&
      !isCourseAccessible(titleOrName, isBasicCourse)
    ) {
      setDialogType(hasLimitedAccess ? "paidCourse" : "stackLocked");
      setShowDialog(true);
      return;
    }
    if (isInstitutionalUser && (accessOption === "device_focused" || accessOption === "bmessentials_focused")) {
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
          } in ${isBasicCourse ? "activeCourses" : "activeCourses"}`
        );

        if (!isCourseActive) {
          updateNeeded = true;
        }
      } else {
        setDialogType("login");
        setShowDialog(true);
        return;
      }

      // Recompute after we know isFreeTrial from Firestore
      const freeTrialUnlockedNow =
        isFreeTrialCourseId(courseId) ||
        isTitleInFreeTrialList(
          courseTitleForMatch,
          FREE_TRIAL_ACCESSIBLE_COURSES,
        );
      const canStartFreeTrialCourse =
        allowedCourseIds.includes(courseId) ||
        (isFreeTrial && freeTrialUnlockedNow);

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
            isDevice ? "activeCourses" : "activeCourses"
          }`
        );
        await updateDoc(userDocRef, {
          [isDevice ? "activeCourses" : "activeCourses"]: arrayUnion(courseId),
        });
      }

      // Navigate with basicCourse appended if applicable
      const navigatePath = isBasicCourse
        ? `/course-introduction/${courseId}/basicCourse`
        : `/course-introduction/${courseId}/${titleOrName || title}`;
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
    const isBasicCourse = basicCourse === "basicCourse";
    if (!userId) {
      navigate(`/course-introduction/${courseId}`);
      setShowDialog(false);
      return;
    }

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
          (topic) => !topic.topicRead.includes(userId)
        );

        if (firstUnreadTopic) {
          const designParam = design || "a";
          navigate(
            `/course-details/${designParam}/${courseId}/${chapter.id}/${firstUnreadTopic.id}`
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
    if (!userId) {
      setShowDialog(false);
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userId);
      const isDevice = progress?.isDevice;
      await updateDoc(userDocRef, {
        [isDevice ? "activeCourses" : "activeCourses"]: arrayRemove(courseId),
        [`courseProgress.${courseId}`]: {},
      });
      setProgress(null);
      setShowStartButton(true);
      navigate(`/course-introduction/${courseId}`);
    } catch (error) {
      console.error("Error quitting course/device:", error);
    } finally {
      setShowDialog(false);
    }
  };

  const closeDialog = () => {
    setShowDialog(false);
    setDialogType("");
  };

  const handleLoginNavigate = () => {
    navigate("/login");
    setShowDialog(false);
    setDialogType("");
  };

  const handleSubscribeNavigate = () => {
    navigate("/userDashboard/my-subscriptions");
    setShowDialog(false);
    setDialogType("");
  };

  return (
    <>
      {loading && <LoaderMain />}
      <div className="courseIntroAbout">
        <div className="courseIntroAboutDesc">
          <p>{courseDescription || "No description available"}</p>
        </div>
        {skillsList.length > 0 && (
          <>
            <div className="courseIntroAboutHeading">
              <p>Skills you'll gain</p>
            </div>
            <div className="courseIntroAboutPointsBox">
              <ul>
                {skillsList.map((list, index) => (
                  <li key={index}>{list.text}</li>
                ))}
              </ul>
            </div>
          </>
        )}
        <div className="courseIntroAboutStartButton">
          <button onClick={handleStartNavigate} aria-label="Start course">
            Start
          </button>
        </div>

        {showDialog && (
          <div className="customDialogOverlay" ref={overlayRef} style={{ zIndex: 9999 }}>
            <div
              className="customDialog"
              ref={dialogRef}
              role="dialog"
              aria-labelledby="dialog-heading"
            >
              <button
                className="congratsCrossIcon"
                onClick={closeDialog}
                aria-label="Close dialog"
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
              {dialogType === "noChapters" ? (
                <>
                  <div className="congratsDilogHeading" id="dialog-heading">
                    <h2>No Chapters Available</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>This course currently has no chapters available.</p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={closeDialog} aria-label="Close">
                      OK
                    </button>
                  </div>
                </>
              ) : dialogType === "login" ? (
                <>
                  <div className="congratsDilogHeading" id="dialog-heading">
                    <h2>Login Required</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>Please login and start your Free Trial to start the course.</p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={closeDialog} aria-label="Cancel">
                      Cancel
                    </button>
                    <button
                      onClick={handleLoginNavigate}
                      aria-label="Go to login"
                    >
                      Login
                    </button>
                  </div>
                </>
              ) : dialogType === "stackLocked" ? (
                <>
                  <div className="congratsDilogHeading" id="dialog-heading">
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
              ) : dialogType === "paidCourse" ? (
                <>
                  <div className="congratsDilogHeading" id="dialog-heading">
                    <h2>Subscription Required</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>
                      This is a premium course. Please subscribe to a paid plan
                      to access it.
                    </p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={closeDialog} aria-label="Cancel">
                      Cancel
                    </button>
                    <button
                      onClick={handleSubscribeNavigate}
                      aria-label="Subscribe"
                    >
                      Subscribe
                    </button>
                  </div>
                </>
              ) : dialogType === "courseNotFound" ? (
                <>
                  <div className="congratsDilogHeading" id="dialog-heading">
                    <h2>Course Not Found</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>The requested course could not be found.</p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={closeDialog} aria-label="Close">
                      OK
                    </button>
                  </div>
                </>
              ) : dialogType === "error" ? (
                <>
                  <div className="congratsDilogHeading" id="dialog-heading">
                    <h2>Error</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>An error occurred while fetching course data.</p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={closeDialog} aria-label="Close">
                      OK
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="congratsDilogHeading" id="dialog-heading">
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
                    <button
                      onClick={handleQuit}
                      aria-label={`Quit ${
                        progress.isDevice ? "device" : "course"
                      }`}
                    >
                      Quit {progress.isDevice ? "Device" : "Course"}
                    </button>
                    <button
                      onClick={handleResume}
                      aria-label="Resume course"
                    >
                      Pick Up Where You Left Off
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}