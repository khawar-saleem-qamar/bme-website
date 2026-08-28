import React, { useState, useEffect, useRef } from "react";
import "./courseDetailsSection.css";
import NextPageComp from "../../../../customComponents/nextPageComp/nextPage";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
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
} from "firebase/firestore";
import parse from "html-react-parser";
import { firestore } from "../../../../firebase";
import NextPageComp2 from "../../../../customComponents/nextPageComp/nextPage2";
import LoaderMain from "../../../../customComponents/loader/loader";
import { convert } from "html-to-text";
import {
  ELEVENLABS_VOICES,
  synthesizeElevenLabsSpeech,
} from "../../../../utils/elevenLabsTTS";
import { syncCourseProgressFromTopicReads } from "../../../../utils/syncProfessorStudentProgress";
import {
  isInTasteMode,
  tasteCourseProgressKey,
  tasteDeviceProgressKey,
  upsertTasteGuestProgress,
  completeTasteGuestProgress,
  finalizeTasteGuestLessonProgress,
  requestTasteSoftThenNavigate,
  getTasteGuestProgress,
  resolveTasteCourseEndOfChapter,
} from "../../../../utils/tasteSystem";
import { restoreDocumentScrollSoon } from "../../../../utils/restoreDocumentScroll";

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

const deviceTopics = [
  { id: 1, title: "Overview", topic: "overview" },
  { id: 2, title: "Operations", topic: "operations" },
  { id: 3, title: "Importance", topic: "importance" },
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

const ImageSlider = ({ images }) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const nextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % images.length);
  };

  const prevImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  return (
    <div className="courseDetailsImageSlider">
      <button onClick={prevImage} className="sliderButton prev">
        ←
      </button>
      <img
        src={images[currentImageIndex]}
        alt="Slider"
        className="sliderImage"
      />
      <button onClick={nextImage} className="sliderButton next">
        →
      </button>
    </div>
  );
};

export default function CourseDetailsSection() {
  const [currentLessonPage, setCurrentLessonPage] = useState(1);
  const [totalLessonPages, setTotalLessonPages] = useState(1);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [quizResults, setQuizResults] = useState([]);
  const [isQuizCompleted, setIsQuizCompleted] = useState(false);
  const [hasCompletedQuiz, setHasCompletedQuiz] = useState(false);
  const [showImageSlider, setShowImageSlider] = useState(false);
  const [showQuizSection, setShowQuizSection] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const currentUserUid = localStorage.getItem("uid");
  const [showTopNextPage, setShowTopNextPage] = useState(true);
  const [topicData, setTopicData] = useState({
    topicTitle: "",
    topicContent: [],
  });
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [totalTopics, setTotalTopics] = useState(1);
  const [currentTopicNumb, setCurrentTopicNumb] = useState(null);
  const [topicsList, setTopicsList] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [currentChapterNo, setCurrentChapterNo] = useState(null);
  const [nextChapterName, setNextChapterName] = useState("");
  const {
    courseId,
    chapterId,
    lessonId,
    deviceId,
    deviceTopic,
    device,
    design,
    search,
    basicCourse,
  } = useParams();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDeviceRoute = !!device;
  const showFinalResultsRef = useRef(false);
  const componentRef = useRef(null);
  const lastScrollY = useRef(0);
  const lastSavedProgress = useRef(0);
  const startTime = useRef(null);
  const timeSpentRef = useRef(0);
  const [isSpeaking, setIsSpeaking] = useState({});
  const [audioElements, setAudioElements] = useState({});
  const [selectedText, setSelectedText] = useState("");
  const [showSpeakButton, setShowSpeakButton] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showVoiceList, setShowVoiceList] = useState(false);
  const [buttonPosition, setButtonPosition] = useState({ x: 0, y: 0 });
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const contentRef = useRef(null);

  // Post Soft → signup → free trial resume: unlock page scroll (testing guide §G)
  useEffect(() => {
    restoreDocumentScrollSoon();
  }, [courseId, chapterId, lessonId, deviceId, deviceTopic]);

  useEffect(() => {
    const onAuth = () => restoreDocumentScrollSoon();
    window.addEventListener("authChange", onAuth);
    return () => window.removeEventListener("authChange", onAuth);
  }, []);

  const currentTopicIndex = deviceTopics.findIndex(
    (topic) => topic.topic === deviceTopic
  );
  const nextTopic =
    currentTopicIndex + 1 < deviceTopics.length
      ? deviceTopics[currentTopicIndex + 1]
      : null;

  const ITEMS_PER_PAGE = 2;
  const QUIZ_QUESTION_LIMIT = 3;

  const convertTextToSpeech = async (text, contentIndex, voiceIdOverride) => {
    if (!text) return;

    setIsSpeaking((prev) => ({ ...prev, [contentIndex]: true }));
    try {
      const voiceId =
        voiceIdOverride || selectedVoice?.voiceURI || "21m00Tcm4TlvDq8ikWAM";
      const audioBlob = await synthesizeElevenLabsSpeech({
        text,
        voiceId,
      });
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      setAudioElements((prev) => ({ ...prev, [contentIndex]: audio }));

      audio.play();
      audio.onended = () => {
        setIsSpeaking((prev) => ({ ...prev, [contentIndex]: false }));
        URL.revokeObjectURL(audioUrl);
      };
    } catch (error) {
      console.error("Error converting text to speech:", error);
      setIsSpeaking((prev) => ({ ...prev, [contentIndex]: false }));
    }
  };

  const stopSpeech = (contentIndex) => {
    const audio = audioElements[contentIndex];
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      setIsSpeaking((prev) => ({ ...prev, [contentIndex]: false }));
    }
  };

  const handleTextSelection = () => {
    const selection = window.getSelection();
    const selectedTextString = selection?.toString().trim();

    if (
      selectedTextString &&
      contentRef.current?.contains(selection.anchorNode)
    ) {
      setSelectedText(selectedTextString);
      setShowSpeakButton(true);

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setButtonPosition({
        x: rect.right + window.scrollX,
        y: rect.bottom + window.scrollY,
      });
      return;
    }

    setShowSpeakButton(false);
    setShowActionMenu(false);
    setShowVoiceList(false);
    setSelectedText("");
  };

  const handleAskAssistant = () => {
    if (!selectedText) return;
    window.dispatchEvent(
      new CustomEvent("bmessentia:ask", { detail: selectedText })
    );
    setShowSpeakButton(false);
    setShowActionMenu(false);
    setShowVoiceList(false);
    window.getSelection().removeAllRanges();
  };

  const handlePlaySelectedText = () => {
    if (!selectedText) return;
    setShowVoiceList(true);
  };

  const randomizeNextPageComp = () => {
    if (device) {
      setShowTopNextPage(false);
    } else {
      const random = Math.random() < 0.5;
      setShowTopNextPage(random);
    }
  };

  useEffect(() => {
    randomizeNextPageComp();
  }, []);

  useEffect(() => {
    setVoices(ELEVENLABS_VOICES);
    setSelectedVoice(ELEVENLABS_VOICES[0] || null);
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", handleTextSelection);
    return () => {
      document.removeEventListener("selectionchange", handleTextSelection);
    };
  }, []);

  useEffect(() => {
    if (!currentUserUid) return;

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
  }, [
    courseId,
    chapterId,
    lessonId,
    deviceId,
    deviceTopic,
    currentUserUid,
    isDeviceRoute,
  ]);

  const saveTrackingData = async (timeSpentSeconds) => {
    try {
      if (isDeviceRoute) {
        const trackingCollectionRef = collection(
          firestore,
          "userDeviceTracking"
        );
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
      } else {
        const trackingCollectionRef = collection(
          firestore,
          "userLessonTracking"
        );
        const trackingDocRef = doc(
          trackingCollectionRef,
          `${currentUserUid}_${courseId}_${chapterId}_${lessonId}`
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
          courseId,
          chapterId,
          lessonId,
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

        const chapterTrackingDocRef = doc(
          collection(firestore, "userChapterTracking"),
          `${currentUserUid}_${courseId}_${chapterId}`
        );
        const chapterTrackingDoc = await getDoc(chapterTrackingDocRef);
        if (chapterTrackingDoc.exists()) {
          await updateDoc(chapterTrackingDocRef, {
            timeSpentSeconds:
              chapterTrackingDoc.data().timeSpentSeconds + timeSpentSeconds,
            lastUpdated: new Date(),
          });
        } else {
          await setDoc(chapterTrackingDocRef, {
            userId: currentUserUid,
            courseId,
            chapterId,
            timeSpentSeconds,
            lastUpdated: new Date(),
          });
        }

        const courseTrackingDocRef = doc(
          collection(firestore, "userCourseTracking"),
          `${currentUserUid}_${courseId}`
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
            courseId,
            timeSpentSeconds,
            lastUpdated: new Date(),
          });
        }
      }
    } catch (error) {
      console.error("Error saving tracking data:", error);
    }
  };

  useEffect(() => {
    window.history.pushState(null, null, window.location.href);
    const handlePopState = (event) => {
      event.preventDefault();
      if (device) {
        navigate(`/device-introduction/${deviceId}`);
      } else {
        const navigatePath = basicCourse === "basicCourse"
          ? `/course-introduction/${courseId}/basicCourse`
          : `/course-introduction/${courseId}`;
        console.log(`Navigating to: ${navigatePath}`);
        navigate(navigatePath);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [courseId, deviceId, device, navigate, basicCourse]);

  useEffect(() => {
    const tasteGuest =
      !currentUserUid &&
      (searchParams.get("taste") === "device" ||
        searchParams.get("taste") === "course" ||
        isInTasteMode("device") ||
        isInTasteMode("course"));
    if (!currentUserUid && !tasteGuest) return;

    const handleScroll = async () => {
      if (!componentRef.current) return;

      const componentTop = componentRef.current.getBoundingClientRect().top + window.pageYOffset;
      const componentBottom = componentTop + componentRef.current.offsetHeight;
      const viewportTop = window.pageYOffset;
      const viewportBottom = window.pageYOffset + window.innerHeight;

      const scrollableDistance = componentRef.current.offsetHeight;
      const scrolledDistance = Math.max(0, viewportBottom - componentTop);
      const progress = scrollableDistance > 0 ? Math.min(scrolledDistance / scrollableDistance, 1) : 0;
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

      console.log(`Scroll Progress: ${currentProgress.toFixed(2)}%`);

      setScrollProgress((prev) =>
        tasteGuest ? Math.max(prev || 0, currentProgress) : currentProgress,
      );

      if (isDeviceRoute) {
        if (tasteGuest) {
          try {
            const deviceScrollable =
              componentRef.current.offsetHeight - window.innerHeight;
            const currentScrollY = window.pageYOffset;
            const deviceScrolled = Math.min(
              Math.max(currentScrollY + window.innerHeight - componentTop, 0),
              deviceScrollable > 0 ? deviceScrollable : 0
            );
            const deviceProgress =
              deviceScrollable > 0
                ? Math.min((deviceScrolled / deviceScrollable) * 100, 99)
                : 0;
            const pct = Math.round(Math.max(deviceProgress, currentProgress));
            upsertTasteGuestProgress(
              tasteDeviceProgressKey(deviceId, deviceTopic),
              {
                totalPages: 1,
                scrollProgress: { 1: pct },
                progressPercentage: pct,
              }
            );
          } catch (e) {
            console.error("Error saving taste device scroll progress:", e);
          }
        }
        return;
      }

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

      const pageProgress = Math.min(progress * 100, 99);

      if (pageProgress <= lastSavedProgress.current) return;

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
          existingPageProgress = existingEntry?.scrollProgress?.[currentLessonPage] || 0;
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
          pages: existingEntry ? [...new Set([...existingEntry.pages, currentLessonPage])] : [currentLessonPage],
          totalPages: totalLessonPages,
          scrollProgress: updatedScrollProgress,
        };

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
        } else {
          await setDoc(userDocRef, {
            pagesRead: [pagesReadEntry],
            completedTopics: [],
          });
        }
        lastSavedProgress.current = pageProgress;
      } catch (error) {
        console.error("Error updating scroll progress in Firestore:", error);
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
    let isMounted = true;

    const fetchData = async () => {
      try {
        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
        console.log(`Fetching topic from collection: ${collectionName}`);

        if (isDeviceRoute) {
          setLoading(true);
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
              topicTitle: data.title || "",
              topicContent,
            });
            setCurrentTopicNumb(currentTopicIndex + 1);
            setCurrentLessonPage(1);
            setTotalLessonPages(
              Math.ceil(topicContent.length / ITEMS_PER_PAGE) || 1
            );
            setTotalTopics(deviceTopics.length);
            setTopicsList([
              { id: device, topicNumb: 1, topicTitle: data.title || "" },
            ]);
            setQuizQuestions([]);
            setShowQuizSection(false);
            // Add 2-second delay before hiding loader
            setTimeout(() => {
              if (isMounted) {
                setLoading(false);
              }
            }, 2000);
          } else {
            console.error("No documents found in deviceTopic sub-collection!");
            setLoading(false);
          }
        } else {
          setLoading(true);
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
            setCurrentLessonPage(1);
            const calculatedTotalPages =
              Math.ceil(topicContent.length / ITEMS_PER_PAGE) || 1;
            setTotalLessonPages(calculatedTotalPages);

            const chapterDocRef = doc(
              firestore,
              collectionName,
              courseId,
              "chapters",
              chapterId
            );
            const chapterDoc = await getDoc(chapterDocRef);
            if (chapterDoc.exists()) {
              setCurrentChapterNo(chapterDoc.data().chapterNo || 1);
            }

            if (currentUserUid && isMounted) {
              const topicRead = data.topicRead || [];
              if (!topicRead.includes(currentUserUid)) {
                await updateDoc(topicDocRef, {
                  topicRead: [...topicRead, currentUserUid],
                });
                // Mirror /course-introduction % into institutesAnalytics
                syncCourseProgressFromTopicReads(courseId, {
                  isBasicCourse: basicCourse === "basicCourse",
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
            }
            // Add 2-second delay before hiding loader
            setTimeout(() => {
              if (isMounted) {
                setLoading(false);
                window.scrollTo({
                  top: 510,
                  behavior: "smooth",
                });
              }
            }, 2000);
          } else {
            console.warn(`No topic document found in ${collectionName}/${courseId}/chapters/${chapterId}/chapterTopics/${lessonId}`);
            setLoading(false);
          }
        }
      } catch (error) {
        if (isMounted) {
          console.error("Error fetching data:", error);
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
    device,
    isDeviceRoute,
    currentUserUid,
    currentTopicIndex,
    basicCourse,
  ]);

  useEffect(() => {
    if (isDeviceRoute) return;

    const fetchChaptersAndNextChapterName = async () => {
      try {
        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
        console.log(`Fetching chapters from collection: ${collectionName}`);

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
  }, [courseId, chapterId, isDeviceRoute, basicCourse]);

  useEffect(() => {
    if (isDeviceRoute) return;

    const fetchTopics = async () => {
      try {
        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
        console.log(`Fetching topics from collection: ${collectionName}`);

        const topicsRef = collection(
          firestore,
          collectionName,
          courseId,
          "chapters",
          chapterId,
          "chapterTopics"
        );
        const topicsQuery = query(topicsRef, orderBy("topicNumb", "asc"));
        const topicsSnapshot = await getDocs(topicsQuery);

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
      }
    };

    fetchTopics();
  }, [courseId, chapterId, isDeviceRoute, basicCourse]);

  useEffect(() => {
    if (isDeviceRoute || !currentUserUid) return;

    const fetchQuizDataAndCompletion = async () => {
      try {
        setCurrentQuestionIndex(0);
        setQuizResults([]);
        setSelectedAnswer(null);
        setShowResult(false);
        setIsQuizCompleted(false);
        setHasCompletedQuiz(false);
        setShowQuizSection(false);

        let quizCompleted = false;
        const quizCompletedRef = doc(
          firestore,
          "users",
          currentUserUid,
          "quizCompletion",
          `${courseId}_${chapterId}_${lessonId}`
        );
        const quizCompletedDoc = await getDoc(quizCompletedRef);
        if (quizCompletedDoc.exists()) {
          quizCompleted = true;
          setHasCompletedQuiz(true);
          setShowImageSlider(true);
        }

        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
        console.log(`Fetching quiz from collection: ${collectionName}`);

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

        const slicedQuestions = questions.slice(0, QUIZ_QUESTION_LIMIT);
        setQuizQuestions(slicedQuestions);
        setShowQuizSection(slicedQuestions.length > 0 && !quizCompleted);
      } catch (error) {
        console.error("Error fetching quiz data or completion:", error);
        setQuizQuestions([]);
        setShowQuizSection(false);
      }
    };

    fetchQuizDataAndCompletion();
  }, [courseId, chapterId, lessonId, currentUserUid, isDeviceRoute, basicCourse]);

  useEffect(() => {
    if (isDeviceRoute || !isQuizCompleted || quizResults.length === 0) return;

    const saveQuizResults = async () => {
      try {
        const userDocRef = doc(firestore, "users", currentUserUid);
        const userDoc = await getDoc(userDocRef);

        const quizResultsById = quizResults.reduce((acc, result) => {
          if (!acc[result.quizId]) {
            acc[result.quizId] = {
              marks: 0,
              total: 0,
              questionCount: 0,
            };
          }
          acc[result.quizId].marks += result.marks;
          acc[result.quizId].total += 10;
          acc[result.quizId].questionCount += 1;
          return acc;
        }, {});

        for (const [quizId, { marks, total }] of Object.entries(
          quizResultsById
        )) {
          const quizResult = {
            courseId: courseId,
            quizId: quizId,
            chapterId: chapterId,
            quiz_obtained_marks: marks,
            quiz_total_marks: total,
            timestamp: new Date(),
          };

          if (userDoc.exists()) {
            const userData = userDoc.data();
            const quizzes = userData.quizzes || [];
            const quizIndex = quizzes.findIndex(
              (quiz) => quiz.quizId === quizId && quiz.courseId === courseId
            );

            if (quizIndex !== -1) {
              quizzes[quizIndex] = quizResult;
              await updateDoc(userDocRef, { quizzes });
            } else {
              await updateDoc(userDocRef, {
                quizzes: arrayUnion(quizResult),
              });
            }
          } else {
          await setDoc(userDocRef, {
              quizzes: [quizResult],
            });
          }
        }

        const quizCompletedRef = doc(
          firestore,
          "users",
          currentUserUid,
          "quizCompletion",
          `${courseId}_${chapterId}_${lessonId}`
        );
        await setDoc(quizCompletedRef, {
          completed: true,
          timestamp: new Date(),
        });

        setHasCompletedQuiz(true);
        setShowImageSlider(true);
      } catch (error) {
        console.error("Error saving quiz results:", error);
      }
    };

    saveQuizResults();
  }, [
    isQuizCompleted,
    quizResults,
    courseId,
    chapterId,
    lessonId,
    currentUserUid,
    isDeviceRoute,
  ]);

  const navigateToNextChapterLesson = async () => {
    if (isDeviceRoute || isQuizCompleted) return;

    // Clear previous topic data to prevent old images from showing
    setTopicData({
      topicTitle: "",
      topicContent: [],
    });
    setShowImageSlider(false);

    const currentChapter = chapters.find((chapter) => chapter.id === chapterId);
    if (!currentChapter) {
      const navigatePath = basicCourse === "basicCourse"
        ? `/course-introduction/${courseId}/basicCourse`
        : `/course-introduction/${courseId}`;
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
      return;
    }

    const nextChapter = chapters.find(
      (chapter) => chapter.chapterNo === currentChapter.chapterNo + 1
    );
    if (!nextChapter) {
      const navigatePath = basicCourse === "basicCourse"
        ? `/course-introduction/${courseId}/basicCourse`
        : `/course-introduction/${courseId}`;
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
      return;
    }

    const isBasicCourse = basicCourse === "basicCourse";
    const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
    console.log(`Fetching next chapter topics from collection: ${collectionName}`);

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
      const navigatePath = basicCourse === "basicCourse"
        ? `/course-details/${design}/${courseId}/${nextChapter.id}/${firstTopic.id}/basicCourse`
        : `/course-details/${design}/${courseId}/${nextChapter.id}/${firstTopic.id}`;
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
    } else {
      const navigatePath = basicCourse === "basicCourse"
        ? `/course-introduction/${courseId}/basicCourse`
        : `/course-introduction/${courseId}`;
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
    }
  };

  const handleLessonPageChange = async (newPage) => {
    if (currentUserUid) {
      if (startTime.current) {
        const endTime = new Date();
        const timeSpentSeconds = Math.round(
          (endTime - startTime.current) / 1000
        );
        timeSpentRef.current += timeSpentSeconds;
        await saveTrackingData(timeSpentSeconds);
        startTime.current = new Date();
      }
    }
    setCurrentLessonPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setScrollProgress(0);
    lastSavedProgress.current = 0;
  };

  const handleNextLesson = async () => {
    if (isDeviceRoute || isQuizCompleted) {
      console.log("Blocked navigation: Device route or quiz results active");
      return;
    }

    const tasteMode =
      searchParams.get("taste") === "course" || isInTasteMode("course");

    if (currentUserUid && startTime.current) {
      const endTime = new Date();
      const timeSpentSeconds = Math.round((endTime - startTime.current) / 1000);
      timeSpentRef.current += timeSpentSeconds;
      await saveTrackingData(timeSpentSeconds);
      startTime.current = null;
      timeSpentRef.current = 0;
    }

    const currentIndex = topicsList.findIndex((topic) => topic.id === lessonId);

    if (currentIndex === -1) {
      console.error("Current lesson not found in topicsList", {
        lessonId,
        topicsList,
      });
      const navigatePath = basicCourse === "basicCourse"
        ? `/course-introduction/${courseId}/basicCourse`
        : `/course-introduction/${courseId}`;
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
      return;
    }

    if (tasteMode && !currentUserUid) {
      finalizeTasteGuestLessonProgress(
        tasteCourseProgressKey(courseId, chapterId, lessonId),
        totalLessonPages,
        scrollProgress
      );
    }

    const nextIndex = currentIndex + 1;

    if (nextIndex < topicsList.length) {
      const nextTopic = topicsList[nextIndex];
      const navigatePath =
        (basicCourse === "basicCourse"
          ? `/course-details/${design}/${courseId}/${chapterId}/${nextTopic.id}/basicCourse`
          : `/course-details/${design}/${courseId}/${chapterId}/${nextTopic.id}`) +
        (tasteMode ? "?taste=course" : "");

      if (tasteMode && !currentUserUid) {
        // Soft first; Later/close → open next unlocked lesson
        requestTasteSoftThenNavigate(navigatePath, {
          depth: `course_lesson_${nextIndex + 1}`,
          variant: "course_next",
        });
        return;
      }

      setLoading(true);
      setCurrentQuestionIndex(0);
      setQuizResults([]);
      setSelectedAnswer(null);
      setShowResult(false);
      setIsQuizCompleted(false);
      setHasCompletedQuiz(false);
      setShowQuizSection(false);
      console.log(`Navigating to: ${navigatePath}`);
      navigate(navigatePath);
      setCurrentLessonPage(1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // End of chapter during taste: advance to Ch2 if unlocked; else hard wall
    if (tasteMode && !currentUserUid) {
      const isBasicCourse = basicCourse === "basicCourse";
      const collectionName = isBasicCourse
        ? EXPERTISE_COURSE_COLLECTION
        : COURSES_COLLECTION;
      const result = await resolveTasteCourseEndOfChapter({
        chapters,
        chapterId,
        courseId,
        design,
        pathSuffix: isBasicCourse ? "/basicCourse" : "",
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

    navigateToNextChapterLesson();
  };

  const handleAnswerClick = (answer) => {
    if (isDeviceRoute || selectedAnswer !== null || quizQuestions.length === 0)
      return;

    setSelectedAnswer(answer);
    const correct =
      quizQuestions[currentQuestionIndex].correctAnswer === answer;
    setIsCorrect(correct);
    setShowResult(true);

    const marks = correct ? 10 : 0;
    setQuizResults((prev) => [
      ...prev,
      { correct, marks, quizId: quizQuestions[currentQuestionIndex].quizId },
    ]);

    setTimeout(() => {
      setSelectedAnswer(null);
      setShowResult(false);

      if (
        currentQuestionIndex + 1 <
        Math.min(quizQuestions.length, QUIZ_QUESTION_LIMIT)
      ) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        setIsQuizCompleted(true);
        showFinalResultsRef.current = true;
      }
    }, 2000);
  };

  const paginatedContent = topicData.topicContent.slice(
    (currentLessonPage - 1) * ITEMS_PER_PAGE,
    currentLessonPage * ITEMS_PER_PAGE
  );

  const renderContentSections = () => {
    const textSections = paginatedContent
      .filter((content) => content.type === "text" && content.htmlContent)
      .map((content, index) => (
        <div key={`text-${index}`} className="deviceLibraryDetailedDesc">
          <div>{parse(replaceColors(content.htmlContent))}</div>
          {/* <button
            onClick={() =>
              isSpeaking[index]
                ? stopSpeech(index)
                : convertTextToSpeech(convert(content.htmlContent), index)
            }
            className="textToSpeechButton"
            disabled={isSpeaking[index] && audioElements[index]?.paused === false}
          >
            {isSpeaking[index] ? "Stop Audio" : "Play Audio"}
          </button> */}
        </div>
      ));

    return textSections.length > 0 ? (
      textSections
    ) : (
      <div className="deviceLibraryDetailedDesc">
        <p>No text content available for this section.</p>
      </div>
    );
  };

  const textContents = paginatedContent.filter((item) => item.type === "text");
  const imageContents = paginatedContent.filter(
    (item) => item.type === "image" && item.image
  );

  const listItems =
    textContents.length > 0
      ? [
          { text: "In-depth learning", highlight: "Topic-focused" },
          { text: "Practical insights", highlight: "Hands-on" },
          { text: "Career-ready skills" },
        ]
      : [
          { text: "University-", highlight: "level depth" },
          { text: "", highlight: "Engaging", text2: " and practical" },
          { text: "Exam-ready content" },
        ];

  const currentQuestion =
    quizQuestions.length > 0 ? quizQuestions[currentQuestionIndex] : null;

  const renderFinalResults = () => {
    if (isDeviceRoute) return null;

    const totalMarks = QUIZ_QUESTION_LIMIT * 10;
    const obtainedMarks = quizResults.reduce(
      (sum, result) => sum + result.marks,
      0
    );
    const correctAnswers = quizResults.filter(
      (result) => result.correct
    ).length;

    return (
      <>
        <h3>Quiz Results</h3>
        <p>Obtained Points: {obtainedMarks}</p>
        <p>Total Points: {totalMarks}</p>
        <p>Total Questions: {QUIZ_QUESTION_LIMIT}</p>
        <p>Correct Answers: {correctAnswers}</p>
        <div className="overall_ship">
          <button
            onClick={() => {
              setQuizResults([]);
              setCurrentQuestionIndex(0);
              setIsQuizCompleted(false);
              showFinalResultsRef.current = false;
              setHasCompletedQuiz(false);
              setShowImageSlider(false);
              setShowQuizSection(true);
              const quizCompletedRef = doc(
                firestore,
                "users",
                currentUserUid,
                "quizCompletion",
                `${courseId}_${chapterId}_${lessonId}`
              );
              setDoc(quizCompletedRef, { completed: false }, { merge: true });
            }}
            className="courseDetailsSectionQuizRestartButton"
          >
            Restart Quiz
          </button>
          <button
            onClick={() => {
              setIsQuizCompleted(false);
              showFinalResultsRef.current = false;
              setShowQuizSection(false);
            }}
            className="courseDetailsSectionQuizQuitButton"
          >
            Quit
          </button>
        </div>
      </>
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

  const capitalizeFirstLetter = (string) => {
    if (!string) return "";
    return string.charAt(0).toUpperCase() + string.slice(1);
  };

  const handleBackToSearch = () => {
    if (currentUserUid && startTime.current) {
      const endTime = new Date();
      const timeSpentSeconds = Math.round((endTime - startTime.current) / 1000);
      timeSpentRef.current += timeSpentSeconds;
      saveTrackingData(timeSpentSeconds);
      startTime.current = null;
      timeSpentRef.current = 0;
    }
    navigate(`/userDashboard`);
  };

  const isLastLesson = topicsList.length > 0 && topicsList.findIndex((topic) => topic.id === lessonId) === topicsList.length - 1;

  return (
    <div className="deviceLibraryDetailedMain" ref={componentRef}>
      {loading && <LoaderMain />}
      <div className="deviceLibraryDetailed" ref={contentRef}>
        {search && (
          <button
            className="backtoSearchButton"
            onClick={() => handleBackToSearch()}
          >
            Back to Search
          </button>
        )}
        <div className="deviceLibraryDetailedHeading">
          <p>
            {topicData.topicTitle ||
              (isDeviceRoute
                ? capitalizeFirstLetter(deviceTopic)
                : "Unlock Expertise through 22 specialized BME courses")}{" "}
            <span>!</span>
          </p>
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
              onClick={() =>
                setShowActionMenu((prev) => {
                  if (prev) setShowVoiceList(false);
                  return !prev;
                })
              }
              title="Text options"
              className="text-selection-trigger"
            >
              ...
            </button>
            {showActionMenu && (
              <div className="text-selection-menu">
                {!showVoiceList ? (
                  <>
                    <h4 className="text-selection-title">Choose Action</h4>
                    <button
                      className="text-selection-action"
                      onClick={handleAskAssistant}
                    >
                      Ask BMEssentia Assistant
                    </button>
                    <button
                      className="text-selection-action"
                      onClick={handlePlaySelectedText}
                    >
                      Play Selected Text
                    </button>
                  </>
                ) : (
                  <>
                    <h4 className="text-selection-title">Select Voice</h4>
                    {voices.length > 0 ? (
                      voices.map((voice) => (
                        <button
                          key={voice.voiceURI}
                          className="text-selection-action"
                          onClick={() => {
                            setSelectedVoice(voice);
                            convertTextToSpeech(
                              selectedText,
                              "selection",
                              voice.voiceURI
                            );
                            setShowActionMenu(false);
                            setShowVoiceList(false);
                          }}
                        >
                          {voice.name} ({voice.lang})
                        </button>
                      ))
                    ) : (
                      <p className="text-selection-no-voices">
                        No voices available
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {showTopNextPage && (
          <NextPageComp nextTopicId={nextTopic?.topic} topButton="true" />
        )}

        <div
          className={`deviceLibraryDetailedDesc courseDetailsDesc ${
            currentLessonPage % 2 === 0 ? "rowReverse" : ""
          }`}
        >
          {textContents.length > 0 && showQuizSection && !isDeviceRoute ? (
            <div
              className={
                quizQuestions.length > 0 &&
                !hasCompletedQuiz &&
                !isQuizCompleted &&
                showQuizSection
                  ? "textAreaHtml"
                  : ""
              }
            >
              {parse(replaceColors(textContents[0]?.htmlContent))}
              
            </div>
          ) : (
            <></>
          )}

          <div
            className="courseDetailsSectionQuiz"
            style={{
              display: showQuizSection && !isDeviceRoute ? "block" : "none",
            }}
          >
            {quizQuestions.length > 0 &&
            currentQuestion &&
            !isQuizCompleted &&
            !hasCompletedQuiz &&
            !isDeviceRoute ? (
              <>
                <div className="courseDetailsSectionQuizHeading">
                  <p>Pop Quiz</p>
                </div>
                <div className="courseDetailsSectionQuizQuestion">
                  <p>{currentQuestion.question}</p>
                </div>
                <div className="courseDetailsSectionQuizOptions">
                  {currentQuestion.options.map((option, index) => (
                    <div
                      key={index}
                      className={`courseDetailsSectionQuizOptionsBox ${
                        selectedAnswer === option
                          ? isCorrect
                            ? "correct"
                            : "incorrect"
                          : showResult &&
                            option === currentQuestion.correctAnswer
                          ? "correct"
                          : ""
                      }`}
                      onClick={() => handleAnswerClick(option)}
                    >
                      <div className="courseDetailsSectionQuizOptionsBoxCheck">
                        {showResult && selectedAnswer === option && (
                          <svg
                            className="courseDetailsSectionQuizOptionsBoxCheckSVG"
                            width="9"
                            height="9"
                            viewBox="0 0 8 9"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            {isCorrect ? (
                              <path
                                d="M1 4.5L3 6.5L7 1.5"
                                stroke="#00FF00"
                                strokeWidth="1.89602"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            ) : (
                              <path
                                d="M6.71953 7.265L1.18945 1.73492M6.71953 1.73492L1.18945 7.265"
                                stroke="#FF3838"
                                strokeWidth="1.89602"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            )}
                          </svg>
                        )}
                        {showResult &&
                          !isCorrect &&
                          option === currentQuestion.correctAnswer && (
                            <svg
                              className="courseDetailsSectionQuizOptionsBoxCheckSVG"
                              width="9"
                              height="9"
                              viewBox="0 0 8 9"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M1 4.5L3 6.5L7 1.5"
                                stroke="#00FF00"
                                strokeWidth="1.89602"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                      </div>
                      <div className="courseDetailsSectionQuizOptionsBoxText">
                        {option}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
            <div className="courseDetailsSectionQuizResults">
              {isQuizCompleted && renderFinalResults()}
            </div>
          </div>
          {showImageSlider && imageContents.length > 0 && (
            <ImageSlider images={imageContents.map((content) => content.image)} />
          )}
        </div>
        {renderContentSections()}
        {!showTopNextPage && (
          <NextPageComp nextTopicId={nextTopic?.topic} topButton="false" />
        )}
        {!isDeviceRoute && (
          <NextPageComp2
            totalPages={totalLessonPages}
            currentPage={currentLessonPage}
            onPageChange={handleLessonPageChange}
            onLessonComplete={handleNextLesson}
            isLastLesson={isLastLesson}
            nextChapterName={nextChapterName}
            quizQuestions={quizQuestions}
          />
        )}
      </div>
    </div>
  );
}
