import { useState, useRef, useEffect } from "react";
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
import { isInstituteUser } from "../../../../utils/isInstituteUser";
import parse from "html-react-parser";
import { firestore } from "../../../../firebase";
import NextPageComp from "../../../../customComponents/nextPageComp/nextPage";
import CourseDetailDesignCTabBar from "../courseDetailDesignCTabBar/courseDetailDesignCTabBar";
import CourseDetailsDesignCSlider from "../courseDetailsDesignCSlider/courseDetailDesignCSlider";
import "./courseDetailPageDesignC.css";
import CourseDesignBQuiz from "../../courseDetailPage2/courseDetailPageQuiz/courseDetailBQuiz";
import NextPageComp2 from "../../../../customComponents/nextPageComp/nextPage2";
import ImageDialog from "../../../../customComponents/imageDilog/imageDilog";
import LoaderMain from "../../../../customComponents/loader/loader";
import ProductTour from "../../../../customComponents/ProductTour/ProductTour";
import { isPhysicsTopic, getSelectionTextWithMath } from "../../../../utils/intelligentEquationEngine";
import OptimizedEquationRenderer from "../../../../utils/OptimizedEquationRenderer";
import "../../../../utils/optimizedEquationStyles.css";
import {
  getGoogleUkUsVoices,
  speakWithGoogleVoice,
  stopGoogleSpeech,
} from "../../../../utils/googleSpeechTTS";
import { syncCourseProgressFromTopicReads } from "../../../../utils/syncProfessorStudentProgress";
import {
  getFirstUnlockedDeviceImageIndex,
  getTasteCourseEntryImageIndex,
  getNextTasteDeviceTopic,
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
} from "../../../../utils/tasteSystem";
import { restoreDocumentScroll, restoreDocumentScrollSoon } from "../../../../utils/restoreDocumentScroll";

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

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

export default function CourseDetailPageDesignC() {
  const [currentLessonPage, setCurrentLessonPage] = useState(1);
  const [totalLessonPages, setTotalLessonPages] = useState(1);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [topicData, setTopicData] = useState({
    topicTitle: "",
    topicContent: [],
  });
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [totalTopics, setTotalTopics] = useState(1);
  const [topicsList, setTopicsList] = useState([]);
  const [images, setImages] = useState([]);
  const [nextChapterName, setNextChapterName] = useState("");
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dialogImage, setDialogImage] = useState(null);
  const [dialogDescription, setDialogDescription] = useState("");
  const [dialogTasteImageIndex, setDialogTasteImageIndex] = useState(null);
  const [showTopNextPage, setShowTopNextPage] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const tasteAutoImageOpenedRef = useRef(false);
  const [selectedText, setSelectedText] = useState("");
  const [showSpeakButton, setShowSpeakButton] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const [showVoiceList, setShowVoiceList] = useState(false);
  const [buttonPosition, setButtonPosition] = useState({ x: 0, y: 0 });
  const [dropdownPosition, setDropdownPosition] = useState({
    x: 0,
    y: 0,
    alignX: "right",
    alignY: "bottom",
  });
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pitch, setPitch] = useState(1);
  const [rate, setRate] = useState(1);
  const [currentTopicNumb, setCurrentTopicNumb] = useState(null);
  const contentRef = useRef(null);
  const componentRef = useRef(null);
  const lastScrollY = useRef(0);
  const lastSavedProgress = useRef(0);
  const utteranceRef = useRef(null);
  const currentUserUid = localStorage.getItem("uid");
  const {
    courseId,
    chapterId,
    lessonId,
    device,
    deviceId,
    deviceTopic,
    basicCourse,
  } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const resumeScrollApplied = useRef(false);

  useEffect(() => {
    restoreDocumentScrollSoon();
  }, [courseId, chapterId, lessonId, deviceId, deviceTopic]);

  useEffect(() => {
    const onAuth = () => restoreDocumentScrollSoon();
    window.addEventListener("authChange", onAuth);
    return () => window.removeEventListener("authChange", onAuth);
  }, []);

  const startTime = useRef(null);
  const timeSpentRef = useRef(0);
  const isDeviceRoute = !!device;
  const isExpertiseCourse = basicCourse === "basicCourse";
  const [showTour, setShowTour] = useState(false);
  const hasAwardedAudioReward = useRef(false);

  const ITEMS_PER_PAGE = 2;
  const MAX_CONTENT_FOR_SINGLE_PAGE = 4;

  const tourSteps = [
    {
      selector: ".courseDetailDesignCTabBar .chapterButton:nth-child(1)",
      title: "Chapters & Lessons ",
      description:
        "Welcome to your structured learning hub! Each course is broken down into clear chapters. Tap one to reveal its lessons — like peeling back layers of discovery. Every click takes you deeper, and your journey is tracked in real time.",
      position: "right",
    },
   ...( !isDeviceRoute ? [{
    selector: ".courseDetailDesignCTabBar .chapterWrapper .lessonsContainer .lessonTooltipContainer:nth-child(1) .lessonButton .circularBarTabsDesignC",
    title: "Progress Tracking ",
    description: "See those progress circles? They’re your personal growth meters. Each lesson you complete fills them up, showing how far you’ve come and how close you are to mastering the subject.",
    position: "right",
  }] : []),
    {
      selector:
        ".courseDetailPageDesignCContent .courseDetailsDesignCSliderMain",
      title: "Study Images ",
      description:
        "Learning is more than words. Here you’ll find powerful study images for every chapter. Click one, and it transforms into a detailed visual explanation — making even complex topics crystal clear.",
      position: "left",
    },
    {
      selector: " .courseDetailPageDesignCRight",
      title: "AI Voice Reader",
      description:
        "Tired of reading? Select any text and let our AI voice read it aloud. Learn hands-free, or just sit back and absorb knowledge like a podcast made just for you.",
      position: "left",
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
      await setDoc(userTutorialDocRef, { CourseStudyPage: true }, { merge: true });
      console.log("CourseIntro tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking course intro tour as completed:", error);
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
      await setDoc(userTutorialDocRef, { CourseStudyPage: true }, { merge: true });
      console.log("CourseIntro field set to true when tour started");
    } catch (error) {
      console.error("Error setting CourseIntro to true:", error);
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
          setShowTour(!tutorialData.CourseStudyPage);
          console.log("Show tour set to:", !tutorialData.CourseStudyPage);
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
  }, [currentUserUid]);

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
  const nextTopic =
    currentTopicIndex + 1 < deviceTopics.length
      ? deviceTopics[currentTopicIndex + 1]
      : null;

  const styleIndex = currentTopicNumb ? (currentTopicNumb - 1) % 4 : 0;
  const isReversedLayout = styleIndex === 1 || styleIndex === 2;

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
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const dropdownWidth = 200;
      const dropdownHeight = 150;

      let x = rect.right + window.scrollX;
      let y = rect.bottom + window.scrollY;
      let alignX = "right";
      let alignY = "bottom";

      if (rect.right + dropdownWidth > viewportWidth) {
        x = rect.left + window.scrollX - dropdownWidth;
        alignX = "left";
      }

      if (rect.bottom + dropdownHeight > viewportHeight) {
        y = rect.top + window.scrollY - dropdownHeight;
        alignY = "top";
      }

      setButtonPosition({
        x: rect.right + window.scrollX,
        y: rect.bottom + window.scrollY,
      });
      setDropdownPosition({ x, y, alignX, alignY });
    } else {
      setShowSpeakButton(false);
      setShowVoiceMenu(false);
      setShowVoiceList(false);
      setSelectedText("");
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
    document.addEventListener("selectionchange", handleTextSelection);
    return () => {
      document.removeEventListener("selectionchange", handleTextSelection);
    };
  }, []);

  const randomizeNextPageComp = () => {
    if (isDeviceRoute) {
      setShowTopNextPage(false);
    }
  };

  useEffect(() => {
    randomizeNextPageComp();
  }, [isDeviceRoute]);

  useEffect(() => {
    window.history.pushState(null, null, window.location.href);
    const handlePopState = (event) => {
      event.preventDefault();
      if (isDeviceRoute) {
        navigate(`/device-introduction/${deviceId}`);
      } else {
        navigate(
          `/course-introduction/${courseId}${isExpertiseCourse ? "/expertise" : ""
          }`
        );
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [courseId, deviceId, isDeviceRoute, isExpertiseCourse, navigate]);

  useEffect(() => {
    if (!currentUserUid || !isDeviceRoute) return;

    startTime.current = new Date();

    return () => {
      if (startTime.current) {
        const endTime = new Date();
        const timeSpentSeconds = Math.round(
          (endTime - startTime.current) / 1000
        );
        timeSpentRef.current += timeSpentSeconds;
        saveTrackingData(timeSpentSeconds);
      }
    };
  }, [currentUserUid, deviceId, deviceTopic, isDeviceRoute]);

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
        const panel = contentRef.current;
        const panelScrollable =
          panel && panel.scrollHeight > panel.clientHeight + 8;
        let currentProgress = 0;
        let isScrollingDown = true;

        if (panelScrollable) {
          const maxScroll = Math.max(
            1,
            panel.scrollHeight - panel.clientHeight,
          );
          const scrollTop = panel.scrollTop;
          isScrollingDown = scrollTop >= (lastScrollY.current || 0);
          lastScrollY.current = scrollTop;
          currentProgress = Math.min((scrollTop / maxScroll) * 100, 99);
        } else {
          const componentTop =
            componentRef.current.getBoundingClientRect().top +
            window.pageYOffset;
          const viewportBottom = window.pageYOffset + window.innerHeight;
          const currentScrollY = window.pageYOffset;
          isScrollingDown = currentScrollY > lastScrollY.current;
          lastScrollY.current = currentScrollY;
          // Taste guests keep tracking with max%; logged-in path only advances on scroll-down
          if (!isScrollingDown && !tasteGuest) return;
          const scrollableDistance = componentRef.current.offsetHeight;
          const scrolledDistance = Math.max(0, viewportBottom - componentTop);
          const progress =
            scrollableDistance > 0
              ? Math.min(scrolledDistance / scrollableDistance, 1)
              : 0;
          currentProgress = Math.min(progress * 100, 99);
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
        }

        if (!isScrollingDown && !tasteGuest) return;

        setScrollProgress((prev) =>
          tasteGuest ? Math.max(prev || 0, currentProgress) : currentProgress,
        );

        if (isDeviceRoute) {
          try {
            const deviceProgress = Math.round(currentProgress);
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
                  scrollProgress: { 1: Math.round(deviceProgress) },
                  progressPercentage: Math.round(deviceProgress),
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
        const pageProgress = Math.min(
          (currentProgress / 100) * pageContribution,
          99,
        );

        if (tasteGuest) {
          const key = tasteCourseProgressKey(courseId, chapterId, lessonId);
          const prevGuest = getTasteGuestProgress(key);
          const pages = Math.max(1, Number(totalLessonPages) || 1);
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
          let progressPercentage = pages > 0 ? total / pages : 0;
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

    window.addEventListener("scroll", handleScroll, { passive: true });
    const panel = contentRef.current;
    if (panel) {
      panel.addEventListener("scroll", handleScroll, { passive: true });
    }
    handleScroll();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (panel) panel.removeEventListener("scroll", handleScroll);
    };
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

  // Reset resume-scroll flag when lesson changes
  useEffect(() => {
    resumeScrollApplied.current = false;
  }, [lessonId, chapterId]);

  // Restore scroll position when resuming from "Pick up where you left off" (courses)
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

  const saveTrackingData = async (timeSpentSeconds) => {
    try {
      const trackingCollectionRef = collection(firestore, "userDeviceTracking");
      const trackingDocRef = doc(
        trackingCollectionRef,
        `${currentUserUid}_${deviceId}_${deviceTopic}`
      );

      const trackingDoc = await getDoc(trackingDocRef);
      let totalTimeSpentSeconds = timeSpentSeconds;

      if (trackingDoc.exists()) {
        totalTimeSpentSeconds += trackingDoc.data().timeSpentSeconds || 0;
      }

      const timeSpentMinutes = totalTimeSpentSeconds / 60;
      let interestLevel = trackingDoc.exists()
        ? trackingDoc.data().interestLevel || "low"
        : "low";

      if (totalTimeSpentSeconds >= 120) {
        if (timeSpentMinutes > 5) {
          interestLevel = "high";
        } else if (timeSpentMinutes >= 2) {
          interestLevel = "medium";
        }
      }

      const trackingData = {
        userId: currentUserUid,
        deviceId,
        deviceTopic,
        openTime: trackingDoc.exists()
          ? trackingDoc.data().openTime
          : startTime.current,
        timeSpentSeconds: totalTimeSpentSeconds,
        interestLevel,
        lastUpdated: new Date(),
      };

      if (trackingDoc.exists()) {
        await updateDoc(trackingDocRef, {
          timeSpentSeconds: totalTimeSpentSeconds,
          interestLevel,
          lastUpdated: new Date(),
        });
      } else {
        await setDoc(trackingDocRef, trackingData);
      }

      const courseTrackingDocRef = doc(
        collection(firestore, "userCourseTracking"),
        `${currentUserUid}_${deviceId}`
      );
      const courseTrackingDoc = await getDoc(courseTrackingDocRef);
      if (courseTrackingDoc.exists()) {
        await updateDoc(courseTrackingDocRef, {
          timeSpentSeconds:
            courseTrackingDoc.data().timeSpentSeconds + timeSpentSeconds,
          lastUpdated: new Date(),
        });
      } else {
        await setDoc(courseTrackingDocRef, {
          userId: currentUserUid,
          courseId: deviceId,
          timeSpentSeconds,
          lastUpdated: new Date(),
        });
      }
    } catch (error) {
      console.error("Error saving tracking data:", error);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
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

          const deviceDocRef = doc(firestore, "products", deviceId);
          const deviceDoc = await getDoc(deviceDocRef);
          let deviceImages = [];

          if (deviceDoc.exists()) {
            const deviceData = deviceDoc.data();
            deviceImages = deviceData.productImageUrls || [];
            deviceImages = deviceImages
              .filter((item) => item.url && isValidURL(item.url))
              .map((item) => ({
                image: item.url || "",
                description: item.description || "",
              }));
          }

          if (!deviceQuerySnapshot.empty && isMounted) {
            const firstDoc = deviceQuerySnapshot.docs[0];
            const data = firstDoc.data();
            const topics = data.topics || [];
            const topicContent = topics.map((topic) => ({
              htmlContent: topic.htmlContent || "",
              image: topic.image || null,
              type: topic.type || "text",
              description: topic.description || "",
            }));
            const displayableContent = topicContent.filter(
              (item) => item.type === "text" && item.htmlContent.trim() !== ""
            );
            setTopicData({
              topicTitle: data.title || capitalizeFirstLetter(deviceTopic),
              topicContent,
            });
            setCurrentTopicNumb(currentTopicIndex + 1);
            setCurrentLessonPage(1);
            setTotalLessonPages(
              displayableContent.length <= MAX_CONTENT_FOR_SINGLE_PAGE
                ? 1
                : Math.ceil(displayableContent.length / ITEMS_PER_PAGE) || 1
            );
            setTotalTopics(deviceTopics.length);
            setTopicsList([
              {
                id: deviceId,
                topicNumb: currentTopicIndex + 1,
                topicTitle: data.title || "",
              },
            ]);
            setQuizQuestions([]);
            setImages(deviceImages);
            if (contentRef.current) {
              contentRef.current.scrollTop = 0;
            }
          } else {
            setTopicData({ topicTitle: "", topicContent: [] });
            setImages(deviceImages);
          }
        } else {
          const collectionName = isExpertiseCourse
            ? EXPERTISE_COURSE_COLLECTION
            : COURSES_COLLECTION;
          console.log(
            `Fetching topic from: ${collectionName}/${courseId}/chapters/${chapterId}/chapterTopics/${lessonId}`
          );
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
            const displayableContent = topicContent.filter(
              (item) => item.type === "text" && item.htmlContent.trim() !== ""
            );
            setTopicData({
              topicTitle: data.topicTitle || "Untitled Topic",
              topicContent,
            });
            setCurrentTopicNumb(data.topicNumb || 1);
            const calculatedTotalPages =
              displayableContent.length <= MAX_CONTENT_FOR_SINGLE_PAGE
                ? 1
                : Math.ceil(displayableContent.length / ITEMS_PER_PAGE) || 1;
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

            if (isExpertiseCourse) {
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
                setImages(
                  topicImages
                    .filter((item) => item.image && isValidURL(item.image))
                    .map((item) => ({
                      image: item.image || "",
                      description: item.description || "",
                    }))
                );
              } else {
                setImages([]);
              }
            } else {
              const chapterRef = doc(
                firestore,
                collectionName,
                courseId,
                "chapters",
                chapterId
              );
              const chapterSnap = await getDoc(chapterRef);
              if (chapterSnap.exists()) {
                const topicImages = chapterSnap.data().topicImages || [];
                setImages(
                  topicImages
                    .filter((item) => item.image && isValidURL(item.image))
                    .map((item) => ({
                      image: item.image || "",
                      description: item.description || "",
                    }))
                );
              } else {
                console.error(
                  `No chapter document found at: ${collectionName}/${courseId}/chapters/${chapterId}`
                );
              }
            }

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
            if (contentRef.current) {
              contentRef.current.scrollTop = 0;
            }
          } else {
            console.error(
              `No topic document found at: ${collectionName}/${courseId}/chapters/${chapterId}/chapterTopics/${lessonId}`
            );
          }
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [
    courseId,
    chapterId,
    lessonId,
    deviceId,
    deviceTopic,
    isDeviceRoute,
    currentUserUid,
    currentTopicIndex,
    isExpertiseCourse,
  ]);

  useEffect(() => {
    if (isDeviceRoute) return;

    const fetchTopics = async () => {
      setLoading(true);
      try {
        const collectionName = isExpertiseCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;
        console.log(
          `Fetching topics from: ${collectionName}/${courseId}/chapters/${chapterId}/chapterTopics`
        );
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
    if (isDeviceRoute) return;

    const fetchChaptersAndNextChapterName = async () => {
      setLoading(true);
      try {
        const collectionName = isExpertiseCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;
        console.log(
          `Fetching chapters from: ${collectionName}/${courseId}/chapters`
        );
        const chaptersRef = collection(
          firestore,
          `${collectionName}/${courseId}/chapters`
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
      } finally {
        setLoading(false);
      }
    };

    fetchChaptersAndNextChapterName();
  }, [courseId, chapterId, isDeviceRoute, isExpertiseCourse]);

  useEffect(() => {
    if (isDeviceRoute) {
      setQuizQuestions([]);
      setQuizCompleted(false);
      return;
    }

    const fetchQuizData = async () => {
      setLoading(true);
      try {
        const collectionName = isExpertiseCourse
          ? EXPERTISE_COURSE_COLLECTION
          : COURSES_COLLECTION;
        console.log(`Fetching quiz from: ${collectionName}/${courseId}/quiz`);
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
      } finally {
        setLoading(false);
      }
    };

    fetchQuizData();
  }, [courseId, chapterId, isDeviceRoute, isExpertiseCourse]);

  useEffect(() => {
    if (!currentUserUid || isDeviceRoute) {
      setQuizCompleted(false);
      return;
    }

    const checkQuizCompletion = async () => {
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

          setQuizCompleted(!!chapterQuiz);
        }
      } catch (error) {
        console.error("Error checking quiz completion:", error);
      }
    };

    checkQuizCompletion();
  }, [courseId, chapterId, currentUserUid, isDeviceRoute]);

  useEffect(() => {
    const checkOverflow = () => {
      const element = contentRef.current;
      if (element) {
        setIsOverflowing(element.scrollHeight > element.clientHeight);
      }
    };
    checkOverflow();
    window.addEventListener("resize", checkOverflow);
    return () => window.removeEventListener("resize", checkOverflow);
  }, [topicData]);

  const handleImageClick = (src, description = "") => {
    const tasteDevice =
      searchParams.get("taste") === "device" || isInTasteMode("device");
    const tasteCourse =
      searchParams.get("taste") === "course" || isInTasteMode("course");
    let tasteIdx = null;
    if (tasteDevice && !!device) {
      const idx = images.findIndex(
        (item) =>
          item === src || item?.url === src || item?.image === src,
      );
      if (idx >= 0 && !isTasteDeviceImageUnlocked(idx, images.length)) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
      if (idx >= 0) {
        recordTasteDeviceImageOpen(idx);
        tasteIdx = idx;
      }
    } else if (tasteCourse && !device) {
      const idx = images.findIndex(
        (item) =>
          item === src || item?.url === src || item?.image === src,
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
      const hasAnyDescription = images.some((img) => {
        if (!img || typeof img === "string") return false;
        return !!(img.description || img.title || img.name || img.caption);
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
    // Clear previous topic data and images to prevent old images from showing
    setTopicData({
      topicTitle: "",
      topicContent: [],
    });
    setImages([]);

    if (isDeviceRoute) {
      if (currentUserUid && startTime.current) {
        const endTime = new Date();
        const timeSpentSeconds = Math.round(
          (endTime - startTime.current) / 1000
        );
        timeSpentRef.current += timeSpentSeconds;
        await saveTrackingData(timeSpentSeconds);
        startTime.current = new Date();
      }
      if (nextTopic) {
        if (contentRef.current) {
          contentRef.current.scrollTop = 0;
        }
        navigate(`/course-details/c/${deviceId}/${nextTopic.topic}/${device}`);
      } else {
        navigate(`/device-introduction/${deviceId}`);
      }
      setCurrentLessonPage(1);
      scrollToTop();
      return;
    }

    const currentChapter = chapters.find((chapter) => chapter.id === chapterId);
    if (!currentChapter) {
      navigate(
        `/course-introduction/${courseId}${isExpertiseCourse ? "/expertise" : ""
        }`
      );
      return;
    }

    const nextChapter = chapters.find(
      (chapter) => chapter.chapterNo === currentChapter.chapterNo + 1
    );
    if (!nextChapter) {
      navigate(
        `/course-introduction/${courseId}${isExpertiseCourse ? "/expertise" : ""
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
      if (contentRef.current) {
        contentRef.current.scrollTop = 0;
      }
      navigate(
        `/course-details/c/${courseId}/${nextChapter.id}/${firstTopic.id}${isExpertiseCourse ? "/expertise" : ""
        }`
      );
    } else {
      navigate(
        `/course-introduction/${courseId}${isExpertiseCourse ? "/expertise" : ""
        }`
      );
    }
  };

  const handleLessonPageChange = async (newPage) => {
    if (currentUserUid && startTime.current && isDeviceRoute) {
      const endTime = new Date();
      const timeSpentSeconds = Math.round((endTime - startTime.current) / 1000);
      timeSpentRef.current += timeSpentSeconds;
      await saveTrackingData(timeSpentSeconds);
      startTime.current = new Date();
    }
    setCurrentLessonPage(newPage);
    scrollToTop();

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
  };

  const handleNextDeviceTopic = async () => {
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
      const nextUrl = `/course-details/c/${deviceId}/${next.topic}/${device}?taste=device`;
      requestTasteSoftThenNavigate(nextUrl, {
        depth: `device_${next.topic}`,
        variant: "device_section",
      });
      return;
    }

    const nextTopicIndex = currentTopicIndex + 1;
    if (nextTopicIndex < deviceTopics.length) {
      const nextDeviceTopic = deviceTopics[nextTopicIndex];
      if (tasteMode && !isTasteDeviceTopicFree(nextDeviceTopic.topic)) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
      await navigateToNextChapterLesson();
    } else {
      navigate(`/device-introduction/${deviceId}`);
    }
  };

  const handleNextLesson = async () => {
    if (isDeviceRoute) {
      await handleNextDeviceTopic();
      return;
    }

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
      const nextUrl = `/course-details/c/${courseId}/${chapterId}/${nextTopic.id}${
        isExpertiseCourse ? "/expertise" : ""
      }${tasteMode ? "?taste=course" : ""}`;
      if (tasteMode && !currentUserUid) {
        requestTasteSoftThenNavigate(nextUrl, {
          depth: `course_lesson_${nextIndex + 1}`,
          variant: "course_next",
        });
        return;
      }
      if (contentRef.current) {
        contentRef.current.scrollTop = 0;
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
        design: "c",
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
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
    navigateToNextChapterLesson();
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const displayableContent = topicData.topicContent.filter(
    (item) => item.type === "text" && item.htmlContent.trim() !== ""
  );
  const paginatedContent = displayableContent.slice(
    (currentLessonPage - 1) * ITEMS_PER_PAGE,
    currentLessonPage * ITEMS_PER_PAGE
  );

  const textContents = paginatedContent.filter(
    (item) => item.type === "text" && item.htmlContent.trim() !== ""
  );
  const imageContents = topicData.topicContent.filter(
    (item) => item.type === "image" && item.image
  );

  const renderContentSections = () => {
    const sections = [];
    
    // Check if this is physics topic
    const isPhysics = isPhysicsTopic(deviceTopic, topicData.topicTitle);

    paginatedContent.forEach((content, index) => {
      if (content.type === "text" && content.htmlContent.trim() !== "") {
        let modifiedHtmlContent = replaceColors(content.htmlContent);
        
        // Use the new optimized renderer for all content
        // It automatically handles physics equations with zero configuration
        sections.push(
          <div key={`text-${index}`} className="courseDetailsDesignBLeftDesc">
            {isPhysics ? (
              <OptimizedEquationRenderer 
                html={modifiedHtmlContent} 
                deviceTopic={deviceTopic}
                topicTitle={topicData.topicTitle}
              />
            ) : (
              parse(modifiedHtmlContent)
            )}
          </div>
        );
      }
    });

    return sections;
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

  const capitalizeFirstLetter = (string) => {
    if (!string) return "";
    return string.charAt(0).toUpperCase() + string.slice(1);
  };

  const isValidURL = (url) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const page2Content =
    topicData.topicContent.length > 1 &&
      topicData.topicContent.filter((content) => content.type === "text")[1]
        ?.type === "text" ? (
      <div>
        {parse(
          replaceColors(
            topicData.topicContent.filter(
              (content) => content.type === "text"
            )[1].htmlContent
          )
        )}
      </div>
    ) : (
      <div>
        <p></p>
      </div>
    );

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
      <div className="courseDetailPageDesignCMain" ref={componentRef}>
        <div className="courseDetailPageDesignC">
          <CourseDetailDesignCTabBar />
          <div
            className={`courseDetailPageDesignCContent ${isReversedLayout ? "" : "reversed"
              }`}
          >
            {images.length > 0 && (
              <>
                {isDeviceRoute ? (
                  <CourseDetailsDesignCSlider
                    images={images}
                    loading={loading}
                    onImageClick={handleImageClick}
                    device={device}
                    deviceId={deviceId}
                    courseId={courseId}
                    chapterId={chapterId}
                    deviceTopic={deviceTopic}
                  />
                ) : (styleIndex === 2 || styleIndex === 5) &&
                  !quizCompleted &&
                  quizQuestions.length > 0 ? (
                  <div className="courseDetailCQuizMain">
                    <CourseDesignBQuiz
                      quizQuestions={quizQuestions}
                      onQuizComplete={() => setQuizCompleted(true)}
                      courseId={courseId}
                      currentUserUid={currentUserUid}
                    />
                  </div>
                ) : (
                  <CourseDetailsDesignCSlider
                    images={images}
                    loading={loading}
                    onImageClick={handleImageClick}
                    device={device}
                    deviceId={deviceId}
                    courseId={courseId}
                    chapterId={chapterId}
                    deviceTopic={deviceTopic}
                  />
                )}
              </>
            )}
            <div
              className="courseDetailsDesignBLeft courseDetailPageDesignCRight"
              ref={contentRef}
            >
              <div className="courseDetailsDesignBLeftHeading">
                <p>
                  {topicData.topicTitle === "Alternative"
                    ? `${topicData.topicTitle || ""}s`
                    : topicData.topicTitle ||
                    (isDeviceRoute
                      ? capitalizeFirstLetter(deviceTopic)
                      : "Unlock Expertise through 22 specialized BME courses")}
                </p>
              </div>

              {renderContentSections()}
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
                    onClick={toggleVoiceMenu}
                    title="Text-to-speech options"
                    className="TextSpechOption"
                  >
                    •••
                  </button>
                  {showVoiceMenu && (
                    <div
                      className="VoiceDropdown"
                      style={{
                        position: "absolute",
                        left:
                          dropdownPosition.alignX === "left"
                            ? "auto"
                            : `${dropdownPosition.x - buttonPosition.x}px`,
                        right:
                          dropdownPosition.alignX === "left"
                            ? `${window.innerWidth - buttonPosition.x}px`
                            : "auto",
                        top:
                          dropdownPosition.alignY === "bottom"
                            ? `${dropdownPosition.y - buttonPosition.y}px`
                            : "auto",
                        bottom:
                          dropdownPosition.alignY === "top"
                            ? `${window.innerHeight - buttonPosition.y}px`
                            : "auto",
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
          </div>
        </div>
        <div
          style={{ width: "100%", display: "flex", justifyContent: "center" }}
        >
          <div style={{ maxWidth: "1300px", width: "100%" }}>
            {/* {!showTopNextPage && ( */}
            <NextPageComp
              pageContent={page2Content}
              nextTopicId={nextTopic?.topic}
              topButton="false"
            />
            {/* )} */}
            {!isDeviceRoute && (
              <div className="nextpageCourseDetailDesingB">
                <NextPageComp2
                  totalPages={totalLessonPages}
                  currentPage={currentLessonPage}
                  onPageChange={handleLessonPageChange}
                  onLessonComplete={
                    isDeviceRoute ? handleNextDeviceTopic : handleNextLesson
                  }
                  isLastLesson={
                    topicsList.findIndex((topic) => topic.id === lessonId) ===
                    topicsList.length - 1
                  }
                  nextChapterName={nextChapterName}
                  quizQuestions={quizQuestions}
                />
              </div>
            )}
          </div>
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
