import React, { useEffect, useRef, useState, useCallback, memo, useMemo } from "react";
import "./nextPage.css";
import ConfettiExplosion from "react-confetti-explosion";
import completed from "../../assets/checked.png";
import certificateTemplate from "../../assets/BMECertificate.png";
import gsap from "gsap";
import { doc, getDoc, updateDoc, arrayUnion, setDoc, collection, getDocs, query, where, addDoc, serverTimestamp, runTransaction } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { firestore, storage } from "../../firebase";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { orderBy } from "firebase/firestore";
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, CircularProgress } from '@mui/material';
import { debounce } from 'lodash';
import jsPDF from 'jspdf';
import toast, { Toaster } from "react-hot-toast";
import LoaderMain from "../loader/loader";
import { isInTasteMode } from "../../utils/tasteSystem";

const CourseDetailsTabBar = React.lazy(() => import('../../Components/CourseSectionPage/courseDetailPage/courseDetailsTabBar/courseDetailsTabBar'));

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

const NextPageComp2 = memo(({
  totalPages = 1,
  currentPage = 1,
  onPageChange,
  onLessonComplete,
  isLastLesson,
  nextChapterName,
}) => {
  const [pageNumber, setPageNumber] = useState(currentPage);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState('');
  const [incompleteLessons, setIncompleteLessons] = useState([]);
  const [isExploding, setIsExploding] = useState(false);
  const [isCourseComplete, setIsCourseComplete] = useState(false);
  const [hasCertificateApplication, setHasCertificateApplication] = useState(false);
  const [showCertificateDialog, setShowCertificateDialog] = useState(false);
  const [certificateImage, setCertificateImage] = useState(null);
  const [certificateError, setCertificateError] = useState(null);
  const [userName, setUserName] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [allQuizzesPassed, setAllQuizzesPassed] = useState(true);
  const { courseId, chapterId, lessonId, basicCourse, design } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userId = localStorage.getItem("uid");
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const progressCache = useRef({}); // Cache for progress data
  const initialDataFetched = useRef(false); // Flag to prevent redundant fetches
  const hasProcessedChapterReward = useRef(new Set());
  const hasProcessedMilestone = useRef(new Set());

  const showToast = useCallback(
    (message, type = 'info') => {
      toast[type](message, {
        position: "top-right",
        autoClose: 2000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    },
    []
  );



  useEffect(() => {
    if (!userId || !chapterId || dialogType !== 'chapter') return;

    const chapterKey = `${courseId}_${chapterId}`;

    // Prevent double reward in same session
    if (hasProcessedChapterReward.current.has(chapterKey)) return;

    hasProcessedChapterReward.current.add(chapterKey);

    (async () => {
      const pointsRef = doc(firestore, "EssentiaPoints", userId);

      try {
        const snap = await getDoc(pointsRef);
        if (!snap.exists()) return;

        const data = snap.data();
        const dailyEP = Number(data?.dailyEP) || 0;
        const totalEP = Number(data?.totalEP) || 0;
        const hiddenPoints = Number(data?.hiddenPoints) || 0;
        const tier = data?.tier || "bronze";

        const dailyActions = data?.dailyActions || {};
        const completedChapters = dailyActions.chapter_complete_Ids || [];
        const count = Number(dailyActions.chapter_complete_count) || 0;
        const isCapped = dailyActions.chapter_complete === true;

        // Already got this chapter or reached daily cap?
        if (completedChapters.includes(chapterKey) || isCapped || count >= 2) {
          console.log("Chapter reward skipped: already claimed or daily limit reached");
          return;
        }

        const basePointsRef = doc(firestore, "EPPoints", userId);
        const basePointsSnap = await getDoc(basePointsRef);
        const basePointsData = basePointsSnap.data();
        const basePoints = Number(basePointsData?.ChapterComplete) || 10;

        // const basePoints = 15;
        const capReached = dailyEP >= 200;

        let pointsToVisible = 0;
        if (!capReached) {
          pointsToVisible = Math.min(basePoints, 200 - dailyEP);
        }

        const newDailyEP = dailyEP + pointsToVisible;
        const newTotalEP = totalEP + pointsToVisible;
        const newHiddenPoints = hiddenPoints + basePoints; // Always +15
        const newCount = count + 1;
        const isNowCapped = newCount >= 2;

        let newTier = tier;
        if (newTotalEP >= 10000) newTier = "platinum";
        else if (newTotalEP >= 4000) newTier = "gold";
        else if (newTotalEP >= 1500) newTier = "silver";

        // Always update progress (even if cap reached)
        await setDoc(pointsRef, {
          dailyActions: {
            ...(dailyActions),
            chapter_complete_count: newCount,
            chapter_complete_Ids: [...completedChapters, chapterKey],
            chapter_complete: isNowCapped, // true after 2
          },
          dailyEP: newDailyEP,
          totalEP: newTotalEP,
          hiddenPoints: newHiddenPoints,     // Always +15
          tier: newTier,
          lastUpdated: serverTimestamp(),
          streakHistory: arrayUnion(
            {
              ep: basePoints,
              subtitle: "You completed a chapter",
              timestamp: new Date(),
              title: "Completed a Chapter",
              type: "ep_earned"
            }
          )
        }, { merge: true });

        if (capReached) {
          console.log(`+15 EP earned (hidden only - cap reached)! Chapter completed (${newCount}/2)`);
          toast.success(`Chapter completed! (${newCount}/2)`); // Still encourage the user
        } else {
          console.log(`+${pointsToVisible} EP awarded! Chapter completed (${newCount}/2)`);
          toast.success(`+${pointsToVisible} EP! Chapter completed! (${newCount}/2)`);
        }

      } catch (err) {
        console.error("Chapter completion reward error:", err);
        hasProcessedChapterReward.current.delete(chapterKey); // Allow retry
      }
    })();
  }, [dialogType, chapterId, courseId, userId]);

  useEffect(() => {
    const fetchInitialData = async () => {
      if (!userId || !courseId || initialDataFetched.current) {
        console.error('Missing user ID, course ID, or data already fetched', { userId, courseId });
        if (!initialDataFetched.current) ;
        return;
      }

      try {
        setIsLoading(true);
        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
        const userDocRef = doc(firestore, "users", userId);
        const courseDocRef = doc(firestore, collectionName, courseId);
        const [userDoc, courseDoc] = await Promise.all([
          getDoc(userDocRef),
          getDoc(courseDocRef),
        ]);

        if (userDoc.exists()) {
          setUserName(userDoc.data().name || 'Unknown');
        } else {
          setUserName('Unknown');
          showToast('User not found', 'warning');
        }

        if (courseDoc.exists()) {
          setCourseTitle(courseDoc.data().title || 'Unknown Course');
        } else {
          setCourseTitle('Unknown Course');
          showToast('Course not found', 'error');
        }

        initialDataFetched.current = true;
      } catch (error) {
        console.error('Error fetching initial data:', error);
        showToast('Failed to load data', 'error');
      } finally {
        setIsLoading(false);
      }
    };

    fetchInitialData();
  }, [userId, courseId, basicCourse, showToast]);

  const getIncompleteLessons = useCallback(async () => {
    if (!courseId || !userId || !chapterId) {
      return [];
    }

    try {
      const isBasicCourse = basicCourse === "basicCourse";
      const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
      const userDocRef = doc(firestore, "users", userId);
      const userDoc = await getDoc(userDocRef);

      if (!userDoc.exists()) {
        return [];
      }

      const userData = userDoc.data();
      const completedTopics = userData.completedTopics || [];
      const chapterDocRef = doc(firestore, `${collectionName}/${courseId}/chapters`, chapterId);
      const chapterDoc = await getDoc(chapterDocRef);

      if (!chapterDoc.exists()) {
        console.error('Chapter not found', { chapterId });
        showToast('Chapter not found', 'error');
        return [];
      }

      const chapterName = chapterDoc.data().title || `Chapter ${chapterId}`;
      const chapterNo = chapterDoc.data().chapterNo || 0;
      const lessonsSnapshot = await getDocs(
        query(collection(firestore, `${collectionName}/${courseId}/chapters/${chapterId}/chapterTopics`), orderBy("topicNumb"))
      );

      const incompleteLessons = [];

      lessonsSnapshot.docs.forEach((lessonDoc) => {
        const isLessonCompleted = completedTopics.some(
          (entry) =>
            entry.courseId === courseId &&
            entry.chapterId === chapterId &&
            entry.topicId === lessonDoc.id
        );

        if (!isLessonCompleted) {
          incompleteLessons.push({
            chapterId,
            chapterName,
            chapterNo,
            lessonId: lessonDoc.id,
            lessonName: lessonDoc.data().topicTitle || `Lesson ${lessonDoc.id}`,
          });
        }
      });

      // Sort by topic number if available
      incompleteLessons.sort((a, b) => a.lessonName.localeCompare(b.lessonName));

      return incompleteLessons;
    } catch (error) {
      console.error("Error fetching incomplete lessons:", error);
      showToast('Failed to fetch incomplete lessons', 'error');
      return [];
    }
  }, [courseId, userId, chapterId, basicCourse, showToast]);

  const checkProgressAndCertificate = useCallback(async (load = true, forceFetch = false) => {
    if (!courseId || !userId || !chapterId || !lessonId) {
      console.error("Missing required parameters", { courseId, userId, chapterId, lessonId });
      // showToast("Missing required parameters", 'error');
      return { isCourseComplete: false, isLastChapter: false, allLessonsCompleted: false, allQuizzesPassed: true };
    }

    const cacheKey = `${courseId}-${chapterId}-${lessonId}`;
    if (progressCache.current[cacheKey] && !forceFetch) {
      const { isCourseComplete, isLastChapter, allLessonsCompleted, allQuizzesPassed } = progressCache.current[cacheKey];
      setIsCourseComplete(isCourseComplete);
      setAllQuizzesPassed(allQuizzesPassed);
      return { isCourseComplete, isLastChapter, allLessonsCompleted, allQuizzesPassed };
    }

    if (load) setIsLoading(true);
    try {
      const isBasicCourse = basicCourse === "basicCourse";
      const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
      const userDocRef = doc(firestore, "users", userId);
      const certificateQuery = query(
        collection(firestore, "certificateApplications"),
        where("userId", "==", userId),
        where("courseId", "==", courseId)
      );

      const [userDoc, chaptersSnapshot, certificateSnapshot] = await Promise.all([
        getDoc(userDocRef),
        getDocs(query(collection(firestore, `${collectionName}/${courseId}/chapters`), orderBy("chapterNo"))),
        getDocs(certificateQuery),
      ]);

      setHasCertificateApplication(!certificateSnapshot.empty);

      if (!userDoc.exists()) {
        console.error("User document does not exist", { userId });
        showToast("User document does not exist", 'error');
        return { isCourseComplete: false, isLastChapter: false, allLessonsCompleted: false, allQuizzesPassed: true };
      }

      const userData = userDoc.data();
      const completedTopics = userData.completedTopics || [];
      const chapterIds = chaptersSnapshot.docs.map((doc) => doc.id);
      let allLessonsCompleted = true;
      let totalLessons = 0;
      const isLastChapter = chapterIds[chapterIds.length - 1] === chapterId;

      const lessonQueries = chapterIds.map((chapId) =>
        getDocs(query(collection(firestore, `${collectionName}/${courseId}/chapters/${chapId}/chapterTopics`), orderBy("topicNumb")))
      );
      const lessonsSnapshots = await Promise.all(lessonQueries);

      await Promise.all(
        chapterIds.map(async (chapId, index) => {
          const lessonsSnapshot = lessonsSnapshots[index];
          const lessonCount = lessonsSnapshot.size;
          totalLessons += lessonCount;

          lessonsSnapshot.docs.forEach((lessonDoc) => {
            const isLessonCompleted = completedTopics.some(
              (entry) =>
                entry.courseId === courseId &&
                entry.chapterId === chapId &&
                entry.topicId === lessonDoc.id
            );
            if (!isLessonCompleted) allLessonsCompleted = false;
          });
        })
      );

      let allQuizzesPassed = true;
      const quizResultsQueries = chapterIds.map((chapId) =>
        getDocs(query(collection(firestore, `quizResults/${userId}/courses/${courseId}/chapters/${chapId}/quizzes`), orderBy("timestamp", "desc")))
      );
      const quizResultsSnapshots = await Promise.all(quizResultsQueries);

      for (const quizResultsSnapshot of quizResultsSnapshots) {
        if (!quizResultsSnapshot.empty) {
          const latestQuizResult = quizResultsSnapshot.docs[0].data();
          const scorePercentage = (latestQuizResult.quiz_obtained_marks / latestQuizResult.quiz_total_marks) * 100;
          if (scorePercentage < 70) {
            allQuizzesPassed = false;
          }
        } else {
          allQuizzesPassed = false;
        }
      }

      const courseCompleted = allLessonsCompleted && isLastChapter && isLastLesson && pageNumber === totalPages;
      progressCache.current[cacheKey] = {
        isCourseComplete: courseCompleted,
        isLastChapter,
        allLessonsCompleted,
        allQuizzesPassed,
      };

      setIsCourseComplete(courseCompleted);
      setAllQuizzesPassed(allQuizzesPassed);

      return { isCourseComplete: courseCompleted, isLastChapter, allLessonsCompleted, allQuizzesPassed };
    } catch (error) {
      console.error("Error checking progress:", error);
      showToast('Failed to check course progress', 'error');
      return { isCourseComplete: false, isLastChapter: false, allLessonsCompleted: false, allQuizzesPassed: true };
    } finally {
      if (load) setIsLoading(false);
    }
  }, [courseId, userId, chapterId, lessonId, isLastLesson, pageNumber, basicCourse, showToast]);

  useEffect(() => {
    checkProgressAndCertificate(true);
  }, [courseId, chapterId, lessonId, checkProgressAndCertificate]);

  useEffect(() => {
    if (!userId || !courseId) return;

    const milestoneKey = courseId;

    // Prevent double processing (e.g., multiple renders)
    if (hasProcessedMilestone.current.has(milestoneKey)) return;
    hasProcessedMilestone.current.add(milestoneKey);

    (async () => {
      try {
        // Calculate progress outside transaction (read-only operations)
        const { allLessonsCompleted, isLastChapter } = await checkProgressAndCertificate(false, true);
        const isCourseFullyComplete = allLessonsCompleted && isLastChapter && isLastLesson && pageNumber === totalPages;

        // Calculate current progress %
        let totalLessons = 0;
        let completedLessonsCount = 0;

        const isBasicCourse = basicCourse === "basicCourse";
        const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;

        const userDoc = await getDoc(doc(firestore, "users", userId));
        if (!userDoc.exists()) return;
        const completedTopics = userDoc.data()?.completedTopics || [];

        const chaptersSnapshot = await getDocs(
          query(collection(firestore, `${collectionName}/${courseId}/chapters`), orderBy("chapterNo"))
        );

        const chapterIds = chaptersSnapshot.docs.map(doc => doc.id);
        const lessonQueries = chapterIds.map(chapId =>
          getDocs(query(collection(firestore, `${collectionName}/${courseId}/chapters/${chapId}/chapterTopics`), orderBy("topicNumb")))
        );
        const lessonsSnapshots = await Promise.all(lessonQueries);

        lessonsSnapshots.forEach(snapshot => {
          totalLessons += snapshot.size;
          snapshot.docs.forEach(lessonDoc => {
            const chapterId = snapshot.docs[0].ref.parent.parent.id; // All lessons in this snapshot share same chapter
            const isCompleted = completedTopics.some(
              t => t.courseId === courseId && t.chapterId === chapterId && t.topicId === lessonDoc.id
            );
            if (isCompleted) completedLessonsCount++;
          });
        });

        const progressPercent = totalLessons > 0 ? (completedLessonsCount / totalLessons) * 100 : 0;

        // Now use transaction to safely update points
        await runTransaction(firestore, async (transaction) => {
          const pointsRef = doc(firestore, "EssentiaPoints", userId);
          const pointsSnap = await transaction.get(pointsRef);

          if (!pointsSnap.exists()) {
            console.log("User EssentiaPoints document does not exist");
            return;
          }

          const data = pointsSnap.data();
          const dailyEP = Number(data?.dailyEP) || 0;
          const totalEP = Number(data?.totalEP) || 0;
          const hiddenPoints = Number(data?.hiddenPoints) || 0;
          const tier = data?.tier || "bronze";

          const dailyActions = data?.dailyActions || {};
          const courseMilestones = dailyActions.course_milestones || {}; // Per-course tracking
          const userCourseMilestones = courseMilestones[courseId] || {};

          // Get base points
          const basePointsRef = doc(firestore, "EPPoints", userId);
          const basePointsSnap = await transaction.get(basePointsRef);
          const basePointsData = basePointsSnap.data() || {};
          const basePoints25 = Number(basePointsData?.Course25) || 20;
          const basePoints50 = Number(basePointsData?.Course50) || 40;
          const basePoints100 = Number(basePointsData?.Course100) || 150;

          const newMilestones = { ...userCourseMilestones };
          let pointsToAdd = 0;

          // Check 25% milestone
          if (progressPercent >= 25 && !userCourseMilestones["25"]) {
            pointsToAdd += basePoints25;
            newMilestones["25"] = true;
          }

          // Check 50% milestone
          if (progressPercent >= 50 && !userCourseMilestones["50"]) {
            pointsToAdd += basePoints50;
            newMilestones["50"] = true;
          }

          // Check 100% + certificate
          if (isCourseFullyComplete && hasCertificateApplication && !userCourseMilestones["100"]) {
            pointsToAdd += basePoints100;
            newMilestones["100"] = true;
          }

          if (pointsToAdd === 0) return;

          const capReached = dailyEP >= 200;

          let pointsToVisible = 0;
          if (!capReached) {
            pointsToVisible = Math.min(pointsToAdd, 200 - dailyEP);
          }
          // If cap reached → pointsToVisible = 0

          const newDailyEP = dailyEP + pointsToVisible;
          const newTotalEP = totalEP + pointsToVisible;
          const newHiddenPoints = hiddenPoints + pointsToAdd; // Always full amount

          let newTier = tier;
          if (newTotalEP >= 10000) newTier = "platinum";
          else if (newTotalEP >= 4000) newTier = "gold";
          else if (newTotalEP >= 1500) newTier = "silver";

          // Update using transaction
          transaction.update(pointsRef, {
            dailyEP: newDailyEP,
            totalEP: newTotalEP,
            hiddenPoints: newHiddenPoints,
            tier: newTier,
            lastUpdated: serverTimestamp(),
            "dailyActions.course_milestones": {
              ...courseMilestones,
              [courseId]: newMilestones,
            },
            streakHistory: arrayUnion({
              ep: pointsToAdd,
              subtitle: "You completed a course milestone",
              timestamp: new Date(),
              title: "Completed a Course Milestone",
              type: "ep_earned"
            })
          });

          // Toast feedback (outside transaction)
          setTimeout(() => {
            if (pointsToVisible >= 150) {
              toast.success(`+${pointsToVisible} EP! Course completed & certificate earned!`);
            } else if (pointsToVisible >= 40) { // 50% gives 40, or both 25+50 = 60
              toast.success(`+${pointsToVisible} EP! Great progress – keep going!`);
            } else if (pointsToVisible > 0) {
              toast.success(`+${pointsToVisible} EP! You're making steady progress!`);
            } else if (capReached && pointsToAdd > 0) {
              // Optional: subtle feedback when cap reached but milestone achieved
              toast.success(`Milestone achieved! Keep up the great work!`);
            }
          }, 100);

          console.log(`+${pointsToVisible} EP awarded (visible) / +${pointsToAdd} EP earned (total including hidden) for course "${courseId}" milestones (${progressPercent.toFixed(0)}%)`);
        });

      } catch (err) {
        console.error("Course milestone reward error:", err);
        hasProcessedMilestone.current.delete(milestoneKey);
      }
    })();
  }, [
    userId,
    courseId,
    isLastLesson,
    pageNumber,
    totalPages,
    hasCertificateApplication,
    checkProgressAndCertificate,
    basicCourse,
  ]);
  useEffect(() => {
    if (showDialog) {
      setIsExploding(true);
      const overlay = overlayRef.current;
      const dialog = dialogRef.current;
      if (!overlay || !dialog) return;

      gsap.to(overlay, { duration: 0.2, opacity: 1 });
      gsap.to(dialog, { duration: 0.2, opacity: 1, scale: 1 });
    }
  }, [showDialog]);

  const generateCertificateImage = useCallback(async () => {
    if (!userName || !courseTitle) {
      showToast('Missing user name or course title', 'error');
      return;
    }

    setIsLoading(true);
    let enterpriseName = null;
    let enterpriseLogoUrl = null;
    const isStudent = localStorage.getItem("isStudent") === "true";
    const instituteId = localStorage.getItem("instituteId");
    // Only show institute logo/name when: student, Enterprise (not Advanced), and Branded certificates toggle ON
    if (isStudent && instituteId) {
      try {
        const instituteSnap = await getDoc(doc(firestore, "Institutional", instituteId));
        if (instituteSnap.exists()) {
          const data = instituteSnap.data();
          const licenseType = (data.LicenseType || data.licenseType || "").toString();
          const isAdvanced = !licenseType.includes("Enterprise");
          if (isAdvanced) {
            enterpriseName = null;
            enterpriseLogoUrl = null;
          } else {
            const featureToggles = data.featureToggles && typeof data.featureToggles === "object" ? data.featureToggles : {};
            if (featureToggles.brandedCertificates !== true) {
              enterpriseName = null;
              enterpriseLogoUrl = null;
            } else {
              const certConfig = data.certificateConfig && typeof data.certificateConfig === "object" ? data.certificateConfig : null;
              enterpriseName = (certConfig?.enabled && certConfig?.orgName) ? certConfig.orgName : (data.organizationName || "");
              enterpriseLogoUrl = (certConfig?.enabled && certConfig?.orgLogoURL) ? certConfig.orgLogoURL : (data.organizationLogo || "");
            }
          }
        }
      } catch (e) {
        console.error("Error fetching institute for certificate:", e);
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");

    const img = new Image();
    img.src = certificateTemplate;
    img.onload = () => {
      try {
        ctx.drawImage(img, 0, 0, 800, 600);
        ctx.font = "bold 30px Shrikhand, Arial, sans-serif";
        ctx.fillStyle = "#BEF5FF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const displayName = userName.length > 14 ? userName.substring(0, 14) : userName;
        ctx.fillText(displayName, 400, 360);

        ctx.font = "bold 16px Poppins, Arial, sans-serif";
        ctx.fillStyle = "#DB5C00";
        ctx.fillText(courseTitle, 400, 470);

        ctx.font = "bold 14px Poppins, Arial, sans-serif";
        ctx.fillStyle = "white";
        ctx.fillText(
          new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
          400, 550
        );

        const drawEnterpriseOverlay = () => {
          if (enterpriseLogoUrl) {
            const logoImg = new Image();
            logoImg.crossOrigin = "anonymous";
            logoImg.onload = () => {
              ctx.drawImage(logoImg, 360, 30, 80, 80);
              if (enterpriseName) {
                ctx.font = "bold 20px Poppins, Arial, sans-serif";
                ctx.fillStyle = "#333";
                ctx.fillText(enterpriseName, 400, 130);
              }
              setCertificateImage(canvas.toDataURL("image/png", 0.9));
              showToast('Certificate generated', 'success');
              setIsLoading(false);
            };
            logoImg.onerror = () => {
              if (enterpriseName) {
                ctx.font = "bold 20px Poppins, Arial, sans-serif";
                ctx.fillStyle = "#333";
                ctx.fillText(enterpriseName, 400, 130);
              }
              setCertificateImage(canvas.toDataURL("image/png", 0.9));
              showToast('Certificate generated', 'success');
              setIsLoading(false);
            };
            logoImg.src = enterpriseLogoUrl;
          } else if (enterpriseName) {
            ctx.font = "bold 20px Poppins, Arial, sans-serif";
            ctx.fillStyle = "#333";
            ctx.fillText(enterpriseName, 400, 130);
            setCertificateImage(canvas.toDataURL("image/png", 0.9));
            showToast('Certificate generated', 'success');
            setIsLoading(false);
          } else {
            setCertificateImage(canvas.toDataURL("image/png", 0.9));
            showToast('Certificate generated', 'success');
            setIsLoading(false);
          }
        };

        if (enterpriseName || enterpriseLogoUrl) {
          drawEnterpriseOverlay();
        } else {
          setCertificateImage(canvas.toDataURL("image/png", 0.9));
          showToast('Certificate generated', 'success');
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Certificate generation error:', error);
        showToast('Failed to generate certificate', 'error');
        setCertificateError('Failed to generate certificate');
        setIsLoading(false);
      }
    };
    img.onerror = () => {
      showToast('Failed to load certificate template', 'error');
      setCertificateError('Failed to load template');
      setIsLoading(false);
    };
  }, [userName, courseTitle, showToast]);

  const handleSaveAndDownload = useCallback(async () => {
    if (!certificateImage || !userId || !courseId) {
      showToast('Missing certificate data', 'error');
      return;
    }

    try {
      setIsLoading(true);
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "px",
        format: [800, 600],
      });
      pdf.addImage(certificateImage, "PNG", 0, 0, 800, 600);
      const pdfBlob = pdf.output("blob");
      const fileName = `${userName.replace(/[^a-zA-Z0-9]/g, '_')}_certificate.pdf`;

      const certificateApplicationsRef = collection(firestore, "certificateApplications");
      const certDocRef = await addDoc(certificateApplicationsRef, {
        userId,
        courseId,
        courseTitle,
        progress: 100,
        status: "pending",
        appliedAt: new Date().toISOString(),
        isDevice: false,
        deviceId: null,
      });

      const storageRef = ref(storage, `certificates/${certDocRef.id}/${fileName}`);
      await uploadBytes(storageRef, pdfBlob);
      const downloadUrl = await getDownloadURL(storageRef);

      await updateDoc(doc(firestore, "certificateApplications", certDocRef.id), {
        status: "approved",
        certificateUrl: downloadUrl,
      });

      setHasCertificateApplication(true);
      pdf.save(fileName);
      showToast('Certificate saved and downloaded', 'success');
      setShowCertificateDialog(false);
      setCertificateImage(null);
    } catch (error) {
      console.error('Error saving certificate:', error);
      showToast('Failed to save certificate', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [certificateImage, userId, courseId, courseTitle, showToast]);

  const handlePrevPage = useCallback(() => {
    setPageNumber((prev) => {
      const newPage = Math.max(1, prev - 1);
      onPageChange?.(newPage);
      return newPage;
    });
  }, [onPageChange]);

  const closeDialog = useCallback((callOnLessonComplete = true) => {
    const overlay = overlayRef.current;
    const dialog = dialogRef.current;
    if (!overlay || !dialog) return;

    gsap.to(dialog, { duration: 0.2, scale: 0.8, opacity: 0 });
    gsap.to(overlay, {
      duration: 0.2, opacity: 0, onComplete: () => {
        setShowDialog(false);
        setIsExploding(false);
        setDialogType('');
        setIncompleteLessons([]);
        window.scrollTo({ top: 0, behavior: "smooth" });
        if (callOnLessonComplete && (dialogType === 'lesson' || dialogType === 'chapter')) {
          onLessonComplete?.();
        } else if (dialogType === 'course') {
          const navigatePath = basicCourse === "basicCourse" ? "/courses/basicCourse" : "/courses";
          navigate(navigatePath);
        }
      }
    });
  }, [onLessonComplete, dialogType, navigate, basicCourse]);

  const navigateToLesson = useCallback((lesson) => {
    const formattedCourseName = encodeURIComponent(courseTitle.replace(/\s+/g, "-").toLowerCase());
    const navigatePath = basicCourse === "basicCourse"
      ? `/course-details/${design}/${courseId}/${lesson.chapterId}/${lesson.lessonId}/basicCourse`
      : `/course-details/${design}/${courseId}/${lesson.chapterId}/${lesson.lessonId}`;
    closeDialog(false);
    navigate(navigatePath);
  }, [courseId, courseTitle, basicCourse, navigate, closeDialog]);

  const handleNextPage = useCallback(
    debounce(async () => {
      if (!userId) {
        // Taste course guests: skip login wall and advance / finish lesson via parent
        const tasteCourse =
          searchParams.get("taste") === "course" || isInTasteMode("course");
        if (tasteCourse) {
          if (pageNumber >= totalPages) {
            onLessonComplete?.();
          } else {
            setPageNumber((prev) => {
              const newPage = prev + 1;
              onPageChange?.(newPage);
              return newPage;
            });
          }
          return;
        }
        showToast('Please log in', 'error');
        return;
      }

      try {
        setIsLoading(true);
        const userDocRef = doc(firestore, "users", userId);
        const userDoc = await getDoc(userDocRef);
        let pagesRead = [];
        let existingEntry = null;

        if (userDoc.exists()) {
          pagesRead = userDoc.data().pagesRead || [];
          existingEntry = pagesRead.find(
            (entry) =>
              entry.courseId === courseId &&
              entry.chapterId === chapterId &&
              entry.topicId === lessonId
          );
        }

        const updatedScrollProgress = {
          ...existingEntry?.scrollProgress,
          [pageNumber]: 100,
        };

        const pagesReadEntry = {
          courseId,
          chapterId,
          topicId: lessonId,
          pages: existingEntry ? [...new Set([...existingEntry.pages, pageNumber])] : [pageNumber],
          totalPages,
          scrollProgress: updatedScrollProgress,
        };

        if (!userDoc.exists()) {
          await setDoc(userDocRef, { pagesRead: [pagesReadEntry], completedTopics: [] });
        } else if (!existingEntry) {
          await updateDoc(userDocRef, { pagesRead: arrayUnion(pagesReadEntry) });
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

        if (pageNumber === totalPages) {
          const allPages = Array.from({ length: totalPages }, (_, i) => i + 1);
          const finalScrollProgress = Object.fromEntries(allPages.map((page) => [page, 100]));
          const finalPagesReadEntry = {
            courseId,
            chapterId,
            topicId: lessonId,
            pages: allPages,
            totalPages,
            scrollProgress: finalScrollProgress,
          };

          if (!userDoc.exists()) {
            await setDoc(userDocRef, {
              pagesRead: [finalPagesReadEntry],
              completedTopics: [{ courseId, chapterId, topicId: lessonId, timestamp: new Date() }],
            });
          } else {
            await updateDoc(userDocRef, {
              pagesRead: pagesRead.map((entry) =>
                entry.courseId === courseId &&
                  entry.chapterId === chapterId &&
                  entry.topicId === lessonId
                  ? finalPagesReadEntry
                  : entry
              ),
              completedTopics: arrayUnion({ courseId, chapterId, topicId: lessonId, timestamp: new Date() }),
            });
          }

          // Track lesson completion for courseSlides reward
          try {
            const pointsRef = doc(firestore, "EssentiaPoints", userId);
            const pointsSnap = await getDoc(pointsRef);

            if (pointsSnap.exists()) {
              const pointsData = pointsSnap.data();
              const dailyActions = pointsData?.dailyActions || {};
              const todayLessons = dailyActions.todayLessons || [];
              const courseSlidesCount = dailyActions.courseSlidesCount || 0;
              const courseSlidesRewarded = dailyActions.courseSlidesRewarded || [];
              const courseSlides = dailyActions.courseSlides || false;

              // Create unique lesson identifier: courseId_chapterId_lessonId
              const lessonIdentifier = `${courseId}_${chapterId}_${lessonId}`;

              // Check if this lesson is already tracked
              if (!todayLessons.includes(lessonIdentifier)) {
                // Add this lesson to today's lessons
                const updatedTodayLessons = [...todayLessons, lessonIdentifier];

                // Count unique lessons for this course
                const courseLessons = updatedTodayLessons.filter(lesson =>
                  lesson.startsWith(`${courseId}_`)
                );
                const uniqueCourseLessons = [...new Set(courseLessons)];
                const courseLessonCount = uniqueCourseLessons.length;

                // Update EssentiaPoints document
                const updateData = {
                  "dailyActions.todayLessons": updatedTodayLessons,
                  lastUpdated: serverTimestamp(),
                };

                // Check if this course just reached 10 lessons
                const justReached10 = courseLessonCount === 10;
                const isCourseRewarded = courseSlidesRewarded.includes(courseId);

                if (justReached10) {
                  // Increment courseSlidesCount
                  const newCourseSlidesCount = courseSlidesCount + 1;
                  updateData["dailyActions.courseSlidesCount"] = newCourseSlidesCount;

                  // If courseSlides is not true and this course hasn't been rewarded, give points
                  if (!courseSlides && !isCourseRewarded) {
                    const dailyEP = Number(pointsData?.dailyEP) || 0;
                    const totalEP = Number(pointsData?.totalEP) || 0;
                    const hiddenPoints = Number(pointsData?.hiddenPoints) || 0;
                    const tier = pointsData?.tier || "bronze";
                    const userId = localStorage.getItem("uid") || "";

                    const basePointsRef = doc(firestore, "EPPoints", userId);
                    const basePointsSnap = await getDoc(basePointsRef);
                    const basePointsData = basePointsSnap.data();
                    const basePoints = Number(basePointsData?.courseSlides) || 10;

                    // const basePoints = 10;
                    const capReached = dailyEP >= 200;

                    let pointsToVisible = 0;
                    if (!capReached) {
                      pointsToVisible = Math.min(basePoints, 200 - dailyEP);
                    }

                    const newDailyEP = dailyEP + pointsToVisible;
                    const newTotalEP = totalEP + pointsToVisible;
                    const newHiddenPoints = hiddenPoints + basePoints;

                    // Update tier
                    let newTier = tier;
                    if (newTotalEP >= 10000) newTier = "platinum";
                    else if (newTotalEP >= 4000) newTier = "gold";
                    else if (newTotalEP >= 1500) newTier = "silver";

                    updateData.dailyEP = newDailyEP;
                    updateData.totalEP = newTotalEP;
                    updateData.hiddenPoints = newHiddenPoints;
                    updateData.tier = newTier;
                    updateData.streakHistory = arrayUnion({
                      ep: basePoints,
                      subtitle: "You completed 10 lessons of a course",
                      timestamp: new Date(),
                      title: "Completed 10 Course Lessons",
                      type: "ep_earned"
                    });

                    // Mark this course as rewarded
                    updateData["dailyActions.courseSlidesRewarded"] = [...courseSlidesRewarded, courseId];

                    if (capReached) {
                      console.log(`+${basePoints} EP earned (hidden only - cap reached) for completing 10 lessons of course: ${courseId}`);
                    } else {
                      console.log(`+${pointsToVisible} EP awarded for completing 10 lessons of course: ${courseId}`);
                      // toast.success(`+${pointsToVisible} EP! Completed 10 lessons!`);
                    }
                  }

                  // If count reaches 2, set courseSlides: true
                  if (newCourseSlidesCount >= 2 && !courseSlides) {
                    updateData["dailyActions.courseSlides"] = true;
                    console.log(`Course slides unlocked! Completed 10 lessons in ${newCourseSlidesCount} courses`);
                  }

                  console.log(`Course ${courseId} reached 10 lessons. Total courses with 10 lessons: ${newCourseSlidesCount}`);
                }

                await updateDoc(pointsRef, updateData);
                console.log(`Lesson tracked: ${lessonIdentifier}. Course lessons count: ${courseLessonCount}`);
              }
            }
          } catch (error) {
            console.error("Error tracking lesson completion for courseSlides:", error);
            // Don't block the main flow if this fails
          }

          const { isLastChapter, allLessonsCompleted } = await checkProgressAndCertificate(false, true);
          const incompleteLessonsList = await getIncompleteLessons();

          if (isLastLesson && !isLastChapter) {
            if (incompleteLessonsList.length === 0) {
              setDialogType('chapter');
              setShowDialog(true);
              showToast('Chapter completed!', 'success');
            } else {
              setIncompleteLessons(incompleteLessonsList);
              setDialogType('incomplete');
              setShowDialog(true);
              showToast('Please complete all lessons in this chapter before proceeding', 'warning');
            }
          } else if (isLastLesson && isLastChapter) {
            if (allLessonsCompleted) {
              setDialogType('course');
              setShowDialog(true);
              showToast('Course completed!', 'success');
              await updateDoc(doc(firestore, "users", userId), {
                completedCoursesQuizRequired: arrayUnion(courseId),
              });
            } else {
              setIncompleteLessons(incompleteLessonsList);
              setDialogType('incomplete');
              setShowDialog(true);
              showToast('Please complete all lessons in this chapter to finish the course', 'warning');
            }
          } else {
            setDialogType('lesson');
            setShowDialog(true);
            showToast('Lesson completed!', 'success');
          }
        } else {
          setPageNumber((prev) => {
            const newPage = prev + 1;
            onPageChange?.(newPage);
            return newPage;
          });
        }
      } catch (error) {
        console.error("Error updating page progress:", error);
        showToast('Failed to update progress', 'error');
      } finally {
        setIsLoading(false);
      }
    }, 300),
    [userId, courseId, chapterId, lessonId, pageNumber, totalPages, onPageChange, onLessonComplete, showToast, checkProgressAndCertificate, isLastLesson, searchParams]
  );



  const handleUnlockCertificate = useCallback(async () => {
    if (!userId) {
      showToast('User not logged in', 'error');
      return;
    }

    try {
      setIsLoading(true);
      await updateDoc(doc(firestore, "users", userId), {
        completedCoursesQuizRequired: arrayUnion(courseId),
      });
      showToast('Certificate unlocked successfully', 'success');
      closeDialog(false);
      setShowCertificateDialog(true);
      generateCertificateImage();
    } catch (error) {
      console.error('Error unlocking certificate:', error);
      showToast('Failed to unlock certificate', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [userId, courseId, generateCertificateImage, showToast, closeDialog]);

  const handleTakeQuiz = useCallback(() => {
    const formattedCourseName = encodeURIComponent(courseTitle.replace(/\s+/g, "-").toLowerCase());
    const navigatePath = basicCourse === "basicCourse"
      ? `/quiz/${courseId}/${formattedCourseName}/basicCourse`
      : `/quiz/${courseId}/${formattedCourseName}`;
    navigate(navigatePath);
  }, [navigate, courseId, courseTitle, basicCourse]);

  const handleCloseCertificateDialog = useCallback(() => {
    setShowCertificateDialog(false);
    setCertificateImage(null);
    setCertificateError(null);
  }, []);

  const handleContinue = useCallback(() => {
    if (dialogType === 'course') {
      const navigatePath = basicCourse === "basicCourse" ? "/courses/basicCourse" : "/courses";
      navigate(navigatePath);
    } else if (dialogType === 'incomplete') {
      closeDialog(false);
    } else {
      closeDialog(true);
    }
  }, [closeDialog, dialogType, navigate, basicCourse]);

  const handleReturnDashboard = useCallback(() => {
    closeDialog(false);
    navigate("/userDashboard");
  }, [closeDialog, navigate]);

  const dialogContent = useMemo(() => (
    <div className="customDialogOverlay" ref={overlayRef}>
      {isExploding && <ConfettiExplosion />}
      <div className="customDialog" ref={dialogRef}>
        <div className="congratsCrossIcon" onClick={() => closeDialog(dialogType !== 'course')}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="red"
          >
            <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 0 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 0 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
          </svg>
        </div>
        <img src={completed} alt="Completed" />
        <div className="congratsDilogHeading">
          <h2>
            {dialogType === 'course' ? (
              <p>You've Completed the Course<span>!</span></p>
            ) : dialogType === 'chapter' ? (
              <p>You've Completed the Chapter<span>!</span></p>
            ) : (
              <p>You've Completed the Lesson<span>!</span></p>
            )}
          </h2>
        </div>
        <div className="congratsDilogText">
          {dialogType === 'course' ? (
            <>
              <p style={{ textAlign: "left" }}>
                You've just completed one of the most rigorous, high-impact biomedical engineering courses available anywhere.
              </p>
              <p style={{ textAlign: "left" }}>
                You didn't just complete a course, you earned a credential that shows your drive to lead, grow, and make a real impact in healthcare.
              </p>
              <p style={{ textAlign: "left" }}>
                You didn't just learn, you leveled up, and we are beyond proud of your progress.
              </p>
              {!allQuizzesPassed && (
                <p style={{ textAlign: "left", fontWeight: "bold", color: "#DB5C00", fontSize: "18px" }}>
                  Final step! Complete the quizzes to earn your official BMEssentia certificate.
                </p>
              )}
            </>
          ) : dialogType === 'chapter' ? (
            <>
              <p>You completed this chapter!</p>
              {nextChapterName ? (
                <p>Get ready to dive into the next chapter: <span>{nextChapterName}</span>.</p>
              ) : (
                <p>Great work! You're making amazing progress.</p>
              )}
            </>
          ) : (
            <>
              <p>You completed this lesson!</p>
              <p>Ready to tackle the next one?</p>
            </>
          )}
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={handleContinue} className="congratsContinueButton" disabled={isLoading}>
            {dialogType === 'course' ? "Explore More Courses" : "Continue"}
          </button>
          {dialogType === 'course' && (
            <>
              {allQuizzesPassed ? (
                <>
                  <button onClick={handleUnlockCertificate} className="congratsContinueButton" disabled={isLoading}>
                    Unlock My Certificate
                  </button>
                  <button onClick={handleReturnDashboard} className="congratsContinueButton" disabled={isLoading}>
                    Return to Dashboard
                  </button>
                </>
              ) : (
                <>
                  <button onClick={handleTakeQuiz} className="congratsContinueButton" disabled={isLoading}>
                    Start Quizzes
                  </button>
                  <button onClick={handleReturnDashboard} className="congratsContinueButton" disabled={isLoading}>
                    Return to Dashboard
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  ), [dialogType, nextChapterName, isLoading, handleContinue, handleUnlockCertificate, handleReturnDashboard, closeDialog, isExploding, allQuizzesPassed, handleTakeQuiz]);

  const incompleteDialogContent = useMemo(() => {
    if (incompleteLessons.length === 0) {
      return null;
    }

    return (
      <div className="customDialogOverlay" ref={overlayRef}>
        {isExploding && <ConfettiExplosion />}
        <div className="customDialog" ref={dialogRef}>
          <div className="congratsCrossIcon" onClick={() => closeDialog(false)}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="red"
            >
              <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 0 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 0 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
            </svg>
          </div>
          <img src={completed} alt="Completed" />
          <div className="congratsDilogHeading">
            <h2>
              <p>Complete All Lessons<span>!</span></p>
            </h2>
          </div>
          <div className="congratsDilogText">
            <p>You have not completed all the lessons in this chapter.</p>
            <p>Please complete the following lessons to proceed:</p>
            <div style={{
              maxHeight: '200px',
              overflowY: 'auto',
              margin: '10px 0',
              padding: '10px',
              // backgroundColor: '#f8f9fa',
              borderRadius: '8px',
              // border: '1px solid #e9ecef'
            }}>
              {incompleteLessons.map((lesson, index) => (
                <div key={index} style={{
                  padding: '8px',
                  // borderBottom: '1px solid #dee2e6',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  color: "var(--secondColor)",
                  fontFamily: "Poppins",
                  textAlign: "left",
                  width: "90%"
                }}>
                  <div>
                    <strong>{lesson.lessonName}</strong>
                  </div>
                  <Button
                    onClick={() => navigateToLesson(lesson)}
                    variant="outlined"
                    size="small"
                    style={{
                      // textTransform: 'none',
                      fontSize: '12px',
                      minWidth: '120px'
                    }}
                  >
                    Go to Lesson
                  </Button>
                </div>
              ))}
            </div>
            <p style={{ fontSize: '14px', color: '#6c757d' }}>
              Complete all lessons in this chapter to unlock the next chapter or course completion.
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button onClick={() => closeDialog(false)} className="congratsContinueButton" disabled={isLoading}>
              Close
            </button>
            <button
              onClick={() => navigateToLesson(incompleteLessons[0])}
              className="congratsContinueButton"
              disabled={isLoading}
            >
              Go to First Incomplete Lesson
            </button>
          </div>
        </div>
      </div>
    );
  }, [incompleteLessons, isExploding, isLoading, navigateToLesson, closeDialog]);

  return (
    <div className="nextPageCompMain nextPageCompMain2">
      <Toaster />
      {isLoading && <LoaderMain />}
      <div className="PaginationButton">
        <button onClick={handlePrevPage} disabled={pageNumber === 1 || isLoading}>
          <svg
            width="11"
            height="16"
            viewBox="0 0 11 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M9.01367 14L2.00717 8.00759L9.00067 2.00001"
              stroke="#7F8288"
              strokeWidth="3.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <p>
          Page <span className="orangeNumber orangenumberBox">{pageNumber}</span> of{" "}
          <span className="orangeNumber">{totalPages}</span>
        </p>
        <button onClick={handleNextPage} disabled={isLoading}>
          <svg
            width="11"
            height="16"
            viewBox="0 0 11 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M2 2L9 8L2 14"
              stroke="#7F8288"
              strokeWidth="3.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <div style={{ display: "none" }}>
          <React.Suspense fallback={<CircularProgress />}>
            <CourseDetailsTabBar />
          </React.Suspense>
        </div>
      </div>
      {showDialog && dialogType !== 'incomplete' && dialogContent}
      {showDialog && dialogType === 'incomplete' && incompleteDialogContent}
      <Dialog
        open={showCertificateDialog}
        onClose={handleCloseCertificateDialog}
        maxWidth="md"
        fullWidth
        PaperProps={{
          style: {
            borderRadius: '12px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)',
            backgroundColor: '#f9fafb',
          },
        }}
      >
        <DialogTitle
          style={{
            backgroundColor: '#FFFFFF',
            color: 'black',
            fontWeight: '600',
            padding: '16px 24px',
            fontFamily: 'Poppins, Arial, sans-serif',
            borderBottom: '1px solid #e5e7eb',
          }}
        >
          Certificate Preview
        </DialogTitle>
        <DialogContent
          style={{
            padding: '24px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {certificateError ? (
            <p style={{ fontFamily: 'Poppins, Arial, sans-serif', color: '#dc3545', fontSize: '16px' }}>
              {certificateError}
            </p>
          ) : certificateImage ? (
            <img
              src={certificateImage}
              alt="Certificate Preview"
              style={{
                maxWidth: '100%',
                height: 'auto',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
              }}
            />
          ) : (
            <CircularProgress />
          )}
        </DialogContent>
        <DialogActions
          style={{
            padding: '16px 24px',
            borderTop: '1px solid #e5e7eb',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <Button
            onClick={handleCloseCertificateDialog}
            style={{
              backgroundColor: 'red',
              color: 'white',
              padding: '8px 16px',
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: '500',
              fontFamily: 'Poppins, Arial, sans-serif',
            }}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveAndDownload}
            disabled={!certificateImage || !!certificateError || isLoading}
            style={{
              backgroundColor: certificateImage && !certificateError && !isLoading ? '#28a745' : '#cccccc',
              color: 'white',
              padding: '8px 16px',
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: '500',
              fontFamily: 'Poppins, Arial, sans-serif',
            }}
          >
            Save & Download
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
});

export default NextPageComp2;