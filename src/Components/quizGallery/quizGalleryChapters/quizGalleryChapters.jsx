import { useNavigate, useParams } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import { collection, getDocs, query, orderBy, doc, getDoc, setDoc } from "firebase/firestore";
import "./quizGalleryChapters.css";
import { firestore } from "../../../firebase";
import ProductTour from "../../../customComponents/ProductTour/ProductTour";

export default function QuizGalleryChapters() {
  const navigate = useNavigate();
  const { courseName, courseId, device } = useParams();
  const [chapters, setChapters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState(null);
  const [quizList, setQuizList] = useState([]);
  const [dialogType, setDialogType] = useState(null); // 'mcq', 'personalStudy', or 'fillInBlanks'
  const [chapterStatuses, setChapterStatuses] = useState({});
  const [mcqQuizStatuses, setMcqQuizStatuses] = useState({});
  const [fillInBlanksQuizStatuses, setFillInBlanksQuizStatuses] = useState({});
  const [personalStudyQuizStatuses, setPersonalStudyQuizStatuses] = useState({});
  const [mcqTypeStatuses, setMcqTypeStatuses] = useState({});
  const [fillInBlanksTypeStatuses, setFillInBlanksTypeStatuses] = useState({});
  const [personalStudyTypeStatuses, setPersonalStudyTypeStatuses] = useState({});
  const [showTour, setShowTour] = useState(false);
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const currentUserUid = localStorage.getItem("uid");

 const getDynamicTourSteps = () => {
  if (isLoading || chapters.length === 0) {
    return []; // Don't show tour until data is loaded
  }

  const firstChapter = chapters[0];
  const steps = [
    {
      title: 'Ready to test your knowledge? This is the Quiz Gallery.',
      description: '',
      completePage: true,
      scrollPrecentage: 200,
    },
  ];

  let boxIndex = 1; // Tracks the actual nth-child position

  if (firstChapter.hasMCQs) {
    steps.push({
      selector: ` .quizGalleryChpatersBox:nth-child(${boxIndex})`,
      title: '',
      description: 'Quiz 1 gives you multiple-choice questions for quick checks.',
      position: 'right',
    });
    boxIndex++;
  }

  if (firstChapter.hasFillInBlanks) {
    steps.push({
      selector: `.quizGalleryChpatersBox:nth-child(${boxIndex})`,
      title: '',
      description: 'Quiz 2 uses fill-in-the-blanks for deeper recall.',
      position: 'left',
    });
    boxIndex++;
  }

  if (firstChapter.hasPersonalStudy) {
    steps.push({
      selector: `.quizGalleryChpatersBox:nth-child(${boxIndex})`,
      title: '',
      description: 'Quiz 3 is for personal study with open-ended and case-based questions for you to hide and memorize.',
      position: 'left',
    });
  }

  return steps;
};

  // Function to mark the quiz gallery tour as completed in Firestore
  const markTourCompleted = async () => {
    if (!currentUserUid) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", currentUserUid);
      await setDoc(userTutorialDocRef, { QuizGallery: true }, { merge: true });
      console.log("QuizGallery tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking quiz gallery tour as completed:", error);
    }
  };

  // Function to set QuizGallery to true when tour starts
  const markTourStarted = async () => {
    if (!currentUserUid) {
      console.error("No user ID found when marking tour started");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", currentUserUid);
      await setDoc(userTutorialDocRef, { QuizGallery: true }, { merge: true });
      console.log("QuizGallery field set to true when tour started");
    } catch (error) {
      console.error("Error setting QuizGallery to true:", error);
    }
  };

  // Check tour status from userTutorials collection
  useEffect(() => {
    console.log("Checking tour status for user:", currentUserUid);
    const checkTourStatus = async () => {
      if (!currentUserUid) {
        console.warn("No user ID found, disabling tour");
        setShowTour(false);
        return;
      }

      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", currentUserUid);
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          console.log("userTutorials document data:", tutorialData);
          setShowTour(!tutorialData.QuizGallery);
          console.log("Show tour set to:", !tutorialData.QuizGallery);
        } else {
          console.warn("userTutorials document not found for user:", currentUserUid);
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

  useEffect(() => {
    const fetchData = async () => {
      if (!currentUserUid) {
        console.error("No user UID found in localStorage");
        setChapters([]);
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        let allChapters = [];
        const quizzesByChapter = {};
        const statuses = {};
        const mcqStatuses = {};
        const fillInBlanksStatuses = {};
        const personalStudyStatuses = {};
        const mcqTypeStatusesTemp = {};
        const fillInBlanksTypeStatusesTemp = {};
        const personalStudyTypeStatusesTemp = {};

        if (device) {
          const productDocRef = doc(firestore, `products/${courseId}`);
          const productDoc = await getDoc(productDocRef);

          if (!productDoc.exists()) {
            console.error("Product document does not exist");
            setChapters([]);
            setIsLoading(false);
            return;
          }

          const virtualChapterId = "device";
          allChapters = [
            {
              id: virtualChapterId,
              title: courseName || "Device Quizzes",
              chapterNo: 1,
            },
          ];
          quizzesByChapter[virtualChapterId] = {
            hasMCQs: false,
            hasPersonalStudy: false,
            hasFillInBlanks: false,
            mcqQuizIds: [],
            personalStudyQuizIds: [],
            fillInBlanksIds: [],
          };

          const quizRef = collection(firestore, `products/${courseId}/quiz`);
          const fillInBlanksRef = collection(firestore, `products/${courseId}/fillinblanks`);
          const personalStudyRef = collection(firestore, `products/${courseId}/personalStudyQuestions`);

          const [quizSnapshot, fillInBlanksSnapshot, personalStudySnapshot] = await Promise.all([
            getDocs(quizRef),
            getDocs(fillInBlanksRef),
            getDocs(personalStudyRef),
          ]);

          quizSnapshot.forEach((doc) => {
            const quiz = doc.data();
            const quizId = doc.id;
            if (quiz.isPersonalStudy === true) {
              quizzesByChapter[virtualChapterId].hasPersonalStudy = true;
              quizzesByChapter[virtualChapterId].personalStudyQuizIds.push(quizId);
            } else {
              quizzesByChapter[virtualChapterId].hasMCQs = true;
              quizzesByChapter[virtualChapterId].mcqQuizIds.push(quizId);
            }
          });

          fillInBlanksSnapshot.forEach((doc) => {
            const fillInBlanksId = doc.id;
            quizzesByChapter[virtualChapterId].hasFillInBlanks = true;
            quizzesByChapter[virtualChapterId].fillInBlanksIds.push(fillInBlanksId);
          });

          personalStudySnapshot.forEach((doc) => {
            const personalStudyId = doc.id;
            quizzesByChapter[virtualChapterId].hasPersonalStudy = true;
            quizzesByChapter[virtualChapterId].personalStudyQuizIds.push(personalStudyId);
          });

          // Fetch quiz results for device
          const quizResultsBasePath = `quizResults/${currentUserUid}/devices/${courseId}/quizzes`;
          const fillInBlanksResultsBasePath = `quizResults/${currentUserUid}/devices/${courseId}/fillinblanks`;
          const allQuizIds = [
            ...quizzesByChapter[virtualChapterId].mcqQuizIds,
            ...quizzesByChapter[virtualChapterId].personalStudyQuizIds,
          ];
          const allFillInBlanksIds = quizzesByChapter[virtualChapterId].fillInBlanksIds;

          const quizResultsPromises = allQuizIds.map(async (quizId) => {
            const quizResultDocRef = doc(firestore, quizResultsBasePath, quizId);
            const quizResultDoc = await getDoc(quizResultDocRef);
            return { quizId, result: quizResultDoc.exists() ? quizResultDoc.data() : null };
          });

          const fillInBlanksResultsPromises = allFillInBlanksIds.map(async (quizId) => {
            const quizResultDocRef = doc(firestore, fillInBlanksResultsBasePath, quizId);
            const quizResultDoc = await getDoc(quizResultDocRef);
            return { quizId, result: quizResultDoc.exists() ? quizResultDoc.data() : null };
          });

          const [quizResults, fillInBlanksResults] = await Promise.all([
            Promise.all(quizResultsPromises),
            Promise.all(fillInBlanksResultsPromises),
          ]);

          const allResultsSaved = quizResults.every((result) => result.result !== null) &&
            fillInBlanksResults.every((result) => result.result !== null);
          let allPassed = true;

          // Set MCQ quiz statuses
          quizzesByChapter[virtualChapterId].mcqQuizIds.forEach((quizId) => {
            const result = quizResults.find((r) => r.quizId === quizId);
            if (result && result.result) {
              const scorePercentage = (result.result.quiz_obtained_marks / result.result.quiz_total_marks) * 100;
              mcqStatuses[`${virtualChapterId}_${quizId}`] = scorePercentage >= 70 ? "passed" : "failed";
            } else {
              mcqStatuses[`${virtualChapterId}_${quizId}`] = "incomplete";
            }
          });

          // Set Fill-in-the-Blanks quiz statuses
          quizzesByChapter[virtualChapterId].fillInBlanksIds.forEach((quizId) => {
            const result = fillInBlanksResults.find((r) => r.quizId === quizId);
            if (result && result.result) {
              const scorePercentage = (result.result.quiz_obtained_marks / result.result.quiz_total_marks) * 100;
              fillInBlanksStatuses[`${virtualChapterId}_${quizId}`] = scorePercentage >= 70 ? "passed" : "failed";
            } else {
              fillInBlanksStatuses[`${virtualChapterId}_${quizId}`] = "incomplete";
            }
          });

          // Set Personal Study quiz statuses
          quizzesByChapter[virtualChapterId].personalStudyQuizIds.forEach((quizId) => {
            const result = quizResults.find((r) => r.quizId === quizId);
            if (result && result.result) {
              const scorePercentage = (result.result.quiz_obtained_marks / result.result.quiz_total_marks) * 100;
              personalStudyStatuses[`${virtualChapterId}_${quizId}`] = scorePercentage >= 70 ? "passed" : "failed";
            } else {
              personalStudyStatuses[`${virtualChapterId}_${quizId}`] = "incomplete";
            }
          });

          if (allResultsSaved) {
            for (const result of [...quizResults, ...fillInBlanksResults]) {
              const scorePercentage = result.result.quiz_obtained_marks / result.result.quiz_total_marks * 100;
              if (scorePercentage < 70) {
                allPassed = false;
                break;
              }
            }
            statuses[virtualChapterId] = allPassed ? "passed" : "failed";
          } else {
            statuses[virtualChapterId] = "incomplete";
          }

          // Compute type statuses for device
          const chapterId = virtualChapterId;
          if (quizzesByChapter[chapterId]?.hasMCQs) {
            const chapterMcqStatuses = quizzesByChapter[chapterId].mcqQuizIds.map(id => mcqStatuses[`${chapterId}_${id}`]);
            const incomplete = chapterMcqStatuses.includes("incomplete");
            const failed = chapterMcqStatuses.includes("failed");
            let typeStatus;
            if (incomplete) {
              typeStatus = "incomplete";
            } else if (failed) {
              typeStatus = "failed";
            } else {
              typeStatus = "passed";
            }
            mcqTypeStatusesTemp[chapterId] = typeStatus;
          }
          if (quizzesByChapter[chapterId]?.hasFillInBlanks) {
            const chapterFillStatuses = quizzesByChapter[chapterId].fillInBlanksIds.map(id => fillInBlanksStatuses[`${chapterId}_${id}`]);
            const incomplete = chapterFillStatuses.includes("incomplete");
            const failed = chapterFillStatuses.includes("failed");
            let typeStatus;
            if (incomplete) {
              typeStatus = "incomplete";
            } else if (failed) {
              typeStatus = "failed";
            } else {
              typeStatus = "passed";
            }
            fillInBlanksTypeStatusesTemp[chapterId] = typeStatus;
          }
          if (quizzesByChapter[chapterId]?.hasPersonalStudy) {
            const chapterPersonalStatuses = quizzesByChapter[chapterId].personalStudyQuizIds.map(id => personalStudyStatuses[`${chapterId}_${id}`]);
            const incomplete = chapterPersonalStatuses.includes("incomplete");
            const failed = chapterPersonalStatuses.includes("failed");
            let typeStatus;
            if (incomplete) {
              typeStatus = "incomplete";
            } else if (failed) {
              typeStatus = "failed";
            } else {
              typeStatus = "passed";
            }
            personalStudyTypeStatusesTemp[chapterId] = typeStatus;
          }

        } else {
          const chaptersRef = collection(firestore, `courses/${courseId}/chapters`);
          const chaptersQuery = query(chaptersRef, orderBy("chapterNo", "asc"));
          const chaptersSnapshot = await getDocs(chaptersQuery);
          allChapters = chaptersSnapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));

          const quizzesRef = collection(firestore, `courses/${courseId}/quiz`);
          const fillInBlanksRef = collection(firestore, `courses/${courseId}/fillinblanks`);
          const [quizzesSnapshot, fillInBlanksSnapshot] = await Promise.all([
            getDocs(quizzesRef),
            getDocs(fillInBlanksRef),
          ]);

          quizzesSnapshot.forEach((doc) => {
            const quiz = doc.data();
            const quizId = doc.id;
            if (quiz.chapterId) {
              if (!quizzesByChapter[quiz.chapterId]) {
                quizzesByChapter[quiz.chapterId] = {
                  hasMCQs: false,
                  hasPersonalStudy: false,
                  hasFillInBlanks: false,
                  mcqQuizIds: [],
                  personalStudyQuizIds: [],
                  fillInBlanksIds: [],
                };
              }
              if (quiz.isPersonalStudy === true) {
                quizzesByChapter[quiz.chapterId].hasPersonalStudy = true;
                quizzesByChapter[quiz.chapterId].personalStudyQuizIds.push(quizId);
              } else {
                quizzesByChapter[quiz.chapterId].hasMCQs = true;
                quizzesByChapter[quiz.chapterId].mcqQuizIds.push(quizId);
              }
            }
          });

          fillInBlanksSnapshot.forEach((doc) => {
            const fillInBlanks = doc.data();
            const fillInBlanksId = doc.id;
            if (fillInBlanks.chapterId) {
              if (!quizzesByChapter[fillInBlanks.chapterId]) {
                quizzesByChapter[fillInBlanks.chapterId] = {
                  hasMCQs: false,
                  hasPersonalStudy: false,
                  hasFillInBlanks: false,
                  mcqQuizIds: [],
                  personalStudyQuizIds: [],
                  fillInBlanksIds: [],
                };
              }
              quizzesByChapter[fillInBlanks.chapterId].hasFillInBlanks = true;
              quizzesByChapter[fillInBlanks.chapterId].fillInBlanksIds.push(fillInBlanksId);
            }
          });

          for (const chapter of allChapters) {
            const quizResultsBasePath = `quizResults/${currentUserUid}/courses/${courseId}/chapters/${chapter.id}/quizzes`;
            const fillInBlanksResultsBasePath = `quizResults/${currentUserUid}/courses/${courseId}/chapters/${chapter.id}/fillinblanks`;
            const allQuizIds = [
              ...(quizzesByChapter[chapter.id]?.mcqQuizIds || []),
              ...(quizzesByChapter[chapter.id]?.personalStudyQuizIds || []),
            ];
            const allFillInBlanksIds = quizzesByChapter[chapter.id]?.fillInBlanksIds || [];

            const quizResultsPromises = allQuizIds.map(async (quizId) => {
              const quizResultDocRef = doc(firestore, quizResultsBasePath, quizId);
              const quizResultDoc = await getDoc(quizResultDocRef);
              return { quizId, result: quizResultDoc.exists() ? quizResultDoc.data() : null };
            });

            const fillInBlanksResultsPromises = allFillInBlanksIds.map(async (quizId) => {
              const quizResultDocRef = doc(firestore, fillInBlanksResultsBasePath, quizId);
              const quizResultDoc = await getDoc(quizResultDocRef);
              return { quizId, result: quizResultDoc.exists() ? quizResultDoc.data() : null };
            });

            const [quizResults, fillInBlanksResults] = await Promise.all([
              Promise.all(quizResultsPromises),
              Promise.all(fillInBlanksResultsPromises),
            ]);

            const allResultsSaved = quizResults.every((result) => result.result !== null) &&
              fillInBlanksResults.every((result) => result.result !== null);
            let allPassed = true;

            (quizzesByChapter[chapter.id]?.mcqQuizIds || []).forEach((quizId) => {
              const result = quizResults.find((r) => r.quizId === quizId);
              if (result && result.result) {
                const scorePercentage = (result.result.quiz_obtained_marks / result.result.quiz_total_marks) * 100;
                mcqStatuses[`${chapter.id}_${quizId}`] = scorePercentage >= 70 ? "passed" : "failed";
              } else {
                mcqStatuses[`${chapter.id}_${quizId}`] = "incomplete";
              }
            });

            (quizzesByChapter[chapter.id]?.fillInBlanksIds || []).forEach((quizId) => {
              const result = fillInBlanksResults.find((r) => r.quizId === quizId);
              if (result && result.result) {
                const scorePercentage = (result.result.quiz_obtained_marks / result.result.quiz_total_marks) * 100;
                fillInBlanksStatuses[`${chapter.id}_${quizId}`] = scorePercentage >= 70 ? "passed" : "failed";
              } else {
                fillInBlanksStatuses[`${chapter.id}_${quizId}`] = "incomplete";
              }
            });

            (quizzesByChapter[chapter.id]?.personalStudyQuizIds || []).forEach((quizId) => {
              const result = quizResults.find((r) => r.quizId === quizId);
              if (result && result.result) {
                const scorePercentage = (result.result.quiz_obtained_marks / result.result.quiz_total_marks) * 100;
                personalStudyStatuses[`${chapter.id}_${quizId}`] = scorePercentage >= 70 ? "passed" : "failed";
              } else {
                personalStudyStatuses[`${chapter.id}_${quizId}`] = "incomplete";
              }
            });

            if (allResultsSaved) {
              for (const result of [...quizResults, ...fillInBlanksResults]) {
                const scorePercentage = result.result.quiz_obtained_marks / result.result.quiz_total_marks * 100;
                if (scorePercentage < 70) {
                  allPassed = false;
                  break;
                }
              }
              statuses[chapter.id] = allPassed ? "passed" : "failed";
            } else {
              statuses[chapter.id] = "incomplete";
            }

            // Compute type statuses
            if (quizzesByChapter[chapter.id]?.hasMCQs) {
              const chapterMcqStatuses = (quizzesByChapter[chapter.id].mcqQuizIds || []).map(id => mcqStatuses[`${chapter.id}_${id}`]);
              const incomplete = chapterMcqStatuses.includes("incomplete");
              const failed = chapterMcqStatuses.includes("failed");
              let typeStatus;
              if (incomplete) {
                typeStatus = "incomplete";
              } else if (failed) {
                typeStatus = "failed";
              } else {
                typeStatus = "passed";
              }
              mcqTypeStatusesTemp[chapter.id] = typeStatus;
            }
            if (quizzesByChapter[chapter.id]?.hasFillInBlanks) {
              const chapterFillStatuses = (quizzesByChapter[chapter.id].fillInBlanksIds || []).map(id => fillInBlanksStatuses[`${chapter.id}_${id}`]);
              const incomplete = chapterFillStatuses.includes("incomplete");
              const failed = chapterFillStatuses.includes("failed");
              let typeStatus;
              if (incomplete) {
                typeStatus = "incomplete";
              } else if (failed) {
                typeStatus = "failed";
              } else {
                typeStatus = "passed";
              }
              fillInBlanksTypeStatusesTemp[chapter.id] = typeStatus;
            }
            if (quizzesByChapter[chapter.id]?.hasPersonalStudy) {
              const chapterPersonalStatuses = (quizzesByChapter[chapter.id].personalStudyQuizIds || []).map(id => personalStudyStatuses[`${chapter.id}_${id}`]);
              const incomplete = chapterPersonalStatuses.includes("incomplete");
              const failed = chapterPersonalStatuses.includes("failed");
              let typeStatus;
              if (incomplete) {
                typeStatus = "incomplete";
              } else if (failed) {
                typeStatus = "failed";
              } else {
                typeStatus = "passed";
              }
              personalStudyTypeStatusesTemp[chapter.id] = typeStatus;
            }
          }
        }

        const filteredChapters = allChapters
          .map((chapter) => ({
            ...chapter,
            hasMCQs: quizzesByChapter[chapter.id]?.hasMCQs || false,
            hasPersonalStudy: quizzesByChapter[chapter.id]?.hasPersonalStudy || false,
            hasFillInBlanks: quizzesByChapter[chapter.id]?.hasFillInBlanks || false,
            mcqQuizIds: quizzesByChapter[chapter.id]?.mcqQuizIds || [],
            personalStudyQuizIds: quizzesByChapter[chapter.id]?.personalStudyQuizIds || [],
            fillInBlanksIds: quizzesByChapter[chapter.id]?.fillInBlanksIds || [],
          }))
          .filter(
            (chapter) =>
              chapter.hasMCQs ||
              chapter.hasPersonalStudy ||
              chapter.hasFillInBlanks
          );

        setChapters(filteredChapters);
        setChapterStatuses(statuses);
        setMcqQuizStatuses(mcqStatuses);
        setFillInBlanksQuizStatuses(fillInBlanksStatuses);
        setPersonalStudyQuizStatuses(personalStudyStatuses);
        setMcqTypeStatuses(mcqTypeStatusesTemp);
        setFillInBlanksTypeStatuses(fillInBlanksTypeStatusesTemp);
        setPersonalStudyTypeStatuses(personalStudyTypeStatusesTemp);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [courseId, courseName, device, currentUserUid]);

  const getQuizBoxes = (chapter) => {
    const boxes = [];
    if (chapter.hasMCQs) {
      boxes.push({
        type: "MCQ’s",
        name: chapter.title,
        show: true,
        quizLabel: "Quiz 1",
      });
    }
    if (chapter.hasFillInBlanks) {
      boxes.push({
        type: "Fill in the blanks",
        name: chapter.title,
        show: true,
        quizLabel: "Quiz 2",
      });
    }
    if (chapter.hasPersonalStudy) {
      boxes.push({
        type: "Personal Study",
        name: chapter.title,
        show: true,
        quizLabel: "Quiz 3",
      });
    }
    return boxes;
  };

  const handleQuizClick = (chapter, type) => {
    const pathSuffix = device ? `/${device}` : '';
    if (type === "MCQ’s") {
      if (chapter.mcqQuizIds.length === 1) {
        navigate(`/quiz-MCQS/${courseId}/${chapter.id}/${chapter.mcqQuizIds[0]}/${courseName}${pathSuffix}`);
      } else if (chapter.mcqQuizIds.length > 1) {
        setSelectedChapter(chapter);
        setQuizList(chapter.mcqQuizIds);
        setDialogType("mcq");
        setShowDialog(true);
      }
    } else if (type === "Personal Study") {
      if (chapter.personalStudyQuizIds.length === 1) {
        navigate(`/quiz-personal-study-questions/${courseId}/${chapter.id}/${chapter.personalStudyQuizIds[0]}/${courseName}${pathSuffix}`);
      } else if (chapter.personalStudyQuizIds.length > 1) {
        setSelectedChapter(chapter);
        setQuizList(chapter.personalStudyQuizIds);
        setDialogType("personalStudy");
        setShowDialog(true);
      }
    } else if (type === "Fill in the blanks") {
      if (chapter.fillInBlanksIds.length === 1) {
        navigate(`/quiz-Fill-in-the-blanks/${courseId}/${chapter.id}/${chapter.fillInBlanksIds[0]}/${courseName}${pathSuffix}`);
      } else if (chapter.fillInBlanksIds.length > 1) {
        setSelectedChapter(chapter);
        setQuizList(chapter.fillInBlanksIds);
        setDialogType("fillInBlanks");
        setShowDialog(true);
      }
    }
  };

  const closeDialog = () => {
    setShowDialog(false);
    setSelectedChapter(null);
    setQuizList([]);
    setDialogType(null);
  };

  const handleQuizSelect = (quizId) => {
    const pathSuffix = device ? `/${device}` : '';
    let path;
    if (dialogType === "mcq") {
      path = `/quiz-MCQS/${courseId}/${selectedChapter.id}/${quizId}/${courseName}${pathSuffix}`;
    } else if (dialogType === "personalStudy") {
      path = `/quiz-personal-study-questions/${courseId}/${selectedChapter.id}/${quizId}/${courseName}${pathSuffix}`;
    } else if (dialogType === "fillInBlanks") {
      path = `/quiz-Fill-in-the-blanks/${courseId}/${selectedChapter.id}/${quizId}/${courseName}${pathSuffix}`;
    }
    navigate(path);
    closeDialog();
  };

  function truncateText(text) {
    return text.length > 35 ? text.slice(0, 35) + "..." : text;
  }

  const SkeletonCard = () => (
    <div className="quizGalleryChpatersBox skeleton">
      <div className="quizGalleryChpatersBoxHeading">
        <div className="skeleton-text skeleton-heading"></div>
      </div>
      <div className="skeleton-text skeleton-type"></div>
      <div className="skeleton-text skeleton-lesson"></div>
    </div>
  );

  return (
    <div className="quizGalleryChaptersMain">
      <div className="quizGalleryChapters">
        <div className="quizGalleryChptersHeader">
          <div className="quizChpaterLines"></div>
          <p>{courseName}</p>
          <div className="quizChpaterLines"></div>
        </div>

        {isLoading ? (
          <div className="quizGalleryChaptersCont">
            <div className="quizGalleryChaptersHeading">
              <div className="skeleton-text skeleton-chapter-heading"></div>
            </div>
            <div className="quizGalleryChaptersBoxes">
              {[...Array(3)].map((_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
          </div>
        ) : (
          chapters.map((chapter) => (
            <div key={chapter.id} className="quizGalleryChaptersCont">
              <div className="quizGalleryChaptersHeading">
                <p>
                  {chapter.id === "device" ? "Quizzes" : `Chapter ${chapter.chapterNo}`} <span>{chapter.title}</span>
                </p>
              </div>
              <div className="quizGalleryChaptersBoxes">
                {getQuizBoxes(chapter)
                  .filter((box) => box.show)
                  .map((box, boxIndex) => (
                    <div
                      key={box.type}
                      className="quizGalleryChpatersBox"
                      onClick={() => handleQuizClick(chapter, box.type)}
                      style={{ cursor: "pointer", position: "relative" }}
                    >
                      {box.type === "MCQ’s" && mcqTypeStatuses[chapter.id] === "passed" && (
                        <svg
                          fill="green"
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          xmlns="http://www.w3.org/2000/svg"
                          className="quizStatusSvg"
                        >
                          <path d="M12,2A10,10,0,1,0,22,12,10,10,0,0,0,12,2Zm5.676,8.237-6,5.5a1,1,0,0,1-1.383-.03l-3-3a1,1,0,1,1,1.414-1.414l2.323,2.323,5.294-4.853a1,1,0,1,1,1.352,1.474Z" />
                        </svg>
                      )}
                      {box.type === "MCQ’s" && mcqTypeStatuses[chapter.id] === "failed" && (
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 32 32"
                          xmlns="http://www.w3.org/2000/svg"
                          className="quizStatusSvg"
                        >
                          <path
                            d="M21.657,20.24 C22.048,20.63 22.048,21.27 21.657,21.66 C21.267,22.05 20.633,22.05 20.242,21.66 L16.006,17.42 L11.74,21.69 C11.346,22.08 10.708,22.08 10.314,21.69 C9.921,21.29 9.921,20.65 10.314,20.26 L14.58,15.99 L10.344,11.76 C9.953,11.37 9.953,10.73 10.344,10.34 C10.733,9.95 11.367,9.95 11.758,10.34 L15.994,14.58 L20.292,10.28 C20.686,9.89 21.323,9.89 21.717,10.28 C22.11,10.68 22.11,11.31 21.717,11.71 L17.42,16.01 L21.657,20.24 Z M16,0 C7.163,0 0,7.16 0,16 C0,24.84 7.163,32 16,32 C24.837,32 32,24.84 32,16 C32,7.16 24.837,0 16,0 Z"
                            fill="red"
                          />
                        </svg>
                      )}
                      {box.type === "Fill in the blanks" && fillInBlanksTypeStatuses[chapter.id] === "passed" && (
                        <svg
                          fill="green"
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          xmlns="http://www.w3.org/2000/svg"
                          className="quizStatusSvg"
                        >
                          <path d="M12,2A10,10,0,1,0,22,12,10,10,0,0,0,12,2Zm5.676,8.237-6,5.5a1,1,0,0,1-1.383-.03l-3-3a1,1,0,1,1,1.414-1.414l2.323,2.323,5.294-4.853a1,1,0,1,1,1.352,1.474Z" />
                        </svg>
                      )}
                      {box.type === "Fill in the blanks" && fillInBlanksTypeStatuses[chapter.id] === "failed" && (
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 32 32"
                          xmlns="http://www.w3.org/2000/svg"
                          className="quizStatusSvg"
                        >
                          <path
                            d="M21.657,20.24 C22.048,20.63 22.048,21.27 21.657,21.66 C21.267,22.05 20.633,22.05 20.242,21.66 L16.006,17.42 L11.74,21.69 C11.346,22.08 10.708,22.08 10.314,21.69 C9.921,21.29 9.921,20.65 10.314,20.26 L14.58,15.99 L10.344,11.76 C9.953,11.37 9.953,10.73 10.344,10.34 C10.733,9.95 11.367,9.95 11.758,10.34 L15.994,14.58 L20.292,10.28 C20.686,9.89 21.323,9.89 21.717,10.28 C22.11,10.68 22.11,11.31 21.717,11.71 L17.42,16.01 L21.657,20.24 Z M16,0 C7.163,0 0,7.16 0,16 C0,24.84 7.163,32 16,32 C24.837,32 32,24.84 32,16 C32,7.16 24.837,0 16,0 Z"
                            fill="red"
                          />
                        </svg>
                      )}
                      <div className="quizGalleryChpatersBoxHeading">
                        <p>{box.quizLabel}</p>
                      </div>
                      <div className="quizGalleryChpatersBoxType">
                        <p>{box.type}</p>
                      </div>
                      <div className="quizGalleryChpatersBoxLesson">
                        {truncateText(box.name)}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))
        )}

        {showDialog && selectedChapter && (
          <div className="customDialogOverlay" ref={overlayRef}>
            <div className="customDialog customDialogQuiz" ref={dialogRef}>
              <div className="congratsCrossIcon" onClick={closeDialog}>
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
              <div className="congratsDilogHeading">
                <h2>
                  Select {dialogType === "mcq" ? "MCQ" : dialogType === "personalStudy" ? "Personal Study" : "Fill in the blanks"} Quiz
                </h2>
              </div>
              <div className="congratsDilogText">
                <p>
                  Please select a {dialogType === "mcq" ? "MCQ" : dialogType === "personalStudy" ? "Personal Study" : "Fill in the blanks"} quiz for {selectedChapter.title}.
                </p>
              </div>
              <div className="quizDialogCards">
                {quizList.map((quizId, index) => (
                  <div
                    key={quizId}
                    className="quizGalleryChpatersBox quizDialogCard"
                    onClick={() => handleQuizSelect(quizId)}
                    style={{ position: "relative" }}
                  >
                    {dialogType === "mcq" && mcqQuizStatuses[`${selectedChapter.id}_${quizId}`] === "passed" && (
                      <svg
                        fill="green"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                        className="quizStatusSvg"
                      >
                        <path d="M12,2A10,10,0,1,0,22,12,10,10,0,0,0,12,2Zm5.676,8.237-6,5.5a1,1,0,0,1-1.383-.03l-3-3a1,1,0,1,1,1.414-1.414l2.323,2.323,5.294-4.853a1,1,0,1,1,1.352,1.474Z" />
                      </svg>
                    )}
                    {dialogType === "mcq" && mcqQuizStatuses[`${selectedChapter.id}_${quizId}`] === "failed" && (
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 32 32"
                        xmlns="http://www.w3.org/2000/svg"
                        className="quizStatusSvg"
                      >
                        <path
                          d="M21.657,20.24 C22.048,20.63 22.048,21.27 21.657,21.66 C21.267,22.05 20.633,22.05 20.242,21.66 L16.006,17.42 L11.74,21.69 C11.346,22.08 10.708,22.08 10.314,21.69 C9.921,21.29 9.921,20.65 10.314,20.26 L14.58,15.99 L10.344,11.76 C9.953,11.37 9.953,10.73 10.344,10.34 C10.733,9.95 11.367,9.95 11.758,10.34 L15.994,14.58 L20.292,10.28 C20.686,9.89 21.323,9.89 21.717,10.28 C22.11,10.68 22.11,11.31 21.717,11.71 L17.42,16.01 L21.657,20.24 Z M16,0 C7.163,0 0,7.16 0,16 C0,24.84 7.163,32 16,32 C24.837,32 32,24.84 32,16 C32,7.16 24.837,0 16,0 Z"
                          fill="red"
                        />
                      </svg>
                    )}
                    {dialogType === "fillInBlanks" && fillInBlanksQuizStatuses[`${selectedChapter.id}_${quizId}`] === "passed" && (
                      <svg
                        fill="green"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                        className="quizStatusSvg"
                      >
                        <path d="M12,2A10,10,0,1,0,22,12,10,10,0,0,0,12,2Zm5.676,8.237-6,5.5a1,1,0,0,1-1.383-.03l-3-3a1,1,0,1,1,1.414-1.414l2.323,2.323,5.294-4.853a1,1,0,1,1,1.352,1.474Z" />
                      </svg>
                    )}
                    {dialogType === "fillInBlanks" && fillInBlanksQuizStatuses[`${selectedChapter.id}_${quizId}`] === "failed" && (
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 32 32"
                        xmlns="http://www.w3.org/2000/svg"
                        className="quizStatusSvg"
                      >
                        <path
                          d="M21.657,20.24 C22.048,20.63 22.048,21.27 21.657,21.66 C21.267,22.05 20.633,22.05 20.242,21.66 L16.006,17.42 L11.74,21.69 C11.346,22.08 10.708,22.08 10.314,21.69 C9.921,21.29 9.921,20.65 10.314,20.26 L14.58,15.99 L10.344,11.76 C9.953,11.37 9.953,10.73 10.344,10.34 C10.733,9.95 11.367,9.95 11.758,10.34 L15.994,14.58 L20.292,10.28 C20.686,9.89 21.323,9.89 21.717,10.28 C22.11,10.68 22.11,11.31 21.717,11.71 L17.42,16.01 L21.657,20.24 Z M16,0 C7.163,0 0,7.16 0,16 C0,24.84 7.163,32 16,32 C24.837,32 32,24.84 32,16 C32,7.16 24.837,0 16,0 Z"
                          fill="red"
                        />
                      </svg>
                    )}
                    <div className="quizGalleryChpatersBoxHeading">
                      <p>Quiz {index + 1}</p>
                    </div>
                    <div className="quizGalleryChpatersBoxType">
                      {dialogType === "mcq" ? "MCQ’s" : dialogType === "personalStudy" ? "Personal Study" : "Fill in the blanks"}
                    </div>
                    <div className="quizGalleryChpatersBoxLesson">
                      {selectedChapter.title}
                    </div>
                  </div>
                ))}
              </div>
              <div className="dilogBoxCongratsButtons">
                <button onClick={closeDialog}>Cancel</button>
              </div>
            </div>
          </div>
        )}
      </div>
     {!isLoading && showTour && chapters.length > 0 && (
  <ProductTour
    steps={getDynamicTourSteps()}
    onComplete={() => {
      console.log("Tour completed, calling markTourCompleted");
      markTourCompleted();
    }}
  />
)}
    </div>
  );
}