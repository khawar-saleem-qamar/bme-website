import { useLayoutEffect, useState } from "react";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import QuizGalleryMcqs from "../../Components/quizGallery/quizGalleryMcqs/quizGalleryMcqsComp/quizGalleryMcqsComp";
import QuizGalleryMcqsHeader from "../../Components/quizGallery/quizGalleryMcqs/quizGalleryMcqsHeader/quizGalleryMcqsHeader";
import { useEffect } from "react";

export default function MCQSMainQuizGallery() {
  const [isScrolled, setIsScrolled] = useState(false);
  useLayoutEffect(() => {
    const updateQuizLayoutScale = () => {
      const width = window.innerWidth;
      const scale = width <= 1200 ? width / 1200 : 1;
      document.documentElement.style.setProperty(
        "--quiz-layout-scale",
        String(scale),
      );
    };

    updateQuizLayoutScale();
    window.addEventListener("resize", updateQuizLayoutScale);

    return () => {
      window.removeEventListener("resize", updateQuizLayoutScale);
      document.documentElement.style.removeProperty("--quiz-layout-scale");
    };
  }, []);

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
      <QuizGalleryMcqsHeader />
      <QuizGalleryMcqs />
    </>
  );
}
