import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import CourseDetailSectionHead from "../../Components/CourseSectionPage/courseDetailPage/courseDetailHead/courseDetailHead";
import CourseDetailsSection from "../../Components/CourseSectionPage/courseDetailPage/courseDetailsSection/courseDetailsSection";
import CourseDetailsTabBar from "../../Components/CourseSectionPage/courseDetailPage/courseDetailsTabBar/courseDetailsTabBar";
import Footer from "../../Components/footer/footer";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import CourseDetailsDesignB from "../../Components/CourseSectionPage/courseDetailPage2/courseDetailDesingB";
import CourseDetailPageDesignC from "../../Components/CourseSectionPage/courseDetailPage3/courseDetailPageDesignC/courseDetailPageDesignC";
import { useEffect, useState, useCallback, useRef } from "react";
import CourseNotebook from "../../customComponents/draggableNotebook/draggableNotebook";
import { firestore } from "../../firebase";
import { arrayUnion, doc, getDoc, serverTimestamp, setDoc, runTransaction } from "firebase/firestore";
import ImageDialog from "../../customComponents/imageDilog/imageDilog";
import CourseDetailsSliderA from "../../Components/CourseSectionPage/courseDetailPage/courseDetailSliderA/courseDetailsSliderA";
import ToggleSwitch from "../../customComponents/toggleSwitch/toggleSwitch";
import DevicePresentation from "../../Components/deviceLibrarySection/devicePresentation/devicePresentation";
import { LuPencil } from "react-icons/lu";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { showFloatingPoints } from "../../customComponents/XP-ProgressBar/FloatingPoints";
import {
  getFirstUnlockedDeviceImageIndex,
  getTasteCourseEntryImageIndex,
  isDeviceTasteSessionActive,
  isInTasteMode,
  isTasteDeviceImageUnlocked,
  recordTasteDeviceImageOpen,
  recordTasteCourseImageOpen,
} from "../../utils/tasteSystem";
import "../../Components/TasteLock/tasteLock.css";
import { TasteLockBadge } from "../../Components/TasteLock/TasteLockBadge";

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

export default function CourseDetailPageMain() {
  const { design, device, deviceId, deviceTopic, courseId, chapterId, basicCourse } =
    useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sliderImages, setSliderImages] = useState([]);
  const [thumbnailImages, setThumbnailImages] = useState([]);
  const [courseImagesMeta, setCourseImagesMeta] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [dialogImage, setDialogImage] = useState(null);
  const [dialogTasteImageIndex, setDialogTasteImageIndex] = useState(null);
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const navigate = useNavigate();
  const [chapterName, setChapterName] = useState("");
  const imagesRef = useRef({ sliderImages, thumbnailImages });
  const isExpertiseCourse = basicCourse === "basicCourse";
  const userId = localStorage.getItem('uid');
  const hasRunThisSession = useRef(false);
  const tasteAutoImageOpenedRef = useRef(false);
  const [isMoving, setIsMoving] = useState(false);
  const timerRef = useRef(null);
  const secondsRef = useRef(0);
  const counterIntervalRef = useRef(null);
  const lastActiveTimeRef = useRef(Date.now());
  const activeSecondsRef = useRef(0);
  const hasAwardedTodayRef = useRef(new Set()); // Track awarded content IDs today
  const studyIntervalRef = useRef(null);

  // Determine current content ID (device or course chapter)
  const isDeviceRoute = !!device;
  const currentContentId = device && deviceId
    ? deviceId
    : (courseId && chapterId ? `${courseId}_${chapterId}` : null);
  useEffect(() => {
    if (!userId || !currentContentId) return;

    let idleTimeout = null;
    let isActive = true;

    const handleActivity = () => {
      lastActiveTimeRef.current = Date.now();
      if (!isActive) {
        isActive = true;
      }
      if (idleTimeout) clearTimeout(idleTimeout);
      idleTimeout = setTimeout(() => {
        isActive = false;
      }, 40000); // 40 seconds idle = pause counting
    };

    // Count active seconds
    const studyTimer = setInterval(() => {
      if (isActive) {
        activeSecondsRef.current += 1;

        // Every 5 minutes (300 seconds) → try to award points
        if (activeSecondsRef.current > 0 && activeSecondsRef.current % 10 === 0) {
          awardStudyPoints();
        }
      }
    }, 1000);

    const awardStudyPoints = async () => {
      if (hasAwardedTodayRef.current.has(currentContentId)) return;

      const userDocRef = doc(firestore, "EssentiaPoints", userId);
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) return;

      const data = snap.data();
      const dailyEP = Number(data.dailyEP) || 0;
      const totalEP = Number(data.totalEP) || 0;
      const hiddenPoints = Number(data.hiddenPoints) || 0;
      const tier = data.tier || "bronze";

      const dailyActions = data.dailyActions || {};

      const idsKey = isDeviceRoute ? "open_device_ids" : "open_course_ids";
      const countKey = isDeviceRoute ? "open_device_count" : "open_course_count";
      const completeKey = isDeviceRoute ? "open_device" : "open_course";

      const openIds = dailyActions[idsKey] || [];
      const openCount = dailyActions[countKey] || 0;
      const openComplete = dailyActions[completeKey] || false;

      if (openIds.includes(currentContentId)) {
        hasAwardedTodayRef.current.add(currentContentId);
        return;
      }

      if (openComplete) {
        console.log(`${completeKey} = true → No more study points today`);
        return;
      }

      const basePointsRef = doc(firestore, "EPPoints", userId);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(
        isDeviceRoute ? (basePointsData?.openDevice ?? basePointsData?.openCourse) : basePointsData?.openCourse
      ) || 10;

      const capReached = dailyEP >= 200;

      let pointsToDaily = 0;
      let pointsToTotal = 0;

      if (!capReached) {
        pointsToDaily = Math.min(basePoints, 200 - dailyEP);
        pointsToTotal = pointsToDaily;
      }

      const newDailyEP = dailyEP + pointsToDaily;
      const newTotalEP = totalEP + pointsToTotal;
      const newHiddenPoints = hiddenPoints + basePoints;

      const newOpenIds = [...openIds, currentContentId];
      const newCount = openCount + 1;
      const isNowComplete = newCount >= 2;

      let newTier = tier;
      if (newTotalEP >= 10000) newTier = "platinum";
      else if (newTotalEP >= 4000) newTier = "gold";
      else if (newTotalEP >= 1500) newTier = "silver";

      const historyTitle = isDeviceRoute ? "Studied a Device" : "Studied a Course";
      const historySubtitle = isDeviceRoute ? "You Studied a Device" : "You Studied a Course";

      await setDoc(userDocRef, {
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        hiddenPoints: newHiddenPoints,
        tier: newTier,
        dailyActions: {
          ...dailyActions,
          [idsKey]: newOpenIds,
          [countKey]: newCount,
          [completeKey]: isNowComplete,
        },
        lastUpdated: serverTimestamp(),
        streakHistory: arrayUnion({
          ep: pointsToDaily,
          subtitle: historySubtitle,
          timestamp: new Date(),
          title: historyTitle,
          type: "ep_earned"
        })
      }, { merge: true });

      hasAwardedTodayRef.current.add(currentContentId);

      if (capReached) {
        console.log(`+${basePoints} Study Points earned (hidden only - cap reached) → ${newCount}/2 ${isDeviceRoute ? "devices" : "courses"} studied today`);
      } else {
        console.log(`+${pointsToDaily} Study Points! (${currentContentId}) → ${newCount}/2 ${isDeviceRoute ? "devices" : "courses"} studied today`);
      }

      if (isNowComplete) {
        console.log(`Max ${isDeviceRoute ? "device" : "course"} study rewards reached today (2 contents)`);
      }
    };

    // Activity listeners
    const events = ["mousemove", "keydown", "scroll", "click", "touchstart"];
    events.forEach(ev => window.addEventListener(ev, handleActivity));

    handleActivity(); // initial trigger

    return () => {
      events.forEach(ev => window.removeEventListener(ev, handleActivity));
      if (idleTimeout) clearTimeout(idleTimeout);
      clearInterval(studyTimer);
    };
  }, [userId, currentContentId, isDeviceRoute]);

  useEffect(() => {
    const handleMouseMove = () => {
      console.log("Mouse moving");

      setIsMoving(true);

      // Reset counter when moving starts
      secondsRef.current = 0;
      if (counterIntervalRef.current) {
        clearInterval(counterIntervalRef.current);
        counterIntervalRef.current = null;
      }

      // Reset the "stop" timeout
      if (timerRef.current) clearTimeout(timerRef.current);

      timerRef.current = setTimeout(() => {
        setIsMoving(false);

        console.log("Mouse stopped");

        // Start counting seconds after stop
        counterIntervalRef.current = setInterval(() => {
          secondsRef.current += 1;
          console.log("Idle seconds:", secondsRef.current);
        }, 1000);
      }, 300); // if no movement for 300ms → considered stopped
    };

    window.addEventListener("mousemove", handleMouseMove);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      clearTimeout(timerRef.current);
      clearInterval(counterIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (!userId || !device || !deviceId) return;

    // Prevent running multiple times in the same session
    if (hasRunThisSession.current) return;

    let isMounted = true;
    let timer = null;

    const checkAndAwardDeviceOfTheDay = async () => {
      try {
        // Step 1: Get the current "Device of the Day" from Firestore
        const deviceOfTheDayRef = doc(firestore, "deviceOftheDay", "current");
        const docSnap = await getDoc(deviceOfTheDayRef);

        if (!docSnap.exists()) {
          console.log("No Device of the Day set today");
          return;
        }

        const todayDeviceId = docSnap.data()?.deviceId;

        // Step 2: Only proceed if the current device matches today's featured device
        if (todayDeviceId !== deviceId) {
          console.log("This device is not the Device of the Day");
          return;
        }

        console.log("This IS the Device of the Day! Waiting 10 seconds...");

        // Step 3: Wait 10 seconds (user must stay on page)
        timer = setTimeout(async () => {
          if (!isMounted) return;

          try {
            await runTransaction(firestore, async (transaction) => {
              const userDocRef = doc(firestore, "EssentiaPoints", userId);
              const pointsSnap = await transaction.get(userDocRef);
              
              if (!pointsSnap.exists()) {
                console.log("User EssentiaPoints document does not exist");
                return;
              }

              const data = pointsSnap.data();
              const accum = Number(data?.dailyActions?.deviceOftheDay_accum) || 0;
              const alreadyCompleted = data?.dailyActions?.deviceOftheDay === true;

              // Already claimed today? (prevent duplicate claims)
              if (alreadyCompleted || accum >= 1) {
                console.log("Device of the Day already claimed today");
                return;
              }

              const dailyEP = Number(data?.dailyEP) || 0;
              const totalEP = Number(data?.totalEP) || 0;
              const hiddenPoints = Number(data?.hiddenPoints) || 0;
              const tier = data?.tier || "bronze";

              const basePointsRef = doc(firestore, "EPPoints", userId);
              const basePointsSnap = await transaction.get(basePointsRef);
              const basePointsData = basePointsSnap.data() || {};
              const basePoints = Number(basePointsData?.DeviceOfTheDay) || 10;

              const newAccum = accum + 1;
              const isNowComplete = newAccum >= 1; // Will be true

              // Determine if cap is reached *before* adding
              const capReached = dailyEP >= 200;

              let pointsToAddToDaily = 0;
              let pointsToAddToTotal = 0;

              if (capReached) {
                // Cap reached: mark completion, but no visible points
                console.log("Daily cap reached - marking completion but adding points to hiddenPoints only");
              } else {
                // Normal case: add as many as possible to daily/total
                pointsToAddToDaily = Math.min(basePoints, 200 - dailyEP);
                pointsToAddToTotal = pointsToAddToDaily; // Same amount to total
              }

              const newDailyEP = dailyEP + pointsToAddToDaily;
              const newTotalEP = totalEP + pointsToAddToTotal;
              const newHiddenPoints = hiddenPoints + basePoints; // Always add full earned points here

              let newTier = tier;
              if (newTotalEP >= 10000) newTier = "platinum";
              else if (newTotalEP >= 4000) newTier = "gold";
              else if (newTotalEP >= 1500) newTier = "silver";

              // Update Firestore using transaction
              transaction.update(userDocRef, {
                "dailyActions.deviceOftheDay_accum": newAccum,
                "dailyActions.deviceOftheDay": isNowComplete,
                dailyEP: newDailyEP,
                totalEP: newTotalEP,
                hiddenPoints: newHiddenPoints,
                tier: newTier,
                lastUpdated: serverTimestamp(),
                streakHistory: arrayUnion({
                  ep: pointsToAddToDaily > 0 ? pointsToAddToDaily : basePoints,
                  subtitle: "You Studied the Device of the Day",
                  timestamp: new Date(),
                  title: "Studied Device of the Day",
                  type: "ep_earned"
                })
              });

              // Show floating points only if visible points were added (outside transaction)
              if (pointsToAddToDaily > 0) {
                setTimeout(() => {
                  showFloatingPoints(pointsToAddToDaily);
                }, 100);
              }

              console.log(`Device of the Day processed! Visible +${pointsToAddToDaily} EP, Hidden +${basePoints} EP`);
            });
          } catch (error) {
            console.error("Error awarding Device of the Day points:", error);
          }
        }, 10000); // Changed to 10 seconds (10000 ms)

      } catch (error) {
        console.error("Error in Device of the Day logic:", error);
      }
    };

    checkAndAwardDeviceOfTheDay();

    // Cleanup: cancel timer if user leaves early
    return () => {
      isMounted = false;
      if (timer) clearTimeout(timer);
      hasRunThisSession.current = false; // Allow retry if needed on remount
    };
  }, [userId, device, deviceId]); // Re-run if user or device changes


  // Check authentication status
  useEffect(() => {
    const auth = getAuth();
    onAuthStateChanged(auth, (user) => {
      if (!user) {
        console.warn("User not authenticated, image access may be restricted");
      }
    });
  }, []);

  // Scroll to top when the page is opened or params change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [design, device, deviceId, deviceTopic, courseId, chapterId]);

  // Log params for debugging
  useEffect(() => {
    console.log("Params:", {
      design,
      device,
      deviceId,
      deviceTopic,
      courseId,
      chapterId,
      basicCourse,
    });
  }, [design, device, deviceId, deviceTopic, courseId, chapterId, basicCourse]);

  // Fetch images based on device or chapter
  useEffect(() => {
    const fetchImages = async () => {
      setLoading(true);
      try {
        if (device && deviceId) {
          console.log("Fetching device images for deviceId:", deviceId);
          const docRef = doc(firestore, "products", deviceId);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const data = docSnap.data();
            console.log("Firestore product data:", data);
            const productImages = data.productImageUrls || [];
            if (productImages.length === 0) {
              console.warn(`No productImageUrls found for deviceId: ${deviceId}`);
            }
            const newSliderImages = productImages
              .filter((item) => item && typeof item.url === "string" && item.url)
              .map((item) => item.url);
            const newThumbnailImages = productImages
              .filter((item) => item && typeof item.thumbnailUrl === "string" && item.thumbnailUrl)
              .map((item) => item.thumbnailUrl);
            setCourseImagesMeta([]);
            if (
              JSON.stringify(newSliderImages) !== JSON.stringify(imagesRef.current.sliderImages) ||
              JSON.stringify(newThumbnailImages) !== JSON.stringify(imagesRef.current.thumbnailImages)
            ) {
              setSliderImages(newSliderImages);
              setThumbnailImages(newThumbnailImages);
              console.log("Fetched slider images:", newSliderImages);
              console.log("Fetched thumbnail images:", newThumbnailImages);
            }
          } else {
            console.error(`No document found for deviceId: ${deviceId}`);
            setSliderImages([]);
            setThumbnailImages([]);
            setCourseImagesMeta([]);
          }
        } else if (courseId && chapterId) {
          console.log("Fetching course images for courseId:", courseId, "chapterId:", chapterId);
          const collectionName = isExpertiseCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
          const chapterRef = doc(firestore, collectionName, courseId, "chapters", chapterId);
          const chapterSnap = await getDoc(chapterRef);

          if (chapterSnap.exists()) {
            const topicImages = chapterSnap.data().topicImages || [];
            console.log("Fetched chapter images:", topicImages);
            const newSliderImages = topicImages
              .filter((item) => item && typeof item.image === "string" && item.image)
              .map((item) => item.image);
            const newThumbnailImages = topicImages
              .filter((item) => item && typeof item.thumbnail === "string" && item.thumbnail)
              .map((item) => item.thumbnail);
            setCourseImagesMeta(
              topicImages.filter(
                (item) => item && typeof item.image === "string" && item.image,
              ),
            );
            if (
              JSON.stringify(newSliderImages) !== JSON.stringify(imagesRef.current.sliderImages) ||
              JSON.stringify(newThumbnailImages) !== JSON.stringify(imagesRef.current.thumbnailImages)
            ) {
              setSliderImages(newSliderImages);
              setThumbnailImages(newThumbnailImages);
              console.log("Fetched slider images:", newSliderImages);
              console.log("Fetched thumbnail images:", newThumbnailImages);
            }
          } else {
            console.error("No such chapter document!");
            setSliderImages([]);
            setThumbnailImages([]);
            setCourseImagesMeta([]);
          }
        } else {
          console.error("Missing courseId or chapterId for course fetch");
          setSliderImages([]);
          setThumbnailImages([]);
          setCourseImagesMeta([]);
        }
      } catch (error) {
        console.error("Error fetching images:", error);
        setSliderImages([]);
        setThumbnailImages([]);
        setCourseImagesMeta([]);
      } finally {
        setLoading(false);
      }
    };

    fetchImages();
  }, [device, deviceId, courseId, chapterId, basicCourse, isExpertiseCourse]);

  // Log images state for debugging
  useEffect(() => {
    imagesRef.current = { sliderImages, thumbnailImages };
    console.log("Images state:", { sliderImages, thumbnailImages });
  }, [sliderImages, thumbnailImages]);

  // Fetch chapter or product name
  useEffect(() => {
    const fetchChapterName = async () => {
      try {
        if (device && deviceId) {
          const productDocRef = doc(firestore, `products/${deviceId}`);
          const productDoc = await getDoc(productDocRef);

          if (productDoc.exists()) {
            const productData = productDoc.data();
            setChapterName(productData.productName || "Untitled Product");
          } else {
            console.error("Product document not found!");
            setChapterName("Untitled Product");
          }
        } else if (chapterId && courseId) {
          const collectionName = isExpertiseCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
          const chapterDocRef = doc(firestore, `${collectionName}/${courseId}/chapters/${chapterId}`);
          const chapterDoc = await getDoc(chapterDocRef);
          console.log(`Check`, { collectionName, courseId, chapterId });

          if (chapterDoc.exists()) {
            const chapterData = chapterDoc.data();
            setChapterName(chapterData.title || "Untitled Chapter");
          } else {
            console.error("Chapter document not found!");
            setChapterName("Untitled Chapter");
          }
        } else {
          console.error("Required parameters missing!");
          setChapterName("Untitled Chapter");
        }
      } catch (error) {
        console.error("Error fetching chapter name:", error);
        setChapterName("Untitled Chapter");
      }
    };

    fetchChapterName();
  }, [courseId, chapterId, device, deviceId, isExpertiseCourse]);

  // Scroll handler
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Handle image click to open dialog
  const handleImageClick = useCallback((src) => {
    let tasteIdx = null;
    if (device && isDeviceTasteSessionActive()) {
      const idx = sliderImages.findIndex((u) => u === src);
      if (
        idx >= 0 &&
        !isTasteDeviceImageUnlocked(idx, sliderImages.length)
      ) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
      if (idx >= 0) {
        recordTasteDeviceImageOpen(idx);
        tasteIdx = idx;
      }
    } else if (
      !device &&
      (searchParams.get("taste") === "course" || isInTasteMode("course"))
    ) {
      const idx = sliderImages.findIndex((u) => u === src);
      if (idx >= 0) {
        recordTasteCourseImageOpen(idx);
        tasteIdx = idx;
      }
    }
    setDialogTasteImageIndex(tasteIdx);
    setDialogImage(src);
  }, [device, sliderImages, searchParams]);

  const handleCloseDialog = () => {
    setDialogImage(null);
    setDialogTasteImageIndex(null);
  };

  // Taste entry: auto-open first unlocked illustration
  useEffect(() => {
    const shouldOpen = searchParams.get("openImage") === "1";
    const tasteParam = searchParams.get("taste");
    const inTaste =
      tasteParam === "device" ||
      tasteParam === "course" ||
      isInTasteMode(tasteParam || undefined);

    if (!shouldOpen || !inTaste || tasteAutoImageOpenedRef.current) return;
    if (loading) return;
    if (!sliderImages.length) return;

    let openIdx = 0;
    if (tasteParam === "device" || isInTasteMode("device")) {
      openIdx = getFirstUnlockedDeviceImageIndex(sliderImages.length);
      recordTasteDeviceImageOpen(openIdx);
    } else if (tasteParam === "course" || isInTasteMode("course")) {
      const meta = courseImagesMeta.length ? courseImagesMeta : sliderImages;
      const hasAnyDescription = meta.some((img) => {
        if (!img || typeof img === "string") return false;
        return !!(img.description || img.title || img.name || img.caption);
      });
      if (!hasAnyDescription) return;
      openIdx = getTasteCourseEntryImageIndex(sliderImages.length, meta);
      recordTasteCourseImageOpen(openIdx);
    } else {
      return;
    }

    tasteAutoImageOpenedRef.current = true;
    setDialogTasteImageIndex(openIdx);
    setDialogImage(sliderImages[openIdx] || sliderImages[0]);

    const next = new URLSearchParams(searchParams);
    next.delete("openImage");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, loading, sliderImages, courseImagesMeta]);

  // Handle toggle switch change
  const handleTogglePresentation = (isChecked) => {
    if (device && isDeviceTasteSessionActive()) {
      window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
      return;
    }
    setIsPresentationMode(isChecked);
  };

  const handleQuizMeClick = () => {
    if (device && isDeviceTasteSessionActive()) {
      window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
      return;
    }
    navigate(`/quiz/${deviceId}/${chapterName}/device`);
  };

  const deviceTasteLocked = !!device && isDeviceTasteSessionActive();

  return (
    <>
      <div className="navbarMain">
        <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
              </div>
            </div>
          </div>
        </div>
      </div>
      <CourseDetailSectionHead />
      {device && (
        <div className="toggleBoxMain">
          <div className="toggleBoxParent">
            <div className="toggleBoxParent_min" style={{ marginTop: "3rem" }}>
              <button
                onClick={() => handleQuizMeClick()}
                className={`quizMeButton${deviceTasteLocked ? " taste-locked-dull" : ""}`}
                style={{
                  cursor: deviceTasteLocked ? "not-allowed" : "pointer",
                  position: "relative",
                }}
              >
                {deviceTasteLocked && <TasteLockBadge label="Locked" />}
                Quiz Me
                <LuPencil
                  style={{ color: "var(--secondColor)", fontSize: "20px" }}
                />
              </button>
              <div
                className={`toggleBox${deviceTasteLocked ? " taste-locked-dull" : ""}`}
                style={{
                  cursor: deviceTasteLocked ? "not-allowed" : undefined,
                  position: "relative",
                 
                }}
                onClick={
                  deviceTasteLocked
                    ? (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        window.dispatchEvent(
                          new CustomEvent("bme-taste-locked-tap"),
                        );
                      }
                    : undefined
                }
              >
                {deviceTasteLocked && <TasteLockBadge label="Locked" />}
                <p>Switch to Presentation Mode</p>
                <ToggleSwitch
                  onToggle={handleTogglePresentation}
                  disabled={deviceTasteLocked}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {isPresentationMode && device && deviceId && !deviceTasteLocked ? (
        <DevicePresentation />
      ) : design === "a" ? (
        <div className="courseDetailsDesignA">
          <ImageDialog
            open={!!dialogImage}
            imageSrc={dialogImage}
            tasteImageIndex={dialogTasteImageIndex}
            tasteKind={
              device || searchParams.get("taste") === "device"
                ? "device"
                : searchParams.get("taste") === "course" || isInTasteMode("course")
                  ? "course"
                  : null
            }
            onClose={handleCloseDialog}
          />
          <CourseDetailsSliderA
            sliderImages={sliderImages}
            thumbnailImages={thumbnailImages}
            loading={loading}
            onImageClick={handleImageClick}
            tasteLockImages={!!device && isDeviceTasteSessionActive()}
          />
          <CourseDetailsTabBar />
          <CourseDetailsSection />
        </div>
      ) : design === "b" ? (
        <div className="courseDetailsDesignBForNavbar">
          <CourseDetailsTabBar />
          <CourseDetailsDesignB />
        </div>
      ) : design === "c" ? (
        <div>
          <CourseDetailPageDesignC />
        </div>
      ) : (
        <div className="error-message">
          Invalid design type specified. Please use 'a', 'b', or 'c'.
        </div>
      )}

      <CourseNotebook courseId={device ? deviceId : courseId} />
      {/* <Footer /> */}
    </>
  );
}
