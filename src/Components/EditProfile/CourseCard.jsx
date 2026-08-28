import "./Courses.css";
import "react-circular-progressbar/dist/styles.css";
import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
const CourseCard = ({
  title,
  image,
  description,
  percentage1,
  percentage2,
  borderColor,
}) => {
  return (
    <div
      className="course-card"
      style={{
        border: `1px solid ${borderColor}`,
        boxShadow: `0 0 6px 3px ${borderColor}`,
      }}
    >
      <div className="card-container">
        <div className="card-image">
          <img src={image} height={102} width={134} />
        </div>
        <div className="info">
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <div className="percentage">
          <div className="quizes">
            <CircularProgressbar
              value={percentage2}
              text={`${percentage2}%`}
              styles={buildStyles({
                textColor: "#fff",
                pathColor: "#0090FF",
                trailColor: "#2f3d54",
                textSize: "16px",
              })}
              strokeWidth={15}
            />
            <span>Quizzes</span>
          </div>
          <div className="course">
            <CircularProgressbar
              value={percentage1}
              text={`${percentage1}%`}
              styles={buildStyles({
                textColor: "#fff",
                pathColor: "#0090FF",
                trailColor: "#2f3d54",
                textSize: "16px",
              })}
              strokeWidth={15}
            />
            <span>Course</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseCard;
