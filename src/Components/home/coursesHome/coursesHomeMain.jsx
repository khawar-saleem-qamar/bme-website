import CoursesLeft from "./courseLeft";
import CoursesRight from "./coursesRight";
import "./courses.css";
import { useRef } from "react";

export default function CourseHome(){
  var parentRef = useRef(null)
    return(
        <>
        <div className="coursesMain">
          <div className="courses" ref={parentRef}>
          <CoursesLeft root={parentRef}/>
          <CoursesRight/>
          </div>
        </div>
        
        </>
    )
}