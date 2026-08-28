import { useState, useEffect, useRef } from "react";
import "./LeftSideBar.css";
import surgeryImg from "../../assets/surgery.jpg";
import thumbsup from "../../assets/thumbsup.png";
import heart from "../../assets/heart.png";
import { FaAngleDoubleRight, FaTimes } from "react-icons/fa";
import green_plus from "../../assets/green_cross.svg";
import blue_pencil from "../../assets/blue_pencil.svg";
import toast, { Toaster } from "react-hot-toast";
import { AiOutlineDelete } from "react-icons/ai";
import { firestore } from "../../firebase";
import { doc, getDoc, updateDoc, serverTimestamp, arrayUnion } from "firebase/firestore";
import { getCommunityPostImageList } from "../../utils/communityPostMedia";
import CommunityImageGallery from "../CommunityComponents/CommunityImageGallery";

const Card = ({
  post,
  showMore,
  toggleShowMore,
  showDelete,
  onDelete,
  name,
}) => {
  const {
    _id,
    description = "",
    contentType,
    likes,
    comments,
    createdAt,
  } = post;
  const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL;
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
  const [thumbnailUrl, setThumbnailUrl] = useState(null);

  useEffect(() => {
    if (contentType === "video") {
      const generateThumbnail = async () => {
        try {
          const video = document.createElement("video");
          video.src = fullContentUrl;
          video.crossOrigin = "anonymous";
          video.muted = true;
          video.currentTime = 1;

          await new Promise((resolve) => {
            video.onloadeddata = () => resolve();
          });

          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

          const thumbnail = canvas.toDataURL("image/png");
          setThumbnailUrl(thumbnail);

          video.remove();
          canvas.remove();
        } catch (error) {
          console.error("Error generating thumbnail:", error);
          setThumbnailUrl(surgeryImg);
        }
      };

      generateThumbnail();
    }
  }, [contentType, fullContentUrl]);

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

  const handleDelete = async () => {
    try {
      const response = await fetch(`${baseURL}/community/deletePost/${_id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Post deleted successfully!", {
          position: "bottom-center",
        });
        onDelete(_id);
      } else {
        toast.error("Failed to delete post.", {
          position: "bottom-center",
        });
      }
    } catch (error) {
      console.error("Error deleting post:", error);
      toast.error("An error occurred while deleting the post.", {
        position: "bottom-center",
      });
    }
  };

  return (
    <>
      <div className="activity-card">
        <div className="post-status">
          <h2>{name}</h2>
          <p>Posted on {formattedDate}</p>
          {showDelete && (
            <AiOutlineDelete
              style={{
                color: "red",
                fontSize: "16px",
                cursor: "pointer",
                marginLeft: "auto",
              }}
              onClick={handleDelete}
            />
          )}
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
                <img
                  src={thumbnailUrl || surgeryImg}
                  alt="video thumbnail"
                  onClick={openModal}
                  style={{ cursor: "pointer", maxWidth: "100%" }}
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
              {(likes ? likes.length : 0) || 0}{" "}
            </p>
          </div>
          <div className="comments">
            <p>{(comments ? comments.length : 0) || 0} Comments</p>{" "}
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

      {isModalOpen && isMultiImage && (
        <CommunityImageGallery
          images={imageList}
          startOpen
          sliderOnly
          onClose={closeModal}
        />
      )}

      {isModalOpen && !isMultiImage && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={closeModal}>
              <FaTimes />
            </button>
            {contentType === "image" ||
            contentType === "photo" ||
            contentType === "article" ? (
              <img
                src={fullContentUrl}
                alt="activity"
                className="modal-media"
              />
            ) : contentType === "video" ? (
              <video
                controls
                autoPlay
                src={fullContentUrl}
                className="modal-media"
              />
            ) : null}
          </div>
        </div>
      )}
    </>
  );
};

const ActivityCards = ({ name }) => {
  const userid = localStorage.getItem("uid");
  const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL;
  const [posts, setPosts] = useState([]);
  const [showMore, setShowMore] = useState({});
  const [showAllPosts, setShowAllPosts] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [showDeleteIcons, setShowDeleteIcons] = useState(false);
  const [newPost, setNewPost] = useState({
    file: null,
    description: "",
    contentType: "image",
  });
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

  const toggleShowMore = (postId) => {
    setShowMore((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const toggleShowAllPosts = () => {
    setShowAllPosts((prev) => !prev);
  };

  const openDialog = () => {
    setShowDialog(true);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setNewPost({ file: null, description: "", contentType: "image" });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewPost((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setNewPost((prev) => ({ ...prev, file }));
    }
  };

  const getAcceptAttribute = () => {
    switch (newPost.contentType) {
      case "image":
        return "image/*";
      case "video":
        return "video/*";
      case "pdf":
        return "application/pdf";
      default:
        return "image/*";
    }
  };
  const timeSpentEnoughRef = useRef(false);

  // This runs ONCE when component first mounts — never resets
  useEffect(() => {
    const timer = setTimeout(() => {
      timeSpentEnoughRef.current = true;
      console.log("User spent 15+ seconds on profile → eligible for points");
    }, 15000);

    // Cleanup only on unmount (e.g. user leaves page)
    return () => clearTimeout(timer);
  }, []); // Empty array = run only once

  const awardCreatePostPoints = async () => {
    if (!userid) return;

    if (!timeSpentEnoughRef.current) {
      console.log("User left or posted too quickly (<15s) → no points");
      return;
    }

    const userDocRef = doc(firestore, "EssentiaPoints", userid);

    try {
      const docSnap = await getDoc(userDocRef);
      if (!docSnap.exists()) {
        console.log("User document does not exist");
        return;
      }

      const data = docSnap.data();
      const dailyActions = data.dailyActions || {};
      const currentAccum = dailyActions.create_post_accum || 0;
      const currentDailyEP = data.dailyEP || 0;
      const currentTotalEP = data.totalEP || 0;
      const currentTier = data.tier || "bronze";

      // Already completed today?
      if (dailyActions.create_post === true) {
        console.log("Create post task already completed today");
        return;
      }

      if (currentAccum >= 1) {
        if (dailyActions.create_post !== true) {
          await updateDoc(userDocRef, {
            "dailyActions.create_post": true,
            lastUpdated: serverTimestamp(),
          });
        }
        return;
      }

      if (currentDailyEP >= 200) {
        console.log("Daily EP cap reached (200)");
        return;
      }

      const pointsToAdd = Math.min(20, 200 - currentDailyEP);
      const newAccum = currentAccum + 1;
      const newDailyEP = currentDailyEP + pointsToAdd;
      const newTotalEP = currentTotalEP + pointsToAdd;
      const isNowComplete = newAccum === 1;

      let newTier = currentTier;
      if (newTotalEP >= 10000 && !["platinum"].includes(currentTier)) {
        newTier = "platinum";
      } else if (
        newTotalEP >= 4000 &&
        !["gold", "platinum"].includes(currentTier)
      ) {
        newTier = "gold";
      } else if (
        newTotalEP >= 1500 &&
        !["silver", "gold", "platinum"].includes(currentTier)
      ) {
        newTier = "silver";
      }

      await updateDoc(userDocRef, {
        "dailyActions.create_post_accum": newAccum,
        "dailyActions.create_post": isNowComplete,
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        tier: newTier,
        lastUpdated: serverTimestamp(),
         streakHistory:arrayUnion(
           {
                  ep: basePoints,
                  subtitle: "You Created a Community Post",
                  timestamp: new Date(),
                  title: "Created a Community Post",
                  type: "ep_earned"
                }
         )
      });

      console.log(`Post created → +${pointsToAdd} EP (Task Completed!)`);
      toast.success(`+${pointsToAdd} EP for creating a post!`, {
        position: "bottom-center",
        duration: 4000,
      });
    } catch (error) {
      console.error("Error awarding create_post points:", error);
    }
  };
  const handleUpload = async () => {
    if (!newPost.file || !newPost.description || !userid) {
      toast.error(
        "Please provide a file, description, and ensure you are logged in.",
        {
          position: "bottom-center",
        }
      );
      return;
    }

    const formData = new FormData();
    formData.append("description", newPost.description);
    formData.append("userid", userid);
    formData.append("type", "post");

    if (newPost.contentType === "image") {
      formData.append("image", newPost.file);
    } else if (newPost.contentType === "video") {
      formData.append("video", newPost.file);
    } else if (newPost.contentType === "pdf") {
      formData.append("article", newPost.file);
    }

    try {
      const response = await fetch(`${baseURL}/community/createPost`, {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        const newPostData = await response.json();
        setPosts((prev) => [newPostData, ...prev]);
        closeDialog();
        toast.success("Post uploaded successfully!", {
          position: "bottom-center",
        });
        await awardCreatePostPoints();
      } else {
        console.error("Error uploading post:", response.statusText);
        toast.error("Failed to upload post.", {
          position: "bottom-center",
        });
      }
    } catch (error) {
      console.error("Error uploading post:", error);
      toast.error("An error occurred while uploading the post.", {
        position: "bottom-center",
      });
    }
  };

  const handleDeletePost = (postId) => {
    setPosts((prev) => prev.filter((post) => post._id !== postId));
  };

  const toggleDeleteIcons = () => {
    setShowDeleteIcons((prev) => !prev);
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
          <div className="edit-options">
            <div className="edit-option" onClick={openDialog}>
              <img src={green_plus} alt="Add post" />
            </div>
            <AiOutlineDelete
              style={{
                color: "red",
                fontSize: "16px",
                backgroundColor: "#001221",
                borderRadius: "50%",
                padding: "7px",
                cursor: "pointer",
              }}
              onClick={toggleDeleteIcons}
            />
          </div>
        </div>
      </div>
      {displayedPosts.map((post) => (
        <Card
          key={post._id}
          post={post}
          showMore={!!showMore[post._id]}
          toggleShowMore={() => toggleShowMore(post._id)}
          showDelete={showDeleteIcons}
          onDelete={handleDeletePost}
          name={name}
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

      {showDialog && (
        <div className="customDialogOverlay">
          <div className="customDialog">
            <div
              className="congratsCrossIcon"
              onClick={closeDialog}
              style={{ cursor: "pointer", marginBottom: "10px" }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
              </svg>
            </div>
            <h2 style={{ color: "white" }} className="top-heading">
              Create New Post
            </h2>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label className="low-heading">Content Type</label>
              <select
                name="contentType"
                value={newPost.contentType}
                onChange={handleInputChange}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "5px",
                  border: "1px solid #ddd",
                  background: "#fff",
                  color: "black",
                }}
                className="low-heading"
              >
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="pdf">PDF</option>
              </select>
            </div>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label className="low-heading">Upload File</label>
              <input
                type="file"
                accept={getAcceptAttribute()}
                onChange={handleFileChange}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "5px",
                  border: "1px solid #ddd",
                  background: "#fff",
                  boxSizing: "border-box",
                }}
              />
            </div>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label className="low-heading">Description</label>
              <textarea
                name="description"
                value={newPost.description}
                onChange={handleInputChange}
                placeholder="Enter post description..."
                className="textarea-classname"
              />
            </div>
            <div>
              <button
                onClick={closeDialog}
                style={{
                  padding: "10px 20px",
                  background: "#ccc",
                  color: "white",
                  border: "none",
                  borderRadius: "5px",
                  cursor: "pointer",
                  marginRight: "10px",
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                style={{
                  padding: "10px 20px",
                  background: "#007bff",
                  color: "white",
                  border: "none",
                  borderRadius: "5px",
                  cursor: "pointer",
                }}
              >
                Upload
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ActivityCards;
