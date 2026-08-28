import { useState } from "react";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import QuizGalleryPersonalStidyHeader from "../../Components/quizGallery/quizGalleryPersonalStudy/quizGalleryPersonalStidyHeader/quizGalleryPersonalStudyHeader";
import QuizGalleryPersonalStudyQuestions from "../../Components/quizGallery/quizGalleryPersonalStudy/quizGalleryPersonalStudyQuestions/quizGalleryPersonalStudyQuestions";
import { useEffect } from "react";

export default function QuizGalleryPersonalStudyMain() {
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, []);
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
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
      <QuizGalleryPersonalStidyHeader />
      <QuizGalleryPersonalStudyQuestions />
    </>
  );
}
