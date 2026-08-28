import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
import "react-circular-progressbar/dist/styles.css";

const CircularProgress = ({ percentage }) => {
  return (
    <div style={{ width: 68, height: 68 }}>
      <CircularProgressbar
        value={percentage}
        text={`${percentage}%`}
        styles={buildStyles({
          textColor: "white",
          pathColor: "#0090FF",
          trailColor: "#2f3d54",
          textSize: "16px",
        })}
        strokeWidth={15}
      />
    </div>
  );
};


export default CircularProgress;