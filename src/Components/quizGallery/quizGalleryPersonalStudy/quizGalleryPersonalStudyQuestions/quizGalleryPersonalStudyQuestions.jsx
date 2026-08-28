import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../../firebase";
import gsap from "gsap";
import "./quizGalleryPersonalStudyQuestions.css";
import LoaderMain from "../../../../customComponents/loader/loader";

export default function QuizGalleryPersonalStudyQuestions() {
  const { courseId, quizId } = useParams();
  const [personalStudy, setPersonalStudy] = useState([]);
  const [openIndex, setOpenIndex] = useState(null);
  const [loading, setLoading] = useState(true);
  const answerRefs = useRef({});

  useEffect(() => {
    const fetchPersonalStudyQuestions = async () => {
      try {
        const quizDocRef = doc(firestore, "courses", courseId, "quiz", quizId);
        const quizDocSnap = await getDoc(quizDocRef);

        if (quizDocSnap.exists()) {
          const quizData = quizDocSnap.data();
          const fetchedQuestions = quizData.questions
            .filter((q) => q.personal_study_question === true)
            .map((q) => ({
              question: q.question,
              answer: q.personal_study_answer,
            }));
          setPersonalStudy(fetchedQuestions);
        } else {
          console.error("Quiz document does not exist!");
        }
      } catch (error) {
        console.error("Error fetching personal study questions:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPersonalStudyQuestions();
  }, [courseId, quizId]);

  const toggleAnswer = (index) => {
    const answerRef = answerRefs.current[index];
    if (!answerRef) return;

    if (openIndex === index) {
      gsap.to(answerRef, {
        height: 0,
        opacity: 0,
        duration: 0.5,
        ease: "power2.in",
      });
      setOpenIndex(null);
    } else {
      if (openIndex !== null) {
        const prevAnswerRef = answerRefs.current[openIndex];
        gsap.to(prevAnswerRef, {
          height: 0,
          opacity: 0,
          duration: 0.5,
          ease: "power2.in",
        });
      }
      gsap.to(answerRef, {
        height: "auto",
        opacity: 1,
        duration: 0.5,
        ease: "power2.out",
      });
      setOpenIndex(index);
    }
  };

  if (loading) {
    return <div><LoaderMain /></div>;
  }

  return (
    <div className="quizGalleryPersonalStudyMain">
      <div className="quizGalleryPersonalStudy">
        {personalStudy.length > 0 ? (
          personalStudy.map((personal, index) => (
            <div key={index}>
              <div
                className="quizGalleryPersonalStudyQuestionComp"
                onClick={() => toggleAnswer(index)}
              >
                <div className="quizGalleryMcqsNumb">{index + 1}</div>
                <div className="quizGalleryPerosnalStudyQuestion">
                  <p>
                    {personal.question.split("?")[0]} <span>?</span>
                  </p>
                </div>
                <div
                  className={`quizGalleryPersonalStudyQuestionArrow ${
                    openIndex === index ? "open" : ""
                  }`}
                >
                  <svg
                    width="16"
                    height="12"
                    viewBox="0 0 16 12"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M2.33301 2.33301L8.23777 9.71396L14.1425 2.33301"
                      stroke="white"
                      strokeWidth="2.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
              <div
                ref={(el) => (answerRefs.current[index] = el)}
                className="quizGalleryFillInBlanksAnswerComp"
                style={{ height: 0, overflow: "hidden", opacity: 0 }}
              >
                <div className="quizGalleryMcqsOptionsEmptyLine">
                  <div className="quizGalleryMcqsOptionsLine"></div>
                </div>
                <div className="quizGalleryFillInBlanksAnswer">
                  <p>{personal.answer}</p>
                  <div className="quizGalleryFillAnswerLine"></div>
                </div>
              </div>
            </div>
          ))
        ) : ( 
          <p></p>
        )}
      </div>
    </div>
  );
}