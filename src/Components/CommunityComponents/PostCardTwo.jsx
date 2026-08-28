import "./PostCardTwo.css";
import cross from "../../assets/cross.svg";
import { FaThumbsUp, FaComment, FaShare } from "react-icons/fa";
import dots from "../../assets/dot.svg";
import like from "../../assets/like.svg";
import dislike from "../../assets/dislike.svg";
const PostCardTwo = ({
  user,
  avatar,
  text2,
  image,
  likes,
  comments,
  shares,
  secondImage,
  CommentsClick,
  LikeClick,
}) => {
  return (
    <div className="post-card-two">
      <div className="post-header">
        <div className="user-info">
          <img src={avatar} alt={user} className="avatar" />
          <span className="username">{user}</span>
        </div>
        <div className="card-options">
          <img src={dots} alt="Options" className="dots-icon skipopen" />
          <img src={cross} alt="Close" className="close-icon skipopen" />
        </div>
      </div>

      <div className="post-card-two-content">
        <div className="post-card-two-upper">
          <div className="post_oracle">
            <div className="post_oracle_img">
              <img src={image} />
            </div>
            <div className="post_oracle_img">
              <img src={secondImage} />
            </div>
          </div>
          <div className="post-card-two-first-text"></div>
        </div>

        <div className="post-card-two-lower">
          <p>{text2}</p>
        </div>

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
    </div>
  );
};

export default PostCardTwo;
