import FriendsProfileCard from "../EditProfile/FriendsProfileCard";
import "./LeftSideBar.css";
import ProfileCard from "./ProfileCard";
const LeftSideBar = ({ imageUrl, name, title, userCover, userid, userJob }) => {
  return (
    <div className="leftbar-container">
      <FriendsProfileCard
        imageUrl={imageUrl}
        name={name}
        title={title}
        userCover={userCover}
        userid={userid}
        userJob={userJob}
        // userId={userid}
      />
    </div>
  );
};

export default LeftSideBar;
