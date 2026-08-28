import { useState } from "react";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import QuizGalleryFillInBlanks from "../../Components/quizGallery/quizGalleryFillInBlanks/quizGalleryFillInBlanks/quizGalleryFillInBlanks";
import QuizGalleryFillInBlanksHeader from "../../Components/quizGallery/quizGalleryFillInBlanks/quizGalleryFillInBlanksHeader/quizGalleryFillInBlanksHeader";
import { useEffect } from "react";

export default function QuizGalleryFillInTheBlanksMain() {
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
      <QuizGalleryFillInBlanksHeader />
      <QuizGalleryFillInBlanks />
    </>
  );
}
