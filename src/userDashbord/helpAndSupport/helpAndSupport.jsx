import { useState, useEffect } from "react";
import "./helpAndSupport.css";
import sendIcon from "../../assets/sendMessage.svg";
import teamImg from "../../assets/BMEIcon.svg";
import user from "../../assets/person.png";
import logo from "../../assets/MainLogo.png";
import {
  collection,
  doc,
  setDoc,
  addDoc,
  onSnapshot,
  getDoc,
} from "firebase/firestore";
import { firestore } from "../../firebase";
import { useParams } from "react-router-dom";
import useUserTier from "../../hooks/useUserTier";
import {
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
} from "../../hooks/tierUtils";

export default function HelpAndSupportComp({ institutionalApproved } = {}) {
  const [mode, setMode] = useState("chat"); // Default to "chat"
  const isLocked = institutionalApproved === false;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const userId = localStorage.getItem("uid");
  const { user } = useParams();

  // Get user tier for chat messages
  const { currentTier: userTier, isVerified: userVerified, hasYearlySubscription: userYearly, swordBadgeSrc } = useUserTier(userId);
  const userProfileStyle = getProfileImageStyle(userTier);
  const userMainBadge = getMainProfileBadge(userTier, userVerified);
  const userBadgeStyle = userMainBadge ? getBadgeStyle(userMainBadge.isTierBadge) : null;
  const userShowBadge = userYearly || (userMainBadge && userBadgeStyle);
  const userProfileBadge = userYearly ? { src: swordBadgeSrc, alt: "Yearly subscription" } : userMainBadge;

  useEffect(() => {
    if (user) {
      setMode("email");
    } else {
      setMode("chat");
    }
  }, []);

  // Fetch user email and messages from Firestore
  useEffect(() => {
    if (!userId) return;

    // Fetch user email
    const fetchUserEmail = async () => {
      try {
        const userDocRef = doc(firestore, "users", userId);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          setUserEmail(userDoc.data().email || "Unknown");
        }
      } catch (error) {
        console.error("Error fetching user email:", error);
      }
    };

    fetchUserEmail();

    // Fetch chat messages if in chat mode
    if (mode === "chat") {
      const messagesRef = collection(firestore, "chat", userId, "messages");
      const unsubscribe = onSnapshot(messagesRef, (snapshot) => {
        const fetchedMessages = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          timestamp: doc.data().timestamp?.toDate(),
        }));

        fetchedMessages.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(
          fetchedMessages.map((msg) => ({
            ...msg,
            timestamp: msg.timestamp.toLocaleString(),
          }))
        );
      });

      return () => unsubscribe();
    }
  }, [userId, mode]);

  // Handle message send for chat mode
  const sendMessage = async () => {
    if (isLocked || input.trim() === "") return;

    try {
      const userDocRef = doc(firestore, "chat", userId);
      const messagesRef = collection(userDocRef, "messages");

      await setDoc(userDocRef, { userId }, { merge: true });

      const userMessage = {
        content: input,
        notified: true,
        read: true,
        readReceiver: false,
        timestamp: new Date(),
        type: "received",
      };
      await addDoc(messagesRef, userMessage);

      setInput("");
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  // Handle email link - opens Gmail compose with pre-filled email
  const openEmailCompose = (emailAddress = "institutionalsupport@bmessentia.com") => {
    if (isLocked) return;
    const email = emailAddress;
    const subject = encodeURIComponent("Support Request");
    const body = encodeURIComponent("");

    // Open Gmail compose in new tab
    window.open(
      `https://mail.google.com/mail/?view=cm&fs=1&to=${email}&su=${subject}&body=${body}`,
      "_blank"
    );
  };

  // Handle Enter key press
  const handleKeyPress = (e) => {
    if (e.key === "Enter" && mode === "chat" && !isLocked) {
      sendMessage();
    }
  };

  // Toggle between email and chat (allowed when locked so user can switch to email view)
  const toggleMode = () => {
    setMode(mode === "email" ? "chat" : "email");
    setInput("");
  };

  // Component for user message with tier badge
  const UserMessage = ({ msg }) => (
    <div className="helpAndSupportChatMessageUserBox">
      <div className="helpAndSupportTeamMessageChatImg" style={{ position: 'relative' }}>
        <img 
          src={user} 
          alt="" 
          style={userProfileStyle}
        />
        {userShowBadge && userProfileBadge && (
          <img
            src={userProfileBadge.src}
            alt={userProfileBadge.alt}
            style={{
              position: "absolute",
              bottom: "7px",
              right: "-5px",
              width: "20px",
              height: "20px",
              ...(userYearly ? { transform: "rotate(-20deg)" } : {}),
            }}
          />
        )}
      </div>
      <div className="helpAndSupportTeamMessageChatMessage">
        {msg.content}
      </div>
    </div>
  );

  // Component for team message (no tier badge)
  const TeamMessage = ({ msg }) => (
    <div className="helpAndSupportChatMessageTeamBox">
      <div className="helpAndSupportTeamMessageChatImg">
        <img src={teamImg} alt="" />
      </div>
      <div className="helpAndSupportTeamMessageChatMessage">
        {msg.content}
      </div>
    </div>
  );

  return (
    <div className={`helpAndSupportBox ${isLocked ? "helpAndSupportBoxLocked" : ""}`}>
      <div className="helpAndSupportHeader">
        <img src={logo} alt="Logo" className="helpAndSupportLogo" />
        <h2>{mode === "email" ? "Contact Us" : "Chat with Our Team"}</h2>
      </div>
      {mode === "email" ? (
        <div className="helpAndSupportEmailBox">
          <div className="helpAndSupportEmailContent">
            <h3 className="emailSectionHeading">
              We're here to connect with the next generation of biomedical
              engineering Masters.
            </h3>
            <p className="emailSectionText">
              Whether you're a student exploring your path, a university looking
              to collaborate, or an industry professional ready to build the
              future with us — we'd love to hear from you.
            </p>

            <h3 className="emailSectionHeading emailDirectHeading">
              Email us directly:{" "}
              <span
                className={`emailAddress ${isLocked ? "helpAndSupportDisabled" : ""}`}
                onClick={() =>
                  openEmailCompose("institutionalsupport@bmessentia.com")
                }
              >
                institutionalsupport@bmessentia.com
              </span>
            </h3>
            <p className="emailSectionText">
              Prefer another channel? You can also reach{" "}
              <span
                className={`emailAddress ${isLocked ? "helpAndSupportDisabled" : ""}`}
                onClick={() =>
                  openEmailCompose("specialistnetworksupport@bmessentia.com")
                }
              >
                specialistnetworksupport@bmessentia.com
              </span>
              {". "}
              <span
                className={`emailAddress ${isLocked ? "helpAndSupportDisabled" : ""}`}
                onClick={() => openEmailCompose("team@bmessentia.net")}
              >
                team@bmessentia.net
              </span>{" "}
              remains listed for brand mail (mailbox must be active on DNS).
            </p>
            <p className="emailSectionText">
              Our team responds personally to every message within 1–2 business
              days.
            </p>

            <p className="emailSectionFooter">
              At BMEssentia, every conversation matters — because every idea can
              evolve into something extraordinary.
            </p>

            <button type="button" className="emailComposeButton" onClick={openEmailCompose} disabled={isLocked}>
              Compose Email
            </button>
          </div>
        </div>
      ) : (
        <div className="helpAndSupportChatBox">
          {messages.map((msg) => (
            msg.type === "received" ? (
              <UserMessage key={msg.id} msg={msg} />
            ) : (
              <TeamMessage key={msg.id} msg={msg} />
            )
          ))}
        </div>
      )}
      {mode === "chat" && (
        <div className="helpAndSupportChatInput">
          <input
            type="text"
            placeholder="Type message..."
            value={input}
            onChange={(e) => !isLocked && setInput(e.target.value)}
            onKeyDown={handleKeyPress}
            disabled={isLocked}
          />
          <button type="button" onClick={sendMessage} disabled={isLocked}>
            <img src={sendIcon} alt="Send" />
          </button>
        </div>
      )}
      <div className="helpAndSupportToggle">
        <button type="button" onClick={toggleMode}>
          {mode === "email" ? "Switch to Chat with Team" : "Switch to Email"}
        </button>
      </div>
    </div>
  );
}