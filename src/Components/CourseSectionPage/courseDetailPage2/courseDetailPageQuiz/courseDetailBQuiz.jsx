import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import "./courseDetailBQuiz.css";
import { doc, getDoc, updateDoc, setDoc, arrayUnion } from "firebase/firestore";
import { firestore } from "../../../../firebase";
import correctAnswer from "../../../../assets/correctImage.png";
import wrongAnswer from "../../../../assets/wrongImage.svg";

export default function CourseDesignBQuiz({
  quizQuestions,
  onQuizComplete,
  courseId,
  chapterId,
  lessonId,
  currentUserUid,
}) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [quizResults, setQuizResults] = useState([]);
  const [hasCompletedQuiz, setHasCompletedQuiz] = useState(false);
  const [showFinalResults, setShowFinalResults] = useState(false);
  const [hoverTip, setHoverTip] = useState(null);

  const QUIZ_QUESTION_LIMIT = 3;
  // Limit to first 3 questions
  const limitedQuestions = quizQuestions.slice(0, QUIZ_QUESTION_LIMIT);

  // Check quiz completion status on mount
  useEffect(() => {
    if (!currentUserUid || !courseId || !chapterId || !lessonId) return;

    const checkQuizCompletion = async () => {
      try {
        const quizCompletedRef = doc(
          firestore,
          "users",
          currentUserUid,
          "quizCompletion",
          `${courseId}_${chapterId}_${lessonId}`
        );
        const quizCompletedDoc = await getDoc(quizCompletedRef);
        const isCompleted =
          quizCompletedDoc.exists() && quizCompletedDoc.data().completed;
        setHasCompletedQuiz(isCompleted);
        console.log("Quiz completion check:", {
          isCompleted,
          courseId,
          chapterId,
          lessonId,
        });
      } catch (error) {
        console.error("Error checking quiz completion:", error);
      }
    };

    checkQuizCompletion();
  }, [courseId, chapterId, lessonId, currentUserUid]);

  // Save quiz results and completion status when quiz is complete
  useEffect(() => {
    if (!showFinalResults || quizResults.length === 0 || !currentUserUid)
      return;

    const saveQuizResults = async () => {
      try {
        const userDocRef = doc(firestore, "users", currentUserUid);
        const userDoc = await getDoc(userDocRef);

        // Group results by quizId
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

        // Save or update each quiz result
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

        // Save quiz completion status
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
        console.log("Quiz results saved and marked as completed:", {
          courseId,
          chapterId,
          lessonId,
        });
      } catch (error) {
        console.error("Error saving quiz results or completion:", error);
      }
    };

    saveQuizResults();
  }, [
    showFinalResults,
    quizResults,
    courseId,
    chapterId,
    lessonId,
    currentUserUid,
  ]);

  const handleOptionClick = (option) => {
    if (showAnswer || limitedQuestions.length === 0) return;

    setHoverTip(null);
    setSelectedOption(option);
    const correct =
      limitedQuestions[currentQuestionIndex].correctAnswer === option;
    setIsCorrect(correct);
    setShowAnswer(true);

    // Update quiz results
    const marks = correct ? 10 : 0;
    setQuizResults((prev) => [
      ...prev,
      { correct, marks, quizId: limitedQuestions[currentQuestionIndex].quizId },
    ]);

    setTimeout(() => {
      setShowAnswer(false);
      setSelectedOption(null);

      if (currentQuestionIndex + 1 < limitedQuestions.length) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        setShowFinalResults(true);
      }
    }, 2000);
  };

  const truncateOption = (option, maxLetters = 15) => {
    if (option.length > maxLetters) {
      return option.slice(0, maxLetters) + "...";
    }
    return option;
  };

  const showOptionTooltip = (event, option) => {
    const text = String(option || "");
    if (!text) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setHoverTip({
      text,
      left: rect.left + rect.width / 2,
      top: rect.bottom + 10,
    });
  };

  const hideOptionTooltip = () => setHoverTip(null);

  useEffect(() => {
    if (!hoverTip) return undefined;
    const hide = () => setHoverTip(null);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [hoverTip]);

  const renderFinalResults = () => {
    const totalMarks = limitedQuestions.length * 10;
    const obtainedMarks = quizResults.reduce(
      (sum, result) => sum + result.marks,
      0
    );
    const correctAnswers = quizResults.filter(
      (result) => result.correct
    ).length;

    return (
      <div className="courseDetailsSectionQuizResults">
        <h3>Quiz Results</h3>
        <p>Obtained Points: {obtainedMarks}</p>
        <p>Total Points: {totalMarks}</p>
        <p>Total Questions: {limitedQuestions.length}</p>
        <p>Correct Answers: {correctAnswers}</p>
        <div className="quizResultButtons">
          <button
            onClick={() => {
              setQuizResults([]);
              setCurrentQuestionIndex(0);
              setShowFinalResults(false);
              setSelectedOption(null);
              setShowAnswer(false);
              setIsCorrect(false);
              setHasCompletedQuiz(false);
              // Reset completion status in Firestore
              const quizCompletedRef = doc(
                firestore,
                "users",
                currentUserUid,
                "quizCompletion",
                `${courseId}_${chapterId}_${lessonId}`
              );
              setDoc(quizCompletedRef, { completed: false }, { merge: true });
              console.log("Quiz restarted:", { courseId, chapterId, lessonId });
            }}
            className="courseDesignBQuizRestartButton"
          >
            Restart Quiz
          </button>
          <button
            onClick={() => {
              onQuizComplete();
              // Ensure completion status is set when quitting
              const quizCompletedRef = doc(
                firestore,
                "users",
                currentUserUid,
                "quizCompletion",
                `${courseId}_${chapterId}_${lessonId}`
              );
              setDoc(quizCompletedRef, {
                completed: true,
                timestamp: new Date(),
              });
              setHasCompletedQuiz(true);
              console.log("Quiz quit:", { courseId, chapterId, lessonId });
            }}
            className="courseDesignBQuizContinueButton"
          >
            Quit
          </button>
        </div>
      </div>
    );
  };

  if (limitedQuestions.length === 0) {
    return <div>No quiz questions available.</div>;
  }

  // Do not show quiz if already completed, unless showing final results
  if (hasCompletedQuiz && !showFinalResults) {
    console.log("Quiz hidden due to completion:", {
      hasCompletedQuiz,
      showFinalResults,
      courseId,
      chapterId,
      lessonId,
    });
    return null;
  }

  console.log("Rendering quiz:", {
    hasCompletedQuiz,
    showFinalResults,
    currentQuestionIndex,
    courseId,
    chapterId,
    lessonId,
  });

  const handleNotNow = () => {
    onQuizComplete();
    
  }
  return (

   <>
   <div className="PopNotNow">
    <p onClick={() => {handleNotNow()}}>
      Not Now<span>!</span>
    </p>
   </div>
    <div className="courseDesignBQuizMain">
      {!showFinalResults ? (
        <>
          <div className="courseDesignBQuizHeading">
            <p>Pop Quiz</p>
          </div>
          <div className="courseDesignBQuizQuestions">
            <div className="courseDesignBQuizQuestionMain">
              <p>{limitedQuestions[currentQuestionIndex].question}</p>
            </div>
            <div className="courseDesignBQuizOptionsMain">
              {limitedQuestions[currentQuestionIndex].options.map(
                (option, index) => (
                  <div
                    key={index}
                    className={`courseDesignBQuizOptions ${
                      showAnswer && selectedOption === option
                        ? option ===
                          limitedQuestions[currentQuestionIndex].correctAnswer
                          ? "correct"
                          : "wrong"
                        : ""
                    }`}
                    onClick={() => handleOptionClick(option)}
                  >
                    {showAnswer && selectedOption === option && (
                      <div className="correctAnswer">
                        <img
                          src={
                            option ===
                            limitedQuestions[currentQuestionIndex].correctAnswer
                              ? correctAnswer
                              : wrongAnswer
                          }
                          alt="Feedback"
                        />
                      </div>
                    )}
                    <span
                      className="option-text"
                      data-tooltip={option}
                      onMouseEnter={(e) => showOptionTooltip(e, option)}
                      onMouseLeave={hideOptionTooltip}
                      onFocus={(e) => showOptionTooltip(e, option)}
                      onBlur={hideOptionTooltip}
                    >
                      {truncateOption(option)}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>
        </>
      ) : (
        renderFinalResults()
      )}
    </div>
    {hoverTip &&
      createPortal(
        <div
          className="courseDesignBQuizTooltip"
          style={{ left: hoverTip.left, top: hoverTip.top }}
          role="tooltip"
        >
          {hoverTip.text}
        </div>,
        document.body
      )}
   </>
  );
}
