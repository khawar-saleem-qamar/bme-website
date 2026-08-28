import "./LeftSideBar.css";

import ProfileCard from "./ProfileCard";

// import ProfileCard from "../Profile/ProfileCard"
const LeftSideBar = ({ imageUrl, name, title }) => {
  return (
    <div className="leftbar-container">
      <ProfileCard imageUrl={imageUrl} name={name} title={title} />
    </div>
  );
};

export default LeftSideBar;
