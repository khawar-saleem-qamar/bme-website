import "./Chat.css";
import NavBar from "../../Components/Navbar/navbar";
import { gsap } from "gsap";
import { useRef, useEffect, useState, useCallback } from "react";
import NavBarImg from "../../Components/Navbar/navbarImg";
import Footer from "../../Components/footer/footer";
import LeftSideBar from "../../Components/Chat/LeftSideBar";
import MainChat from "../../Components/Chat/MainChat";
import { doc, onSnapshot, updateDoc, arrayUnion, getDoc } from "firebase/firestore";
import { firestore, auth } from "../../firebase";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import BrandLoader from "../../Components/BrandLoader/BrandLoader";
import "../../Components/home/HeadCompHome/homeHead.css";

/** Same breakpoint as Chat.css mobile panes (threads vs chat). */
const MOBILE_CHAT_MQ = "(max-width: 768px)";
const MOBILE_CHAT_VIEW_KEY = "bme_mobile_chat_view";

function isMobileChatViewport() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(MOBILE_CHAT_MQ).matches;
}

function readMobileChatViewId() {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(MOBILE_CHAT_VIEW_KEY);
  } catch {
    return null;
  }
}

function writeMobileChatViewId(conversationId) {
  if (typeof window === "undefined") return;
  try {
    if (conversationId) {
      sessionStorage.setItem(MOBILE_CHAT_VIEW_KEY, conversationId);
    } else {
      sessionStorage.removeItem(MOBILE_CHAT_VIEW_KEY);
    }
  } catch {
    /* ignore quota / private mode */
  }
}

const Chat = () => {
  const navbarRef = useRef(null);
  const sidebarRef = useRef(null);
  const mainChatRef = useRef(null);
  const didAutoOpenRef = useRef(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileChat, setIsMobileChat] = useState(() => isMobileChatViewport());
  /** Mobile-only pane: threads vs chat (desktop still uses activeChat). */
  const [mobilePane, setMobilePane] = useState(() => {
    if (!isMobileChatViewport()) return "threads";
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("list") === "true") return "threads";
    }
    const id = typeof window !== "undefined"
      ? window.location.pathname.match(/\/chat\/([^/]+)/)?.[1]
      : null;
    return id && readMobileChatViewId() === id ? "chat" : "threads";
  });
  const [activeChat, setActiveChat] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [isFreeTrial, setIsFreeTrial] = useState(false);
  const [loading, setLoading] = useState(true);
  const [startingInstituteChat, setStartingInstituteChat] = useState(false);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const { conversationId: idFromParams } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const studentChatOnly = searchParams.get("studentChat") === "true";
  const showThreadListOnly = searchParams.get("list") === "true";
  const isStudent = typeof window !== "undefined" && localStorage.getItem("isStudent") === "true";
  const instituteId = typeof window !== "undefined" ? localStorage.getItem("instituteId") : null;

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Track mobile vs desktop for chat pane behaviour (desktop logic stays unchanged)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia(MOBILE_CHAT_MQ);
    const sync = () => setIsMobileChat(mq.matches);
    sync();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  // Handle scroll for navbar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Listen for real-time changes to user subscription plan
  useEffect(() => {
    let unsubscribe = () => {}; // Initialize unsubscribe function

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

        // Set up real-time listener with onSnapshot
        unsubscribe = onSnapshot(
          userDocRef,
          (doc) => {
            if (doc.exists()) {
              const userData = doc.data();
              const subscriptionPlan = userData.subscriptionPlan;
              // Check if subscriptionPlan exists and plan is "free_trial"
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

    // Cleanup listener on unmount
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // ── Mobile: threads by default; chat only after explicit thread tap ──
    if (isMobileChat) {
      didAutoOpenRef.current = true;

      if (showThreadListOnly || !idFromParams) {
        writeMobileChatViewId(null);
        setMobilePane("threads");
        setSelectedConversationId(null);
        setActiveChat(false);
        return;
      }

      const storedViewId = readMobileChatViewId();
      if (storedViewId === idFromParams) {
        setMobilePane("chat");
        setSelectedConversationId(idFromParams);
        setActiveChat(true);
        return;
      }

      setMobilePane("threads");
      setSelectedConversationId(null);
      setActiveChat(false);
      return;
    }

    // ── Desktop: original behaviour (unchanged) ──
    if (idFromParams) {
      setSelectedConversationId(idFromParams);
      setActiveChat(true);
      didAutoOpenRef.current = false;
      return;
    }

    // Explicit thread list mode (e.g. after Back) — do not auto-open
    if (showThreadListOnly) {
      setSelectedConversationId(null);
      setActiveChat(false);
      didAutoOpenRef.current = false;
      return;
    }

    // Ready for auto-open of most recent chat when conversations load
    didAutoOpenRef.current = false;
  }, [idFromParams, showThreadListOnly, isMobileChat]);

  const isChatPaneVisible = isMobileChat ? mobilePane === "chat" : activeChat;

  const handleConversationsReady = useCallback(
    (conversationsList) => {
      // Mobile: never auto-open a chat — always start on threads
      if (isMobileChatViewport() || isMobileChat) return;

      if (idFromParams || showThreadListOnly || didAutoOpenRef.current) return;
      if (!Array.isArray(conversationsList) || conversationsList.length === 0) {
        setSelectedConversationId(null);
        setActiveChat(false);
        return;
      }

      const mostRecentId = conversationsList[0]?.id;
      if (!mostRecentId) return;

      didAutoOpenRef.current = true;
      const querySuffix = studentChatOnly ? "?studentChat=true" : "";
      navigate(`/chat/${mostRecentId}${querySuffix}`, { replace: true });
    },
    [idFromParams, showThreadListOnly, studentChatOnly, navigate, isMobileChat]
  );

  const handleConversationSelect = (conversationId) => {
    if (!conversationId) return;

    if (isMobileChatViewport() || isMobileChat) {
      writeMobileChatViewId(conversationId);
      setMobilePane("chat");
    }

    setSelectedConversationId(conversationId);
    setActiveChat(true);
    const querySuffix = studentChatOnly ? "?studentChat=true" : "";
    navigate(`/chat/${conversationId}${querySuffix}`);
  };

  const handleBack = () => {
    writeMobileChatViewId(null);
    setMobilePane("threads");
    setActiveChat(false);
    setSelectedConversationId(null);

    const params = new URLSearchParams();
    if (studentChatOnly) params.set("studentChat", "true");
    params.set("list", "true");
    navigate(`/chat?${params.toString()}`, { replace: true });
  };

  const currentUserUid = typeof window !== "undefined" ? localStorage.getItem("uid") : null;

  const handleChatWithInstitute = async () => {
    if (!isStudent || !instituteId || !currentUserUid) return;
    setStartingInstituteChat(true);
    try {
      const userRef = doc(firestore, "users", currentUserUid);
      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};
      const studentChatPartners = userData.studentChatPartners || [];
      if (studentChatPartners.includes(instituteId)) {
        writeMobileChatViewId(instituteId);
        if (isMobileChatViewport()) setMobilePane("chat");
        navigate(`/chat/${instituteId}?studentChat=true`);
        return;
      }
      await updateDoc(userRef, {
        conversations: arrayUnion(instituteId),
        studentChatPartners: arrayUnion(instituteId),
        [`conversationMeta.${instituteId}.isStudentChat`]: true,
      });
      const instituteRef = doc(firestore, "users", instituteId);
      await updateDoc(instituteRef, {
        conversations: arrayUnion(currentUserUid),
        studentChatPartners: arrayUnion(currentUserUid),
        [`conversationMeta.${currentUserUid}.isStudentChat`]: true,
      });
      writeMobileChatViewId(instituteId);
      if (isMobileChatViewport()) setMobilePane("chat");
      navigate(`/chat/${instituteId}?studentChat=true`);
    } catch (err) {
      console.error("Error starting chat with institute:", err);
    } finally {
      setStartingInstituteChat(false);
    }
  };

  if (loading) {
    return <BrandLoader label="Loading chat" />;
  }

  return (
    <>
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

      <div className="homeHeadMain">
        <div className="homeHead">
          <p className="home_head_beamer">
            {studentChatOnly ? "Student Chat" : "My Conversations"}
            <span>.</span>
          </p>
        </div>
      </div>

      <div className="main">
        {isStudent && (
          <div className="chat-with-institute-wrap">
            <button
              type="button"
              className="chat-with-institute-btn"
              onClick={handleChatWithInstitute}
              disabled={startingInstituteChat || !instituteId}
            >
              {startingInstituteChat ? (
                <span className="chat-with-institute-btn__spinner" />
              ) : null}
              <span className="chat-with-institute-btn__label">
                {startingInstituteChat ? "Opening…" : "Chat with Institute"}
              </span>
            </button>
          </div>
        )}
        <div className="chats">
          <div className="chat-section">
            <aside
              className={`left-sidebar ${isChatPaneVisible ? "hide-sidebar" : ""}`}
              ref={sidebarRef}
            >
              <LeftSideBar
                onSelect={() => {
                  if (isMobileChat) setMobilePane("chat");
                  setActiveChat(true);
                }}
                onConversationSelect={handleConversationSelect}
                onConversationClick={handleConversationSelect}
                initialConversationId={isMobileChat ? null : idFromParams}
                studentChatOnly={studentChatOnly}
                onConversationsReady={handleConversationsReady}
                onThreadsLoadingChange={setThreadsLoading}
              />
            </aside>

            <main
              className={`main-chat ${isChatPaneVisible ? "show-chat" : ""}`}
              ref={mainChatRef}
            >
              {isMobileChat && isChatPaneVisible && (
                <button
                  type="button"
                  className="chat-mobile-threads-back"
                  onClick={handleBack}
                  aria-label="Back to chat threads"
                >
                  ←
                </button>
              )}
              <MainChat
                onBack={isMobileChat ? undefined : handleBack}
                conversationId={selectedConversationId}
                forceMessageShimmer={threadsLoading}
              />
            </main>
          </div>
        </div>
      </div>

      <NewHomeFooter />
    </>
  );
};

export default Chat;
