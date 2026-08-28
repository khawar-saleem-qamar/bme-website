import { useState } from "react";
import NextPageComp2 from "../../../../customComponents/nextPageComp/nextPage2";
import CourseDetailDesignCTabBar from "../../courseDetailPage3/courseDetailDesignCTabBar/courseDetailDesignCTabBar";
import "./basicCourseDetail.css";


export default function BascicCourseDetail(){
       const [currentPage, setCurrentPage] = useState(1);
    
        const scrollToTop = () => {
            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }
    return(
        <>
         <div className="courseDetailPageDesignCMain">
                        <div className="courseDetailPageDesignC">
                            <CourseDetailDesignCTabBar />
                            {currentPage === 2 || currentPage === 3
                                ? ""
                                : ""
                            }
        
                            <div className="courseDetailsDesignBLeft courseDetailPageDesignCRight basicCourseDetailRight">
                                <div className="courseDetailsDesignBLeftHeading">
                                    <p>
                                        Unlock Expertise through 22 specialized BME courses
                                    </p>
                                </div>
                                <div className="courseDetailsDesignBLeftDesc">
                                    <p>
                                        Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. <span className="orangeText">Each course dives deep into critical areas of biomedical engineering</span> to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but <span className="blueText">career-transforming skills.</span> Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not <span className="blueText">just knowledge, but career-transforming</span> skills.
                                    </p>
                                </div>
        
                                <div className="courseDetailsDesignBLeftHeading">
                                    <p>
                                        Unlock Expertise through 22 specialized BME courses
                                    </p>
                                </div>
                                <div className="courseDetailsDesignBLeftDesc">
                                    <p>
                                        Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. <span className="orangeText">Each course dives deep into critical areas of biomedical engineering</span> to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but <span className="blueText">career-transforming skills.</span> Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not <span className="blueText">just knowledge, but career-transforming</span> skills.
                                    </p>
                                    <p>
                                        Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. <span className="orangeText">Each course dives deep into critical areas of biomedical engineering</span> to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but <span className="blueText">career-transforming skills.</span> Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not <span className="blueText">just knowledge, but career-transforming</span> skills.
                                    </p>
                                    <p>
                                        Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. <span className="orangeText">Each course dives deep into critical areas of biomedical engineering</span> to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but <span className="blueText">career-transforming skills.</span>
                                    </p>
                                    <p>
                                        Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. <span className="orangeText">Each course dives deep into critical areas of biomedical engineering</span> to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but <span className="blueText">career-transforming skills.</span>
                                    </p>
                                    <p>
                                        Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. <span className="orangeText">Each course dives deep into critical areas of biomedical engineering</span> to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but <span className="blueText">career-transforming skills.</span>
                                    </p>
                                </div>
        
                            </div>
                            {/* {currentPage === 2
                                ? <CourseDetailsDesignCSlider />
                                : ""
                            } */}
                            {/* {currentPage === 3 ? (
                                                            quizCompleted ? <CourseDetailSliderB /> : <CourseDesignBQuiz onQuizComplete={() => setQuizCompleted(true)} />
                                                        ) : (
                                                            <CourseDetailSliderB />
                                                        )} */}
                    {/* {currentPage === 3 && (
            <>
               
                    <div className="courseDetailCQuizMain">
                        <CourseDesignBQuiz onQuizComplete={() => setQuizCompleted(true)} />
                    </div>
               
             
            </>
        )} */}
        
        
                        </div>
        
                    </div>
                    <div className="nextpageCourseDetailDesingB">
                        <NextPageComp2
                            totalPages={1}
                            currentPage={1}
                            onPageChange={(page) => {
                                setCurrentPage(page);
                                scrollToTop();
                            }} />
                    </div>
        </>
    )
}