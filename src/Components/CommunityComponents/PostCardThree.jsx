import "./PostCardThree.css";
import "./PostCardTwo.css";
import "./PostCard.css";
import { FaThumbsUp, FaComment, FaShare } from "react-icons/fa";
import { useState, useRef } from "react";
import toast, { Toaster } from "react-hot-toast";
import { firestore } from "../../firebase";
import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import useUserTier from "../../hooks/useUserTier";
import {
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor,
} from "../../hooks/tierUtils";
import CommunityImageGallery from "./CommunityImageGallery";

const PostCardThree = ({
  user,
  avatar,
  contentUrl,
  contentUrls,
  contentType,
  text,
  likes, // array of user IDs who liked
  comments, // number as string
  shares, // number as string
  postId,
  CommentsClick, // opens comment dialog
  LikeClick, // parent handles like + points
  sharePost = false,
  onShareClick, // for share dialog
  userId, // Add this prop - the post owner's user ID
}) => {
  // Use the userId prop to get the post owner's tier
  const { currentTier, isVerified: tierVerified, hasYearlySubscription: userYearly, swordBadgeSrc } = useUserTier(userId);
  const usernameColor = getUsernameColor(currentTier);
  const profileImageStyle = getProfileImageStyle(currentTier);
  const mainBadge = getMainProfileBadge(currentTier, tierVerified);
  const badgeStyle = mainBadge ? getBadgeStyle(mainBadge.isTierBadge) : null;
  const showBadge = userYearly || (mainBadge && badgeStyle);
  const profileBadge = userYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;

  const [showCommentInput, setShowCommentInput] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [commentCount, setCommentCount] = useState(comments || "0");

  const userid = localStorage.getItem("uid");
  const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL;

  // Comment typing tracking refs (same as CommunitySection.jsx)
  const typingStartTime = useRef(null); // When user started typing
  const hasTypedEnough = useRef(false); // Did they type ≥4 seconds?

  const handleCommentClick = () => {
    setShowCommentInput(!showCommentInput);
  };

  // Points system for comments (same as CommunitySection.jsx)
  const awardCommentPoints = async () => {
    if (!userid) return;

    const userDocRef = doc(firestore, "EssentiaPoints", userid);

    try {
      const docSnap = await getDoc(userDocRef);
      if (!docSnap.exists()) return;

      const data = docSnap.data();
      const dailyActions = data.dailyActions || {};
      const currentAccum = dailyActions.comment_accum || 0;
      const currentDailyEP = data.dailyEP || 0;
      const currentTotalEP = data.totalEP || 0;
      const currentHiddenPoints = Number(data.hiddenPoints) || 0;
      const currentTier = data.tier || "bronze";

      // Max 3 comments per day for points
      if (dailyActions.comment === true || currentAccum >= 3) {
        return;
      }
      const basePointsRef = doc(firestore, "EPPoints", userid);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(basePointsData?.CommentOnCommunityPost) || 5;
      const capReached = currentDailyEP >= 200;

      let pointsToVisible = 0;
      if (!capReached) {
        pointsToVisible = Math.min(basePoints, 200 - currentDailyEP);
      }

      const newAccum = currentAccum + 1;
      const newDailyEP = currentDailyEP + pointsToVisible;
      const newTotalEP = currentTotalEP + pointsToVisible;
      const newHiddenPoints = currentHiddenPoints + basePoints; // Always +5
      const isComplete = newAccum >= 3;

      let newTier = currentTier;
      if (newTotalEP >= 10000 && !["platinum"].includes(currentTier))
        newTier = "platinum";
      else if (
        newTotalEP >= 4000 &&
        !["gold", "platinum"].includes(currentTier)
      )
        newTier = "gold";
      else if (
        newTotalEP >= 1500 &&
        !["silver", "gold", "platinum"].includes(currentTier)
      )
        newTier = "silver";

      await updateDoc(userDocRef, {
        "dailyActions.comment_accum": newAccum,
        "dailyActions.comment": isComplete,
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        hiddenPoints: newHiddenPoints, // Always +5
        tier: newTier,
        lastUpdated: serverTimestamp(),
        streakHistory: arrayUnion({
          ep: basePoints,
          subtitle: "You Commented on a Community Post",
          timestamp: new Date(),
          title: "Commented on a Community Post",
          type: "ep_earned",
        }),
      });

      if (capReached) {
        console.log(
          `+5 EP earned (hidden only - cap reached) for thoughtful comment`
        );
      } else {
        console.log(`+${pointsToVisible} EP awarded for thoughtful comment`);
      }
    } catch (error) {
      console.error("Error awarding comment points:", error);
    }
  };

  const handleMakeComment = async () => {
    if (!commentText.trim()) {
      toast.error("Comment cannot be empty.");
      return;
    }

    // Capture typing status BEFORE resetting
    const typedEnoughForPoints = hasTypedEnough.current;

    try {
      const response = await fetch(`${baseURL}/community/makeComment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userid,
          postid: postId,
          commentBody: commentText.trim(),
        }),
      });

      if (response.ok) {
        // Success: update UI
        setCommentText("");
        setCommentCount((prev) => (parseInt(prev || "0", 10) + 1).toString());

        // Reset typing state AFTER checking
        typingStartTime.current = null;
        hasTypedEnough.current = false;

        // Award points if conditions met
        if (typedEnoughForPoints) {
          const pointsAwarded = await awardCommentPoints();
          if (pointsAwarded) {
            // Check if user has already completed comment task today
            const pointsRef = doc(firestore, "EssentiaPoints", userid);
            const snap = await getDoc(pointsRef);

            if (snap.exists()) {
              const data = snap.data();
              const dailyActions = data.dailyActions || {};

              // Only show "+5 EP earned" if comment is not true AND comment_accum < 3
              if (
                !dailyActions.comment &&
                (dailyActions.comment_accum || 0) < 3
              ) {
                toast.success("Comment posted! +5 EP earned", {
                  position: "bottom-center",
                  duration: 4000,
                });
              } else {
                toast.success("Comment posted!", {
                  position: "bottom-center",
                });
              }
            } else {
              toast.success("Comment posted! +5 EP earned", {
                position: "bottom-center",
                duration: 4000,
              });
            }
          } else {
            toast.success("Comment posted!", {
              position: "bottom-center",
            });
          }
        } else {
          toast.success("Comment posted!", {
            position: "bottom-center",
          });
        }
      } else {
        toast.error("Failed to post comment.");
      }
    } catch (error) {
      console.error("Error posting comment:", error);
      toast.error("Error posting comment.");
    }
  };

  const ShareClick = () => {
    if (onShareClick) onShareClick(postId);
  };

  const hasLiked = Array.isArray(likes) && likes.includes(userid);
  const likeCount = Array.isArray(likes) ? likes.length : 0;

  const resolveMediaUrl = (url) => {
    if (!url) return "";
    return String(url).startsWith("http") ? String(url) : `${baseURL}/${url}`;
  };

  const getImageList = () => {
    const fromArray = Array.isArray(contentUrls)
      ? contentUrls
      : Array.isArray(contentUrl)
      ? contentUrl
      : null;

    if (fromArray && fromArray.length > 0) {
      return fromArray.map(resolveMediaUrl).filter(Boolean);
    }

    if (typeof contentUrl === "string" && contentUrl.trim()) {
      if (contentUrl.includes(",")) {
        return contentUrl
          .split(",")
          .map((part) => resolveMediaUrl(part.trim()))
          .filter(Boolean);
      }
      return [resolveMediaUrl(contentUrl)];
    }

    return [];
  };

  const renderContent = () => {
    const imageList = getImageList();

    switch (contentType) {
      case "image":
      case "photo":
        if (imageList.length >= 1) {
          return <CommunityImageGallery images={imageList} />;
        }
        return null;
      case "video": {
        const fullUrl = imageList[0] || resolveMediaUrl(contentUrl);
        return (
          <div className="post-meaning">
            <video controls preload="metadata">
              <source src={fullUrl + "#t=0.1"} type="video/mp4" />
              Your browser does not support video.
            </video>
          </div>
        );
      }
      case "article": {
        const fullUrl = imageList[0] || resolveMediaUrl(contentUrl);
        if (String(contentUrl || "").endsWith(".pdf") || fullUrl.endsWith(".pdf")) {
          return (
            <div className="post-meaning">
              <a href={fullUrl} target="_blank" rel="noopener noreferrer">
                <embed
                  src={fullUrl}
                  type="application/pdf"
                  width="100%"
                  height="500px"
                />
              </a>
            </div>
          );
        }
        return (
          <div className="post-card-three-image">
            <img src={fullUrl} alt="Article" loading="lazy" />
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <div className="post-card-three">
        {/* Header */}
        <div className="post-header">
          <div className="user-info" style={{ position: "relative" }}>
            <div style={{ position: "relative" }}>
              <img
                src={avatar}
                alt={user}
                className="avatar"
                style={profileImageStyle}
              />{" "}
              {showBadge && profileBadge && (
                <img
                  src={profileBadge.src}
                  alt={profileBadge.alt}
                  style={{
                    position: "absolute",
                    bottom: "20px",
                    right: "0px",
                    width: "30px",
                    height: "30px",
                    ...(userYearly ? { transform: "rotate(-20deg)" } : {}),
                  }}
                />
              )}
            </div>
            <span className="username" style={{ color: usernameColor }}>
              {user || "Unknown User"}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="post-card-three-content">
          {renderContent()}
          <div className="post-card-three-description">
            <p className="post-card-three-text">{text}</p>
          </div>
        </div>

        {/* Reactions */}
        <div className="post-reactions">
          <div className="reactions">
            {/* LIKE BUTTON */}
            <div
              className="reaction"
              onClick={() => LikeClick(postId)}
              style={{ cursor: "pointer" }}
            >
              <FaThumbsUp
                style={{
                  color: hasLiked ? "rgba(219, 92, 0, 1)" : "white",
                }}
              />{" "}
              {likeCount}
            </div>

            {/* COMMENT BUTTON */}
            <div className="reaction" onClick={handleCommentClick}>
              <FaComment /> {commentCount}
            </div>

            {/* SHARE BUTTON */}
            {sharePost && (
              <div className="reaction" onClick={ShareClick}>
                <FaShare /> {shares || 0}
              </div>
            )}
          </div>
        </div>

        {/* Quick Comment Input */}
        {showCommentInput && (
          <div className="overall_seem">
            <div className="original_post">
              <input
                type="text"
                className="input-classname"
                placeholder="Write a comment..."
                value={commentText}
                onChange={(e) => {
                  const value = e.target.value;

                  // Start timer when user types first character
                  if (
                    !typingStartTime.current &&
                    value.length > 0 &&
                    value.length === 1
                  ) {
                    typingStartTime.current = Date.now();
                  }

                  // Reset if user deletes everything
                  if (value.length === 0) {
                    typingStartTime.current = null;
                    hasTypedEnough.current = false;
                  }

                  // Update hasTypedEnough if typing duration >= 4 seconds
                  if (typingStartTime.current && value.length > 0) {
                    const duration =
                      (Date.now() - typingStartTime.current) / 1000;
                    if (duration >= 4) {
                      hasTypedEnough.current = true;
                    }
                  }

                  setCommentText(value);
                }}
                onKeyDown={(e) => e.key === "Enter" && handleMakeComment()}
              />
              <button
                onClick={handleMakeComment}
                style={{
                  padding: "10px 20px",
                  background: "#007bff",
                  color: "white",
                  border: "none",
                  borderRadius: "10px",
                  cursor: "pointer",
                  height: "50px",
                }}
                className="low-heading"
              >
                Post
              </button>
            </div>

            <div
              className="low-heading"
              onClick={CommentsClick}
              style={{
                cursor: "pointer",
                color: "rgba(219, 92, 0, 1)",
                marginTop: "8px",
              }}
            >
              See All Comments
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default PostCardThree;
