import { useEffect } from "react";
import "./LeftSideBar.css";
import { FaFlag } from "react-icons/fa6";
import { gsap } from "gsap";
import img from "../../assets/profile-bg.jpg";
import info from "../../assets/info.svg";
import CircularProgress from "./CircularProgress";

const ProfileCard = ({ imageUrl, name, title, userCover }) => {
  useEffect(() => {
    gsap.from(".profile-card-container", {
      y: -100, // Start 100px above its final position
      opacity: 0, // Start fully transparent
      duration: 0.8, // Animation duration
      ease: "power2.out", // Smooth easing
      stagger: 0.2, // Slight delay for multiple cards (if applicable)
    });
  }, []); // Empty dependency array to run once on mount

  return (
    <div className="profile-card-container">
      <div className="background-section">
        <img src={userCover || img} alt="cover" />
      </div>

      <div className="info-section">
        <div className="profile">
          <div className="profile-picture">
            <img src={imageUrl || img} alt="alt" />
          </div>
          <div className="profile-info">
            <h2>{name}</h2>
            <p>{title}</p>
            <h4>Competition Percentage</h4>
            <div className="percentages">
              <span className="percentage-one">
                <CircularProgress percentage={75} />
                <span>Courses</span>
              </span>
              <span className="percentage-two">
                <CircularProgress percentage={65} />
                <span>Quizzes</span>
              </span>
            </div>
          </div>
        </div>
        <div className="about-section">
          <h2 className="about-heading">About</h2>
          <p className="about-content">{title}</p>

          <div className="about-footer">
            <div className="about-profile">
              <img src={info} height={14} width={15} alt="info" />
              <p>About this profile</p>
            </div>

            <div className="buttons">
              <button className="chat-button">Chat</button>
              <div className="report">
                <FaFlag color="red" />
                <p>Report/block</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileCard;