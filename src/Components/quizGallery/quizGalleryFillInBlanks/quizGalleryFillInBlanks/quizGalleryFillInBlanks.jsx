import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { firestore, storage } from "../../../../firebase";
import { doc, getDoc, setDoc, updateDoc, arrayUnion, collection, getDocs, addDoc, arrayRemove, query, orderBy, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import toast, { Toaster } from "react-hot-toast";
import { debounce } from "lodash";
import { syncUserDeviceCompletion } from "../../../../utils/deviceCompletion";
import "./quizGalleryFillInBlanks.css";
import LoaderMain from "../../../../customComponents/loader/loader";
import ConfettiExplosion from "react-confetti-explosion";
import gsap from "gsap";
import jsPDF from "jspdf";
import certificateTemplate from "../../../../assets/BMECertificate.png";
import { Dialog, DialogTitle, DialogContent, DialogActions, Button } from "@mui/material";
import completed from "../../../../assets/checked.png";

function normalizeFibAnswer(v) {
  return String(v ?? "")
    .trim()
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ");
}

function fibAnswersMatch(a, b) {
  return normalizeFibAnswer(a) === normalizeFibAnswer(b);
}

/** Numeric order: blank1, blank2, … blank10 (avoid lexicographic blank10 before blank2). */
function sortBlankOptionKeys(keys) {
  return [...keys].sort((a, b) => {
    const na = parseInt(String(a).replace(/\D/g, ""), 10);
    const nb = parseInt(String(b).replace(/\D/g, ""), 10);
    const ia = Number.isFinite(na) ? na : 0;
    const ib = Number.isFinite(nb) ? nb : 0;
    return ia - ib;
  });
}

/** Match controlled <select> value to an option (exact or normalized) so UI never sticks on placeholder. */
function resolveFibSelectDisplayValue(picked, rawOptions) {
  if (picked === "" || picked == null) return "";
  const list = rawOptions || [];
  const exact = list.find((o) => String(o) === String(picked));
  if (exact !== undefined) return exact;
  const fuzzy = list.find((o) => fibAnswersMatch(o, picked));
  if (fuzzy !== undefined) return fuzzy;
  return String(picked);
}

export default function QuizGalleryFillInBlanks() {
  const { courseId, chapterId, quizId, courseName, device, allQuiz, retake } = useParams();
  const navigate = useNavigate();
  const currentUserUid = localStorage.getItem("uid");
  const [allQuizzes, setAllQuizzes] = useState([]);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [fillInTheBlanks, setFillInTheBlanks] = useState([]);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizResults, setQuizResults] = useState({});
  const [showResults, setShowResults] = useState({});
  const [hasCompletedQuiz, setHasCompletedQuiz] = useState({});
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [showQuizDialog, setShowQuizDialog] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [showCertificateDialog, setShowCertificateDialog] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [certificateImage, setCertificateImage] = useState(null);
  const [certificateError, setCertificateError] = useState(null);
  const [userName, setUserName] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [isExploding, setIsExploding] = useState(false);
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const hasProcessedFIBReward = useRef(new Set());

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
    []
  );

  useEffect(() => {
    const currentQuiz = fillInTheBlanks.find(q => q.quizId === quizId) || allQuizzes[currentQuizIndex];
    if (!currentQuiz || !currentUserUid || !showResults[currentQuiz.quizId]) return;

    const quizIdd = currentQuiz.quizId;
    const fullQuizKey = `${currentQuiz.courseId}_${quizId}`;

    // Prevent double reward in same session
    if (hasProcessedFIBReward.current.has(fullQuizKey)) return;

    const results = quizResults[quizIdd] || calculateResults(quizIdd);
    if (!results || results.percentage < 70) return;

    hasProcessedFIBReward.current.add(fullQuizKey);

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
        const doneQuizzes = dailyActions.fib_done_quizzes || [];
        const count = Number(dailyActions.fib_quiz_count) || 0;
        const isCapped = dailyActions.fib_quiz === true;

        // Already claimed this quiz or reached daily cap?
        if (doneQuizzes.includes(fullQuizKey) || isCapped || count >= 2) {
          console.log("FIB reward skipped: already claimed or daily limit reached");
          return;
        }

        const basePointsRef = doc(firestore, "EPPoints", currentUserUid);
        const basePointsSnap = await getDoc(basePointsRef);
        const basePointsData = basePointsSnap.data();
        const basePoints = Number(basePointsData?.FillInTheeBlanksQuiz) || 20;

        // const basePoints = 20;
        const capReached = dailyEP >= 200;

        let pointsToVisible = 0;
        if (!capReached) {
          pointsToVisible = Math.min(basePoints, 200 - dailyEP);
        }

        const newDailyEP = dailyEP + pointsToVisible;
        const newTotalEP = totalEP + pointsToVisible;
        const newHiddenPoints = hiddenPoints + basePoints; // Always +20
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
            fib_quiz_count: newCount,
            fib_done_quizzes: [...doneQuizzes, fullQuizKey],
            fib_quiz: isNowCapped, // true after 2
          },
          dailyEP: newDailyEP,
          totalEP: newTotalEP,
          hiddenPoints: newHiddenPoints,     // Always +20
          tier: newTier,
          lastUpdated: serverTimestamp(),
          streakHistory: arrayUnion(
            {
              ep: basePoints,
              subtitle: "You completed a Fill-in-the-Blanks Quiz",
              timestamp: new Date(),
              title: "Completed a Fill-in-the-Blanks Quiz",
              type: "ep_earned"
            }
          )
        }, { merge: true });

        if (capReached) {
          console.log(`+20 EP earned (hidden only - cap reached)! Fill-in-the-Blanks Quiz ${newCount}/2 completed with ≥70%`);
          toast.success(`Amazing job on Fill-in-the-Blanks! (${newCount}/2)`);
        } else {
          console.log(`+${pointsToVisible} EP awarded! Fill-in-the-Blanks Quiz ${newCount}/2 completed with ≥70%`);
          toast.success(`+${pointsToVisible} EP! Amazing job on Fill-in-the-Blanks! (${newCount}/2)`);
        }

      } catch (err) {
        console.error("FIB quiz reward error:", err);
        hasProcessedFIBReward.current.delete(fullQuizKey); // Allow retry
      }
    })();
  }, [
    showResults,
    quizResults,
    currentQuizIndex,
    fillInTheBlanks,
    allQuizzes,
    quizId,
    currentUserUid
  ]);

  useEffect(() => {
    const fetchInitialData = async () => {
      if (!currentUserUid || !courseId) {
        console.error("Missing user ID or course/device ID", { currentUserUid, courseId });
        showToast("Missing user ID or course/device ID", "error");
        return;
      }

      try {
        setLoading(true);
        const userDocRef = doc(firestore, "users", currentUserUid);
        const docRef = device ? doc(firestore, "products", courseId) : doc(firestore, "courses", courseId);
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
          setCourseTitle(device ? entityDoc.data().productName || "Unknown Device" : entityDoc.data().title || "Unknown Course");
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
          chapters = [{ id: "device", chapterNo: 0, title: courseTitle || "Device Quizzes" }];
          const mcqsRef = collection(firestore, `products/${courseId}/quiz`);
          const fillInBlanksRef = collection(firestore, `products/${courseId}/fillinblanks`);
          const [mcqsSnapshot, fillInBlanksSnapshot] = await Promise.all([
            getDocs(mcqsRef),
            getDocs(fillInBlanksRef),
          ]);

          mcqsQuizzes = mcqsSnapshot.docs.map(doc => ({
            courseId,
            chapterId: "device",
            quizId: doc.id,
            courseName,
            chapterName: courseTitle || "Device Quizzes",
            questions: doc.data().questions || [],
            type: "mcq",
            isDevice: true,
          }));

          fillInBlanksQuizzes = fillInBlanksSnapshot.docs.map(doc => ({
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
          const chaptersRef = collection(firestore, `courses/${courseId}/chapters`);
          const chaptersQuery = query(chaptersRef, orderBy("chapterNo", "asc"));
          const chaptersSnapshot = await getDocs(chaptersQuery);
          chapters = chaptersSnapshot.docs.map(doc => ({
            id: doc.id,
            chapterNo: doc.data().chapterNo || 0,
            title: doc.data().title || `Chapter ${doc.data().chapterNo || doc.id}`,
          }));

          const mcqsPromises = chapters.map(chapter =>
            getDocs(collection(firestore, `courses/${courseId}/quiz`))
          );
          const fillInBlanksPromises = chapters.map(chapter =>
            getDocs(collection(firestore, `courses/${courseId}/fillinblanks`))
          );

          const mcqsSnapshots = await Promise.all(mcqsPromises);
          const fillInBlanksSnapshots = await Promise.all(fillInBlanksPromises);

          mcqsQuizzes = mcqsSnapshots.flatMap((snapshot, index) =>
            snapshot.docs
              .filter(doc => doc.data().chapterId === chapters[index].id)
              .map(doc => ({
                courseId,
                chapterId: chapters[index].id,
                quizId: doc.id,
                courseName,
                chapterName: chapters[index].title,
                questions: doc.data().questions || [],
                type: "mcq",
                isDevice: false,
              }))
          );

          fillInBlanksQuizzes = fillInBlanksSnapshots.flatMap((snapshot, index) =>
            snapshot.docs
              .filter(doc => doc.data().chapterId === chapters[index].id)
              .map(doc => ({
                courseId,
                chapterId: chapters[index].id,
                quizId: doc.id,
                courseName,
                chapterName: chapters[index].title,
                questions: doc.data().questions || [],
                type: "fillInTheBlanks",
                isDevice: false,
              }))
          );
        }

        const sortedQuizzes = [];
        chapters.sort((a, b) => a.chapterNo - b.chapterNo).forEach(chapter => {
          const chapterMcqs = mcqsQuizzes.filter(q => q.chapterId === chapter.id);
          const chapterFillInBlanks = fillInBlanksQuizzes.filter(q => q.chapterId === chapter.id);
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
            ? (userData.fillInBlanksQuizzes || []).filter(
              q => q && q.courseId === courseId && q.quiz_obtained_marks / q.quiz_total_marks * 100 < 70
            ).concat(
              (userData.quizzes || []).filter(
                q => q && q.courseId === courseId && q.quiz_obtained_marks / q.quiz_total_marks * 100 < 70
              )
            )
            : (userData.quizzes || []).concat(userData.fillInBlanksQuizzes || []).filter(q => q && q.courseId === courseId);

          const validQuizzes = await Promise.all(
            sortedQuizzes.map(async quiz => {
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

              if (retake && !userQuizzes.some(uq => uq.quizId === quiz.quizId && uq.courseId === quiz.courseId)) {
                return null;
              }

              return quiz;
            })
          ).then(results => results.filter(quiz => quiz !== null && quiz.questions.length > 0));

          if (validQuizzes.length === 0) {
            console.warn(retake ? "No quizzes eligible for retake" : "No valid quizzes found");
            setErrorMessage(retake ? "No quizzes available for retake." : "No valid quizzes found.");
            setLoading(false);
            return;
          }

          const completionStatus = {};
          const resultsStatus = {};
          const fetchedQuizResults = {};

          await Promise.all(
            validQuizzes.map(async (quiz) => {
              const collectionName = quiz.type === "mcq" ? "quizCompletion" : "fillInBlanksCompletion";
              const resultPath = quiz.type === "mcq" ? "quizzes" : "fillinblanks";
              const quizCompletedRef = doc(
                firestore,
                "users",
                currentUserUid,
                collectionName,
                `${quiz.courseId}_${quiz.chapterId}_${quiz.quizId}`
              );
              const quizResultDocRef = doc(
                firestore,
                quiz.isDevice
                  ? `quizResults/${currentUserUid}/devices/${quiz.courseId}/${resultPath}/${quiz.quizId}`
                  : `quizResults/${currentUserUid}/courses/${quiz.courseId}/chapters/${quiz.chapterId}/${resultPath}/${quiz.quizId}`
              );
              const [quizCompletedDoc, quizResultDoc] = await Promise.all([
                getDoc(quizCompletedRef),
                getDoc(quizResultDocRef),
              ]);

              completionStatus[quiz.quizId] = quizCompletedDoc.exists();
              resultsStatus[quiz.quizId] = quizCompletedDoc.exists();

              if (quizResultDoc.exists()) {
                const resultData = quizResultDoc.data();
                fetchedQuizResults[quiz.quizId] = {
                  totalBlanks: resultData.total_questions,
                  correctCount: resultData.correct_answers,
                  wrongCount: resultData.total_questions - resultData.correct_answers,
                  percentage: ((resultData.correct_answers / resultData.total_questions) * 100).toFixed(2),
                };
              }
            })
          );

          setHasCompletedQuiz(completionStatus);
          setShowResults(resultsStatus);
          setQuizResults(fetchedQuizResults);
          setFillInTheBlanks(validQuizzes.filter(q => q.type === "fillInTheBlanks"));
          setSelectedAnswers(
            validQuizzes.reduce((acc, quiz) => ({
              ...acc,
              [quiz.quizId]: quiz.type === "fillInTheBlanks"
                ? quiz.questions.map((q) => Array(q.correctAnswers?.length || 0).fill(""))
                : [],
            }), {})
          );
          setShowQuizDialog(true);
        } else {
          console.log("Fetching single fill-in-the-blanks quiz:", quizId);
          if (!courseId || (!chapterId && !device) || !quizId) {
            console.error("Missing courseId, chapterId/device, or quizId in URL");
            setErrorMessage("Invalid quiz parameters.");
            setLoading(false);
            return;
          }

          const quizDocRef = doc(firestore, device ? `products/${courseId}/fillinblanks` : `courses/${courseId}/fillinblanks`, quizId);
          const quizCompletedRef = doc(
            firestore,
            "users",
            currentUserUid,
            "fillInBlanksCompletion",
            `${courseId}_${chapterId || 'device'}_${quizId}`
          );
          const quizResultDocRef = doc(
            firestore,
            device
              ? `quizResults/${currentUserUid}/devices/${courseId}/fillinblanks/${quizId}`
              : `quizResults/${currentUserUid}/courses/${courseId}/chapters/${chapterId}/fillinblanks/${quizId}`
          );
          const [quizDocSnap, quizCompletedDoc, quizResultDoc] = await Promise.all([
            getDoc(quizDocRef),
            getDoc(quizCompletedRef),
            getDoc(quizResultDocRef),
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

          let chapterName = device ? courseName || "Device Quizzes" : "Unknown Chapter";
          if (!device && chapterId !== "unknown") {
            const chapterDocRef = doc(firestore, "courses", courseId, "chapters", chapterId);
            const chapterDocSnap = await getDoc(chapterDocRef);
            chapterName = chapterDocSnap.exists() ? chapterDocSnap.data().title || "Unknown Chapter" : "Unknown Chapter";
          }

          const quiz = {
            courseId,
            chapterId: chapterId || "device",
            quizId,
            courseName,
            chapterName,
            questions: quizData.questions.map((question) => ({
              question: question.question,
              text: question.text,
              options: question.options,
              correctAnswers: question.correctAnswers,
            })),
            type: "fillInTheBlanks",
            isDevice: !!device,
          };

          setFillInTheBlanks([quiz]);
          setAllQuizzes([...sortedQuizzes, quiz]);
          setSelectedAnswers({
            [quizId]: quiz.questions.map((q) => Array(q.correctAnswers?.length || 0).fill("")),
          });

          if (quizCompletedDoc.exists()) {
            setHasCompletedQuiz({ [quizId]: true });
            setShowResults({ [quizId]: true });
          }

          if (quizResultDoc.exists()) {
            const resultData = quizResultDoc.data();
            setQuizResults({
              [quizId]: {
                totalBlanks: resultData.total_questions,
                correctCount: resultData.correct_answers,
                wrongCount: resultData.total_questions - resultData.correct_answers,
                percentage: ((resultData.correct_answers / resultData.total_questions) * 100).toFixed(2),
              },
            });
          }

          const index = sortedQuizzes.findIndex(q => q.quizId === quizId && q.courseId === courseId && q.type === "fillInTheBlanks");
          setCurrentQuizIndex(index >= 0 ? index : 0);
        }
      } catch (error) {
        console.error("Error fetching quizzes:", error);
        setErrorMessage("An error occurred while fetching quizzes.");
        setFillInTheBlanks([]);
        setAllQuizzes([]);
      } finally {
        setLoading(false);
      }
    };

    fetchQuizzes();
  }, [courseId, chapterId, quizId, courseName, device, allQuiz, retake, currentUserUid, courseTitle, showToast]);

  useEffect(() => {
    const saveQuizResults = async (quiz) => {
      if (
        !showResults[quiz.quizId] ||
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
          quiz_obtained_marks: quizResults[quiz.quizId].correctCount * 10,
          quiz_total_marks: quizResults[quiz.quizId].totalBlanks * 10,
          timestamp: new Date(),
          isDevice: quiz.isDevice || false,
        };

        const userDocRef = doc(firestore, "users", currentUserUid);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const quizzes = userData.fillInBlanksQuizzes || [];
          const quizIndex = quizzes.findIndex(
            (q) => q.quizId === quiz.quizId && q.courseId === quiz.courseId
          );

          if (quizIndex !== -1) {
            quizzes[quizIndex] = quizResult;
            await updateDoc(userDocRef, { fillInBlanksQuizzes: quizzes });
          } else {
            await updateDoc(userDocRef, {
              fillInBlanksQuizzes: arrayUnion(quizResult),
            });
          }
        } else {
          await setDoc(userDocRef, {
            fillInBlanksQuizzes: [quizResult],
          });
        }

        const quizCompletedRef = doc(
          firestore,
          "users",
          currentUserUid,
          "fillInBlanksCompletion",
          `${quiz.courseId}_${quiz.chapterId}_${quiz.quizId}`
        );
        await setDoc(quizCompletedRef, {
          completed: true,
          timestamp: new Date(),
        });

        const quizResultDocRef = doc(
          firestore,
          quiz.isDevice
            ? `quizResults/${currentUserUid}/devices/${quiz.courseId}/fillinblanks/${quiz.quizId}`
            : `quizResults/${currentUserUid}/courses/${quiz.courseId}/chapters/${quiz.chapterId}/fillinblanks/${quiz.quizId}`
        );
        await setDoc(quizResultDocRef, {
          quiz_obtained_marks: quizResult.quiz_obtained_marks,
          quiz_total_marks: quizResult.quiz_total_marks,
          correct_answers: quizResults[quiz.quizId].correctCount,
          total_questions: quizResults[quiz.quizId].totalBlanks,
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
          }
          return;
        }

        let chapters = [];
        let mcqsQuizzesRef, mcqsResultsBasePath;
        let fillInBlanksQuizzesRef, fillInBlanksResultsBasePath;

        {
          const chaptersRef = collection(firestore, `courses/${quiz.courseId}/chapters`);
          const chaptersQuery = query(chaptersRef, orderBy("chapterNo", "asc"));
          const chaptersSnapshot = await getDocs(chaptersQuery);
          chapters = chaptersSnapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          mcqsQuizzesRef = collection(firestore, `courses/${quiz.courseId}/quiz`);
          fillInBlanksQuizzesRef = collection(firestore, `courses/${quiz.courseId}/fillinblanks`);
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
            const scorePercentage = (quizResult.quiz_obtained_marks / quizResult.quiz_total_marks) * 100;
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
            const scorePercentage = (quizResult.quiz_obtained_marks / quizResult.quiz_total_marks) * 100;
            if (scorePercentage < 70) {
              allFillInBlanksPassed = false;
            }
          }
        }

        const isFullyComplete = allMcqsPassed && allFillInBlanksPassed;
        setIsComplete(isFullyComplete);

        if (isFullyComplete) {
          const userDocRef = doc(firestore, "users", currentUserUid);
          await updateDoc(userDocRef, {
            [quiz.isDevice ? "completedDevices" : "completedCourses"]: arrayUnion(quiz.courseId),
            [quiz.isDevice ? "completedDevicesQuizRequired" : "completedCoursesQuizRequired"]: arrayRemove(quiz.courseId)
          });
          showToast("Device/Course marked as completed!", "success");
        } else {
          const userDocRef = doc(firestore, "users", currentUserUid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const completedArray = quiz.isDevice ? userData.completedDevices || [] : userData.completedCourses || [];
            const quizRequiredArray = quiz.isDevice ? userData.completedDevicesQuizRequired || [] : userData.completedCoursesQuizRequired || [];
            if (!completedArray.includes(quiz.courseId) && !quizRequiredArray.includes(quiz.courseId)) {
              await updateDoc(userDocRef, {
                [quiz.isDevice ? "completedDevicesQuizRequired" : "completedCoursesQuizRequired"]: arrayUnion(quiz.courseId)
              });
            }
          }
        }
      } catch (error) {
        console.error("Error checking completion:", error);
        showToast("Failed to check completion", "error");
        setIsComplete(false);
      }
    };

    const currentQuiz = fillInTheBlanks.find(q => q.quizId === quizId) || allQuizzes[currentQuizIndex];
    if (currentQuiz && showResults[currentQuiz.quizId] && quizResults[currentQuiz.quizId]) {
      saveQuizResults(currentQuiz);
      checkCompletion(currentQuiz);
    }
  }, [showResults, quizResults, currentQuizIndex, fillInTheBlanks, allQuizzes, quizId, currentUserUid, showToast]);

  const handleSelectChange = (quizId, questionIndex, blankIndex, value) => {
    if (
      hasCompletedQuiz[quizId] && !allQuiz && !retake ||
      showResults[quizId]
    ) {
      return;
    }

    setSelectedAnswers((prev) => ({
      ...prev,
      [quizId]: prev[quizId].map((answers, qIdx) =>
        qIdx === questionIndex
          ? answers.map((answer, bIdx) =>
            bIdx === blankIndex ? value : answer
          )
          : answers
      ),
    }));

    const selectElement = document.querySelector(
      `.quizGalleryFillInBlanksAnswer select[data-question-index="${questionIndex}"][data-blank-index="${blankIndex}"]`
    );
    if (selectElement) {
      if (value !== "") {
        selectElement.classList.add("selected");
      } else {
        selectElement.classList.remove("selected");
      }
    }
  };

  const calculateResults = (quizId) => {
    const quiz = fillInTheBlanks.find((q) => q.quizId === quizId);
    if (!quiz) return { totalBlanks: 0, correctCount: 0, wrongCount: 0, percentage: 0 };

    let totalBlanks = quiz.questions.reduce(
      (sum, q) => sum + (q.correctAnswers?.length || 0),
      0
    );
    let correctCount = 0;

    quiz.questions.forEach((question, questionIndex) => {
      (question.correctAnswers || []).forEach((correctAnswer, blankIndex) => {
        const picked = selectedAnswers[quizId]?.[questionIndex]?.[blankIndex];
        if (fibAnswersMatch(picked, correctAnswer)) {
          correctCount++;
        }
      });
    });

    const wrongCount = totalBlanks - correctCount;
    const percentage = totalBlanks ? ((correctCount / totalBlanks) * 100).toFixed(2) : 0;

    return { totalBlanks, correctCount, wrongCount, percentage };
  };

  const checkAllPreviousQuizzesPassed = async (currentQuiz) => {
    try {
      let chapters = [];
      let mcqsQuizzesRef, mcqsResultsBasePath;
      let fillInBlanksQuizzesRef, fillInBlanksResultsBasePath;

      if (currentQuiz.isDevice) {
        chapters = [{ id: "device" }];
        mcqsQuizzesRef = collection(firestore, `products/${currentQuiz.courseId}/quiz`);
        mcqsResultsBasePath = `quizResults/${currentUserUid}/devices/${currentQuiz.courseId}/quizzes`;
        fillInBlanksQuizzesRef = collection(firestore, `products/${currentQuiz.courseId}/fillinblanks`);
        fillInBlanksResultsBasePath = `quizResults/${currentUserUid}/devices/${currentQuiz.courseId}/fillinblanks`;
      } else {
        const chaptersRef = collection(firestore, `courses/${currentQuiz.courseId}/chapters`);
        const chaptersQuery = query(chaptersRef, orderBy("chapterNo", "asc"));
        const chaptersSnapshot = await getDocs(chaptersQuery);
        chapters = chaptersSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        mcqsQuizzesRef = collection(firestore, `courses/${currentQuiz.courseId}/quiz`);
        fillInBlanksQuizzesRef = collection(firestore, `courses/${currentQuiz.courseId}/fillinblanks`);
      }

      let allPreviousPassed = true;

      for (const chapter of chapters) {
        const chapterId = chapter.id;
        const mcqsResultsPath = currentQuiz.isDevice
          ? mcqsResultsBasePath
          : `quizResults/${currentUserUid}/courses/${currentQuiz.courseId}/chapters/${chapterId}/quizzes`;
        const mcqsSnapshot = await getDocs(mcqsQuizzesRef);
        for (const quizDoc of mcqsSnapshot.docs) {
          const qId = quizDoc.id;
          const quizData = quizDoc.data();
          if (!currentQuiz.isDevice && quizData.chapterId !== chapterId) continue;
          if (quizData.isPersonalStudy) continue;
          if (qId === currentQuiz.quizId && quizData.type === currentQuiz.type) continue; // Skip current quiz
          const quizResultsRef = doc(firestore, mcqsResultsPath, qId);
          const quizResultDoc = await getDoc(quizResultsRef);
          if (!quizResultDoc.exists()) {
            allPreviousPassed = false;
            continue;
          }
          const quizResult = quizResultDoc.data();
          const scorePercentage = (quizResult.quiz_obtained_marks / quizResult.quiz_total_marks) * 100;
          if (scorePercentage < 70) {
            allPreviousPassed = false;
          }
        }

        const fillInBlanksResultsPath = currentQuiz.isDevice
          ? fillInBlanksResultsBasePath
          : `quizResults/${currentUserUid}/courses/${currentQuiz.courseId}/chapters/${chapterId}/fillinblanks`;
        const fillInBlanksSnapshot = await getDocs(fillInBlanksQuizzesRef);
        for (const quizDoc of fillInBlanksSnapshot.docs) {
          const qId = quizDoc.id;
          const quizData = quizDoc.data();
          if (!currentQuiz.isDevice && quizData.chapterId !== chapterId) continue;
          if (qId === currentQuiz.quizId && quizData.type === currentQuiz.type) continue; // Skip current quiz
          const quizResultsRef = doc(firestore, fillInBlanksResultsPath, qId);
          const quizResultDoc = await getDoc(quizResultsRef);
          if (!quizResultDoc.exists()) {
            allPreviousPassed = false;
            continue;
          }
          const quizResult = quizResultDoc.data();
          const scorePercentage = (quizResult.quiz_obtained_marks / quizResult.quiz_total_marks) * 100;
          if (scorePercentage < 70) {
            allPreviousPassed = false;
          }
        }
      }

      return allPreviousPassed;
    } catch (error) {
      console.error("Error checking previous quizzes:", error);
      showToast("Failed to verify previous quiz results", "error");
      return false;
    }
  };

  const handleSubmit = async (quizId) => {
    const quiz = fillInTheBlanks.find((q) => q.quizId === quizId);
    if (!quiz) return;

    const isAllFilled = selectedAnswers[quizId]?.every((answers) =>
      answers.every((answer) => answer !== "")
    );

    if (!isAllFilled) {
      showToast("Please fill in all blanks before submitting!", "error");
      return;
    }

    const results = calculateResults(quizId);
    setQuizResults((prev) => ({
      ...prev,
      [quizId]: results,
    }));
    setShowResults((prev) => ({
      ...prev,
      [quizId]: true,
    }));

    // Check if this is the last quiz and all previous quizzes have >= 70%
    if (results.percentage >= 70 && currentQuizIndex === allQuizzes.length - 1) {
      const allPreviousPassed = await checkAllPreviousQuizzesPassed(quiz);
      if (allPreviousPassed) {
        setShowCompleteDialog(true);
        setIsComplete(true);
        // Do not generate certificate here; wait for user to click "Unlock your Certificate"
      }
    }
  };

  const handleNextQuiz = async (quiz) => {
    try {
      if (currentQuizIndex < allQuizzes.length - 1) {
        const nextQuiz = allQuizzes[currentQuizIndex + 1];
        const path = nextQuiz.type === "mcq"
          ? `/quiz-MCQS/${nextQuiz.courseId}/${nextQuiz.chapterId}/${nextQuiz.quizId}/${nextQuiz.courseName}${nextQuiz.isDevice ? '/device' : ''}`
          : `/quiz-Fill-in-the-blanks/${nextQuiz.courseId}/${nextQuiz.chapterId}/${nextQuiz.quizId}/${nextQuiz.courseName}${nextQuiz.isDevice ? '/device' : ''}`;
        navigate(path);
        setCurrentQuizIndex(currentQuizIndex + 1);
        setShowResults((prev) => ({
          ...prev,
          [quiz.quizId]: false,
        }));
        if (quiz.type === "fillInTheBlanks") {
          setSelectedAnswers((prev) => ({
            ...prev,
            [quiz.quizId]: quiz.questions.map((q) => Array(q.correctAnswers?.length || 0).fill("")),
          }));
        }
      } else {
        setShowQuizDialog(true);
        const allPreviousPassed = await checkAllPreviousQuizzesPassed(quiz);
        if (allPreviousPassed && quizResults[quiz.quizId]?.percentage >= 70) {
          setShowCompleteDialog(true);
          setIsComplete(true);
          // Do not generate certificate here; wait for user to click "Unlock your Certificate"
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
        const nameAt360 = (enterpriseName != null && enterpriseName !== "") ? enterpriseName : userName;
        const displayName = nameAt360.length > 14 ? nameAt360.substring(0, 14) : nameAt360;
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
              ctx.drawImage(logoImg, 100, 460, 120, 120);
             
              setCertificateImage(canvas.toDataURL("image/png", 0.9));
              setShowCertificateDialog(true);
              showToast("Certificate generated", "success");
              setLoading(false);
            };
            logoImg.onerror = () => {
             
              setCertificateImage(canvas.toDataURL("image/png", 0.9));
              setShowCertificateDialog(true);
              showToast("Certificate generated", "success");
              setLoading(false);
            };
            logoImg.src = enterpriseLogoUrl;
          } else if (enterpriseName) {
            ctx.font = "bold 20px Poppins, Arial, sans-serif";
            ctx.fillStyle = "#333";
            // ctx.fillText(enterpriseName, 400, 130);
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

      const certificateApplicationsRef = collection(firestore, "certificateApplications");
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

      const storageRef = ref(storage, `certificates/${certDocRef.id}/${fileName}`);
      await uploadBytes(storageRef, pdfBlob);
      const downloadUrl = await getDownloadURL(storageRef);

      await updateDoc(doc(firestore, "certificateApplications", certDocRef.id), {
        status: "approved",
        certificateUrl: downloadUrl,
      });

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
  }, [certificateImage, currentUserUid, courseId, courseTitle, device, userName, showToast, navigate]);

  const handleUnlockCertificate = useCallback(async () => {
    if (!currentUserUid) {
      showToast("User not logged in", "error");
      return;
    }

    if (!isComplete) {
      showToast("All quizzes must be completed with at least 70% to unlock the certificate", "error");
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

  const renderQuizDialog = () => {
    return (
      <div className="quizDialogOverlay">
        <div className="quizDialog">
          <div className="quizDialogHeader">
            <h2>{allQuiz ? "All Quizzes" : "Retake Quizzes"}</h2>
          </div>
          <div className="quizDialogList">
            {fillInTheBlanks.length === 0 ? (
              <p>No quizzes available.</p>
            ) : (
              fillInTheBlanks.map((quiz, index) => (
                <div
                  key={index}
                  className="quizDialogItem"
                  onClick={() => handleQuizSelect(quiz)}
                >
                  <p>
                    {quiz.courseName} - {quiz.chapterName || "Unnamed Chapter"} (Fill-in-the-Blanks Quiz)
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  };

  const handleQuizSelect = (quiz) => {
    const path = quiz.type === "mcq"
      ? `/quiz-MCQS/${quiz.courseId}/${quiz.chapterId}/${quiz.quizId}/${quiz.courseName}${quiz.isDevice ? '/device' : ''}`
      : `/quiz-Fill-in-the-blanks/${quiz.courseId}/${quiz.chapterId}/${quiz.quizId}/${quiz.courseName}${quiz.isDevice ? '/device' : ''}`;
    navigate(path);
    setCurrentQuizIndex(
      allQuizzes.findIndex(q => q.quizId === quiz.quizId && q.courseId === quiz.courseId && q.type === quiz.type)
    );
    setShowQuizDialog(false);
  };

  const renderFinalResults = (quiz) => {
    const results = quizResults[quiz.quizId] || calculateResults(quiz.quizId);
    const { totalBlanks, correctCount, wrongCount, percentage } = results;
    const passed = percentage >= 70;

    // Show completion dialog if this is the last quiz and all previous quizzes have >= 70%
    if (passed && currentQuizIndex === allQuizzes.length - 1 && isComplete) {
      return (
        <div className="courseDetailsSectionQuiz">
          <div className="courseDetailsSectionQuizResults" ref={dialogRef}>
            {isExploding && <ConfettiExplosion />}
            <div
              className="congratsCrossIcon"
              onClick={() => {
                setShowCompleteDialog(false);
                setShowCertificateDialog(false);
                setShowResults((prev) => ({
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
              <h2>{quiz.isDevice ? "One Device Down" : "You've Completed the Course"}<span>!</span></h2>
            </div>
            <div className="congratsDilogText">
              <p style={{ textAlign: "left" }}>
                You've just mastered one of the most {quiz.isDevice ? "advanced medical technologies" : "rigorous, high-impact courses"} available anywhere.
              </p>
              <p style={{ textAlign: "left" }}>
                You didn't just complete a {quiz.isDevice ? "device" : "course"}, you earned a credential that shows your drive to lead, grow, and make a real impact.
              </p>
              <p style={{ textAlign: "left" }}>
                You didn't just learn, you leveled up, and we are beyond proud of your progress.
              </p>
            </div>
            <div className="overall_ship">
              <button
                onClick={() => navigate(quiz.isDevice ? "/device-library" : "/courses")}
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
                borderTopLeftRadius: '12px',
                borderTopRightRadius: '12px',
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
                    height: '70vh',
                    maxHeight: '500px',
                    border: '2px solid #e5e7eb',
                    borderRadius: '8px',
                  }}
                />
              ) : (
                <p style={{ fontFamily: 'Poppins, Arial, sans-serif', color: '#666', fontSize: '16px' }}>
                  Generating certificate...
                </p>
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
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveAndDownload}
                disabled={!certificateImage || !!certificateError}
                style={{
                  backgroundColor: certificateImage && !certificateError ? '#28a745' : '#cccccc',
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
    }

    return (
      <div className="courseDetailsSectionQuiz">
        <div className="courseDetailsSectionQuizResults">
          <div
            className="congratsCrossIcon"
            onClick={() => {
              setShowResults((prev) => ({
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
          <h3>Quiz Results: {quiz.chapterName || "Unnamed Chapter"}</h3>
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
          <p className="quizResultSolved">Result: <span>{percentage}%</span></p>
          <p className={passed ? "text-green-600" : "text-red-600"}>
            {passed
              ? "Excellent work — you’ve passed this quiz with mastery!"
              : "You need at least 70% to pass — review and try again!"}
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
                {quiz.isDevice ? "Finish Device Quizzes" : "Finish Course Quizzes"}
              </button>
            )}
            {!isComplete && (
              <button
                onClick={() => navigate(`/quiz/${quiz.courseId}/${quiz.courseName}${quiz.isDevice ? '/device' : ''}`)}
                className="quizGalleryMcqsRestartButton"
              >
                View Remaining Quizzes
              </button>
            )}
            <button
              onClick={() => {
                setQuizResults((prev) => ({
                  ...prev,
                  [quiz.quizId]: null,
                }));
                setSelectedAnswers((prev) => ({
                  ...prev,
                  [quiz.quizId]: quiz.questions.map((q) => Array(q.correctAnswers?.length || 0).fill("")),
                }));
                setShowResults((prev) => ({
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
                  "fillInBlanksCompletion",
                  `${quiz.courseId}_${quiz.chapterId}_${quiz.quizId}`
                );
                setDoc(quizCompletedRef, { completed: false }, { merge: true });
              }}
              className="quizGalleryMcqsRestartButton"
            >
              Redo Quiz
            </button>
            <button
              onClick={() => {
                setShowResults((prev) => ({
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

  const currentQuiz = fillInTheBlanks.find(q => q.quizId === quizId) || allQuizzes[currentQuizIndex];

  return (
    <div className="quizGalleryFillInTheBalnksMain">
      <Toaster position="top-center" />
      {(allQuiz || retake) && showQuizDialog && renderQuizDialog()}
      {errorMessage ? (
        <div className="quizGalleryFillInTheBlanks">
          <p>{errorMessage}</p>
        </div>
      ) : fillInTheBlanks.length === 0 ? (
        <div className="quizGalleryFillInTheBlanks">
          <p>No quizzes available.</p>
        </div>
      ) : currentQuiz && currentQuiz.type === "fillInTheBlanks" ? (
        <div className="quizGalleryFillInTheBlanks">
          {showResults[currentQuiz.quizId] ? (
            <div className="quizGalleryFillInTheBlanks_winner">
              {renderFinalResults(currentQuiz)}
            </div>
          ) : (
            <>
              {(currentQuiz.questions || []).map((blanks, questionIndex) => {
                const blankCount = (blanks.text || []).filter((s) => s === "").length;
                const hasValidOptions = blanks.options && Object.keys(blanks.options).length >= blankCount;
                const showBlankAnswerFeedback =
                  Boolean(quizResults[currentQuiz.quizId]) &&
                  !showResults[currentQuiz.quizId];

                if (!hasValidOptions) {
                  console.warn(
                    `Question ${questionIndex + 1} has missing or invalid options:`,
                    blanks.options
                  );
                }

                return (
                  <div key={questionIndex}>
                    <div className="quizGalleryFillInTheBlanksQuestionComp">
                      <div className="quizGalleryMcqsNumb">{questionIndex + 1}</div>
                      {/* <p>{blanks.question}</p> */}
                    </div>
                    <div className="quizGalleryFillInBlanksAnswerComp">
                      <div className="quizGalleryMcqsOptionsEmptyLine">
                        <div className="quizGalleryMcqsOptionsLine"></div>
                      </div>
                      <div className="quizGalleryFillInBlanksAnswer">
                        <p>
                          {(blanks.text || []).map((segment, segmentIndex) => {
                            if (segment !== "") {
                              return <span key={segmentIndex}>{segment}</span>;
                            }
                            const blankIndex = blanks.text
                              .slice(0, segmentIndex)
                              .filter((s) => s === "").length;
                            const blankKeys = sortBlankOptionKeys(
                              Object.keys(blanks.options || {}).filter((key) =>
                                key.startsWith("blank")
                              )
                            );
                            const optionsKey = blankKeys[blankIndex] || `blank${blankIndex}`;
                            const rawOptions = blanks.options?.[optionsKey] || [];

                            if (!rawOptions.length) {
                              console.warn(
                                `No options found for question ${questionIndex + 1}, blank ${blankIndex + 1} (key: ${optionsKey}) in quiz ${currentQuiz.quizId}. Available keys: ${Object.keys(blanks.options || {}).join(', ')}`
                              );
                            }

                            const picked =
                              selectedAnswers[currentQuiz.quizId]?.[questionIndex]?.[blankIndex] ||
                              "";
                            const displayValue = resolveFibSelectDisplayValue(
                              picked,
                              rawOptions
                            );
                            const needsSyntheticOption =
                              displayValue !== "" &&
                              !rawOptions.some((o) => String(o) === String(displayValue));

                            const correctForBlank =
                              blanks.correctAnswers?.[blankIndex];
                            let resultClass = "";
                            if (
                              showBlankAnswerFeedback &&
                              displayValue !== "" &&
                              correctForBlank !== undefined &&
                              correctForBlank !== ""
                            ) {
                              resultClass = fibAnswersMatch(
                                displayValue,
                                correctForBlank
                              )
                                ? "select-correct"
                                : "select-wrong";
                            }

                            return (
                              <span key={segmentIndex}>
                                <select
                                  value={displayValue}
                                  onChange={(e) =>
                                    handleSelectChange(
                                      currentQuiz.quizId,
                                      questionIndex,
                                      blankIndex,
                                      e.target.value
                                    )
                                  }
                                  className={[
                                    displayValue ? "selected" : "",
                                    resultClass,
                                  ]
                                    .filter(Boolean)
                                    .join(" ")}
                                  disabled={
                                    (hasCompletedQuiz[currentQuiz.quizId] && !allQuiz && !retake) ||
                                    !rawOptions.length
                                  }
                                  data-question-index={questionIndex}
                                  data-blank-index={blankIndex}
                                >
                                  <option value="" disabled>
                                    {rawOptions.length ? "Select an option" : "No options available"}
                                  </option>
                                  {rawOptions.map((option, idx) => (
                                    <option key={idx} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                  {needsSyntheticOption ? (
                                    <option value={displayValue}>
                                      {displayValue}
                                    </option>
                                  ) : null}
                                  {!rawOptions.length ? (
                                    <option value="" disabled>
                                      No options available
                                    </option>
                                  ) : null}
                                </select>
                              </span>
                            );
                          })}
                        </p>
                        <div className="quizGalleryFillAnswerLine"></div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="buttonParentFill">
                {!hasCompletedQuiz[currentQuiz.quizId] && (
                  <button
                    onClick={() => handleSubmit(currentQuiz.quizId)}
                    className="saveFillInBlanks"
                    disabled={
                      !selectedAnswers[currentQuiz.quizId]?.every((answers) =>
                        answers.every((answer) => answer !== "")
                      )
                    }
                  >
                    Submit Answers
                  </button>
                )}
                {hasCompletedQuiz[currentQuiz.quizId] && (
                  <button
                    onClick={() => {
                      setShowResults((prev) => ({
                        ...prev,
                        [currentQuiz.quizId]: true,
                      }));
                      if (isComplete && currentQuizIndex === allQuizzes.length - 1) {
                        setShowCompleteDialog(true);
                      }
                    }}
                    className="saveFillInBlanks"
                  >
                    Show Results
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="quizGalleryFillInTheBlanks">
          <p>No quiz selected.</p>
        </div>
      )}
    </div>
  );
}