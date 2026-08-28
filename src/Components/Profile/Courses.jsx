import CourseCard from "./CourseCard";
import img from "../../assets/prosthetic.png";
import { FaAngleDoubleRight } from "react-icons/fa";
import anatomy from "../../assets/anatomy.png";
import bio_medics from "../../assets/bio-medics.png";
import double_arrow from "../../assets/double_arrow.svg";
import "./Courses.css";

const Courses = () => {
  return (
    <div className="courses-container">
      <div className="courses-heading">
        <h3>
          Courses From BMEssentia<span className="semi">:</span>
        </h3>
      </div>

      <div className="courses-section-friend-profile">
        <CourseCard
          title={"Prosthetic Surgery"}
          description={
            "The Device Library is a centralized resource for managing, accessing, and sharing information about medical devices, tools, and equipment."
          }
          percentage1={75}
          percentage2={59}
          borderColor={"#0090FFB2"}
          image={img}
        />
        <img className="double-arrows" src={double_arrow}  />
        <CourseCard
          title={"Anatomy"}
          description={
            "The Device Library is a centralized resource for managing, accessing, and sharing information about medical devices, tools, and equipment."
          }
          percentage1={75}
          percentage2={59}
          borderColor={"#CC00FF"}
          image={anatomy}
        />
        <img className="double-arrows" src={double_arrow} />
        <CourseCard
          title={"Bio-Materials"}
          description={
            "The Device Library is a centralized resource for managing, accessing, and sharing information about medical devices, tools, and equipment."
          }
          percentage1={75}
          percentage2={59}
          borderColor={"#FF0000"}
          image={bio_medics}
        />
      </div>
      <hr style={{ backgroundColor: '#004B8580', height: '2px', border: 'none' }} />
      <div className="show-all">
        <p>Show all current courses</p>
        <FaAngleDoubleRight className="more-button" />
      </div>
    </div>
  );
};

export default Courses;
