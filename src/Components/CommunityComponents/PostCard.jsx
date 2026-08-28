import { FaThumbsUp, FaComment, FaShare } from "react-icons/fa";
import { IoClose } from "react-icons/io5";
import person from "../../assets/guest.png";
import like from "../../assets/like.svg";
import dislike from "../../assets/dislike.svg";
import cross from "../../assets/cross.svg";
import dots from "../../assets/dot.svg";

import "./PostCard.css";

const PostCard = ({
  user,
  text,
  images,
  likes,
  comments,
  shares,
  avatar,
  CommentsClick,
  LikeClick,
}) => {
  return (
    <div className="post-card">
      {/* Header Section */}
      <div className="post-header">
        <div className="user-info">
          <img src={avatar} alt={user} className="avatar" />
          <span className="username">{user}</span>
        </div>
        <div className="card-options">
          <img src={dots} alt="Options" className="dots-icon skipopen" />
          <img
            className="skipopen"
            src={cross}
            style={{ height: "30px", width: "30px" }}
            alt="Close"
          />
        </div>
      </div>

      {/* Post Content */}
      <p className="post-text">{text}</p>

      {/* Images Section */}
      <div className="post-images">
        {images.map((img, index) => (
          <img
            key={index}
            src={img}
            alt={`Post ${index}`}
            className={`post-image ${
              index === 0 ? "large-image" : "small-image"
            }`}
          />
        ))}
      </div>

      {/* Reaction Section */}
      <div className="post-reactions">
        <div className="reactions">
          <div className="reaction" onClick={LikeClick}>
            <FaThumbsUp /> {likes}
          </div>
          <div className="reaction" onClick={CommentsClick}>
            <FaComment /> {comments}
          </div>
          <div className="reaction">
            <FaShare /> {shares}
          </div>
        </div>
        {/* <div className="votes">
          <p>Vote : </p>
          <div className="vote-icons">
            <img className="skipopen" src={like} alt="Like" />
            <img className="skipopen" src={dislike} alt="Dislike" />
          </div>
        </div> */}
      </div>
    </div>
  );
};

export default PostCard;
