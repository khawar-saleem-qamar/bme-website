import { useEffect, useState, useMemo, useRef } from "react";
import "./userDashboardSideBar.css";
import logo from "../../assets/MainLogo.png";
import logoHd from "../../assets/MainLogo.png";
import gift from "./gift.png"
import apple from "../../assets/appleStore.svg";
import playstore from "../../assets/playstore.svg";
import search from "../../assets/dashbaordSearch.svg";
import person from "../../assets/guest.png";
import notification from "../../assets/notification.svg";
import UserDashboard from "../userDashboard/userDashboard";
import HelpAndSupportComp from "../helpAndSupport/helpAndSupport";
import NoficationsComp from "../notifications/notifications";
import AboutUsDashboard from "../aboutUs/aboutUs";
import FeedBackDashbaord from "../feedBack/feedBack";
import SubscriptionDashboard from "../subscription/subscription";
import { useNavigate, useParams } from "react-router-dom";
import ResourcesDashboard from "../resources/resourcesDashboard";
import {
  doc,
  onSnapshot,
  collection,
  getDocs,
  query,
  limit,
  getDoc,
  setDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import { auth, firestore, functions } from "../../firebase";
import { httpsCallable } from "firebase/functions";
import { debounce } from "lodash";
import PrivacyPolicyDashboard from "../privacyPolicy/privacyPolicy";
import TermsConditionsDashboard from "../termsConditions/termsConditions";
import { gsap } from "gsap";
import Certificate from "../certificate/certificate";
import ProductTour from "../../customComponents/ProductTour/ProductTour";
import useUserTier from "../../hooks/useUserTier";
import {
  getTierStyle,
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
} from "../../hooks/tierUtils";
import { isInstituteUser } from "../../utils/isInstituteUser";
import {
  getMyStackRoutePlan,
  isArchitectYearlyPlan,
  isYearlySubscriptionPlan,
} from "../../utils/bulkAccessUtils";
import { useInstitutionalAccessOption } from "../../hooks/useInstitutionalAccessOption";
import { useLocation } from "react-router-dom";
import { useUserPrebuildStack } from "../../hooks/useUserPrebuildStack";
import { logoutToGuest } from "../../utils/sessionLogout";
import { FaGift, FaShareAlt } from "react-icons/fa";
import { useReferralSpin } from "../../context/ReferralSpinContext";
import { REFERRAL_INVITE_SHOWN_KEY } from "../../utils/referralSystem";

function norm(s) {
  return (s || "").trim();
}

/** Normalize for stack vs product name comparison (case, whitespace). */
function normalizeDeviceLabel(s) {
  return norm(s).toLowerCase().replace(/\s+/g, " ");
}

/** True if product name is listed on the stack's device list. */
function deviceNameInStack(stackData, productName) {
  if (!stackData) return true;
  const t = normalizeDeviceLabel(productName);
  if (!t) return false;
  return (stackData.devices || []).some(
    (d) => normalizeDeviceLabel(d) === t,
  );
}

// Utility to strip HTML tags for text search
const stripHTML = (html) => {
  if (!html) return "";
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent || div.innerText || "";
};

// Utility to get a snippet of matched content
const getSnippet = (text, query, maxLength = 100) => {
  if (!text || !query) return "";
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index === -1) {
    return text.slice(0, maxLength) + (text.length > maxLength ? "..." : "");
  }
  const start = Math.max(0, index - 20);
  const end = Math.min(text.length, index + query.length + 20);
  return (
    (start > 0 ? "..." : "") +
    text.slice(start, end) +
    (end < text.length ? "..." : "")
  );
};

const SubscriptionPage = () => <SubscriptionDashboard />;

// Utility to format Firestore timestamp to readable date
const formatDate = (timestamp) => {
  if (!timestamp) return "N/A";
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// Utility to format plan name
const formatPlanName = (plan) => {
  const key =
    typeof plan === "string"
      ? plan
      : plan && typeof plan === "object"
        ? plan.plan || plan.status || ""
        : "";
  if (!key) return "Free account";
  switch (key) {
    case "free_trial":
      return "Free Trial";
    case "premium_tier_1":
      return "Premium Tier 1";
    case "premium_tier_2":
      return "Premium Tier 2";
    case "premium_tier_3":
      return "Premium Tier 3";
    default:
      return String(key).replace(/_/g, " ");
  }
};

const getAccountStatusLabel = (subscription) => {
  const key =
    typeof subscription === "string"
      ? subscription
      : subscription?.plan || "";
  const rawExpiry = subscription?.expiryDate;
  let daysLeft = null;
  if (rawExpiry) {
    const end = rawExpiry.toDate ? rawExpiry.toDate() : new Date(rawExpiry);
    if (!Number.isNaN(end.getTime())) {
      daysLeft = Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86400000));
    }
  }
  if (!key || key === "free_trial") {
    return daysLeft != null
      ? `On free trial · ${daysLeft} days left`
      : "On free trial";
  }
  const name = formatPlanName(subscription);
  return daysLeft != null ? `${name} · ${daysLeft} days left` : name;
};

const DashHamburger = () => (
  <span className="dashHamburger" aria-hidden>
    <span />
    <span />
    <span />
  </span>
);

export default function UserDashBoardSideBar() {
  const { currentTier, isVerified, isLoading, hasYearlySubscription, swordBadgeSrc } = useUserTier();
  const {
    accessOption,
    prebuiltOption,
    userStackChosen,
    isInstitutionalUser,
    loading: accessLoading,
  } = useInstitutionalAccessOption();
  const location = useLocation();
  const currentYear = new Date().getFullYear();
  const { stackData, stackId, loading: stackLoading } = useUserPrebuildStack();
  const referralSpin = useReferralSpin();
  const referralSpinsAvailable = referralSpin?.spinsAvailable || 0;

  useEffect(() => {
    const uid = localStorage.getItem("uid");
    const isStudent = localStorage.getItem("isStudent") === "true";
    if (!uid || isStudent) return;
    if (!referralSpin?.openReferralInvite) return;

    const path = location.pathname.toLowerCase();
    const onUserDashboard =
      path === "/userdashboard" || path.startsWith("/userdashboard/");
    if (!onUserDashboard) return;

    const shownKey = `${REFERRAL_INVITE_SHOWN_KEY}_${uid}`;
    if (localStorage.getItem(shownKey) === "true") return;

    localStorage.setItem(shownKey, "true");
    referralSpin.openReferralInvite();
  }, [location.pathname, referralSpin?.openReferralInvite]);

  // Get tier-specific styles
  const tierStyle = getTierStyle(currentTier);
  const profileImageStyle = getProfileImageStyle(currentTier);

  // Get the main badge to show (tier badge or shield); yearly subscription has priority
  const mainBadge = getMainProfileBadge(currentTier, isVerified);
  const [subscription, setSubscription] = useState(null);

  // If we have a badge, get its style with optional custom style
  const badgeStyle = mainBadge ? getBadgeStyle(mainBadge.isTierBadge) : null;
  const showBadge = hasYearlySubscription || (mainBadge && badgeStyle);
  const profileBadge = hasYearlySubscription ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;
  const navigate = useNavigate();
  const { name } = useParams();
  const tabs = [
    { name: "Dashboard", component: <UserDashboard /> },
    { name: "Help & Support", component: <HelpAndSupportComp /> },
    { name: "Notifications", component: <NoficationsComp /> },
    { name: "Privacy Policy", component: <PrivacyPolicyDashboard /> },
    { name: "Terms & Conditions", component: <TermsConditionsDashboard /> },
    { name: "About Us", component: <AboutUsDashboard /> },
    {
      name: "My Certificates",
      component: <Certificate />,
    },
    { name: "Images section", component: <ResourcesDashboard /> },
    { name: "Feedback", component: <FeedBackDashbaord /> },
  ];

  const getMyStackPath = () => {
    if (
      isYearlySubscriptionPlan(subscription) ||
      isArchitectYearlyPlan(subscription)
    ) {
      return "/bme-stack-interface";
    }
    const plan = getMyStackRoutePlan(subscription);
    if (!plan) return "/mystack/1";
    if (plan === "monthly") return "/mystack/1";
    if (plan === "3_months" || plan === "quarterly") return "/mystack/2";
    return "/mystack/1";
  };

  const sections = useMemo(() => {
    const full = [
      { name: "My Tutoring Hub", path: "/my-tutoring-hub" },
      { name: "My Stack page", path: getMyStackPath() },
      { name: "Course page", path: "/courses" },
      { name: "Device Library", path: "/device-library" },
      { name: "Quiz Gallery", path: "/quiz-gallery" },
      { name: "Community Tab", path: "/community" },
      { name: "BMEssentials", path: "/bmessentials-series" },
      { name: "BMEssence", path: "/bmessence-series" },
      { name: "My Conversations", path: "/chat" },
      { name: "My subscriptions", path: "/my-sub" },
    ];
    // Show all sidebar options for institutional students (admin-assigned roles).
    // Locking is done per-page on content; we do not hide or restrict navigation.
    return full;
  }, [subscription]);

  const [isOpen5, setIsOpen5] = useState(false);
  const [isOpen6, setIsOpen6] = useState(false);
  const [activeTab, setActiveTab] = useState("");
  const [showSubscription, setShowSubscription] = useState(false);
  const [isInvalidPage, setIsInvalidPage] = useState(false);
  const [profileImage, setProfileImage] = useState("");
  const [userName, setUserName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [chatGPTResponse, setChatGPTResponse] = useState("");
  const [chatGPTError, setChatGPTError] = useState(null);
  const [expandedSnippets, setExpandedSnippets] = useState({});
  const userId = localStorage.getItem("uid");
  const [randomProduct, setRandomProduct] = useState("");

  const isDeviceOfDayLocked = useMemo(() => {
    if (hasYearlySubscription) return false;
    if (stackLoading || !stackId || !stackData) return false;
    if (
      !randomProduct ||
      typeof randomProduct !== "object"
    ) {
      return false;
    }
    const label =
      randomProduct.productName || randomProduct.name || "";
    if (!norm(label)) return false;
    return !deviceNameInStack(stackData, label);
  }, [hasYearlySubscription, stackLoading, stackId, stackData, randomProduct]);

  const [isRestoring, setIsRestoring] = useState(true);
  const [isSubscriptionLoading, setIsSubscriptionLoading] = useState(true);
  const [showTour, setShowTour] = useState(false);
  const hasAwardedSearchPoints = useRef(false);

  const searchCache = useMemo(() => new Map(), []);

  const deviceTopics = [
    { id: 1, title: "Overview", topic: "overview" },
    { id: 2, title: "Operations", topic: "operations" },
    { id: 3, title: "Importance", topic: "importance" },
    { id: 4, title: "Physics", topic: "physics" },
    { id: 5, title: "Features", topic: "features" },
    { id: 6, title: "Applications", topic: "applications" },
    { id: 7, title: "Physiology", topic: "physiology" },
    { id: 8, title: "Safety", topic: "safety" },
    { id: 9, title: "Advancements", topic: "advancements" },
    { id: 10, title: "In Research", topic: "research" },
    { id: 11, title: "Logistics", topic: "logistics" },
    { id: 12, title: "Alternatives", topic: "alternative" },
    { id: 13, title: "Ethical", topic: "ethical" },
  ];

  const tourSteps = [
    {
      selector: ".userDashboardSideBarRightSearch",
      title: "Search Bar",
      description:
        "Your BME dedicated AI search bar, get instant answers on devices, concepts, specific topics and more",
      position: "bottom",
    },
    {
      selector: ".userDashboardSideBarLeft button:nth-child(3)",
      title: "Help & Support",
      description: "Get assistance and technical support",
      position: "right",
    },
    {
      selector: ".userDashboardSideBarLeft button:nth-child(4)",
      title: "Notifications",
      description: "View updates and important announcements",
      position: "right",
    },
    {
      selector: ".userDashboardSideBarLeft button:nth-child(5)",
      title: "Privacy Policy",
      description: "Review our data protection policies",
      position: "right",
    },
    {
      selector: ".userDashboardSideBarLeft button:nth-child(6)",
      title: "Terms & Conditions",
      description: "Review our terms of service and usage conditions",
      position: "right",
    },
    {
      selector: ".userDashboardSideBarLeft button:nth-child(7)",
      title: "About Us",
      description: "Learn about BMEssentia’s mission",
      position: "right",
    },
    {
      selector: ".userDashboardSideBarLeft button:nth-child(8)",
      title: "My Certificates",
      description: "Access your earned certificates and credentials",
      position: "right",
    },
    {
      selector: ".userDashboardSideBarLeft button:nth-child(9)",
      title: "Images Section",
      description:
        "Browse your gallery of saved images accumulated throughout your learning journey",
      position: "right",
    },
    {
      selector: ".userDashboardSideBarLeft button:nth-child(10)",
      title: "Feedback",
      description: "Share your experience and future suggestions",
      position: "right",
    },
    {
      selector: ".userDashboardProfileImg",
      title: `${userName} Profile`,
      description:
        "View your full BME portfolio, Access account settings, profile customization, and logout options",
      position: "bottom",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightDevice",
      title: `Device of the Day `,
      description:
        "Daily featured medical device with detailed specifications and learning materials. Explore to add to your study list.",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(1)",
      title: `Quick Access Panel (My Stack Page)`,
      description: "Jump into your learning stack and continue your journey",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(2)",
      title: `Quick Access Panel (Course Page)`,
      description: "Browse and enrol in courses tailored for your BME journey",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(3)",
      title: `Quick Access Panel (Device Library)`,
      description: "Explore our comprehensive database of medical devices",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(4)",
      title: `Quick Access Panel (Quiz Gallery)`,
      description:
        "Test your knowledge and sharpen your skills with interactive quizzes",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(5)",
      title: `Quick Access Panel (Community Tab)`,
      description:
        "Connect with fellow learners and expert instructors through your private community",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(6)",
      title: `Quick Access Panel (BMEssentials)`,
      description:
        "Explore BMEssentials modules and build your biomedical foundation",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(7)",
      title: `Quick Access Panel (BMEssence)`,
      description:
        "Open BMEssence masterclass guides — professional intelligence for biomedical engineers",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(8)",
      title: `Quick Access Panel (My Conversations)`,
      description:
        "Access your discussion history and ongoing conversations with friends and professionals",
      position: "left",
    },
    {
      selector:
        ".userDashboardSidebarRIghtBodyRight .userDashboardSidebarRIghtBodyRightSections button:nth-child(9)",
      title: `Quick Access Panel (My Subscriptions`,
      description: "Manage your learning preferences and subscription details.",
      position: "left",
    },
  ];

  // Function to mark the dashboard tour as completed in Firestore
  const markTourCompleted = async () => {
    if (!userId) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(
        userTutorialDocRef,
        {
          DashboardSidebar: true,
        },
        { merge: true },
      );
      console.log(
        "Dashboard sidebar tour marked as completed in userTutorials",
      );
      setShowTour(false);
    } catch (error) {
      console.error(
        "Error marking dashboard sidebar tour as completed:",
        error,
      );
    }
  };

  // Institutional access: do not redirect. Students can go to any page;
  // per-page content shows assigned items as open and others as locked.
  // (Redirect logic removed so lock state does not block navigation.)
  useEffect(() => {
    // No-op: allow all routes; locking is content-level only.
  }, [
    accessLoading,
    isInstitutionalUser,
    accessOption,
    prebuiltOption,
    userStackChosen,
    location.pathname,
    navigate,
  ]);

  useEffect(() => {
    if (!userId || !searchResults.length || hasAwardedSearchPoints.current)
      return;
    if (isInstituteUser()) return;

    // Only award if search has real results AND hasn't been awarded today
    const awardSearchPoints = async () => {
      if (hasAwardedSearchPoints.current) return;

      const userDocRef = doc(firestore, "EssentiaPoints", userId);
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) return;

      const data = snap.data();
      const dailyEP = Number(data.dailyEP) || 0;
      const totalEP = Number(data.totalEP) || 0;
      const hiddenPoints = Number(data.hiddenPoints) || 0;
      const tier = data.tier || "bronze";

      const dailyActions = data.dailyActions || {};

      // If already completed today → do nothing
      if (dailyActions.search === true || dailyActions.search_accum >= 1) {
        console.log("Search points already awarded today");
        hasAwardedSearchPoints.current = true; // Prevent future triggers
        return;
      }

      const basePointsRef = doc(firestore, "EPPoints", userId);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(basePointsData?.DailySearch) || 10;

      const capReached = dailyEP >= 200;

      let pointsToDaily = 0;
      let pointsToTotal = 0;

      if (!capReached) {
        pointsToDaily = Math.min(basePoints, 200 - dailyEP);
        pointsToTotal = pointsToDaily;
      }
      // If cap reached → pointsToDaily and pointsToTotal stay 0

      const newDailyEP = dailyEP + pointsToDaily;
      const newTotalEP = totalEP + pointsToTotal;
      const newHiddenPoints = hiddenPoints + basePoints; // Always add full 5

      // Tier update based on visible total only
      let newTier = tier;
      if (newTotalEP >= 10000) newTier = "platinum";
      else if (newTotalEP >= 4000) newTier = "gold";
      else if (newTotalEP >= 1500) newTier = "silver";

      // Always mark the task as completed (even if capped)
      await setDoc(
        userDocRef,
        {
          dailyEP: newDailyEP,
          totalEP: newTotalEP,
          hiddenPoints: newHiddenPoints, // Always +5
          tier: newTier,
          dailyActions: {
            ...dailyActions,
            search: true,
            search_accum: 1,
          },
          lastUpdated: serverTimestamp(),
          streakHistory: arrayUnion({
            ep: pointsToDaily,
            subtitle: "You performed a search",
            timestamp: new Date(),
            title: "Search Performed",
            type: "ep_earned",
          }),
        },
        { merge: true },
      );

      hasAwardedSearchPoints.current = true;

      if (capReached) {
        console.log(
          "Search Reward: Task completed (+5 hidden points only - daily cap reached)",
        );
      } else {
        console.log(
          `Search Reward: +${pointsToDaily} Points! (First authentic search today)`,
        );
      }
    };

    awardSearchPoints();
  }, [searchResults.length, userId]);

  // Listen for tour status changes
  useEffect(() => {
    if (!userId) {
      console.warn("No user ID found, disabling tour");
      setShowTour(false);
      return;
    }

    const userTutorialDocRef = doc(firestore, "userTutorials", userId);
    const unsubscribe = onSnapshot(userTutorialDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const tutorialData = docSnap.data();
        console.log("userTutorials data updated:", tutorialData);
        const shouldShow =
          tutorialData.Dashboard === true && !tutorialData.DashboardSidebar;
        setShowTour(shouldShow);
        console.log("Show sidebar tour:", shouldShow);
      } else {
        console.warn("userTutorials document not found for user:", userId);
        setShowTour(false);
      }
    });

    return () => unsubscribe();
  }, [userId]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Sidebar tour is starting for user:", userId);
    } else {
      console.log("Sidebar tour is not shown for user:", userId);
    }
  }, [showTour, userId]);

  // GSAP Animations on component mount
  useEffect(() => {
    // Static Sidebar for large screens
    gsap.fromTo(
      ".userDashboardSideBarLeft",
      { opacity: 0, x: -100 },
      { opacity: 1, x: 0, duration: 0.8, ease: "power2.out" },
    );

    // Animate left sidebar buttons
    gsap.fromTo(
      ".sidebar-tab-button",
      { opacity: 0, x: -50 },
      {
        opacity: 1,
        x: 0,
        duration: 0.5,
        ease: "power2.out",
        stagger: 0.1,
        delay: 0.8, // Starts after left sidebar animation
      },
    );

    // Search Navbar
    gsap.fromTo(
      ".userDashboardSideBarRightSearchComp",
      { opacity: 0, y: -50 },
      { opacity: 1, y: 0, duration: 0.8, ease: "power2.out", delay: 0.2 },
    );

    // Static Left Sidebar for large screens
    gsap.fromTo(
      ".userDashboardSidebarRIghtBodyRight",
      { opacity: 0, x: 100 },
      { opacity: 1, x: 0, duration: 0.8, ease: "power2.out", delay: 0.4 },
    );

    // Animate right sidebar section buttons
    gsap.fromTo(
      ".right-sidebar-button",
      { opacity: 0, x: 50 },
      {
        opacity: 1,
        x: 0,
        duration: 0.5,
        ease: "power2.out",
        stagger: 0.1,
        delay: 1.2, // Starts after right sidebar animation
      },
    );

    // Animate subscription status buttons
    gsap.fromTo(
      ".subscription-status-button",
      { opacity: 0, x: 50 },
      {
        opacity: 1,
        x: 0,
        duration: 0.5,
        ease: "power2.out",
        stagger: 0.1,
        delay: 2.0, // Starts after right sidebar section buttons
      },
    );

    // Animate explore device button
    gsap.fromTo(
      ".explore-device-button",
      { opacity: 0, x: 50 },
      {
        opacity: 1,
        x: 0,
        duration: 0.5,
        ease: "power2.out",
        delay: 2.4, // Starts after subscription status buttons
      },
    );
  }, []);

  useEffect(() => {
    if (userId) {
      const userDocRef = doc(firestore, "users", userId);
      const unsubscribe = onSnapshot(
        userDocRef,
        (doc) => {
          if (doc.exists()) {
            const userData = doc.data();
            setProfileImage(userData.pfp || "");
            setUserName(userData.name || "");
            setSubscription(userData.subscriptionPlan || null);
            setIsSubscriptionLoading(false);
          } else {
            setSubscription(null);
            setIsSubscriptionLoading(false);
          }
        },
        (error) => {
          console.error("Error fetching subscription:", error);
          setSubscription(null);
          setIsSubscriptionLoading(false);
        },
      );
      return () => unsubscribe();
    } else {
      setSubscription(null);
      setIsSubscriptionLoading(false);
    }
  }, [userId]);

  // Restore state from sessionStorage
  useEffect(() => {
    const savedModalState = sessionStorage.getItem("isModalOpen");
    const savedSearchQuery = sessionStorage.getItem("searchQuery");
    const savedChatGPTResponse = sessionStorage.getItem("chatGPTResponse");

    if (savedModalState === "true") setIsModalOpen(true);
    if (savedSearchQuery) {
      setSearchQuery(savedSearchQuery);
      // Re-run search to repopulate results (safe & fresh)
      setIsSearching(true);
      debouncedSearch(savedSearchQuery);
    }
    if (savedChatGPTResponse) setChatGPTResponse(savedChatGPTResponse);

    setIsRestoring(false);
  }, []);

  // Sync state to sessionStorage
  useEffect(() => {
    if (!isRestoring) {
      sessionStorage.setItem("isModalOpen", isModalOpen.toString());
      sessionStorage.setItem("searchQuery", searchQuery);
      sessionStorage.setItem("chatGPTResponse", chatGPTResponse);

      // NEVER save searchResults anymore → too big!
      // Remove this line completely:
      // sessionStorage.setItem("searchResults", JSON.stringify(searchResults));
    }
  }, [isModalOpen, searchQuery, chatGPTResponse, isRestoring]);

  const normalizeName = (urlName) => {
    if (!urlName) return "";
    return urlName
      .toLowerCase()
      .replace(/-/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  useEffect(() => {
    const fetchRandomProduct = async () => {
      try {
        const deviceOfTheDayRef = doc(firestore, "deviceOftheDay", "current");
        const deviceOfTheDaySnap = await getDoc(deviceOfTheDayRef);

        if (deviceOfTheDaySnap.exists()) {
          const { deviceId } = deviceOfTheDaySnap.data();

          // Fetch the product details from the products collection using the deviceId
          const productRef = doc(firestore, "products", deviceId);
          const productSnap = await getDoc(productRef);

          if (productSnap.exists()) {
            setRandomProduct({
              id: productSnap.id,
              ...productSnap.data(),
            });
          } else {
            console.error("Product not found for deviceId:", deviceId);
          }
        } else {
          console.error("No device of the day found");
        }
      } catch (error) {
        console.error("Error fetching random product:", error);
      }
    };

    fetchRandomProduct();
  }, []);

  useEffect(() => {
    const normalizedName = normalizeName(name);
    if (name) {
      const matchedTab = tabs.find(
        (tab) => tab.name.toLowerCase() === normalizedName.toLowerCase(),
      );
      const matchedSection = sections.find(
        (section) =>
          section.name.toLowerCase() === normalizedName.toLowerCase(),
      );
      if (matchedTab) {
        setActiveTab(matchedTab.name);
        setShowSubscription(false);
        setIsInvalidPage(false);
      } else if (matchedSection && matchedSection.name === "") {
        setShowSubscription(true);
        setActiveTab("");
        setIsInvalidPage(false);
      } else {
        setIsInvalidPage(true);
        setActiveTab("");
        setShowSubscription(false);
      }
    } else {
      setActiveTab("Dashboard");
      setShowSubscription(false);
      setIsInvalidPage(false);
    }
  }, [name]);

  useEffect(() => {
    if (userId) {
      const userDocRef = doc(firestore, "users", userId);
      const unsubscribe = onSnapshot(userDocRef, (doc) => {
        if (doc.exists()) {
          const userData = doc.data();
          setProfileImage(userData.pfp || "");
          setUserName(userData.name || "");
        }
      });
      return () => unsubscribe();
    }
  }, [userId]);

  const essentiaSearchBrief = useMemo(
    () => httpsCallable(functions, "essentiaSearchBrief"),
    [],
  );

  const fetchChatGPTResponse = async (queryText) => {
    const trimmed = queryText.trim();
    if (trimmed.length < 3) return "";
    const isBulkUser = localStorage.getItem("bulkUser") === "true";
    try {
      if (auth.currentUser) {
        await auth.currentUser.getIdToken(true);
      }
      const result = await essentiaSearchBrief({
        query: trimmed,
        ...(isBulkUser && userId ? { bulkUserId: userId } : {}),
      });
      const reply = result?.data?.text || "No response available.";
      return reply;
    } catch (error) {
      console.error("Error fetching ChatGPT response:", error);
      throw error;
    }
  };

  const debouncedSearch = useMemo(
    () =>
      debounce(async (queryText) => {
        if (!queryText.trim()) {
          setSearchResults([]);
          setChatGPTResponse("");
          setIsSearching(false);
          return;
        }

        const cacheKey = queryText.toLowerCase().trim();
        if (searchCache.has(cacheKey)) {
          const cached = searchCache.get(cacheKey);
          setSearchResults(cached.searchResults);
          setChatGPTResponse(cached.chatGPTResponse);
          setChatGPTError(null);
          setIsModalOpen(true);
          setIsSearching(false);
          return;
        }

        setIsSearching(true);
        setIsModalOpen(true);
        setSearchError(null);
        setChatGPTResponse("");
        setChatGPTError(null);
        setSearchResults([]); // Reset results to start fresh

        try {
          const exactQuery = queryText.trim();
          let chatGPTResponseTemp = "";
          const newResults = [];

          // Fetch ChatGPT response concurrently (min 3 chars to avoid wasteful API calls)
          const chatGPTPromise =
            exactQuery.length >= 3
              ? fetchChatGPTResponse(queryText)
                  .then((response) => {
                    chatGPTResponseTemp = response;
                    setChatGPTResponse(response);
                  })
                  .catch((error) => {
                    setChatGPTError(
                      "Failed to fetch ChatGPT response. Please try again.",
                    );
                  })
              : Promise.resolve();

          // Fetch all collections concurrently
          const [coursesSnapshot, productsSnapshot] = await Promise.all([
            getDocs(query(collection(firestore, "courses"), limit(50))),
            getDocs(query(collection(firestore, "products"), limit(50))),
          ]);

          // Process courses (unchanged)
          for (const doc of coursesSnapshot.docs) {
            const data = { id: doc.id, ...doc.data() };
            if (data.isDeleted === true) continue; // Skip deleted courses
            const title = data.courseTitle || data.title || "";
            if (title.toLowerCase().includes(exactQuery.toLowerCase())) {
              const courseResult = {
                type: "Course",
                data,
                path: `/course-introduction/${doc.id}/search`,
                matchedSnippet: getSnippet(title, exactQuery),
              };
              setSearchResults((prev) => [...prev, courseResult]); // Update UI incrementally
              newResults.push(courseResult);
            }
          }

          // Process products (updated to include topicInformation)
          for (const doc of productsSnapshot.docs) {
            const data = { id: doc.id, ...doc.data() };
            if (data.isDeleted === true) continue; // Optional: Skip deleted if field exists
            const name = data.productName || "";
            const description = stripHTML(data.description || "");
            const topicInfo = stripHTML(data.topicInformation || "");
            if (
              name.toLowerCase().includes(exactQuery.toLowerCase()) ||
              description.toLowerCase().includes(exactQuery.toLowerCase()) ||
              topicInfo.toLowerCase().includes(exactQuery.toLowerCase())
            ) {
              let matchedField = "";
              if (name.toLowerCase().includes(exactQuery.toLowerCase())) {
                matchedField = name;
              } else if (
                description.toLowerCase().includes(exactQuery.toLowerCase())
              ) {
                matchedField = description;
              } else {
                matchedField = topicInfo;
              }
              const productResult = {
                type: "Device",
                data,
                path: `/device-introduction/${doc.id}/search`,
                matchedSnippet: getSnippet(matchedField, exactQuery),
              };
              setSearchResults((prev) => [...prev, productResult]); // Update UI incrementally
              newResults.push(productResult);
            }
          }

          // Process chapters and topics for each course concurrently (unchanged)
          const coursePromises = coursesSnapshot.docs.map(async (courseDoc) => {
            const courseData = { id: courseDoc.id, ...courseDoc.data() };
            if (courseData.isDeleted === true) return; // Skip deleted courses
            const courseId = courseDoc.id;
            const courseTitle =
              courseData.courseTitle || courseData.title || "";

            // Use dynamic design field from course document
            const design = courseData.design || "a"; // fallback to "a" if not present

            const chaptersSnapshot = await getDocs(
              query(
                collection(firestore, "courses", courseId, "chapters"),
                limit(20),
              ),
            );

            // Process chapters
            for (const chapterDoc of chaptersSnapshot.docs) {
              const chapterData = { id: chapterDoc.id, ...chapterDoc.data() };
              const chapterTitle = chapterData.title || "";
              if (
                chapterTitle.toLowerCase().includes(exactQuery.toLowerCase())
              ) {
                const chapterResult = {
                  type: "Chapter",
                  data: { ...chapterData, courseId, courseTitle },
                  path: `/course-introduction/${courseId}/search`,
                  matchedSnippet: getSnippet(chapterTitle, exactQuery),
                };
                setSearchResults((prev) => [...prev, chapterResult]); // Update UI incrementally
                newResults.push(chapterResult);
              }

              // Process topics
              const topicsSnapshot = await getDocs(
                query(
                  collection(
                    firestore,
                    "courses",
                    courseId,
                    "chapters",
                    chapterDoc.id,
                    "chapterTopics",
                  ),
                  limit(20),
                ),
              );

              for (const topicDoc of topicsSnapshot.docs) {
                const topicData = { id: topicDoc.id, ...topicDoc.data() };
                const topicContent = topicData.topicContent || [];
                let matchedSnippet = "";
                let fullSnippet = "";

                for (const content of topicContent) {
                  if (content.htmlContent) {
                    const plainText = stripHTML(content.htmlContent);
                    fullSnippet = plainText;
                    if (
                      plainText.toLowerCase().includes(exactQuery.toLowerCase())
                    ) {
                      matchedSnippet = getSnippet(plainText, exactQuery);
                      const topicResult = {
                        type: "Topic",
                        data: {
                          ...topicData,
                          courseId,
                          chapterId: chapterDoc.id,
                          courseTitle,
                          chapterTitle: chapterData.title,
                          matchedSnippet,
                          fullSnippet,
                        },
                        // FIXED: Use dynamic 'design' field
                        path: `/course-details/${design}/${courseId}/${chapterDoc.id}/${topicDoc.id}/search`,
                      };
                      setSearchResults((prev) => [...prev, topicResult]); // Update UI incrementally
                      newResults.push(topicResult);
                      break;
                    }
                  }
                }
              }
            }
          });

          // ────────  PRODUCT (DEVICE) PROCESSING  ────────
          const productPromises = productsSnapshot.docs.map(
            async (productDoc) => {
              const productData = { id: productDoc.id, ...productDoc.data() };
              const productId = productDoc.id;
              const productName = (productData.productName || "").toLowerCase();

              // 1. Does the query contain the device name?
              const deviceMatch =
                exactQuery.toLowerCase().includes(productName.split(" ")[0]) ||
                productName.includes(
                  exactQuery.toLowerCase().split(" ").slice(0, -1).join(" "),
                );

              // 2. If there is a word after the device name → treat it as a topic
              const words = exactQuery.trim().toLowerCase().split(" ");
              const possibleTopicWord = words[words.length - 1];
              const topicObj = deviceTopics.find(
                (t) =>
                  t.title.toLowerCase() === possibleTopicWord ||
                  t.topic.toLowerCase() === possibleTopicWord,
              );

              // ── CASE A: query is just the device name (or partial) ──
              if (!topicObj && deviceMatch) {
                // match on productName / description / topicInformation (same as before)
                const description = stripHTML(productData.description || "");
                const topicInfo = stripHTML(productData.topicInformation || "");

                if (
                  productName.includes(exactQuery.toLowerCase()) ||
                  description
                    .toLowerCase()
                    .includes(exactQuery.toLowerCase()) ||
                  topicInfo.toLowerCase().includes(exactQuery.toLowerCase())
                ) {
                  const matchedField = productName.includes(
                    exactQuery.toLowerCase(),
                  )
                    ? productData.productName
                    : description.includes(exactQuery.toLowerCase())
                      ? description
                      : topicInfo;

                  const productResult = {
                    type: "Device",
                    data: productData,
                    path: `/device-introduction/${productId}/search`,
                    matchedSnippet: getSnippet(matchedField, exactQuery),
                  };
                  setSearchResults((prev) => [...prev, productResult]);
                  newResults.push(productResult);
                }
              }

              // ── CASE B: query contains a topic word (e.g. "cardiac pacemaker physics") ──
              // ── CASE B: query contains a topic word (e.g. "cardiac pacemaker physics") ──
              if (topicObj && deviceMatch) {
                const subCol = topicObj.topic; // e.g. "physics"
                const subSnap = await getDocs(
                  query(
                    collection(firestore, "products", productId, subCol),
                    limit(20),
                  ),
                );

                for (const subDoc of subSnap.docs) {
                  const sub = subDoc.data();

                  // ---- NEW: the content lives inside an array called `topics` ----
                  const topicsArray = sub.topics || []; // <-- array of maps
                  let fullPlainText = "";
                  let matchedSnippet = "";

                  for (const topicItem of topicsArray) {
                    if (
                      topicItem &&
                      typeof topicItem.htmlContent === "string"
                    ) {
                      const plain = stripHTML(topicItem.htmlContent);
                      fullPlainText += " " + plain; // accumulate for "See more"

                      if (
                        plain.toLowerCase().includes(exactQuery.toLowerCase())
                      ) {
                        matchedSnippet = getSnippet(plain, exactQuery);
                        break; // we only need the first match per doc
                      }
                    }
                  }

                  // If we found a match inside any of the topic items
                  if (matchedSnippet) {
                    const deviceTopicResult = {
                      type: "Device Topic",
                      data: {
                        ...sub,
                        productId,
                        productName: productData.productName,
                        topicTitle: topicObj.title,
                        matchedSnippet,
                        fullSnippet: fullPlainText.trim(),
                      },
                      path: `/device-introduction/${productId}/search`, // change if you have deeper routing
                    };
                    setSearchResults((prev) => [...prev, deviceTopicResult]);
                    newResults.push(deviceTopicResult);
                  }
                }
              }
            },
          );

          // Wait for ChatGPT and all course/product-related promises to complete
          await Promise.all([
            chatGPTPromise,
            ...coursePromises,
            ...productPromises,
          ]);

          // Cache the final results
          searchCache.set(cacheKey, {
            searchResults: newResults,
            chatGPTResponse: chatGPTResponseTemp,
          });

          // Save to sessionStorage
          sessionStorage.setItem("searchResults", JSON.stringify(newResults));
        } catch (error) {
          console.error("Error searching database:", error);
          setSearchError("Failed to fetch search results. Please try again.");
          setSearchResults([]);
        } finally {
          setIsSearching(false); // Hide loading when all searches are complete
        }
      }, 600),
    [searchCache],
  );

  const handleSearch = (e) => {
    if (e.key === "Enter") {
      setIsSearching(true);
      debouncedSearch(searchQuery);
    }
  };

  useEffect(() => {
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  const handleSuggestionClick = (result) => {
    navigate(result.path);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    setChatGPTResponse("");
    setChatGPTError(null);
    setExpandedSnippets({});
    setIsSearching(false);
    sessionStorage.removeItem("isModalOpen");
    sessionStorage.removeItem("searchQuery");
    sessionStorage.removeItem("searchResults");
    sessionStorage.removeItem("chatGPTResponse");
  };

  const toggleSnippet = (index, type) => {
    setExpandedSnippets((prev) => ({
      ...prev,
      [`${type}-${index}`]: !prev[`${type}-${index}`],
    }));
  };

  const handleHomeNavigate = () => {
    navigate("/");
  };

  const handleDeviceNavigate = (product) => {
    navigate(`/device-introduction/${product}`);
  };

  const handleSectionClick = (section) => {
    setIsOpen5(false);
    setIsOpen6(false);
    if (section.name === "") {
      if (userId) {
        setShowSubscription(true);
        setActiveTab("");
        setIsInvalidPage(false);
        navigate(`/userDashboard/my-subscription/my-subscriptions/${userId}`);
      } else {
        setShowSubscription(false);
        setActiveTab("");
        setIsInvalidPage(false);
        navigate("/login");
      }
    } else if (section.path) {
      setShowSubscription(false);
      setIsInvalidPage(false);
      navigate(section.path);
    }
  };

  const handleProfileNavigate = () => {
    navigate("/edit-profile");
  };

  function truncateText(text) {
    const maxLength = 10;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  function truncateDescription(text) {
    const maxLength = 50;
    if (!text || typeof text !== "string") return ""; // Return empty string if text is undefined or not a string
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  function truncateTextName(text) {
    const maxLength = 27;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  const goToDashboardTab = (tabName) => {
    setActiveTab(tabName);
    setShowSubscription(false);
    setIsInvalidPage(false);
    setIsOpen5(false);
    setIsOpen6(false);
    navigate(
      `/userDashboard/${tabName.toLowerCase().replace(/\s+/g, "-")}`,
    );
  };

  const handleLogout = async (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    setIsOpen5(false);
    setIsOpen6(false);
    try {
      await logoutToGuest(navigate);
    } catch (error) {
      console.error("Logout failed:", error);
      window.location.assign("/");
    }
  };

  return (
    <div className="userDashboardSideBar">
      {/* Sidebar for small screens */}
      <button
        className="sidebarToggle5"
        onClick={() => {
          setIsOpen6(false);
          setIsOpen5((prev) => !prev);
        }}
      >
        <DashHamburger />
      </button>
      {isOpen5 && (
        <div
          className="backdrop5 dashMobileBackdrop"
          onClick={() => setIsOpen5(false)}
          aria-hidden
        />
      )}
      {isOpen6 && (
        <div
          className="backdrop6 dashMobileBackdrop"
          onClick={() => setIsOpen6(false)}
          aria-hidden
        />
      )}
      <div className={`offcanvasSidebar5 ${isOpen5 ? "open5" : ""}`}>
        <div className="closeBtnmain5">
          <button className="closeBtn5" onClick={() => setIsOpen5(false)}>
            ✕
          </button>
        </div>
        <div className="userDashboardSideBarLeft2">
          <nav className="dashMobileDrawer" aria-label="Dashboard menu">
            <div className="dashMobileDrawerTop">
              <button
                type="button"
                className="dashMobileDrawerBrand"
                onClick={handleHomeNavigate}
              >
                <img
                  src={logoHd}
                  alt="BMEssentia"
                  width={1300}
                  height={1464}
                />
              </button>
              <button
                type="button"
                className="dashMobileDrawerClose"
                onClick={() => setIsOpen5(false)}
                aria-label="Close menu"
              >
                ✕
              </button>
            </div>
            <button
              type="button"
              className="dashMobileDrawerAccount"
              onClick={handleProfileNavigate}
            >
              <span className="dashMobileDrawerAvatar" aria-hidden />
              <span className="dashMobileDrawerAccountText">
                <span className="dashMobileDrawerAccountLabel">Your account</span>
                <span className="dashMobileDrawerAccountStatus">
                  {getAccountStatusLabel(subscription)}
                </span>
              </span>
            </button>
            <div className="dashMobileDrawerGroup">
              <p>Learn</p>
              <button
                type="button"
                className={activeTab === "Dashboard" ? "is-active" : ""}
                onClick={() => goToDashboardTab("Dashboard")}
              >
                Dashboard
              </button>
              <button
                type="button"
                className={activeTab === "Images section" ? "is-active" : ""}
                onClick={() => goToDashboardTab("Images section")}
              >
                Images
              </button>
              <button
                type="button"
                className={activeTab === "My Certificates" ? "is-active" : ""}
                onClick={() => goToDashboardTab("My Certificates")}
              >
                My Certificates
              </button>
            </div>
            <div className="dashMobileDrawerGroup">
              <p>Account</p>
              <button
                type="button"
                className={activeTab === "Notifications" ? "is-active" : ""}
                onClick={() => goToDashboardTab("Notifications")}
              >
                Notifications
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen5(false);
                  referralSpin?.openReferralInvite?.();
                }}
              >
                Refer a friend
              </button>
            </div>
            <div className="dashMobileDrawerGroup">
              <p>Support</p>
              <button
                type="button"
                className={activeTab === "Help & Support" ? "is-active" : ""}
                onClick={() => goToDashboardTab("Help & Support")}
              >
                Help & Support
              </button>
              <button
                type="button"
                className={activeTab === "Feedback" ? "is-active" : ""}
                onClick={() => goToDashboardTab("Feedback")}
              >
                Feedback
              </button>
              <button
                type="button"
                className={activeTab === "About Us" ? "is-active" : ""}
                onClick={() => goToDashboardTab("About Us")}
              >
                About Us
              </button>
            </div>
            <div className="dashMobileDrawerFoot">
              <div className="dashMobileDrawerStores">
                <div>App Store</div>
                <div>Google Play</div>
              </div>
              <div className="dashMobileDrawerLegal">
                <button
                  type="button"
                  onClick={() => goToDashboardTab("Privacy Policy")}
                >
                  Privacy
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => goToDashboardTab("Terms & Conditions")}
                >
                  Terms
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => goToDashboardTab("Privacy Policy")}
                >
                  Cookies
                </button>
              </div>
              <button
                type="button"
                className="dashMobileDrawerLogout"
                onClick={handleLogout}
              >
                Log out
              </button>
              <p className="dashMobileDrawerCopy">
                © {currentYear} BMEssentia LLC-FZ
              </p>
            </div>
          </nav>
          <div id="userDashboardLeftLogo" className="userDashboardLeftLogo">
            <img
              className="skipopen"
              src={logo}
              alt="Logo"
              onClick={handleHomeNavigate}
            />
            <button
              type="button"
              className="sidebar-referral-share-btn"
              onClick={() => referralSpin?.openReferralInvite?.()}
            >
              <FaShareAlt />
              Share referral link
            </button>
          </div>
           <div className="userDahsboardSideBarLeftIconsMainSec">
            <p>{currentYear} BMESSENTIA L.L.C, All Rights Reserved</p>
          </div>
          {tabs.map((tab) => (
            <button
              key={tab.name}
              onClick={() => {
                setActiveTab(tab.name);
                setShowSubscription(false);
                setIsInvalidPage(false);
                setIsOpen5(false);
                setIsOpen6(false);

                navigate(
                  `/userDashboard/${tab.name
                    .toLowerCase()
                    .replace(/\s+/g, "-")}`,
                );
              }}
              className={activeTab === tab.name ? "activeTab" : ""}
              id="userDashboardSideBarLeftButtons"
            >
              {tab.name}
            </button>
          ))}
          <div className="userDahsboardSideBarLeftIconsMain">
            <div className="userDahsboardSideBarLeftIcons">
              <div
                type="button"
                className="referral-spin-sidebar-btn skipopen"
                onClick={() => referralSpin?.startSpin?.()}
                disabled={!referralSpinsAvailable || referralSpin?.isSpinning}
                title={
                  referralSpinsAvailable > 0
                    ? `${referralSpinsAvailable} spin${referralSpinsAvailable === 1 ? "" : "s"} available`
                    : "No spins available"
                }
              >
               <img src={gift} alt="" />
                {referralSpinsAvailable > 0 && (
                  <span className="referral-spin-badge">{referralSpinsAvailable}</span>
                )}
              </div>
              <img className="skipopen" src={apple} alt="Apple Store" />
              <img className="skipopen" src={playstore} alt="Play Store" />
            </div>
            <p className="referral-spin-count-label">
              {referralSpinsAvailable} 
            </p>
          </div>
         
          <div className="userDahsboardSideBarLeftIconsMainLogout">
            <button
              type="button"
              onClick={handleLogout}
              className="logout-button"
            >
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Static Sidebar for large screens */}
      <div className="userDashboardSideBarLeft">
        <div className="userDashboardLeftLogo">
          <img
            className="skipopen"
            src={logo}
            alt="Logo"
            onClick={handleHomeNavigate}
          />
          <button
            type="button"
            className="sidebar-referral-share-btn"
            onClick={() => referralSpin?.openReferralInvite?.()}
          >
            <FaShareAlt />
            Share referral link
          </button>
        </div>
         <div className="userDahsboardSideBarLeftIconsMainSec">
            <p>{currentYear} BMESSENTIA L.L.C, All Rights Reserved</p>
          </div>
        {tabs.map((tab) => (
          <button
            key={tab.name}
            onClick={() => {
              setActiveTab(tab.name);
              setShowSubscription(false);
              setIsInvalidPage(false);
              navigate(
                `/userDashboard/${tab.name.toLowerCase().replace(/\s+/g, "-")}`,
              );
            }}
            className={`sidebar-tab-button ${
              activeTab === tab.name ? "activeTab" : ""
            }`}
            id="userDashboardSideBarLeftButtons"
          >
            {tab.name}
          </button>
        ))}
        <div className="userDahsboardSideBarLeftIconsMain">
          <div className="userDahsboardSideBarLeftIcons">
            <div
              type="button"
              className="referral-spin-sidebar-btn skipopen"
              onClick={() => referralSpin?.startSpin?.()}
              disabled={!referralSpinsAvailable || referralSpin?.isSpinning}
              title={
                referralSpinsAvailable > 0
                  ? `${referralSpinsAvailable} spin${referralSpinsAvailable === 1 ? "" : "s"} available`
                  : "No spins available"
              }
            >
              <img src={gift} alt="" />
              {referralSpinsAvailable > 0 && (
                <span className="referral-spin-badge">{referralSpinsAvailable}</span>
              )}
            </div>
            <img className="skipopen" src={apple} alt="Apple Store" />
            <img className="skipopen" src={playstore} alt="Play Store" />
          </div>
          <p className="referral-spin-count-label">
            {referralSpinsAvailable} 
          </p>
        </div>
        {/* <div className="userDahsboardSideBarLeftIconsMainSec">
          <p>{currentYear} BMESSENTIA L.L.C, All Rights Reserved</p>
        </div> */}

        <div
          className="userDahsboardSideBarLeftIconsMainLogout"
          style={{ paddingBottom: "10px" }}
        >
          <button
            type="button"
            onClick={handleLogout}
            className="logout-button"
          >
            Logout
          </button>
        </div>
      </div>
      <div className="userDashboardSideBarRight">
        {/* Search Navbar */}
        <div className="userDashboardSideBarRightSearchComp">
          <button
            type="button"
            className="sidebarToggle5 sidebarToggleInNav"
            aria-label="Open dashboard menu"
            onClick={() => {
              setIsOpen6(false);
              setIsOpen5((prev) => !prev);
            }}
          >
            <DashHamburger />
          </button>
          <div className="userDashboardSideBarRightSearch">
            <img className="skipopen" src={search} alt="Search" />
            <input
              type="text"
              placeholder="Search for a specific Keyword"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearch}
              className=""
            />
          </div>
          <div className="userDashboardSideBarRightSearchProfile">
            <p>{truncateTextName(userName)}</p>
            <div
              className="userDashboardProfileImg"
              style={{ position: "relative" }}
            >
              <img
                onClick={handleProfileNavigate}
                src={profileImage ? profileImage : person}
                alt="Profile"
                style={profileImageStyle}
              />
              {showBadge && profileBadge && (
                <img
                  src={profileBadge.src}
                  alt={profileBadge.alt}
                  style={{
                    position: "absolute",
                    bottom: "10px",
                    right: "-10px",
                    width: "30px",
                    height: "30px",
                    ...(hasYearlySubscription
                      ? { transform: "rotate(-20deg)" }
                      : {}),
                  }}
                />
              )}
            </div>
            <div className="userDashboardProfileNotificationIcon">
              <img className="skipopen" src={notification} alt="Notification" />
            </div>
          </div>
          <button
            type="button"
            className="sidebarToggle6 sidebarToggleInNav"
            aria-label="Open quick links"
            onClick={() => {
              setIsOpen5(false);
              setIsOpen6((prev) => !prev);
            }}
          >
            <DashHamburger />
          </button>
        </div>

        <div className="userDashboardSideBarRightBody">
          <div className="userDashboardSideBarRightBodybody">
            {isInvalidPage ? (
              <div className="noPageFound">
                <p>
                  Page not found<span>!</span>
                </p>
              </div>
            ) : showSubscription ? (
              <SubscriptionPage />
            ) : (
              tabs.find((tab) => tab.name === activeTab)?.component || (
                <UserDashboard dashboardTourCompleted={true} />
              )
            )}
          </div>

          {/* Sidebar for small screens */}
          <button
            className="sidebarToggle6"
            onClick={() => {
              setIsOpen5(false);
              setIsOpen6((prev) => !prev);
            }}
          >
            ☰
          </button>
          <div className={`offcanvasSidebar6 ${isOpen6 ? "open6" : ""}`}>
            <div className="closeBtnmain6">
              <button className="closeBtn6" onClick={() => setIsOpen6(false)}>
                ✕
              </button>
            </div>
            <div className="userDashboardSidebarRIghtBodyRight2">
              <div className="userDashboardSidebarRIghtBodyRightSections">
                {sections.map((section, index) => (
                  <button
                    key={index}
                    onClick={() => handleSectionClick(section)}
                  >
                    {section.name}
                  </button>
                ))}
              </div>
              {randomProduct?.id && (
                <div
                  className={`userDashboardSidebarRIghtBodyRightSubscribe${isDeviceOfDayLocked ? " device-of-day-locked" : ""}`}
                  onClick={() => {
                    if (isDeviceOfDayLocked || !randomProduct?.id) return;
                    setIsOpen6(false);
                    handleDeviceNavigate(randomProduct.id);
                  }}
                >
                  {isDeviceOfDayLocked && (
                    <div className="device-of-day-lock-overlay" aria-hidden>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="28"
                        height="28"
                        viewBox="0 0 24 24"
                        fill="var(--secondColor, #4460ff)"
                      >
                        <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                      </svg>
                    </div>
                  )}
                  <p>Device of the Day</p>
                  <div className="userDashboardSidebarRIghtBodyRightDevice">
                    <img src={randomProduct.thumbnail} alt="" />
                    <div className="userDashboardSidebarRIghtBodyRightDeviceCont">
                      <p>{randomProduct.productName}</p>
                      <p>{truncateDescription(randomProduct.description)}</p>
                    </div>
                  </div>
                  <div className="userDashboardSidebarRIghtBodyRightSubscribeButton">
                    <button
                      type="button"
                      className="explore-device-button"
                      disabled={isDeviceOfDayLocked}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isDeviceOfDayLocked || !randomProduct?.id) return;
                        setIsOpen6(false);
                        handleDeviceNavigate(randomProduct.id);
                      }}
                    >
                      Explore Device
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Static Left Sidebar for large screens */}
          <div className="userDashboardSidebarRIghtBodyRight">
            <div className="userDashboardSidebarRIghtBodyRightSections">
              {sections.map((section, index) => (
                <button
                  key={index}
                  onClick={() => handleSectionClick(section)}
                  className="right-sidebar-button"
                >
                  {section.name}
                </button>
              ))}
            </div>

            <div
              className={`userDashboardSidebarRIghtBodyRightSubscribe${isDeviceOfDayLocked ? " device-of-day-locked" : ""}`}
              onClick={() => {
                if (isDeviceOfDayLocked || !randomProduct?.id) return;
                handleDeviceNavigate(randomProduct.id);
              }}
            >
              {isDeviceOfDayLocked && (
                <div className="device-of-day-lock-overlay" aria-hidden>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="28"
                    height="28"
                    viewBox="0 0 24 24"
                    fill="var(--secondColor, #4460ff)"
                  >
                    <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                  </svg>
                </div>
              )}
              <p>Device of the Day</p>
              <div className="userDashboardSidebarRIghtBodyRightDevice">
                <img src={randomProduct.thumbnail} alt="" />
                <div className="userDashboardSidebarRIghtBodyRightDeviceCont">
                  <p>{randomProduct.productName}</p>
                  <p>{truncateDescription(randomProduct.description)}</p>
                </div>
              </div>
              <div className="userDashboardSidebarRIghtBodyRightSubscribeButton">
                <button
                  type="button"
                  className="explore-device-button"
                  disabled={isDeviceOfDayLocked}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isDeviceOfDayLocked || !randomProduct?.id) return;
                    handleDeviceNavigate(randomProduct.id);
                  }}
                >
                  Explore Device
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="modalOverlay">
          <div className="modalContent">
            <div className="modalHeader">
              <h2 className="modalTitle">Search Results</h2>
              <button className="modalCloseBtn" onClick={closeModal}>
                ✕
              </button>
            </div>
            {searchError ? (
              <p className="searchError">{searchError}</p>
            ) : isRestoring ? (
              <p className="loadingSearch">Restoring search results...</p>
            ) : (
              <div className="modalResults">
                {chatGPTError ? (
                  <p className="searchError">{chatGPTError}</p>
                ) : chatGPTResponse ? (
                  <div className="modalSection">
                    <h3 className="modalSectionTitle">About "{searchQuery}"</h3>
                    <div className="modalResultItem">
                      <p className="modalResultSnippet">{chatGPTResponse}</p>
                    </div>
                  </div>
                ) : null}

                {["Course", "Device", "Chapter", "Topic", "Device Topic"].map(
                  (type) => {
                    // Added "Device Topic"
                    const typeResults = searchResults.filter(
                      (result) => result.type === type,
                    );
                    if (typeResults.length === 0) return null;
                    return (
                      <div key={type} className="modalSection">
                        <h3 className="modalSectionTitle">{type}s</h3>
                        <div className="modalResultList">
                          {typeResults.map((result, index) => (
                            <div
                              key={index}
                              className="modalResultItem"
                              onClick={() => handleSuggestionClick(result)}
                            >
                              <p className="modalResultTitle">
                                {result.type === "Course"
                                  ? result.data.courseTitle || result.data.title
                                  : result.type === "Device"
                                    ? result.data.productName
                                    : result.type === "Chapter"
                                      ? result.data.title
                                      : result.type === "Topic"
                                        ? result.data.topicTitle
                                        : result.data.topicTitle ||
                                          "Section Content"}{" "}
                                {/* For Device Topic */}
                              </p>
                              <p className="modalResultSubtitle">
                                {result.type === "Course"
                                  ? "Courses"
                                  : result.type === "Device"
                                    ? "Devices"
                                    : result.type === "Chapter"
                                      ? `Courses > ${result.data.courseTitle}`
                                      : result.type === "Topic"
                                        ? `Courses > ${result.data.courseTitle} > ${result.data.chapterTitle}`
                                        : `Devices > ${result.data.productName} > ${result.data.topicTitle}`}{" "}
                                {/* NEW: For Device Topic */}
                              </p>
                              {result.data.matchedSnippet && (
                                <>
                                  <p className="modalResultSnippet">
                                    {expandedSnippets[`${type}-${index}`]
                                      ? result.data.fullSnippet ||
                                        result.data.matchedSnippet
                                      : result.data.matchedSnippet}
                                  </p>
                                  {(
                                    result.data.fullSnippet ||
                                    result.data.matchedSnippet
                                  ).length > 100 && (
                                    <div className="seemoreButtonSearch">
                                      <button
                                        className="seeMoreLessBtn"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleSnippet(index, type);
                                        }}
                                      >
                                        {expandedSnippets[`${type}-${index}`]
                                          ? "See Less"
                                          : "See More"}
                                      </button>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                    if (typeResults.length === 0) return null;
                    return (
                      <div key={type} className="modalSection">
                        <h3 className="modalSectionTitle">{type}s</h3>
                        <div className="modalResultList">
                          {typeResults.map((result, index) => (
                            <div
                              key={index}
                              className="modalResultItem"
                              onClick={() => handleSuggestionClick(result)}
                            >
                              <p className="modalResultTitle">
                                {result.type === "Course"
                                  ? result.data.courseTitle || result.data.title
                                  : result.type === "Device"
                                    ? result.data.productName
                                    : result.type === "Chapter"
                                      ? result.data.title
                                      : result.data.topicTitle}
                              </p>
                              <p className="modalResultSubtitle">
                                {result.type === "Course"
                                  ? "Courses"
                                  : result.type === "Device"
                                    ? "Devices"
                                    : result.type === "Chapter"
                                      ? `Courses > ${result.data.courseTitle}`
                                      : `Courses > ${result.data.courseTitle} > ${result.data.chapterTitle}`}
                              </p>
                              {result.data.matchedSnippet && (
                                <>
                                  <p className="modalResultSnippet">
                                    {expandedSnippets[`${type}-${index}`]
                                      ? result.data.fullSnippet ||
                                        result.data.matchedSnippet
                                      : result.data.matchedSnippet}
                                  </p>
                                  {(
                                    result.data.fullSnippet ||
                                    result.data.matchedSnippet
                                  ).length > 100 && (
                                    <div className="seemoreButtonSearch">
                                      <button
                                        className="seeMoreLessBtn"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleSnippet(index, type);
                                        }}
                                      >
                                        {expandedSnippets[`${type}-${index}`]
                                          ? "See Less"
                                          : "See More"}
                                      </button>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  },
                )}
                {isSearching && <LoaderSearch />}
              </div>
            )}
            {searchResults.length == 0 &&
              !isSearching &&
              !isRestoring &&
              !chatGPTResponse &&
              !searchError && (
                <p className="loadingSearch">
                  No results found for "{searchQuery}".
                </p>
              )}
          </div>
        </div>
      )}
      {showTour && (
        <ProductTour
          steps={tourSteps}
          onComplete={() => {
            console.log("Sidebar tour completed, calling markTourCompleted");
            markTourCompleted();
          }}
        />
      )}
    </div>
  );
}

function LoaderSearch() {
  return (
    <div className="loaderSearch">
      <div className="loader-square"></div>
      <div className="loader-square"></div>
      <div className="loader-square"></div>
    </div>
  );
}
