import "./LeftSideBar.css";
import "../../Components/CommunityComponents/PostCard.css";
import { FaFlag } from "react-icons/fa6";
import pencil from "../../assets/pencil.png";
import profileFallback from "../../assets/guest.png";
import CircularProgress from "./CircularProgress";
import info from "../../assets/info.svg";
import shield from "../../assets/shield.svg";
import { firestore, storage } from "../../firebase";
import { isInstituteUser } from "../../utils/isInstituteUser";
import {
  doc,
  getDoc,
  updateDoc,
  getDocs,
  collection,
  setDoc,
  addDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useEffect, useState, useRef } from "react";
import toast, { Toaster } from "react-hot-toast";
import { gsap } from "gsap";
import { useNavigate } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import { FaShare } from "react-icons/fa";
import useUserTier from "../../hooks/useUserTier";
import {
  getTierStyle,
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor,
} from "../../hooks/tierUtils";

const FriendsProfileCard = ({ imageUrl, name, title, userid, userJob }) => {
  const currentUserId = localStorage.getItem("uid");
  // Use the custom hook for tier and verification
  const { currentTier, isVerified, isLoading, hasYearlySubscription, swordBadgeSrc } = useUserTier(userid);
  const usernameColor = getUsernameColor(currentTier);

  // Get tier-specific styles
  const tierStyle = getTierStyle(currentTier);
  const profileImageStyle = getProfileImageStyle(currentTier);

  // Get the main badge to show (tier badge or shield); yearly subscription has priority
  const mainBadge = getMainProfileBadge(currentTier, isVerified);

  // If we have a badge, get its style with optional custom style
  const badgeStyle = mainBadge ? getBadgeStyle(mainBadge.isTierBadge) : null;
  const showBadge = hasYearlySubscription || (mainBadge && badgeStyle);
  const profileBadge = hasYearlySubscription ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;

  const [quizPercentage, setQuizPercentage] = useState(0);
  const [coursePercentage, setCoursePercentage] = useState(0);
  const [showDialog, setShowDialog] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [formData, setFormData] = useState({
    pfp: "",
    coverImage: "",
    name: "",
    bio: "",
    verified: false,
  });
  const [selectedPfpFile, setSelectedPfpFile] = useState(null);
  const [selectedCoverFile, setSelectedCoverFile] = useState(null);
  const [friendButtonText, setFriendButtonText] = useState("Add Friend");
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [shareFriendsList, setShareFriendsList] = useState([]);
  const [selectedShareFriends, setSelectedShareFriends] = useState([]);
  const cardRef = useRef(null);
  const navigate = useNavigate();

  // GSAP Animation useEffect
  useEffect(() => {
    gsap.fromTo(
      cardRef.current,
      {
        y: -100,
        opacity: 0,
      },
      {
        y: 0,
        opacity: 1,
        duration: 2,
        ease: "power3.out",
      }
    );
  }, []);

  // Check friend status and friend request status
  useEffect(() => {
    const checkFriendStatus = async () => {
      if (!currentUserId || !userid) return;

      try {
        // Check if user is already a friend
        const currentUserDocRef = doc(firestore, "users", currentUserId);
        const currentUserDocSnap = await getDoc(currentUserDocRef);

        if (currentUserDocSnap.exists()) {
          const currentUserData = currentUserDocSnap.data();
          const friends = currentUserData.friends || [];

          if (friends.includes(userid)) {
            setFriendButtonText("Friends");
            return;
          }

          // Check if friend request was sent
          const friendRequestRef = doc(
            firestore,
            "users",
            currentUserId,
            "friend_requests_sent",
            userid
          );
          const friendRequestSnap = await getDoc(friendRequestRef);

          if (friendRequestSnap.exists()) {
            setFriendButtonText("Request Sent");
          } else {
            setFriendButtonText("Add Friend");
          }
        }
      } catch (error) {
        console.error("Error checking friend status:", error);
        toast.error("Failed to check friend status");
      }
    };

    checkFriendStatus();
  }, [currentUserId, userid]);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const userDocRef = doc(firestore, "users", userid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          setFormData({
            pfp: userData.pfp || "",
            coverImage: userData.coverImage || "",
            name: userData.name || "",
            bio: userData.bio || "",
            verified: userData.verified || false,
          });
          setIsBlocked(userData.is_blocked || false);

          const activeCourses = Array.isArray(userData.activeCourses)
            ? userData.activeCourses
            : [];
          const completedChapters = Array.isArray(userData.completedChapters)
            ? userData.completedChapters
            : [];
          const quizzes = Array.isArray(userData.quizzes)
            ? userData.quizzes
            : [];

          if (activeCourses.length === 0) {
            setCoursePercentage(0);
          } else {
            const coursePercentages = await Promise.all(
              activeCourses.map(async (courseId) => {
                const obtainedCount = completedChapters.filter(
                  (chapter) =>
                    chapter.courseId === courseId && chapter.chapterCompleted
                ).length;

                let totalCount = 0;
                const chaptersCollection = collection(
                  firestore,
                  "courses",
                  courseId,
                  "chapters"
                );
                const chaptersSnapshot = await getDocs(chaptersCollection);
                totalCount = chaptersSnapshot.size;

                const chapterPercentage =
                  totalCount > 0
                    ? Math.round((obtainedCount / totalCount) * 100)
                    : 0;

                return chapterPercentage;
              })
            );

            const totalCoursePercentage =
              coursePercentages.length > 0
                ? Math.round(
                    coursePercentages.reduce(
                      (sum, percentage) => sum + percentage,
                      0
                    ) / coursePercentages.length
                  )
                : 0;
            setCoursePercentage(totalCoursePercentage);
          }

          const coursesCollection = collection(firestore, "courses");
          const coursesSnapshot = await getDocs(coursesCollection);
          const courseIds = coursesSnapshot.docs.map((doc) => doc.id);

          if (courseIds.length === 0) {
            setQuizPercentage(0);
          } else {
            const quizPercentages = await Promise.all(
              courseIds.map(async (courseId) => {
                const obtainedCount = quizzes.filter(
                  (quiz) => quiz.courseId === courseId
                ).length;

                let totalCount = 0;
                const quizCollection = collection(
                  firestore,
                  "courses",
                  courseId,
                  "quiz"
                );
                const quizSnapshot = await getDocs(quizCollection);
                totalCount = quizSnapshot.size;

                const quizPercentage =
                  totalCount > 0
                    ? Math.round((obtainedCount / totalCount) * 100)
                    : 0;

                return quizPercentage;
              })
            );

            const totalQuizPercentage =
              quizPercentages.length > 0
                ? Math.round(
                    quizPercentages.reduce(
                      (sum, percentage) => sum + percentage,
                      0
                    ) / quizPercentages.length
                  )
                : 0;
            setQuizPercentage(totalQuizPercentage);
          }
        } else {
          setIsBlocked(false);
          setCoursePercentage(0);
          setQuizPercentage(0);
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
        toast.error("Failed to fetch user data");
        setIsBlocked(false);
        setCoursePercentage(0);
        setQuizPercentage(0);
      }
    };

    if (userid) {
      fetchUserData();
    }
  }, [userid]);

  const handleImageUpload = async (file, type) => {
    if (!file) {
      toast.error(`Please select an image for ${type}`);
      return;
    }

    try {
      const timestamp = Date.now();
      const storagePath = `${type}/${userid}/${timestamp}_${file.name}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      setFormData((prev) => ({
        ...prev,
        [type === "profile_pics" ? "pfp" : "coverImage"]: downloadURL,
      }));
      if (type === "profile_pics") {
        setSelectedPfpFile(null);
      } else {
        setSelectedCoverFile(null);
      }
      toast.success(
        `${
          type === "profile_pics" ? "Profile picture" : "Cover image"
        } uploaded successfully!`
      );
    } catch (error) {
      console.error(`Error uploading ${type}:`, error);
      toast.error(
        `Failed to upload ${
          type === "profile_pics" ? "profile picture" : "cover image"
        }`
      );
    }
  };
  const addFriendsPoints = async (friendId) => {
    if (!currentUserId || !friendId) return;
    if (isInstituteUser()) return;

    const userDocRef = doc(firestore, "EssentiaPoints", currentUserId);

    try {
      const docSnap = await getDoc(userDocRef);
      if (!docSnap.exists()) {
        console.log("User EssentiaPoints document does not exist");
        return;
      }

      const data = docSnap.data();
      const dailyActions = data.dailyActions || {};
      const currentAccum = dailyActions.add_friend_accum || 0;
      const currentDailyEP = data.dailyEP || 0;
      const currentTotalEP = data.totalEP || 0;
      const currentHiddenPoints = Number(data.hiddenPoints) || 0;
      const currentTier = data.tier || "bronze";

      // Already completed today? (accum reached 1 - only one friend per day gets points)
      if (currentAccum >= 1) {
        if (dailyActions.add_friend !== true) {
          await updateDoc(userDocRef, {
            "dailyActions.add_friend": true,
            lastUpdated: serverTimestamp(),
          });
        }
        console.log(
          "Already added a friend with points today - no more points"
        );
        return;
      }

      const basePointsRef = doc(firestore, "EPPoints", currentUserId);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(basePointsData?.AddNewFriend) || 10;

      const capReached = currentDailyEP >= 200;

      let pointsToVisible = 0;
      if (!capReached) {
        pointsToVisible = Math.min(basePoints, 200 - currentDailyEP);
      }

      // Check EP history for this specific friend - 30-day cooldown
      const epFriendsHistory = data.epFriendsHistory || {};
      const lastPointsGiven = epFriendsHistory[friendId];

      if (lastPointsGiven) {
        const lastPointsDate = lastPointsGiven.toDate();
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        if (lastPointsDate > thirtyDaysAgo) {
          console.log(
            "Points already given for this friend within last 30 days - no points awarded"
          );
          return;
        }
      }

      const newAccum = currentAccum + 1;
      const newDailyEP = currentDailyEP + pointsToVisible;
      const newTotalEP = currentTotalEP + pointsToVisible;
      const newHiddenPoints = currentHiddenPoints + basePoints; // Always full amount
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
        "dailyActions.add_friend_accum": newAccum,
        "dailyActions.add_friend": isNowComplete,
        epFriendsHistory: {
          ...epFriendsHistory,
          [friendId]: serverTimestamp(),
        },
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        hiddenPoints: newHiddenPoints, // Always +full basePoints
        tier: newTier,
        lastUpdated: serverTimestamp(),
        streakHistory: arrayUnion({
          ep: basePoints,
          subtitle: "Added a new friend",
          timestamp: new Date(),
          title: "Added a new Friend",
          type: "ep_earned",
        }),
      });

      if (capReached) {
        console.log(
          `Friend added → +${basePoints} EP earned (hidden only - cap reached) (Task Completed!)`
        );
        toast.success(`Friend added successfully!`, {
          position: "bottom-center",
          duration: 4000,
        });
      } else {
        console.log(`Friend added → +${pointsToVisible} EP (Task Completed!)`);
        toast.success(`+${pointsToVisible} EP for adding a friend!`, {
          position: "bottom-center",
          duration: 4000,
        });
      }
    } catch (error) {
      console.error("Error awarding add_friend points:", error);
    }
  };
  const handleAddFriend = async () => {
    if (friendButtonText !== "Add Friend") return; // Prevent action if already friends or request sent

    try {
      const requestId = uuidv4();
      const friendRequestRef = doc(
        firestore,
        "users",
        currentUserId,
        "friend_requests_sent",
        userid
      );

      await setDoc(friendRequestRef, {
        request_id: requestId,
        request_sent_at: new Date(),
        requester_id: currentUserId,
        user_id: userid,
      });
      await addFriendsPoints(userid);

      setFriendButtonText("Request Sent");
      toast.success("Friend request sent!");
    } catch (error) {
      console.error("Error sending friend request:", error);
      toast.error("Failed to send friend request");
    }
  };

  const openDialog = () => {
    setShowDialog(true);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setSelectedPfpFile(null);
    setSelectedCoverFile(null);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePfpFileChange = (e) => {
    const file = e.target.files[0];
    setSelectedPfpFile(file);
    handleImageUpload(file, "profile_pics");
  };

  const handleCoverFileChange = (e) => {
    const file = e.target.files[0];
    setSelectedCoverFile(file);
    handleImageUpload(file, "cover_images");
  };

  const handleSave = async () => {
    try {
      const userDocRef = doc(firestore, "users", userid);
      await updateDoc(userDocRef, {
        pfp: formData.pfp,
        coverImage: formData.coverImage,
        name: formData.name,
        bio: formData.bio,
      });
      closeDialog();
      toast.success("Profile updated successfully!");
    } catch (error) {
      console.error("Error updating user data:", error);
      toast.error("Failed to update profile");
    }
  };

  function truncateText(text) {
    const maxLength = 13;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  function truncateText1(text) {
    const maxLength = 22;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  const hasProfileImage = Boolean(formData.pfp);
  const hasCoverImage = Boolean(formData.coverImage);
  const profileImageSrc = hasProfileImage ? formData.pfp : profileFallback;

  const handleChatNavigate = () => {
    navigate(`/chat/${userid}`);
  };

  // Fetch current user's friends (excluding the profile we're viewing) for share modal
  const fetchFriendsForShare = async () => {
    if (!currentUserId) return;
    try {
      const userDocRef = doc(firestore, "users", currentUserId);
      const userDoc = await getDoc(userDocRef);
      if (!userDoc.exists() || userDoc.id !== currentUserId) {
        setShareFriendsList([]);
        return;
      }
      const friendsIds = userDoc.data().friends || [];
      const friendsData = [];
      for (const friendId of friendsIds) {
        if (friendId === userid) continue; // exclude the friend whose profile we're viewing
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
      setShareFriendsList(friendsData);
      setSelectedShareFriends([]);
    } catch (error) {
      console.error("Error fetching friends for share:", error);
      setShareFriendsList([]);
    }
  };

  const handleShareProfileClick = async () => {
    await fetchFriendsForShare();
    setShowShareDialog(true);
  };

  const closeShareDialog = () => {
    setShowShareDialog(false);
    setShareFriendsList([]);
    setSelectedShareFriends([]);
  };

  const handleShareCheckboxChange = (friendId) => {
    setSelectedShareFriends((prev) =>
      prev.includes(friendId)
        ? prev.filter((id) => id !== friendId)
        : [...prev, friendId]
    );
  };

  const handleShareProfileSend = async () => {
    if (selectedShareFriends.length === 0) {
      toast.error("Please select at least one friend to share with.");
      return;
    }
    const profileLink = `${window.location.origin}/friend-profile/${userid}`;
    const timestamp = new Date();
    const firstSelectedFriendId = selectedShareFriends[0];
    try {
      setShowShareDialog(false);
      for (const friendId of selectedShareFriends) {
        const receiverMessagesDocRef = doc(
          firestore,
          "users",
          friendId,
          "messages",
          currentUserId
        );
        const receiverMessagesDoc = await getDoc(receiverMessagesDocRef);
        if (!receiverMessagesDoc.exists()) {
          await setDoc(receiverMessagesDocRef, {
            initialized: true,
            createdAt: new Date(),
            userId: currentUserId,
          });
        } else {
          await setDoc(
            receiverMessagesDocRef,
            { ...receiverMessagesDoc.data(), userId: currentUserId },
            { merge: true }
          );
        }
        await addDoc(
          collection(
            firestore,
            "users",
            friendId,
            "messages",
            currentUserId,
            "usersMessages"
          ),
          {
            message: profileLink,
            messageRead: false,
            messageType: "message",
            notified: true,
            receiverId: friendId,
            senderId: currentUserId,
            timestamp,
            isLink: true,
          }
        );
        const senderMessagesDocRef = doc(
          firestore,
          "users",
          currentUserId,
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
            { ...senderMessagesDoc.data(), userId: friendId },
            { merge: true }
          );
        }
        await addDoc(
          collection(
            firestore,
            "users",
            currentUserId,
            "messages",
            friendId,
            "usersMessages"
          ),
          {
            message: profileLink,
            messageRead: false,
            messageType: "message",
            notified: true,
            receiverId: friendId,
            senderId: currentUserId,
            timestamp,
            isLink: true,
          }
        );
        await updateDoc(doc(firestore, "users", currentUserId), {
          conversations: arrayUnion(friendId),
        });
        await updateDoc(doc(firestore, "users", friendId), {
          conversations: arrayUnion(currentUserId),
        });
      }
      toast.success("Profile shared successfully!");
      closeShareDialog();
      navigate(`/chat/${firstSelectedFriendId}`);
    } catch (error) {
      console.error("Error sharing profile:", error);
      toast.error("Failed to share profile. Please try again.");
    }
  };

  return (
    <>
      <Toaster position="bottom-center" reverseOrder={false} />
      <div className="profile-card-container" ref={cardRef}>
        <div className="background-section">
          {hasCoverImage ? (
            <img src={formData.coverImage} alt="cover" />
          ) : (
            <div className="profile-fallback-cover-white" aria-hidden="true" />
          )}
        </div>
        <div className="info-section">
          <div className="profile">
            <div className="profile-picture">
              <img
                src={profileImageSrc}
                alt="profile"
                style={profileImageStyle}
                className={!hasProfileImage ? "profile-fallback-avatar" : ""}
              />
              {showBadge && profileBadge && (
                <img
                  src={profileBadge.src}
                  alt={profileBadge.alt}
                  style={{
                    position: "absolute",
                    bottom: "35px",
                    right: "-26px",
                    width: "60px",
                    height: "60px",
                    objectFit: "contain",
                    ...(hasYearlySubscription
                      ? { transform: "rotate(-20deg)" }
                      : {}),
                  }}
                />
              )}
            </div>
            <div className="profile-info">
              <h2 style={{ color: usernameColor }}>
                {truncateText(formData.name || name)}
              </h2>
              <p>{truncateText1(userJob)}</p>
              <h4>Completion Percentage</h4>
              <div className="percentages">
                <span className="percentage-one">
                  <CircularProgress percentage={coursePercentage} />
                  <span>Courses</span>
                </span>
                <span className="percentage-two">
                  <CircularProgress percentage={quizPercentage} />
                  <span>Quizzes</span>
                </span>
              </div>
            </div>
          </div>
          <div className="about-section">
            <h2 className="about-heading">About</h2>
            <p className="about-content">{formData.bio || title}</p>
            <div className="about-footer">
              <div className="about-profile-info-button">
                <div className="aboutProfileChatButton">
                  <button className="chat-button" onClick={handleChatNavigate}>
                    Chat
                  </button>
                  <button className="chat-button" onClick={handleAddFriend}>
                    {friendButtonText}
                  </button>
                  {friendButtonText === "Friends" && (
                    <button
                      className="chat-button share-profile-btn"
                      onClick={handleShareProfileClick}
                      title="Share profile"
                    >
                      <FaShare style={{ marginRight: "6px" }} />
                      Share
                    </button>
                  )}
                </div>
                <div className="about-profile">
                  <img src={info} height={20} width={20} alt="info" />
                  <p>About this profile</p>
                </div>
              </div>
              {isBlocked && (
                <div className="buttons">
                  <div className="report">
                    <FaFlag color="red" />
                    <p>Report/block</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {showDialog && (
        <div className="customDialogOverlay">
          <div className="customDialog">
            <div
              className="congratsCrossIcon"
              onClick={closeDialog}
              style={{
                cursor: "pointer",
                marginBottom: "10px",
                textAlign: "right",
              }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l-4.95-4.95a1 1 0 0 0 0-1.41z" />
              </svg>
            </div>
            <h2 style={{ color: "white", marginBottom: "20px" }}>
              Edit Profile
            </h2>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label style={{ display: "block", marginBottom: "5px" }}>
                Profile Picture
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePfpFileChange}
                style={{
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #ccc",
                  background: "#fff",
                  width: "100%",
                }}
              />
              {formData.pfp && (
                <div style={{ marginTop: "10px" }}>
                  <p style={{ color: "white" }}>Current Profile Picture:</p>
                  <img
                    src={formData.pfp}
                    alt="Profile"
                    style={{
                      width: "100px",
                      height: "75px",
                      objectFit: "cover",
                      borderRadius: "5px",
                    }}
                  />
                </div>
              )}
            </div>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label style={{ display: "block", marginBottom: "5px" }}>
                Cover Image
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleCoverFileChange}
                style={{
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #ccc",
                  background: "#fff",
                  width: "100%",
                }}
              />
              {formData.coverImage && (
                <div style={{ marginTop: "10px" }}>
                  <p style={{ color: "white" }}>Current Cover Image:</p>
                  <img
                    src={formData.coverImage}
                    alt="Cover"
                    style={{
                      width: "100px",
                      height: "75px",
                      objectFit: "cover",
                      borderRadius: "5px",
                    }}
                  />
                </div>
              )}
            </div>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label style={{ display: "block", marginBottom: "5px" }}>
                Name
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                style={{
                  width: "100%",
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #ccc",
                }}
              />
            </div>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label style={{ display: "block", marginBottom: "5px" }}>
                Bio
              </label>
              <textarea
                name="bio"
                value={formData.bio}
                onChange={handleInputChange}
                style={{
                  width: "100%",
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #ccc",
                  minHeight: "80px",
                }}
              />
            </div>
            <div style={{ textAlign: "right" }}>
              <button
                onClick={closeDialog}
                style={{
                  padding: "10px 20px",
                  background: "#ccc",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  marginRight: "10px",
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                style={{
                  padding: "10px 20px",
                  backgroundColor: "#0090FF",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
      {showShareDialog && (
        <div className="customDialogOverlay share-friends-dialog-overlay">
          <div
            className="customDialog mina_seat share-friends-dialog"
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
            <h3 className="top-heading">Share profile with friends</h3>
            <p className="low-heading" style={{ marginBottom: "12px", color: "#ccc" }}>
              Choose friends to send this profile link in chat.
            </p>
            <ul style={{ listStyle: "none", padding: 0 }} className="oracle_dream">
              {shareFriendsList.length > 0 ? (
                shareFriendsList.map((friend) => (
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
                          checked={selectedShareFriends.includes(friend.id)}
                          onChange={() => handleShareCheckboxChange(friend.id)}
                        />
                        <div className="checkmark"></div>
                      </label>
                    </div>
                  </li>
                ))
              ) : (
                <li className="low-heading">No other friends to share with</li>
              )}
            </ul>
            {shareFriendsList.length > 0 && (
              <button
                onClick={handleShareProfileSend}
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
    </>
  );
};

export default FriendsProfileCard;
