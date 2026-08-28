import img from "../../assets/placeholder_user.png";
const professionalExperience = [
  {
    img: img,
    title: "Software Developer",
    place: "Mount Siniai Hospital",
    time: "Full time",
    duration: "Jan 2020 - Present",
    location: "London",
  },
  {
    img: img,
    title: "Software Developer",
    time: "Full time",
    place: "Mount Siniai Hospital",
    duration: "Jan 2020 - Present",
    location: "London",
  },
];
import { FaAngleDoubleRight } from "react-icons/fa";
import "./ProfessionalExperience.css";

const ProfessionalExperience = () => {
  return (
    <div className="professional-experience">
      <div className="professional-experience-heading">
        <h3>
          Professional Experience<span className="semi">:</span>
        </h3>
      </div>

      <div className="professional-experience-section">
        {professionalExperience.map((exp, index) => (
          <>
            <div key={index} className="professional-experience-list">
              <div className="professional-experience-img">
                {/* <img src={exp.img} alt="" height={61} width={61} /> */}
                <span>MSH</span>
              </div>
              <div className="professional-experience-info">
                <p style={{ fontSize: 12 }}>{exp.place}</p>
                <p>{exp.time}</p>
                <p>{exp.duration}</p>
                <p>{exp.location}</p>
              </div>
            </div>
            <div
              style={{
                marginTop: 10,
                marginBottom: 20,
                fontSize: 12,
                fontWeight: 400,
              }}
            >
              {exp.title}
            </div>
            <hr
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.5)",
                height: "1px",
                border: "none",
              }}
            />
          </>
        ))}
      </div>

      <div className="show-all">
        <p>Show all Professional Experience</p>
        <FaAngleDoubleRight className="more-button" />
      </div>
    </div>
  );
};

export default ProfessionalExperience;
