import { useEffect, useRef, useState } from "react";
import CourseDetailsSliderA from "../courseDetailPage/courseDetailSliderA/courseDetailsSliderA";
import "./courseIntroDetail.css";
import CourseIntroAbout from "../courseIntroduction/courseIntroAbout/courseIntroAbout";
import CourseIntroLesson from "./courseIntroLessons";
import CourseIntroResources from "./courseIntroResources";
import { useParams, useNavigate } from "react-router-dom";
import { firestore } from "../../../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  arrayUnion,
  arrayRemove,
  setDoc,
} from "firebase/firestore";
import QuizGalleryChapters from "../../quizGallery/quizGalleryChapters/quizGalleryChapters";
import LoaderMain from "../../../customComponents/loader/loader";
import ProductTour from "../../../customComponents/ProductTour/ProductTour";
import { syncProfessorStudentProgress } from "../../../utils/syncProfessorStudentProgress";
import { computeCourseTopicProgress } from "../../../utils/computeCourseTopicProgress";
import { useSeatStudentContentLock } from "../../../hooks/useSeatStudentContentLock";
import { useUserPrebuildStack } from "../../../hooks/useUserPrebuildStack";
import { courseTitlesMatch } from "../../../utils/courseTitles";
import {
  FREE_TRIAL_ACCESSIBLE_COURSES,
  isFreeTrialCourseId,
  isTitleInFreeTrialList,
} from "../../../utils/freeTrialContent";

// Constants
const CERTIFICATE_PROMPT_INTERVAL = 43200000; // 12 hours in milliseconds
const CERTIFICATE_PROGRESS_THRESHOLD = 60; // Minimum progress for certificate eligibility
const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

export default function CourseIntroDetail() {
  const [activeTab, setActiveTab] = useState(1);
  const { courseId, courseName, basicCourse } = useParams();
  const isBasicCourse = basicCourse === "basicCourse" || courseName === "basicCourse";
  const [sliderImages, setSliderImages] = useState([]);
  const [thumbnailImages, setThumbnailImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [courseTitle, setCourseTitle] = useState("");
  const [design, setDesign] = useState("a");
  const { stackData } = useUserPrebuildStack();
  const navigate = useNavigate();
  const [progress, setProgress] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState("");
  const [resumeLoading, setResumeLoading] = useState(false);
  const [chapters, setChapters] = useState([]);
  const [hasAppliedForCertificate, setHasAppliedForCertificate] = useState(
    () => {
      return localStorage.getItem(`hasApplied_${courseId}`) === "true";
    }
  );
  const certificateIntervalRef = useRef(null);
  const [lastLaterClick, setLastLaterClick] = useState(() => {
    const stored = localStorage.getItem(`lastLaterClick_${courseId}`);
    return stored ? parseInt(stored, 10) : 0;
  });
  const [showTour, setShowTour] = useState(false);
  const userId = localStorage.getItem("uid");
  const {
    isSeatStudentWithoutSubscription,
    mustUseLectureAssignmentsOnly,
    isCourseAllowed: isSeatCourseAllowed,
    loading: seatAccessLoading,
  } = useSeatStudentContentLock();

  // Time-on-page heartbeat → institutesAnalytics timeSpentByDay + live topicRead %
  useEffect(() => {
    if (!courseId || !userId) return;
    if (localStorage.getItem("isStudent") !== "true") return;
    const interval = setInterval(async () => {
      try {
        const live = await computeCourseTopicProgress(courseId, userId, {
          isBasicCourse,
        });
        await syncProfessorStudentProgress({
          courseId,
          progressPercent: live.percentage,
          completed: live.percentage >= 100,
          timeSpentDeltaSeconds: 60,
          note: "Time spent",
          completedTopics: live.completedTopics,
          totalTopics: live.totalTopics,
        });
      } catch {
        /* ignore heartbeat errors */
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [courseId, userId, isBasicCourse]);

  // Deep-link guard for professor-assigned students
  useEffect(() => {
    if (seatAccessLoading) return;
    if (!isSeatStudentWithoutSubscription && !mustUseLectureAssignmentsOnly) {
      return;
    }
    if (isSeatCourseAllowed(courseId, courseTitle) !== true) {
      navigate("/courses", { replace: true });
    }
  }, [
    seatAccessLoading,
    isSeatStudentWithoutSubscription,
    mustUseLectureAssignmentsOnly,
    isSeatCourseAllowed,
    courseId,
    courseTitle,
    navigate,
  ]);

  const Tabs = ["Overview", "Chapters", "Quizzes", "Images"];

  const tourSteps = [
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(1)',
      title: 'Overview',
      description: 'This is where your course begins.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(1)',
      title: 'Overview',
      description: 'The Overview tab gives you a short introduction to the course, what topics are covered, and why they matter.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(1)',
      title: 'Overview',
      description: 'You’ll also see the skills you’ll gain by completing it — technical abilities, biomedical insights, and practical problem-solving.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(2)',
      title: 'Chapters',
      description: 'The Chapters tab is your structured learning space.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(2)',
      title: 'Chapters',
      description: 'You can open them one by one, follow lessons step by step, and track your progress with progress trackers inside each lesson.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(2)',
      title: 'Chapters',
      description: 'Each course is divided into clear chapters, each housing its own set of clearly arranged lessons.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(3)',
      title: 'Quizzes',
      description: 'The Quizzes tab helps you practice and reinforce knowledge.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(3)',
      title: 'Quizzes',
      description: 'Quizzes are organized by chapter, so you can practice as you learn.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(3)',
      title: 'Quizzes',
      description: 'Quiz 1 gives you multiple-choice questions for quick checks.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(3)',
      title: 'Quizzes',
      description: 'Quiz 2 uses fill-in-the-blanks for deeper recall.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(3)',
      title: 'Quizzes',
      description: 'Quiz 3 is for personal study, with open-ended and case-based questions that you can hide',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(4)',
      title: 'Images',
      description: 'The Images tab is your quick-access visual library.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(4)',
      title: 'Images',
      description: 'Every chapter has a set number of images, each with its own custom explanation. All chapter images are neatly arranged in their respective folders.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(4)',
      title: 'Images',
      description: 'You can browse them anytime for revision or fast learning, even without entering the full course.',
      position: 'bottom',
    },
    {
      selector: '.courseIntroDetailsTabBar button:nth-child(4)',
      title: 'Images',
      description: 'It’s a powerful tool for visual learners and quick recall.',
      position: 'bottom',
    },
  ];

  // Function to mark the course intro tour as completed in Firestore
  const markTourCompleted = async () => {
    if (!userId) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(userTutorialDocRef, { CourseIntro: true }, { merge: true });
      console.log("CourseIntro tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking course intro tour as completed:", error);
    }
  };

  // Function to set CourseIntro to true when tour starts
  const markTourStarted = async () => {
    if (!userId) {
      console.error("No user ID found when marking tour started");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(userTutorialDocRef, { CourseIntro: true }, { merge: true });
      console.log("CourseIntro field set to true when tour started");
    } catch (error) {
      console.error("Error setting CourseIntro to true:", error);
    }
  };

  // Check tour status from userTutorials collection
  useEffect(() => {
    console.log("Checking tour status for user:", userId);
    const checkTourStatus = async () => {
      if (!userId) {
        console.warn("No user ID found, disabling tour");
        setShowTour(false);
        return;
      }

      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", userId);
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          console.log("userTutorials document data:", tutorialData);
          setShowTour(!tutorialData.CourseIntro);
          console.log("Show tour set to:", !tutorialData.CourseIntro);
        } else {
          console.warn("userTutorials document not found for user:", userId);
          setShowTour(true);
          console.log("Show tour set to true (no document found)");
        }
      } catch (error) {
        console.error("Error checking tour status:", error);
        setShowTour(true);
        console.log("Show tour set to true due to error");
      }
    };

    checkTourStatus();
  }, [userId]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Tour is starting for user:", userId);
      markTourStarted();
    } else {
      console.log("Tour is not shown for user:", userId);
    }
  }, [showTour, userId]);

  const scrollToTabs = (isChaptersTab = false) => {
    if (isChaptersTab) {
      const courseIntroLesson = document.querySelector(".courseIntroLesson");
      const navbar = document.querySelector(".nabarHomeMain");

      if (courseIntroLesson && navbar) {
        const navbarHeight = navbar.clientHeight;
        const lessonTop =
          courseIntroLesson.getBoundingClientRect().top + window.scrollY;
        const chaptersOffset = 200;
        const scrollPosition = lessonTop - navbarHeight - chaptersOffset;

        window.scrollTo({
          top: scrollPosition,
          left: window.scrollX,
          behavior: "smooth",
        });
      }
    } else {
      const tabs = document.querySelector(".courseIntroDetailsTabBar");
      const navbar = document.querySelector(".nabarHomeMain");

      if (tabs && navbar) {
        const navbarHeight = navbar.clientHeight;
        const tabsTop = tabs.getBoundingClientRect().top + window.scrollY;
        const scrollPosition = tabsTop - navbarHeight - 10;

        window.scrollTo({
          top: scrollPosition,
          left: window.scrollX,
          behavior: "smooth",
        });
      }
    }
  };

  const handleTabClick = (tabIndex) => {
    setLoading(true);
    setActiveTab(tabIndex);
    setTimeout(() => {
      setLoading(false);
      scrollToTabs(tabIndex === 1);
    }, 500);
  };

  useEffect(() => {
    window.addEventListener("load", () => scrollToTabs(activeTab === 1));
    return () =>
      window.removeEventListener("load", () => scrollToTabs(activeTab === 1));
  }, [activeTab]);

  useEffect(() => {
    const fetchCourseData = async () => {
      setLoading(true);
      try {
        const collectionName = isBasicCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;

        console.log("useParams:", { courseId, courseName, basicCourse });
        console.log("Fetching course from collection:", collectionName);

        const courseRef = doc(firestore, collectionName, courseId);
        const courseSnap = await getDoc(courseRef);
        if (courseSnap.exists()) {
          const courseData = courseSnap.data();
          setCourseTitle(
            courseData.title ||
              courseData.courseTitle ||
              courseData.course ||
              "Untitled Course"
          );
          setDesign(courseData.design);
          // Fetch both sliderImages and thumbnailImages
          const sliderImages = courseData.sliderImages || [];
          const thumbnailImages = courseData.thumbnailImages || [];
          const fetchedSliderImages = sliderImages
            .filter((imageObj) => imageObj.url)
            .map((imageObj) => imageObj.url);
          const fetchedThumbnailImages = thumbnailImages
            .filter((imageObj) => imageObj.url)
            .map((imageObj) => imageObj.url);
          setSliderImages(fetchedSliderImages);
          setThumbnailImages(fetchedThumbnailImages);
          console.log("Fetched course slider images:", fetchedSliderImages);
          console.log("Fetched course thumbnail images:", fetchedThumbnailImages);
        } else {
          console.warn(
            `No course found with ID: ${courseId} in collection: ${collectionName}`
          );
          setSliderImages([]);
          setThumbnailImages([]);
          setDialogType("courseNotFound");
          setShowDialog(true);
        }

        const chaptersRef = collection(
          firestore,
          collectionName,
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

        const uid = localStorage.getItem("uid");
        if (uid) {
          const userDocRef = doc(firestore, "users", uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const activeCourses = userData.activeCourses || [];
            const activeDevices = userData.activeDevices || [];
            const courseProgress = userData.courseProgress?.[courseId] || null;

            const isSeatStudent =
              localStorage.getItem("isStudent") === "true";
            if (
              activeCourses.includes(courseId) ||
              activeDevices.includes(courseId) ||
              isSeatStudent
            ) {
              const {
                percentage: progressPercentage,
                completedTopics,
                totalTopics,
              } = await computeCourseTopicProgress(courseId, uid, {
                isBasicCourse,
              });

              if (
                activeCourses.includes(courseId) ||
                activeDevices.includes(courseId)
              ) {
                setProgress({
                  percentage: progressPercentage,
                  isDevice: activeDevices.includes(courseId),
                });
              }

              // Exact same % as this page → institutesAnalytics for Course Configuration
              syncProfessorStudentProgress({
                courseId,
                progressPercent: progressPercentage,
                completed: progressPercentage === 100,
                note: "Course intro progress",
                completedTopics,
                totalTopics,
              });

              if (progressPercentage === 100 && activeCourses.includes(courseId)) {
                await updateDoc(userDocRef, {
                  activeCourses: arrayRemove(courseId),
                  courses: arrayUnion(courseId),
                });
                console.log(
                  `Course ${courseId} moved from activeCourses to courses`
                );
              }

              if (!hasAppliedForCertificate) {
                const certificateRef = doc(
                  firestore,
                  "certificateApplications",
                  `${uid}_${courseId}`
                );
                const certificateSnap = await getDoc(certificateRef);
                if (certificateSnap.exists()) {
                  setHasAppliedForCertificate(true);
                  localStorage.setItem(`hasApplied_${courseId}`, "true");
                  if (certificateIntervalRef.current) {
                    clearInterval(certificateIntervalRef.current);
                    certificateIntervalRef.current = null;
                  }
                  localStorage.removeItem(`lastLaterClick_${courseId}`);
                  setLastLaterClick(0);
                }
              }
            }
          }
        }
      } catch (error) {
        console.error("Error fetching course data:", error);
        setSliderImages([]);
        setThumbnailImages([]);
        setDialogType("error");
        setShowDialog(true);
      } finally {
        setLoading(false);
      }
    };

    if (courseId) {
      fetchCourseData();
    }
  }, [courseId, hasAppliedForCertificate, isBasicCourse]);

  useEffect(() => {
    if (
      hasAppliedForCertificate ||
      !progress ||
      progress.percentage < CERTIFICATE_PROGRESS_THRESHOLD ||
      showDialog
    ) {
      if (certificateIntervalRef.current) {
        clearInterval(certificateIntervalRef.current);
        certificateIntervalRef.current = null;
      }
      return;
    }

    const showCertificateDialog = () => {
      // if (
      //   !hasAppliedForCertificate &&
      //   progress.percentage >= CERTIFICATE_PROGRESS_THRESHOLD &&
      //   !showDialog &&
      //   Date.now() - lastLaterClick >= CERTIFICATE_PROMPT_INTERVAL
      // ) {
      //   // setDialogType("certificatePrompt");
      //   // setShowDialog(true);
      // }
    };

  
  }, [progress, hasAppliedForCertificate, showDialog, lastLaterClick]);

  const handleStartNavigate = async () => {
    const collectionName = isBasicCourse
      ? EXPERTISE_COURSE_COLLECTION
      : COURSES_COLLECTION;

    setLoading(true);
    try {
      const chaptersRef = collection(
        firestore,
        collectionName,
        courseId,
        "chapters"
      );
      const chaptersSnapshot = await getDocs(chaptersRef);
      const chaptersData = chaptersSnapshot.docs.map((doc) => ({
        id: doc.id,
        chapterNo: doc.data().chapterNo || 0,
        ...doc.data(),
      }));

      if (chaptersData.length === 0) {
        setLoading(false);
        setDialogType("noChapters");
        setShowDialog(true);
        return;
      }

      const uid = localStorage.getItem("uid");
      if (!uid) {
        setLoading(false);
        setDialogType("login");
        setShowDialog(true);
        return;
      }

      // Free-trial unlock: allowlist titles OR free stack membership (IDs kept as legacy fallback)
      const allowedCourseIds = ["RS2EiGEY3q0QlPYel0vS", "xuEIZC0dQXL48gRIzXr9"];
      const courseTitleForMatch = decodeURIComponent(
        String(courseTitle || courseName || "").replace(/\+/g, " "),
      );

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
        setLoading(false);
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
        setLoading(false);
        setDialogType("paidCourse");
        setShowDialog(true);
        return;
      } else if (isFreeTrial && !isBasicCourse) {
        // Free trial but this course is outside the free stack / allowlist
        setLoading(false);
        setDialogType("paidCourse");
        setShowDialog(true);
        return;
      }
      // If subscription exists and is NOT free trial, allow navigation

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

      navigate(`/course-introduction/${courseId}`);
      scrollToTabs();
    } catch (error) {
      console.error("Error updating active courses/devices:", error);
      navigate(`/course-introduction/${courseId}`);
    } finally {
      setLoading(false);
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

    setResumeLoading(true);
    const collectionName = isBasicCourse
      ? EXPERTISE_COURSE_COLLECTION
      : COURSES_COLLECTION;

    try {
      const userDocRef = doc(firestore, "users", uid);
      const userDoc = await getDoc(userDocRef);
      const pagesRead = (userDoc.exists() ? userDoc.data().pagesRead || [] : []).filter(
        (entry) => entry.courseId === courseId
      );

      // Find the last lesson that was started but not completed (so we resume where user left)
      let lastIncomplete = null;
      for (const chapter of chapters) {
        const topicsRef = collection(
          firestore,
          collectionName,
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

        for (const topic of topicsData) {
          const entry = pagesRead.find(
            (e) => e.chapterId === chapter.id && e.topicId === topic.id
          );
          if (entry && entry.scrollProgress && entry.totalPages) {
            let totalProgress = 0;
            for (let p = 1; p <= entry.totalPages; p++) {
              totalProgress += entry.scrollProgress[p] || 0;
            }
            const completed =
              totalProgress >= (entry.totalPages * 100 - 1);
            if (!completed) {
              lastIncomplete = { chapter, topic, entry };
            }
          }
        }
      }

      if (lastIncomplete) {
        const { chapter, topic, entry } = lastIncomplete;
        const path = isBasicCourse
          ? `/course-details/${design}/${courseId}/${chapter.id}/${topic.id}/basicCourse`
          : `/course-details/${design}/${courseId}/${chapter.id}/${topic.id}`;
        navigate(path, {
          state: {
            resumeScroll: true,
            scrollProgress: entry.scrollProgress || {},
            totalPages: entry.totalPages || 1,
          },
        });
        setShowDialog(false);
        return;
      }

      // No in-progress lesson: use first unread topic
      for (const chapter of chapters) {
        const topicsRef = collection(
          firestore,
          collectionName,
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
          if (isBasicCourse) {
            navigate(
              `/course-details/${design}/${courseId}/${chapter.id}/${firstUnreadTopic.id}/basicCourse`
            );
          } else {
            navigate(
              `/course-details/${design}/${courseId}/${chapter.id}/${firstUnreadTopic.id}`
            );
          }
          setShowDialog(false);
          return;
        }
      }
      navigate(`/course-introduction/${courseId}${isBasicCourse ? "/basicCourse" : ""}`);
      scrollToTabs();
    } catch (error) {
      console.error("Error finding unread topic:", error);
      navigate(`/course-introduction/${courseId}`);
    } finally {
      setResumeLoading(false);
    }
    setShowDialog(false);
  };

  const handleQuit = async () => {
    setShowDialog(false);
    setDialogType("");

    const uid = localStorage.getItem("uid");
    if (!uid) {
      navigate("/courses");
      return;
    }

    const collectionName = isBasicCourse
      ? EXPERTISE_COURSE_COLLECTION
      : COURSES_COLLECTION;

    try {
      setLoading(true);
      const userDocRef = doc(firestore, "users", uid);
      const isDevice = progress?.isDevice;

      const userDoc = await getDoc(userDocRef);
      const userData = userDoc.exists() ? userDoc.data() : {};
      const pagesRead = userData.pagesRead || [];
      const completedTopics = userData.completedTopics || [];

      const updatedPagesRead = pagesRead.filter(
        (entry) => entry.courseId !== courseId
      );
      const updatedCompletedTopics = completedTopics.filter(
        (entry) => entry.courseId !== courseId
      );

      const updates = {
        [`courseProgress.${courseId}`]: null,
        [isDevice ? "activeDevices" : "activeCourses"]: arrayRemove(courseId),
        pagesRead: updatedPagesRead,
        completedTopics: updatedCompletedTopics,
      };

      await updateDoc(userDocRef, updates);

      for (const chapter of chapters) {
        const topicsRef = collection(
          firestore,
          collectionName,
          courseId,
          "chapters",
          chapter.id,
          "chapterTopics"
        );
        const topicsSnapshot = await getDocs(topicsRef);
        for (const topicDoc of topicsSnapshot.docs) {
          const topicData = topicDoc.data();
          if (topicData.topicRead && topicData.topicRead.includes(uid)) {
            await updateDoc(doc(topicsRef, topicDoc.id), {
              topicRead: arrayRemove(uid),
            });
          }
        }
      }

      setProgress(null);
      navigate("/courses");
    } catch (error) {
      console.error("Error quitting course/device:", error);
      setDialogType("error");
      setShowDialog(true);
    } finally {
      setLoading(false);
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

  const handleUnlockCertificate = async () => {
    const uid = localStorage.getItem("uid");
    if (!uid) {
      setDialogType("login");
      setShowDialog(true);
      return;
    }

    try {
      setLoading(true);
      const certificateRef = doc(
        firestore,
        "certificateApplications",
        `${uid}_${courseId}`
      );
      await setDoc(certificateRef, {
        userId: uid,
        courseId: courseId,
        courseTitle: courseTitle,
        progress: progress?.percentage || 0,
        isDevice: progress?.isDevice || false,
        appliedAt: new Date().toISOString(),
        status: "pending",
      });
      setHasAppliedForCertificate(true);
      localStorage.setItem(`hasApplied_${courseId}`, "true");
      if (certificateIntervalRef.current) {
        clearInterval(certificateIntervalRef.current);
        certificateIntervalRef.current = null;
      }
      localStorage.removeItem(`lastLaterClick_${courseId}`);
      setLastLaterClick(0);
      setDialogType("certificateApplied");
      setShowDialog(true);
    } catch (error) {
      console.error("Error applying for certificate:", error);
      setDialogType("error");
      setShowDialog(true);
    } finally {
      setLoading(false);
    }
  };

  const handleLater = () => {
    setShowDialog(false);
    setDialogType("");
    const currentTime = Date.now();
    setLastLaterClick(currentTime);
    localStorage.setItem(`lastLaterClick_${courseId}`, currentTime.toString());
  };

  return (
    <>
      {loading && <LoaderMain />}
      <div className="courseIntroDetailMain">
        <div className="courseIntroDetail">
        
            <CourseDetailsSliderA
              sliderImages={sliderImages}
              thumbnailImages={thumbnailImages}
              loading={loading}
            />
          
          <div className="courseIntroDetailHeading">
            <p className="home_head_beamer">{courseTitle}</p>
          </div>
          <div className="courseIntroDetailTabBarMain">
            <div className="courseIntroDetailsTabBar">
              {Tabs.map((tabs, index) => (
                <button
                  key={index}
                  className={`courseIntroDetailsTabButton ${
                    activeTab === index ? "active" : ""
                  }`}
                  onClick={() => handleTabClick(index)}
                  disabled={loading}
                >
                  {tabs}
                </button>
              ))}
            </div>
          </div>
          <div className="courseIntroAboutStartButton">
            {loading ? (
              <button disabled>
                <div className="button-spinner"></div>
              </button>
            ) : progress ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleProgressClick();
                }}
                aria-label="View course progress"
              >
                {progress.percentage > 0 ? (
                  <div
                    className="circular-progress"
                    style={{ "--progress": progress.percentage }}
                  >
                    <span className="progress-value">
                      {progress.percentage}% Complete
                    </span>
                  </div>
                ) : (
                  "In Progress"
                )}
              </button>
            ) : (
              <button
                onClick={handleStartNavigate}
                aria-label="Start course"
              >
                Start
              </button>
            )}
          </div>
          {activeTab === 0 && (
            <div className="courseDetailAboutSection">
              <CourseIntroAbout />
            </div>
          )}
          {activeTab === 1 && (
            <div className="courseDetailAboutSection">
              <CourseIntroLesson scrollToTabs={scrollToTabs} />
            </div>
          )}
          {activeTab === 2 && (
            <div className="courseDetailAboutSection">
              <QuizGalleryChapters />
            </div>
          )}
          {activeTab === 3 && (
            <div className="courseDetailAboutSection">
              <CourseIntroResources />
            </div>
          )}
        </div>
        {showDialog && (
          <div className="customDialogOverlay" style={{ zIndex: 9999 }} role="presentation">
            <div
              className="customDialog"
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
                  <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
                </svg>
              </button>
              {dialogType === "noChapters" ? (
                <>
                  <div
                    className="congratsDilogHeading"
                    id="dialog-heading"
                  >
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
                  <div
                    className="congratsDilogHeading"
                    id="dialog-heading"
                  >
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
              ) : dialogType === "paidCourse" ? (
                <>
                  <div
                    className="congratsDilogHeading"
                    id="dialog-heading"
                  >
                    <h2>Subscription Required</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>
                      This is a premium course. Please subscribe to a paid
                      plan to access it.
                    </p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={closeDialog} aria-label="Cancel">
                      Cancel
                    </button>
                    <button
                      onClick={() =>
                        navigate("/userDashboard/my-subscriptions")
                      }
                      aria-label="Subscribe"
                    >
                      Subscribe
                    </button>
                  </div>
                </>
              ) : dialogType === "certificatePrompt" ? (
                <>
                  <div
                    className="congratsDilogHeading"
                    id="dialog-heading"
                  >
                    <h2>Congratulations!</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>
                      You've completed {progress?.percentage ?? 0}% of the{" "}
                      {progress?.isDevice ? "device" : "course"}! You're
                      eligible to unlock your certificate.
                    </p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={handleLater} aria-label="Later">
                      Later
                    </button>
                    <button
                      onClick={handleUnlockCertificate}
                      aria-label="Unlock certificate"
                    >
                      Unlock Certificate
                    </button>
                  </div>
                </>
              ) : dialogType === "certificateApplied" ? (
                <>
                  <div
                    className="congratsDilogHeading"
                    id="dialog-heading"
                  >
                    <h2>Application Successful!</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>
                      Your certificate application has been submitted.
                      Awaiting certificate preparation by the admin.
                    </p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={closeDialog} aria-label="Close">
                      OK
                    </button>
                  </div>
                </>
              ) : dialogType === "error" ? (
                <>
                  <div
                    className="congratsDilogHeading"
                    id="dialog-heading"
                  >
                    <h2>Error</h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>
                      Failed to{" "}
                      {progress?.isDevice ? "quit device" : "quit course"}.
                      Please try again later.
                    </p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={closeDialog} aria-label="Close">
                      OK
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="congratsDilogHeading"
                    id="dialog-heading"
                  >
                    <h2>Course Progress</h2>
                  </div>
                  <div className="congratsDilogText">
                    {resumeLoading ? (
                      <div className="courseIntroResumeLoading">
                        <div className="courseIntroResumeLoadingSpinner" />
                        <p>Checking your previous progress...</p>
                        <p className="courseIntroResumeLoadingSubtext">
                          Taking you right where you left off
                        </p>
                      </div>
                    ) : (
                      <p>
                        {progress?.percentage > 0
                          ? `You are ${progress.percentage}% through the ${
                              progress?.isDevice ? "device" : "course"
                            }.`
                          : `You have started this ${
                              progress?.isDevice ? "device" : "course"
                            }.`}
                      </p>
                    )}
                  </div>
                  {!resumeLoading && (
                    <div className="dilogBoxCongratsButtons">
                      <button
                        onClick={handleQuit}
                        aria-label={`Quit ${
                          progress?.isDevice ? "device" : "course"
                        }`}
                      >
                        Quit {progress?.isDevice ? "Device" : "Course"}
                      </button>
                      <button
                        onClick={handleResume}
                        aria-label="Resume course"
                      >
                        Pick Up Where You Left Off
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
      {!loading && showTour && (
        <ProductTour
          steps={tourSteps}
          onComplete={() => {
            console.log("Tour completed, calling markTourCompleted");
            markTourCompleted();
          }}
        />
      )}
    </>
  );
}