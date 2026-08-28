import { useEffect, useState } from "react";
import BasicCourseDetailSectionHead from "../../Components/CourseSectionPage/courseBasicPage/basicCourseHead/basicCourseHead";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import BascicCourseDetail from "../../Components/CourseSectionPage/courseBasicPage/basicCourseDetail/basicCourseDetail";


export default function BasicDetailPage(){
      useEffect(() => {
                window.scrollTo({
                  top: 0,
                  behavior: "smooth"
                });
              }, []);
    
              const [isScrolled, setIsScrolled] = useState(false);
                
                    useEffect(() => {
                        const handleScroll = () => {
                            setIsScrolled(window.scrollY > 0);
                        };
                        window.addEventListener("scroll", handleScroll);
                        return () => window.removeEventListener("scroll", handleScroll);
                    }, []);
    return(
        <>
          <div className="navbarMain" >
                      <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`} >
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
                      <BasicCourseDetailSectionHead/>
                      <BascicCourseDetail/>
        </>
    )
}