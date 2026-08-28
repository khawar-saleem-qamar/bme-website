import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "react-router-dom";
import PostCardThree from "../../Components/CommunityComponents/PostCardThree";
import { firestore } from "../../firebase";
import {
  doc,
  getDoc,
  collection,
  getDocs,
  updateDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import person from "../../assets/guest.png";
import toast, { Toaster } from "react-hot-toast";
import useUserTier from "../../hooks/useUserTier";
import {
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor, // ← Added for tier-based username color
} from "../../hooks/tierUtils";
import { getCommunityPostImageList } from "../../utils/communityPostMedia";

const fetchWithRetry = async (url, options, retries = 3, delay = 1000) => {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      if (i < retries - 1) {
        console.warn(`Retrying... Attempt ${i + 1} failed: ${error.message}`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
};

const PostPage = () => {
  const { postId, receiverId, loggedId } = useParams();
  console.log(receiverId, "receiverId", postId, "postId", loggedId, "loggedId");
  const userid = localStorage.getItem("uid");
  console.log(userid, "userid");
  const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL;
  const [post, setPost] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [canViewPost, setCanViewPost] = useState(false);

  const UserAvatarWithTier = ({
    userId,
    avatar,
    size = 40,
    className = "",
    username,
    showUsername = true,
  }) => {
    const { currentTier, isVerified: tierVerified, hasYearlySubscription: userYearly, swordBadgeSrc } = useUserTier(userId);
    const usernameColor = getUsernameColor(currentTier);
    const profileImageStyle = getProfileImageStyle(currentTier);
    const mainBadge = getMainProfileBadge(currentTier, tierVerified);
    const badgeStyle = mainBadge ? getBadgeStyle(mainBadge.isTierBadge) : null;
    const showBadge = userYearly || (mainBadge && badgeStyle);
    const profileBadge = userYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;

    const badgeSize = size === 40 ? "20px" : size === 30 ? "18px" : "15px";
    const badgeRight = size === 40 ? "-10px" : size === 30 ? "-10px" : "-5px";
    const badgeBottom = size === 40 ? "18px" : size === 30 ? "10px" : "-5px";

    return (
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ position: "relative", display: "inline-block" }}>
          <img
            src={avatar}
            alt="User"
            style={{
              width: `${size}px`,
              height: `${size}px`,
              borderRadius: "50%",
              ...profileImageStyle,
            }}
            className={className}
            onError={(e) => {
              e.target.src = person;
            }}
          />
          {showBadge && profileBadge && (
            <img
              src={profileBadge.src}
              alt={profileBadge.alt}
              style={{
                position: "absolute",
                bottom: badgeBottom,
                right: badgeRight,
                width: badgeSize,
                height: badgeSize,
                ...(userYearly ? { transform: "rotate(-20deg)" } : {}),
              }}
            />
          )}
        </div>
        {showUsername && username && (
          <strong
            style={{ color: usernameColor, marginLeft: "10px" }}
            className="low-heading"
          >
            {username}
          </strong>
        )}
      </div>
    );
  };

  const fetchPost = useCallback(async () => {
    if (!postId || !baseURL) {
      console.error("Invalid postId or baseURL", { postId, baseURL });
      setError("Invalid post ID or API URL");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetchWithRetry(
        `${baseURL}/community/getPostById/${postId}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.post) {
        throw new Error("No post data found from API");
      }

      const postData = response.post;

      const userDocRef = doc(firestore, "users", postData.userid);
      const userDocSnap = await getDoc(userDocRef);
      let userData = { name: "Unknown User", pfp: person };

      if (userDocSnap.exists() && userDocSnap.id === postData.userid) {
        userData = userDocSnap.data();
      }

      setPost({
        ...postData,
        user: userData.name || "Unknown User",
        avatar: userData.pfp || person,
        likes: postData.likes || [],
        comments: postData.comments || [],
        shares: postData.shares || 0,
      });
    } catch (error) {
      console.error("Error fetching post from API:", error);

      try {
        const postDocRef = doc(firestore, "posts", postId);
        const postDocSnap = await getDoc(postDocRef);

        if (postDocSnap.exists()) {
          const postData = postDocSnap.data();
          const userDocRef = doc(firestore, "users", postData.userid);
          const userDocSnap = await getDoc(userDocRef);
          let userData = { name: "Unknown User", pfp: person };

          if (userDocSnap.exists() && userDocSnap.id === postData.userid) {
            userData = userDocSnap.data();
          }

          setPost({
            ...postData,
            _id: postId,
            user: userData.name || "Unknown User",
            avatar: userData.pfp || person,
            likes: postData.likes || [],
            comments: postData.comments || [],
            shares: postData.shares || 0,
          });
        } else {
          throw new Error("Post not found in Firestore");
        }
      } catch (fallbackError) {
        console.error("Error fetching post from Firestore:", fallbackError);
        setError("Failed to load post. Please try again later.");
        setPost(null);
      }
    } finally {
      setLoading(false);
    }
  }, [postId, baseURL]);

  useEffect(() => {
    if (
      (receiverId && userid && receiverId === userid) ||
      (loggedId && userid && loggedId === userid)
    ) {
      setCanViewPost(true);
      fetchPost();
    } else {
      setCanViewPost(false);
      setLoading(false);
    }
  }, [receiverId, loggedId, userid, fetchPost]);

  const fetchComments = async () => {
    try {
      const data = await fetchWithRetry(
        `${baseURL}/community/getComments/${postId}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      const commentsData = data.comments || [];

      const commentsWithUserData = await Promise.all(
        commentsData.map(async (comment) => {
          let userName = "Unknown User";
          let userPfp = person;
          try {
            const userDocRef = doc(firestore, "users", comment.userid);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists() && userDocSnap.id === comment.userid) {
              const userData = userDocSnap.data();
              userName = userData.name || "Unknown User";
              userPfp = userData.pfp || person;
            }
          } catch (error) {
            console.error(
              `Error fetching user data for comment ${comment.userid}:`,
              error
            );
          }

          const repliesPromises = (comment.replies || []).map(
            async (ReplyId) => {
              const reply = commentsData.find((c) => c._id === ReplyId);
              if (!reply) {
                console.warn(`Reply ${ReplyId} not found in comments data`);
                return null;
              }

              let replyUserName = "Unknown User";
              let replyUserPfp = person;
              try {
                const replyUserDocRef = doc(firestore, "users", reply.userid);
                const replyUserDocSnap = await getDoc(replyUserDocRef);
                if (
                  replyUserDocSnap.exists() &&
                  replyUserDocSnap.id === reply.userid
                ) {
                  const replyUserData = replyUserDocSnap.data();
                  replyUserName = replyUserData.name || "Unknown User";
                  replyUserPfp = replyUserData.pfp || person;
                }
              } catch (error) {
                console.error(
                  `Error fetching user data for reply ${reply.userid}:`,
                  error
                );
              }

              return {
                ...reply,
                user: replyUserName,
                avatar: replyUserPfp,
              };
            }
          );

          const repliesWithUserData = (
            await Promise.all(repliesPromises)
          ).filter((reply) => reply !== null);

          return {
            ...comment,
            user: userName,
            avatar: userPfp,
            replies: repliesWithUserData,
          };
        })
      );

      const topLevelComments = commentsWithUserData.filter(
        (comment) => !comment.parentComment
      );

      setComments(topLevelComments);
    } catch (error) {
      console.error("Error fetching comments:", error);

      try {
        const commentsCollectionRef = collection(
          firestore,
          "posts",
          postId,
          "comments"
        );
        const commentsSnapshot = await getDocs(commentsCollectionRef);
        const commentsData = commentsSnapshot.docs.map((doc) => ({
          _id: doc.id,
          ...doc.data(),
        }));

        const commentsWithUserData = await Promise.all(
          commentsData.map(async (comment) => {
            let userName = "Unknown User";
            let userPfp = person;
            try {
              const userDocRef = doc(firestore, "users", comment.userid);
              const userDocSnap = await getDoc(userDocRef);
              if (userDocSnap.exists() && userDocSnap.id === comment.userid) {
                const userData = userDocSnap.data();
                userName = userData.name || "Unknown User";
                userPfp = userData.pfp || person;
              }
            } catch (error) {
              console.error(
                `Error fetching user data for comment ${comment.userid}:`,
                error
              );
            }

            const repliesPromises = (comment.replies || []).map(
              async (ReplyId) => {
                const replyDocRef = doc(
                  firestore,
                  "posts",
                  postId,
                  "comments",
                  ReplyId
                );
                const replyDocSnap = await getDoc(replyDocRef);
                if (!replyDocSnap.exists()) {
                  console.warn(`Reply ${ReplyId} not found in Firestore`);
                  return null;
                }
                const reply = replyDocSnap.data();

                let replyUserName = "Unknown User";
                let replyUserPfp = person;
                try {
                  const replyUserDocRef = doc(firestore, "users", reply.userid);
                  const replyUserDocSnap = await getDoc(replyUserDocRef);
                  if (
                    replyUserDocSnap.exists() &&
                    replyUserDocSnap.id === reply.userid
                  ) {
                    const replyUserData = replyUserDocSnap.data();
                    replyUserName = replyUserData.name || "Unknown User";
                    replyUserPfp = replyUserData.pfp || person;
                  }
                } catch (error) {
                  console.error(
                    `Error fetching user data for reply ${reply.userid}:`,
                    error
                  );
                }

                return {
                  ...reply,
                  _id: ReplyId,
                  user: replyUserName,
                  avatar: replyUserPfp,
                };
              }
            );

            const repliesWithUserData = (
              await Promise.all(repliesPromises)
            ).filter((reply) => reply !== null);

            return {
              ...comment,
              user: userName,
              avatar: userPfp,
              replies: repliesWithUserData,
            };
          })
        );

        const topLevelComments = commentsWithUserData.filter(
          (comment) => !comment.parentComment
        );

        setComments(topLevelComments);
      } catch (fallbackError) {
        console.error("Error fetching comments from Firestore:", fallbackError);
        setComments([]);
        setError("Failed to load comments. Please try again.");
      }
    }
  };

  const handleCommentsClick = (postId) => {
    setSelectedPostId(postId);
    setShowDialog(true);
    fetchComments();
  };

  const closeDialog = () => {
    setShowDialog(false);
    setComments([]);
    setCommentText("");
    setReplyingTo(null);
  };

  const LikeClick = async (postId) => {
    const userid = localStorage.getItem("uid");
    if (!userid || !postId) return;

    const hasLiked = post?.likes?.includes(userid) || false;
    const willLike = !hasLiked;

    setPost((prev) => ({
      ...prev,
      likes: willLike
        ? [...(prev.likes || []), userid]
        : (prev.likes || []).filter((id) => id !== userid),
    }));

    try {
      const response = await fetch(`${baseURL}/community/likePost`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postid: postId, userid }),
      });

      if (!response.ok) throw new Error("Failed to update like");

      if (willLike) {
        const pointsRef = doc(firestore, "EssentiaPoints", userid);
        const snap = await getDoc(pointsRef);

        if (snap.exists()) {
          const data = snap.data();
          const currentCount = data.dailyActions?.react_count || 0;
          const currentDailyEP = data.dailyEP || 0;
          const currentTotalEP = data.totalEP || 0;
          const currentHiddenPoints = Number(data.hiddenPoints) || 0;
          const currentTier = data.tier || "bronze";

          if (currentCount < 5 && currentDailyEP < 200) {
            const basePointsRef = doc(firestore, "EPPoints", userid);
            const basePointsSnap = await getDoc(basePointsRef);
            const basePointsData = basePointsSnap.data();
            const basePoints =
              Number(basePointsData?.ReactOnCommunityPost) || 1;
            const capReached = currentDailyEP >= 200;

            let pointsToVisible = 0;
            if (!capReached) {
              pointsToVisible = Math.min(basePoints, 200 - currentDailyEP);
            }

            const newCount = currentCount + 1;
            const newDailyEP = currentDailyEP + pointsToVisible;
            const newTotalEP = currentTotalEP + pointsToVisible;
            const newHiddenPoints = currentHiddenPoints + basePoints;
            const isNowCapped = newCount >= 5;

            let newTier = currentTier;
            if (newTotalEP >= 10000) newTier = "platinum";
            else if (newTotalEP >= 4000) newTier = "gold";
            else if (newTotalEP >= 1500) newTier = "silver";

            await updateDoc(pointsRef, {
              "dailyActions.react_count": newCount,
              "dailyActions.react_post": isNowCapped,
              dailyEP: newDailyEP,
              totalEP: newTotalEP,
              hiddenPoints: newHiddenPoints,
              tier: newTier,
              lastUpdated: serverTimestamp(),
              streakHistory: arrayUnion({
                ep: pointsToVisible,
                subtitle: "You Reacted to a Community Post",
                timestamp: new Date(),
                title: "Reacted to a Community Post",
                type: "ep_earned",
              }),
            });

            toast.success("+1 EP earned!", { duration: 2000 });
          }
        }
      }
    } catch (error) {
      console.error("Like failed:", error);
      toast.error("Failed to react");
      setPost((prev) => ({
        ...prev,
        likes: hasLiked
          ? [...(prev.likes || []), userid]
          : (prev.likes || []).filter((id) => id !== userid),
      }));
    }
  };

  const ShareClick = async () => {
    const creatorId = post?.userid || userid;
    const creatorName = post?.user || "Unknown User";
    const rawDescription = (post?.description || "").trim();
    const sentenceMatch =
      rawDescription.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
    let previewText = sentenceMatch.slice(0, 2).join(" ").trim();
    if (!previewText) previewText = rawDescription;
    if (previewText.length > 160) {
      previewText = `${previewText.slice(0, 160).trim()}...`;
    }

    const postUrl = `${window.location.origin}/friend-profile/${creatorId}?post=${postId}`;
    const shareData = {
      title: creatorName,
      text: previewText
        ? `${creatorName}\n\n"${previewText}"\n\n${postUrl}`
        : `${creatorName}\n\n${postUrl}`,
      url: postUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        setPost((prevPost) => ({
          ...prevPost,
          shares: prevPost.shares ? prevPost.shares + 1 : 1,
        }));
      } else {
        await navigator.clipboard.writeText(shareData.text || shareData.url);
        alert("Post link copied to clipboard!");
        setPost((prevPost) => ({
          ...prevPost,
          shares: prevPost.shares ? prevPost.shares + 1 : 1,
        }));
      }
    } catch (error) {
      console.error("Error sharing post:", error);
      try {
        await navigator.clipboard.writeText(shareData.text || shareData.url);
        alert("Post link copied to clipboard!");
        setPost((prevPost) => ({
          ...prevPost,
          shares: prevPost.shares ? prevPost.shares + 1 : 1,
        }));
      } catch (clipboardError) {
        console.error("Error copying to clipboard:", clipboardError);
        setError("Failed to share post. Please try again.");
      }
    }
  };

  const typingStartTime = useRef(null);
  const hasTypedEnough = useRef(false);
  const replyTypingStartTime = useRef(null);
  const hasRepliedEnough = useRef(false);

  const awardReplyCommentPoints = async () => {
    if (!userid) return;

    const userDocRef = doc(firestore, "EssentiaPoints", userid);

    try {
      const docSnap = await getDoc(userDocRef);
      if (!docSnap.exists()) {
        console.log("User EssentiaPoints document does not exist");
        return;
      }

      const data = docSnap.data();
      const dailyActions = data.dailyActions || {};
      const currentAccum = dailyActions.reply_comment_accum || 0;
      const currentDailyEP = data.dailyEP || 0;
      const currentTotalEP = data.totalEP || 0;
      const currentHiddenPoints = Number(data.hiddenPoints) || 0;
      const currentTier = data.tier || "bronze";

      if (currentAccum >= 1) {
        if (dailyActions.reply_comment !== true) {
          await updateDoc(userDocRef, {
            "dailyActions.reply_comment": true,
            lastUpdated: serverTimestamp(),
          });
        }
        console.log(
          "Already replied to a comment with points today - no more points"
        );
        return;
      }
      const basePointsRef = doc(firestore, "EPPoints", userid);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(basePointsData?.ReplyOnComment) || 5;
      const capReached = currentDailyEP >= 200;

      let pointsToVisible = 0;
      if (!capReached) {
        pointsToVisible = Math.min(basePoints, 200 - currentDailyEP);
      }

      const newAccum = currentAccum + 1;
      const newDailyEP = currentDailyEP + pointsToVisible;
      const newTotalEP = currentTotalEP + pointsToVisible;
      const newHiddenPoints = currentHiddenPoints + basePoints;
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
        "dailyActions.reply_comment_accum": newAccum,
        "dailyActions.reply_comment": isNowComplete,
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        hiddenPoints: newHiddenPoints,
        tier: newTier,
        lastUpdated: serverTimestamp(),
        streakHistory: arrayUnion({
          ep: pointsToVisible,
          subtitle: "You replied to a community comment",
          timestamp: new Date(),
          title: "Replied to a Community Comment",
          type: "ep_earned",
        }),
      });

      if (capReached) {
        console.log(
          `Reply comment → +5 EP earned (hidden only - cap reached) (Task Completed!)`
        );
      } else {
        console.log(`Reply comment → +${pointsToVisible} EP (Task Completed!)`);
      }

      return true;
    } catch (error) {
      console.error("Error awarding reply_comment points:", error);
      return false;
    }
  };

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
      const newHiddenPoints = currentHiddenPoints + basePoints;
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
        hiddenPoints: newHiddenPoints,
        tier: newTier,
        lastUpdated: serverTimestamp(),
        streakHistory: arrayUnion({
          ep: pointsToVisible,
          subtitle: "You Posted a Comment on a Community Post",
          timestamp: new Date(),
          title: "Posted Comment on Community Post",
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
    if (
      !commentText ||
      typeof commentText !== "string" ||
      !commentText.trim()
    ) {
      console.warn("Invalid comment text:", commentText);
      return;
    }
    if (!postId || typeof postId !== "string") {
      console.warn("Invalid postId:", postId);
      setError("Invalid post ID. Please try again.");
      return;
    }

    const typedEnoughForPoints = hasTypedEnough.current;
    const repliedEnoughForPoints = hasRepliedEnough.current;

    try {
      const commentBody = {
        userid,
        postid: postId,
        commentBody: commentText.trim(),
      };
      if (replyingTo) {
        commentBody.parentCommentId = String(replyingTo);
      }

      console.log("commentBody before JSON.stringify:", commentBody);

      const response = await fetch(`${baseURL}/community/makeComment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(commentBody),
      });
      if (!response.ok) {
        toast.error("Failed to post comment");
        return;
      }
      await fetchComments();
      setCommentText("");
      setReplyingTo(null);
      setPost((prevPost) =>
        prevPost._id === postId
          ? { ...prevPost, comments: [...prevPost.comments, {}] }
          : prevPost
      );

      if (replyingTo) {
        if (repliedEnoughForPoints && commentText.length >= 20) {
          const pointsAwarded = await awardReplyCommentPoints();
          if (pointsAwarded) {
            const pointsRef = doc(firestore, "EssentiaPoints", userid);
            const snap = await getDoc(pointsRef);

            if (snap.exists()) {
              const data = snap.data();
              const dailyActions = data.dailyActions || {};

              if (
                !dailyActions.reply_comment &&
                (dailyActions.reply_comment_accum || 0) < 1
              ) {
                toast.success("Reply posted! +5 EP earned", {
                  position: "bottom-center",
                  duration: 4000,
                });
              } else {
                toast.success("Reply posted!", {
                  position: "bottom-center",
                });
              }
            } else {
              toast.success("Reply posted! +5 EP earned", {
                position: "bottom-center",
                duration: 4000,
              });
            }
          } else {
            toast.success("Reply posted!", {
              position: "bottom-center",
            });
          }
        } else {
          toast.success("Reply posted!", {
            position: "bottom-center",
          });
        }
        replyTypingStartTime.current = null;
        hasRepliedEnough.current = false;
      } else {
        if (typedEnoughForPoints) {
          const pointsAwarded = await awardCommentPoints();
          if (pointsAwarded) {
            const pointsRef = doc(firestore, "EssentiaPoints", userid);
            const snap = await getDoc(pointsRef);

            if (snap.exists()) {
              const data = snap.data();
              const dailyActions = data.dailyActions || {};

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
        typingStartTime.current = null;
        hasTypedEnough.current = false;
      }
    } catch (error) {
      console.error("Error posting comment:", error);
      setError("Failed to post comment. Please try again.");
    }
  };

  const handleReplyClick = (commentId) => {
    setReplyingTo(commentId);
  };

  if (loading) {
    return (
      <div className="low-heading-main">
        <div className="low-heading">Loading...</div>
      </div>
    );
  }

  if (!canViewPost) {
    return (
      <div className="low-heading-main">
        <div className="low-heading">No Post Available</div>
      </div>
    );
  }

  if (error || !post) {
    return <div>{error || "Failed to load post."}</div>;
  }

  const selectedPost = post;
  const renderDialogContent = (contentUrl, contentType) => {
    switch (contentType) {
      case "image":
        return (
          <div className="post-meaning1">
            <img
              src={contentUrl}
              alt="Post content"
              style={{ maxWidth: "100%", borderRadius: "8px" }}
            />
          </div>
        );
      case "video":
        return (
          <div className="post-meaning1">
            <video controls style={{ maxWidth: "100%", borderRadius: "8px" }}>
              <source src={contentUrl} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          </div>
        );
      case "article":
        if (contentUrl.endsWith(".pdf")) {
          return (
            <div className="post-meaning">
              <a href={contentUrl} target="_blank" rel="noopener noreferrer">
                <embed
                  src={contentUrl}
                  type="application/pdf"
                  width="100%"
                  height="400px"
                  style={{ borderRadius: "8px" }}
                />
              </a>
            </div>
          );
        }
        return (
          <div className="post-meaning">
            <img
              src={contentUrl}
              alt="Article content"
              style={{ maxWidth: "100%", borderRadius: "8px" }}
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <div className="post-page-oomed">
        <div className="post-page-oom">
          <PostCardThree
            user={post.user}
            avatar={post.avatar}
            contentUrl={`${baseURL}/${post.contentUrl}`}
            contentUrls={getCommunityPostImageList(post)}
            contentType={post.contentType}
            text={post.description}
            likes={post.likes}
            comments={post.comments?.length.toString() || "0"}
            shares={post.shares?.toString() || "0"}
            postId={post._id}
            CommentsClick={handleCommentsClick}
            LikeClick={() => LikeClick(post._id)}
            ShareClick={ShareClick}
            userId={post.userid}
          />
          {showDialog && selectedPost && (
            <div className="customDialogOverlay">
              <div
                className="customDialog min_coach"
                style={{ maxWidth: "600px", padding: "20px" }}
              >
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
                <div style={{ marginBottom: "20px" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: "10px",
                    }}
                    className="low-heading"
                  >
                    <UserAvatarWithTier
                      userId={selectedPost.userid}
                      avatar={selectedPost.avatar}
                      size={40}
                      username={selectedPost.user}
                      showUsername={true}
                    />
                  </div>
                  {selectedPost.contentUrl &&
                    renderDialogContent(
                      `${baseURL}/${selectedPost.contentUrl}`,
                      selectedPost.contentType
                    )}
                </div>
                <h2 style={{ color: "white" }} className="top-heading">
                  Comments
                </h2>
                <div style={{ width: "100%" }}>
                  {comments.length > 0 ? (
                    comments.map((comment) => (
                      <div key={comment._id} style={{ marginBottom: "15px" }}>
                        <div style={{ display: "flex", alignItems: "center" }}>
                          <UserAvatarWithTier
                            userId={comment.userid}
                            avatar={comment.avatar}
                            size={30}
                            username={comment.user}
                            showUsername={true}
                          />
                          <div>
                            <p
                              style={{ color: "white", marginLeft: "20px" }}
                              className="low-heading low_heading_pix"
                            >
                              {comment.comment}
                            </p>
                            <button
                              onClick={() => handleReplyClick(comment._id)}
                              style={{
                                background: "none",
                                border: "none",
                                color: "#007bff",
                                cursor: "pointer",
                                padding: "5px 0",
                                marginLeft: "10px",
                              }}
                              className="low-heading"
                            >
                              Reply
                            </button>
                          </div>
                        </div>
                        {comment.replies && comment.replies.length > 0 && (
                          <div
                            style={{ marginLeft: "40px", marginTop: "10px" }}
                          >
                            {comment.replies.map((reply) => (
                              <div
                                key={reply._id}
                                style={{ marginBottom: "10px" }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                  }}
                                >
                                  <UserAvatarWithTier
                                    userId={reply.userid}
                                    avatar={reply.avatar}
                                    size={25}
                                    username={reply.user}
                                    showUsername={true}
                                  />
                                  <div>
                                    <p
                                      style={{
                                        color: "white",
                                        marginLeft: "20px",
                                      }}
                                      className="low-heading"
                                    >
                                      {reply.comment}
                                    </p>
                                    <button
                                      onClick={() =>
                                        handleReplyClick(reply._id)
                                      }
                                      style={{
                                        background: "none",
                                        border: "none",
                                        color: "#007bff",
                                        cursor: "pointer",
                                        padding: "5px 0",
                                        marginLeft: "10px",
                                      }}
                                      className="low-heading"
                                    >
                                      Reply
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="low-heading">No comments available.</p>
                  )}
                </div>
                <div
                  style={{
                    marginBottom: "15px",
                    display: "flex",
                    alignItems: "center",
                  }}
                  className="auraa-mindset"
                >
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => {
                      const value = e.target.value;

                      if (replyingTo) {
                        if (
                          !replyTypingStartTime.current &&
                          value.length > 0 &&
                          value.length === 1
                        ) {
                          replyTypingStartTime.current = Date.now();
                        }

                        if (value.length === 0) {
                          replyTypingStartTime.current = null;
                          hasRepliedEnough.current = false;
                        }

                        if (replyTypingStartTime.current && value.length > 0) {
                          const duration =
                            (Date.now() - replyTypingStartTime.current) / 1000;
                          if (duration >= 3) {
                            hasRepliedEnough.current = true;
                          }
                        }
                      } else {
                        if (
                          !typingStartTime.current &&
                          value.length > 0 &&
                          value.length === 1
                        ) {
                          typingStartTime.current = Date.now();
                        }

                        if (value.length === 0) {
                          typingStartTime.current = null;
                          hasTypedEnough.current = false;
                        }

                        if (typingStartTime.current && value.length > 0) {
                          const duration =
                            (Date.now() - typingStartTime.current) / 1000;
                          if (duration >= 4) {
                            hasTypedEnough.current = true;
                          }
                        }
                      }

                      setCommentText(value);
                    }}
                    placeholder={
                      replyingTo ? "Write a reply..." : "Write a comment..."
                    }
                    style={{ marginRight: "10px", flex: 1 }}
                    className="input-classname"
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
                  {replyingTo && (
                    <button
                      onClick={() => setReplyingTo(null)}
                      style={{
                        padding: "10px 20px",
                        background: "#007bff",
                        color: "white",
                        border: "none",
                        borderRadius: "10px",
                        cursor: "pointer",
                        height: "50px",
                        marginLeft: "10px",
                      }}
                      className="low-heading"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default PostPage;
