import "./deviceLibraryDetailedSection.css";
import course1 from "../../../assets/courseImage1.png";
import course2 from "../../../assets/courseImage2.png";
import course3 from "../../../assets/courseImg3.png";

export default function DeviceLibraryDetailedSection(){
    return(
        <>
        <div className="deviceLibraryDetailedMain">
            <div className="deviceLibraryDetailed">
                <div className="deviceLibraryDetailedHeading">
                    <p>
                    Unlock Expertise through 22 specialized BME courses <span>!</span>
                    </p>
                </div>
                <div className="deviceLibraryDetailedDesc">
                    <p>
                    Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.
                    </p>
                </div>
                <div className="deviceLibraryDetailedImg">
                    <div className="deviceLibraryDetailedUl">
                        <ul>
                            <li>
                            University-level depth
                            </li>
                            <li>
                            Engaging and practical
                            </li> 
                            <li>
                            Exam-ready content
                            </li>
                        </ul>
                    </div>
                    <div className="deviceLibraryDetailedImages">
                        <img src={course1} alt="" />
                        <img src={course2} alt="" />
                        <img src={course3} alt="" />
                    </div>
                </div>
                <div className="deviceLibraryDetailedDesc">
                    <p>
                    Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge. crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.Gain mastery with courses crafted to provide not just knowledge, but career-transforming skills. Each course dives deep into critical areas of biomedical engineering to give you a competitive edge.
                    </p>
                </div>
            </div>
        </div>
        </>
    )
}