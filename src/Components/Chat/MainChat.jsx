import "./MainChat.css";
import send from "../../assets/send.svg";
import { useState, useEffect, useRef } from "react";
import person from "../../assets/guest.png";
import { FaArrowCircleLeft } from "react-icons/fa";
import {
  collection,
  query,
  onSnapshot,
  orderBy,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  limitToLast,
} from "firebase/firestore";
import { firestore } from "../../firebase";
import gsap from "gsap";
import { useParams, useNavigate } from "react-router-dom";
import useUserTier from "../../hooks/useUserTier";
import {
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor, // ← ADDED: For tier-based username color
} from "../../hooks/tierUtils";
import { getCommunityPostImageList } from "../../utils/communityPostMedia";
import CommunityImageGallery from "../CommunityComponents/CommunityImageGallery";

const ChatMessage = ({ 
  text, 
  image, 
  isSent, 
  isLink, 
  currentUserPfp, 
  senderId, 
  friendId,
  sharedPost,
}) => {
  const messageRef = useRef(null);
  const navigate = useNavigate();
  
  // Get tier for the sender of this message
  const { currentTier: senderTier, isVerified: senderVerified, hasYearlySubscription: senderYearly, swordBadgeSrc } = useUserTier(senderId);
  const senderProfileStyle = getProfileImageStyle(senderTier);
  const senderMainBadge = getMainProfileBadge(senderTier, senderVerified);
  const senderBadgeStyle = senderMainBadge ? getBadgeStyle(senderMainBadge.isTierBadge) : null;
  const senderShowBadge = senderYearly || (senderMainBadge && senderBadgeStyle);
  const senderProfileBadge = senderYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : senderMainBadge;
  const storedPreviewKey = [
    sharedPost?.imageUrl || "",
    ...(Array.isArray(sharedPost?.imageUrls) ? sharedPost.imageUrls : []),
  ].join("|");
  const [hydratedImages, setHydratedImages] = useState(
    () => sharedPost?.imageUrls || (sharedPost?.imageUrl ? [sharedPost.imageUrl] : [])
  );

  useEffect(() => {
    const stored = Array.isArray(sharedPost?.imageUrls)
      ? sharedPost.imageUrls.filter(Boolean)
      : [];
    const fallback = sharedPost?.imageUrl ? [sharedPost.imageUrl] : [];
    const initial = stored.length ? stored : fallback;
    setHydratedImages(initial);

    if (initial.length || !sharedPost?.postId) return undefined;

    let cancelled = false;
    const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL;
    (async () => {
      try {
        const res = await fetch(
          `${baseURL}/community/getPostById/${sharedPost.postId}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const list = getCommunityPostImageList(data.post || data);
        if (!cancelled && list.length) setHydratedImages(list);
      } catch {
        // Keep the stored preview if the live post cannot be loaded.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sharedPost?.postId, storedPreviewKey]);

  // Get tier for the friend (receiver) - only for received messages
  const { currentTier: friendTier, isVerified: friendVerified, hasYearlySubscription: friendYearly } = useUserTier(friendId);
  const friendProfileStyle = getProfileImageStyle(friendTier);
  const friendMainBadge = getMainProfileBadge(friendTier, friendVerified);
  const friendBadgeStyle = friendMainBadge ? getBadgeStyle(friendMainBadge.isTierBadge) : null;
  const friendShowBadge = friendYearly || (friendMainBadge && friendBadgeStyle);
  const friendProfileBadge = friendYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : friendMainBadge;

  useEffect(() => {
    if (messageRef.current) {
      gsap.fromTo(
        messageRef.current,
        { opacity: 0, x: isSent ? 20 : -20 },
        {
          opacity: 1,
          x: 0,
          duration: 0.5,
          ease: "power2.out",
        }
      );
    }
  }, []);

  const openSharedPost = () => {
    if (sharedPost?.creatorId && sharedPost?.postId) {
      navigate(
        `/friend-profile/${sharedPost.creatorId}?post=${sharedPost.postId}`
      );
      return;
    }
    if (!text) return;
    try {
      const url = new URL(text, window.location.origin);
      if (url.origin === window.location.origin) {
        navigate(`${url.pathname}${url.search}${url.hash}`);
      } else {
        window.open(text, "_blank", "noopener,noreferrer");
      }
    } catch {
      navigate(text);
    }
  };

  const renderMessageBody = () => {
    if (sharedPost?.postId || sharedPost?.creatorName) {
      const isVideo = sharedPost.contentType === "video";
      const previewSrc = hydratedImages[0] || sharedPost.imageUrl;
      const multiImages = !isVideo && hydratedImages.length > 1;

      return (
        <div
          className="chat-shared-post-card"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openSharedPost();
            }
          }}
        >
          <button
            type="button"
            className="chat-shared-post-hit"
            onClick={openSharedPost}
          >
            <p className="chat-shared-post-name">
              {sharedPost.creatorName || "Community Post"}
            </p>
          </button>

          {previewSrc ? (
            isVideo ? (
              <button
                type="button"
                className="chat-shared-post-hit"
                onClick={openSharedPost}
              >
                <video
                  className="chat-shared-post-media"
                  src={previewSrc}
                  muted
                  playsInline
                  preload="metadata"
                />
              </button>
            ) : multiImages ? (
              <div
                className="chat-shared-post-gallery"
                onClick={(e) => e.stopPropagation()}
              >
                <CommunityImageGallery
                  images={hydratedImages}
                  compact
                />
              </div>
            ) : (
              <button
                type="button"
                className="chat-shared-post-hit"
                onClick={openSharedPost}
              >
                <img
                  className="chat-shared-post-media"
                  src={previewSrc}
                  alt="Post preview"
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
              </button>
            )
          ) : null}

          <button
            type="button"
            className="chat-shared-post-hit"
            onClick={openSharedPost}
          >
            {sharedPost.previewText ? (
              <p className="chat-shared-post-preview">
                {sharedPost.previewText}
              </p>
            ) : (
              <p className="chat-shared-post-preview">
                View this community post
              </p>
            )}
            <span className="chat-shared-post-cta">Open on profile</span>
          </button>
        </div>
      );
    }

    if (isLink) {
      return (
        <a
          href={text}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "white", textDecoration: "none" }}
        >
          {text}
        </a>
      );
    }

    return text;
  };

  return (
    <div
      className={isSent ? "chat-message-container" : "chat-reply-container"}
      ref={messageRef}
    >
      {!isSent && (
        <div className="chat-reply-image">
          <img
            className="chat-profile-avatar"
            src={image}
            height={40}
            width={40}
            alt="profile"
            style={friendProfileStyle}
            onError={(e) => (e.target.src = person)}
          />
          {friendShowBadge && friendProfileBadge && (
            <img
              className={`chat-tier-badge${friendYearly ? " chat-tier-badge-yearly" : ""}`}
              src={friendProfileBadge.src}
              alt={friendProfileBadge.alt}
            />
          )}
        </div>
      )}
      <div
        className={`${isSent ? "chat-message" : "chat-reply"}${
          sharedPost?.postId || sharedPost?.creatorName
            ? " chat-message-shared-post"
            : ""
        }`}
      >
        {renderMessageBody()}
      </div>
      {isSent && (
        <div className="chat-image">
          <img
            className="chat-profile-avatar"
            src={currentUserPfp || person}
            height={40}
            width={40}
            alt="profile"
            style={senderProfileStyle}
            onError={(e) => (e.target.src = person)}
          />
          {senderShowBadge && senderProfileBadge && (
            <img
              className={`chat-tier-badge${senderYearly ? " chat-tier-badge-yearly" : ""}`}
              src={senderProfileBadge.src}
              alt={senderProfileBadge.alt}
            />
          )}
        </div>
      )}
    </div>
  );
};

const MainChat = ({
  onBack,
  conversationId: propConversationId,
  useEmailFallbackForUnknown = false,
  forceMessageShimmer = false,
}) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [friendName, setFriendName] = useState("");
  const [friendPfp, setFriendPfp] = useState(person);
  const [currentUserPfp, setCurrentUserPfp] = useState(person);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const backButtonRef = useRef(null);
  const inputRef = useRef(null);
  const sendButtonRef = useRef(null);
  const containerRef = useRef(null);
  const currentUserUid = localStorage.getItem("uid");
  const prevMessagesLength = useRef(0);
  const { conversationId: paramConversationId } = useParams();
  const conversationId = propConversationId || paramConversationId;
  
  // Get friend's tier for the chat header (name color + avatar badge)
  const { currentTier: friendTier, isVerified: friendVerified, hasYearlySubscription: friendYearly, swordBadgeSrc } = useUserTier(conversationId);
  const friendProfileStyle = getProfileImageStyle(friendTier);
  const friendMainBadge = getMainProfileBadge(friendTier, friendVerified);
  const friendBadgeStyle = friendMainBadge ? getBadgeStyle(friendMainBadge.isTierBadge) : null;
  const friendShowBadge = friendYearly || (friendMainBadge && friendBadgeStyle);
  const friendProfileBadge = friendYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : friendMainBadge;

  // ← NEW: Get tier-based color for friend's name in header
  const friendUsernameColor = getUsernameColor(friendTier);
  
  // Get current user's tier for their messages
  const { currentTier: currentUserTier, isVerified: currentUserVerified } = useUserTier(currentUserUid);
  const currentUserProfileStyle = getProfileImageStyle(currentUserTier);
  const currentUserMainBadge = getMainProfileBadge(currentUserTier, currentUserVerified);
  const currentUserBadgeStyle = currentUserMainBadge ? getBadgeStyle(currentUserMainBadge.isTierBadge) : null;

  const scrollToBottom = () => {
    // if (messagesEndRef.current) {
    //   messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    // }
  };

  // Fetch current user's pfp
  useEffect(() => {
    if (currentUserUid) {
      const userDocRef = doc(firestore, "users", currentUserUid);
      getDoc(userDocRef).then((userDoc) => {
        if (userDoc.exists()) {
          setCurrentUserPfp(userDoc.data().pfp || person);
        }
      });
    }
  }, [currentUserUid]);

  // Fetch friend's name and pfp
  useEffect(() => {
    if (!conversationId) return;

    const friendDocRef = doc(firestore, "users", conversationId);
    getDoc(friendDocRef).then(async (friendDoc) => {
      if (friendDoc.exists()) {
        const data = friendDoc.data();
        const name = data.name || "Unknown";
        let display = name;
        let emailForDisplay = data.email;
        if (useEmailFallbackForUnknown && !emailForDisplay) {
          const seatRef = doc(firestore, "Institutional", currentUserUid, "allUsers", conversationId);
          const seatSnap = await getDoc(seatRef);
          if (seatSnap.exists() && seatSnap.data().email) {
            emailForDisplay = seatSnap.data().email;
          }
        }
        if (useEmailFallbackForUnknown && emailForDisplay) {
          const emailStr = String(emailForDisplay).trim();
          const local = emailStr.includes("@") ? emailStr.split("@")[0].trim() : emailStr;
          if (local) {
            const maxLen = 12;
            display = local.length > maxLen ? local.slice(0, maxLen) + "…" : local;
          }
        }
        setFriendName(display);
        setFriendPfp(data.pfp || person);
      } else {
        setFriendName("Unknown");
        setFriendPfp(person);
      }
    });
  }, [conversationId, useEmailFallbackForUnknown, currentUserUid]);

  // Fetch messages
  useEffect(() => {
    if (!currentUserUid || !conversationId) {
      // Keep body shimmer while threads are still loading (fake shimmer)
      if (!forceMessageShimmer) {
        setLoading(false);
      } else {
        setLoading(true);
      }
      setMessages([]);
      prevMessagesLength.current = 0;
      return;
    }

    prevMessagesLength.current = 0;
    setLoading(true);

    const messagesRef = collection(
      firestore,
      `users/${currentUserUid}/messages/${conversationId}/usersMessages`
    );
    const q = query(
      messagesRef,
      orderBy("timestamp", "asc"),
      limitToLast(120)
    );

    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        if (prevMessagesLength.current === 0) {
          setLoading(true);
        }

        const messageList = [];
        for (const docSnap of snapshot.docs) {
          const data = docSnap.data();
          const senderDocRef = doc(firestore, "users", data.senderId);
          const senderDoc = await getDoc(senderDocRef);
          const senderData = senderDoc.exists()
            ? senderDoc.data()
            : { pfp: person };

          messageList.push({
            id: docSnap.id,
            text: data.message,
            image: data.senderId === currentUserUid ? currentUserPfp : senderData.pfp || person,
            isSent: data.senderId === currentUserUid,
            isLink: data.isLink || false,
            timestamp: data.timestamp?.toDate(),
            senderId: data.senderId,
            sharedPost:
              data.messageType === "sharedPost" || data.sharedPostId
                ? {
                    postId: data.sharedPostId || null,
                    creatorId: data.sharedPostCreatorId || null,
                    creatorName: data.sharedPostCreatorName || null,
                    previewText: data.sharedPostPreview || "",
                    imageUrl: data.sharedPostImage || null,
                    imageUrls: Array.isArray(data.sharedPostImages)
                      ? data.sharedPostImages.filter(Boolean)
                      : [],
                    contentType: data.sharedPostContentType || null,
                  }
                : null,
          });
        }

        setMessages(messageList);
        prevMessagesLength.current = messageList.length;
        setLoading(false);
        scrollToBottom();
      },
      (error) => {
        console.error("Error fetching messages:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [currentUserUid, conversationId, currentUserPfp, forceMessageShimmer]);

  // Animation for container (skip on mobile — transform on ancestor breaks partial tap targets)
  useEffect(() => {
    if (!containerRef.current) return;
    const isMobilePane = window.matchMedia("(max-width: 768px)").matches;
    if (isMobilePane) {
      gsap.set(containerRef.current, { clearProps: "transform,opacity" });
      return;
    }
    gsap.fromTo(
      containerRef.current,
      { x: 100, opacity: 0 },
      {
        x: 0,
        opacity: 1,
        duration: 0.8,
        ease: "power3.out",
      }
    );
  }, []);

  // Animation for messages
  useEffect(() => {
    if (!loading && messagesContainerRef.current) {
      const items = messagesContainerRef.current.querySelectorAll(
        ".chat-message-container, .chat-reply-container"
      );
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
  }, [loading, messages]);

  // Animation for back button, input, and send button (skip back-button GSAP on mobile — it blocked taps)
  useEffect(() => {
    const isMobileHeader = window.matchMedia("(max-width: 768px)").matches;

    if (backButtonRef.current && !isMobileHeader) {
      gsap.fromTo(
        backButtonRef.current,
        { opacity: 0, x: -20 },
        { opacity: 1, x: 0, duration: 0.5, ease: "back.out(1.7)" }
      );
    } else if (backButtonRef.current) {
      gsap.set(backButtonRef.current, { clearProps: "transform,opacity" });
    }
    if (inputRef.current) {
      gsap.fromTo(
        inputRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.7)" }
      );
    }
    if (sendButtonRef.current) {
      gsap.fromTo(
        sendButtonRef.current,
        { opacity: 0, scale: 0.8 },
        { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.7)" }
      );
    }
  }, []);

  const backTapLockRef = useRef(false);

  const handleBackActivate = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (backTapLockRef.current || typeof onBack !== "function") return;
    backTapLockRef.current = true;
    onBack();
    window.setTimeout(() => {
      backTapLockRef.current = false;
    }, 400);
  };

  // Touch screens fire mouseenter without mouseleave — keep the button untransformed there
  const supportsHover = () =>
    typeof window === "undefined" ||
    window.matchMedia("(hover: hover)").matches;

  const handleBackHover = (e) => {
    if (!supportsHover()) return;
    gsap.to(e.currentTarget, {
      scale: 1.1,
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const handleBackLeave = (e) => {
    if (!supportsHover()) return;
    gsap.to(e.currentTarget, {
      scale: 1,
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const handleSendHover = (e) => {
    if (!supportsHover()) return;
    gsap.to(e.currentTarget, {
      scale: 1.1,
      rotation: 10,
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const handleSendLeave = (e) => {
    if (!supportsHover()) return;
    gsap.to(e.currentTarget, {
      scale: 1,
      rotation: 0,
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const handleInputFocus = () => {
    gsap.to(inputRef.current, {
      scale: 1.02,
      boxShadow: "0 0 10px rgba(0, 0, 0, 0.2)",
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const handleInputBlur = () => {
    gsap.to(inputRef.current, {
      scale: 1,
      boxShadow: "none",
      duration: 0.3,
      ease: "power1.out",
    });
  };

  const resizeMessageInput = (el) => {
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 140;
    const contentHeight = el.scrollHeight;
    if (contentHeight > maxHeight) {
      el.style.height = `${maxHeight}px`;
      el.style.overflowY = "auto";
    } else {
      el.style.height = `${contentHeight}px`;
      el.style.overflowY = "hidden";
    }
  };

  const handleMessageChange = (e) => {
    setNewMessage(e.target.value);
    resizeMessageInput(e.target);
  };

  const handleMessageKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  };

  useEffect(() => {
    const textarea = inputRef.current?.querySelector("textarea");
    if (!textarea) return;
    if (!newMessage) {
      textarea.style.height = "auto";
      textarea.style.overflowY = "hidden";
    } else {
      resizeMessageInput(textarea);
    }
  }, [newMessage]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const messageText = newMessage.trim();
    if (!messageText || !conversationId) return;

    // Clear input immediately so the field resets after send
    setNewMessage("");
    const textarea = inputRef.current?.querySelector("textarea");
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.overflowY = "hidden";
    }

    try {
      const messagesRef = collection(
        firestore,
        `users/${currentUserUid}/messages/${conversationId}/usersMessages`
      );
      await addDoc(messagesRef, {
        message: messageText,
        messageRead: false,
        messageType: "message",
        receiverId: conversationId,
        senderId: currentUserUid,
        timestamp: serverTimestamp(),
        notified: false,
        isLink: false,
      });

      const receiverMessagesRef = collection(
        firestore,
        `users/${conversationId}/messages/${currentUserUid}/usersMessages`
      );
      await addDoc(receiverMessagesRef, {
        message: messageText,
        messageRead: false,
        messageType: "message",
        receiverId: conversationId,
        senderId: currentUserUid,
        timestamp: serverTimestamp(),
        notified: false,
        isLink: false,
      });

      // Add to conversations arrays for both users if not already present
      await updateDoc(doc(firestore, "users", currentUserUid), {
        conversations: arrayUnion(conversationId),
      });
      await updateDoc(doc(firestore, "users", conversationId), {
        conversations: arrayUnion(currentUserUid),
      });

      scrollToBottom();
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const MessageShimmer = ({ isSent }) => (
    <div
      className={
        isSent
          ? "chat-message-container shimmer-container"
          : "chat-reply-container shimmer-container"
      }
    >
      {!isSent && (
        <div className="chat-reply-image">
          <div
            className="shimmer shimmer-circle"
            style={{ width: "40px", height: "40px" }}
          ></div>
        </div>
      )}
      <div className={isSent ? "chat-message" : "chat-reply"}>
        <div
          className="shimmer shimmer-text"
          style={{ width: "150px", height: "15px" }}
        ></div>
      </div>
      {isSent && (
        <div className="chat-image">
          <div
            className="shimmer shimmer-circle"
            style={{ width: "40px", height: "40px" }}
          ></div>
        </div>
      )}
    </div>
  );

  return (
    <div className="main-chat-container" ref={containerRef}>
      <div className="chat-header">
        {typeof onBack === "function" && (
          <div className="chat-header-back-slot">
            <button
              type="button"
              className="chat-back-button"
              ref={backButtonRef}
              onClick={handleBackActivate}
              onMouseEnter={handleBackHover}
              onMouseLeave={handleBackLeave}
              aria-label="Back to chat threads"
              title="Back to threads"
            >
              <FaArrowCircleLeft className="backBtnChat" aria-hidden="true" />
              <span className="chat-back-button__label">Threads</span>
            </button>
          </div>
        )}
        <div className="friend-info">
          <div className="chat-header-avatar-wrap">
            <img
              className="chat-header-avatar"
              src={friendPfp}
              height={40}
              width={40}
              alt="friend"
              style={friendProfileStyle}
              onError={(e) => (e.target.src = person)}
            />
            {friendShowBadge && friendProfileBadge && (
              <img
                className={`chat-tier-badge chat-header-tier-badge${friendYearly ? " chat-tier-badge-yearly" : ""}`}
                src={friendProfileBadge.src}
                alt={friendProfileBadge.alt}
              />
            )}
          </div>
          {/* ← NOW: Friend's name colored by their tier */}
          <h3 style={{ color: friendUsernameColor }}>
            {friendName}
          </h3>
        </div>
      </div>
      <div className="chat-screen">
        <div className="messages-container" ref={messagesContainerRef}>
          {forceMessageShimmer || loading
            ? Array(6)
                .fill()
                .map((_, index) => (
                  <MessageShimmer key={index} isSent={index % 2 === 0} />
                ))
            : messages.map((message) => (
                <ChatMessage
                  key={message.id}
                  text={message.text}
                  image={message.image}
                  isSent={message.isSent}
                  isLink={message.isLink}
                  currentUserPfp={currentUserPfp}
                  senderId={message.senderId}
                  friendId={conversationId}
                  sharedPost={message.sharedPost}
                />
              ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <form className="send-message" onSubmit={handleSubmit}>
        <div className="message-input" ref={inputRef}>
          <textarea
            rows={1}
            placeholder="Type message..."
            value={newMessage}
            onChange={handleMessageChange}
            onKeyDown={handleMessageKeyDown}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            aria-label="Type message"
          />
        </div>
        <button
          type="submit"
          className="send-button"
          ref={sendButtonRef}
          onMouseEnter={handleSendHover}
          onMouseLeave={handleSendLeave}
        >
          <img
            className="skipopen"
            src={send}
            height={23}
            width={23}
            alt="send"
          />
        </button>
      </form>
    </div>
  );
};

export default MainChat;