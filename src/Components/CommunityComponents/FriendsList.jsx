import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FaPlus, FaAngleDown, FaTimes } from "react-icons/fa";
import person from "../../assets/guest.png";
import search_normal from "../../assets/search-normal.png";
import "./FriendsList.css";
import { firestore } from "../../firebase";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  updateDoc,
  arrayUnion,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { v4 as uuid } from "uuid";
import { gsap } from "gsap";
import toast from "react-hot-toast";
import useUserTier from "../../hooks/useUserTier";
import {
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor,
} from "../../hooks/tierUtils";

// FIXED: FriendCard – now correctly uses friendTier for username color
const FriendCard = ({ friend, handleViewProfile }) => {
  const { currentTier: friendTier, isVerified: friendVerified, hasYearlySubscription: friendYearly, swordBadgeSrc } = useUserTier(
    friend.id
  );

  const usernameColor = getUsernameColor(friendTier);

  const friendProfileStyle = getProfileImageStyle(friendTier);
  const friendMainBadge = getMainProfileBadge(friendTier, friendVerified);
  const friendBadgeStyle = friendMainBadge
    ? getBadgeStyle(friendMainBadge.isTierBadge)
    : null;
  const friendShowBadge = friendYearly || (friendMainBadge && friendBadgeStyle);
  const friendProfileBadge = friendYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : friendMainBadge;

  const truncateText = (text) => {
    const maxLength = 15;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  };

  return (
    <div
      className="friend-card-community"
      onClick={() => handleViewProfile(friend.id)}
      style={{ cursor: "pointer" }}
    >
      <div className="friend-avatar-container">
        <img
          src={friend.pfp || person}
          alt={friend.name}
          className="friend-avatar-community"
          style={friendProfileStyle}
          onError={(e) => (e.target.src = person)}
        />
        {friendShowBadge && friendProfileBadge && (
          <img
            src={friendProfileBadge.src}
            alt={friendProfileBadge.alt}
            style={{
              position: "absolute",
              bottom: "18px",
              right: "-5px",
              width: "23px",
              height: "23px",
              ...(friendYearly ? { transform: "rotate(-20deg)" } : {}),
            }}
          />
        )}
      </div>
      <div className="friend-info-community">
        <h4 style={{ color: usernameColor }}>{truncateText(friend.name)}</h4>
        <p>{(friend.bio || "").slice(0, 10)}</p>
      </div>
      <button
        className="view-profile-community"
        onClick={(e) => {
          e.stopPropagation();
          handleViewProfile(friend.id);
        }}
      >
        View Profile
      </button>
    </div>
  );
};

// FIXED: FindFriendCard – now correctly uses friendTier
const FindFriendCard = ({ friend, handleAddFriend, handleViewProfile }) => {
  const { currentTier: friendTier, isVerified: friendVerified, hasYearlySubscription: friendYearly, swordBadgeSrc } = useUserTier(
    friend.id
  );

  const usernameColor = getUsernameColor(friendTier);

  const friendProfileStyle = getProfileImageStyle(friendTier);
  const friendMainBadge = getMainProfileBadge(friendTier, friendVerified);
  const friendBadgeStyle = friendMainBadge
    ? getBadgeStyle(friendMainBadge.isTierBadge)
    : null;
  const friendShowBadge = friendYearly || (friendMainBadge && friendBadgeStyle);
  const friendProfileBadge = friendYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : friendMainBadge;

  const truncateText = (text) => {
    const maxLength = 15;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  };

  return (
    <div
      className="friend-card-community"
      onClick={() => handleViewProfile(friend.id)}
      style={{ cursor: "pointer" }}
    >
      <div className="friend-avatar-container">
        <img
          src={friend.pfp || person}
          alt={friend.name}
          className="friend-avatar-community"
          style={friendProfileStyle}
          onError={(e) => (e.target.src = person)}
        />
        {friendShowBadge && friendProfileBadge && (
          <img
            src={friendProfileBadge.src}
            alt={friendProfileBadge.alt}
            style={{
              position: "absolute",
              bottom: "18px",
              right: "-5px",
              width: "23px",
              height: "23px",
              ...(friendYearly ? { transform: "rotate(-20deg)" } : {}),
            }}
          />
        )}
      </div>
      <div className="friend-info-community">
        <h4 style={{ color: usernameColor }}>{truncateText(friend.name)}</h4>
        <p>{(friend.bio || "").slice(0, 10)}</p>
      </div>
      {friend.isFriend ? (
        <span className="request-sent-community">Request Sent</span>
      ) : (
        <button
          className="add-friend-community"
          onClick={(e) => {
            e.stopPropagation();
            handleAddFriend(friend.id);
          }}
        >
          <FaPlus color="#DB5C00" />
          <p>Add Friend</p>
        </button>
      )}
    </div>
  );
};

// FriendRequestCard – improved with image fallback
const FriendRequestCard = ({
  request,
  handleAcceptRequest,
  handleViewProfile,
}) => {
  const { currentTier: requesterTier, isVerified: requesterVerified, hasYearlySubscription: requesterYearly, swordBadgeSrc } =
    useUserTier(request.id);

  const requesterProfileStyle = getProfileImageStyle(requesterTier);
  const requesterMainBadge = getMainProfileBadge(
    requesterTier,
    requesterVerified
  );
  const requesterBadgeStyle = requesterMainBadge
    ? getBadgeStyle(requesterMainBadge.isTierBadge)
    : null;
  const requesterShowBadge = requesterYearly || (requesterMainBadge && requesterBadgeStyle);
  const requesterProfileBadge = requesterYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : requesterMainBadge;

  const truncateText = (text) => {
    const maxLength = 15;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  };

  return (
    <div
      className="friend-card-community"
      onClick={() => handleViewProfile(request.id)}
      style={{ cursor: "pointer" }}
    >
      <div className="friend-avatar-container">
        <img
          src={request.pfp || person}
          alt={request.name}
          className="friend-avatar-community"
          style={requesterProfileStyle}
          onError={(e) => (e.target.src = person)}
        />
        {requesterShowBadge && requesterProfileBadge && (
          <img
            src={requesterProfileBadge.src}
            alt={requesterProfileBadge.alt}
            style={{
              position: "absolute",
              bottom: "18px",
              right: "-5px",
              width: "23px",
              height: "23px",
              ...(requesterYearly ? { transform: "rotate(-20deg)" } : {}),
            }}
          />
        )}
      </div>
      <div className="friend-info-community">
        <h4>{truncateText(request.name)}</h4>
        <p>{(request.bio || "").slice(0, 10)}</p>
      </div>
      <button
        className="view-profile-community"
        onClick={(e) => {
          e.stopPropagation();
          handleAcceptRequest(request.id);
        }}
      >
        Accept Request
      </button>
    </div>
  );
};

const FriendsList = () => {
  const { currentTier: currentUserTier, isVerified: currentUserVerified, hasYearlySubscription: currentUserYearly, swordBadgeSrc } =
    useUserTier();

  const currentUserProfileImageStyle = getProfileImageStyle(currentUserTier);
  const currentUserMainBadge = getMainProfileBadge(
    currentUserTier,
    currentUserVerified
  );
  const currentUserBadgeStyle = currentUserMainBadge
    ? getBadgeStyle(currentUserMainBadge.isTierBadge)
    : null;
  const currentUserShowBadge = currentUserYearly || (currentUserMainBadge && currentUserBadgeStyle);
  const currentUserProfileBadge = currentUserYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : currentUserMainBadge;

  const userid = localStorage.getItem("uid");
  const timeSpentEnoughRef = useRef(true);

  const [friends, setFriends] = useState([]);
  const [findFriends, setFindFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [showAll1, setShowAll1] = useState(false);
  const [showAll2, setShowAll2] = useState(false);
  const [showAll3, setShowAll3] = useState(false);
  const [friendRequestsSearch, setFriendRequestsSearch] = useState("");
  const [friendsSearch, setFriendsSearch] = useState("");
  const [findFriendsSearch, setFindFriendsSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen1, setIsOpen1] = useState(false);
  const navigate = useNavigate();

  const addFriendsPoints = async (friendId) => {
    if (!userid || !friendId) return;

    const userDocRef = doc(firestore, "EssentiaPoints", userid);

    try {
      const docSnap = await getDoc(userDocRef);
      if (!docSnap.exists()) {
        console.log("User document does not exist");
        return;
      }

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
        console.log("Already added a friend with points today");
        return;
      }

      const basePointsRef = doc(firestore, "EPPoints", userid);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(basePointsData?.AddNewFriend) || 10;

      const capReached = currentDailyEP >= 200;

      let pointsToVisible = 0;
      if (!capReached) {
        pointsToVisible = Math.min(basePoints, 200 - currentDailyEP);
      }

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
        "dailyActions.add_friend_accum": newAccum,
        "dailyActions.add_friend": isNowComplete,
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

      if (capReached) {
        toast.success(`Friend added successfully!`, {
          position: "bottom-center",
          duration: 4000,
        });
      } else {
        toast.success(`+${pointsToVisible} EP for adding a friend!`, {
          position: "bottom-center",
          duration: 4000,
        });
      }
    } catch (error) {
      console.error("Error awarding add_friend points:", error);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        const usersCollection = collection(firestore, "users");
        const usersSnapshot = await getDocs(usersCollection);

        let friendsList = [];
        if (userid) {
          const userDocRef = doc(firestore, "users", userid);
          const userDoc = await getDoc(userDocRef);

          if (userDoc.exists()) {
            const userData = userDoc.data();
            const friendsIds = userData.friends || [];

            friendsList = await Promise.all(
              friendsIds.map(async (friendId) => {
                const friendDocRef = doc(firestore, "users", friendId);
                const friendDoc = await getDoc(friendDocRef);

                if (friendDoc.exists()) {
                  const friendData = friendDoc.data();
                  return {
                    id: friendId,
                    name: friendData.name || "Unknown",
                    bio: (friendData.bio || "").slice(0, 15),
                    pfp: friendData.pfp || person,
                    isFriend: true,
                    verified: friendData.verified || false,
                    currentTier: friendData.currentTier || "normal",
                  };
                }
                return null;
              })
            );

            friendsList = friendsList.filter((friend) => friend !== null);
            setFriends(friendsList);
          }
        }

        let sentRequestIds = new Set();
        if (userid) {
          const friendRequestsSentCollection = collection(
            firestore,
            "users",
            userid,
            "friend_requests_sent"
          );
          const friendRequestsSentSnapshot = await getDocs(
            friendRequestsSentCollection
          );
          sentRequestIds = new Set(
            friendRequestsSentSnapshot.docs.map((doc) => doc.id)
          );
        }

        const usersList = usersSnapshot.docs.map((doc) => {
          const data = doc.data();
          const truncatedBio = (data.bio || "").slice(0, 15);
          return {
            id: doc.id,
            name: data.name || "Unknown",
            bio: truncatedBio,
            pfp: data.pfp || person,
            isFriend: sentRequestIds.has(doc.id),
            verified: data.verified || false,
            currentTier: data.currentTier || "normal",
          };
        });

        setFindFriends(usersList);

        if (userid) {
          const friendRequestsCollection = collection(
            firestore,
            "users",
            userid,
            "friend_requests"
          );
          const friendRequestsSnapshot = await getDocs(
            friendRequestsCollection
          );
          const friendRequestsList = await Promise.all(
            friendRequestsSnapshot.docs.map(async (requestDoc) => {
              const requestData = requestDoc.data();

              const requesterDocRef = doc(
                firestore,
                "users",
                requestData.requester_id
              );
              const requesterDoc = await getDoc(requesterDocRef);
              const requesterData = requesterDoc.exists()
                ? requesterDoc.data()
                : {};

              return {
                id: requestDoc.id,
                name: requesterData.name || "Unknown",
                bio: (requesterData.bio || "").slice(0, 15),
                pfp: requesterData.pfp || person,
                verified: requesterData.verified || false,
                currentTier: requesterData.currentTier || "normal",
              };
            })
          );
          setFriendRequests(friendRequestsList);
        }

        setError(null);
      } catch (err) {
        console.error("Error fetching data:", err);
        setError("Failed to load data. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [userid]);

  useEffect(() => {
    const sections = document.querySelectorAll(".friends-section-community");
    sections.forEach((section, index) => {
      gsap.fromTo(
        section,
        { x: "100%", opacity: 0 },
        {
          x: "0%",
          opacity: 1,
          duration: 0.8,
          ease: "power2.out",
          delay: index * 0.2,
        }
      );
    });
  }, []);

  const handleAddFriend = async (id) => {
    try {
      const userDocRef = doc(firestore, "users", userid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        const friendRequestData = {
          request_id: uuid(),
          request_sent_at: new Date(),
          requester_id: userid,
          user_id: id,
        };

        const senderFriendRequestDocRef = doc(
          firestore,
          "users",
          userid,
          "friend_requests_sent",
          id
        );
        await setDoc(senderFriendRequestDocRef, friendRequestData);

        const recipientFriendRequestDocRef = doc(
          firestore,
          "users",
          id,
          "friend_requests",
          userid
        );
        await setDoc(recipientFriendRequestDocRef, friendRequestData);

        const notificationDocRef = doc(
          collection(firestore, "users", id, "notifications")
        );
        const notificationId = notificationDocRef.id;
        await setDoc(notificationDocRef, {
          decision: "Pending",
          message: "has sent you a friend request.",
          notification_id: notificationId,
          sender_id: userid,
          timestamp: new Date(),
          title: "Friend Request",
        });

        await addFriendsPoints(id);

        setFindFriends((prev) =>
          prev.map((friend) =>
            friend.id === id ? { ...friend, isFriend: true } : friend
          )
        );
      } else {
        console.error("User ID does not exist in users collection");
        setError("User not found. Please try again.");
      }
    } catch (err) {
      console.error("Error sending friend request:", err);
      setError("Failed to send friend request. Please try again.");
    }
  };

  const handleAcceptRequest = async (requesterId) => {
    try {
      const requestDocRef = doc(
        firestore,
        "users",
        userid,
        "friend_requests",
        requesterId
      );
      const requestDoc = await getDoc(requestDocRef);

      if (requestDoc.exists()) {
        await deleteDoc(requestDocRef);

        const userDocRef = doc(firestore, "users", userid);
        await updateDoc(userDocRef, { friends: arrayUnion(requesterId) });

        const requesterDocRef = doc(firestore, "users", requesterId);
        await updateDoc(requesterDocRef, { friends: arrayUnion(userid) });

        const notificationsCollection = collection(
          firestore,
          "users",
          requesterId,
          "notifications"
        );
        const q = query(
          notificationsCollection,
          where("sender_id", "==", userid),
          where("title", "==", "Friend Request"),
          where("decision", "==", "Pending")
        );
        const notificationSnapshot = await getDocs(q);

        if (!notificationSnapshot.empty) {
          const notificationDoc = notificationSnapshot.docs[0];
          await updateDoc(notificationDoc.ref, {
            decision: "Accepted",
            message: "has accepted your friend request.",
            timestamp: new Date(),
          });
        }

        await addFriendsPoints(requesterId);

        const requesterDoc = await getDoc(requesterDocRef);
        if (requesterDoc.exists()) {
          const requesterData = requesterDoc.data();
          setFriends((prevFriends) => [
            ...prevFriends,
            {
              id: requesterId,
              name: requesterData.name || "Unknown",
              bio: (requesterData.bio || "").slice(0, 15),
              pfp: requesterData.pfp || person,
              isFriend: true,
              verified: requesterData.verified || false,
              currentTier: requesterData.currentTier || "normal",
            },
          ]);
        }

        setFriendRequests((prevRequests) =>
          prevRequests.filter((request) => request.id !== requesterId)
        );
      } else {
        console.error("Friend request not found");
        setError("Friend request not found. Please try again.");
      }
    } catch (err) {
      console.error("Error accepting friend request:", err);
      setError("Failed to accept friend request. Please try again.");
    }
  };

  const handleViewProfile = (friendId) => {
    navigate(`/friend-profile/${friendId}`);
  };

  const filteredFriends = friends.filter((friend) => {
    const name = friend.name || "";
    const bio = friend.bio || "";
    const sanitizedSearchTerm = friendsSearch
      ? friendsSearch.toLowerCase()
      : "";
    return (
      name.toLowerCase().includes(sanitizedSearchTerm) ||
      bio.toLowerCase().includes(sanitizedSearchTerm)
    );
  });

  const filteredFriendRequests = friendRequests.filter((request) => {
    const name = request.name || "";
    const bio = request.bio || "";
    const sanitizedSearchTerm = friendRequestsSearch
      ? friendRequestsSearch.toLowerCase()
      : "";
    return (
      name.toLowerCase().includes(sanitizedSearchTerm) ||
      bio.toLowerCase().includes(sanitizedSearchTerm)
    );
  });

  const filteredFindFriends = findFriends.filter((friend) => {
    const name = friend.name || "";
    const bio = friend.bio || "";
    const sanitizedSearchTerm = findFriendsSearch
      ? findFriendsSearch.toLowerCase()
      : "";
    return (
      name.toLowerCase().includes(sanitizedSearchTerm) ||
      bio.toLowerCase().includes(sanitizedSearchTerm)
    );
  });

  const displayedFriends = showAll1
    ? filteredFriends.slice(0, 10)
    : filteredFriends.slice(0, 3);
  const displayedFriendRequests = showAll3
    ? filteredFriendRequests.slice(0, 10)
    : filteredFriendRequests.slice(0, 3);
  const displayedFindFriends = showAll2
    ? filteredFindFriends.slice(0, 10)
    : filteredFindFriends.slice(0, 3);

  return (
    <div>
      <button className="sidebarToggle1" onClick={() => setIsOpen1(true)}>
        ☰
      </button>

      <div className={`offcanvasSidebar1 ${isOpen1 ? "open1" : ""}`}>
        <div className="closeBtnmain1">
          <button className="closeBtn1" onClick={() => setIsOpen1(false)}>
            ✕
          </button>
        </div>
        <div className="friends-container-communitySideBar">
          <div className="friends-section-community">
            <div className="friends-header-community">
              <h3>Your Friends</h3>
              <FaAngleDown
                color="white"
                style={{ height: "30", width: "30", cursor: "pointer" }}
                onClick={() => setShowAll1(!showAll1)}
                className="friendsdownIcon"
              />
            </div>
            <div className="search-bar-community">
              <img
                src={search_normal}
                className="search-icon-community skipopen"
                alt="Search"
              />
              <input
                type="text"
                placeholder="Search by Name"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <FaTimes
                color="red"
                className="close-icon"
                onClick={() => setSearchTerm("")}
              />
            </div>
            <div className="friends-list-community">
              {displayedFriends.map((friend) => (
                <FriendCard
                  key={friend.id}
                  friend={friend}
                  handleViewProfile={handleViewProfile}
                />
              ))}
            </div>
          </div>

          <div className="friends-section-community">
            <div className="friends-header-community">
              <h3>Find Friends</h3>
              <FaAngleDown
                color="white"
                style={{ height: "30", width: "30", cursor: "pointer" }}
                onClick={() => setShowAll2(!showAll2)}
              />
            </div>
            <div className="search-bar-community">
              <img
                src={search_normal}
                className="search-icon-community skipopen"
                alt="Search"
              />
              <input
                type="text"
                placeholder="Search by name or bio"
                value={findFriendsSearch}
                onChange={(e) => setFindFriendsSearch(e.target.value)}
              />
              <FaTimes
                color="red"
                className="close-icon"
                onClick={() => setFindFriendsSearch("")}
              />
            </div>
            <div className="friends-list-community">
              {displayedFindFriends.map((friend) => (
                <FindFriendCard
                  key={friend.id}
                  friend={friend}
                  handleAddFriend={handleAddFriend}
                  handleViewProfile={handleViewProfile}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="friends-container-community">
        <div className="friends-section-community">
          <div className="friends-header-community">
            <h3>Friend Requests</h3>
            <FaAngleDown
              color="white"
              style={{ height: "30", width: "30", cursor: "pointer" }}
              onClick={() => setShowAll3(!showAll3)}
            />
          </div>
          <div className="search-bar-community">
            <img
              src={search_normal}
              className="search-icon-community skipopen"
              alt="Search"
            />
            <input
              type="text"
              placeholder="Search by name or bio"
              value={friendRequestsSearch}
              onChange={(e) => setFriendRequestsSearch(e.target.value)}
            />
            <FaTimes
              color="red"
              className="close-icon"
              onClick={() => setFriendRequestsSearch("")}
            />
          </div>
          <div className="friends-list-community">
            {loading ? (
              <p className="low-heading">Loading requests...</p>
            ) : error ? (
              <p className="error-message">{error}</p>
            ) : displayedFriendRequests.length === 0 ? (
              <p className="low-heading">No friend requests.</p>
            ) : (
              displayedFriendRequests.map((request) => (
                <FriendRequestCard
                  key={request.id}
                  request={request}
                  handleAcceptRequest={handleAcceptRequest}
                  handleViewProfile={handleViewProfile}
                />
              ))
            )}
          </div>
        </div>

        <div className="friends-section-community">
          <div className="friends-header-community">
            <h3>Your Friends</h3>
            <FaAngleDown
              color="white"
              style={{ height: "30", width: "30", cursor: "pointer" }}
              onClick={() => setShowAll1(!showAll1)}
            />
          </div>
          <div className="search-bar-community">
            <img
              src={search_normal}
              className="search-icon-community skipopen"
              alt="Search"
            />
            <input
              type="text"
              placeholder="Search by name or bio"
              value={friendsSearch}
              onChange={(e) => setFriendsSearch(e.target.value)}
            />
            <FaTimes
              color="red"
              className="close-icon"
              onClick={() => setFriendsSearch("")}
            />
          </div>
          <div className="friends-list-community">
            {loading ? (
              <p className="low-heading">Loading friends...</p>
            ) : error ? (
              <p className="error-message">{error}</p>
            ) : displayedFriends.length === 0 ? (
              <p className="low-heading">No friends found.</p>
            ) : (
              displayedFriends.map((friend) => (
                <FriendCard
                  key={friend.id}
                  friend={friend}
                  handleViewProfile={handleViewProfile}
                />
              ))
            )}
          </div>
        </div>

        <div className="friends-section-community">
          <div className="friends-header-community">
            <h3>Find Friends</h3>
            <FaAngleDown
              color="white"
              style={{ height: "30", width: "30", cursor: "pointer" }}
              onClick={() => setShowAll2(!showAll2)}
            />
          </div>
          <div className="search-bar-community">
            <img
              src={search_normal}
              className="search-icon-community skipopen"
              alt="Search"
            />
            <input
              type="text"
              placeholder="Search by name or bio"
              value={findFriendsSearch}
              onChange={(e) => setFindFriendsSearch(e.target.value)}
            />
            <FaTimes
              color="red"
              className="close-icon"
              onClick={() => setFindFriendsSearch("")}
            />
          </div>
          <div className="friends-list-community">
            {loading ? (
              <p className="low-heading">Loading users...</p>
            ) : error ? (
              <p className="error-message">{error}</p>
            ) : displayedFindFriends.length === 0 ? (
              <p className="low-heading">No users found.</p>
            ) : (
              displayedFindFriends.map((friend) => (
                <FindFriendCard
                  key={friend.id}
                  friend={friend}
                  handleAddFriend={handleAddFriend}
                  handleViewProfile={handleViewProfile}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FriendsList;
