import React, { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { debounce } from "lodash";
import {
  doc,
  onSnapshot,
  getDocs,
  collection,
  query,
  limit,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, firestore, functions } from "../../firebase";
import { httpsCallable } from "firebase/functions";
import { logoutToGuest } from "../../utils/sessionLogout";
import { useInstitutionalAdmin } from "../../hooks/useInstitutionalAdmin";
import "./DashboardSkeleton.css";
import "./DashboardSkeleton.theme.css";
import logo from "../../assets/MainLogo.png";
import AboutUsDashboard from "../../userDashbord/aboutUs/aboutUs";
import PrivacyPolicyDashboard from "../../userDashbord/privacyPolicy/privacyPolicy";
import TermsConditionsDashboard from "../../userDashbord/termsConditions/termsConditions";
import SeatControl from "../../userDashbord/seatControl/seatControl";
import OrgAdmins from "./sections/OrgAdmins";
import CourseConfiguration from "./sections/CourseConfiguration";
import EnterpriseSettings from "./sections/EnterpriseSettings";
import InternalAdminPanel from "./sections/InternalAdminPanel";
import AllUsers from "./sections/AllUsers";
import AnalyticsVisibility from "./sections/AnalyticsVisibility";
import InstitutionalDashboard from "./sections/InstitutionalDashboard";
import ExportControls from "./sections/ExportControls";
import InstitutionalFeedback from "./sections/InstitutionalFeedback";
import InstituteToAdminChat from "./sections/InstituteToAdminChat";
import StudentChatSection from "./sections/StudentChatSection";
import { EnterpriseFeatureTogglesProvider } from "../../contexts/EnterpriseFeatureTogglesContext";
import UserDetailsPage from "./sections/UserDetailsPage";
import {
  nameToSlug as tabNameToSlug,
  matchTabBySlug,
  MATERIAL_CONFIG_TAB_NAME,
  COURSE_CONFIG_SLUG,
} from "./dashboardOptions";
import logo1 from "../../assets/vite.svg";

/**
 * Dashboard skeleton with same sidebar options as user dashboard.
 * Used for /dashboard/advanced and /dashboard/enterprise.
 * Border and box-shadow colors are controlled via theme prop.
 * Includes org admin tabs (Org Admins, Enterprise Settings) and internal admin (Request intake, Deal states, B2C, etc.).
 */
/** Main sidebar tabs (top section) – Dashboard, Seat control, All users, Analytics */
const MAIN_TABS = [
  { name: "Dashboard", component: null },
  { name: "Seat control", component: <SeatControl /> },
  { name: "All users", component: <AllUsers /> },
  { name: "Analytics", component: <AnalyticsVisibility /> },
];

/** Bottom sidebar tabs – Privacy Policy, Terms & Conditions, About Us */
const BOTTOM_TABS = [
  { name: "Privacy Policy", component: <PrivacyPolicyDashboard /> },
  { name: "Terms & Conditions", component: <TermsConditionsDashboard /> },
  { name: "About Us", component: <AboutUsDashboard /> },
];

function nameToSlug(name) {
  return tabNameToSlug(name);
}

function slugToDisplayName(slug) {
  if (!slug) return "";
  if (slug === COURSE_CONFIG_SLUG || slug === "material-configuration") {
    return MATERIAL_CONFIG_TAB_NAME;
  }
  return slug
    .toLowerCase()
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const stripHTML = (html) => {
  if (!html) return "";
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent || div.innerText || "";
};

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

function truncateTextName(text) {
  if (!text || typeof text !== "string") return "";
  const maxLength = 27;
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

function truncateDescription(text) {
  const maxLength = 50;
  if (!text || typeof text !== "string") return "";
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

const SECTIONS = [
  { name: "Course page", path: "/courses" },
  { name: "Device Library", path: "/device-library" },
  { name: "Quiz Gallery", path: "/quiz-gallery" },
  { name: "Community Tab", path: "/community" },
  { name: "BMEssentials", path: "/bmessentials-series" },
  { name: "My Conversations", path: "/chat" },
];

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

function LoaderSearch() {
  return (
    <div className="loaderSearch">
      <div className="loader-square"></div>
      <div className="loader-square"></div>
      <div className="loader-square"></div>
    </div>
  );
}

export default function DashboardSkeleton({ theme = {} }) {
  const { license, name: nameParam } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();
  // User detail view: same route as all-users with ?userId=... (avoids 404 from extra path segment)
  const detailUserId =
    nameParam === "all-users" ? searchParams.get("userId") : null;
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [chatGPTResponse, setChatGPTResponse] = useState("");
  const [chatGPTError, setChatGPTError] = useState(null);
  const [expandedSnippets, setExpandedSnippets] = useState({});
  const [userName, setUserName] = useState("");
  const [isRestoring, setIsRestoring] = useState(true);
  const [randomProduct, setRandomProduct] = useState({
    id: "",
    thumbnail: "",
    productName: "",
    description: "",
  });
  const [institutionalApproved, setInstitutionalApproved] = useState(null);
  const [institutionalStatus, setInstitutionalStatus] = useState(null);
  const [institutionalModalDismissed, setInstitutionalModalDismissed] =
    useState(false);
  const [activatedModalSeenFromDoc, setActivatedModalSeenFromDoc] =
    useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const userId = localStorage.getItem("uid");

  // On all-users list or user-detail page: hide right sidebar and use full-width main
  const isAllUsersRoute = nameParam === "all-users" || !!detailUserId;
  const searchCache = useMemo(() => new Map(), []);
  const institutionalApprovedRef = useRef(institutionalApproved);
  institutionalApprovedRef.current = institutionalApproved;
  const lastTabClickRef = useRef({ name: null, time: 0 });

  const { orgDoc, isOrgAdmin, isMainAdmin, isSubAdmin, isInternalAdmin, allowedOptions } =
    useInstitutionalAdmin();

  // Left logo: show organization logo only when Enterprise + "Organization branding on dashboards" is ON
  const orgFeatureToggles =
    orgDoc?.featureToggles && typeof orgDoc.featureToggles === "object"
      ? orgDoc.featureToggles
      : {};

  const licenseSlug = (license || "advanced").toLowerCase();
  const isEnterprise = licenseSlug === "enterprise";
  const licenseLabel = isEnterprise ? "ENTERPRISE" : "ADVANCED";
  const showOrgBranding =
    isEnterprise &&
    orgFeatureToggles.orgBrandingOnDashboard === true &&
    orgDoc?.organizationLogo;
  const leftLogoUrl = showOrgBranding ? orgDoc.organizationLogo : logo;

  const TABS = useMemo(() => {
    const list = [...MAIN_TABS];
    // Material Configuration: sub-admins (professors) only — main admins manage via
    // Dashboard/Analytics instead, so it's excluded from their tab list.
    if (isSubAdmin && !isMainAdmin) {
      list.push({
        name: MATERIAL_CONFIG_TAB_NAME,
        component: <CourseConfiguration isEnterprise={isEnterprise} />,
      });
    }
    // Org admins tab: main admins only (owner + role main). Sub-admins cannot manage the hierarchy.
    if (isMainAdmin) {
      list.push({
        name: "Org admins",
        component: (
          <OrgAdmins
            institutionalApproved={institutionalApproved}
            orgDoc={orgDoc}
            isOrgAdmin={isOrgAdmin}
            isInternalAdmin={isInternalAdmin}
            isEnterprise={isEnterprise}
          />
        ),
      });
    }
    if (isEnterprise) {
      list.push({
        name: "Enterprise settings",
        component: (
          <EnterpriseSettings
            institutionalApproved={institutionalApproved}
            orgDoc={orgDoc}
            isOrgAdmin={isOrgAdmin}
            isEnterprise={isEnterprise}
          />
        ),
      });
    }
    if (isEnterprise) {
      list.push({ name: "Export", component: <ExportControls /> });
    }
    if (isInternalAdmin) {
      list.push({ name: "Internal admin", component: <InternalAdminPanel /> });
    }
    list.push({
      name: "Feedback",
      component: (
        <InstitutionalFeedback
          institutionalApproved={institutionalApproved}
          licenseSlug={licenseSlug}
        />
      ),
    });
    list.push({
      name: "Support Chat",
      component: (
        <InstituteToAdminChat institutionalApproved={institutionalApproved} />
      ),
    });
    list.push({
      name: "Student Chat",
      component: (
        <StudentChatSection institutionalApproved={institutionalApproved} />
      ),
    });
    list.push(...BOTTOM_TABS);
    // Restrict visible tabs by allowedOptions (assigned admins see only their options; owner / legacy see all)
    if (isOrgAdmin && Array.isArray(allowedOptions)) {
      if (allowedOptions.length === 0) {
        return [
          {
            name: "No access",
            component: (
              <div className="dashboardSkeleton__noAccess">
                <p>You don’t have access to any dashboard sections.</p>
                <p>Contact your organization admin to request access.</p>
              </div>
            ),
          },
        ];
      }
      const allowedSet = new Set(allowedOptions);
      return list.filter((tab) => {
        const slug = tabNameToSlug(tab.name);
        // Main admins always keep Org admins so they can manage sub-admins
        if (slug === "org-admins" && isMainAdmin) return true;
        // Material Configuration is required for every sub-admin (main admins don't get this tab)
        if (slug === COURSE_CONFIG_SLUG && isSubAdmin && !isMainAdmin) {
          return true;
        }
        return allowedSet.has(slug);
      });
    }
    return list;
  }, [
    isOrgAdmin,
    isMainAdmin,
    isSubAdmin,
    isEnterprise,
    isInternalAdmin,
    institutionalApproved,
    orgDoc,
    allowedOptions,
    licenseSlug,
  ]);

  const style = {};
  if (theme.primary) style["--skeleton-primary"] = theme.primary;
  if (theme.sidebarActive)
    style["--skeleton-sidebar-active"] = theme.sidebarActive;
  if (theme.sidebarBtnBorder)
    style["--skeleton-sidebar-btn-border"] = theme.sidebarBtnBorder;
  if (theme.cardShadow) style["--skeleton-card-shadow"] = theme.cardShadow;
  if (theme.cardAlt1) style["--skeleton-card-alt-1"] = theme.cardAlt1;
  if (theme.cardAlt2) style["--skeleton-card-alt-2"] = theme.cardAlt2;
  if (theme.cardAlt3) style["--skeleton-card-alt-3"] = theme.cardAlt3;
  if (theme.bg) {
    style["--skeleton-bg"] = theme.bg;
    style["--skeleton-bg-panel"] = theme.bgPanel ?? theme.bg;
  }

  // Sync active tab from URL (when on user-detail route, keep "All users" as active)
  useEffect(() => {
    if (detailUserId) {
      setActiveTab("All users");
      return;
    }
    if (!nameParam) {
      setActiveTab(TABS[0]?.name || "Dashboard");
      return;
    }
    const matched = matchTabBySlug(nameParam, TABS);
    if (matched) {
      setActiveTab(matched.name);
    } else {
      setActiveTab(TABS[0]?.name || "Dashboard");
    }
  }, [nameParam, detailUserId, TABS]);

  const handleTabClick = (tab) => {
    const now = Date.now();
    const { name: lastName, time: lastTime } = lastTabClickRef.current;
    if (lastName === tab.name && now - lastTime < 400) return;
    if (activeTab === tab.name) return;
    lastTabClickRef.current = { name: tab.name, time: now };
    setActiveTab(tab.name);
    const slug = nameToSlug(tab.name);
    const isDashboard = tab.name === "Dashboard";
    navigate(
      isDashboard
        ? `/dashboard/${licenseSlug}`
        : `/dashboard/${licenseSlug}/${slug}`,
    );
    if (typeof window !== "undefined" && window.innerWidth <= 1250) {
      setIsSidebarOpen(false);
    }
  };

  const handleLogout = () => {
    void logoutToGuest(navigate);
  };

  useEffect(() => {
    if (userId) {
      const userDocRef = doc(firestore, "users", userId);
      const unsub = onSnapshot(userDocRef, (snap) => {
        if (snap.exists()) setUserName(snap.data().name || "");
      });
      return () => unsub();
    }
  }, [userId]);

  // Org doc id: owners use their uid; main/sub admins use instituteId set at login.
  // Never use only userId — sub-admin professors would miss the org doc and get
  // incorrectly locked (pointer-events: none) across the whole dashboard.
  const orgIdForApproval =
    (typeof window !== "undefined"
      ? localStorage.getItem("instituteId")
      : null) ||
    orgDoc?.id ||
    userId;

  useEffect(() => {
    if (
      !orgIdForApproval ||
      (licenseSlug !== "advanced" && licenseSlug !== "enterprise")
    ) {
      setInstitutionalApproved(null);
      setInstitutionalStatus(null);
      return;
    }
    const institutionalRef = doc(firestore, "Institutional", orgIdForApproval);
    const unsub = onSnapshot(
      institutionalRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const raw = data.approved;
          const approved = raw === "approved" || raw === true;
          const status =
            raw === "approved" || raw === true
              ? "approved"
              : raw === "rejected"
                ? "rejected"
                : raw === "expired"
                  ? "expired"
                  : "pending";
          setInstitutionalApproved(approved);
          setInstitutionalStatus(status);
          if (approved) {
            setInstitutionalModalDismissed(false);
            const alreadySeen = data.activatedModalSeen === true;
            setActivatedModalSeenFromDoc(alreadySeen);
          } else {
            setActivatedModalSeenFromDoc(false);
          }
        } else {
          setInstitutionalApproved(false);
          setInstitutionalStatus(null);
          setActivatedModalSeenFromDoc(false);
        }
      },
      (err) => {
        console.error("Institutional snapshot error:", err);
        setInstitutionalApproved(false);
        setInstitutionalStatus(null);
      },
    );
    return () => unsub();
  }, [orgIdForApproval, licenseSlug]);

  useEffect(() => {
    const fetchRandomProduct = async () => {
      try {
        const deviceOfTheDayRef = doc(firestore, "deviceOftheDay", "current");
        const deviceOfTheDaySnap = await getDoc(deviceOfTheDayRef);
        if (deviceOfTheDaySnap.exists()) {
          const { deviceId } = deviceOfTheDaySnap.data();
          const productRef = doc(firestore, "products", deviceId);
          const productSnap = await getDoc(productRef);
          if (productSnap.exists()) {
            setRandomProduct({ id: productSnap.id, ...productSnap.data() });
          }
        }
      } catch (err) {
        console.error("Error fetching device of the day:", err);
      }
    };
    fetchRandomProduct();
  }, []);

  const handleSectionClick = (section) => {
    if (institutionalApproved === false) return;
    if (section.path) navigate(section.path);
  };

  const handleDeviceNavigate = (productId) => {
    if (institutionalApproved === false) return;
    if (productId) navigate(`/device-introduction/${productId}`);
  };

  useEffect(() => {
    const savedModal = sessionStorage.getItem("dashboardSearchModalOpen");
    const savedQuery = sessionStorage.getItem("dashboardSearchQuery");
    if (savedModal === "true") setIsModalOpen(true);
    if (savedQuery) setSearchQuery(savedQuery);
    setIsRestoring(false);
  }, []);

  useEffect(() => {
    if (institutionalApproved === false && isModalOpen) setIsModalOpen(false);
  }, [institutionalApproved, isModalOpen]);

  useEffect(() => {
    if (!isRestoring) {
      sessionStorage.setItem(
        "dashboardSearchModalOpen",
        isModalOpen.toString(),
      );
      sessionStorage.setItem("dashboardSearchQuery", searchQuery);
    }
  }, [isModalOpen, searchQuery, isRestoring]);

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
      return result?.data?.text || "No response available.";
    } catch (err) {
      console.error(err);
      throw err;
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
          if (institutionalApprovedRef.current === true) setIsModalOpen(true);
          setIsSearching(false);
          return;
        }
        if (institutionalApprovedRef.current !== true) {
          setIsSearching(false);
          return;
        }
        setIsSearching(true);
        setIsModalOpen(true);
        setSearchError(null);
        setChatGPTResponse("");
        setChatGPTError(null);
        setSearchResults([]);
        const exactQuery = queryText.trim();
        let chatGPTResponseTemp = "";
        const newResults = [];
        const chatGPTPromise =
          exactQuery.length >= 3
            ? fetchChatGPTResponse(queryText)
                .then((r) => {
                  chatGPTResponseTemp = r;
                  setChatGPTResponse(r);
                })
                .catch(() => setChatGPTError("Failed to fetch ChatGPT response."))
            : Promise.resolve();

        const [coursesSnapshot, productsSnapshot] = await Promise.all([
          getDocs(query(collection(firestore, "courses"), limit(50))),
          getDocs(query(collection(firestore, "products"), limit(50))),
        ]);

        for (const d of coursesSnapshot.docs) {
          const data = { id: d.id, ...d.data() };
          if (data.isDeleted) continue;
          const title = data.courseTitle || data.title || "";
          if (title.toLowerCase().includes(exactQuery.toLowerCase())) {
            const r = {
              type: "Course",
              data,
              path: `/course-introduction/${d.id}/search`,
              matchedSnippet: getSnippet(title, exactQuery),
            };
            setSearchResults((prev) => [...prev, r]);
            newResults.push(r);
          }
        }

        for (const d of productsSnapshot.docs) {
          const data = { id: d.id, ...d.data() };
          if (data.isDeleted) continue;
          const name = data.productName || "";
          const description = stripHTML(data.description || "");
          const topicInfo = stripHTML(data.topicInformation || "");
          if (
            name.toLowerCase().includes(exactQuery.toLowerCase()) ||
            description.toLowerCase().includes(exactQuery.toLowerCase()) ||
            topicInfo.toLowerCase().includes(exactQuery.toLowerCase())
          ) {
            const matchedField = name
              .toLowerCase()
              .includes(exactQuery.toLowerCase())
              ? name
              : description.toLowerCase().includes(exactQuery.toLowerCase())
                ? description
                : topicInfo;
            const r = {
              type: "Device",
              data,
              path: `/device-introduction/${d.id}/search`,
              matchedSnippet: getSnippet(matchedField, exactQuery),
            };
            setSearchResults((prev) => [...prev, r]);
            newResults.push(r);
          }
        }

        const design = (c) => c.design || "a";
        for (const courseDoc of coursesSnapshot.docs) {
          const courseData = { id: courseDoc.id, ...courseDoc.data() };
          if (courseData.isDeleted) continue;
          const courseId = courseDoc.id;
          const courseTitle = courseData.courseTitle || courseData.title || "";
          const chaptersSnap = await getDocs(
            query(
              collection(firestore, "courses", courseId, "chapters"),
              limit(20),
            ),
          );
          for (const chDoc of chaptersSnap.docs) {
            const chData = { id: chDoc.id, ...chDoc.data() };
            const chapterTitle = chData.title || "";
            if (chapterTitle.toLowerCase().includes(exactQuery.toLowerCase())) {
              const r = {
                type: "Chapter",
                data: { ...chData, courseId, courseTitle },
                path: `/course-introduction/${courseId}/search`,
                matchedSnippet: getSnippet(chapterTitle, exactQuery),
              };
              setSearchResults((prev) => [...prev, r]);
              newResults.push(r);
            }
            const topicsSnap = await getDocs(
              query(
                collection(
                  firestore,
                  "courses",
                  courseId,
                  "chapters",
                  chDoc.id,
                  "chapterTopics",
                ),
                limit(20),
              ),
            );
            for (const topicDoc of topicsSnap.docs) {
              const topicData = { id: topicDoc.id, ...topicDoc.data() };
              const topicContent = topicData.topicContent || [];
              for (const content of topicContent) {
                if (content.htmlContent) {
                  const plain = stripHTML(content.htmlContent);
                  if (plain.toLowerCase().includes(exactQuery.toLowerCase())) {
                    const r = {
                      type: "Topic",
                      data: {
                        ...topicData,
                        courseId,
                        chapterId: chDoc.id,
                        courseTitle,
                        chapterTitle: chData.title,
                        matchedSnippet: getSnippet(plain, exactQuery),
                        fullSnippet: plain,
                      },
                      path: `/course-details/${design(courseData)}/${courseId}/${chDoc.id}/${topicDoc.id}/search`,
                    };
                    setSearchResults((prev) => [...prev, r]);
                    newResults.push(r);
                    break;
                  }
                }
              }
            }
          }
        }

        for (const productDoc of productsSnapshot.docs) {
          const productData = { id: productDoc.id, ...productDoc.data() };
          const productId = productDoc.id;
          const productName = (productData.productName || "").toLowerCase();
          const deviceMatch =
            exactQuery.toLowerCase().includes(productName.split(" ")[0]) ||
            productName.includes(
              exactQuery.toLowerCase().split(" ").slice(0, -1).join(" "),
            );
          const words = exactQuery.trim().toLowerCase().split(" ");
          const possibleTopicWord = words[words.length - 1];
          const topicObj = deviceTopics.find(
            (t) =>
              t.title.toLowerCase() === possibleTopicWord ||
              t.topic.toLowerCase() === possibleTopicWord,
          );
          if (topicObj && deviceMatch) {
            const subSnap = await getDocs(
              query(
                collection(firestore, "products", productId, topicObj.topic),
                limit(20),
              ),
            );
            for (const subDoc of subSnap.docs) {
              const sub = subDoc.data();
              const topicsArray = sub.topics || [];
              let fullPlain = "";
              let matchedSnippet = "";
              for (const topicItem of topicsArray) {
                if (topicItem && typeof topicItem.htmlContent === "string") {
                  const plain = stripHTML(topicItem.htmlContent);
                  fullPlain += " " + plain;
                  if (plain.toLowerCase().includes(exactQuery.toLowerCase())) {
                    matchedSnippet = getSnippet(plain, exactQuery);
                    break;
                  }
                }
              }
              if (matchedSnippet) {
                const r = {
                  type: "Device Topic",
                  data: {
                    ...sub,
                    productId,
                    productName: productData.productName,
                    topicTitle: topicObj.title,
                    matchedSnippet,
                    fullSnippet: fullPlain.trim(),
                  },
                  path: `/device-introduction/${productId}/search`,
                };
                setSearchResults((prev) => [...prev, r]);
                newResults.push(r);
              }
            }
          }
        }

        await chatGPTPromise;
        searchCache.set(cacheKey, {
          searchResults: newResults,
          chatGPTResponse: chatGPTResponseTemp,
        });
        setIsSearching(false);
      }, 600),
    [searchCache],
  );

  const handleSearch = (e) => {
    if (e.key === "Enter") {
      if (institutionalApproved === false) return;
      setIsSearching(true);
      debouncedSearch(searchQuery);
    }
  };

  useEffect(() => {
    return () => debouncedSearch.cancel();
  }, [debouncedSearch]);

  const closeModal = () => {
    setIsModalOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    setChatGPTResponse("");
    setChatGPTError(null);
    setExpandedSnippets({});
    setIsSearching(false);
    sessionStorage.removeItem("dashboardSearchModalOpen");
    sessionStorage.removeItem("dashboardSearchQuery");
  };

  const handleSuggestionClick = (result) => {
    navigate(result.path);
    closeModal();
  };

  const toggleSnippet = (index, type) => {
    setExpandedSnippets((prev) => ({
      ...prev,
      [`${type}-${index}`]: !prev[`${type}-${index}`],
    }));
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1250) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Material Configuration is always interactive for sub-admin professors —
  // they must be able to select/assign materials without waiting on org approval.
  const isCourseConfigTab = activeTab === MATERIAL_CONFIG_TAB_NAME;
  const isInstitutionalLocked =
    institutionalApproved === false && !isCourseConfigTab;
  const activeContent =
    activeTab === "Dashboard" ? (
      <InstitutionalDashboard
        licenseLabel={licenseLabel}
        institutionalApproved={institutionalApproved}
      />
    ) : activeTab === "Seat control" ? (
      <SeatControl institutionalApproved={institutionalApproved} />
    ) : activeTab === "All users" && !detailUserId ? (
      <AllUsers
        institutionalApproved={institutionalApproved}
        licenseSlug={licenseSlug}
      />
    ) : activeTab === "All users" && detailUserId ? (
      <UserDetailsPage
        userId={detailUserId}
        licenseSlug={licenseSlug}
        onBack={() =>
          navigate(`/dashboard/${licenseSlug}/all-users`, { replace: true })
        }
      />
    ) : activeTab === "Analytics" ? (
      <AnalyticsVisibility />
    ) : activeTab === "Export" ? (
      <ExportControls />
    ) : detailUserId ? (
      <UserDetailsPage
        userId={detailUserId}
        licenseSlug={licenseSlug}
        onBack={() =>
          navigate(`/dashboard/${licenseSlug}/all-users`, { replace: true })
        }
      />
    ) : activeTab === "Org admins" ? (
      <OrgAdmins
        institutionalApproved={institutionalApproved}
        orgDoc={orgDoc}
        isOrgAdmin={isOrgAdmin}
        isInternalAdmin={isInternalAdmin}
        isEnterprise={isEnterprise}
      />
    ) : isCourseConfigTab ? (
      <CourseConfiguration isEnterprise={isEnterprise} />
    ) : activeTab === "Enterprise settings" ? (
      <EnterpriseSettings
        institutionalApproved={institutionalApproved}
        orgDoc={orgDoc}
        isOrgAdmin={isOrgAdmin}
        isEnterprise={isEnterprise}
      />
    ) : activeTab === "Internal admin" ? (
      <InternalAdminPanel />
    ) : activeTab === "Feedback" ? (
      <InstitutionalFeedback
        institutionalApproved={institutionalApproved}
        licenseSlug={licenseSlug}
      />
    ) : activeTab === "Support Chat" ? (
      <InstituteToAdminChat institutionalApproved={institutionalApproved} />
    ) : activeTab === "Student Chat" ? (
      <StudentChatSection institutionalApproved={institutionalApproved} />
    ) : (
      (TABS.find((t) => t.name === activeTab)?.component ?? (
        <InstitutionalDashboard
          licenseLabel={licenseLabel}
          institutionalApproved={institutionalApproved}
        />
      ))
    );

  const isInstitutionalNotApproved = institutionalApproved === false;
  const showInstitutionalModal =
    institutionalStatus === "pending" && !institutionalModalDismissed;
  const showRejectedModal =
    institutionalStatus === "rejected" && !institutionalModalDismissed;
  const showExpiredModal =
    institutionalStatus === "expired" && !institutionalModalDismissed;
  const showActivatedModal =
    institutionalApproved === true && !activatedModalSeenFromDoc;

  return (
    <div
      className="dashboardSkeleton"
      style={style}
      data-license={licenseSlug}
      data-institutional-locked={isInstitutionalLocked ? "true" : undefined}
    >
      {showInstitutionalModal && (
        <div className="institutionalReviewOverlay">
          <div className="institutionalReviewModal">
            <button
              type="button"
              className="institutionalReviewModalClose"
              onClick={() => setInstitutionalModalDismissed(true)}
              aria-label="Close"
            >
              ✕
            </button>
            <h2 className="institutionalReviewTitle">
              INSTITUTIONAL REVIEW IN
              <br />
              PROGRESS...
            </h2>
            <div className="institutionalReviewBody">
              <p>
                You are currently viewing your{" "}
                <span className="institutionalReviewHighlight">
                  Temporary Institutional Dashboard
                </span>
                .
              </p>
              <p>
                Your submission has been received and is under review by the
                BMEssentia team.
              </p>
              <p>
                During this period, this dashboard remains read-only and
                reflects the operational structure your institution will operate
                within once activated.
              </p>
              <p>Please wait for a confirmation email from our team.</p>
              <p>
                You will be contacted to schedule a short alignment meeting to
                finalize
              </p>
              <ul className="institutionalReviewList">
                <li>License structure</li>
                <li>Access configuration</li>
                <li>Learning pathways and next steps.</li>
              </ul>
              <p className="institutionalReviewFlow">
                Submission Received <span>→</span> Review &amp; Alignment{" "}
                <span>→ </span>
                Activation
              </p>
              <p className="institutionalReviewDisclaimer">
                Reviews are typically completed within{" "}
                <span>2-3 working days.</span>
              </p>
            </div>
            <div className="institutionalReviewButton_text_mained">
              <div className="institutionalReviewButton_text">
                <button
                  type="button"
                  className="institutionalReviewButton"
                  onClick={() => {
                    if (institutionalApproved === true) return;
                  }}
                  disabled
                  aria-disabled="true"
                >
                  Enter Institutional Workspace
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showRejectedModal && (
        <div className="institutionalReviewOverlay">
          <div className="institutionalReviewModal institutionalRejectedModal">
            <button
              type="button"
              className="institutionalReviewModalClose"
              onClick={() => setInstitutionalModalDismissed(true)}
              aria-label="Close"
            >
              ✕
            </button>
            <h2 className="institutionalReviewTitle institutionalRejectedTitle">
              APPLICATION
              <br />
              REJECTED
            </h2>
            <div className="institutionalReviewBody">
              <p>
                Your institutional application has been reviewed and{" "}
                <span className="institutionalReviewHighlight">rejected</span>{" "}
                by the BMEssentia team.
              </p>
              <p>
                If you believe this was made in error or would like to discuss
                your application further, please contact our team.
              </p>
              <p className="institutionalReviewDisclaimer">
                You can submit a new application or reach out to us for support.
              </p>
            </div>
            <div className="institutionalReviewButton_text_mained">
              <div className="institutionalReviewButton_text">
                <button
                  type="button"
                  className="institutionalReviewButton"
                  onClick={() => setInstitutionalModalDismissed(true)}
                  aria-label="Close"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showExpiredModal && (
        <div className="institutionalReviewOverlay">
          <div className="institutionalReviewModal institutionalExpiredModal">
            <button
              type="button"
              className="institutionalReviewModalClose"
              onClick={() => setInstitutionalModalDismissed(true)}
              aria-label="Close"
            >
              ✕
            </button>
            <h2 className="institutionalReviewTitle institutionalExpiredTitle">
              CONTRACT
              <br />
              EXPIRED
            </h2>
            <div className="institutionalReviewBody">
              <p>
                Your institutional contract has{" "}
                <span className="institutionalReviewHighlight">expired</span>.
              </p>
              <p>
                Your previous license period has ended. To continue using the
                institutional workspace, our team will need to renew your
                contract.
              </p>
              <p className="institutionalReviewDisclaimer">
                Please contact the BMEssentia team to discuss renewal and a new
                contract duration. You can also submit a new application if
                needed.
              </p>
            </div>
            <div className="institutionalReviewButton_text_mained">
              <div className="institutionalReviewButton_text">
                <button
                  type="button"
                  className="institutionalReviewButton"
                  onClick={() => setInstitutionalModalDismissed(true)}
                  aria-label="Close"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showActivatedModal && (
        <div className="institutionalReviewOverlay">
          <div className="institutionalReviewModal institutionalActivatedModal">
            <button
              type="button"
              className="institutionalReviewModalClose"
              onClick={async () => {
                setActivatedModalSeenFromDoc(true);
                if (userId) {
                  try {
                    const institutionalRef = doc(
                      firestore,
                      "Institutional",
                      userId,
                    );
                    await updateDoc(institutionalRef, {
                      activatedModalSeen: true,
                    });
                  } catch (err) {
                    console.error("Error saving activatedModalSeen:", err);
                  }
                }
              }}
              aria-label="Close"
            >
              ✕
            </button>
            {isEnterprise ? (
              <>
                <h2 className="institutionalReviewTitle institutionalActivatedTitle">
                  Enterprise Access <br /> Activated <span>.</span>
                </h2>
                <p className="institutionalActivatedSubtitle institutionalActivatedSubtitleShrikhand">
                  Your{" "}
                  <span className="institutionalReviewHighlight">
                    ENTERPRISE
                  </span>{" "}
                  <span className="institutionalReviewHighlight">BME</span>
                  ssentia . license is now live.
                </p>
                <p className="institutionalActivatedBody">
                  This workspace delivers enterprise-level visibility,
                  analytics, reporting, and governance, enabling leadership
                  teams to oversee learning performance, engagement trends, and
                  institutional outcomes. without altering the learner
                  experience.
                </p>
              </>
            ) : (
              <>
                <h2 className="institutionalReviewTitle institutionalActivatedTitle">
                  Institutional Access <br /> Activated <span>.</span>
                </h2>
                <p className="institutionalActivatedSubtitle">
                  Your{" "}
                  <span className="institutionalReviewHighlight">ADVANCED</span>{" "}
                  <span className="institutionalReviewHighlight">BME</span>
                  ssentia . license is now live
                </p>
                <p className="institutionalActivatedBody">
                  This workspace is your institution's central operational
                  environment for managing learners, monitoring progress,
                  issuing certifications, and enforcing learning pathways. All
                  within a structured, controlled framework.
                </p>
              </>
            )}
            <div className="institutionalReviewButton_text_mained">
              <div className="institutionalReviewButton_text">
                <button
                  type="button"
                  className="institutionalReviewButton"
                  onClick={async () => {
                    setActivatedModalSeenFromDoc(true);
                    if (userId) {
                      try {
                        const institutionalRef = doc(
                          firestore,
                          "Institutional",
                          userId,
                        );
                        await updateDoc(institutionalRef, {
                          activatedModalSeen: true,
                        });
                      } catch (err) {
                        console.error("Error saving activatedModalSeen:", err);
                      }
                    }
                  }}
                >
                  Enter Institutional Workspace
                </button>
              </div>
            </div>
            <div className="institutionalActivatedMeta">
              <p className="institutionalActivatedMetaRow">
                Status<span className="institutionalActivatedMetaLabel"></span>
                <span className="institutionalActivatedMetaValue">
                  Fully Active
                </span>
              </p>
              <p className="institutionalActivatedMetaRow">
                License{" "}
                <span className="institutionalActivatedMetaLabel"></span>
                <span className="institutionalActivatedMetaValue">
                  {isEnterprise
                    ? "Enterprise Institutional Access"
                    : "Advanced Institutional Access"}
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="skelotonPrent">
        {isSidebarOpen && (
          <button
            type="button"
            className="dashboardSkeleton__sidebarOverlay"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close sidebar"
          />
        )}
        {/* Left sidebar - original skeleton design, clickable for content switching */}
        <aside
          id="dashboard-sidebar"
          className={`dashboardSkeleton__left ${
            isSidebarOpen ? "dashboardSkeleton__left--open" : ""
          }`}
        >
          <button
            type="button"
            className="dashboardSkeleton__sidebarClose"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <span aria-hidden="true">✕</span>
          </button>
          <div className="dashboardSkeleton__leftLogo">
            <img
              src={leftLogoUrl}
              alt={showOrgBranding ? "Organization logo" : "BMEssentia"}
              className="dashboardSkeleton__leftLogoImg"
            />
          </div>
          <div className="dashboardSkeleton__leftButtons">
            {TABS.map((tab) => (
              <div
                key={tab.name}
                role="button"
                tabIndex={0}
                onClick={() => handleTabClick(tab)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleTabClick(tab);
                  }
                }}
                className={`dashboardSkeleton__leftBtn ${
                  activeTab === tab.name ? "dashboardSkeleton__leftBtn--active" : ""
                }`}
              >
                <div className="buttonSkeleton">
                  <button type="button">{tab.name}</button>
                </div>
              </div>
            ))}
          </div>
          <div className="skeletonName">
            <p>{licenseLabel}.</p>
            <p>{currentYear} BMEssentia L.L.C, All Rights Reserved.</p>
            <div className="sheltoon_name_behind_logo">
              <img src={logo1} alt="" />
            </div>
          </div>
          <div className="dashboardSkeleton__leftLogoutWrap">
            <button
              type="button"
              className="dashboardSkeleton__leftLogout"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </aside>

        {/* Right: search + body */}
        <div className="dashboardSkeleton__right">
          <div className="dashboardSkeleton__searchRow">
            <button
              type="button"
              className={`dashboardSkeleton__hamburger ${
                isSidebarOpen ? "dashboardSkeleton__hamburger--open" : ""
              }`}
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              aria-label={isSidebarOpen ? "Close sidebar" : "Open sidebar"}
              aria-controls="dashboard-sidebar"
              aria-expanded={isSidebarOpen}
            >
              <span className="dashboardSkeleton__hamburgerBox" aria-hidden="true">
                <span className="dashboardSkeleton__hamburgerLine" />
                <span className="dashboardSkeleton__hamburgerLine" />
                <span className="dashboardSkeleton__hamburgerLine" />
              </span>
            </button>
            <div
              className="dashboardSkeleton__searchBarPlaceholder"
              aria-hidden="true"
            />
            <div className="dashboardSkeleton__searchUserName">
              <p>{truncateTextName(userName)}</p>
            </div>
          </div>

          <div className="dashboardSkeleton__body dashboardSkeleton__body--fullWidth">
            <main className="dashboardSkeleton__main">
              <div
                className="dashboardSkeleton__content dashboardSkeleton__contentLive"
                data-institutional-locked={
                  isInstitutionalLocked ? "true" : undefined
                }
                data-support-chat={
                  activeTab === "Support Chat" ? "true" : undefined
                }
                data-student-chat={
                  activeTab === "Student Chat" ? "true" : undefined
                }
              >
                <EnterpriseFeatureTogglesProvider license={licenseSlug}>
                  {activeContent}
                </EnterpriseFeatureTogglesProvider>
              </div>
            </main>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="modalOverlay">
          <div className="modalContent">
            <div className="modalHeader">
              <h2 className="modalTitle">Search Results</h2>
              <button
                type="button"
                className="modalCloseBtn"
                onClick={closeModal}
              >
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
                    <h3 className="modalSectionTitle">
                      About &quot;{searchQuery}&quot;
                    </h3>
                    <div className="modalResultItem">
                      <p className="modalResultSnippet">{chatGPTResponse}</p>
                    </div>
                  </div>
                ) : null}
                {["Course", "Device", "Chapter", "Topic", "Device Topic"].map(
                  (type) => {
                    const typeResults = searchResults.filter(
                      (r) => r.type === type,
                    );
                    if (typeResults.length === 0) return null;
                    return (
                      <div key={type} className="modalSection">
                        <h3 className="modalSectionTitle">{type}s</h3>
                        <div className="modalResultList">
                          {typeResults.map((result, index) => (
                            <div
                              key={`${type}-${index}`}
                              className="modalResultItem"
                              onClick={() => handleSuggestionClick(result)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ")
                                  handleSuggestionClick(result);
                              }}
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
                                          "Section Content"}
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
                                        : `Devices > ${result.data.productName} > ${result.data.topicTitle}`}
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
                                    result.data.matchedSnippet ||
                                    ""
                                  ).length > 100 && (
                                    <div className="seemoreButtonSearch">
                                      <button
                                        type="button"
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
            {searchResults.length === 0 &&
              !isSearching &&
              !isRestoring &&
              !chatGPTResponse &&
              !searchError && (
                <p className="loadingSearch">
                  No results found for &quot;{searchQuery}&quot;.
                </p>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
