import "./ViewProfile.css";
import { useState, useEffect } from "react";
import { firestore } from "../../firebase";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  Timestamp,
  getDoc,
  updateDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import { v4 as uuid } from "uuid";
import { Link, useNavigate } from "react-router-dom";
import useUserTier from "../../hooks/useUserTier";
import person from "../../assets/guest.png";
import {
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor, // ← ADDED: Import for tier-based username color
} from "../../hooks/tierUtils";

const shuffleArray = (array) => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

// FIXED & IMPROVED: UserCard with tier-based username color
const UserCard = ({
  user,
  sentRequests,
  handleAddFriend,
  handleViewProfile,
}) => {
  // Get tier and verification status for this specific user
  const { currentTier: userTier, isVerified: userVerified, hasYearlySubscription: userYearly, swordBadgeSrc } = useUserTier(
    user.id
  );

  // Apply tier-based username color
  const usernameColor = getUsernameColor(userTier);

  // Get profile image styling based on tier
  const userProfileStyle = getProfileImageStyle(userTier);

  // Get the main badge (yearly sword > tier badge > verification badge)
  const userMainBadge = getMainProfileBadge(userTier, userVerified);

  // Get badge styling
  const userBadgeStyle = userMainBadge
    ? getBadgeStyle(userMainBadge.isTierBadge)
    : null;
  const userShowBadge = userYearly || (userMainBadge && userBadgeStyle);
  const userProfileBadge = userYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : userMainBadge;

  const truncateText = (text, maxLength = 7) => {
    if (!text) return "Unknown";
    return text.length <= maxLength ? text : text.slice(0, maxLength) + "...";
  };

  return (
    <div className="friend-card">
      <div
        className="friend-card-container"
        onClick={() => handleViewProfile(user.id)}
        style={{ cursor: "pointer" }}
      >
        <div className="friend-avatar-container">
          <img
            src={user.pfp || person}
            alt={user.name}
            className="friend-avatar"
            style={userProfileStyle}
            onError={(e) => {
              e.target.src = "https://randomuser.me/api/portraits/women/44.jpg";
            }}
          />
          {/* Display badge if available */}
          {userShowBadge && userProfileBadge && (
            <img
              src={userProfileBadge.src}
              alt={userProfileBadge.alt}
              style={{
                position: "absolute",
                bottom: "20px",
                right: "-2px",
                width: "20px",
                height: "20px",
                ...(userYearly ? { transform: "rotate(-20deg)" } : {}),
              }}
            />
          )}
        </div>
        <div className="friend-info">
          {/* Username now colored by tier */}
          <h4 style={{ color: usernameColor }}>
            {truncateText(user.name || "Unknown User")}
          </h4>
          <p>{truncateText(user.bio || "No bio available", 7)}</p>
        </div>
        <div className="friend-actions">
          <Link to={`/friend-profile/${user.id}`}>
            <button className="view-profile">View Profile</button>
          </Link>
        </div>
      </div>
      <button
        className="add-friend"
        onClick={(e) => {
          e.stopPropagation(); // Prevent triggering card click
          handleAddFriend(user.id);
        }}
        disabled={sentRequests.has(user.id)}
      >
        {sentRequests.has(user.id) ? "Request Sent" : "Add Friend"}
      </button>
    </div>
  );
};

const ViewProfileCards = () => {
  const userid = localStorage.getItem("uid");
  const [users, setUsers] = useState([]);
  const [sentRequests, setSentRequests] = useState(new Set());
  const navigate = useNavigate();

  // Optional: Get current user's tier (not used in UI here, but available if needed)
  const { currentTier: currentUserTier, isVerified: currentUserVerified } =
    useUserTier();

  useEffect(() => {
    const fetchUsersAndRequests = async () => {
      if (!userid) {
        console.warn("No userid found in localStorage");
        setUsers([]);
        return;
      }

      try {
        const usersCollectionRef = collection(firestore, "users");
        const usersSnapshot = await getDocs(usersCollectionRef);
        const usersData = usersSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        const formattedUsers = usersData.map((user) => ({
          ...user,
          bio: user.bio
            ? user.bio.split(" ").slice(0, 10).join(" ")
            : "No bio available",
        }));

        // Fetch sent friend requests
        const friendRequestsRef = collection(
          firestore,
          "users",
          userid,
          "friend_requests_sent"
        );
        const friendRequestsSnapshot = await getDocs(friendRequestsRef);
        const sentRequestIds = new Set(
          friendRequestsSnapshot.docs.map((doc) => doc.id)
        );

        // Exclude current user and shuffle + limit to 10
        const shuffledUsers = shuffleArray(
          formattedUsers.filter((user) => user.id !== userid)
        ).slice(0, 10);

        setUsers(shuffledUsers);
        setSentRequests(sentRequestIds);
      } catch (error) {
        console.error("Error fetching users or friend requests:", error);
        setUsers([]);
        setSentRequests(new Set());
      }
    };

    fetchUsersAndRequests();
  }, [userid]);

  const addFriendsPoints = async (friendId) => {
    if (!userid || !friendId) return;

    const userDocRef = doc(firestore, "EssentiaPoints", userid);

    try {
      const docSnap = await getDoc(userDocRef);
      if (!docSnap.exists()) return;

      const data = docSnap.data();
      const dailyActions = data.dailyActions || {};
      const currentAccum = dailyActions.add_friend_accum || 0;
      const currentDailyEP = data.dailyEP || 0;
      const currentTotalEP = data.totalEP || 0;
      const currentHiddenPoints = Number(data.hiddenPoints) || 0;
      const currentTier = data.tier || "bronze";

      if (currentAccum >= 1) {
        if (dailyActions.add_friend !== true) {
          await updateDoc(userDocRef, {
            "dailyActions.add_friend": true,
            lastUpdated: serverTimestamp(),
          });
        }
        return;
      }

      const basePointsRef = doc(firestore, "EPPoints", userid);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(basePointsData?.AddNewFriend) || 10;

      const capReached = currentDailyEP >= 200;
      let pointsToVisible = capReached
        ? 0
        : Math.min(basePoints, 200 - currentDailyEP);

      const epFriendsHistory = data.epFriendsHistory || {};
      const lastPointsGiven = epFriendsHistory[friendId];

      if (lastPointsGiven) {
        const lastPointsDate = lastPointsGiven.toDate();
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        if (lastPointsDate > thirtyDaysAgo) return;
      }

      const newAccum = currentAccum + 1;
      const newDailyEP = currentDailyEP + pointsToVisible;
      const newTotalEP = currentTotalEP + pointsToVisible;
      const newHiddenPoints = currentHiddenPoints + basePoints;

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
        "dailyActions.add_friend_accum": newAccum,
        "dailyActions.add_friend": newAccum === 1,
        epFriendsHistory: {
          ...epFriendsHistory,
          [friendId]: serverTimestamp(),
        },
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        hiddenPoints: newHiddenPoints,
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
    } catch (error) {
      console.error("Error awarding add_friend points:", error);
    }
  };

  const handleAddFriend = async (targetUserId) => {
    if (!userid) return;

    try {
      const friendRequestData = {
        request_id: uuid(),
        request_sent_at: serverTimestamp(),
        requester_id: userid,
        user_id: targetUserId,
      };

      await setDoc(
        doc(firestore, "users", userid, "friend_requests_sent", targetUserId),
        friendRequestData
      );
      await setDoc(
        doc(firestore, "users", targetUserId, "friend_requests", userid),
        friendRequestData
      );

      const notificationRef = doc(
        collection(firestore, "users", targetUserId, "notifications")
      );
      await setDoc(notificationRef, {
        decision: "Pending",
        message: "has sent you a friend request.",
        notification_id: notificationRef.id,
        sender_id: userid,
        timestamp: serverTimestamp(),
        title: "Friend Request",
      });

      await addFriendsPoints(targetUserId);

      setSentRequests((prev) => new Set([...prev, targetUserId]));
    } catch (error) {
      console.error("Error sending friend request:", error);
    }
  };

  const handleViewProfile = (friendId) => {
    navigate(`/friend-profile/${friendId}`);
  };

  return (
    <div className="profiles">
      {users.map((user) => (
        <UserCard
          key={user.id}
          user={user}
          sentRequests={sentRequests}
          handleAddFriend={handleAddFriend}
          handleViewProfile={handleViewProfile}
        />
      ))}
    </div>
  );
};

export default ViewProfileCards;
