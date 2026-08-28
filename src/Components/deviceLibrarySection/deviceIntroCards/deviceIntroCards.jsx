import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import "./deviceIntroCards.css";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { firestore } from "../../../firebase";
import { useApprovedInstitutional } from "../../../hooks/useApprovedInstitutional";
import { isInTasteMode, TASTE_CONFIG, isTasteDeviceTopicFree } from "../../../utils/tasteSystem";
import { getDeviceContentProgress } from "../../../utils/deviceCompletion";
import { TasteLockBadge } from "../../TasteLock/TasteLockBadge";
import "../../TasteLock/tasteLock.css";
import overView from "../../../assets/overview.svg";
import operations from "../../../assets/operations.svg";
import importance from "../../../assets/importance.svg";
import features from "../../../assets/features.svg";
import applications from "../../../assets/applications.svg";
import safety from "../../../assets/safety.svg";
import advancements from "../../../assets/advancements.svg";
import research from "../../../assets/research.svg";
import logistics from "../../../assets/logistics.svg";
import alternatives from "../../../assets/alternatives.svg";
import ethical from "../../../assets/ethical.svg";
import phys from "../../../assets/physiology.svg";
import physics from "../../../assets/physics.png";
import LoaderMain from "../../../customComponents/loader/loader";

export default function DeviceIntroCards() {
  const cardsRef = useRef([]);
  const navigate = useNavigate();
  const { deviceId } = useParams();
  const location = useLocation();
  const userId = localStorage.getItem("uid");
  const { isApprovedInstitutional } = useApprovedInstitutional();
  const tasteMode =
    new URLSearchParams(location.search).get("taste") === "device" ||
    isInTasteMode("device");
  const tasteVisitedRef = useRef(new Set());
  const [progress, setProgress] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState("");
  const [design, setDesign] = useState("a"); // Default to "a" if design not found
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const [readTopics, setReadTopics] = useState([]);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [progressRefreshKey, setProgressRefreshKey] = useState(0);

  const cardsData = [
    { id: 1, title: "Overview", icon: overView, topic: "overview" },
    { id: 2, title: "Operations", icon: operations, topic: "operations" },
    { id: 3, title: "Importance", icon: importance, topic: "importance" },
    { id: 4, title: "Physics", icon: physics, topic: "physics" },
    { id: 5, title: "Features", icon: features, topic: "features" },
    { id: 6, title: "Applications", icon: applications, topic: "applications" },
    { id: 7, title: "Physiology", icon: phys, topic: "physiology" },
    { id: 8, title: "Safety", icon: safety, topic: "safety" },
    { id: 9, title: "Advancements", icon: advancements, topic: "advancements" },
    { id: 10, title: "In Research", icon: research, topic: "research" },
    { id: 11, title: "Logistics", icon: logistics, topic: "logistics" },
    { id: 12, title: "Alternatives", icon: alternatives, topic: "alternative" },
    { id: 13, title: "Ethical", icon: ethical, topic: "ethical" },
  ];

  // Log deviceId and location for debugging
  useEffect(() => {
    console.log("DeviceIntroCards rendered with deviceId:", deviceId, "Location:", location.pathname);
  }, [deviceId, location.pathname]);

  // Browser back/forward: force a progress re-fetch (pathname may already match)
  useEffect(() => {
    const handlePopState = () => {
      setProgressRefreshKey((key) => key + 1);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Fetch progress and design when device/user changes, on return to intro, or after popstate
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setReadTopics([]); // Clear previous topics
      setProgress(null); // Clear previous progress
      setDesign("a"); // Reset design
      try {
        if (deviceId) {
          const deviceDocRef = doc(firestore, "products", deviceId);
          const deviceDoc = await getDoc(deviceDocRef);
          if (deviceDoc.exists()) {
            const deviceData = deviceDoc.data();
            setDesign(deviceData.design || "a");

            if (userId) {
              const topicsRead = deviceData.topicsRead || [];
              const userTopicsRead = topicsRead.filter(
                (item) => item.userId === userId
              );
              setReadTopics(userTopicsRead);
              const contentProgress = getDeviceContentProgress(
                topicsRead,
                userId,
              );
              const progressPercentage = contentProgress.percent;

              // Show progress ring only after at least one required section is completed.
              if (contentProgress.completed > 0) {
                setProgress({ percentage: progressPercentage });
              } else {
                setProgress(null);
              }
            }
          }
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [deviceId, userId, location.pathname, progressRefreshKey]);

  // GSAP animation
  useEffect(() => {
    gsap.fromTo(
      cardsRef.current,
      { opacity: 0, y: 50 },
      { opacity: 1, y: 0, duration: 1, stagger: 0.1, ease: "power3.out" }
    );
  }, []);

  const handleMouseEnter = (index) => {
    gsap.to(cardsRef.current[index], {
      scale: 1.1,
      boxShadow: "0px 0px 10px 8px rgba(68, 96, 255, 1)",
      duration: 0.2,
      ease: "power2.out",
    });
  };

  const handleMouseLeave = (index) => {
    gsap.to(cardsRef.current[index], {
      scale: 1,
      boxShadow: "0px 0px 4px 6px rgba(68, 96, 255, 1)",
      duration: 0.2,
      ease: "power2.out",
    });
  };

  const handleTopicClick = async (topic) => {
    const topicKey = String(topic || "").toLowerCase();

    // Taste B: Importance, Operations, Applications only
    if (!userId && tasteMode) {
      if (!isTasteDeviceTopicFree(topicKey)) {
        window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
        return;
      }
      navigate(
        `/device-details/${design}/${deviceId}/${topic}/device?taste=device`,
      );
      if (!tasteVisitedRef.current.has(topicKey)) {
        tasteVisitedRef.current.add(topicKey);
        // Section enter does not count — dialog after 3 images + scroll
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent("bme-taste-unit", {
              detail: {
                depth: `device_${topicKey}`,
                count: false,
              },
            }),
          );
        }, 600);
      }
      return;
    }

    if (!userId) {
      setDialogType("login");
      setShowDialog(true);
      return;
    }

    setIsLoading(true);
    try {
      const userDocRef = doc(firestore, "users", userId);
      const userDoc = await getDoc(userDocRef);
      let hasActiveSubscription = false;

      if (userDoc.exists()) {
        const userData = userDoc.data();
        const subscriptionPlan = userData.subscriptionPlan;
        if (subscriptionPlan && subscriptionPlan.status === "active") {
          hasActiveSubscription = true;
        }
      }
      if (isApprovedInstitutional) {
        hasActiveSubscription = true;
      }

      if (!hasActiveSubscription) {
        setDialogType("paidCourse");
        setShowDialog(true);
        setIsLoading(false);
        return;
      }

      const deviceDocRef = doc(firestore, "products", deviceId);
      const deviceDoc = await getDoc(deviceDocRef);
      const deviceData = deviceDoc.data();
      const topicsRead = deviceData.topicsRead || [];

      const userTopicsRead = topicsRead.filter(
        (item) => item.userId === userId
      );
      const allTopics = cardsData.map((card) => card.topic);
      const hasReadAllTopics = allTopics.every((topic) =>
        userTopicsRead.some((item) => item.topic === topic)
      );

      console.log("Navigating to topic:", topic);
      navigate(`/device-details/${design}/${deviceId}/${topic}/device`);
    } catch (error) {
      console.error("Error in handleTopicClick:", error);
      navigate(`/device-details/${design}/${deviceId}/${topic}/device`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartOrContinueClick = async () => {
    setIsLoading(true);
    try {
      if (!userId && tasteMode) {
        const entry = TASTE_CONFIG.device.entrySection || "importance";
        navigate(
          `/device-details/${design}/${deviceId}/${entry}/device?taste=device&openImage=1`,
        );
        window.dispatchEvent(
          new CustomEvent("bme-taste-unit", {
            detail: { depth: `device_${entry}`, count: false },
          }),
        );
        setIsLoading(false);
        return;
      }

      if (!userId) {
        setDialogType("login");
        setShowDialog(true);
        setIsLoading(false);
        return;
      }

      const userDocRef = doc(firestore, "users", userId);
      const userDoc = await getDoc(userDocRef);
      let hasActiveSubscription = false;

      if (userDoc.exists()) {
        const userData = userDoc.data();
        const subscriptionPlan = userData.subscriptionPlan;
        if (subscriptionPlan && subscriptionPlan.status === "active") {
          hasActiveSubscription = true;
        }
      }
      if (isApprovedInstitutional) {
        hasActiveSubscription = true;
      }

      if (!hasActiveSubscription) {
        setDialogType("paidCourse");
        setShowDialog(true);
        setIsLoading(false);
        return;
      }

      const deviceDocRef = doc(firestore, "products", deviceId);
      const deviceDoc = await getDoc(deviceDocRef);
      const deviceData = deviceDoc.data();
      const topicsRead = deviceData.topicsRead || [];
      const userTopicsRead = topicsRead.filter(
        (item) => item.userId === userId
      );
      const readTopics = userTopicsRead.map((item) => item.topic);

      const firstUnreadTopic = cardsData.find(
        (card) => !readTopics.includes(card.topic)
      );

      const targetTopic = firstUnreadTopic ? firstUnreadTopic.topic : "overview";
      console.log("Navigating to start/continue topic:", targetTopic);
      navigate(`/device-details/${design}/${deviceId}/${targetTopic}/device`);
    } catch (error) {
      console.error("Error finding unread topic:", error);
      navigate(`/device-details/${design}/${deviceId}/overview/device`);
    } finally {
      setIsLoading(false);
    }
  };

  const closeDialog = () => {
    setShowDialog(false);
    setDialogType("");
  };

  const handleLoginNavigate = () => {
    navigate(tasteMode ? "/signup?from=taste&tasteType=device" : "/taste");
    setShowDialog(false);
    setDialogType("");
  };

  const handleSubscribeNavigate = () => {
    navigate("/userDashboard/my-subscriptions");
    setShowDialog(false);
    setDialogType("");
  };

  const handleProgressClick = () => {
    setDialogType("progress");
    setShowDialog(true);
  };

  const handleQuit = async () => {
    if (!userId) {
      setShowDialog(false);
      setDialogType("");
      navigate("/device-library");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userId);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        await updateDoc(userDocRef, {
          activeDevices: arrayRemove(deviceId),
        });
      }
      setProgress(null);
      setReadTopics([]);
      navigate("/device-library");
    } catch (error) {
      console.error("Error quitting device:", error);
    } finally {
      setShowDialog(false);
      setDialogType("");
    }
  };

  const handleResume = async () => {
    if (!userId) {
      setShowDialog(false);
      setDialogType("");
      navigate(`/device-introduction/${deviceId}`);
      return;
    }

    setResumeLoading(true);
    try {
      // Read per-topic scroll progress from localStorage (fake progress detection)
      const topicProgress = {};
      cardsData.forEach((card) => {
        try {
          const key = `deviceScroll_${deviceId}_${card.topic}`;
          const raw = window.localStorage.getItem(key);
          const value = raw != null ? Number(raw) : 0;
          if (!Number.isNaN(value)) {
            topicProgress[card.topic] = value;
          }
        } catch (e) {
          console.error("Error reading device scroll progress:", e);
        }
      });

      // Fetch Firestore topicsRead to know which topics are completed
      const deviceDocRef = doc(firestore, "products", deviceId);
      const deviceDoc = await getDoc(deviceDocRef);
      const deviceData = deviceDoc.exists() ? deviceDoc.data() : null;
      const topicsRead = deviceData?.topicsRead || [];
      const userTopicsRead = topicsRead
        .filter((item) => item.userId === userId)
        .map((item) => item.topic);

      // 1) Prefer the topic with the highest partial scroll (between 1% and 99%)
      let bestTopic = null;
      let bestValue = -1;
      cardsData.forEach((card) => {
        const p = topicProgress[card.topic] ?? 0;
        if (p > 0 && p < 100 && p > bestValue) {
          bestValue = p;
          bestTopic = card.topic;
        }
      });

      // 2) If no partial scroll, choose the first unread topic
      if (!bestTopic) {
        const firstUnread = cardsData.find(
          (card) => !userTopicsRead.includes(card.topic)
        );
        if (firstUnread) {
          bestTopic = firstUnread.topic;
          bestValue = topicProgress[bestTopic] ?? 0;
        }
      }

      // 3) If everything is read or there is still no topic, fall back to the last topic
      if (!bestTopic && cardsData.length > 0) {
        bestTopic = cardsData[cardsData.length - 1].topic;
        bestValue = topicProgress[bestTopic] ?? 0;
      }

      // Navigate with scroll state so the detail page can restore scroll position
      navigate(`/device-details/${design}/${deviceId}/${bestTopic}/device`, {
        state: {
          resumeScrollDevice: true,
          scrollProgressDevice: bestValue || 0,
        },
      });
    } catch (error) {
      console.error("Error finding device topic to resume:", error);
      navigate(`/device-details/${design}/${deviceId}/overview/device`);
    } finally {
      setResumeLoading(false);
      setShowDialog(false);
      setDialogType("");
    }
  };

  return (
    <div className="deviceIntroCardsMain">
      {isLoading && <LoaderMain />}
      <div className="deviceIntroCards">
        {cardsData.map((card, index) => {
          const locked = tasteMode && !isTasteDeviceTopicFree(card.topic);
          return (
          <div
            key={card.id}
            className={`deviceIntroPointsCards ${card.id % 2 === 0 ? "specialCard" : ""} ${locked ? "taste-locked" : ""}`}
            ref={(el) => (cardsRef.current[index] = el)}
            onMouseEnter={() => !locked && handleMouseEnter(index)}
            onMouseLeave={() => !locked && handleMouseLeave(index)}
            onClick={() => handleTopicClick(card.topic)}
            style={{ cursor: locked ? "not-allowed" : "pointer" }}
          >
            {locked && <TasteLockBadge label="Locked for taste" />}
            {readTopics.some((item) => item.topic === card.topic) && (
              <div className="checkMark">
                <svg
                  height="30px"
                  width="30px"
                  version="1.1"
                  id="Layer_1"
                  xmlns="http://www.w3.org/2000/svg"
                  xmlnsXlink="http://www.w3.org/1999/xlink"
                  viewBox="0 0 512 512"
                >
                  <circle style={{ fill: "#32CD32" }} cx="256" cy="256" r="256" />
                  <polygon
                    style={{ fill: "#FFFFFF" }}
                    points="230.288,365.04 137.456,292.528 157.152,267.312 223.04,318.768 329.984,161.28 356.448,179.248"
                  />
                </svg>
              </div>
            )}
            <div className="deviceIntroCardNumb">
              <p>{card.id}</p>
            </div>
            <div className="deviceIntroCardIcon">
              <img className="skipopen" src={card.icon} alt={card.title} />
            </div>
            <div className="deviceIntroCardDesc">
              <p>{card.title}</p>
            </div>
          </div>
          );
        })}
      </div>
      <div className="courseIntroAboutStartButton">
        <button
          onClick={progress ? handleProgressClick : handleStartOrContinueClick}
          disabled={isLoading}
        >
          {isLoading ? (
            <div className="button-spinner"></div>
          ) : progress ? (
            <div
              className="circular-progress"
              style={{ "--progress": progress.percentage }}
            >
              <span className="progress-value">
                {progress.percentage}% Completed
              </span>
            </div>
          ) : (
            "Start"
          )}
        </button>
      </div>

      {showDialog && (
        <div className="customDialogOverlay" ref={overlayRef}>
          <div
            className="customDialog"
            ref={dialogRef}
            role="dialog"
            aria-labelledby="dialog-heading"
          >
            <button
              className="congratsCrossIcon"
              onClick={closeDialog}
              aria-label="Close dialog"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
              </svg>
            </button>
            {dialogType === "login" ? (
              <>
                <div className="congratsDilogHeading" id="dialog-heading">
                  <h2>Login Required</h2>
                </div>
                <div className="congratsDilogText">
                  <p>Please log in to access the device course topic.</p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={closeDialog} aria-label="Cancel">
                    Cancel
                  </button>
                  <button
                    onClick={handleLoginNavigate}
                    aria-label="Go to login"
                  >
                    Login
                  </button>
                </div>
              </>
            ) : dialogType === "paidCourse" ? (
              <>
                <div className="congratsDilogHeading" id="dialog-heading">
                  <h2>Subscription Required</h2>
                </div>
                <div className="congratsDilogText">
                  <p>
                    This is a premium device. Please subscribe to a paid plan to
                    access it.
                  </p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={closeDialog} aria-label="Cancel">
                    Cancel
                  </button>
                  <button
                    onClick={handleSubscribeNavigate}
                    aria-label="Subscribe"
                  >
                    Subscribe
                  </button>
                </div>
              </>
            ) : dialogType === "progress" ? (
              <>
                <div className="congratsDilogHeading" id="dialog-heading">
                  <h2>Device Progress</h2>
                </div>
                <div className="congratsDilogText">
                  {resumeLoading ? (
                    <div className="courseIntroResumeLoading">
                      <div className="courseIntroResumeLoadingSpinner" />
                      <p>Checking your previous progress...</p>
                      <p className="courseIntroResumeLoadingSubtext">
                        Taking you right where you left off
                      </p>
                    </div>
                  ) : (
                    <p>
                      {progress?.percentage > 0
                        ? `You are ${progress.percentage}% through this device.`
                        : "You have started this device."}
                    </p>
                  )}
                </div>
                {!resumeLoading && (
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={handleQuit} aria-label="Quit device">
                      Quit Device
                    </button>
                    <button
                      onClick={handleResume}
                      aria-label="Resume device"
                    >
                      Pick Up Where You Left Off
                    </button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}