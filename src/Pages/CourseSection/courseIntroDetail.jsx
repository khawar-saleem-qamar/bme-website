import { useEffect, useRef } from "react";
import CourseDetailSectionHead from "../../Components/CourseSectionPage/courseDetailPage/courseDetailHead/courseDetailHead";
import CourseIntroDetail from "../../Components/CourseSectionPage/courseIntroDetailPage/courseIntroDetail";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import { useState } from "react";
import { firestore } from "../../firebase";
import { collection, getDocs } from "firebase/firestore";
import { useParams } from "react-router-dom";

export default function CourseIntroDetailMain() {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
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
      <CourseIntroDetail />
    </>
  );
}
