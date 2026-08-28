import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import "./LeftSideBar.css";
import surgeryImg from "../../assets/surgery.jpg";
import thumbsup from "../../assets/thumbsup.png";
// import heart from "../../assets/heart.png";
import { FaAngleDoubleRight, FaTimes } from "react-icons/fa";
import toast, { Toaster } from "react-hot-toast";
import { getCommunityPostImageList } from "../../utils/communityPostMedia";
import CommunityImageGallery from "../CommunityComponents/CommunityImageGallery";

const Card = ({ post, showMore, toggleShowMore, name, highlight }) => {
  const {
    _id,
    description = "",
    contentType,
    likes,
    comments,
    createdAt,
  } = post;
  const imageList = getCommunityPostImageList(post);
  const fullContentUrl = imageList[0] || "";
  const isMultiImage =
    imageList.length > 1 &&
    (contentType === "image" ||
      contentType === "photo" ||
      contentType === "article");
  const shortText = description.slice(0, 100);
  const formattedDate = new Date(createdAt).toLocaleDateString();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const cardRef = useRef(null);

  const openModal = () => {
    if (
      contentType === "image" ||
      contentType === "photo" ||
      contentType === "article" ||
      contentType === "video"
    ) {
      setIsModalOpen(true);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
  };

  useEffect(() => {
    if (!highlight || !cardRef.current) return;
    const timer = setTimeout(() => {
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 250);
    return () => clearTimeout(timer);
  }, [highlight]);

  return (
    <>
      <div
        className={`activity-card${highlight ? " activity-card-highlight" : ""}`}
        id={`activity-post-${_id}`}
        ref={cardRef}
      >
        <div className="post-status">
          <h2>{name}</h2>
          <p>Posted on {formattedDate}</p>
        </div>
        <div className="content-activity">
          <div className="content-stuff-activity">
            <div className="activity-img">
              {contentType === "image" ||
              contentType === "photo" ||
              contentType === "article" ? (
                <img
                  src={fullContentUrl}
                  alt="activity"
                  onClick={openModal}
                  style={{ cursor: "pointer" }}
                />
              ) : contentType === "video" ? (
                <video
                  controls
                  src={fullContentUrl}
                  style={{ maxWidth: "100%", cursor: "pointer" }}
                  onClick={openModal}
                />
              ) : (
                <img src={surgeryImg} alt="activity" />
              )}
            </div>
            <div className="text">{showMore ? description : shortText}</div>
          </div>
          {description.length > 100 && (
            <span className="show-more-activity" onClick={toggleShowMore}>
              {showMore ? "...show Less" : "...show More"}
            </span>
          )}
        </div>
        <div className="card-footer">
          <div className="like">
            <img src={thumbsup} height={15} width={15} alt="thumbs up" />
            <p
              style={{
                color: "white",
                fontSize: "13px",
                marginLeft: "5px",
                fontWeight: "500",
              }}
            >
              {likes?.length || 0}
            </p>
          </div>
          <div className="comments">
            <p>{comments?.length || 0} Comments</p>
          </div>
        </div>
        <hr
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.5)",
            height: "1px",
            border: "none",
          }}
        />
      </div>

      {/* Multi-image: open dedicated slider modal */}
      {isModalOpen && isMultiImage && (
        <CommunityImageGallery
          images={imageList}
          startOpen
          sliderOnly
          onClose={closeModal}
        />
      )}

      {/* Single image / video: existing activity modal */}
      {isModalOpen && !isMultiImage && (
        <div className="activity-modal-overlay" onClick={closeModal}>
          <div
            className="activity-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="activity-modal-close"
              onClick={closeModal}
              aria-label="Close"
            >
              <FaTimes />
            </button>
            {contentType === "image" ||
            contentType === "photo" ||
            contentType === "article" ? (
              <img
                src={fullContentUrl}
                alt="activity"
                className="activity-modal-media"
              />
            ) : contentType === "video" ? (
              <video
                controls
                autoPlay
                src={fullContentUrl}
                className="activity-modal-media"
              />
            ) : null}
          </div>
        </div>
      )}
    </>
  );
};

const FriendsActivity = ({ name, userid }) => {
  const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL;
  const [searchParams] = useSearchParams();
  const highlightPostId = searchParams.get("post");
  const [posts, setPosts] = useState([]);
  const [showMore, setShowMore] = useState({});
  const [showAllPosts, setShowAllPosts] = useState(false);
  const defaultLimit = 5;

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const response = await fetch(
          `${baseURL}/community/getUserPosts/${userid}`
        );
        const data = await response.json();
        setPosts(data);
      } catch (error) {
        console.error("Error fetching posts:", error);
      }
    };

    if (userid) {
      fetchPosts();
    }
  }, [userid, baseURL]);

  useEffect(() => {
    if (!highlightPostId || !posts.length) return;
    const postIndex = posts.findIndex(
      (post) => String(post._id) === String(highlightPostId)
    );
    if (postIndex >= defaultLimit) {
      setShowAllPosts(true);
    }
    if (postIndex >= 0) {
      setShowMore((prev) => ({ ...prev, [highlightPostId]: true }));
    }
  }, [highlightPostId, posts]);

  useEffect(() => {
    if (!highlightPostId || !baseURL) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(
          `${baseURL}/community/getPostById/${highlightPostId}`
        );
        if (!response.ok) return;
        const data = await response.json();
        const full = data.post || data;
        if (!full || cancelled) return;
        setPosts((prev) => {
          const id = String(full._id || highlightPostId);
          const index = prev.findIndex((post) => String(post._id) === id);
          if (index === -1) {
            return [{ ...full, _id: full._id || highlightPostId }, ...prev];
          }
          const next = [...prev];
          next[index] = { ...next[index], ...full };
          return next;
        });
      } catch (error) {
        console.error("Error hydrating shared post:", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [highlightPostId, baseURL]);

  const toggleShowMore = (postId) => {
    setShowMore((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const toggleShowAllPosts = () => {
    setShowAllPosts((prev) => !prev);
  };

  const displayedPosts = showAllPosts ? posts : posts.slice(0, defaultLimit);

  return (
    <>
      <Toaster />
      <div className="activity-headers">
        <div className="edit-header">
          <h3>
            Activity<span className="semi">:</span>
          </h3>
          <div className="edit-options"></div>
        </div>
      </div>
      {displayedPosts.map((post) => (
        <Card
          key={post._id}
          post={post}
          showMore={!!showMore[post._id]}
          toggleShowMore={() => toggleShowMore(post._id)}
          name={name}
          highlight={String(post._id) === String(highlightPostId)}
        />
      ))}

      <div
        className="show-all"
        onClick={toggleShowAllPosts}
        style={{ cursor: "pointer" }}
      >
        <p>{showAllPosts ? "Show Less" : "Show More"}</p>
        <FaAngleDoubleRight className="more-button" />
      </div>
    </>
  );
};

export default FriendsActivity;
