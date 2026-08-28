import "./LeftSideBar.css";
import person from "../../assets/guest.png";
import cross from "../../assets/close_white.svg";
import search from "../../assets/search-normal.png";
import { useState, useEffect, useRef } from "react";
import {
  collection,
  query,
  onSnapshot,
  orderBy,
  limit,
  getDoc,
  doc,
  getDocs,
} from "firebase/firestore";
import { firestore } from "../../firebase";
import gsap from "gsap";
import { useNavigate } from "react-router-dom";
import useUserTier from "../../hooks/useUserTier";
import {
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor, // ← ADDED: For tier-based name color
} from "../../hooks/tierUtils";



// Component for individual friend card with tier system - MOVED OUTSIDE
const FriendCard = ({
  conv,
  handleMouseEnter,
  handleMouseLeave,
  navigate,
  onSelect,
  studentChatOnly = false,
  onConversationClick,
}) => {
  const { currentTier: friendTier, isVerified: friendVerified, hasYearlySubscription: friendYearly, swordBadgeSrc } = useUserTier(
    conv.id
  );
  const friendProfileStyle = getProfileImageStyle(friendTier);
  const friendMainBadge = getMainProfileBadge(friendTier, friendVerified);
  const friendBadgeStyle = friendMainBadge
    ? getBadgeStyle(friendMainBadge.isTierBadge)
    : null;
  const friendShowBadge = friendYearly || (friendMainBadge && friendBadgeStyle);
  const friendProfileBadge = friendYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : friendMainBadge;

  // ← NEW: Tier-based color for the username
  const usernameColor = getUsernameColor(friendTier);

  const formatTimestamp = (timestamp) => {
    const now = new Date();
    const diffMs = now - timestamp;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const formattedDate = timestamp
      .toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
      })
      .replace(/\//g, "-");

    return {
      day: diffDays <= 0 ? "Today" : `${diffDays}d`,
      date: formattedDate,
    };
  };

  const { day, date } = formatTimestamp(conv.timestamp);

  return (
    <div
      className="friend-container"
      key={conv.id}
      onClick={() => {
        if (onConversationClick) {
          onConversationClick(conv.id);
        } else {
          navigate(`/chat/${conv.id}${studentChatOnly ? "?studentChat=true" : ""}`);
          if (window.innerWidth <= 800 && typeof onSelect === "function") {
            onSelect();
          }
        }
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="friend-image" style={{ position: "relative" }}>
        <img
          src={conv.image}
          height={50}
          width={50}
          className="chatProfileIcn"
          alt="profile"
          style={friendProfileStyle}
          onError={(e) => (e.target.src = person)}
        />
        {friendShowBadge && friendProfileBadge && (
          <img
            src={friendProfileBadge.src}
            alt={friendProfileBadge.alt}
            style={{
              position: "absolute",
              bottom: "17px",
              right: "-5px",
              width: "25px",
              height: "25px",
              ...(friendYearly ? { transform: "rotate(-20deg)" } : {}),
            }}
          />
        )}
      </div>
      <div className="friends-info">
        <div className="friend-details">
          {/* ← NOW: Username colored by tier */}
          <h3 className="friend-name" style={{ color: usernameColor }}>
            {conv.name}
          </h3>
          <div className="day_date">
            <p>{day}</p>
            <p>{date}</p>
          </div>
        </div>
        <p className="friend-description">
          {conv.description.length > 30
            ? conv.description.substring(0, 27) + "..."
            : conv.description}
        </p>
      </div>
    </div>
  );
};

const LeftSideBar = ({
  onSelect,
  onConversationSelect,
  initialConversationId,
  studentChatOnly = false,
  onConversationClick,
  useEmailFallbackForUnknown = false,
  onConversationsReady,
  onThreadsLoadingChange,
}) => {
  const [conversations, setConversations] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const currentUserUid = localStorage.getItem("uid");
  const conversationsRef = useRef(null);
  const searchRef = useRef(null);
  const containerRef = useRef(null);
  const hasLoadedOnceRef = useRef(false);
  const onConversationsReadyRef = useRef(onConversationsReady);
  const onThreadsLoadingChangeRef = useRef(null);
  const initialConversationIdRef = useRef(initialConversationId);
  const navigate = useNavigate();

  useEffect(() => {
    onConversationsReadyRef.current = onConversationsReady;
  }, [onConversationsReady]);

  useEffect(() => {
    onThreadsLoadingChangeRef.current = onThreadsLoadingChange;
  }, [onThreadsLoadingChange]);

  useEffect(() => {
    initialConversationIdRef.current = initialConversationId;
  }, [initialConversationId]);

  const displayName = (partnerData, fallbackEmail) => {
    const name = partnerData.name || "Unknown";
    if (fallbackEmail && partnerData.email) {
      const emailStr = String(partnerData.email).trim();
      const local = emailStr.includes("@") ? emailStr.split("@")[0].trim() : emailStr;
      if (local) {
        const maxLen = 12;
        return local.length > maxLen ? local.slice(0, maxLen) + "…" : local;
      }
    }
    return name;
  };

  useEffect(() => {
    if (!currentUserUid) {
      setLoading(false);
      if (typeof onThreadsLoadingChangeRef.current === "function") {
        onThreadsLoadingChangeRef.current(false);
      }
      return;
    }

    // Fetch conversations from the user's document
    const userDocRef = doc(firestore, "users", currentUserUid);
    const unsubscribe = onSnapshot(
      userDocRef,
      async (userDocSnap) => {
        // Shimmer only on the first threads load — not on later snapshot/URL updates
        if (!hasLoadedOnceRef.current) {
          setLoading(true);
          if (typeof onThreadsLoadingChangeRef.current === "function") {
            onThreadsLoadingChangeRef.current(true);
          }
        }

        const conversationsList = [];
        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          const conversationsArray = userData.conversations || [];
          const studentChatPartners = userData.studentChatPartners || [];
          const partnerIdsToLoad = studentChatOnly
            ? conversationsArray.filter((id) => studentChatPartners.includes(id))
            : conversationsArray;
          const activeInitialId = initialConversationIdRef.current;

          // If initialConversationId is provided and not in conversationsArray, add temporary
          if (
            activeInitialId &&
            !conversationsArray.includes(activeInitialId)
          ) {
            const partnerDocRef = doc(
              firestore,
              "users",
              activeInitialId
            );
            const partnerDoc = await getDoc(partnerDocRef);
            let partnerData = partnerDoc.exists()
              ? partnerDoc.data()
              : { name: "Unknown", pfp: person };
            if (studentChatOnly && useEmailFallbackForUnknown && !partnerData.email) {
              const seatRef = doc(firestore, "Institutional", currentUserUid, "allUsers", activeInitialId);
              const seatSnap = await getDoc(seatRef);
              if (seatSnap.exists() && seatSnap.data().email) {
                partnerData = { ...partnerData, email: seatSnap.data().email };
              }
            }
            conversationsList.push({
              id: activeInitialId,
              name: displayName(partnerData, useEmailFallbackForUnknown),
              image: partnerData.pfp || person,
              description: "Start a new conversation",
              timestamp: new Date(),
            });
          }

          // Fetch details for each conversation partner
          for (const partnerId of partnerIdsToLoad) {
            const partnerDocRef = doc(firestore, "users", partnerId);
            const partnerDoc = await getDoc(partnerDocRef);
            let lastMessage = "";
            let timestamp = null;

            // Check for the last message in the conversation, if it exists
            const messagesRef = collection(
              firestore,
              `users/${currentUserUid}/messages/${partnerId}/usersMessages`
            );
            const q = query(
              messagesRef,
              orderBy("timestamp", "desc"),
              limit(1)
            );
            const messageSnapshot = await getDocs(q);

            if (!messageSnapshot.empty) {
              const messageData = messageSnapshot.docs[0].data();
              lastMessage = messageData.message;
              timestamp = messageData.timestamp;
            }

            const partnerData = partnerDoc.exists()
              ? partnerDoc.data()
              : { name: "Unknown", pfp: person };
            let enrichedPartnerData = partnerData;
            if (studentChatOnly && useEmailFallbackForUnknown && !partnerData.email) {
              const seatRef = doc(firestore, "Institutional", currentUserUid, "allUsers", partnerId);
              const seatSnap = await getDoc(seatRef);
              if (seatSnap.exists() && seatSnap.data().email) {
                enrichedPartnerData = { ...partnerData, email: seatSnap.data().email };
              }
            }
            conversationsList.push({
              id: partnerId,
              name: displayName(enrichedPartnerData, useEmailFallbackForUnknown),
              image: partnerData.pfp || person,
              description: lastMessage || "No messages yet",
              timestamp: timestamp ? timestamp.toDate() : new Date(0), // Use old date if no messages
            });
          }

          // Sort conversations by the timestamp of the last message (descending)
          conversationsList.sort((a, b) => b.timestamp - a.timestamp);
          setConversations(conversationsList);
          hasLoadedOnceRef.current = true;
          if (typeof onConversationsReadyRef.current === "function") {
            onConversationsReadyRef.current(conversationsList);
          }
        }
        setLoading(false);
        if (typeof onThreadsLoadingChangeRef.current === "function") {
          onThreadsLoadingChangeRef.current(false);
        }
      },
      (error) => {
        console.error("Error fetching conversations:", error);
        setLoading(false);
        if (typeof onThreadsLoadingChangeRef.current === "function") {
          onThreadsLoadingChangeRef.current(false);
        }
      }
    );

    return () => unsubscribe();
  }, [currentUserUid, studentChatOnly, useEmailFallbackForUnknown]);

  // Animation for container sliding in
  useEffect(() => {
    if (containerRef.current) {
      gsap.fromTo(
        containerRef.current,
        { x: -100, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 0.8,
          ease: "power3.out",
        }
      );
    }
  }, []);

  useEffect(() => {
    if (!loading && conversationsRef.current) {
      const items =
        conversationsRef.current.querySelectorAll(".friend-container");
      gsap.fromTo(
        items,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.1,
          ease: "power2.out",
        }
      );
    }
  }, [loading, conversations]);

  useEffect(() => {
    if (searchRef.current) {
      gsap.fromTo(
        searchRef.current,
        { scale: 0.95, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.7)" }
      );
    }
  }, []);

  const handleMouseEnter = (e) => {
    gsap.to(e.currentTarget, {
      scale: 1.02,
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const handleMouseLeave = (e) => {
    gsap.to(e.currentTarget, {
      scale: 1,
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const handleSearchFocus = () => {
    gsap.to(searchRef.current, {
      scale: 1.05,
      boxShadow: "0 0 10px rgba(0, 0, 0, 0.2)",
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const handleSearchBlur = () => {
    gsap.to(searchRef.current, {
      scale: 1,
      boxShadow: "none",
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const filteredConversations = conversations.filter((conv) =>
    conv.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const Shimmer = () => (
    <div className="friend-container shimmer-friend-container">
      <div className="friend-image">
        <div className="shimmer-profile-img shimmer-effect shimmer-circle"></div>
      </div>
      <div className="friends-info">
        <div className="friend-details">
          <div className="shimmer-name shimmer-effect shimmer-text"></div>
          <div className="day_date">
            <div className="shimmer-day shimmer-effect shimmer-text"></div>
            <div className="shimmer-date shimmer-effect shimmer-text"></div>
          </div>
        </div>
        <div className="shimmer-description shimmer-effect shimmer-text"></div>
      </div>
    </div>
  );

  return (
    <div className="friend-list-container" ref={containerRef}>
      <div className="friend-list-heading">
        <h3>{studentChatOnly ? "Student Chat" : "My Conversations"}</h3>
      </div>
      <div className="friend-search" ref={searchRef}>
        <img
          className="skipopen chatSearchIcn"
          src={search}
          height={28}
          width={28}
          alt="search"
        />
        <input
          type="text"
          placeholder="Search By Name"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={handleSearchFocus}
          onBlur={handleSearchBlur}
        />
        <img
          className="skipopen profileImageChat"
          src={cross}
          alt="clear"
          height={12}
          width={12}
          style={{ cursor: "pointer" }}
          onClick={() => setSearchQuery("")}
        />
      </div>
      <div className="friends" ref={conversationsRef}>
        {loading
          ? Array(5)
              .fill()
              .map((_, index) => <Shimmer key={index} />)
          : filteredConversations.map((conv) => (
              <FriendCard
                key={conv.id}
                conv={conv}
                handleMouseEnter={handleMouseEnter}
                handleMouseLeave={handleMouseLeave}
                navigate={navigate}
                onSelect={onSelect}
                studentChatOnly={studentChatOnly}
                onConversationClick={onConversationClick}
              />
            ))}
      </div>
    </div>
  );
};

export default LeftSideBar;