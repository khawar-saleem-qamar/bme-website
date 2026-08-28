import React, { useState, useEffect, useRef } from "react";
import "./courseDetailsDesignB.css";
import CourseDetailSliderB from "./courseDetailsSliderB/courseDetailSliderB";
import CourseDesignBQuiz from "./courseDetailPageQuiz/courseDetailBQuiz";
import NextPageComp from "../../../customComponents/nextPageComp/nextPage";
import NextPageComp2 from "../../../customComponents/nextPageComp/nextPage2";
import ImageDialog from "../../../customComponents/imageDilog/imageDilog";
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  setDoc,
  arrayUnion,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import parse from "html-react-parser";
import { firestore } from "../../../firebase";
import LoaderMain from "../../../customComponents/loader/loader";
import ProductTour from "../../../customComponents/ProductTour/ProductTour";
import { isPhysicsTopic, getSelectionTextWithMath } from "../../../utils/intelligentEquationEngine";
import { isInstituteUser } from "../../../utils/isInstituteUser";
import OptimizedEquationRenderer from "../../../utils/OptimizedEquationRenderer";
import "../../../utils/optimizedEquationStyles.css";
import {
  getGoogleUkUsVoices,
  speakWithGoogleVoice,
  stopGoogleSpeech,
} from "../../../utils/googleSpeechTTS";
import { syncCourseProgressFromTopicReads } from "../../../utils/syncProfessorStudentProgress";
import {
  getFirstUnlockedDeviceImageIndex,
  getNextTasteDeviceTopic,
  getTasteCourseEntryImageIndex,
  isInTasteMode,
  isTasteDeviceImageUnlocked,
  isTasteDeviceTopicFree,
  recordTasteDeviceImageOpen,
  recordTasteCourseImageOpen,
  tasteCourseProgressKey,
  tasteDeviceProgressKey,
  upsertTasteGuestProgress,
  completeTasteGuestProgress,
  finalizeTasteGuestLessonProgress,
  requestTasteSoftThenNavigate,
  getTasteGuestProgress,
  resolveTasteCourseEndOfChapter,
} from "../../../utils/tasteSystem";
import { restoreDocumentScroll, restoreDocumentScrollSoon } from "../../../utils/restoreDocumentScroll";

const deviceTopics = [
  { id: 1, title: "Overview", topic: "overview" },
  { id: 2, title: "Operations", topic: "operations" },
  { id: 3, title: "Importance", topic: "importance" },
  { id: 4, title: "physics", topic: "physics" },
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

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse"; // Fixed typo

export default function CourseDetailsDesignB() {
  const [currentLessonPage, setCurrentLessonPage] = useState(1);
  const [totalLessonPages, setTotalLessonPages] = useState(1);
  const [isChapterQuizCompleted, setIsChapterQuizCompleted] = useState(false);
  const [topicData, setTopicData] = useState({
    topicTitle: "",
    topicContent: [],
  });
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [totalTopics, setTotalTopics] = useState(1);
  const [topicsList, setTopicsList] = useState([]);
  const [currentTopicNumb, setCurrentTopicNumb] = useState(null);
  const [nextChapterName, setNextChapterName] = useState("");
  const [chapters, setChapters] = useState([]);
  const currentUserUid = localStorage.getItem("uid");
  const {
    courseId,
    chapterId,
    lessonId,
    design,
    device,
    deviceId,
    deviceTopic,
    basicCourse,
  } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const resumeScrollApplied = useRef(false);
  const tasteAutoImageOpenedRef = useRef(false);

  // Post-signup / post-trial resume: clear stuck Soft/Hard overflow locks
  useEffect(() => {
    restoreDocumentScrollSoon();
  }, [courseId, chapterId, lessonId, deviceId, deviceTopic]);

  // After Soft → signup → trial, authChange can land after first paint
  useEffect(() => {
    const onAuth = () => restoreDocumentScrollSoon();
    window.addEventListener("authChange", onAuth);
    return () => window.removeEventListener("authChange", onAuth);
  }, []);

  const [images, setImages] = useState([]);
  const [dialogImage, setDialogImage] = useState(null);
  const [dialogDescription, setDialogDescription] = useState("");
  const [dialogTasteImageIndex, setDialogTasteImageIndex] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showTopNextPage, setShowTopNextPage] = useState(true);
  const [flexDirection, setFlexDirection] = useState("column");
  const [selectedText, setSelectedText] = useState("");
  const [showSpeakButton, setShowSpeakButton] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const [showVoiceList, setShowVoiceList] = useState(false);
  const [buttonPosition, setButtonPosition] = useState({ x: 0, y: 0 });
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pitch, setPitch] = useState(1);
  const [rate, setRate] = useState(1);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [dropdownPosition, setDropdownPosition] = useState("right");
  const contentRef = useRef(null);
  const componentRef = useRef(null);
  const utteranceRef = useRef(null);
  const buttonRef = useRef(null);
  const voiceDropdownRef = useRef(null);
  const lastScrollY = useRef(0);
  const lastSavedProgress = useRef(0);
  const isDeviceRoute = !!device;
  const isExpertiseCourse = basicCourse === "basicCourse";
  const [showTour, setShowTour] = useState(false);
  const hasAwardedAudioReward = useRef(false);

  const ITEMS_PER_PAGE = 2;
  const MAX_CONTENT_FOR_SINGLE_PAGE = 4;

  const deviceTourSteps = [
    {
      selector: ".courseDetailsTabbar",
      title: "",
      description:
        "Welcome to your structured learning hub! Each device is broken down into 13 clear sections. Tap on any section to start instantly, and your journey is tracked in real time.",
      position: "top",
    },
    {
      selector: ".courseDetailSliderBOpenedImg",
      title: "Study Images ",
      description:
        "Learning is more than words. Here you’ll find powerful study images for every chapter. Click one, and it transforms into a detailed visual explanation — making even complex topics crystal clear.",
      position: "left",
    },
    {
      selector: ".courseDetailsDesignBLeftDesc",
      title: "AI Voice Reader",
      description:
        "Tired of reading? Selct any text and let our AI voice read it aloud. Learn hands-free, or just sit back and absorb knowledge like a podcast made just for you.",
      position: "right",
    },

    {
      selector: ".notebook-button img",
      title: "Digital Notepad ",
      description:
        "Ideas don’t wait — and neither should you. With the built-in notepad, you can capture insights, formulas, or reminders instantly. Your notes can stay right here or can be downloaded to your PC.",
      position: "top",
    },
    {
      selector: ".nextPageCompMain .paginationClickMe",
      title: "Did You Know?",
      description:
        "Want to go beyond the lesson? Tap Did You Know? for fascinating mini-facts and hidden gems. These quick insights make your learning richer, surprising you with details you didn’t expect.",
      position: "top",
    },
  ];

  const courseTourSteps = [
    {
      selector: ".courseDetailsTabbar .tab-button:nth-child(1)",
      title: "Chapters & Lessons ",
      description:
        "Welcome to your structured learning hub! Each course is broken down into clear chapters. Tap one to reveal its lessons — like peeling back layers of discovery. Every click takes you deeper, and your journey is tracked in real time.",
      position: "right",
    },
  
    {
      selector:
        ".courseDetailSliderBOpenedImg",
      title: "Study Images ",
      description:
        "Learning is more than words. Here you’ll find powerful study images for every chapter. Click one, and it transforms into a detailed visual explanation — making even complex topics crystal clear.",
      position: "left",
    },
    {
      selector: ".courseDetailsDesignBLeft .courseDetailsDesignBLeftDesc p",
      title: "AI Voice Reader",
      description:
        "Tired of reading? Select any text and let our AI voice read it aloud. Learn hands-free, or just sit back and absorb knowledge like a podcast made just for you.",
      position: "right",
    },
  {
  selector: ".notebook-button img",
  title: "Digital Notepad",
  description: "Ideas don’t wait — and neither should you. With the built-in notepad, you can capture insights, formulas, or reminders instantly. Your notes can stay right here or can be downloaded to your PC.",
  position: "top",
  arrowAlignment: "right"  // Arrow will now be in the bottom-right corner of the tooltip
},
    {
      selector: ".nextPageCompMain .paginationClickMe",
      title: "Did You Know?",
      description:
        "Want to go beyond the lesson? Tap Did You Know? for fascinating mini-facts and hidden gems. These quick insights make your learning richer, surprising you with details you didn’t expect.",
      position: "right",
    },
  ];

  const markTourCompleted = async () => {
    if (!currentUserUid) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(
        firestore,
        "userTutorials",
        currentUserUid
      );
      const field = isDeviceRoute ? "DeviceStudyPage" : "CourseStudyPageDesignB";
      await setDoc(userTutorialDocRef, {
        [field]: true,
      }, { merge: true });
      console.log("Tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking tour as completed:", error);
    }
  };
  const markTourStarted = async () => {
    if (!currentUserUid) {
      console.error("No user ID found when marking tour started");
      return;
    }

    try {
      const userTutorialDocRef = doc(
        firestore,
        "userTutorials",
        currentUserUid
      );
      const field = isDeviceRoute ? "DeviceStudyPage" : "CourseStudyPageDesignB";
      await setDoc(userTutorialDocRef, {
        [field]: true,
      }, { merge: true });
      console.log("Field set to true when tour started");
    } catch (error) {
      console.error("Error setting field to true:", error);
    }
  };

useEffect(() => {
  if (!currentUserUid || !isSpeaking) return;
  if (isInstituteUser()) return;

  // Skip if already awarded this session
  if (hasAwardedAudioReward.current) return;

  const timer = setTimeout(async () => {
    // Double-check still speaking after 2 seconds
    if (!isSpeaking) {
      console.log("Voice stopped before 2s → no audio reward");
      return;
    }

    hasAwardedAudioReward.current = true;

    const userPointsRef = doc(firestore, "EssentiaPoints", currentUserUid);

    try {
      const snap = await getDoc(userPointsRef);
      if (!snap.exists()) return;

      const data = snap.data();
      const dailyEP = Number(data?.dailyEP) || 0;
      const totalEP = Number(data?.totalEP) || 0;
      const hiddenPoints = Number(data?.hiddenPoints) || 0;
      const tier = data?.tier || "bronze";

      // Already claimed audio reward today?
      if (data?.dailyActions?.audio === true) {
        console.log("Audio reward already claimed today");
        return;
      }

      const basePointsRef = doc(firestore, "EPPoints", currentUserUid);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(basePointsData?.audio) || 10;

      const capReached = dailyEP >= 200;

      let pointsToVisible = 0;
      if (!capReached) {
        pointsToVisible = Math.min(basePoints, 200 - dailyEP);
      }

      const newDailyEP = dailyEP + pointsToVisible;
      const newTotalEP = totalEP + pointsToVisible;
      const newHiddenPoints = hiddenPoints + basePoints; // Always full amount

      // Update tier
      let newTier = tier;
      if (newTotalEP >= 10000) newTier = "platinum";
      else if (newTotalEP >= 4000) newTier = "gold";
      else if (newTotalEP >= 1500) newTier = "silver";

      // Always mark as claimed and update hiddenPoints (even if cap reached)
      await setDoc(userPointsRef, {
        dailyActions: {
          ...(data?.dailyActions || {}),
          audio: true,           // Mark as claimed
          audio_accum: 1,        // Set accumulator to 1
        },
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        hiddenPoints: newHiddenPoints,     // Always + full basePoints
        tier: newTier,
        lastUpdated: serverTimestamp(),
         streakHistory: arrayUnion(
            {
                  ep: basePoints,
                  subtitle: "You listened to an AI Audio",
                  timestamp: new Date(),
                  title: "Listened to AI Audio",
                  type: "ep_earned"
                }
         )
      }, { merge: true });

      if (capReached) {
        console.log(`+${basePoints} EP earned (hidden only - cap reached) for listening to voice ≥2 seconds!`);
        // Optional: toast.success(`Voice Reader Reward earned!`);
      } else {
        console.log(`+${pointsToVisible} EP awarded for listening to voice ≥2 seconds!`);
        // Optional: show toast
        // toast.success(`+${pointsToVisible} EP! Voice Reader Reward`);
      }

    } catch (err) {
      console.error("Audio reward error:", err);
      hasAwardedAudioReward.current = false; // Allow retry on error
    }
  }, 2000); // 2 seconds

  // Cleanup: if user stops voice early
  return () => clearTimeout(timer);
}, [isSpeaking, currentUserUid]);

  useEffect(() => {
    console.log("Checking tour status for user:", currentUserUid);
    const checkTourStatus = async () => {
      if (!currentUserUid) {
        console.warn("No user ID found, disabling tour");
        setShowTour(false);
        return;
      }

      // Soft → signup → free trial resume: skip tour once so page stays scrollable (§G)
      try {
        if (sessionStorage.getItem("bme_skip_study_tour_once") === "1") {
          sessionStorage.removeItem("bme_skip_study_tour_once");
          setShowTour(false);
          restoreDocumentScrollSoon();
          return;
        }
      } catch {
        /* ignore */
      }

      try {
        const userTutorialDocRef = doc(
          firestore,
          "userTutorials",
          currentUserUid
        );
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          console.log("userTutorials document data:", tutorialData);
          const field = isDeviceRoute ? "DeviceStudyPage" : "CourseStudyPageDesignB";
          setShowTour(!tutorialData[field]);
          console.log("Show tour set to:", !tutorialData[field]);
        } else {
          console.warn(
            "userTutorials document not found for user:",
            currentUserUid
          );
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
  }, [currentUserUid, isDeviceRoute]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Tour is starting for user:", currentUserUid);
      markTourStarted();
    } else {
      console.log("Tour is not shown for user:", currentUserUid);
    }
  }, [showTour, currentUserUid]);

  const currentTopicIndex = deviceTopics.findIndex(
    (topic) => topic.topic === deviceTopic
  );

  const nextTopicId =
    currentTopicIndex + 1 < deviceTopics.length
      ? deviceTopics[currentTopicIndex + 1].topic
      : null;

  useEffect(() => {
    const loadVoices = () => {
      const list = getGoogleUkUsVoices();
      setVoices(list);
      setSelectedVoice((prev) => {
        if (prev && list.some((voice) => voice.voiceURI === prev.voiceURI)) {
          return prev;
        }
        return list[0] || null;
      });
    };

    loadVoices();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    }
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      }
      stopGoogleSpeech();
      utteranceRef.current = null;
    };
  }, []);

  const handleTextSelection = () => {
    const selection = window.getSelection();
    const plainText = selection.toString().trim();

    if (
      plainText &&
      contentRef.current?.contains(selection.anchorNode)
    ) {
      const mathAwareText = getSelectionTextWithMath();
      setSelectedText(mathAwareText || plainText);
      setShowSpeakButton(true);

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setButtonPosition({
        x: rect.right + window.scrollX,
        y: rect.bottom + window.scrollY,
      });
    } else {
      setShowSpeakButton(false);
      setShowVoiceMenu(false);
      setShowVoiceList(false);
      setSelectedText("");
      setDropdownPosition("right");
    }
  };

  const handleSpeak = (voice = selectedVoice) => {
    if (!selectedText || !voice) return;
    utteranceRef.current = speakWithGoogleVoice({
      text: selectedText,
      voice,
      pitch,
      rate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        setShowSpeakButton(false);
        window.getSelection().removeAllRanges();
      },
      onError: () => setIsSpeaking(false),
    });
    setShowVoiceMenu(false);
  };

  const handleVoiceChange = (voiceURI) => {
    const selected = voices.find((voice) => voice.voiceURI === voiceURI);
    setSelectedVoice(selected || null);
    if (isSpeaking) {
      handleSpeak(selected);
    }
  };

  const handleStopSpeech = () => {
    stopGoogleSpeech();
    utteranceRef.current = null;
    setIsSpeaking(false);
    setShowSpeakButton(false);
    window.getSelection().removeAllRanges();
  };

  const toggleVoiceMenu = () => {
    if (!showVoiceMenu && buttonRef.current) {
      const buttonRect = buttonRef.current.getBoundingClientRect();
      const dropdownWidth = 250;
      const viewportWidth = window.innerWidth;
      const scrollX = window.scrollX;

      const buttonRight = buttonRect.right + scrollX;
      const availableRightSpace = viewportWidth - (buttonRight - scrollX);

      setDropdownPosition(
        availableRightSpace < dropdownWidth ? "left" : "right"
      );
    }
    setShowVoiceMenu(!showVoiceMenu);
    if (showVoiceMenu) {
      setShowVoiceList(false);
    }
  };

  const handleAskAssistant = () => {
    if (!selectedText) return;
    window.dispatchEvent(
      new CustomEvent("bmessentia:ask", { detail: selectedText })
    );
    setShowVoiceMenu(false);
    setShowVoiceList(false);
    setShowSpeakButton(false);
    window.getSelection().removeAllRanges();
  };

  const handlePlaySelectedText = () => {
    if (!selectedText) return;
    setShowVoiceList(true);
  };

  const handlePitchChange = (e) => {
    const newPitch = parseFloat(e.target.value);
    setPitch(newPitch);
    if (isSpeaking) {
      handleSpeak();
    }
  };

  const handleRateChange = (e) => {
    const newRate = parseFloat(e.target.value);
    setRate(newRate);
    if (isSpeaking) {
      handleSpeak();
    }
  };

  useEffect(() => {
    if (isDeviceRoute) {
      setFlexDirection("column");
    } else {
      const styleIndex = (currentTopicNumb - 1) % 4;
      switch (styleIndex) {
        case 0:
          setFlexDirection("column");
          break;
        case 1:
          setFlexDirection("column-reverse");
          break;
        case 2:
          setFlexDirection("column");
          break;
        case 3:
          setFlexDirection("column-reverse");
          break;
        default:
          setFlexDirection("column");
      }
    }
  }, [currentTopicNumb, isDeviceRoute]);

  useEffect(() => {
    const handlePopState = (event) => {
      if (
        window.location.pathname !== `/device-introduction/${deviceId}` &&
        isDeviceRoute
      ) {
        event.preventDefault();
        navigate(`/device-introduction/${deviceId}`);
      } else if (
        window.location.pathname !==
          `/course-introduction/${courseId}${
            isExpertiseCourse ? "/expertise" : ""
          }` &&
        !isDeviceRoute
      ) {
        event.preventDefault();
        navigate(
          `/course-introduction/${courseId}${
            isExpertiseCourse ? "/expertise" : ""
          }`
        );
      }
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [courseId, deviceId, isDeviceRoute, navigate, isExpertiseCourse]);

  // Reset resume-scroll flag when lesson changes so it can apply again when navigating to another lesson
  useEffect(() => {
    resumeScrollApplied.current = false;
  }, [lessonId, chapterId]);

  // Restore scroll position when resuming from "Pick up where you left off"
  useEffect(() => {
    if (
      !location.state?.resumeScroll ||
      resumeScrollApplied.current ||
      !location.state?.scrollProgress ||
      !topicData.topicContent?.length
    )
      return;
    const scrollProgressForPage =
      location.state.scrollProgress[currentLessonPage] ?? 0;
    const progressRatio = Math.min(Math.max(scrollProgressForPage / 100, 0), 1);
    const applyScroll = () => {
      if (!componentRef.current) return;
      const componentTop =
        componentRef.current.getBoundingClientRect().top + window.pageYOffset;
      const componentHeight = componentRef.current.offsetHeight;
      const targetScrollY =
        componentTop + progressRatio * componentHeight - window.innerHeight;
      window.scrollTo({ top: Math.max(0, targetScrollY), behavior: "auto" });
      resumeScrollApplied.current = true;
      navigate(location.pathname, { replace: true, state: {} });
    };
    const timeoutId = setTimeout(applyScroll, 150);
    return () => clearTimeout(timeoutId);
  }, [
    location.state?.resumeScroll,
    location.state?.scrollProgress,
    currentLessonPage,
    topicData.topicContent?.length,
    navigate,
    location.pathname,
  ]);

  // Restore scroll position for device study pages using localStorage-based progress
  useEffect(() => {
    if (
      !isDeviceRoute ||
      !location.state?.resumeScrollDevice ||
      resumeScrollApplied.current ||
      !componentRef.current ||
      !topicData.topicContent?.length
    )
      return;

    const storedProgress =
      typeof location.state.scrollProgressDevice === "number"
        ? location.state.scrollProgressDevice
        : 0;
    const progressRatio = Math.min(
      Math.max(storedProgress / 100, 0),
      1
    );

    const applyScroll = () => {
      if (!componentRef.current) return;
      const componentTop =
        componentRef.current.getBoundingClientRect().top + window.pageYOffset;
      const componentHeight = componentRef.current.offsetHeight;
      const targetScrollY =
        componentTop + progressRatio * componentHeight - window.innerHeight;
      window.scrollTo({ top: Math.max(0, targetScrollY), behavior: "auto" });
      resumeScrollApplied.current = true;
      navigate(location.pathname, { replace: true, state: {} });
    };

    const timeoutId = setTimeout(applyScroll, 150);
    return () => clearTimeout(timeoutId);
  }, [
    location.state?.resumeScrollDevice,
    location.state?.scrollProgressDevice,
    topicData.topicContent?.length,
    navigate,
    location.pathname,
    isDeviceRoute,
  ]);

  useEffect(() => {
    const tasteGuest =
      !currentUserUid &&
      (searchParams.get("taste") === "device" ||
        searchParams.get("taste") === "course" ||
        isInTasteMode("device") ||
        isInTasteMode("course"));
    if (!currentUserUid && !tasteGuest) return;

    const handleScroll = async () => {
      if (componentRef.current) {
        const componentTop =
          componentRef.current.getBoundingClientRect().top + window.pageYOffset;
        const componentBottom =
          componentTop + componentRef.current.offsetHeight;
        const viewportTop = window.pageYOffset;
        const viewportBottom = window.pageYOffset + window.innerHeight;
        const currentScrollY = window.pageYOffset;

        const isScrollingDown = currentScrollY > lastScrollY.current;
        lastScrollY.current = currentScrollY;

        // Taste guests: track progress even if scroll direction flickers;
        // logged-in path still only advances on scroll-down (existing behavior).
        if (!isScrollingDown && !tasteGuest) return;

        const scrollableDistance = componentRef.current.offsetHeight;
        const scrolledDistance = Math.max(0, viewportBottom - componentTop);
        const progress =
          scrollableDistance > 0
            ? Math.min(scrolledDistance / scrollableDistance, 1)
            : 0;
        let currentProgress = Math.min(progress * 100, 99);

        if (tasteGuest) {
          const docMax = Math.max(
            document.documentElement.scrollHeight - window.innerHeight,
            0,
          );
          const progressFromDoc =
            docMax > 0 ? Math.min(window.pageYOffset / docMax, 1) : progress;
          currentProgress = Math.min(
            Math.max(progress, progressFromDoc) * 100,
            99,
          );
        }

        setScrollProgress((prev) =>
          tasteGuest ? Math.max(prev || 0, currentProgress) : currentProgress,
        );

        if (isDeviceRoute) {
          // For devices, use a separate "fake" scroll percentage based on how far
          // the user has actually scrolled through the device content.
          try {
            const deviceScrollable =
              componentRef.current.offsetHeight - window.innerHeight;
            const deviceScrolled = Math.min(
              Math.max(
                currentScrollY + window.innerHeight - componentTop,
                0
              ),
              deviceScrollable > 0 ? deviceScrollable : 0
            );
            const deviceProgress =
              deviceScrollable > 0
                ? Math.min((deviceScrolled / deviceScrollable) * 100, 99)
                : 0;

            const storageKey = `deviceScroll_${deviceId}_${deviceTopic}`;
            const existing = Number(
              window.localStorage.getItem(storageKey) || "0"
            );
            if (deviceProgress > existing) {
              window.localStorage.setItem(
                storageKey,
                String(Math.round(deviceProgress))
              );
            }
            if (tasteGuest) {
              upsertTasteGuestProgress(
                tasteDeviceProgressKey(deviceId, deviceTopic),
                {
                  totalPages: 1,
                  scrollProgress: { 1: Math.round(Math.max(deviceProgress, currentProgress)) },
                  progressPercentage: Math.round(Math.max(deviceProgress, currentProgress)),
                },
              );
            }
          } catch (e) {
            console.error("Error saving device scroll progress:", e);
          }
          return;
        }

        const pageContribution =
          totalLessonPages > 0 ? 100 / totalLessonPages : 0;
        const pageProgress = Math.min(progress * pageContribution, 99);

        if (tasteGuest) {
          const key = tasteCourseProgressKey(courseId, chapterId, lessonId);
          const prevGuest = getTasteGuestProgress(key);
          const pages = Math.max(1, Number(totalLessonPages) || 1);
          // Store with same pageContribution shape as Firestore; display % uses
          // reading progress so end-of-page scrollbar reaches 99% for the lesson.
          const tastePageProgress = Math.min(
            (currentProgress / 100) * (pages > 0 ? 100 / pages : 100),
            99,
          );
          const prevPage = Number(
            prevGuest?.scrollProgress?.[currentLessonPage] || 0,
          );
          const scrollProgressMap = {
            ...(prevGuest?.scrollProgress || {}),
            [currentLessonPage]: Math.max(prevPage, tastePageProgress),
          };
          let total = 0;
          for (let p = 1; p <= pages; p += 1) {
            total += Math.min(Number(scrollProgressMap[p] || 0), 99);
          }
          let progressPercentage =
            pages > 0 ? total / pages : 0;
          progressPercentage = Math.min(
            99,
            Math.max(progressPercentage, currentProgress),
          );
          upsertTasteGuestProgress(key, {
            totalPages: pages,
            scrollProgress: scrollProgressMap,
            progressPercentage,
          });
          return;
        }

        try {
          const userDocRef = doc(firestore, "users", currentUserUid);
          const userDoc = await getDoc(userDocRef);

          let pagesRead = [];
          let existingEntry = null;
          let existingPageProgress = 0;

          if (userDoc.exists()) {
            const userData = userDoc.data();
            pagesRead = userData.pagesRead || [];
            existingEntry = pagesRead.find(
              (entry) =>
                entry.courseId === courseId &&
                entry.chapterId === chapterId &&
                entry.topicId === lessonId
            );
            existingPageProgress =
              existingEntry?.scrollProgress?.[currentLessonPage] || 0;
          }

          if (pageProgress <= existingPageProgress) return;

          const updatedScrollProgress = {
            ...existingEntry?.scrollProgress,
            [currentLessonPage]: pageProgress,
          };

          const pagesReadEntry = {
            courseId,
            chapterId,
            topicId: lessonId,
            pages: existingEntry ? existingEntry.pages || [] : [],
            totalPages: totalLessonPages,
            scrollProgress: updatedScrollProgress,
          };

          let totalProgress = 0;
          for (let page = 1; page <= totalLessonPages; page++) {
            totalProgress += updatedScrollProgress[page] || 0;
          }
          const isTopicCompleted =
            Math.abs(totalProgress - 100 * totalLessonPages) < 0.01;

          if (userDoc.exists()) {
            if (!existingEntry) {
              await updateDoc(userDocRef, {
                pagesRead: arrayUnion(pagesReadEntry),
              });
            } else {
              await updateDoc(userDocRef, {
                pagesRead: pagesRead.map((entry) =>
                  entry.courseId === courseId &&
                  entry.chapterId === chapterId &&
                  entry.topicId === lessonId
                    ? pagesReadEntry
                    : entry
                ),
              });
            }

            if (isTopicCompleted) {
              const completedTopic = {
                courseId,
                chapterId,
                topicId: lessonId,
                timestamp: new Date(),
              };
              const completedTopics = userDoc.data().completedTopics || [];
              if (
                !completedTopics.some(
                  (t) =>
                    t.courseId === courseId &&
                    t.chapterId === chapterId &&
                    t.topicId === lessonId
                )
              ) {
                await updateDoc(userDocRef, {
                  completedTopics: arrayUnion(completedTopic),
                });
              }
            }
          } else {
            await setDoc(userDocRef, {
              pagesRead: [pagesReadEntry],
              completedTopics: isTopicCompleted
                ? [
                    {
                      courseId,
                      chapterId,
                      topicId: lessonId,
                      timestamp: new Date(),
                    },
                  ]
                : [],
            });
          }
          lastSavedProgress.current = pageProgress;
        } catch (error) {
          console.error("Error updating scroll progress in Firestore:", error);
        }
      }
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [
    courseId,
    chapterId,
    lessonId,
    currentUserUid,
    isDeviceRoute,
    currentLessonPage,
    totalLessonPages,
    deviceId,
    deviceTopic,
    searchParams,
  ]);

  useEffect(() => {
    const fetchImages = async () => {
      setLoading(true);
      try {
        if (isDeviceRoute && deviceId) {
          const docRef = doc(firestore, "products", deviceId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            const productImages = data.productImageUrls || [];
            const thumbnailImages = data.thumbnailImages || [];
            const validImages = productImages
              .filter(
                (img) =>
                  img.url && typeof img.url === "string" && isValidURL(img.url)
              )
              .map((img, index) => ({
                image: img.url,
                thumbnail: thumbnailImages[index]?.url || img.url,
                description:
                  img.description || thumbnailImages[index]?.description || "",
              }));
            setImages(validImages);
          } else {
            setImages([]);
          }
        } else if (isExpertiseCourse && courseId) {
          // Basic course: fetch images from course-level topic_images subcollection
          // Same images for all chapters - expertiesCourse/{courseId}/topic_images/images
          const topicImagesDocRef = doc(
            firestore,
            EXPERTISE_COURSE_COLLECTION,
            courseId,
            "topic_images",
            "images"
          );
          const topicImagesSnap = await getDoc(topicImagesDocRef);
          if (topicImagesSnap.exists()) {
            const data = topicImagesSnap.data();
            const topicImages = data.images || data.topicImages || [];
            const thumbnailImages = data.thumbnailImages || [];
            const validImages = topicImages
              .filter((item) => item.image && isValidURL(item.image))
              .map((item, index) => ({
                image: item.image,
                thumbnail: thumbnailImages[index]?.url || item.image,
                description:
                  item.description || thumbnailImages[index]?.description || "",
              }));
            setImages(validImages);
          } else {
            setImages([]);
          }
        } else if (courseId && chapterId) {
          const chapterRef = doc(
            firestore,
            COURSES_COLLECTION,
            courseId,
            "chapters",
            chapterId
          );
          const chapterSnap = await getDoc(chapterRef);
          if (chapterSnap.exists()) {
            const data = chapterSnap.data();
            const topicImages = data.topicImages || [];
            const thumbnailImages = data.thumbnailImages || [];
            const validImages = topicImages
              .filter((item) => item.image && isValidURL(item.image))
              .map((item, index) => ({
                image: item.image,
                thumbnail: thumbnailImages[index]?.url || item.image,
                description:
                  item.description || thumbnailImages[index]?.description || "",
              }));
            setImages(validImages);
          } else {
            setImages([]);
          }
        } else {
          setImages([]);
        }
      } catch (error) {
        console.error("Error fetching images:", error);
        setImages([]);
      } finally {
        setLoading(false);
      }
    };

    const isValidURL = (url) => {
      try {
        new URL(url);
        return true;
      } catch {
        return false;
      }
    };

    fetchImages();
  }, [courseId, chapterId, deviceId, isDeviceRoute, isExpertiseCourse]);

  useEffect(() => {
    const randomizeNextPageComp = () => {
      if (isDeviceRoute) {
        setShowTopNextPage(false);
      } else {
        const random = Math.random() < 0.5;
        setShowTopNextPage(random);
      }
    };
    randomizeNextPageComp();
  }, [isDeviceRoute]);

  useEffect(() => {
    const checkQuizCompletion = async () => {
      if (!currentUserUid || isDeviceRoute) return;

      try {
        const userDocRef = doc(firestore, "users", currentUserUid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();
          const quizzes = userData.quizzes || [];
          const chapterQuiz = quizzes.find(
            (quiz) =>
              quiz.courseId === courseId && quiz.quizId.includes(chapterId)
          );

          setIsChapterQuizCompleted(!!chapterQuiz);
        }
      } catch (error) {
        console.error("Error checking quiz completion:", error);
      }
    };

    checkQuizCompletion();
  }, [courseId, chapterId, currentUserUid, isDeviceRoute]);

  useEffect(() => {
    let isMounted = true;

    const fetchTopicDataAndUpdateRead = async () => {
      setLoading(true);
      try {
        if (isDeviceRoute) {
          const deviceSubCollectionRef = collection(
            firestore,
            "products",
            deviceId,
            deviceTopic
          );
          const deviceQuerySnapshot = await getDocs(deviceSubCollectionRef);

          if (!deviceQuerySnapshot.empty && isMounted) {
            const firstDoc = deviceQuerySnapshot.docs[0];
            const data = firstDoc.data();
            const topics = data.topics || [];
            const topicContent = topics.map((topic) => ({
              htmlContent: topic.htmlContent || "",
              image: topic.image || null,
              type: topic.type || "text",
            }));
            setTopicData({
              topicTitle:
                data.title ||
                deviceTopic.charAt(0).toUpperCase() + deviceTopic.slice(1),
              topicContent,
            });
            setCurrentTopicNumb(currentTopicIndex + 1);
            setCurrentLessonPage(1);
            setTotalLessonPages(
              topicContent.filter((content) => content.type === "text")
                .length <= MAX_CONTENT_FOR_SINGLE_PAGE
                ? 1
                : Math.ceil(
                    (topicContent.filter((content) => content.type === "text")
                      .length -
                      1) /
                      ITEMS_PER_PAGE
                  ) || 1
            );
            setTotalTopics(deviceTopics.length);
            setTopicsList([
              {
                id: device,
                topicNumb: 1,
                topicTitle: data.title || deviceTopic,
              },
            ]);
            setQuizQuestions([]);
            setIsChapterQuizCompleted(false);
          }
        } else {
          const collectionName = isExpertiseCourse
            ? EXPERTISE_COURSE_COLLECTION
            : COURSES_COLLECTION;
          const topicDocRef = doc(
            firestore,
            collectionName,
            courseId,
            "chapters",
            chapterId,
            "chapterTopics",
            lessonId
          );
          const topicDoc = await getDoc(topicDocRef);

          if (topicDoc.exists() && isMounted) {
            const data = topicDoc.data();
            const topicContent = data.topicContent || [];
            setTopicData({
              topicTitle: data.topicTitle || "Untitled Topic",
              topicContent,
            });
            setCurrentTopicNumb(data.topicNumb || 1);
            const calculatedTotalPages =
              topicContent.filter((content) => content.type === "text")
                .length <= MAX_CONTENT_FOR_SINGLE_PAGE
                ? 1
                : Math.ceil(
                    (topicContent.filter((content) => content.type === "text")
                      .length -
                      1) /
                      ITEMS_PER_PAGE
                  ) || 1;
            const resumeState = location.state?.resumeScroll && location.state?.scrollProgress && location.state?.totalPages;
            if (resumeState) {
              const totalPages = location.state.totalPages;
              const scrollProgress = location.state.scrollProgress;
              let resumePage = 1;
              let maxIncomplete = -1;
              for (let p = 1; p <= totalPages; p++) {
                const prog = scrollProgress[p] ?? 0;
                if (prog < 100 && prog > maxIncomplete) {
                  maxIncomplete = prog;
                  resumePage = p;
                }
              }
              if (maxIncomplete === -1 && totalPages > 0) resumePage = totalPages;
              setCurrentLessonPage(Math.min(resumePage, calculatedTotalPages));
            } else {
              setCurrentLessonPage(1);
            }
            setTotalLessonPages(calculatedTotalPages);

            if (currentUserUid && isMounted) {
              const topicRead = data.topicRead || [];
              if (!topicRead.includes(currentUserUid)) {
                await updateDoc(topicDocRef, {
                  topicRead: [...topicRead, currentUserUid],
                });
                syncCourseProgressFromTopicReads(courseId, {
                  isBasicCourse: isExpertiseCourse,
                  chapterId,
                  note: "Lesson opened (topicRead)",
                });
              }

              const trackedVisitsRef = collection(
                firestore,
                "trackedContentVisits"
              );
              const q = query(
                trackedVisitsRef,
                where("userId", "==", currentUserUid),
                where("topicId", "==", lessonId)
              );
              const querySnapshot = await getDocs(q);

              if (querySnapshot.empty && isMounted) {
                const newVisitDocRef = doc(trackedVisitsRef);
                await setDoc(newVisitDocRef, {
                  chapterId: chapterId,
                  courseId: courseId,
                  topicContent: topicContent.map((content) => ({
                    htmlContent:
                      content.htmlContent || "<p>No content available</p>",
                    image: content.image || null,
                    type: content.type || "text",
                  })),
                  topicId: lessonId,
                  topicTitle: data.topicTitle || "Untitled Topic",
                  userId: currentUserUid,
                  visitedAt: new Date(),
                });
              }

              const userDocRef = doc(firestore, "users", currentUserUid);
              const pagesReadEntry = {
                courseId,
                chapterId,
                topicId: lessonId,
                pages: [1],
                totalPages: calculatedTotalPages,
                scrollProgress: { 1: 0 },
              };
              const userDoc = await getDoc(userDocRef);
              if (userDoc.exists()) {
                const userData = userDoc.data();
                const pagesRead = userData.pagesRead || [];
                const existingEntry = pagesRead.find(
                  (entry) =>
                    entry.courseId === courseId &&
                    entry.chapterId === chapterId &&
                    entry.topicId === lessonId
                );
                if (!existingEntry) {
                  await updateDoc(userDocRef, {
                    pagesRead: arrayUnion(pagesReadEntry),
                  });
                } else if (
                  !existingEntry.pages.includes(1) ||
                  existingEntry.totalPages !== calculatedTotalPages
                ) {
                  await updateDoc(userDocRef, {
                    pagesRead: pagesRead.map((entry) =>
                      entry.courseId === courseId &&
                      entry.chapterId === chapterId &&
                      entry.topicId === lessonId
                        ? {
                            ...entry,
                            pages: existingEntry.pages.includes(1)
                              ? entry.pages
                              : [...entry.pages, 1],
                            totalPages: calculatedTotalPages,
                            scrollProgress: existingEntry.scrollProgress || {
                              1: 0,
                            },
                          }
                        : entry
                    ),
                  });
                }
              } else {
                await setDoc(userDocRef, {
                  pagesRead: [pagesReadEntry],
                });
              }
            }
          }
        }
      } catch (error) {
        console.error(
          "Error fetching topic data or updating Firestore:",
          error
        );
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchTopicDataAndUpdateRead();
    return () => {
      isMounted = false;
    };
  }, [
    courseId,
    chapterId,
    lessonId,
    deviceId,
    deviceTopic,
    currentUserUid,
    isDeviceRoute,
    currentTopicIndex,
    isExpertiseCourse,
  ]);

  useEffect(() => {
    const fetchTopics = async () => {
      if (isDeviceRoute) return;
      setLoading(true);
      try {
        const collectionName = isExpertiseCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;
        const topicsRef = collection(
          firestore,
          collectionName,
          courseId,
          "chapters",
          chapterId,
          "chapterTopics"
        );
        const topicsSnapshot = await getDocs(topicsRef);

        const topics = topicsSnapshot.docs
          .map((doc) => ({
            id: doc.id,
            topicNumb: doc.data().topicNumb,
            topicTitle: doc.data().topicTitle,
          }))
          .sort((a, b) => a.topicNumb - b.topicNumb);

        setTopicsList(topics);
        setTotalTopics(topics.length);
      } catch (error) {
        console.error("Error fetching topics:", error);
        setTotalTopics(1);
        setTopicsList([]);
      } finally {
        setLoading(false);
      }
    };

    fetchTopics();
  }, [courseId, chapterId, isDeviceRoute, isExpertiseCourse]);

  useEffect(() => {
    const fetchChaptersAndNextChapterName = async () => {
      if (isDeviceRoute) return;
      try {
        const collectionName = isExpertiseCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;
        const chaptersRef = collection(
          firestore,
          collectionName,
          courseId,
          "chapters"
        );
        const chaptersQuery = query(chaptersRef, orderBy("chapterNo", "asc"));
        const chaptersSnapshot = await getDocs(chaptersQuery);
        const allChapters = chaptersSnapshot.docs.map((doc) => ({
          id: doc.id,
          chapterNo: doc.data().chapterNo,
          title: doc.data().title || `Chapter ${doc.data().chapterNo}`,
        }));
        setChapters(allChapters);

        const currentChapter = allChapters.find(
          (chapter) => chapter.id === chapterId
        );
        if (!currentChapter) {
          setNextChapterName("");
          return;
        }

        const nextChapter = allChapters.find(
          (chapter) => chapter.chapterNo === currentChapter.chapterNo + 1
        );
        setNextChapterName(nextChapter ? nextChapter.title : "");
      } catch (error) {
        console.error("Error fetching chapters:", error);
        setChapters([]);
        setNextChapterName("");
      }
    };

    fetchChaptersAndNextChapterName();
  }, [courseId, chapterId, isDeviceRoute, isExpertiseCourse]);

  useEffect(() => {
    const fetchQuizData = async () => {
      if (isDeviceRoute) {
        setQuizQuestions([]);
        return;
      }
      try {
        const collectionName = isExpertiseCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;
        const quizCollectionRef = collection(
          firestore,
          collectionName,
          courseId,
          "quiz"
        );
        const q = query(quizCollectionRef, where("chapterId", "==", chapterId));
        const quizSnapshot = await getDocs(q);

        let questions = [];
        quizSnapshot.forEach((doc) => {
          const quizData = doc.data();
          const filteredQuestions = quizData.questions
            .filter((q) => q.personal_study_question !== true)
            .map((q) => ({
              question: q.question,
              options: q.options || [],
              correctAnswer: q.correctAnswer || "",
              quizId: doc.id,
            }));
          questions = [...questions, ...filteredQuestions];
        });

        setQuizQuestions(questions);
      } catch (error) {
        console.error("Error fetching quiz data:", error);
        setQuizQuestions([]);
      }
    };

    fetchQuizData();
  }, [courseId, chapterId, isDeviceRoute, isExpertiseCourse]);

  useEffect(() => {
    document.addEventListener("selectionchange", handleTextSelection);
    return () => {
      document.removeEventListener("selectionchange", handleTextSelection);
    };
  }, []);

  const handleImageClick = (src, description = "") => {
    const tasteDevice =
      searchParams.get("taste") === "device" || isInTasteMode("device");
    const tasteCourse =
      searchParams.get("taste") === "course" || isInTasteMode("course");
    let tasteIdx = null;
    if (tasteDevice && isDeviceRoute) {
      const idx = images.findIndex(
        (item) =>
          item === src ||
          item?.url === src ||
          item?.image === src,
      );
      if (idx >= 0 && !isTasteDeviceImageUnlocked(idx, images.length)) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
      if (idx >= 0) {
        recordTasteDeviceImageOpen(idx);
        tasteIdx = idx;
      }
    } else if (tasteCourse && !isDeviceRoute) {
      const idx = images.findIndex(
        (item) =>
          item === src ||
          item?.url === src ||
          item?.image === src,
      );
      if (idx >= 0) {
        recordTasteCourseImageOpen(idx);
        tasteIdx = idx;
      }
    }
    setDialogTasteImageIndex(tasteIdx);
    setDialogImage(src);
    setDialogDescription(description);
  };

  // Taste: auto-open first unlocked illustration on entry
  useEffect(() => {
    const shouldOpen = searchParams.get("openImage") === "1";
    const tasteParam = searchParams.get("taste");
    const inTaste =
      tasteParam === "device" ||
      tasteParam === "course" ||
      isInTasteMode(tasteParam || undefined);
    if (!shouldOpen || !inTaste || tasteAutoImageOpenedRef.current) return;
    if (loading || !images.length) return;

    let openIdx = 0;
    if (tasteParam === "device" || isInTasteMode("device")) {
      openIdx = getFirstUnlockedDeviceImageIndex(images.length);
      recordTasteDeviceImageOpen(openIdx);
    } else if (tasteParam === "course" || isInTasteMode("course")) {
      // Wait until illustration descriptions are loaded so we can hard-match
      // "Three machines. Three completely different ways..."
      const hasAnyDescription = images.some((img) => {
        if (!img || typeof img === "string") return false;
        return !!(
          img.description ||
          img.title ||
          img.name ||
          img.caption
        );
      });
      if (!hasAnyDescription) return;
      openIdx = getTasteCourseEntryImageIndex(images.length, images);
      recordTasteCourseImageOpen(openIdx);
    } else {
      return;
    }

    tasteAutoImageOpenedRef.current = true;
    const first = images[openIdx] || images[0];
    const url = typeof first === "string" ? first : first?.url || first?.image;
    if (url) {
      setDialogTasteImageIndex(openIdx);
      setDialogImage(url);
      setDialogDescription(
        typeof first === "object" ? first.description || "" : "",
      );
    }
    const next = new URLSearchParams(searchParams);
    next.delete("openImage");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, loading, images]);

  const navigateToNextChapterLesson = async () => {
    if (isDeviceRoute) return;

    setTopicData({
      topicTitle: "",
      topicContent: [],
    });
    setImages([]);

    const currentChapter = chapters.find((chapter) => chapter.id === chapterId);
    if (!currentChapter) {
      navigate(
        `/course-introduction/${courseId}${
          isExpertiseCourse ? "/expertise" : ""
        }`
      );
      return;
    }

    const nextChapter = chapters.find(
      (chapter) => chapter.chapterNo === currentChapter.chapterNo + 1
    );
    if (!nextChapter) {
      navigate(
        `/course-introduction/${courseId}${
          isExpertiseCourse ? "/expertise" : ""
        }`
      );
      return;
    }

    const collectionName = isExpertiseCourse
      ? EXPERTISE_COURSE_COLLECTION
      : COURSES_COLLECTION;
    const topicsRef = collection(
      firestore,
      collectionName,
      courseId,
      "chapters",
      nextChapter.id,
      "chapterTopics"
    );
    const topicsQuery = query(topicsRef, orderBy("topicNumb", "asc"));
    const topicsSnapshot = await getDocs(topicsQuery);

    if (!topicsSnapshot.empty) {
      const firstTopic = topicsSnapshot.docs[0];
      navigate(
        `/course-details/${design}/${courseId}/${nextChapter.id}/${
          firstTopic.id
        }${isExpertiseCourse ? "/expertise" : ""}`
      );
    } else {
      navigate(
        `/course-introduction/${courseId}${
          isExpertiseCourse ? "/expertise" : ""
        }`
      );
    }
  };

  const handleNextDeviceTopic = () => {
    if (!isDeviceRoute) return;
    const tasteMode =
      searchParams.get("taste") === "device" || isInTasteMode("device");

    if (tasteMode && !currentUserUid) {
      completeTasteGuestProgress(
        tasteDeviceProgressKey(deviceId, deviceTopic),
        1,
      );
      const next = getNextTasteDeviceTopic(deviceTopic);
      if (next.done) {
        // Last free section exhausted → hard wall
        window.dispatchEvent(
          new CustomEvent("bme-taste-unit", {
            detail: {
              depth: "device_applications_end",
              hard: true,
              variant: "device_last_section",
            },
          }),
        );
        return;
      }
      const nextUrl = `/device-details/${design}/${deviceId}/${next.topic}/device?taste=device`;
      // Soft first; on dismiss → open next free section
      requestTasteSoftThenNavigate(nextUrl, {
        depth: `device_${next.topic}`,
        variant: "device_section",
      });
      return;
    }

    const nextTopicIndex = currentTopicIndex + 1;
    if (nextTopicIndex < deviceTopics.length) {
      const nextTopic = deviceTopics[nextTopicIndex];
      if (tasteMode && !isTasteDeviceTopicFree(nextTopic.topic)) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
      navigate(
        `/device-details/${design}/${deviceId}/${nextTopic.topic}/device${
          tasteMode ? "?taste=device" : ""
        }`,
      );
      setCurrentLessonPage(1);
      scrollToTop();
    } else {
      navigate(`/device-introduction/${deviceId}`);
    }
  };

  const handleLessonPageChange = async (newPage) => {
    if (currentUserUid && !isDeviceRoute) {
      try {
        const userDocRef = doc(firestore, "users", currentUserUid);
        const userDoc = await getDoc(userDocRef);

        let pagesRead = [];
        let existingEntry = null;

        if (userDoc.exists()) {
          const userData = userDoc.data();
          pagesRead = userData.pagesRead || [];
          existingEntry = pagesRead.find(
            (entry) =>
              entry.courseId === courseId &&
              entry.chapterId === chapterId &&
              entry.topicId === lessonId
          );
        }

        const updatedScrollProgress = {
          ...existingEntry?.scrollProgress,
          [currentLessonPage]: 100,
          [newPage]: existingEntry?.scrollProgress?.[newPage] || 0,
        };

        let updatedPages = existingEntry
          ? [...new Set([...existingEntry.pages, newPage])]
          : [newPage];

        const pagesReadEntry = {
          courseId,
          chapterId,
          topicId: lessonId,
          pages: updatedPages,
          totalPages: totalLessonPages,
          scrollProgress: updatedScrollProgress,
        };

        let totalProgress = 0;
        for (let page = 1; page <= totalLessonPages; page++) {
          totalProgress += updatedScrollProgress[page] || 0;
        }
        const isTopicCompleted =
          Math.abs(totalProgress - 100 * totalLessonPages) < 0.01;

        if (userDoc.exists()) {
          if (!existingEntry) {
            await updateDoc(userDocRef, {
              pagesRead: arrayUnion(pagesReadEntry),
            });
          } else {
            await updateDoc(userDocRef, {
              pagesRead: pagesRead.map((entry) =>
                entry.courseId === courseId &&
                entry.chapterId === chapterId &&
                entry.topicId === lessonId
                  ? pagesReadEntry
                  : entry
              ),
            });
          }

          if (isTopicCompleted) {
            const completedTopic = {
              courseId,
              chapterId,
              topicId: lessonId,
              timestamp: new Date(),
            };
            const completedTopics = userDoc.data().completedTopics || [];
            if (
              !completedTopics.some(
                (t) =>
                  t.courseId === courseId &&
                  t.chapterId === chapterId &&
                  t.topicId === lessonId
              )
            ) {
              await updateDoc(userDocRef, {
                completedTopics: arrayUnion(completedTopic),
              });
            }
          }
        } else {
          await setDoc(userDocRef, {
            pagesRead: [pagesReadEntry],
            completedTopics: isTopicCompleted
              ? [
                  {
                    courseId,
                    chapterId,
                    topicId: lessonId,
                    timestamp: new Date(),
                  },
                ]
              : [],
          });
        }
      } catch (error) {
        console.error(
          "Error saving page read or updating scroll progress:",
          error
        );
      }
    }

    setCurrentLessonPage(newPage);
    scrollToTop();
    setScrollProgress(0);
    lastSavedProgress.current = 0;
  };

  const handleNextLesson = async () => {
    if (isDeviceRoute) return;
    const tasteMode =
      searchParams.get("taste") === "course" || isInTasteMode("course");
    const currentIndex = topicsList.findIndex((topic) => topic.id === lessonId);

    if (currentIndex === -1) {
      console.error("Current lesson not found in topicsList", {
        lessonId,
        topicsList,
      });
      return;
    }

    if (tasteMode && !currentUserUid) {
      finalizeTasteGuestLessonProgress(
        tasteCourseProgressKey(courseId, chapterId, lessonId),
        totalLessonPages,
        scrollProgress,
      );
    }

    const nextIndex = currentIndex + 1;

    if (nextIndex < topicsList.length) {
      const nextTopic = topicsList[nextIndex];
      const nextUrl = `/course-details/${design}/${courseId}/${chapterId}/${nextTopic.id}${
        isExpertiseCourse ? "/expertise" : ""
      }${tasteMode ? "?taste=course" : ""}`;
      if (tasteMode && !currentUserUid) {
        // Soft first; Later/close → open next unlocked lesson
        requestTasteSoftThenNavigate(nextUrl, {
          depth: `course_lesson_${nextIndex + 1}`,
          variant: "course_next",
        });
        return;
      }
      navigate(nextUrl);
      setCurrentLessonPage(1);
      scrollToTop();
      return;
    }

    // End of chapter during taste: advance to Ch2 if unlocked; else hard wall
    if (tasteMode && !currentUserUid) {
      const collectionName = isExpertiseCourse
        ? EXPERTISE_COURSE_COLLECTION
        : COURSES_COLLECTION;
      const result = await resolveTasteCourseEndOfChapter({
        chapters,
        chapterId,
        courseId,
        design,
        pathSuffix: isExpertiseCourse ? "/expertise" : "",
        collectionName,
      });
      if (result.hard) {
        window.dispatchEvent(
          new CustomEvent("bme-taste-unit", {
            detail: {
              depth: result.depth || "course_last_lesson",
              hard: true,
              variant: "course_last_lesson",
            },
          }),
        );
        return;
      }
      requestTasteSoftThenNavigate(result.url, {
        depth: result.depth || "course_next_chapter",
        variant: "course_next",
      });
      return;
    }

    if (currentUserUid) {
        try {
          const userDocRef = doc(firestore, "users", currentUserUid);
          const userDoc = await getDoc(userDocRef);
          const allPages = Array.from(
            { length: totalLessonPages },
            (_, i) => i + 1
          );

          if (userDoc.exists()) {
            const userData = userDoc.data();
            const pagesRead = userData.pagesRead || [];
            const existingEntry = pagesRead.find(
              (entry) =>
                entry.courseId === courseId &&
                entry.chapterId === chapterId &&
                entry.topicId === lessonId
            );

            const pagesReadEntry = {
              courseId,
              chapterId,
              topicId: lessonId,
              pages: allPages,
              totalPages: totalLessonPages,
              scrollProgress: existingEntry?.scrollProgress || {},
            };

            if (!existingEntry) {
              await updateDoc(userDocRef, {
                pagesRead: arrayUnion(pagesReadEntry),
              });
            } else {
              await updateDoc(userDocRef, {
                pagesRead: pagesRead.map((entry) =>
                  entry.courseId === courseId &&
                  entry.chapterId === chapterId &&
                  entry.topicId === lessonId
                    ? pagesReadEntry
                    : entry
                ),
              });
            }
          } else {
            await setDoc(userDocRef, {
              pagesRead: [
                {
                  courseId,
                  chapterId,
                  topicId: lessonId,
                  pages: allPages,
                  totalPages: totalLessonPages,
                  scrollProgress: {},
                },
              ],
            });
          }
        } catch (error) {
          console.error("Error marking pages as read:", error);
        }
    }
    navigateToNextChapterLesson();
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderContentSections = () => {
    const textContent = topicData.topicContent.filter(
      (content) => content.type === "text" && content.htmlContent
    );

    const contentToRender =
      textContent.length <= MAX_CONTENT_FOR_SINGLE_PAGE
        ? textContent
        : textContent.slice(
            (currentLessonPage - 1) * ITEMS_PER_PAGE,
            currentLessonPage * ITEMS_PER_PAGE
          );

    // Check if this is physics topic
    const isPhysics = isPhysicsTopic(deviceTopic, topicData.topicTitle);

    return contentToRender.map((content, index) => {
      // Use the new optimized renderer - automatic equation processing
      return (
        <div
          key={`text-${index}`}
          className="courseDetailsDesignBLeftDesc"
          style={{ marginTop: "20px", marginBottom: "20px" }}
        >
          {isPhysics ? (
            <OptimizedEquationRenderer 
              html={content.htmlContent} 
              deviceTopic={deviceTopic}
              topicTitle={topicData.topicTitle}
            />
          ) : (
            parse(content.htmlContent)
          )}
        </div>
      );
    });
  };

  const isPhysics = isPhysicsTopic(deviceTopic, topicData.topicTitle);
  
  const page2Content =
    topicData.topicContent.length > 1 &&
    topicData.topicContent.filter((content) => content.type === "text")[1]
      ?.type === "text" ? (
      <div>
        {(() => {
          const htmlContent = topicData.topicContent.filter((content) => content.type === "text")[1].htmlContent;
          
          return isPhysics ? (
            <OptimizedEquationRenderer 
              html={htmlContent} 
              deviceTopic={deviceTopic}
              topicTitle={topicData.topicTitle}
            />
          ) : (
            parse(htmlContent)
          );
        })()}
      </div>
    ) : (
      <div>
        <p></p>
      </div>
    );

  const renderRightContent = () => {
    if (isDeviceRoute || quizQuestions.length === 0) {
      return (
        <CourseDetailSliderB
          images={images}
          loading={loading}
          onImageClick={handleImageClick}
          device={device}
          deviceId={deviceId}
          courseId={courseId}
          chapterId={chapterId}
        />
      );
    }

    if (isChapterQuizCompleted) {
      return (
        <CourseDetailSliderB
          images={images}
          loading={loading}
          onImageClick={handleImageClick}
          device={device}
          deviceId={deviceId}
          courseId={courseId}
          chapterId={chapterId}
        />
      );
    }

    const styleIndex = (currentTopicNumb - 1) % 4;
    if (styleIndex === 2 || styleIndex === 5) {
      return (
        <CourseDesignBQuiz
          quizQuestions={quizQuestions}
          onQuizComplete={() => setIsChapterQuizCompleted(true)}
          courseId={courseId}
          currentUserUid={currentUserUid}
        />
      );
    }

    return (
      <CourseDetailSliderB
        images={images}
        loading={loading}
        onImageClick={handleImageClick}
        device={device}
        deviceId={deviceId}
        courseId={courseId}
        chapterId={chapterId}
        key={images.length}
      />
    );
  };

  const replaceColors = (htmlContent) => {
    if (!htmlContent) return htmlContent;

    const targetColors = [
      "rgb(230, 0, 0)",
      "rgb(255, 153, 0)",
      "rgb(255, 255, 0)",
      "rgb(194, 133, 255)",
      "rgb(102, 163, 224)",
      "rgb(0, 138, 0)",
      "rgb(153, 51, 255)",
      "rgb(0, 102, 204)",
    ];
    const newColors = ["#DB5C00", "#598DFF"];

    let modifiedContent = htmlContent;
    const rgbPattern = new RegExp(
      targetColors
        .map((color) => color.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&"))
        .join("|"),
      "gi"
    );

    modifiedContent = modifiedContent.replace(rgbPattern, () => {
      return newColors[Math.floor(Math.random() * newColors.length)];
    });

    return modifiedContent;
  };

  return (
    <>
      {loading && <LoaderMain />}
      <ImageDialog
        open={!!dialogImage}
        imageSrc={dialogImage}
        description={dialogDescription}
        tasteImageIndex={dialogTasteImageIndex}
        tasteKind={
          isDeviceRoute || searchParams.get("taste") === "device"
            ? "device"
            : searchParams.get("taste") === "course" || isInTasteMode("course")
              ? "course"
              : null
        }
        onClose={() => {
          setDialogImage(null);
          setDialogDescription("");
          setDialogTasteImageIndex(null);
        }}
      />
      <div className="courseDetailsDesignBMain" ref={componentRef}>
        <div className="courseDetailDesignBCol">
          {showTopNextPage && (
            <NextPageComp
              pageContent={page2Content}
              topButton="true"
              nextTopicId={nextTopicId}
            />
          )}
          <div
            className={`courseDetailsDesignB ${
              (currentTopicNumb - 1) % 4 === 2 ? "rowReverse" : ""
            }`}
          >
            <div className="courseDetailsDesignBLeft" ref={contentRef}>
              <div className="courseDetailsDesignBLeftHeading">
                {topicData.topicTitle === "Alternative" ? (
                  <p>{topicData.topicTitle || ""}s</p>
                ) : (
                  <p>{topicData.topicTitle || ""}</p>
                )}
              </div>
              <div
                className="sectionsGroup"
                style={{
                  display: "flex",
                  flexDirection: flexDirection,
                  gap: "20px",
                }}
              >
                {renderContentSections()}
              </div>
              {showSpeakButton && (
                <div
                  style={{
                    position: "absolute",
                    left: `${buttonPosition.x}px`,
                    top: `${buttonPosition.y}px`,
                    zIndex: 1000,
                  }}
                >
                  <button
                    ref={buttonRef}
                    onClick={toggleVoiceMenu}
                    title="Text-to-speech options"
                    className="TextSpechOption"
                  >
                    •••
                  </button>
                  {showVoiceMenu && (
                    <div
                      ref={voiceDropdownRef}
                      className="VoiceDropdown"
                      style={{
                        position: "absolute",
                        top: "40px",
                        left: dropdownPosition === "right" ? "0" : "auto",
                        right: dropdownPosition === "left" ? "5px" : "auto",
                        transform:
                          dropdownPosition === "left"
                            ? "translateX(-100%)"
                            : "translateX(0)",
                        zIndex: 1000,
                      }}
                    >
                      {!showVoiceList ? (
                        <>
                          <h4 className="dropdown-title">Choose Action</h4>
                          <button
                            className="voice-option"
                            onClick={handleAskAssistant}
                          >
                            Ask BMEssentia Assistant
                          </button>
                          <button
                            className="voice-option"
                            onClick={handlePlaySelectedText}
                          >
                            Play Selected Text
                          </button>
                        </>
                      ) : (
                        <>
                          <h4 className="dropdown-title">Select Voice</h4>
                          {voices.length > 0 ? (
                            voices.map((voice) => (
                              <button
                                key={voice.voiceURI}
                                onClick={() => {
                                  handleVoiceChange(voice.voiceURI);
                                  handleSpeak(voice);
                                  setShowVoiceMenu(false);
                                  setShowVoiceList(false);
                                }}
                                className={`voice-option ${
                                  selectedVoice?.voiceURI === voice.voiceURI
                                    ? "selected"
                                    : ""
                                }`}
                              >
                                {voice.name} ({voice.lang})
                              </button>
                            ))
                          ) : (
                            <p className="no-voices">No voices available</p>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="courseDetailsDesignBRight">
              {renderRightContent()}
            </div>
          </div>
          {!showTopNextPage && (
            <NextPageComp
              pageContent={page2Content}
              topButton="false"
              nextTopicId={nextTopicId}
            />
          )}
          {!isDeviceRoute && (
            <NextPageComp2
              totalPages={totalLessonPages}
              currentPage={currentLessonPage}
              onPageChange={handleLessonPageChange}
              onLessonComplete={
                isDeviceRoute ? handleNextDeviceTopic : handleNextLesson
              }
              isLastLesson={
                isDeviceRoute
                  ? currentTopicIndex === deviceTopics.length - 1
                  : topicsList.findIndex((topic) => topic.id === lessonId) ===
                    topicsList.length - 1
              }
              nextChapterName={isDeviceRoute ? "" : nextChapterName}
              quizQuestions={isDeviceRoute ? [] : quizQuestions}
            />
          )}
        </div>
        {isSpeaking && (
          <div className="VoicePlayer">
            <div className="now-playing">
              <p>Now Playing: {selectedVoice?.name || "Default Voice"}</p>
            </div>
            <div className="controls">
              <button onClick={handleStopSpeech} className="stop-button">
                Stop
              </button>
              <select
                onChange={(e) => handleVoiceChange(e.target.value)}
                value={selectedVoice ? selectedVoice.voiceURI : ""}
                className="voice-select"
              >
                <option value="">Select Voice</option>
                {voices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
              <div className="sliders">
                <label className="slider-label">
                  Pitch: {pitch.toFixed(1)}
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.1"
                    value={pitch}
                    onChange={handlePitchChange}
                    className="slider"
                  />
                </label>
                <label className="slider-label">
                  Speed: {rate.toFixed(1)}
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.1"
                    value={rate}
                    onChange={handleRateChange}
                    className="slider"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>

      {showTour && (
        <ProductTour
          steps={isDeviceRoute ? deviceTourSteps : courseTourSteps}
          onComplete={() => {
            console.log("Tour completed, calling markTourCompleted");
            markTourCompleted();
          }}
        />
      )}
    </>
  );
}
