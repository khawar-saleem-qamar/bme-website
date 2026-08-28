import "./quizGalleryMcqsComp.css";
import wrong from "../../../../assets/quizGalleryWrongAnswer.png";
import right from "../../../../assets/quizGalleryRightAnswer.png";
import completed from "../../../../assets/checked.png";
import certificateTemplate from "../../../../assets/BMECertificate.png";
import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayUnion,
  collection,
  getDocs,
  query,
  orderBy,
  addDoc,
  arrayRemove,
  serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { firestore, storage } from "../../../../firebase";
import LoaderMain from "../../../../customComponents/loader/loader";
import ConfettiExplosion from "react-confetti-explosion";
import gsap from "gsap";
import jsPDF from "jspdf";
import toast, { Toaster } from "react-hot-toast";
import { debounce } from "lodash";
import { syncUserDeviceCompletion } from "../../../../utils/deviceCompletion";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from "@mui/material";

export default function QuizGalleryMcqs() {
  const { courseId, chapterId, quizId, courseName, retake, allQuiz, device } =
    useParams();
  const [quizzes, setQuizzes] = useState([]);
  const [allQuizzes, setAllQuizzes] = useState([]);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizResults, setQuizResults] = useState({});
  const [showFinalResults, setShowFinalResults] = useState({});
  const [hasCompletedQuiz, setHasCompletedQuiz] = useState({});
  const [loading, setLoading] = useState(true);
  const [showQuizDialog, setShowQuizDialog] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [showCertificateDialog, setShowCertificateDialog] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [certificateImage, setCertificateImage] = useState(null);
  const [certificateError, setCertificateError] = useState(null);
  const [userName, setUserName] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [isExploding, setIsExploding] = useState(false);
  const currentUserUid = localStorage.getItem("uid");
  const navigate = useNavigate();
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const hasProcessedQuizReward = useRef(new Set());

  const showToast = useCallback(
    debounce((message, type = "info") => {
      toast[type](message, {
        position: "top-right",
        autoClose: 2000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    }, 200),
    [],
  );

  useEffect(() => {
    const currentQuiz =
      quizzes.find((q) => q.quizId === quizId) || allQuizzes[currentQuizIndex];
    if (
      !currentQuiz ||
      !currentUserUid ||
      !showFinalResults[currentQuiz.quizId]
    )
      return;

    const quizIdd = currentQuiz.quizId;
    const fullQuizKey = `${currentQuiz.courseId}_${quizIdd}`;

    // Prevent double reward in same tab/session
    if (hasProcessedQuizReward.current.has(fullQuizKey)) return;

    const results = quizResults[quizIdd];
    if (!results || results.length === 0) return;

    const totalMarks = results.length * 10;
    const obtainedMarks = results.reduce((sum, r) => sum + r.marks, 0);
    const percentage = (obtainedMarks / totalMarks) * 100;

    if (percentage < 70) return; // Must be ≥70%

    // Mark as processed this session
    hasProcessedQuizReward.current.add(fullQuizKey);

    (async () => {
      const pointsRef = doc(firestore, "EssentiaPoints", currentUserUid);

      try {
        const snap = await getDoc(pointsRef);
        if (!snap.exists()) return;

        const data = snap.data();
        const dailyEP = Number(data?.dailyEP) || 0;
        const totalEP = Number(data?.totalEP) || 0;
        const hiddenPoints = Number(data?.hiddenPoints) || 0;
        const tier = data?.tier || "bronze";

        const dailyActions = data?.dailyActions || {};
        const doneQuizzes = dailyActions.mcq_done_quizzes || [];
        const count = Number(dailyActions.mcq_quiz_count) || 0;
        const alreadyDone = doneQuizzes.includes(fullQuizKey);
        const isCapped = dailyActions.mcq_quiz === true;

        // Already got reward for this quiz OR already reached 3 today?
        if (alreadyDone || isCapped || count >= 3) {
          console.log(
            "Quiz reward skipped: already claimed or daily limit reached",
          );
          return;
        }

        const basePointsRef = doc(firestore, "EPPoints", currentUserUid);
        const basePointsSnap = await getDoc(basePointsRef);
        const basePointsData = basePointsSnap.data();
        const basePoints = Number(basePointsData?.MCQS) || 10;

        const capReached = dailyEP >= 200;

        let pointsToVisible = 0;
        if (!capReached) {
          pointsToVisible = Math.min(basePoints, 200 - dailyEP);
        }

        const newDailyEP = dailyEP + pointsToVisible;
        const newTotalEP = totalEP + pointsToVisible;
        const newHiddenPoints = hiddenPoints + basePoints; // Always +15
        const newCount = count + 1;
        const isNowCapped = newCount >= 3;

        // Update tier (based on visible totalEP only)
        let newTier = tier;
        if (newTotalEP >= 10000) newTier = "platinum";
        else if (newTotalEP >= 4000) newTier = "gold";
        else if (newTotalEP >= 1500) newTier = "silver";

        // Always update progress and mark quiz as done (even if cap reached)
        await setDoc(
          pointsRef,
          {
            dailyActions: {
              ...dailyActions,
              mcq_quiz_count: newCount,
              mcq_done_quizzes: [...doneQuizzes, fullQuizKey],
              mcq_quiz: isNowCapped, // true after 3
            },
            dailyEP: newDailyEP,
            totalEP: newTotalEP,
            hiddenPoints: newHiddenPoints, // Always +15
            tier: newTier,
            lastUpdated: serverTimestamp(),
            streakHistory: arrayUnion({
              ep: basePoints,
              subtitle: "You completed a MCQ Quiz",
              timestamp: new Date(),
              title: "Completed a MCQ Quiz",
              type: "ep_earned",
            }),
          },
          { merge: true },
        );

        if (capReached) {
          console.log(
            `+15 EP earned (hidden only - cap reached)! Quiz ${newCount}/3 completed with ≥70%`,
          );
          // toast.success(`Great job on the quiz! (${newCount}/3)`); // Still encourage user
        } else {
          console.log(
            `+${pointsToVisible} EP awarded! Quiz ${newCount}/3 completed with ≥70%`,
          );
          // toast.success(`+${pointsToVisible} EP! Great job on the quiz! (${newCount}/3)`);
        }
      } catch (err) {
        console.error("Quiz reward error:", err);
        hasProcessedQuizReward.current.delete(fullQuizKey); // Allow retry on error
      }
    })();
  }, [
    showFinalResults,
    quizResults,
    currentQuizIndex,
    quizzes,
    allQuizzes,
    quizId,
    currentUserUid,
  ]);
  useEffect(() => {
    const fetchInitialData = async () => {
      if (!currentUserUid || !courseId) {
        console.error("Missing user ID or course/device ID", {
          currentUserUid,
          courseId,
        });
        showToast("Missing user ID or course/device ID", "error");
        return;
      }

      try {
        setLoading(true);
        const userDocRef = doc(firestore, "users", currentUserUid);
        const docRef = device
          ? doc(firestore, "products", courseId)
          : doc(firestore, "courses", courseId);
        const [userDoc, entityDoc] = await Promise.all([
          getDoc(userDocRef),
          getDoc(docRef),
        ]);

        if (userDoc.exists()) {
          setUserName(userDoc.data().name || "Unknown");
        } else {
          setUserName("Unknown");
          showToast("User not found", "warning");
        }

        if (entityDoc.exists()) {
          setCourseTitle(
            device
              ? entityDoc.data().productName || "Unknown Device"
              : entityDoc.data().title || "Unknown Course",
          );
        } else {
          setCourseTitle(device ? "Unknown Device" : "Unknown Course");
          showToast(device ? "Device not found" : "Course not found", "error");
        }
      } catch (error) {
        console.error("Error fetching initial data:", error);
        showToast("Failed to load data", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [currentUserUid, courseId, device, showToast]);

  useEffect(() => {
    const fetchQuizzes = async () => {
      if (!currentUserUid) {
        console.error("No user UID found in localStorage");
        setErrorMessage("Please log in to access quizzes.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setErrorMessage("");

        let chapters = [];
        let mcqsQuizzes = [];
        let fillInBlanksQuizzes = [];

        if (device) {
          chapters = [
            {
              id: "device",
              chapterNo: 0,
              title: courseTitle || "Device Quizzes",
            },
          ];
          const mcqsRef = collection(firestore, `products/${courseId}/quiz`);
          const fillInBlanksRef = collection(
            firestore,
            `products/${courseId}/fillinblanks`,
          );
          const [mcqsSnapshot, fillInBlanksSnapshot] = await Promise.all([
            getDocs(mcqsRef),
            getDocs(fillInBlanksRef),
          ]);

          mcqsQuizzes = mcqsSnapshot.docs.map((doc) => ({
            courseId,
            chapterId: "device",
            quizId: doc.id,
            courseName,
            chapterName: courseTitle || "Device Quizzes",
            questions: doc.data().questions || [],
            type: doc.data().isPersonalStudy ? "personalStudy" : "mcq",
            isDevice: true,
          }));

          fillInBlanksQuizzes = fillInBlanksSnapshot.docs.map((doc) => ({
            courseId,
            chapterId: "device",
            quizId: doc.id,
            courseName,
            chapterName: courseTitle || "Device Quizzes",
            questions: doc.data().questions || [],
            type: "fillInTheBlanks",
            isDevice: true,
          }));
        } else {
          const chaptersRef = collection(
            firestore,
            `courses/${courseId}/chapters`,
          );
          const chaptersQuery = query(chaptersRef, orderBy("chapterNo", "asc"));
          const chaptersSnapshot = await getDocs(chaptersQuery);
          chapters = chaptersSnapshot.docs.map((doc) => ({
            id: doc.id,
            chapterNo: doc.data().chapterNo || 0,
            title:
              doc.data().title || `Chapter ${doc.data().chapterNo || doc.id}`,
          }));

          const mcqsPromises = chapters.map((chapter) =>
            getDocs(collection(firestore, `courses/${courseId}/quiz`)),
          );
          const fillInBlanksPromises = chapters.map((chapter) =>
            getDocs(collection(firestore, `courses/${courseId}/fillinblanks`)),
          );

          const mcqsSnapshots = await Promise.all(mcqsPromises);
          const fillInBlanksSnapshots = await Promise.all(fillInBlanksPromises);

          mcqsQuizzes = mcqsSnapshots.flatMap((snapshot, index) =>
            snapshot.docs
              .filter((doc) => doc.data().chapterId === chapters[index].id)
              .map((doc) => ({
                courseId,
                chapterId: chapters[index].id,
                quizId: doc.id,
                courseName,
                chapterName: chapters[index].title,
                questions: doc.data().questions || [],
                type: doc.data().isPersonalStudy ? "personalStudy" : "mcq",
                isDevice: false,
              })),
          );

          fillInBlanksQuizzes = fillInBlanksSnapshots.flatMap(
            (snapshot, index) =>
              snapshot.docs
                .filter((doc) => doc.data().chapterId === chapters[index].id)
                .map((doc) => ({
                  courseId,
                  chapterId: chapters[index].id,
                  quizId: doc.id,
                  courseName,
                  chapterName: chapters[index].title,
                  questions: doc.data().questions || [],
                  type: "fillInTheBlanks",
                  isDevice: false,
                })),
          );
        }

        const sortedQuizzes = [];
        chapters
          .sort((a, b) => a.chapterNo - b.chapterNo)
          .forEach((chapter) => {
            const chapterMcqs = mcqsQuizzes.filter(
              (q) => q.chapterId === chapter.id,
            );
            const chapterFillInBlanks = fillInBlanksQuizzes.filter(
              (q) => q.chapterId === chapter.id,
            );
            sortedQuizzes.push(...chapterMcqs, ...chapterFillInBlanks);
          });

        if (sortedQuizzes.length === 0) {
          console.warn("No quizzes found for this course/device");
          setErrorMessage("No quizzes available.");
          setLoading(false);
          return;
        }

        setAllQuizzes(sortedQuizzes);

        if (allQuiz === "allQuiz" || retake) {
          console.log(
            `Fetching ${allQuiz ? "all" : "retake"} quizzes for user:`,
            currentUserUid,
          );
          const userDocRef = doc(firestore, "users", currentUserUid);
          const userDocSnap = await getDoc(userDocRef);

          if (!userDocSnap.exists()) {
            console.error("User document not found for UID:", currentUserUid);
            setErrorMessage("User profile not found.");
            setLoading(false);
            return;
          }

          const userData = userDocSnap.data();
          const userQuizzes = retake
            ? (userData.quizzes || [])
                .filter(
                  (q) =>
                    q &&
                    q.courseId === courseId &&
                    (q.quiz_obtained_marks / q.quiz_total_marks) * 100 < 70,
                )
                .concat(
                  (userData.fillInBlanksQuizzes || []).filter(
                    (q) =>
                      q &&
                      q.courseId === courseId &&
                      (q.quiz_obtained_marks / q.quiz_total_marks) * 100 < 70,
                  ),
                )
            : (userData.quizzes || [])
                .concat(userData.fillInBlanksQuizzes || [])
                .filter((q) => q && q.courseId === courseId);

          const validQuizzes = await Promise.all(
            sortedQuizzes
              .filter((q) => q.type === "mcq")
              .map(async (quiz) => {
                if (
                  !quiz ||
                  !quiz.courseId ||
                  !quiz.quizId ||
                  typeof quiz.courseId !== "string" ||
                  typeof quiz.quizId !== "string"
                ) {
                  console.warn(`Invalid quiz data:`, quiz);
                  return null;
                }

                if (
                  retake &&
                  !userQuizzes.some(
                    (uq) =>
                      uq.quizId === quiz.quizId &&
                      uq.courseId === quiz.courseId,
                  )
                ) {
                  return null;
                }

                return quiz;
              }),
          ).then((results) =>
            results.filter(
              (quiz) => quiz !== null && quiz.questions.length > 0,
            ),
          );

          if (validQuizzes.length === 0) {
            console.warn(
              retake
                ? "No quizzes eligible for retake"
                : "No valid MCQ quizzes found",
            );
            setErrorMessage(
              retake
                ? "No quizzes available for retake."
                : "No valid MCQ quizzes found.",
            );
            setLoading(false);
            return;
          }

          console.log("Valid MCQ quizzes:", validQuizzes.length);
          const completionStatus = {};
          const resultsStatus = {};
          const fetchedQuizResults = {};

          await Promise.all(
            validQuizzes.map(async (quiz) => {
              const quizCompletedRef = doc(
                firestore,
                "users",
                currentUserUid,
                "quizCompletion",
                `${quiz.courseId}_${quiz.chapterId}_${quiz.quizId}`,
              );
              const quizResultDocRef = doc(
                firestore,
                quiz.isDevice
                  ? `quizResults/${currentUserUid}/devices/${quiz.courseId}/quizzes/${quiz.quizId}`
                  : `quizResults/${currentUserUid}/courses/${quiz.courseId}/chapters/${quiz.chapterId}/quizzes/${quiz.quizId}`,
              );
              const [quizCompletedDoc, quizResultDoc] = await Promise.all([
                getDoc(quizCompletedRef),
                getDoc(quizResultDocRef),
              ]);

              completionStatus[quiz.quizId] = quizCompletedDoc.exists();
              resultsStatus[quiz.quizId] = quizCompletedDoc.exists();

              if (quizResultDoc.exists()) {
                const resultData = quizResultDoc.data();
                const resultsArray = Array(resultData.total_questions)
                  .fill()
                  .map((_, index) => ({
                    correct: index < resultData.correct_answers,
                    marks: index < resultData.correct_answers ? 10 : 0,
                    quizId: quiz.quizId,
                  }));
                fetchedQuizResults[quiz.quizId] = resultsArray;
              }
            }),
          );

          setHasCompletedQuiz(completionStatus);
          setShowFinalResults(resultsStatus);
          setQuizResults(fetchedQuizResults);
          setQuizzes(validQuizzes);
          setSelectedAnswers(
            validQuizzes.reduce(
              (acc, quiz) => ({
                ...acc,
                [quiz.quizId]: {},
              }),
              {},
            ),
          );
          setShowQuizDialog(true);
        } else {
          console.log("Fetching single MCQ quiz:", quizId);
          if (!courseId || (!chapterId && !device) || !quizId) {
            console.error(
              "Missing courseId, chapterId/device, or quizId in URL",
            );
            setErrorMessage("Invalid quiz parameters.");
            setLoading(false);
            return;
          }

          const quizCompletedRef = doc(
            firestore,
            "users",
            currentUserUid,
            "quizCompletion",
            `${courseId}_${chapterId || "device"}_${quizId}`,
          );
          const quizResultDocRef = doc(
            firestore,
            device
              ? `quizResults/${currentUserUid}/devices/${courseId}/quizzes/${quizId}`
              : `quizResults/${currentUserUid}/courses/${courseId}/chapters/${chapterId}/quizzes/${quizId}`,
          );
          const quizDocRef = doc(
            firestore,
            device ? `products/${courseId}/quiz` : `courses/${courseId}/quiz`,
            quizId,
          );
          const [quizCompletedDoc, quizResultDoc, quizDocSnap] =
            await Promise.all([
              getDoc(quizCompletedRef),
              getDoc(quizResultDocRef),
              getDoc(quizDocRef),
            ]);

          if (!quizDocSnap.exists()) {
            console.error("Quiz document does not exist:", quizId);
            setErrorMessage("Quiz not found.");
            setLoading(false);
            return;
          }

          const quizData = quizDocSnap.data();
          if (!quizData.questions || !Array.isArray(quizData.questions)) {
            console.warn(`Quiz ${quizId} has no valid questions`);
            setErrorMessage("This quiz has no questions.");
            setLoading(false);
            return;
          }

          if (device && quizData.isPersonalStudy !== false) {
            console.warn(
              `Quiz ${quizId} is not an MCQ (isPersonalStudy: ${quizData.isPersonalStudy})`,
            );
            setErrorMessage("This quiz is not an MCQ quiz.");
            setLoading(false);
            return;
          }

          let chapterName = device
            ? courseName || "Device Quizzes"
            : "Unknown Chapter";
          if (!device && chapterId !== "unknown") {
            const chapterDocRef = doc(
              firestore,
              "courses",
              courseId,
              "chapters",
              chapterId,
            );
            const chapterDocSnap = await getDoc(chapterDocRef);
            chapterName = chapterDocSnap.exists()
              ? chapterDocSnap.data().title || "Unknown Chapter"
              : "Unknown Chapter";
          }

          const quiz = {
            courseId,
            chapterId: chapterId || "device",
            quizId,
            courseName,
            chapterName,
            questions: quizData.questions.map((question) => ({
              question: question.question,
              options: question.options,
              correctAnswer: question.correctAnswer,
            })),
            type: "mcq",
            isDevice: !!device,
          };

          setQuizzes([quiz]);
          setAllQuizzes([...sortedQuizzes]);
          setSelectedAnswers({
            [quizId]: {},
          });

          if (quizCompletedDoc.exists()) {
            setHasCompletedQuiz({ [quizId]: true });
            setShowFinalResults({ [quizId]: true });
          }

          if (quizResultDoc.exists()) {
            const resultData = quizResultDoc.data();
            const resultsArray = Array(resultData.total_questions)
              .fill()
              .map((_, index) => ({
                correct: index < resultData.correct_answers,
                marks: index < resultData.correct_answers ? 10 : 0,
                quizId,
              }));
            setQuizResults({
              [quizId]: resultsArray,
            });
          }

          const index = sortedQuizzes.findIndex(
            (q) =>
              q.quizId === quizId &&
              q.courseId === courseId &&
              q.type === "mcq",
          );
          setCurrentQuizIndex(index >= 0 ? index : 0);
        }
      } catch (error) {
        console.error("Error fetching quizzes:", error);
        setErrorMessage("An error occurred while fetching quizzes.");
        setQuizzes([]);
        setAllQuizzes([]);
      } finally {
        setLoading(false);
      }
    };

    fetchQuizzes();
  }, [
    courseId,
    chapterId,
    quizId,
    courseName,
    retake,
    allQuiz,
    device,
    currentUserUid,
    courseTitle,
    showToast,
  ]);

  useEffect(() => {
    const saveQuizResults = async (quiz) => {
      if (
        !showFinalResults[quiz.quizId] ||
        !quizResults[quiz.quizId] ||
        !currentUserUid
      ) {
        return;
      }

      try {
        const quizResult = {
          courseId: quiz.courseId,
          chapterId: quiz.chapterId,
          quizId: quiz.quizId,
          quiz_obtained_marks: quizResults[quiz.quizId].reduce(
            (sum, result) => sum + result.marks,
            0,
          ),
          quiz_total_marks: quizResults[quiz.quizId].length * 10,
          timestamp: new Date(),
          isDevice: quiz.isDevice || false,
        };

        const userDocRef = doc(firestore, "users", currentUserUid);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const quizzes = userData.quizzes || [];
          const quizIndex = quizzes.findIndex(
            (q) => q.quizId === quiz.quizId && q.courseId === quiz.courseId,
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

        const quizCompletedRef = doc(
          firestore,
          "users",
          currentUserUid,
          "quizCompletion",
          `${quiz.courseId}_${quiz.chapterId}_${quiz.quizId}`,
        );
        await setDoc(quizCompletedRef, {
          completed: true,
          timestamp: new Date(),
        });

        const quizResultDocRef = doc(
          firestore,
          quiz.isDevice
            ? `quizResults/${currentUserUid}/devices/${quiz.courseId}/quizzes/${quiz.quizId}`
            : `quizResults/${currentUserUid}/courses/${quiz.courseId}/chapters/${quiz.chapterId}/quizzes/${quiz.quizId}`,
        );
        await setDoc(quizResultDocRef, {
          quiz_obtained_marks: quizResult.quiz_obtained_marks,
          quiz_total_marks: quizResult.quiz_total_marks,
          correct_answers: quizResults[quiz.quizId].filter(
            (result) => result.correct,
          ).length,
          total_questions: quizResults[quiz.quizId].length,
          timestamp: new Date(),
          isDevice: quiz.isDevice,
        });

        setHasCompletedQuiz((prev) => ({
          ...prev,
          [quiz.quizId]: true,
        }));
        showToast("Quiz results saved successfully", "success");
      } catch (error) {
        console.error("Error saving quiz results:", error);
        showToast("Failed to save quiz results", "error");
      }
    };

    const checkCompletion = async (quiz) => {
      try {
        if (quiz.isDevice) {
          const synced = await syncUserDeviceCompletion(
            firestore,
            currentUserUid,
            quiz.courseId,
          );
          const isFullyComplete = synced.status === "completed";
          setIsComplete(isFullyComplete);
          if (isFullyComplete) {
            showToast("Device marked as completed!", "success");
            if (currentQuizIndex === allQuizzes.length - 1) {
              // Wait for user to click Unlock — do not auto-open certificate
              setShowCompleteDialog(true);
            }
          }
          return;
        }

        let chapters = [];
        let mcqsQuizzesRef, mcqsResultsBasePath;
        let fillInBlanksQuizzesRef, fillInBlanksResultsBasePath;

        {
          const chaptersRef = collection(
            firestore,
            `courses/${quiz.courseId}/chapters`,
          );
          const chaptersQuery = query(chaptersRef, orderBy("chapterNo", "asc"));
          const chaptersSnapshot = await getDocs(chaptersQuery);
          chapters = chaptersSnapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          mcqsQuizzesRef = collection(
            firestore,
            `courses/${quiz.courseId}/quiz`,
          );
          fillInBlanksQuizzesRef = collection(
            firestore,
            `courses/${quiz.courseId}/fillinblanks`,
          );
        }

        // Check if all chapters/topics are completed
        let allContentCompleted = true;
        const userDocRef = doc(firestore, "users", currentUserUid);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const completedContent = quiz.isDevice
            ? userData.completedDeviceTopics || []
            : userData.completedChapters || [];

          if (quiz.isDevice) {
            // For devices, check if all topics are completed
            const topicsRef = collection(
              firestore,
              `products/${quiz.courseId}/topics`,
            );
            const topicsSnapshot = await getDocs(topicsRef);
            const allTopicIds = topicsSnapshot.docs.map((doc) => doc.id);
            allContentCompleted = allTopicIds.every((topicId) =>
              completedContent.includes(topicId),
            );
          } else {
            // For courses, check if all chapters are completed
            const allChapterIds = chapters.map((chapter) => chapter.id);
            allContentCompleted = allChapterIds.every((chapterId) =>
              completedContent.includes(chapterId),
            );
          }
        } else {
          allContentCompleted = false;
        }

        let allMcqsPassed = true;
        let allFillInBlanksPassed = true;

        for (const chapter of chapters) {
          const chapterId = chapter.id;
          const mcqsResultsPath = quiz.isDevice
            ? mcqsResultsBasePath
            : `quizResults/${currentUserUid}/courses/${quiz.courseId}/chapters/${chapterId}/quizzes`;
          const mcqsSnapshot = await getDocs(mcqsQuizzesRef);
          for (const quizDoc of mcqsSnapshot.docs) {
            const qId = quizDoc.id;
            const quizData = quizDoc.data();
            if (!quiz.isDevice && quizData.chapterId !== chapterId) continue;
            if (quizData.isPersonalStudy) continue;
            const quizResultsRef = doc(firestore, mcqsResultsPath, qId);
            const quizResultDoc = await getDoc(quizResultsRef);
            if (!quizResultDoc.exists()) {
              allMcqsPassed = false;
              continue;
            }
            const quizResult = quizResultDoc.data();
            const scorePercentage =
              (quizResult.quiz_obtained_marks / quizResult.quiz_total_marks) *
              100;
            if (scorePercentage < 70) {
              allMcqsPassed = false;
            }
          }

          const fillInBlanksResultsPath = quiz.isDevice
            ? fillInBlanksResultsBasePath
            : `quizResults/${currentUserUid}/courses/${quiz.courseId}/chapters/${chapterId}/fillinblanks`;
          const fillInBlanksSnapshot = await getDocs(fillInBlanksQuizzesRef);
          for (const quizDoc of fillInBlanksSnapshot.docs) {
            const qId = quizDoc.id;
            const quizData = quizDoc.data();
            if (!quiz.isDevice && quizData.chapterId !== chapterId) continue;
            const quizResultsRef = doc(firestore, fillInBlanksResultsPath, qId);
            const quizResultDoc = await getDoc(quizResultsRef);
            if (!quizResultDoc.exists()) {
              allFillInBlanksPassed = false;
              continue;
            }
            const quizResult = quizResultDoc.data();
            const scorePercentage =
              (quizResult.quiz_obtained_marks / quizResult.quiz_total_marks) *
              100;
            if (scorePercentage < 70) {
              allFillInBlanksPassed = false;
            }
          }
        }

        const isFullyComplete = allMcqsPassed && allFillInBlanksPassed;
        setIsComplete(isFullyComplete);

        if (isFullyComplete) {
          await updateDoc(userDocRef, {
            [quiz.isDevice ? "completedDevices" : "completedCourses"]:
              arrayUnion(quiz.courseId),
            [quiz.isDevice
              ? "completedDevicesQuizRequired"
              : "completedCoursesQuizRequired"]: arrayRemove(quiz.courseId),
          });
          showToast("Device/Course marked as completed!", "success");
          if (currentQuizIndex === allQuizzes.length - 1) {
            // Wait for user to click Unlock — do not auto-open certificate
            setShowCompleteDialog(true);
          }
        } else if (allContentCompleted) {
          // Only add to quizRequired arrays if all content (chapters/topics) is completed
          const userData = userDoc.exists() ? userDoc.data() : {};
          const completedArray = quiz.isDevice
            ? userData.completedDevices || []
            : userData.completedCourses || [];
          const quizRequiredArray = quiz.isDevice
            ? userData.completedDevicesQuizRequired || []
            : userData.completedCoursesQuizRequired || [];
          // if (!completedArray.includes(quiz.courseId) && !quizRequiredArray.includes(quiz.courseId)) {
          //   await updateDoc(userDocRef, {
          //     [quiz.isDevice ? "completedDevicesQuizRequired" : "completedCoursesQuizRequired"]: arrayUnion(quiz.courseId)
          //   });
          //   showToast("Added to quiz-required list since all content is completed", "info");
          // }
        }
      } catch (error) {
        console.error("Error checking completion:", error);
        showToast("Failed to check completion", "error");
        setIsComplete(false);
      }
    };

    const currentQuiz =
      quizzes.find((q) => q.quizId === quizId) || allQuizzes[currentQuizIndex];
    if (
      currentQuiz &&
      showFinalResults[currentQuiz.quizId] &&
      quizResults[currentQuiz.quizId]
    ) {
      saveQuizResults(currentQuiz);
      checkCompletion(currentQuiz);
    }
  }, [
    showFinalResults,
    quizResults,
    currentQuizIndex,
    quizzes,
    allQuizzes,
    quizId,
    currentUserUid,
    showToast,
  ]);

  const handleAnswerClick = (quizId, questionIndex, option) => {
    if (
      selectedAnswers[quizId]?.[questionIndex] !== undefined ||
      (hasCompletedQuiz[quizId] && !allQuiz && !retake) ||
      showFinalResults[quizId]
    ) {
      return;
    }

    const quiz = quizzes.find((q) => q.quizId === quizId);
    const isCorrect = quiz.questions[questionIndex].correctAnswer === option;
    const marks = isCorrect ? 10 : 0;

    setSelectedAnswers((prev) => ({
      ...prev,
      [quizId]: {
        ...prev[quizId],
        [questionIndex]: option,
      },
    }));

    setQuizResults((prev) => ({
      ...prev,
      [quizId]: [
        ...(prev[quizId] || []),
        { correct: isCorrect, marks, quizId },
      ],
    }));
  };

  const handleQuizSelect = (quiz) => {
    setShowQuizDialog(false);
    const path =
      quiz.type === "mcq"
        ? `/quiz-MCQS/${quiz.courseId}/${quiz.chapterId}/${quiz.quizId}/${quiz.courseName}${quiz.isDevice ? "/device" : ""}`
        : `/quiz-Fill-in-the-blanks/${quiz.courseId}/${quiz.chapterId}/${quiz.quizId}/${quiz.courseName}${quiz.isDevice ? "/device" : ""}`;
    navigate(path);
    setCurrentQuizIndex(
      allQuizzes.findIndex(
        (q) =>
          q.quizId === quiz.quizId &&
          q.courseId === quiz.courseId &&
          q.type === quiz.type,
      ),
    );
  };

  const handleNextQuiz = async (quiz) => {
    try {
      let nextIndex = currentQuizIndex + 1;
      let nextQuiz = null;

      while (nextIndex < allQuizzes.length) {
        if (allQuizzes[nextIndex].type !== "personalStudy") {
          nextQuiz = allQuizzes[nextIndex];
          break;
        }
        nextIndex++;
      }

      if (nextQuiz) {
        const path =
          nextQuiz.type === "mcq"
            ? `/quiz-MCQS/${nextQuiz.courseId}/${nextQuiz.chapterId}/${nextQuiz.quizId}/${nextQuiz.courseName}${nextQuiz.isDevice ? "/device" : ""}`
            : `/quiz-Fill-in-the-blanks/${nextQuiz.courseId}/${nextQuiz.chapterId}/${nextQuiz.quizId}/${nextQuiz.courseName}${nextQuiz.isDevice ? "/device" : ""}`;
        navigate(path);
        setCurrentQuizIndex(nextIndex);
        setShowFinalResults((prev) => ({
          ...prev,
          [quiz.quizId]: false,
        }));
        if (quiz.type === "mcq") {
          setSelectedAnswers((prev) => ({
            ...prev,
            [quiz.quizId]: {},
          }));
        }
      } else {
        setShowQuizDialog(true);
        if (isComplete) {
          // Wait for user to click Unlock — do not auto-open certificate
          setShowCompleteDialog(true);
        }
      }
    } catch (error) {
      console.error("Error navigating to next quiz:", error);
      showToast("Failed to navigate to next quiz", "error");
      setShowQuizDialog(true);
    }
  };

  const generateCertificateImage = useCallback(async () => {
    if (!userName || !courseTitle) {
      showToast("Missing user name or course title", "error");
      return;
    }

    setLoading(true);
    let enterpriseName = null;
    let enterpriseLogoUrl = null;
    const isStudent = localStorage.getItem("isStudent") === "true";
    const instituteId = localStorage.getItem("instituteId");
    if (isStudent && instituteId) {
      try {
        const instituteSnap = await getDoc(
          doc(firestore, "Institutional", instituteId),
        );
        if (instituteSnap.exists()) {
          const data = instituteSnap.data();
          const licenseType = (
            data.LicenseType ||
            data.licenseType ||
            ""
          ).toString();
          if (licenseType.includes("Enterprise")) {
            enterpriseName = data.organizationName || "";
            enterpriseLogoUrl = data.organizationLogo || "";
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
        const displayName =
          userName.length > 14 ? userName.substring(0, 14) : userName;
        ctx.fillText(displayName, 400, 360);

        ctx.font = "bold 16px Poppins, Arial, sans-serif";
        ctx.fillStyle = "#DB5C00";
        ctx.fillText(courseTitle, 400, 470);

        ctx.font = "bold 14px Poppins, Arial, sans-serif";
        ctx.fillStyle = "white";
        ctx.fillText(
          new Date().toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
          400,
          550,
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
              setShowCertificateDialog(true);
              showToast("Certificate generated", "success");
              setLoading(false);
            };
            logoImg.onerror = () => {
              if (enterpriseName) {
                ctx.font = "bold 20px Poppins, Arial, sans-serif";
                ctx.fillStyle = "#333";
                ctx.fillText(enterpriseName, 400, 130);
              }
              setCertificateImage(canvas.toDataURL("image/png", 0.9));
              setShowCertificateDialog(true);
              showToast("Certificate generated", "success");
              setLoading(false);
            };
            logoImg.src = enterpriseLogoUrl;
          } else if (enterpriseName) {
            ctx.font = "bold 20px Poppins, Arial, sans-serif";
            ctx.fillStyle = "#333";
            ctx.fillText(enterpriseName, 400, 130);
            setCertificateImage(canvas.toDataURL("image/png", 0.9));
            setShowCertificateDialog(true);
            showToast("Certificate generated", "success");
            setLoading(false);
          } else {
            setCertificateImage(canvas.toDataURL("image/png", 0.9));
            setShowCertificateDialog(true);
            showToast("Certificate generated", "success");
            setLoading(false);
          }
        };

        if (enterpriseName || enterpriseLogoUrl) {
          drawEnterpriseOverlay();
        } else {
          setCertificateImage(canvas.toDataURL("image/png", 0.9));
          setShowCertificateDialog(true);
          showToast("Certificate generated", "success");
          setLoading(false);
        }
      } catch (error) {
        console.error("Certificate generation error:", error);
        showToast("Failed to generate certificate", "error");
        setCertificateError("Failed to generate certificate");
        setShowCertificateDialog(true);
        setLoading(false);
      }
    };
    img.onerror = () => {
      showToast("Failed to load certificate template", "error");
      setCertificateError("Failed to load template");
      setShowCertificateDialog(true);
      setLoading(false);
    };
  }, [userName, courseTitle, showToast]);

  const handleSaveAndDownload = useCallback(async () => {
    if (!certificateImage || !currentUserUid || !courseId) {
      showToast("Missing certificate data", "error");
      return;
    }

    try {
      setLoading(true);
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "px",
        format: [800, 600],
      });
      pdf.addImage(certificateImage, "PNG", 0, 0, 800, 600);
      const pdfBlob = pdf.output("blob");
      const fileName = `${userName.replace(/[^a-zA-Z0-9]/g, "_")}_certificate.pdf`;

      const certificateApplicationsRef = collection(
        firestore,
        "certificateApplications",
      );
      const certDocRef = await addDoc(certificateApplicationsRef, {
        userId: currentUserUid,
        courseId,
        courseTitle,
        progress: 100,
        status: "pending",
        appliedAt: new Date().toISOString(),
        isDevice: !!device,
        deviceId: device ? courseId : null,
      });

      const storageRef = ref(
        storage,
        `certificates/${certDocRef.id}/${fileName}`,
      );
      await uploadBytes(storageRef, pdfBlob);
      const downloadUrl = await getDownloadURL(storageRef);

      await updateDoc(
        doc(firestore, "certificateApplications", certDocRef.id),
        {
          status: "approved",
          certificateUrl: downloadUrl,
        },
      );

      pdf.save(fileName);
      showToast("Certificate saved and downloaded", "success");
      setShowCompleteDialog(false);
      setShowCertificateDialog(false);
      setCertificateImage(null);
      setCertificateError(null);
      navigate(device ? "/device-library" : "/courses");
    } catch (error) {
      console.error("Error saving certificate:", error);
      showToast("Failed to save certificate", "error");
    } finally {
      setLoading(false);
    }
  }, [
    certificateImage,
    currentUserUid,
    courseId,
    courseTitle,
    device,
    userName,
    showToast,
    navigate,
  ]);

  const handleUnlockCertificate = useCallback(async () => {
    if (!currentUserUid) {
      showToast("User not logged in", "error");
      return;
    }

    if (!isComplete) {
      showToast(
        "All quizzes must be completed with at least 70% to unlock the certificate",
        "error",
      );
      return;
    }

    try {
      setLoading(true);
      generateCertificateImage();
    } catch (error) {
      console.error("Error unlocking certificate:", error);
      showToast("Failed to unlock certificate", "error");
    } finally {
      setLoading(false);
    }
  }, [currentUserUid, isComplete, generateCertificateImage, showToast]);

  const handleCloseCertificateDialog = useCallback(() => {
    setShowCertificateDialog(false);
    setCertificateImage(null);
    setCertificateError(null);
  }, []);

  const truncateOption = (option) => {
    const screenWidth = window.innerWidth;
    if (screenWidth <= 768) {
      return option;
    }
    let maxLength = 50;

    if (screenWidth <= 1200) {
      maxLength = 50;
    }

    if (option.length <= maxLength) {
      return option;
    }

    let truncated = option.slice(0, maxLength);
    const lastSpaceIndex = truncated.lastIndexOf(" ");
    if (lastSpaceIndex !== -1) {
      truncated = truncated.slice(0, lastSpaceIndex);
    }
    return truncated + "...";
  };

  const renderFinalResults = (quiz) => {
    const totalMarks = quiz.questions.length * 10;
    const obtainedMarks =
      quizResults[quiz.quizId]?.reduce(
        (sum, result) => sum + result.marks,
        0,
      ) || 0;
    const percentage = ((obtainedMarks / totalMarks) * 100).toFixed(2);
    const passed = percentage >= 70;

    if (isComplete && currentQuizIndex === allQuizzes.length - 1) {
      return (
        <div className="courseDetailsSectionQuiz">
          <div className="courseDetailsSectionQuizResults" ref={dialogRef}>
            {isExploding && <ConfettiExplosion />}
            <div
              className="congratsCrossIcon"
              onClick={() => {
                setShowCompleteDialog(false);
                setShowCertificateDialog(false);
                setShowFinalResults((prev) => ({
                  ...prev,
                  [quiz.quizId]: false,
                }));
                if (allQuiz || retake) {
                  setShowQuizDialog(true);
                }
              }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 0 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 0 0 1.41-1.41L13.41 12l4.95-4.95a1 0 0 0 0-1.41z" />
              </svg>
            </div>
            <img width="50px" src={completed} alt="Completed" />
            <div className="congratsDilogHeading">
              <h2>
                {quiz.isDevice
                  ? "One Device Down"
                  : "You've Completed the Course"}
                <span>!</span>
              </h2>
            </div>
            <div className="congratsDilogText">
              <p style={{ textAlign: "left" }}>
                You've just mastered one of the most{" "}
                {quiz.isDevice
                  ? "advanced medical technologies"
                  : "rigorous, high-impact courses"}{" "}
                available anywhere.
              </p>
              <p style={{ textAlign: "left" }}>
                You didn't just complete a {quiz.isDevice ? "device" : "course"}
                , you earned a credential that shows your drive to lead, grow,
                and make a real impact.
              </p>
              <p style={{ textAlign: "left" }}>
                You didn't just learn, you leveled up, and we are beyond proud
                of your progress.
              </p>
            </div>
            <div className="overall_ship">
              <button
                onClick={() =>
                  navigate(quiz.isDevice ? "/device-library" : "/courses")
                }
                className="quizGalleryMcqsNextButton"
              >
                Explore More {quiz.isDevice ? "Devices" : "Courses"}
              </button>
              <button
                onClick={handleUnlockCertificate}
                className="quizGalleryMcqsRestartButton"
              >
                Unlock My Certificate
              </button>
              <button
                onClick={() => navigate("/userDashboard")}
                className="quizGalleryMcqsQuitButton"
              >
                Return to Dashboard
              </button>
            </div>
          </div>
          <Dialog
            open={showCertificateDialog}
            onClose={handleCloseCertificateDialog}
            maxWidth="md"
            fullWidth
            PaperProps={{
              style: {
                borderRadius: "12px",
                boxShadow: "0 4px 20px rgba(0, 0, 0, 0.1)",
                backgroundColor: "#f9fafb",
              },
            }}
          >
            <DialogTitle
              style={{
                backgroundColor: "#FFFFFF",
                color: "black",
                fontWeight: "600",
                padding: "16px 24px",
                borderTopLeftRadius: "12px",
                borderTopRightRadius: "12px",
                fontFamily: "Poppins, Arial, sans-serif",
                borderBottom: "1px solid #e5e7eb",
              }}
            >
              Certificate Preview
            </DialogTitle>
            <DialogContent
              style={{
                padding: "24px",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {certificateError ? (
                <p
                  style={{
                    fontFamily: "Poppins, Arial, sans-serif",
                    color: "#dc3545",
                    fontSize: "16px",
                  }}
                >
                  {certificateError}
                </p>
              ) : certificateImage ? (
                <img
                  src={certificateImage}
                  alt="Certificate Preview"
                  style={{
                    maxWidth: "100%",
                    height: "70vh",
                    maxHeight: "500px",
                    border: "2px solid #e5e7eb",
                    borderRadius: "8px",
                  }}
                />
              ) : (
                <p
                  style={{
                    fontFamily: "Poppins, Arial, sans-serif",
                    color: "#666",
                    fontSize: "16px",
                  }}
                >
                  Generating certificate...
                </p>
              )}
            </DialogContent>
            <DialogActions
              style={{
                padding: "16px 24px",
                borderTop: "1px solid #e5e7eb",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <Button
                onClick={handleCloseCertificateDialog}
                style={{
                  backgroundColor: "red",
                  color: "white",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  textTransform: "none",
                  fontWeight: "500",
                  fontFamily: "Poppins, Arial, sans-serif",
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveAndDownload}
                disabled={!certificateImage || !!certificateError}
                style={{
                  backgroundColor:
                    certificateImage && !certificateError
                      ? "#28a745"
                      : "#cccccc",
                  color: "white",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  textTransform: "none",
                  fontWeight: "500",
                  fontFamily: "Poppins, Arial, sans-serif",
                }}
              >
                Save & Download
              </Button>
            </DialogActions>
          </Dialog>
        </div>
      );
    }

    return (
      <div className="courseDetailsSectionQuiz">
        <div className="courseDetailsSectionQuizResults">
          <div
            className="congratsCrossIcon"
            onClick={() => {
              setShowFinalResults((prev) => ({
                ...prev,
                [quiz.quizId]: false,
              }));
              setHasCompletedQuiz((prev) => ({
                ...prev,
                [quiz.quizId]: true,
              }));
              if (allQuiz || retake) {
                setShowQuizDialog(true);
              }
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="red"
            >
              <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 0 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 0 0 1.41-1.41L13.41 12l4.95-4.95a1 0 0 0 0-1.41z" />
            </svg>
          </div>
          <h3>Quiz Results: {quiz.chapterName}</h3>
          {passed ? (
            <svg
              fill="green"
              width="64"
              height="64"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M12,2A10,10,0,1,0,22,12,10,10,0,0,0,12,2Zm5.676,8.237-6,5.5a1,1,0,0,1-1.383-.03l-3-3a1,1,0,1,1,1.414-1.414l2.323,2.323,5.294-4.853a1,1,0,1,1,1.352,1.474Z" />
            </svg>
          ) : (
            <svg
              width="54"
              height="54"
              viewBox="0 0 32 32"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M21.657,20.24 C22.048,20.63 22.048,21.27 21.657,21.66 C21.267,22.05 20.633,22.05 20.242,21.66 L16.006,17.42 L11.74,21.69 C11.346,22.08 10.708,22.08 10.314,21.69 C9.921,21.29 9.921,20.65 10.314,20.26 L14.58,15.99 L10.344,11.76 C9.953,11.37 9.953,10.73 10.344,10.34 C10.733,9.95 11.367,9.95 11.758,10.34 L15.994,14.58 L20.292,10.28 C20.686,9.89 21.323,9.89 21.717,10.28 C22.11,10.68 22.11,11.31 21.717,11.71 L17.42,16.01 L21.657,20.24 Z M16,0 C7.163,0 0,7.16 0,16 C0,24.84 7.163,32 16,32 C24.837,32 32,24.84 32,16 C32,7.16 24.837,0 16,0 Z"
                fill="red"
              />
            </svg>
          )}
          <p className="resultPercent">
            Result: <span>{percentage}%</span>
          </p>
          <p className={passed ? "text-green-600" : "text-red-600"}>
            {passed
              ? "Excellent work — you’ve passed this quiz with mastery!"
              : "You need at least 70% to pass -- review and try again!"}
          </p>
          <div className="overall_ship">
            {currentQuizIndex < allQuizzes.length - 1 ? (
              <button
                onClick={() => handleNextQuiz(quiz)}
                className="quizGalleryMcqsNextButton"
              >
                Next Quiz
              </button>
            ) : (
              <button
                onClick={() => handleNextQuiz(quiz)}
                className="quizGalleryMcqsNextButton"
              >
                {quiz.isDevice
                  ? "Finish Device Quizzes"
                  : "Finish Course Quizzes"}
              </button>
            )}
            {!isComplete && (
              <button
                onClick={() =>
                  navigate(
                    `/quiz/${quiz.courseId}/${quiz.courseName}${quiz.isDevice ? "/device" : ""}`,
                  )
                }
                className="quizGalleryMcqsRestartButton"
              >
                View Remaining Quizzes
              </button>
            )}
            <button
              onClick={() => {
                setQuizResults((prev) => ({
                  ...prev,
                  [quiz.quizId]: [],
                }));
                setSelectedAnswers((prev) => ({
                  ...prev,
                  [quiz.quizId]: {},
                }));
                setShowFinalResults((prev) => ({
                  ...prev,
                  [quiz.quizId]: false,
                }));
                setHasCompletedQuiz((prev) => ({
                  ...prev,
                  [quiz.quizId]: false,
                }));
                const quizCompletedRef = doc(
                  firestore,
                  "users",
                  currentUserUid,
                  "quizCompletion",
                  `${quiz.courseId}_${quiz.chapterId}_${quiz.quizId}`,
                );
                setDoc(quizCompletedRef, { completed: false }, { merge: true });
              }}
              className="quizGalleryMcqsRestartButton"
            >
              Redo Quiz
            </button>
            <button
              onClick={() => {
                setShowFinalResults((prev) => ({
                  ...prev,
                  [quiz.quizId]: false,
                }));
                setHasCompletedQuiz((prev) => ({
                  ...prev,
                  [quiz.quizId]: true,
                }));
                if (allQuiz || retake) {
                  setShowQuizDialog(true);
                }
              }}
              className="quizGalleryMcqsQuitButton"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderQuizDialog = () => {
    return (
      <div className="quizDialogOverlay">
        <div className="quizDialog">
          <div className="quizDialogHeader">
            <h2>{allQuiz ? "All Quizzes" : "Retake Quizzes"}</h2>
          </div>
          <div className="quizDialogList">
            {quizzes.length === 0 ? (
              <p>No quizzes available</p>
            ) : (
              quizzes.map((quiz, index) => (
                <div
                  key={index}
                  className="quizDialogItem"
                  onClick={() => handleQuizSelect(quiz)}
                >
                  <p>
                    {quiz.courseName} - {quiz.chapterName} (MCQS Quiz)
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (showCompleteDialog) {
      setIsExploding(true);
      const overlay = overlayRef.current;
      const dialog = dialogRef.current;
      if (overlay && dialog) {
        gsap.to(overlay, { duration: 0.2, opacity: 1 });
        gsap.to(dialog, { duration: 0.2, opacity: 1, scale: 1 });
      }
    }
  }, [showCompleteDialog]);

  if (loading) {
    return (
      <div>
        <Toaster />
        <LoaderMain />
      </div>
    );
  }

  const currentQuiz =
    quizzes.find((q) => q.quizId === quizId) || allQuizzes[currentQuizIndex];

  return (
    <div className="quizGalleryMcqsMain">
      <Toaster />
      {(allQuiz || retake) && showQuizDialog && renderQuizDialog()}
      {errorMessage ? (
        <div className="quizGalleryMcqs">
          <p>{errorMessage}</p>
        </div>
      ) : quizzes.length === 0 ? (
        <div className="quizGalleryMcqs">
          <p>No quizzes available</p>
        </div>
      ) : currentQuiz && currentQuiz.type === "mcq" ? (
        <div className="quizGalleryMcqs">
          {showFinalResults[currentQuiz.quizId] ? (
            <div className="quizGalleryMcqs_winner">
              {renderFinalResults(currentQuiz)}
            </div>
          ) : (
            <>
              <div className="quizGalleryMCQS">
                {currentQuiz.questions.map((mcq, qIndex) => (
                  <div key={qIndex}>
                    <div className="quizGalleryMcqsQuestionComp">
                      <div className="quizGalleryMcqsNumb">{qIndex + 1}</div>
                      <div className="quizGalleryMcqsQuestion">
                        <p>{mcq.question}</p>
                      </div>
                    </div>
                    <div className="quizGalleryMcqsOptionsComp">
                      <div className="quizGalleryMcqsOptionsEmptyLine">
                        <div className="quizGalleryMcqsOptionsLine"></div>
                      </div>
                      <div className="quizGalleryMcqsOptionsMain">
                        {mcq.options.map((option, oIndex) => {
                          const isSelected =
                            selectedAnswers[currentQuiz.quizId]?.[qIndex] ===
                            option;
                          const isCorrect = mcq.correctAnswer === option;
                          const displayText = truncateOption(option);
                          const selectedForQuestion =
                            selectedAnswers[currentQuiz.quizId]?.[qIndex];
                          const answeredThisQuestion =
                            selectedForQuestion !== undefined;
                          const pickedWrong =
                            answeredThisQuestion &&
                            selectedForQuestion !== mcq.correctAnswer;
                          const showCorrectReveal =
                            (pickedWrong && isCorrect) ||
                            (hasCompletedQuiz[currentQuiz.quizId] &&
                              isCorrect &&
                              !isSelected &&
                              !allQuiz &&
                              !retake);

                          let answerFeedbackImg = null;
                          if (isSelected) {
                            answerFeedbackImg = isCorrect ? right : wrong;
                          } else if (showCorrectReveal) {
                            answerFeedbackImg = right;
                          }

                          return (
                            <div
                              key={oIndex}
                              className="quizGalleryMcqsOptions"
                              onClick={() =>
                                handleAnswerClick(
                                  currentQuiz.quizId,
                                  qIndex,
                                  option,
                                )
                              }
                              style={{
                                cursor:
                                  selectedAnswers[currentQuiz.quizId]?.[
                                    qIndex
                                  ] !== undefined ||
                                  (hasCompletedQuiz[currentQuiz.quizId] &&
                                    !allQuiz &&
                                    !retake)
                                    ? "not-allowed"
                                    : "pointer",
                                opacity:
                                  (selectedAnswers[currentQuiz.quizId]?.[
                                    qIndex
                                  ] !== undefined ||
                                    (hasCompletedQuiz[currentQuiz.quizId] &&
                                      !allQuiz &&
                                      !retake)) &&
                                  !isSelected &&
                                  !isCorrect
                                    ? 0.5
                                    : 1,
                              }}
                            >
                              <div className="quizGalleryMcqsOptionsBox">
                                <div className="quizGalleryOptionsAnswerStack">
                                  {answerFeedbackImg && (
                                    <img
                                      src={answerFeedbackImg}
                                      alt={
                                        answerFeedbackImg === right
                                          ? "Correct"
                                          : "Incorrect"
                                      }
                                    />
                                  )}
                                </div>
                                <span
                                  className="option-text"
                                  data-tooltip={option}
                                >
                                  {displayText}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="quizGalleryMcqsButton">
                {!hasCompletedQuiz[currentQuiz.quizId] && (
                  <button
                    onClick={() => {
                      if (
                        Object.keys(selectedAnswers[currentQuiz.quizId] || {})
                          .length === currentQuiz.questions.length
                      ) {
                        setShowFinalResults((prev) => ({
                          ...prev,
                          [currentQuiz.quizId]: true,
                        }));
                        if (
                          isComplete &&
                          currentQuizIndex === allQuizzes.length - 1
                        ) {
                          // Wait for Unlock click — do not auto-open certificate
                          setShowCompleteDialog(true);
                        }
                      }
                    }}
                    disabled={
                      Object.keys(selectedAnswers[currentQuiz.quizId] || {})
                        .length !== currentQuiz.questions.length
                    }
                  >
                    End Quiz
                  </button>
                )}
                {hasCompletedQuiz[currentQuiz.quizId] && (
                  <button
                    onClick={() => {
                      setShowFinalResults((prev) => ({
                        ...prev,
                        [currentQuiz.quizId]: true,
                      }));
                      if (
                        isComplete &&
                        currentQuizIndex === allQuizzes.length - 1
                      ) {
                        // Wait for Unlock click — do not auto-open certificate
                        setShowCompleteDialog(true);
                      }
                    }}
                    className="quizGalleryMcqsShowResultsButton"
                  >
                    Show Results
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="quizGalleryMcqs">
          <p>No quiz selected.</p>
        </div>
      )}
    </div>
  );
}
