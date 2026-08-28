import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import PostInput from "../../Components/CommunityComponents/PostInput";
import FriendList from "../../Components/CommunityComponents/FriendsList";
import HomeHead from "./HomeHead";
import "./CommunitySection.css";
import LeftSideBar from "../../Components/CommunityComponents/LeftSideBar";
import ProfileVerification from "../../Components/CommunityComponents/ProfileVerification";
import PostCardThree from "../../Components/CommunityComponents/PostCardThree";
import Footer from "../../Components/footer/footer";
import { CommunityFeedProvider } from "../../contexts/CommunityFeedContext";
import { firestore, auth } from "../../firebase";
import {
  doc,
  getDoc,
  collection,
  addDoc,
  query,
  where,
  getDocs,
  setDoc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import { isInstituteUser } from "../../utils/isInstituteUser";
import person from "../../assets/guest.png";
import gsap from "gsap";
import toast, { Toaster } from "react-hot-toast";
import ProductTour from "../../customComponents/ProductTour/ProductTour";
import useUserTier from "../../hooks/useUserTier";
import {
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor,
} from "../../hooks/tierUtils";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import {
  getCommunityPostImageList,
  getCommunityPostPreviewImage,
} from "../../utils/communityPostMedia";
import BrandLoader from "../../Components/BrandLoader/BrandLoader";

// Updated UserAvatarWithTier – now with optional showUsername prop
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

  const badgeSize = size === 40 ? "25px" : size === 30 ? "22px" : "18px";
  const badgeRight = size === 40 ? "-10px" : size === 30 ? "-8px" : "-6px";
  const badgeBottom = size === 40 ? "15px" : size === 30 ? "15px" : "12px";

  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <div style={{ position: "relative" }}>
        <img
          src={avatar}
          alt="User avatar"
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

      {showUsername && (
        <strong
          style={{ color: usernameColor, marginLeft: "10px" }}
          className="low-heading"
        >
          {username || "Unknown User"}
        </strong>
      )}
    </div>
  );
};

const CommunitySection = () => {
  const userid = localStorage.getItem("uid");
  const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL;
  const [isScrolled, setIsScrolled] = useState(false);
  const [posts, setPosts] = useState([]);
  const [showDialog, setShowDialog] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [friends, setFriends] = useState([]);
  const [friendIds, setFriendIds] = useState([]); // Store friend IDs for My Network
  const [selectedFriends, setSelectedFriends] = useState([]);
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [isFreeTrial, setIsFreeTrial] = useState(false);
  const [loading, setLoading] = useState(true);
  const [postsLoading, setPostsLoading] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [activeTab, setActiveTab] = useState("public"); // "public" or "network"
  const postListRef = useRef(null);

  // NEW: Track if initial animation has been done
  const initialAnimationDone = useRef(false);

  const tourSteps = [
    {
      title:
        "Welcome to the Community Tab — your space to connect and collaborate.",
      description: "",
      completePage: true,
      scrollPrecentage: 0,
    },
    {
      selector: ".left-sidebar-community",
      title: "",
      description:
        "Your profile card shows your full BME portfolio in a compact style for easy and quick adjustments, your courses, chapters, points, and progress.",
      position: "right",
    },
    {
      selector: ".post-container",
      title: "",
      description:
        "Share your thoughts in the post box — you can add text, videos, photos, or even upload articles.",
      position: "left",
    },
    {
      selector: ".right-sidebar-community",
      title: "",
      description:
        "Use the friend requests and find friends panels to connect with other learners.",
      position: "left",
    },
    {
      selector: ".post-list",
      title: "",
      description:
        "Scroll through the feed to see updates, discussions, and contributions from your peers.",
      position: "top",
    },
  ];

  // Function to mark the community tour as completed in Firestore
  const markTourCompleted = async () => {
    if (!userid) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userid);
      await setDoc(userTutorialDocRef, { Community: true }, { merge: true });
      console.log("Community tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking community tour as completed:", error);
    }
  };

  // Function to set Community to true when tour starts
  const markTourStarted = async () => {
    if (!userid) {
      console.error("No user ID found when marking tour started");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userid);
      await setDoc(userTutorialDocRef, { Community: true }, { merge: true });
      console.log("Community field set to true when tour started");
    } catch (error) {
      console.error("Error setting Community to true:", error);
    }
  };

  // Check tour status from userTutorials collection
  useEffect(() => {
    console.log("Checking tour status for user:", userid);
    const checkTourStatus = async () => {
      if (!userid) {
        console.warn("No user ID found, disabling tour");
        setShowTour(false);
        return;
      }

      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", userid);
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          console.log("userTutorials document data:", tutorialData);
          setShowTour(!tutorialData.Community);
          console.log("Show tour set to:", !tutorialData.Community);
        } else {
          console.warn("userTutorials document not found for user:", userid);
          setShowTour(true);
          console.log("Show tour set to true (no document found)");
        }
      } catch (error) {
        console.error("Error checking tour status:", error);
        setShowTour(true);
        console.log("Show tour set to true due to error");
      }
    };

    checkTourStatus();
  }, [userid]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Tour is starting for user:", userid);
      markTourStarted();
    } else {
      console.log("Tour is not shown for user:", userid);
    }
  }, [showTour, userid]);

  // Fetch user's friends IDs on mount
  useEffect(() => {
    const fetchFriendIds = async () => {
      if (!userid) return;

      try {
        const userDocRef = doc(firestore, "users", userid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists() && userDoc.id === userid) {
          const friendsIds = userDoc.data().friends || [];
          setFriendIds(friendsIds);
          console.log("Friend IDs loaded:", friendsIds);
        }
      } catch (error) {
        console.error("Error fetching friend IDs:", error);
      }
    };

    fetchFriendIds();
  }, [userid]);

  const fetchFriends = async () => {
    try {
      const userDocRef = doc(firestore, "users", userid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists() && userDoc.id === userid) {
        const friendsIds = userDoc.data().friends || [];
        const friendsData = [];

        for (const friendId of friendsIds) {
          const friendDocRef = doc(firestore, "users", friendId);
          const friendDoc = await getDoc(friendDocRef);

          if (friendDoc.exists() && friendDoc.id === friendId) {
            const friendData = friendDoc.data();
            friendsData.push({
              id: friendId,
              name: friendData.name || "Unknown",
              pfp: friendData.pfp || "https://via.placeholder.com/50",
            });
          }
        }

        setFriends(friendsData);
      } else {
        console.error("User document not found or ID mismatch");
        setFriends([]);
      }
    } catch (error) {
      console.error("Error fetching friends:", error);
      setFriends([]);
    }
  };

  const handleCheckboxChange = (friendId) => {
    setSelectedFriends((prev) =>
      prev.includes(friendId)
        ? prev.filter((id) => id !== friendId)
        : [...prev, friendId]
    );
  };

  const handleSend = async () => {
    if (selectedFriends.length === 0) {
      toast.error("Please select at least one friend to share with.");
      return;
    }

    try {
      setShowShareDialog(false);
      const selectedPost = posts.find((post) => post._id === selectedPostId);
      const creatorId = selectedPost?.userid || userid;
      const creatorName = selectedPost?.user || "Unknown User";
      const rawDescription = (selectedPost?.description || "").trim();
      const sentenceMatch =
        rawDescription.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
      let previewText = sentenceMatch.slice(0, 2).join(" ").trim();
      if (!previewText) previewText = rawDescription;
      if (previewText.length > 160) {
        previewText = `${previewText.slice(0, 160).trim()}...`;
      }

      const previewImages = getCommunityPostImageList(selectedPost);
      const previewImage =
        getCommunityPostPreviewImage(selectedPost) || null;

      const shareLink = `${window.location.origin}/friend-profile/${creatorId}?post=${selectedPostId}`;

      for (const friendId of selectedFriends) {
        await addDoc(collection(firestore, "post_shares"), {
          postId: selectedPostId,
          sharedBy: userid,
          sharedTo: friendId,
          sharedAt: new Date(),
          postDescription: selectedPost?.description,
          postUserId: creatorId,
        });

        const timestamp = new Date();
        const sharedPostPayload = {
          message: shareLink,
          messageRead: false,
          messageType: "sharedPost",
          notified: true,
          receiverId: friendId,
          senderId: userid,
          timestamp: timestamp,
          isLink: true,
          sharedPostId: selectedPostId,
          sharedPostCreatorId: creatorId,
          sharedPostCreatorName: creatorName,
          sharedPostPreview: previewText,
          sharedPostImage: previewImage,
          sharedPostImages: previewImages,
          sharedPostContentType: selectedPost?.contentType || null,
        };

        const receiverMessagesDocRef = doc(
          firestore,
          "users",
          friendId,
          "messages",
          userid
        );
        const receiverMessagesDoc = await getDoc(receiverMessagesDocRef);

        if (!receiverMessagesDoc.exists()) {
          await setDoc(receiverMessagesDocRef, {
            initialized: true,
            createdAt: new Date(),
            userId: userid,
          });
        } else {
          await setDoc(
            receiverMessagesDocRef,
            {
              ...receiverMessagesDoc.data(),
              userId: userid,
            },
            { merge: true }
          );
        }

        await addDoc(
          collection(
            firestore,
            "users",
            friendId,
            "messages",
            userid,
            "usersMessages"
          ),
          sharedPostPayload
        );

        const senderMessagesDocRef = doc(
          firestore,
          "users",
          userid,
          "messages",
          friendId
        );
        const senderMessagesDoc = await getDoc(senderMessagesDocRef);

        if (!senderMessagesDoc.exists()) {
          await setDoc(senderMessagesDocRef, {
            initialized: true,
            createdAt: new Date(),
            userId: friendId,
          });
        } else {
          await setDoc(
            senderMessagesDocRef,
            {
              ...senderMessagesDoc.data(),
              userId: friendId,
            },
            { merge: true }
          );
        }

        await addDoc(
          collection(
            firestore,
            "users",
            userid,
            "messages",
            friendId,
            "usersMessages"
          ),
          sharedPostPayload
        );

        // Register chat thread for both users (required for /chat sidebar)
        await updateDoc(doc(firestore, "users", userid), {
          conversations: arrayUnion(friendId),
        });
        await updateDoc(doc(firestore, "users", friendId), {
          conversations: arrayUnion(userid),
        });
      }

      const shareCount = await getDocs(
        query(
          collection(firestore, "post_shares"),
          where("postId", "==", selectedPostId)
        )
      ).then((snapshot) => snapshot.size);
      setPosts((prevPosts) =>
        prevPosts.map((post) =>
          post._id === selectedPostId ? { ...post, shares: shareCount } : post
        )
      );
      toast.success("Post shared successfully!");
      closeShareDialog();
    } catch (error) {
      console.error("Error sharing post:", error);
      toast.error("Failed to share post. Please try again.");
    }
  };

  const closeShareDialog = () => {
    setShowShareDialog(false);
    setFriends([]);
    setSelectedFriends([]);
    setSelectedPostId(null);
  };

  const handleShareClick = async (postId) => {
    setSelectedPostId(postId);
    await fetchFriends();
    setShowShareDialog(true);
  };

  // Fetch posts based on active tab
  const fetchPosts = async (tab, options = {}) => {
    const silent = options.silent === true;
    if (!silent) setPostsLoading(true);

    try {
      // Build request body based on tab
      const requestBody = {
        userAllowed: tab === "network" ? friendIds : [],
      };

      console.log(`Fetching posts for tab: ${tab}`, requestBody);

      const response = await fetch(`${baseURL}/community/getPosts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }

      const responseData = await response.json();

      // Handle both response formats: { posts: [...] } or direct array
      const postData = responseData.posts || responseData;

      const postsWithUserData = await Promise.all(
        postData.map(async (post) => {
          try {
            if (!post._id) {
              console.warn("Post missing _id:", post);
              return {
                ...post,
                user: "Unknown User",
                avatar: person,
                shares: 0,
                likes: post.likes || [],
              };
            }

            const userDocRef = doc(firestore, "users", post.userid);
            const userDocSnap = await getDoc(userDocRef);
            const shareCount = await getDocs(
              query(
                collection(firestore, "post_shares"),
                where("postId", "==", post._id)
              )
            ).then((snapshot) => snapshot.size);

            if (userDocSnap.exists() && userDocSnap.id === post.userid) {
              const userData = userDocSnap.data();
              return {
                ...post,
                user: userData.name || "Unknown User",
                avatar: userData.pfp || person,
                shares: shareCount,
                likes: post.likes || [],
              };
            }
            return {
              ...post,
              user: "Unknown User",
              avatar: person,
              shares: shareCount,
              likes: post.likes || [],
            };
          } catch (error) {
            console.error(
              `Error fetching user data for post ${post.userid}:`,
              error
            );
            const shareCount = post._id
              ? await getDocs(
                  query(
                    collection(firestore, "post_shares"),
                    where("postId", "==", post._id)
                  )
                ).then((snapshot) => snapshot.size)
              : 0;
            return {
              ...post,
              user: "Unknown User",
              avatar: person,
              shares: shareCount,
              likes: post.likes || [],
            };
          }
        })
      );

      setPosts(postsWithUserData);

      // Reset animation flag when switching tabs
      initialAnimationDone.current = false;
    } catch (error) {
      console.error("Error fetching posts:", error);
      toast.error("Failed to load posts. Please try again.");
    } finally {
      if (!silent) setPostsLoading(false);
    }
  };

  const refreshPosts = useCallback(async () => {
    await fetchPosts(activeTab, { silent: true });
  }, [activeTab, friendIds, baseURL]);

  const communityFeedValue = useMemo(
    () => ({ refreshPosts }),
    [refreshPosts],
  );

  // Fetch posts once when tab / friends / API base are ready (avoid double mount fetch)
  useEffect(() => {
    fetchPosts(activeTab);
  }, [activeTab, friendIds, baseURL]);

  // Handle tab change
  const handleTabChange = (tab) => {
    if (tab !== activeTab) {
      setActiveTab(tab);
      setPosts([]); // Clear posts while loading
    }
  };

  // FIXED: Animation only runs once when posts are first loaded
  useEffect(() => {
    if (
      posts.length > 0 &&
      postListRef.current &&
      !initialAnimationDone.current
    ) {
      const postCards = postListRef.current.querySelectorAll(".post-card");

      gsap.fromTo(
        postCards,
        {
          opacity: 0,
          y: 50,
        },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          stagger: 0.2,
          ease: "power2.out",
          onComplete: () => {
            postCards.forEach((card) => {
              gsap.set(card, { opacity: 1, y: 0, clearProps: "all" });
            });
          },
        }
      );

      initialAnimationDone.current = true;
    }
  }, [posts]);

  const fetchComments = async (postId) => {
    try {
      const response = await fetch(
        `${baseURL}/community/getComments/${postId}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
      if (!response.ok) {
        throw new Error(`Failed to fetch comments: ${response.status}`);
      }
      const data = await response.json();
      const commentsData = data.comments || [];

      const commentsWithUserData = await Promise.all(
        commentsData.map(async (comment) => {
          try {
            const userDocRef = doc(firestore, "users", comment.userid);
            const userDocSnap = await getDoc(userDocRef);
            let userName = "Unknown User";
            let userPfp = person;

            if (userDocSnap.exists() && userDocSnap.id === comment.userid) {
              const userData = userDocSnap.data();
              userName = userData.name || "Unknown User";
              userPfp = userData.pfp || person;
            }

            const repliesWithUserData = await Promise.all(
              (comment.replies || []).map(async (reply) => {
                try {
                  const replyUserDocRef = doc(firestore, "users", reply.userid);
                  const replyUserDocSnap = await getDoc(replyUserDocRef);
                  let replyUserName = "Unknown User";
                  let replyUserPfp = person;

                  if (
                    replyUserDocSnap.exists() &&
                    replyUserDocSnap.id === reply.userid
                  ) {
                    const replyUserData = replyUserDocSnap.data();
                    replyUserName = replyUserData.name || "Unknown User";
                    replyUserPfp = replyUserData.pfp || person;
                  }

                  return {
                    ...reply,
                    user: replyUserName,
                    avatar: replyUserPfp,
                  };
                } catch (error) {
                  console.error(
                    `Error fetching user data for reply ${reply.userid}:`,
                    error
                  );
                  return {
                    ...reply,
                    user: "Unknown User",
                    avatar: person,
                  };
                }
              })
            );

            return {
              ...comment,
              user: userName,
              avatar: userPfp,
              replies: repliesWithUserData,
            };
          } catch (error) {
            console.error(
              `Error fetching user data for comment ${comment.userid}:`,
              error
            );
            return {
              ...comment,
              user: "Unknown User",
              avatar: person,
              replies: comment.replies || [],
            };
          }
        })
      );

      setComments(commentsWithUserData);
    } catch (error) {
      console.error("Error fetching comments:", error);
      setComments([]);
    }
  };

  useEffect(() => {
    console.log("Current comments state:", comments);
  }, [comments]);

  const handleCommentsClick = (postId) => {
    setSelectedPostId(postId);
    setShowDialog(true);
    fetchComments(postId);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setSelectedPostId(null);
    setCommentText("");
    setReplyingTo(null);
  };

  const LikeClick = async (postId) => {
    if (!userid || !postId) return;

    const post = posts.find((p) => p._id === postId);
    if (!post) return;

    const hasLiked = Array.isArray(post.likes) && post.likes.includes(userid);
    const willLike = !hasLiked;

    // Optimistic UI update
    setPosts((prev) =>
      prev.map((p) =>
        p._id === postId
          ? {
              ...p,
              likes: willLike
                ? [...(p.likes || []), userid]
                : (p.likes || []).filter((id) => id !== userid),
            }
          : p
      )
    );

    try {
      const response = await fetch(`${baseURL}/community/likePost`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postid: postId, userid }),
      });

      if (!response.ok) throw new Error("Failed");

      // Award +1 EP only when LIKING (skip for institute users)
      if (willLike && !isInstituteUser()) {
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

            if (capReached) {
              console.log("+1 EP earned (hidden only - cap reached)");
            } else {
              console.log("+1 EP earned!");
            }

            toast.success("+1 EP earned!", { duration: 2000 });
          }
        }
      }
    } catch (error) {
      console.error("Like failed:", error);
      toast.error("Failed to react");

      // Revert optimistic update
      setPosts((prev) =>
        prev.map((p) =>
          p._id === postId
            ? {
                ...p,
                likes: hasLiked
                  ? [...(p.likes || []), userid]
                  : (p.likes || []).filter((id) => id !== userid),
              }
            : p
        )
      );
    }
  };

  const typingStartTime = useRef(null);
  const hasTypedEnough = useRef(false);
  const replyTypingStartTime = useRef(null);
  const hasRepliedEnough = useRef(false);

  const awardReplyCommentPoints = async () => {
    if (!userid || isInstituteUser()) return;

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
          ep: basePoints,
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
    if (!userid || isInstituteUser()) return;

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
          ep: basePoints,
          subtitle: "You made a comment on a community post",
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
      toast.error("Comment cannot be empty");
      return;
    }

    const typedEnoughForPoints = hasTypedEnough.current;
    const repliedEnoughForPoints = hasRepliedEnough.current;

    try {
      const commentBody = {
        userid,
        postid: selectedPostId,
        commentBody: commentText,
      };
      if (replyingTo) {
        commentBody.parentCommentId = replyingTo;
      }

      const response = await fetch(`${baseURL}/community/makeComment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(commentBody),
      });

      if (!response.ok) {
        toast.error("Failed to post comment");
        return;
      }

      await fetchComments(selectedPostId);
      setCommentText("");
      setReplyingTo(null);

      setPosts((prev) =>
        prev.map((post) =>
          post._id === selectedPostId
            ? { ...post, comments: [...(post.comments || []), { temp: true }] }
            : post
        )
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
      toast.error("Something went wrong");
    }
  };

  const handleReplyClick = (autoCommentId) => {
    setReplyingTo(autoCommentId);
  };

  // Listen for real-time changes to user subscription plan
  useEffect(() => {
    let unsubscribe = () => {};

    const setupSubscriptionListener = async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          console.log("No user is signed in.");
          setIsFreeTrial(false);
          setLoading(false);
          return;
        }

        const userDocRef = doc(firestore, "users", user.uid);

        unsubscribe = onSnapshot(
          userDocRef,
          (doc) => {
            if (doc.exists()) {
              const userData = doc.data();
              const subscriptionPlan = userData.subscriptionPlan;
              setIsFreeTrial(
                subscriptionPlan && subscriptionPlan.plan === "free_trial"
              );
            } else {
              console.log("User document does not exist.");
              setIsFreeTrial(false);
            }
            setLoading(false);
          },
          (error) => {
            console.error("Error listening to subscription plan:", error);
            setIsFreeTrial(false);
            setLoading(false);
          }
        );
      } catch (error) {
        console.error("Error setting up subscription listener:", error);
        setIsFreeTrial(false);
        setLoading(false);
      }
    };

    setupSubscriptionListener();

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const renderPostCard = (post) => {
    const postImageUrls = getCommunityPostImageList(post);

    return (
      <div className="post-card" key={post._id || `post-${Math.random()}`}>
        <PostCardThree
          user={post.user}
          avatar={post.avatar}
          contentUrl={`${baseURL}/${post.contentUrl}`}
          contentUrls={postImageUrls}
          contentType={post.contentType}
          text={post.description}
          likes={post.likes}
          comments={post.comments?.length.toString() || "0"}
          shares={post.shares !== undefined ? post.shares.toString() : "0"}
          postId={post._id}
          CommentsClick={() => handleCommentsClick(post._id)}
          LikeClick={LikeClick}
          sharePost
          onShareClick={handleShareClick}
          userId={post.userid}
        />
      </div>
    );
  };

  const selectedPost = posts.find((post) => post._id === selectedPostId);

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
          <div className="post-meaning SITTING">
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

  if (loading) {
    return <BrandLoader label="Loading community" />;
  }

  return (
    <CommunityFeedProvider value={communityFeedValue}>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <div className="navbarMain">
        <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
              </div>
            </div>
          </div>
        </div>
      </div>
      <HomeHead />
      <div className="main">
        <div className="community">
          <div className="community-section">
            <div className="left-sidebar-community">
              <LeftSideBar />
            </div>
            <div className="main-content">
              <div className="feed-tabs-container">
                <button
                  className={`feed-tab-button ${
                    activeTab === "public" ? "active" : ""
                  }`}
                  onClick={() => handleTabChange("public")}
                >
                  Public Feed
                </button>
                <button
                  className={`feed-tab-button ${
                    activeTab === "network" ? "active" : ""
                  }`}
                  onClick={() => handleTabChange("network")}
                >
                  My Network
                </button>
              </div>
              <ProfileVerification />
              <PostInput className="tour-post-input" />

              <div className="post-list" ref={postListRef}>
                {postsLoading ? (
                  <div className="posts-loading">
                    <div className="loading-spinner"></div>
                    <p className="postsP">Loading posts ...</p>
                  </div>
                ) : posts.length === 0 ? (
                  <div className="no-posts-message">
                    {activeTab === "network" ? (
                      <p>
                        No posts from your network yet. Add more friends to see
                        their posts!
                      </p>
                    ) : (
                      <p className="postsP">No posts available</p>
                    )}
                  </div>
                ) : (
                  posts.map((post) => renderPostCard(post))
                )}
              </div>
            </div>
            <div className="right-sidebar-community">
              <FriendList />
            </div>
          </div>
        </div>
      </div>
      <NewHomeFooter />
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
              >
                <UserAvatarWithTier
                  userId={selectedPost.userid}
                  avatar={selectedPost.avatar}
                  size={40}
                  username={selectedPost.user}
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
                        showUsername={false}
                      />
                      <div>
                        <strong
                          style={{ color: "white" }}
                          className="low-heading"
                        >
                          {comment.user || "Unknown User"}
                        </strong>
                        <p
                          style={{
                            color: "white",
                            marginLeft: "20px",
                            wordBreak: "break-all",
                          }}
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
                          }}
                          className="low-heading"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                    {comment.replies && comment.replies.length > 0 && (
                      <div style={{ marginLeft: "40px", marginTop: "10px" }}>
                        {comment.replies.map((reply) => (
                          <div key={reply._id} style={{ marginBottom: "10px" }}>
                            <div
                              style={{ display: "flex", alignItems: "center" }}
                            >
                              <UserAvatarWithTier
                                userId={reply.userid}
                                avatar={reply.avatar}
                                size={25}
                                username={reply.user}
                                showUsername={false}
                              />
                              <div>
                                <strong
                                  style={{ color: "white" }}
                                  className="low-heading"
                                >
                                  {reply.user || "Unknown User"}
                                </strong>
                                <p
                                  style={{
                                    color: "white",
                                    marginLeft: "10px",
                                    wordBreak: "break-all",
                                  }}
                                  className="low-heading"
                                >
                                  {reply.comment}
                                </p>
                                <button
                                  onClick={() => handleReplyClick(reply._id)}
                                  style={{
                                    background: "none",
                                    border: "none",
                                    color: "#007bff",
                                    cursor: "pointer",
                                    padding: "5px 0",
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
                className="input-classname"
                style={{ marginRight: "10px", flex: 1 }}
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
      {showShareDialog && (
        <div className="customDialogOverlay">
          <div
            className="customDialog mina_seat"
            style={{ maxWidth: "600px", padding: "20px" }}
          >
            <div
              className="congratsCrossIcon"
              onClick={closeShareDialog}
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
            <h3 className="top-heading">Friends List</h3>
            <ul
              style={{ listStyle: "none", padding: 0 }}
              className="oracle_dream"
            >
              {friends.length > 0 ? (
                friends.map((friend) => (
                  <li
                    key={friend.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: "10px",
                      width: "100%",
                    }}
                  >
                    <div className="image_alter">
                      <div className="image_alternative">
                        <img
                          src={friend.pfp}
                          alt={friend.name}
                          style={{
                            width: "40px",
                            height: "40px",
                            borderRadius: "50%",
                            marginRight: "10px",
                          }}
                        />
                        <span className="low-heading">{friend.name}</span>
                      </div>
                      <label className="container">
                        <input
                          type="checkbox"
                          checked={selectedFriends.includes(friend.id)}
                          onChange={() => handleCheckboxChange(friend.id)}
                        />
                        <div className="checkmark"></div>
                      </label>
                    </div>
                  </li>
                ))
              ) : (
                <li className="low-heading">No friends found</li>
              )}
            </ul>
            {friends.length > 0 && (
              <button
                onClick={handleSend}
                style={{
                  padding: "10px 20px",
                  background: "#007bff",
                  color: "white",
                  border: "none",
                  borderRadius: "10px",
                  cursor: "pointer",
                  marginTop: "10px",
                }}
                className="low-heading"
              >
                Send
              </button>
            )}
          </div>
        </div>
      )}
      {!loading && showTour && (
        <ProductTour
          steps={tourSteps}
          onComplete={() => {
            console.log("Tour completed, calling markTourCompleted");
            markTourCompleted();
          }}
        />
      )}
    </CommunityFeedProvider>
  );
};

export default CommunitySection;
