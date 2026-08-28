import "./userDashboard.css";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import Slider from "react-slick";
import { useEffect, useMemo, useState } from "react";
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  orderBy,
  limit,
  setDoc,
} from "firebase/firestore";
import trend from "../../assets/trend.png";
import books from "../../assets/books.svg";
import devices from "../../assets/devicesCompleted.svg";
import quizComplete from "../../assets/quizCompleted.svg";
import quiz from "../../assets/totalQuiz.svg";
import ProgressTrackingGraph from "./progressTracking/progressTracking";
import { firestore } from "../../firebase";
import ActiveCoursesSliders from "./activeCourses/activeCourses";
import { buildStyles, CircularProgressbar } from "react-circular-progressbar";
import { Link, useNavigate } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";
import LoaderMain from "../../customComponents/loader/loader";
import ProductTour from "../../customComponents/ProductTour/ProductTour";
import { useEnterpriseFeatureTogglesContext } from "../../contexts/EnterpriseFeatureTogglesContext";
import { useUserPrebuildStack } from "../../hooks/useUserPrebuildStack";
import {
  SUBJECT_SUBCOLLECTION_BY_TYPE,
  buildBoardRoomParams,
  getActiveEnrollmentItems,
  loadActiveCohort,
  sortCohortsByNextLecture,
} from "../../Tutor/utils/tutoringCohortUtils";
import {
  getCourseDisplayTitle,
  courseTitleInStack,
  courseTitlesMatch,
} from "../../utils/courseTitles";
import {
  getDeviceContentProgress,
  repairUserDeviceCompletionFlags,
} from "../../utils/deviceCompletion";

function norm(s) {
  return (s || "").trim();
}

function deviceNameInStack(stackData, productName) {
  if (!stackData) return true;
  const t = norm(productName);
  if (!t) return false;
  return (stackData.devices || []).some((d) => norm(d) === t);
}

function bmessentialsInStack(stackData, moduleId, moduleTitle = "") {
  if (!stackData) return true;
  const list = stackData.bmessentials || [];
  const id = norm(String(moduleId));
  const title = norm(String(moduleTitle));
  return list.some((x) => {
    const s = norm(String(x));
    return s === id || (!!title && (s === title || courseTitlesMatch(x, title)));
  });
}

function bmessenceInStack(stackData, moduleId, moduleTitle = "") {
  if (!stackData) return true;
  const list = stackData.bmessence || [];
  const id = norm(String(moduleId));
  const title = norm(String(moduleTitle));
  return list.some((x) => {
    const s = norm(String(x));
    return s === id || (!!title && (s === title || courseTitlesMatch(x, title)));
  });
}

/** Same normalization as bmessentials-series / Active BMEssentials fetch. */
function normalizeBmessentialModules(rawModules) {
  const normalizedModules = rawModules.map((m) => {
    if (m.type === "slot") {
      const video = m.video || {};
      return {
        id: m.id,
        type: "slot",
        title: video.title,
        thumbnailUrl: video.thumbnailUrl,
        videoUrl: video.videoUrl,
        videoDuration: video.videoDuration,
        description: video.description,
        skillsHtml: video.skillsHtml,
        tagIds: video.tagIds,
        pdf: m.pdf || null,
      };
    }
    if (m.type === "video") {
      return {
        id: m.id,
        type: "video",
        title: m.title,
        thumbnailUrl: m.thumbnailUrl,
        videoUrl: m.videoUrl,
        videoDuration: m.videoDuration,
        description: m.description,
        skillsHtml: m.skillsHtml,
        tagIds: m.tagIds,
        pdf: null,
      };
    }
    if (m.type === "pdf") {
      return {
        id: m.id,
        type: "pdf",
        title: m.title,
        thumbnailUrl: m.thumbnailUrl,
        description: m.description,
        skillsHtml: m.skillsHtml,
        tagIds: m.tagIds,
        pdf: m.pdf || {
          pdfUrl: m.pdfUrl,
          pageCount: m.pageCount,
          fileName: m.fileName,
        },
      };
    }
    return null;
  });
  return normalizedModules.filter(
    (m) =>
      m && m.id && (m.title || m.thumbnailUrl || m.videoUrl || m.pdf?.pdfUrl),
  );
}

function bmessentialsVideoPdfPercents(mod, videoProgressSnap, pdfProgressSnap) {
  let videoProgressPercent = 0;
  if (videoProgressSnap.exists()) {
    videoProgressPercent = Number(
      videoProgressSnap.data().progressPercent ?? 0,
    );
  }
  let pdfProgressPercent = 0;
  if (pdfProgressSnap.exists()) {
    const data = pdfProgressSnap.data() || {};
    if (data.completed === true) {
      pdfProgressPercent = 100;
    } else {
      const total = Number(mod?.pdf?.pageCount ?? mod?.pageCount ?? 0);
      const last = Number(data.lastReadPageIndex ?? -1);
      if (total > 0 && last >= 0) {
        const raw = ((last + 1) / total) * 100;
        pdfProgressPercent = Math.min(100, Math.max(0, Math.round(raw)));
        if (raw > 0 && pdfProgressPercent === 0) pdfProgressPercent = 1;
      }
    }
  }
  return { videoProgressPercent, pdfProgressPercent };
}

/**
 * Completed: video 100% and PDF ≥90% when the module has both; video-only → 100% video;
 * PDF-only → ≥90% PDF.
 * Active (separate checks, not merged): ≥90% on video or PDF, any started progress on either track,
 * or video-only module at 100% (still listed for Continue). Bar width still uses max(video, pdf).
 */
function bmessentialsModuleCompletionFlags(
  mod,
  videoProgressPercent,
  pdfProgressPercent,
) {
  const isPdfOnly = mod.type === "pdf";
  const hasPdf = !!(mod.pdf?.pdfUrl || mod.pdf?.pdf) || isPdfOnly;
  const hasVideo = !isPdfOnly && !!(mod.videoUrl || mod.videoDuration);

  let isCompleted = false;
  if (isPdfOnly) {
    isCompleted = pdfProgressPercent >= 90;
  } else if (hasVideo && hasPdf) {
    isCompleted = videoProgressPercent >= 100 && pdfProgressPercent >= 90;
  } else if (hasVideo) {
    isCompleted = videoProgressPercent >= 100;
  } else {
    isCompleted = pdfProgressPercent >= 90;
  }

  const started = videoProgressPercent > 0 || pdfProgressPercent > 0;
  const videoMeetsActiveThreshold = videoProgressPercent >= 90;
  const pdfMeetsActiveThreshold = pdfProgressPercent >= 90;

  const isActive =
    (!isCompleted &&
      (started || videoMeetsActiveThreshold || pdfMeetsActiveThreshold)) ||
    (hasVideo && !hasPdf && videoProgressPercent >= 100);

  const progressPercentRaw = Math.min(
    100,
    Math.max(0, Math.max(videoProgressPercent, pdfProgressPercent)),
  );

  return { isCompleted, isActive, progressPercentRaw };
}

export default function UserDashboard({
  dashboardTourCompleted,
  showLicenseBox,
  licenseLabel,
  institutionalApproved,
} = {}) {
  const userId = localStorage.getItem("uid");
  const currentYear = new Date().getFullYear();
  const [userData, setUserData] = useState({
    completedCourses: 0,
    completedDevices: 0,
    retakeQuizzes: 0,
    totalQuizzes: 0,
    completedBmessentials: 0,
    completedBmessence: 0,
  });
  const [savedCourses, setSavedCourses] = useState([]);
  const [activeDevices, setActiveDevices] = useState([]);
  const [activeCohorts, setActiveCohorts] = useState([]);
  const [trendingNews, setTrendingNews] = useState([]);
  const [bmeUpdates, setBmeUpdates] = useState([]);
  const [retakeQuizzesDetails, setRetakeQuizzesDetails] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingTrending, setIsLoadingTrending] = useState(true);
  const [isLoadingUpdates, setIsLoadingUpdates] = useState(true);
  const [isLoadingBmessentials, setIsLoadingBmessentials] = useState(true);
  const [isLoadingBmessence, setIsLoadingBmessence] = useState(true);
  const [isLoadingActiveDevices, setIsLoadingActiveDevices] = useState(true);
  const [isLoadingActiveCourses, setIsLoadingActiveCourses] = useState(true);
  const [isLoadingActiveCohorts, setIsLoadingActiveCohorts] = useState(true);
  const [activeBmessentialsModules, setActiveBmessentialsModules] = useState(
    [],
  );
  const [activeBmessenceModules, setActiveBmessenceModules] = useState([]);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [selectedUpdate, setSelectedUpdate] = useState(null);
  const [showCompletedCoursesDialog, setShowCompletedCoursesDialog] =
    useState(false);
  const [showCompletedDevicesDialog, setShowCompletedDevicesDialog] =
    useState(false);
  const [showCompletedBmessentialsDialog, setShowCompletedBmessentialsDialog] =
    useState(false);
  const [showCompletedBmessenceDialog, setShowCompletedBmessenceDialog] =
    useState(false);
  const [completedCoursesList, setCompletedCoursesList] = useState([]);
  const [completedDevicesList, setCompletedDevicesList] = useState([]);
  const [completedBmessentialsList, setCompletedBmessentialsList] = useState(
    [],
  );
  const [completedBmessenceList, setCompletedBmessenceList] = useState([]);
  const [showTour, setShowTour] = useState(false);
  const [userQuizEntries, setUserQuizEntries] = useState([]);
  const [courseIdToTitleMap, setCourseIdToTitleMap] = useState({});
  const [deviceIdToNameMap, setDeviceIdToNameMap] = useState({});
  const [completedCourseIdsList, setCompletedCourseIdsList] = useState([]);
  const [completedDeviceIdsList, setCompletedDeviceIdsList] = useState([]);
  const navigate = useNavigate();
  const { isEnterprise, featureToggles, organizationName, certificateConfig } =
    useEnterpriseFeatureTogglesContext();
  const { stackData, stackId, subscriptionPlan } = useUserPrebuildStack();
  const isYearlyUser = subscriptionPlan === "yearly";
  const allowExport = !isEnterprise || featureToggles.exportEnabled === true;
  const showAdvancedAnalytics =
    !isEnterprise || featureToggles.advancedAnalytics === true;
  const showOrgBranding =
    isEnterprise && featureToggles.orgBrandingOnDashboard === true;

  const tourSteps = [
    {
      selector: ".userDashboardTrendingContDemo",
      title: "Trending Now",
      description:
        "Your BME newspaper, the only place to stay updated with the latest and greatest developments in the world biomedical engineering",
      position: "bottom",
    },
    {
      selector: ".userDashbaordUpdatesBox",
      title: "Updates from BMEssentia Team",
      description:
        "Important announcements, new features, and platform improvements",
      position: "bottom",
    },
    {
      selector: ".userDashboardSavedDevicesBox",
      title: "Active Devices",
      description: "Medical devices you’re currently studying.",
      position: "right",
    },
    {
      selector: ".userDashboardSavedDevicesBoxCourse",
      title: "Active Courses",
      description: "Courses you’re currently studying",
      position: "left",
    },
    {
      selector: ".userDashboardBmessentialsSection",
      title: "Active BMEssentials",
      description:
        "Your in-progress BMEssentials modules with quick access to continue",
      position: "top",
    },
    {
      selector: ".userDashboardBmessenceSection",
      title: "Active BMEssence",
      description:
        "Your in-progress BMEssence guides with quick access to continue reading",
      position: "top",
    },
    {
      selector: ".preogreeBarDash",
      title: ". Progress Tracking Chart",
      description:
        "Visual overview of your daily, Weekley, monthly or yearly learning activity and course completion progress",
      position: "right",
    },
    {
      selector: ".activeCouresesDash",
      title: "Saved Courses & Devices",
      description:
        "Courses and Devices that you have saved for quick access later",
      position: "top",
    },
    {
      selector: ".activeCouresesDash .savedBmessentialsHeading",
      title: "Saved BMEssentials",
      description: "BMEssentials modules you’ve saved to revisit anytime",
      position: "top",
    },
    {
      selector: ".activeCouresesDash .savedBmessenceHeading",
      title: "Saved BMEssence",
      description: "BMEssence guides you’ve saved to revisit anytime",
      position: "top",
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
          Dashboard: true,
        },
        { merge: true },
      );
      console.log("Dashboard tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking dashboard tour as completed:", error);
    }
  };

  // Check tour status from userTutorial collection (skip when tour is disabled for this route, e.g. enterprise/advanced)
  useEffect(() => {
    if (dashboardTourCompleted) {
      setShowTour(false);
      return;
    }
    console.log("Checking tour status for user:", userId);
    const checkTourStatus = async () => {
      if (!userId) {
        console.warn("No user ID found, disabling tour");
        setShowTour(false);
        return;
      }

      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", userId);
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          console.log("userTutorials document data:", tutorialData);
          setShowTour(!tutorialData.Dashboard);
          console.log("Show tour set to:", !tutorialData.Dashboard);
        } else {
          console.warn("userTutorials document not found for user:", userId);
          setShowTour(true);
          console.log("Show tour set to true (no document found)");
        }
      } catch (error) {
        console.error("Error checking tour status:", error);
        setShowTour(true);
        console.log("Show tour set to true due to error");
      }
    };

    checkTourStatus();
  }, [userId, dashboardTourCompleted]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Tour is starting for user:", userId);
    } else {
      console.log("Tour is not shown for user:", userId);
    }
  }, [showTour, userId]);

  const truncateDescription = (description) => {
    return description.split(" ").slice(0, 10).join(" ") + "...";
  };

  const truncateNote = (note) => {
    return note.length > 30 ? note.slice(0, 30) + "..." : note;
  };

  const handleUpdatesClick = (update) => {
    if (institutionalApproved === false) return;
    setSelectedUpdate(update);
    setShowShareDialog(true);
  };

  const handleCloseDialog = () => {
    setShowShareDialog(false);
    setSelectedUpdate(null);
    setShowCompletedCoursesDialog(false);
    setShowCompletedDevicesDialog(false);
    setShowCompletedBmessentialsDialog(false);
    setShowCompletedBmessenceDialog(false);
  };

  const handleDownloadPdf = async () => {
    if (!selectedUpdate?.pdf) return;
    try {
      const response = await fetch(selectedUpdate.pdf, { mode: "cors" });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `BME-Update-${selectedUpdate.id || "document"}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      window.open(selectedUpdate.pdf, "_blank", "noopener,noreferrer");
    }
  };

  const handleCompletedCoursesClick = async () => {
    if (institutionalApproved === false) return;
    try {
      const userDocRef = doc(firestore, "users", userId);
      const userDocSnap = await getDoc(userDocRef);

      if (!userDocSnap.exists()) {
        console.error("User document not found");
        setCompletedCoursesList([]);
        setShowCompletedCoursesDialog(true);
        return;
      }

      const userData = userDocSnap.data();
      const courseIds = Array.isArray(userData.courses)
        ? userData.courses.filter(Boolean)
        : [];

      if (courseIds.length === 0) {
        console.warn("No courses found in user data");
        setCompletedCoursesList([]);
        setShowCompletedCoursesDialog(true);
        return;
      }

      const coursesData = await Promise.all(
        courseIds.map(async (courseId) => {
          try {
            const courseDocRef = doc(firestore, "courses", courseId);
            const courseDocSnap = await getDoc(courseDocRef);
            if (courseDocSnap.exists()) {
              const courseData = courseDocSnap.data();
              if (courseData.isDeleted === true) return null;
              return {
                courseId,
                courseName:
                  getCourseDisplayTitle(courseData) || "Unknown Course",
                matchTitle: getCourseDisplayTitle(courseData),
              };
            }
            console.warn(`Course ${courseId} not found`);
            return null;
          } catch (error) {
            console.error(`Error fetching course ${courseId}:`, error);
            return null;
          }
        }),
      );

      const validCourses = coursesData
        .filter((course) => course !== null)
        .map((course) => ({
          ...course,
          isLocked:
            !isYearlyUser &&
            !!stackId &&
            !!stackData &&
            !courseTitleInStack(stackData, course.matchTitle || course.courseName),
        }));
      setCompletedCoursesList(validCourses);
      setShowCompletedCoursesDialog(true);
    } catch (error) {
      console.error("Error fetching completed courses:", error);
      setCompletedCoursesList([]);
      setShowCompletedCoursesDialog(true);
    }
  };

  const handleCompletedDevicesClick = async () => {
    if (institutionalApproved === false) return;
    try {
      const userDocRef = doc(firestore, "users", userId);
      const userDocSnap = await getDoc(userDocRef);

      if (!userDocSnap.exists()) {
        console.error("User document not found");
        setCompletedDevicesList([]);
        setShowCompletedDevicesDialog(true);
        return;
      }

      const userData = userDocSnap.data();
      const deviceIds = Array.isArray(userData.completedDevices)
        ? userData.completedDevices.filter(Boolean)
        : [];

      if (deviceIds.length === 0) {
        console.warn("No completed devices found in user data");
        setCompletedDevicesList([]);
        setShowCompletedDevicesDialog(true);
        return;
      }

      const devicesData = await Promise.all(
        deviceIds.map(async (deviceId) => {
          try {
            const deviceDocRef = doc(firestore, "products", deviceId);
            const deviceDocSnap = await getDoc(deviceDocRef);
            if (deviceDocSnap.exists()) {
              const deviceData = deviceDocSnap.data();
              return {
                deviceId,
                productName: deviceData.productName || "Unknown Device",
              };
            }
            console.warn(`Device ${deviceId} not found`);
            return null;
          } catch (error) {
            console.error(`Error fetching device ${deviceId}:`, error);
            return null;
          }
        }),
      );

      const validDevices = devicesData
        .filter((device) => device !== null)
        .map((device) => ({
          ...device,
          isLocked:
            !isYearlyUser &&
            !!stackId &&
            !!stackData &&
            !deviceNameInStack(stackData, device.productName),
        }));
      setCompletedDevicesList(validDevices);
      setShowCompletedDevicesDialog(true);
    } catch (error) {
      console.error("Error fetching completed devices:", error);
      setCompletedDevicesList([]);
      setShowCompletedDevicesDialog(true);
    }
  };

  const showNotInStackToast = (name) => {
    toast.error(`${name || "This item"} is not found in your stack !`);
  };

  const handleCourseClick = (course) => {
    if (!course) return;
    if (course.isLocked) {
      showNotInStackToast(course.courseName);
      return;
    }
    navigate(`/course-introduction/${course.courseId}`);
    setShowCompletedCoursesDialog(false);
  };

  const handleDeviceClick = (device) => {
    if (!device) return;
    if (device.isLocked) {
      showNotInStackToast(device.productName);
      return;
    }
    navigate(`/device-introduction/${device.deviceId}`);
    setShowCompletedDevicesDialog(false);
  };

  const handleCompletedBmessentialsClick = async () => {
    if (institutionalApproved === false) return;
    try {
      const modulesSnap = await getDocs(
        collection(firestore, "bmessential_module"),
      );
      const rawModules = modulesSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      const filteredModules = normalizeBmessentialModules(rawModules);

      const completedRows = await Promise.all(
        filteredModules.map(async (mod) => {
          try {
            const videoProgressDocRef = doc(
              firestore,
              "bmessentials_video_progress",
              `${userId}_${mod.id}`,
            );
            const pdfProgressDocRef = doc(
              firestore,
              "bmessentials_pdf_progress",
              `${userId}_${mod.id}`,
            );
            const [videoProgressSnap, pdfProgressSnap] = await Promise.all([
              getDoc(videoProgressDocRef),
              getDoc(pdfProgressDocRef),
            ]);
            const { videoProgressPercent, pdfProgressPercent } =
              bmessentialsVideoPdfPercents(
                mod,
                videoProgressSnap,
                pdfProgressSnap,
              );
            const { isCompleted } = bmessentialsModuleCompletionFlags(
              mod,
              videoProgressPercent,
              pdfProgressPercent,
            );
            if (!isCompleted) return null;
            const isLocked =
              !isYearlyUser &&
              !!stackId &&
              !!stackData &&
              !bmessentialsInStack(stackData, mod.id, mod.title);
            return {
              id: mod.id,
              title: mod.title || "Untitled BMEssential",
              isLocked,
            };
          } catch {
            return null;
          }
        }),
      );

      setCompletedBmessentialsList(completedRows.filter(Boolean));
      setShowCompletedBmessentialsDialog(true);
    } catch (error) {
      console.error("Error fetching completed BMEssentials list:", error);
      setCompletedBmessentialsList([]);
      setShowCompletedBmessentialsDialog(true);
    }
  };

  const handleCompletedBmessenceClick = async () => {
    if (institutionalApproved === false) return;
    try {
      const modulesSnap = await getDocs(
        collection(firestore, "bmessence_module"),
      );
      const rawModules = modulesSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      const normalizedModules = rawModules
        .map((m) => {
          if (m.type === "slot") {
            const v = m.video || {};
            return {
              id: m.id,
              type: "slot",
              title: v.title,
              pdf: m.pdf || null,
            };
          }
          if (m.type === "pdf") {
            return {
              id: m.id,
              type: "pdf",
              title: m.title,
              pdf: m.pdf || { pageCount: m.pageCount },
            };
          }
          return null;
        })
        .filter((m) => m && m.id && m.title);

      const completedRows = await Promise.all(
        normalizedModules.map(async (mod) => {
          try {
            const progressDocRef = doc(
              firestore,
              "bmessence_pdf_progress",
              `${userId}_${mod.id}`,
            );
            const progressSnap = await getDoc(progressDocRef);
            if (!progressSnap.exists()) return null;
            const data = progressSnap.data() || {};
            let isCompleted = data.completed === true;
            if (!isCompleted) {
              const total = Number(mod.pdf?.pageCount ?? 0);
              const last = Number(data.lastReadPageIndex ?? -1);
              if (total > 0 && last >= 0) {
                const pct = Math.min(
                  100,
                  Math.round(((last + 1) / total) * 100),
                );
                isCompleted = pct >= 100;
              }
            }
            if (!isCompleted) return null;
            const isLocked =
              !isYearlyUser &&
              !!stackId &&
              !!stackData &&
              !bmessenceInStack(stackData, mod.id, mod.title);
            return {
              id: mod.id,
              title: mod.title || "Untitled BMEssence",
              isLocked,
            };
          } catch {
            return null;
          }
        }),
      );

      setCompletedBmessenceList(completedRows.filter(Boolean));
      setShowCompletedBmessenceDialog(true);
    } catch (error) {
      console.error("Error fetching completed BMEssence list:", error);
      setCompletedBmessenceList([]);
      setShowCompletedBmessenceDialog(true);
    }
  };

  // Fetch trending news independently
  useEffect(() => {
    const fetchTrendingNews = async () => {
      if (!userId) {
        setIsLoadingTrending(false);
        return;
      }

      try {
        setIsLoadingTrending(true);
        const collections = [
          "breakingNow",
          "editorTopPicks",
          "mostTalkedAbout",
          "insightsNews",
          "hiddenGems",
        ];
        const newsData = await Promise.all(
          collections.map(async (collectionName) => {
            const newsCollectionRef = collection(firestore, collectionName);
            const q = query(
              newsCollectionRef,
              orderBy("publishedAt", "desc"),
              limit(1),
            );
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
              const docSnap = querySnapshot.docs[0];
              return {
                id: docSnap.id,
                collection: collectionName,
                ...docSnap.data(),
              };
            }
            return null;
          }),
        );

        setTrendingNews(newsData.filter((news) => news !== null));
      } catch (error) {
        console.error("Error fetching trending news:", error);
      } finally {
        setIsLoadingTrending(false);
      }
    };

    fetchTrendingNews();
  }, [userId]);

  // Fetch BME updates and user stats independently
  useEffect(() => {
    const fetchUpdatesAndStats = async () => {
      if (!userId) {
        setIsLoadingUpdates(false);
        return;
      }

      try {
        setIsLoadingUpdates(true);

        // Fetch BmeUpdates
        const updatesCollectionRef = collection(firestore, "BmeUpdates");
        const updatesSnapshot = await getDocs(updatesCollectionRef);
        const updatesData = updatesSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setBmeUpdates(updatesData);

        // Fetch user data for stats
        const userDocRef = doc(firestore, "users", userId);
        const userDocSnap = await getDoc(userDocRef);

        if (!userDocSnap.exists()) {
          console.error("User document not found");
          setIsLoadingUpdates(false);
          return;
        }

        await repairUserDeviceCompletionFlags(firestore, userId);
        const repairedUserSnap = await getDoc(userDocRef);
        const userData = repairedUserSnap.exists()
          ? repairedUserSnap.data()
          : userDocSnap.data();
        const completedCourses = Array.isArray(userData.courses)
          ? userData.courses.length
          : 0;
        const completedDevices = Array.isArray(userData.completedDevices)
          ? userData.completedDevices.length
          : 0;

        const courseIdsForTitles = new Set();
        (userData.quizzes || []).forEach((q) => {
          if (q.courseId) courseIdsForTitles.add(q.courseId);
        });
        (userData.courses || []).forEach((cid) => {
          if (cid) courseIdsForTitles.add(cid);
        });
        const courseTitleMap = {};
        await Promise.all(
          [...courseIdsForTitles].map(async (cid) => {
            try {
              const courseDocRef = doc(firestore, "courses", cid);
              const courseDocSnap = await getDoc(courseDocRef);
              courseTitleMap[cid] = courseDocSnap.exists()
                ? getCourseDisplayTitle(courseDocSnap.data())
                : "";
            } catch {
              courseTitleMap[cid] = "";
            }
          }),
        );
        setCourseIdToTitleMap(courseTitleMap);
        setUserQuizEntries(userData.quizzes || []);
        setCompletedCourseIdsList(
          Array.isArray(userData.courses)
            ? userData.courses.filter(Boolean)
            : [],
        );
        const completedDevIds = Array.isArray(userData.completedDevices)
          ? userData.completedDevices.filter(Boolean)
          : [];
        setCompletedDeviceIdsList(completedDevIds);
        const deviceNameMap = {};
        await Promise.all(
          completedDevIds.map(async (did) => {
            try {
              const deviceDocRef = doc(firestore, "products", did);
              const deviceDocSnap = await getDoc(deviceDocRef);
              deviceNameMap[did] = deviceDocSnap.exists()
                ? norm(deviceDocSnap.data().productName || "")
                : "";
            } catch {
              deviceNameMap[did] = "";
            }
          }),
        );
        setDeviceIdToNameMap(deviceNameMap);

        let retakeQuizzes = 0;
        const totalQuizzes = userData.quizzes ? userData.quizzes.length : 0;
        const retakeQuizzesDetailsTemp = [];
        let completedBmessentials = 0;
        let completedBmessence = 0;

        try {
          const modulesSnap = await getDocs(
            collection(firestore, "bmessential_module"),
          );
          const rawModules = modulesSnap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          }));
          const filteredModules = normalizeBmessentialModules(rawModules);
          const completionFlags = await Promise.all(
            filteredModules.map(async (mod) => {
              try {
                const videoProgressDocRef = doc(
                  firestore,
                  "bmessentials_video_progress",
                  `${userId}_${mod.id}`,
                );
                const pdfProgressDocRef = doc(
                  firestore,
                  "bmessentials_pdf_progress",
                  `${userId}_${mod.id}`,
                );
                const [videoProgressSnap, pdfProgressSnap] = await Promise.all([
                  getDoc(videoProgressDocRef),
                  getDoc(pdfProgressDocRef),
                ]);
                const { videoProgressPercent, pdfProgressPercent } =
                  bmessentialsVideoPdfPercents(
                    mod,
                    videoProgressSnap,
                    pdfProgressSnap,
                  );
                const { isCompleted } = bmessentialsModuleCompletionFlags(
                  mod,
                  videoProgressPercent,
                  pdfProgressPercent,
                );
                return isCompleted;
              } catch {
                return false;
              }
            }),
          );
          completedBmessentials = completionFlags.filter(Boolean).length;
        } catch (error) {
          console.error("Error fetching completed BMEssentials count:", error);
        }

        try {
          const bmessenceProgressQuery = query(
            collection(firestore, "bmessence_pdf_progress"),
            where("userId", "==", userId),
          );
          const bmessenceProgressSnap = await getDocs(bmessenceProgressQuery);
          completedBmessence = bmessenceProgressSnap.docs.filter(
            (d) => d.data()?.completed === true,
          ).length;
        } catch (error) {
          console.error("Error fetching completed BMEssence count:", error);
        }

        if (userData.quizzes) {
          for (const quiz of userData.quizzes) {
            const percentage =
              (quiz.quiz_obtained_marks / quiz.quiz_total_marks) * 100;
            if (percentage < 40) {
              retakeQuizzes += 1;
              const courseNameRaw =
                courseTitleMap[quiz.courseId] || "Unknown Course";

              retakeQuizzesDetailsTemp.push({
                courseId: quiz.courseId,
                chapterId: quiz.chapterId,
                quizId: quiz.quizId,
                courseName: encodeURIComponent(
                  courseNameRaw.replace(/\s+/g, "-").toLowerCase(),
                ),
              });
            }
          }
        }

        setUserData({
          completedCourses,
          completedDevices,
          retakeQuizzes,
          totalQuizzes,
          completedBmessentials,
          completedBmessence,
        });
        setRetakeQuizzesDetails(retakeQuizzesDetailsTemp);
      } catch (error) {
        console.error("Error fetching updates and stats:", error);
      } finally {
        setIsLoadingUpdates(false);
      }
    };

    fetchUpdatesAndStats();
  }, [userId]);

  // Fetch active devices independently
  useEffect(() => {
    const fetchActiveDevices = async () => {
      if (!userId) {
        setIsLoadingActiveDevices(false);
        return;
      }

      try {
        setIsLoadingActiveDevices(true);

        const userDocRef = doc(firestore, "users", userId);
        const userDocSnap = await getDoc(userDocRef);

        if (!userDocSnap.exists()) {
          console.error("User document not found");
          setIsLoadingActiveDevices(false);
          return;
        }

        const userData = userDocSnap.data();
        const activeDeviceIds = userData.activeDevices || [];
        const totalTopicsCount = 13;

        if (activeDeviceIds.length === 0) {
          setActiveDevices([]);
          setIsLoadingActiveDevices(false);
          return;
        }

        const devicesData = await Promise.all(
          activeDeviceIds.map(async (deviceId) => {
            const deviceDocRef = doc(firestore, "products", deviceId);
            const deviceDocSnap = await getDoc(deviceDocRef);

            if (!deviceDocSnap.exists()) {
              console.warn(`Device ${deviceId} not found`);
              return null;
            }

            const deviceData = deviceDocSnap.data();
            const productName = deviceData.productName || "";
            const productDescription = deviceData.description || "";
            const thumbnail = deviceData.thumbnail || "";
            const topicsRead = deviceData.topicsRead || [];
            const contentProgress = getDeviceContentProgress(
              topicsRead,
              userId,
            );
            const topicsWithUserId = contentProgress.completed;
            const topicCompletionPercentage = contentProgress.percent;

            return {
              deviceId,
              productName,
              productDescription,
              thumbnail,
              completedTopicsCount: topicsWithUserId,
              totalTopicsCount,
              topicCompletionPercentage: topicCompletionPercentage.toFixed(0),
            };
          }),
        );

        setActiveDevices(devicesData.filter((device) => device !== null));
      } catch (error) {
        console.error("Error fetching active devices:", error);
      } finally {
        setIsLoadingActiveDevices(false);
      }
    };

    fetchActiveDevices();
  }, [userId]);

  // Fetch active courses independently
  useEffect(() => {
    const fetchActiveCourses = async () => {
      if (!userId) {
        setIsLoadingActiveCourses(false);
        return;
      }

      try {
        setIsLoadingActiveCourses(true);

        const userDocRef = doc(firestore, "users", userId);
        const userDocSnap = await getDoc(userDocRef);

        if (!userDocSnap.exists()) {
          console.error("User document not found");
          setIsLoadingActiveCourses(false);
          return;
        }

        const userData = userDocSnap.data();
        const activeCourseIds = userData.activeCourses || [];
        const solvedQuizzes = userData.quizzes || [];

        if (activeCourseIds.length === 0) {
          setSavedCourses([]);
          setIsLoadingActiveCourses(false);
          return;
        }

        const coursesData = await Promise.all(
          activeCourseIds.map(async (courseId) => {
            const courseDocRef = doc(firestore, "courses", courseId);
            const courseDocSnap = await getDoc(courseDocRef);

            if (!courseDocSnap.exists()) {
              console.warn(`Course ${courseId} not found`);
              return null;
            }

            const courseData = courseDocSnap.data();
            if (courseData.isDeleted === true) return null;
            const courseName = getCourseDisplayTitle(courseData);
            const courseTitle = getCourseDisplayTitle(courseData);
            const courseDescription = courseData.description || "";
            const coverImage = courseData.icon || "";

            const chaptersCollectionRef = collection(
              firestore,
              "courses",
              courseId,
              "chapters",
            );
            const chaptersSnapshot = await getDocs(chaptersCollectionRef);
            const chaptersData = chaptersSnapshot.docs
              .map((doc) => ({
                id: doc.id,
                chapterNo: doc.data().chapterNo || 0,
                ...doc.data(),
              }))
              .sort((a, b) => a.chapterNo - b.chapterNo);

            let completedTopics = 0;
            let totalTopics = 0;
            for (const chapter of chaptersData) {
              const topicsRef = collection(
                firestore,
                "courses",
                courseId,
                "chapters",
                chapter.id,
                "chapterTopics",
              );
              const topicsSnapshot = await getDocs(topicsRef);
              totalTopics += topicsSnapshot.docs.length;
              completedTopics += topicsSnapshot.docs.filter((doc) =>
                (doc.data().topicRead || []).includes(userId),
              ).length;
            }
            const topicCompletionPercentage =
              totalTopics > 0
                ? Math.round((completedTopics / totalTopics) * 100)
                : 0;

            const quizzesCollectionRef = collection(
              firestore,
              "courses",
              courseId,
              "quiz",
            );
            const quizzesSnapshot = await getDocs(quizzesCollectionRef);
            const totalQuizzesCount = quizzesSnapshot.size;
            const solvedQuizzesCount = solvedQuizzes.filter(
              (quiz) => quiz.courseId === courseId,
            ).length;
            const quizCompletionPercentage =
              totalQuizzesCount > 0
                ? (solvedQuizzesCount / totalQuizzesCount) * 100
                : 0;

            return {
              courseId,
              courseName,
              courseTitle,
              courseDescription,
              coverImage,
              completedTopicsCount: completedTopics,
              totalTopicsCount: totalTopics,
              topicCompletionPercentage: topicCompletionPercentage.toFixed(0),
              quizCompletionPercentage: quizCompletionPercentage.toFixed(0),
            };
          }),
        );

        setSavedCourses(coursesData.filter((course) => course !== null));
      } catch (error) {
        console.error("Error fetching active courses:", error);
      } finally {
        setIsLoadingActiveCourses(false);
      }
    };

    fetchActiveCourses();
  }, [userId]);

  // Fetch active cohorts user is enrolled in (from activeCohort collection)
  useEffect(() => {
    let cancelled = false;

    const fetchActiveCohorts = async () => {
      if (!userId) {
        setActiveCohorts([]);
        setIsLoadingActiveCohorts(false);
        return;
      }

      try {
        setIsLoadingActiveCohorts(true);
        const userSnap = await getDoc(doc(firestore, "users", userId));
        const userData = userSnap.exists() ? userSnap.data() : {};
        const enrollmentItems = getActiveEnrollmentItems(userData);

        if (!enrollmentItems.length) {
          if (!cancelled) setActiveCohorts([]);
          return;
        }

        const verifiedEnrollments = await Promise.all(
          enrollmentItems.map(async (item) => {
            try {
              const subcollection =
                item?.subcollection ||
                SUBJECT_SUBCOLLECTION_BY_TYPE[item?.subjectType];
              if (!item?.tutorId || !item?.subjectId || !subcollection) {
                return null;
              }

              let cohortId = item.activeCohortId || item.cohortId || "";

              if (cohortId) {
                const cohortSnap = await getDoc(
                  doc(
                    firestore,
                    "tutorAccounts",
                    item.tutorId,
                    subcollection,
                    item.subjectId,
                    "activeCohort",
                    cohortId,
                  ),
                );
                if (!cohortSnap.exists()) cohortId = "";
              }

              if (!cohortId) {
                const cohortSnap = await getDocs(
                  query(
                    collection(
                      firestore,
                      "tutorAccounts",
                      item.tutorId,
                      subcollection,
                      item.subjectId,
                      "activeCohort",
                    ),
                    where("cohortActivated", "==", true),
                  ),
                );

                let bestId = "";
                let bestTime = -Infinity;
                cohortSnap.forEach((cohortDoc) => {
                  const data = cohortDoc.data() || {};
                  const activatedAt = data.cohortActivateTime?.toMillis?.() ?? 0;
                  const createdAt = data.created_at?.toMillis?.() ?? 0;
                  const score = Math.max(activatedAt, createdAt);
                  if (score >= bestTime) {
                    bestTime = score;
                    bestId = cohortDoc.id;
                  }
                });

                cohortId = bestId;
              }

              if (!cohortId) return null;

              const directStudentSnap = await getDoc(
                doc(
                  firestore,
                  "tutorAccounts",
                  item.tutorId,
                  subcollection,
                  item.subjectId,
                  "activeCohort",
                  cohortId,
                  "students",
                  userId,
                ),
              );

              if (!directStudentSnap.exists()) {
                const studentsSnap = await getDocs(
                  query(
                    collection(
                      firestore,
                      "tutorAccounts",
                      item.tutorId,
                      subcollection,
                      item.subjectId,
                      "activeCohort",
                      cohortId,
                      "students",
                    ),
                    where("userId", "==", userId),
                    limit(1),
                  ),
                );
                if (studentsSnap.empty) return null;
              }

              return { ...item, activeCohortId: cohortId };
            } catch (error) {
              console.error("Failed to verify dashboard cohort enrollment:", error);
              return null;
            }
          }),
        );

        const loaded = await Promise.all(
          verifiedEnrollments
            .filter(Boolean)
            .map((item) => loadActiveCohort(item).catch(() => null)),
        );

        if (!cancelled) {
          setActiveCohorts(sortCohortsByNextLecture(loaded.filter(Boolean)));
        }
      } catch (error) {
        console.error("Error fetching active cohorts:", error);
        if (!cancelled) setActiveCohorts([]);
      } finally {
        if (!cancelled) setIsLoadingActiveCohorts(false);
      }
    };

    fetchActiveCohorts();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Fetch Active BMEssentials modules and their video/pdf progress
  useEffect(() => {
    const fetchActiveBmessentials = async () => {
      if (!userId) {
        setIsLoadingBmessentials(false);
        setActiveBmessentialsModules([]);
        return;
      }

      try {
        setIsLoadingBmessentials(true);

        const modulesSnap = await getDocs(
          collection(firestore, "bmessential_module"),
        );
        const userDocRef = doc(firestore, "users", userId);
        const userSnap = await getDoc(userDocRef);
        const activeBmessentialIds = userSnap.exists()
          ? (userSnap.data().active_bmessentials || []).map(String)
          : [];
        const rawModules = modulesSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        const filteredModules = normalizeBmessentialModules(rawModules);

        const modulesWithProgress = await Promise.all(
          filteredModules.map(async (mod) => {
            try {
              const videoProgressDocRef = doc(
                firestore,
                "bmessentials_video_progress",
                `${userId}_${mod.id}`,
              );
              const pdfProgressDocRef = doc(
                firestore,
                "bmessentials_pdf_progress",
                `${userId}_${mod.id}`,
              );
              const [videoProgressSnap, pdfProgressSnap] = await Promise.all([
                getDoc(videoProgressDocRef),
                getDoc(pdfProgressDocRef),
              ]);

              const { videoProgressPercent, pdfProgressPercent } =
                bmessentialsVideoPdfPercents(
                  mod,
                  videoProgressSnap,
                  pdfProgressSnap,
                );
              const { isCompleted, isActive, progressPercentRaw } =
                bmessentialsModuleCompletionFlags(
                  mod,
                  videoProgressPercent,
                  pdfProgressPercent,
                );

              return {
                ...mod,
                videoProgressPercent,
                pdfProgressPercent,
                progressPercentRaw,
                progressPercent: Math.round(progressPercentRaw),
                isCompleted,
                isActive,
              };
            } catch (error) {
              console.error("Error fetching BMEssentials progress:", error);
              return {
                ...mod,
                videoProgressPercent: 0,
                pdfProgressPercent: 0,
                progressPercentRaw: 0,
                progressPercent: 0,
                isCompleted: false,
                isActive: false,
              };
            }
          }),
        );

        const activeModules = modulesWithProgress.filter(
          (mod) =>
            mod.isActive || activeBmessentialIds.includes(String(mod.id)),
        );

        setActiveBmessentialsModules(activeModules);
      } catch (error) {
        console.error("Error fetching BMEssentials modules:", error);
        setActiveBmessentialsModules([]);
      } finally {
        setIsLoadingBmessentials(false);
      }
    };

    fetchActiveBmessentials();
  }, [userId]);

  useEffect(() => {
    const fetchActiveBmessence = async () => {
      if (!userId) {
        setIsLoadingBmessence(false);
        setActiveBmessenceModules([]);
        return;
      }
      try {
        setIsLoadingBmessence(true);

        const userDocRef = doc(firestore, "users", userId);
        const userSnap = await getDoc(userDocRef);
        const activeBmessenceIds = userSnap.exists()
          ? (userSnap.data().active_bmessence || []).map(String)
          : [];

        const modulesSnap = await getDocs(
          collection(firestore, "bmessence_module"),
        );
        const rawModules = modulesSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        const normalizedModules = rawModules.map((m) => {
          if (m.type === "slot") {
            const v = m.video || {};
            return {
              id: m.id,
              type: "slot",
              title: v.title,
              thumbnailUrl: v.thumbnailUrl,
              pdf: m.pdf || null,
            };
          }
          if (m.type === "pdf") {
            return {
              id: m.id,
              type: "pdf",
              title: m.title,
              thumbnailUrl: m.thumbnailUrl,
              pdf: m.pdf || { pdfUrl: m.pdfUrl, pageCount: m.pageCount },
            };
          }
          return null;
        });
        const filteredModules = normalizedModules.filter(
          (m) =>
            m &&
            m.id &&
            (m.title || m.thumbnailUrl) &&
            (m.pdf?.pdfUrl || m.pdf?.pageCount),
        );

        const modulesWithProgress = await Promise.all(
          filteredModules.map(async (mod) => {
            try {
              const progressDocRef = doc(
                firestore,
                "bmessence_pdf_progress",
                `${userId}_${mod.id}`,
              );
              const progressSnap = await getDoc(progressDocRef);
              let progressPercent = 0;
              if (progressSnap.exists()) {
                const data = progressSnap.data();
                if (data.completed) {
                  progressPercent = 100;
                } else {
                  const total = mod.pdf?.pageCount ?? 0;
                  const last = data.lastReadPageIndex ?? -1;
                  if (total > 0) {
                    progressPercent = Math.min(
                      100,
                      Math.round(((last + 1) / total) * 100),
                    );
                  }
                }
              }
              return {
                ...mod,
                progressPercent: Math.min(100, Math.max(0, progressPercent)),
              };
            } catch (error) {
              console.error("Error fetching BMEssence progress:", error);
              return { ...mod, progressPercent: 0 };
            }
          }),
        );

        const activeModules = modulesWithProgress.filter(
          (mod) =>
            mod.progressPercent > 0 ||
            activeBmessenceIds.includes(String(mod.id)),
        );
        setActiveBmessenceModules(activeModules);
      } catch (error) {
        console.error("Error fetching BMEssence modules:", error);
        setActiveBmessenceModules([]);
      } finally {
        setIsLoadingBmessence(false);
      }
    };
    fetchActiveBmessence();
  }, [userId]);

  const visibleSavedCourses = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData) return savedCourses;
    return savedCourses.filter((c) =>
      courseTitleInStack(stackData, c.courseTitle || c.courseName),
    );
  }, [savedCourses, stackData, stackId, isYearlyUser]);

  const visibleActiveDevices = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData) return activeDevices;
    return activeDevices.filter((d) =>
      deviceNameInStack(stackData, d.productName),
    );
  }, [activeDevices, stackData, stackId, isYearlyUser]);

  const visibleBmessentialsModules = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData)
      return activeBmessentialsModules;
    return activeBmessentialsModules.filter((m) =>
      bmessentialsInStack(stackData, m.id, m.title),
    );
  }, [activeBmessentialsModules, stackData, stackId, isYearlyUser]);

  const visibleBmessenceModules = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData) return activeBmessenceModules;
    return activeBmessenceModules.filter((m) =>
      bmessenceInStack(stackData, m.id, m.title),
    );
  }, [activeBmessenceModules, stackData, stackId, isYearlyUser]);

  const statsForStack = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData) {
      return {
        completedCourses: userData.completedCourses,
        completedDevices: userData.completedDevices,
        retakeQuizzes: userData.retakeQuizzes,
        totalQuizzes: userData.totalQuizzes,
        retakeDetails: retakeQuizzesDetails,
      };
    }
    const completedCoursesVisible = completedCourseIdsList.filter((cid) =>
      courseTitleInStack(stackData, courseIdToTitleMap[cid]),
    ).length;
    const completedDevicesVisible = completedDeviceIdsList.filter((did) =>
      deviceNameInStack(stackData, deviceIdToNameMap[did]),
    ).length;
    const quizVis = (userQuizEntries || []).filter((q) =>
      courseTitleInStack(stackData, courseIdToTitleMap[q.courseId]),
    );
    let retake = 0;
    const retakeDetails = [];
    for (const quiz of quizVis) {
      const percentage =
        (quiz.quiz_obtained_marks / quiz.quiz_total_marks) * 100;
      if (percentage < 40) {
        retake += 1;
        const courseNameRaw =
          courseIdToTitleMap[quiz.courseId] || "Unknown Course";
        retakeDetails.push({
          courseId: quiz.courseId,
          chapterId: quiz.chapterId,
          quizId: quiz.quizId,
          courseName: encodeURIComponent(
            courseNameRaw.replace(/\s+/g, "-").toLowerCase(),
          ),
        });
      }
    }
    return {
      completedCourses: completedCoursesVisible,
      completedDevices: completedDevicesVisible,
      retakeQuizzes: retake,
      totalQuizzes: quizVis.length,
      retakeDetails,
    };
  }, [
    stackData,
    stackId,
    isYearlyUser,
    userData.completedCourses,
    userData.completedDevices,
    userData.retakeQuizzes,
    userData.totalQuizzes,
    completedCourseIdsList,
    completedDeviceIdsList,
    courseIdToTitleMap,
    deviceIdToNameMap,
    userQuizEntries,
    retakeQuizzesDetails,
  ]);

  const handleRetakeQuizClick = () => {
    const details = statsForStack.retakeDetails;
    if (details.length > 0) {
      const { courseId } = details[0];
      navigate(`/quiz-MCQS/${courseId}/retake`);
    }
  };

  const handleAllQuizClick = () => {
    if (statsForStack.totalQuizzes > 0) {
      navigate(`/quiz-MCQS/allQuiz`);
    }
  };

  const handleCourseNavigate = async (courseId) => {
    setIsLoading(true);
    try {
      const course = visibleSavedCourses.find((c) => c.courseId === courseId);
      if (!course) {
        console.error("Course not found in savedCourses");
        navigate(`/course-introduction/${courseId}`);
        return;
      }

      if (parseInt(course.topicCompletionPercentage) === 100) {
        const courseName = encodeURIComponent(
          course.courseName.replace(/\s+/g, "-").toLowerCase(),
        );
        navigate(`/quiz/${courseId}/${courseName}`);
        return;
      }

      const courseDocRef = doc(firestore, "courses", courseId);
      const courseDocSnapshot = await getDoc(courseDocRef);

      if (!courseDocSnapshot.exists()) {
        console.error("Course document does not exist");
        navigate(`/course-introduction/${courseId}`);
        return;
      }

      const courseData = courseDocSnapshot.data();
      const design = courseData.design || "b";

      // Try to reuse the "Pick up where you left off" behavior from the intro page
      // by leveraging stored per-page scroll progress in the user's pagesRead.
      const userDocRef = doc(firestore, "users", userId);
      const userDocSnap = await getDoc(userDocRef);
      const userData = userDocSnap.exists() ? userDocSnap.data() : {};
      const pagesRead = userData.pagesRead || [];
      const courseEntries = pagesRead.filter(
        (entry) => entry.courseId === courseId,
      );

      let lastIncomplete = null;

      for (const entry of courseEntries) {
        const chapterId = entry.chapterId;
        const topicId = entry.topicId;
        const totalPages = entry.totalPages || 1;
        const scrollProgress = entry.scrollProgress || {};

        const totalProgress = Object.values(scrollProgress).reduce(
          (sum, value) => sum + (typeof value === "number" ? value : 0),
          0,
        );

        const completed = totalProgress >= totalPages * 100 - 1;

        if (!completed) {
          lastIncomplete = { chapterId, topicId, entry };
        }
      }

      if (lastIncomplete) {
        const { chapterId, topicId, entry } = lastIncomplete;
        navigate(
          `/course-details/${design}/${courseId}/${chapterId}/${topicId}`,
          {
            state: {
              resumeScroll: true,
              scrollProgress: entry.scrollProgress || {},
              totalPages: entry.totalPages || 1,
            },
          },
        );
        return;
      }

      // Fallback: original unread-topic behavior if no in-progress lesson found
      const chaptersCollectionRef = collection(
        firestore,
        "courses",
        courseId,
        "chapters",
      );
      const chaptersSnapshot = await getDocs(chaptersCollectionRef);
      const chaptersData = chaptersSnapshot.docs
        .map((doc) => ({
          id: doc.id,
          chapterNo: doc.data().chapterNo || 0,
          ...doc.data(),
        }))
        .sort((a, b) => a.chapterNo - b.chapterNo);

      if (chaptersData.length === 0) {
        navigate(`/course-introduction/${courseId}`);
        return;
      }

      for (const chapter of chaptersData) {
        const topicsRef = collection(
          firestore,
          "courses",
          courseId,
          "chapters",
          chapter.id,
          "chapterTopics",
        );
        const topicsSnapshot = await getDocs(topicsRef);
        const topicsData = topicsSnapshot.docs
          .map((doc) => ({
            id: doc.id,
            topicNumb: doc.data().topicNumb || 0,
            topicRead: doc.data().topicRead || [],
          }))
          .sort((a, b) => a.topicNumb - b.topicNumb);

        const firstUnreadTopic = topicsData.find(
          (topic) => !topic.topicRead.includes(userId),
        );

        if (firstUnreadTopic) {
          navigate(
            `/course-details/${design}/${courseId}/${chapter.id}/${firstUnreadTopic.id}`,
          );
          return;
        }
      }

      navigate(`/course-introduction/${courseId}`);
    } catch (error) {
      console.error("Error finding unread topic:", error);
      navigate(`/course-introduction/${courseId}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeviceNavigate = async (deviceId) => {
    setIsLoading(true);
    try {
      const device = visibleActiveDevices.find((d) => d.deviceId === deviceId);
      if (!device) {
        console.error("Device not found in activeDevices");
        navigate(`/device-details/a/${deviceId}/overview/device`);
        return;
      }

      if (parseInt(device.topicCompletionPercentage) === 100) {
        const productName = encodeURIComponent(
          device.productName.replace(/\s+/g, "-").toLowerCase(),
        );
        navigate(`/quiz/${deviceId}/${productName}/device`);
        return;
      }

      const deviceDocRef = doc(firestore, "products", deviceId);
      const deviceDoc = await getDoc(deviceDocRef);

      if (!deviceDoc.exists()) {
        console.error("Device document does not exist");
        navigate(`/device-details/a/${deviceId}/overview/device`);
        return;
      }

      const deviceData = deviceDoc.data();
      const design = deviceData.design || "b";
      const topicsRead = deviceData.topicsRead || [];
      const userTopicsRead = topicsRead.filter(
        (item) => item.userId === userId,
      );
      const readTopics = userTopicsRead.map((item) => item.topic);

      const cardsData = [
        { topic: "overview" },
        { topic: "operations" },
        { topic: "importance" },
        { topic: "physics" },
        { topic: "features" },
        { topic: "applications" },
        { topic: "physiology" },
        { topic: "safety" },
        { topic: "advancements" },
        { topic: "research" },
        { topic: "logistics" },
        { topic: "alternative" },
        { topic: "ethical" },
      ];

      // Reuse the fake scroll-based resume behavior used in DeviceIntroCards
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
          console.error(
            "Error reading device scroll progress from dashboard:",
            e,
          );
        }
      });

      // 1) Prefer topic with highest partial scroll (1–99%)
      let bestTopic = null;
      let bestValue = -1;
      cardsData.forEach((card) => {
        const p = topicProgress[card.topic] ?? 0;
        if (p > 0 && p < 100 && p > bestValue) {
          bestValue = p;
          bestTopic = card.topic;
        }
      });

      // 2) If no partial scroll, pick first unread topic
      if (!bestTopic) {
        const firstUnreadTopic = cardsData.find(
          (card) => !readTopics.includes(card.topic),
        );
        if (firstUnreadTopic) {
          bestTopic = firstUnreadTopic.topic;
          bestValue = topicProgress[bestTopic] ?? 0;
        }
      }

      // 3) If everything read or no data, fall back to overview
      if (!bestTopic) {
        bestTopic = "overview";
        bestValue = topicProgress[bestTopic] ?? 0;
      }

      navigate(`/device-details/${design}/${deviceId}/${bestTopic}/device`, {
        state: {
          resumeScrollDevice: true,
          scrollProgressDevice: bestValue || 0,
        },
      });
    } catch (error) {
      console.error("Error finding unread topic:", error);
      navigate(`/device-details/a/${deviceId}/overview/device`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBmessentialsNavigate = (moduleId) => {
    if (!moduleId) return;
    navigate(`/bmessentials-series?tab=progress&moduleId=${moduleId}`);
  };

  const handleBmessenceNavigate = (moduleId) => {
    if (!moduleId) return;
    navigate(`/bmessence-series?tab=pdf&moduleId=${moduleId}`);
  };

  const handleCohortNavigate = (cohort) => {
    if (!cohort) return;
    const studentUid = userId || localStorage.getItem("uid") || "";
    const params = buildBoardRoomParams(cohort, studentUid);
    navigate(`/board-room?${params.toString()}`);
  };

  const settings3 = {
    dots: false,
    infinite: true,
    speed: 500,
    slidesToShow: 2,
    slidesToScroll: 1,
    arrows: true,
    autoplay: false,
    responsive: [
      {
        breakpoint: 1200,
        settings: {
          slidesToShow: 1,
          slidesToScroll: 1,
          infinite: true,
          arrows: true,
        },
      },
      {
        breakpoint: 768,
        settings: {
          slidesToShow: 2,
          slidesToScroll: 1,
          infinite: true,
          arrows: true,
        },
      },
      {
        breakpoint: 500,
        settings: {
          slidesToShow: 1,
          slidesToScroll: 1,
          infinite: true,
          arrows: true,
        },
      },
    ],
  };

  const settings = {
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    arrows: false,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: 3000,
    customPaging: function (i) {
      return <div className="custom-dotdashboard"></div>;
    },
    dotsClass: "slick-dots custom-dots",
  };

  const settings2 = {
    dots: false,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    arrows: true,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: 3000,
  };

  const getSliderSettings = (cardLength) => {
    return {
      dots: false,
      infinite: cardLength >= 2,
      speed: 500,
      slidesToShow: cardLength < 2 ? 1 : 2,
      slidesToScroll: cardLength < 2 ? 0 : 1,
      arrows: cardLength >= 2,
      autoplay: false,
      autoplaySpeed: 3000,
      responsive: [
        {
          breakpoint: 1200,
          settings: {
            slidesToShow: 1,
            slidesToScroll: cardLength < 2 ? 0 : 1,
            infinite: cardLength >= 2,
            arrows: false,
          },
        },
        {
          breakpoint: 768,
          settings: {
            slidesToShow: 1,
            slidesToScroll: cardLength < 2 ? 0 : 1,
            infinite: cardLength >= 2,
            arrows: false,
            swipe: true,
            draggable: true,
          },
        },
        {
          breakpoint: 500,
          settings: {
            slidesToShow: 1,
            slidesToScroll: cardLength < 2 ? 0 : 1,
            infinite: cardLength >= 2,
            arrows: false,
            swipe: true,
            draggable: true,
          },
        },
      ],
    };
  };

  const getCohortSliderSettings = (cardLength) => ({
    dots: false,
    infinite: cardLength > 2,
    speed: 500,
    slidesToShow: cardLength >= 2 ? 2 : 1,
    slidesToScroll: 1,
    arrows: cardLength > 2,
    autoplay: false,
    responsive: [
      {
        breakpoint: 992,
        settings: {
          slidesToShow: 1,
          slidesToScroll: 1,
          infinite: cardLength > 2,
          arrows: cardLength > 2,
        },
      },
    ],
  });

  const ShimmerTrending = () => (
    <div className="userDashboardTrending shimmer-trending">
      <div className="userDashboardTrendingCont">
        <div className="shimmer-trending-title shimmer"></div>
        <div className="shimmer-trending-text shimmer"></div>
      </div>
      <div className="userDashboardTrendingSlider">
        <div className="shimmer-trending-image shimmer"></div>
      </div>
    </div>
  );

  const ShimmerUpdates = () => (
    <div className="userDashboaordupdated shimmer-updates">
      <div className="userDashbaordUpdatesBox shimmer-updates-box">
        <div className="userDashbaordUpdatesBoxHeading">
          <div className="shimmer-updates-title shimmer"></div>
        </div>
        <div className="userDashbaordUpdatesBoxPara">
          <div className="shimmer-updates-text shimmer"></div>
        </div>
        <div className="userDashbaordUpdatesBoxImgs">
          <div className="shimmer-updates-image shimmer"></div>
          <div className="shimmer-updates-image shimmer"></div>
        </div>
      </div>
      <div className="userDashbaordUpdatesBox shimmer-updates-box">
        <div className="userDashbaordUpdatesBoxCompleted">
          <div className="userDashbaordUpdatesBoxCompletedImg">
            <div className="shimmer-updates-icon shimmer"></div>
          </div>
          <div className="userDashbaordUpdatesBoxCompletedHead">
            <div className="shimmer-updates-text shimmer"></div>
          </div>
          <div className="userDashbaordUpdatesBoxCompletedNumb">
            <div className="shimmer-updates-number shimmer"></div>
          </div>
        </div>
      </div>
    </div>
  );

  const ShimmerActiveCard = () => (
    <div className="userDashboardSavedDevicesBoxCardsContMain">
      <div className="userDashboardSavedDevicesBoxCardsCont userDashboardSavedDevicesBoxCardsCont2 shimmer-active-card">
        <center>
          <div className="shimmer-active-image shimmer"></div>
        </center>
        <div className="shimmer-active-title shimmer"></div>
        <div className="activeCourseSliderCardRightProgress activeCourseSliderCardRightProgress2">
          <div className="progressBarChild" style={{ width: 65 }}>
            <div className="shimmer-active-progress shimmer"></div>
            <center>
              <div className="shimmer-active-progress-text shimmer"></div>
            </center>
          </div>
          <div
            className="progressBarChild progressBarChild2"
            style={{ width: 65 }}
          >
            <div className="shimmer-active-progress shimmer"></div>
            <center>
              <div className="shimmer-active-progress-text shimmer"></div>
            </center>
          </div>
        </div>
        <div className="shimmer-active-button shimmer"></div>
      </div>
    </div>
  );

  const ShimmerActiveSection = () => (
    <div className="userDashboardSavedDevicesBox shimmer-active-section">
      <div className="userDashboardSavedDevicesBoxHeading">
        <div className="shimmer-active-heading shimmer"></div>
        <div className="shimmer-active-swipe shimmer"></div>
      </div>
      <div className="userDashboardSavedDevicesBoxCardsMain">
        <div className="userDashboardSavedDevicesBoxCards">
          <Slider {...settings3}>
            <ShimmerActiveCard />
            <ShimmerActiveCard />
          </Slider>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Toaster position="top-right" />
      <div className="userDashboard">
        {showOrgBranding &&
          (organizationName || certificateConfig?.orgLogoURL) && (
            <div className="userDashboardOrgBranding">
              {certificateConfig?.orgLogoURL && (
                <img
                  src={certificateConfig.orgLogoURL}
                  alt=""
                  className="userDashboardOrgBranding__logo"
                />
              )}
              {organizationName && (
                <span className="userDashboardOrgBranding__name">
                  {organizationName}
                </span>
              )}
            </div>
          )}
        <div className="userDashboardTrendingNow">
          {isLoadingTrending ? (
            <ShimmerTrending />
          ) : institutionalApproved === false ? (
            <div className="userDashboardTrending userDashboardTrendingLocked">
              <div className="userDashboardTrendingCont userDashboardTrendingContDemo">
                <p>Trending Now</p>
                <p>
                  {trendingNews.length > 0
                    ? truncateDescription(
                        trendingNews[0].description ||
                          "No description available",
                      )
                    : "Stay updated with the latest news and insights."}
                </p>
              </div>
              <Slider {...settings} className="userDashboardTrendingSlider">
                {trendingNews.length > 0 ? (
                  trendingNews.map((news) => (
                    <img
                      key={news.id}
                      src={news.image}
                      onError={(e) => (e.target.src = trend)}
                      className="trendingNewsImage"
                      alt="Trending News"
                    />
                  ))
                ) : (
                  <></>
                )}
              </Slider>
            </div>
          ) : (
            <Link
              to="/trending-news"
              className="userDashboardTrending"
              style={{ textDecoration: "none" }}
            >
              <div className="userDashboardTrendingCont userDashboardTrendingContDemo">
                <p>Trending Now</p>
                <p>
                  {trendingNews.length > 0
                    ? truncateDescription(
                        trendingNews[0].description ||
                          "No description available",
                      )
                    : "Stay updated with the latest news and insights."}
                </p>
              </div>
              <Slider {...settings} className="userDashboardTrendingSlider">
                {trendingNews.length > 0 ? (
                  trendingNews.map((news) => (
                    <img
                      key={news.id}
                      src={news.image}
                      onError={(e) => (e.target.src = trend)}
                      className="trendingNewsImage"
                      alt="Trending News"
                    />
                  ))
                ) : (
                  <></>
                )}
              </Slider>
            </Link>
          )}
          {isLoadingUpdates ? (
            <ShimmerUpdates />
          ) : (
            <div className="userDashboaordupdated">
              {showLicenseBox && licenseLabel && (
                <div className="userDashboardLicenseBox">
                  <p className="userDashboardLicenseBoxTitle">
                    {licenseLabel}.
                  </p>
                  <p className="userDashboardLicenseBoxCopy">
                    {currentYear} BMEssentia L.L.C, All Rights Reserved.
                  </p>
                </div>
              )}
              <div className="userDashbaordUpdatesBox">
                <div className="userDashbaordUpdatesBoxHeading">
                  <p>
                    Updates from the <span>BME</span>ssentia Team!
                  </p>
                </div>
                <div className="userDashbaordUpdatesBoxPara">
                  <p>
                    {bmeUpdates.find((update) => update.id === "update1")?.note
                      ? truncateNote(
                          bmeUpdates.find((update) => update.id === "update1")
                            .note,
                        )
                      : "No updates available"}
                  </p>
                </div>
                <div className="userDashbaordUpdatesBoxImgs">
                  {bmeUpdates.map((update) => (
                    <img
                      key={update.id}
                      src={update.image}
                      alt={`Update ${update.id}`}
                      onClick={() => handleUpdatesClick(update)}
                      style={{ cursor: "pointer" }}
                      onError={(e) => (e.target.src = trend)}
                    />
                  ))}
                </div>
              </div>
              <div
                className="userDashbaordUpdatesBox"
                style={{ display: "flex", justifyContent: "center" }}
              >
                <Slider {...settings2} style={{ height: "100%", width: "77%" }}>
                  <div
                    className="userDashbaordUpdatesBoxCompleted"
                    onClick={handleCompletedCoursesClick}
                    style={{
                      cursor:
                        statsForStack.completedCourses > 0
                          ? "pointer"
                          : "default",
                    }}
                  >
                    <div className="userDashbaordUpdatesBoxCompletedImg">
                      <img className="skipopen" src={books} alt="" />
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedHead">
                      <p>
                        Completed <br /> Courses
                      </p>
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedNumb">
                      <p>{userData.completedCourses}</p>
                    </div>
                  </div>
                  <div
                    className="userDashbaordUpdatesBoxCompleted"
                    onClick={handleCompletedDevicesClick}
                    style={{
                      cursor:
                        statsForStack.completedDevices > 0
                          ? "pointer"
                          : "default",
                    }}
                  >
                    <div className="userDashbaordUpdatesBoxCompletedImg">
                      <img className="skipopen" src={devices} alt="" />
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedHead">
                      <p>
                        Completed <br /> Devices
                      </p>
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedNumb">
                      <p>{userData.completedDevices}</p>
                    </div>
                  </div>
                  <div
                    className="userDashbaordUpdatesBoxCompleted"
                    onClick={handleRetakeQuizClick}
                    style={{
                      cursor:
                        statsForStack.retakeDetails.length > 0
                          ? "pointer"
                          : "default",
                    }}
                  >
                    <div className="userDashbaordUpdatesBoxCompletedImg">
                      <img className="skipopen" src={quizComplete} alt="" />
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedHead">
                      <p>
                        Retake <br /> Quizzes
                      </p>
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedNumb">
                      <p>{userData.retakeQuizzes}</p>
                    </div>
                  </div>
                  <div
                    className="userDashbaordUpdatesBoxCompleted"
                    onClick={handleAllQuizClick}
                  >
                    <div className="userDashbaordUpdatesBoxCompletedImg">
                      <img className="skipopen" src={quiz} alt="" />
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedHead">
                      <p>
                        Total <br /> Quizzes
                      </p>
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedNumb">
                      <p>{userData.totalQuizzes}</p>
                    </div>
                  </div>
                  <div
                    className="userDashbaordUpdatesBoxCompleted"
                    onClick={handleCompletedBmessentialsClick}
                    style={{
                      cursor:
                        userData.completedBmessentials > 0
                          ? "pointer"
                          : "default",
                    }}
                  >
                    <div className="userDashbaordUpdatesBoxCompletedImg">
                      <img className="skipopen" src={books} alt="" />
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedHead">
                      <p>
                        Completed <br /> BMEssentials
                      </p>
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedNumb">
                      <p>{userData.completedBmessentials}</p>
                    </div>
                  </div>
                  <div
                    className="userDashbaordUpdatesBoxCompleted"
                    onClick={handleCompletedBmessenceClick}
                    style={{
                      cursor:
                        userData.completedBmessence > 0 ? "pointer" : "default",
                    }}
                  >
                    <div className="userDashbaordUpdatesBoxCompletedImg">
                      <img className="skipopen" src={devices} alt="" />
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedHead">
                      <p>
                        Completed <br /> BMEssence
                      </p>
                    </div>
                    <div className="userDashbaordUpdatesBoxCompletedNumb">
                      <p>{userData.completedBmessence}</p>
                    </div>
                  </div>
                </Slider>
              </div>
            </div>
          )}
        </div>

        <div className="userDashbpardSavedDevices">
          {isLoadingActiveCohorts ? (
            <></>
          ) : (
            <div className="userDashboardCohortSection">
            
              <div className="userDashboardCohortCardsMain">
                {activeCohorts.length > 0 ? (
                  activeCohorts.length > 2 ? (
                    <Slider {...getCohortSliderSettings(activeCohorts.length)}>
                      {activeCohorts.map((cohort) => (
                        <div
                          key={cohort.enrollmentKey}
                          className="userDashboardCohortSlide"
                        >
                          <div
                            className="userDashboardCohortCard"
                            onClick={() => handleCohortNavigate(cohort)}
                          >
                            <div className="userDashboardCohortCardTop">
                              <div className="userDashboardCohortTutor">
                                <img
                                  src={cohort.tutorImage || trend}
                                  alt={cohort.tutorName || "Tutor"}
                                  onError={(e) => (e.currentTarget.src = trend)}
                                />
                                <span>{cohort.tutorName || "BME Specialist"}</span>
                              </div>
                            </div>
                            <div className="userDashboardCohortCardBody">
                              <img
                                src={cohort.courseImage || trend}
                                alt={cohort.subjectName || "Cohort"}
                                onError={(e) => (e.currentTarget.src = trend)}
                              />
                              <h3>{cohort.subjectName || "Untitled Cohort"}</h3>
                            </div>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleCohortNavigate(cohort);
                              }}
                            >
                              Enter Cohort Space
                            </button>
                          </div>
                        </div>
                      ))}
                    </Slider>
                  ) : (
                    <div className="userDashboardCohortCardsStatic">
                      {activeCohorts.map((cohort) => (
                        <div
                          key={cohort.enrollmentKey}
                          className="userDashboardCohortSlide"
                        >
                          <div
                            className="userDashboardCohortCard"
                            onClick={() => handleCohortNavigate(cohort)}
                          >
                            <div className="userDashboardCohortCardTop">
                              <div className="userDashboardCohortTutor">
                                <img
                                  src={cohort.tutorImage || trend}
                                  alt={cohort.tutorName || "Tutor"}
                                  onError={(e) => (e.currentTarget.src = trend)}
                                />
                                <span>{cohort.tutorName || "BME Specialist"}</span>
                              </div>
                            </div>
                            <div className="userDashboardCohortCardBody">
                              <img
                                src={cohort.courseImage || trend}
                                alt={cohort.subjectName || "Cohort"}
                                onError={(e) => (e.currentTarget.src = trend)}
                              />
                              <h3>{cohort.subjectName || "Untitled Cohort"}</h3>
                            </div>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleCohortNavigate(cohort);
                              }}
                            >
                              Enter Cohort Space
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <div className="userDashboardTutorEmpty">
                    <p>No active tutoring cohorts yet.</p>
                    <button
                      type="button"
                      onClick={() => navigate("/specialists")}
                    >
                      Meet BME Specialists
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {isLoadingActiveDevices ? (
            <ShimmerActiveSection />
          ) : (
            <div className="userDashboardSavedDevicesBox">
              <div className="userDashboardSavedDevicesBoxHeading">
                <p>Active Devices</p>
                <p>Swipe for more</p>
              </div>
              <div className="userDashboardSavedDevicesBoxCardsMain">
                <div className="userDashboardSavedDevicesBoxCards">
                  <Slider {...getSliderSettings(visibleActiveDevices.length)}>
                    {visibleActiveDevices.length > 0 ? (
                      visibleActiveDevices.map((device) => (
                        <div
                          key={device.deviceId}
                          className="userDashboardSavedDevicesBoxCardsCont"
                          onClick={() => handleDeviceNavigate(device.deviceId)}
                        >
                          <img
                            src={device.thumbnail}
                            alt={device.productName}
                            onClick={() =>
                              handleDeviceNavigate(device.deviceId)
                            }
                          />
                          <p>{device.productName}</p>
                          <div className="activeCourseSliderCardRightProgress">
                            <div
                              className="progressBarChild"
                              style={{ width: 60, height: 50 }}
                            >
                              <CircularProgressbar
                                value={device.topicCompletionPercentage}
                                text={`${device.topicCompletionPercentage}%`}
                                styles={buildStyles({
                                  textColor: "white",
                                  pathColor: "#0090FF",
                                  trailColor: "#2f3d54",
                                  textSize: "20px",
                                })}
                                strokeWidth={15}
                              />
                              <center>
                                <p>Device</p>
                              </center>
                            </div>
                            <div
                              className="progressBarChild progressBarChild2"
                              style={{ width: 60 }}
                            >
                              <CircularProgressbar
                                value={0}
                                text="0%"
                                styles={buildStyles({
                                  textColor: "white",
                                  pathColor: "#DB5C00",
                                  trailColor: "#2f3d54",
                                  textSize: "20px",
                                })}
                                strokeWidth={15}
                              />
                              <center>
                                <p>Quizzes</p>
                              </center>
                            </div>
                          </div>
                          <center>
                            <button
                              className="activeCourseButtonCont"
                              onClick={() =>
                                handleDeviceNavigate(device.deviceId)
                              }
                            >
                              Continue
                            </button>
                          </center>
                        </div>
                      ))
                    ) : (
                      <p className="noSavedDevices">
                        No active devices available
                      </p>
                    )}
                  </Slider>
                </div>
              </div>
            </div>
          )}

          {isLoadingActiveCourses ? (
            <ShimmerActiveSection />
          ) : (
            <div className="userDashboardSavedDevicesBox userDashboardSavedDevicesBoxCourse">
              <div className="userDashboardSavedDevicesBoxHeading">
                <p>Active Courses</p>
                <p>Swipe for more</p>
              </div>
              <div className="userDashboardSavedDevicesBoxCardsMain">
                <div className="userDashboardSavedDevicesBoxCards">
                  <Slider {...getSliderSettings(visibleSavedCourses.length)}>
                    {visibleSavedCourses.length > 0 ? (
                      visibleSavedCourses.map((course, index) => (
                        <div
                          key={course.courseId}
                          className="userDashboardSavedDevicesBoxCardsContMain"
                        >
                          <div
                            className={`userDashboardSavedDevicesBoxCardsCont userDashboardSavedDevicesBoxCardsCont2 cardColor-${
                              index % 3
                            }`}
                            onClick={() =>
                              handleCourseNavigate(course.courseId)
                            }
                          >
                            <center>
                              <img
                                src={course.coverImage}
                                alt={course.courseName}
                                onClick={() =>
                                  handleCourseNavigate(course.courseId)
                                }
                              />
                            </center>
                            <p>{course.courseName}</p>
                            <div className="activeCourseSliderCardRightProgress activeCourseSliderCardRightProgress2">
                              <div
                                className="progressBarChild"
                                style={{ width: 65 }}
                              >
                                <CircularProgressbar
                                  value={course.topicCompletionPercentage}
                                  text={`${course.topicCompletionPercentage}%`}
                                  styles={buildStyles({
                                    textColor: "white",
                                    pathColor: "#0090FF",
                                    trailColor: "#2f3d54",
                                    textSize: "20px",
                                  })}
                                  strokeWidth={15}
                                />
                                <center>
                                  <p>Course</p>
                                </center>
                              </div>
                              <div
                                className="progressBarChild progressBarChild2"
                                style={{ width: 65 }}
                              >
                                <CircularProgressbar
                                  value={course.quizCompletionPercentage}
                                  text={`${course.quizCompletionPercentage}%`}
                                  styles={buildStyles({
                                    textColor: "white",
                                    pathColor: "#DB5C00",
                                    trailColor: "#2f3d54",
                                    textSize: "20px",
                                  })}
                                  strokeWidth={15}
                                />
                                <center>
                                  <p>Quizzes</p>
                                </center>
                              </div>
                            </div>
                            <button
                              onClick={() =>
                                handleCourseNavigate(course.courseId)
                              }
                            >
                              Continue
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="noSavedDevices">
                        No active courses available
                      </p>
                    )}
                  </Slider>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="userDashboardBmessentialsSection">
          {isLoadingBmessentials ? (
            <ShimmerActiveSection />
          ) : (
            <>
              <div className="bmeActiveHeading">
                <p>
                  Active <span>BME</span>ssentials Modules<span>.</span>
                </p>
              </div>
              <div className="bmeActiveSliderComp">
                {visibleBmessentialsModules.length > 0 ? (
                  <Slider
                    {...getSliderSettings(visibleBmessentialsModules.length)}
                  >
                    {visibleBmessentialsModules.map((mod) => (
                      <div key={mod.id} className="bmeActiveSlideWrap">
                        <div
                          className="bmeActiveCard"
                          onClick={() => handleBmessentialsNavigate(mod.id)}
                        >
                          <div className="bmeActiveCardTitle">{mod.title}</div>
                          <div className="bmeActiveCardImg">
                            <img src={mod.thumbnailUrl} alt={mod.title} />
                          </div>
                          <div className="bmeActiveProgressWrapper">
                            <div
                              className="bmeActiveProgressOuter"
                              title={
                                mod.type !== "pdf" &&
                                (mod.pdf?.pdfUrl || mod.pdf)
                                  ? `Video ${mod.videoProgressPercent ?? 0}% · PDF ${mod.pdfProgressPercent ?? 0}%`
                                  : mod.type === "pdf"
                                    ? `PDF ${mod.pdfProgressPercent ?? 0}%`
                                    : `Video ${mod.videoProgressPercent ?? 0}%`
                              }
                            >
                              <div
                                className="bmeActiveProgressInner"
                                style={{
                                  width: `${mod.progressPercent || 0}%`,
                                }}
                              >
                                <span>{mod.progressPercent || 0}%</span>
                              </div>
                            </div>
                          </div>
                          <button
                            className="bmeActiveCardBtn"
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBmessentialsNavigate(mod.id);
                            }}
                          >
                            Continue
                          </button>
                        </div>
                      </div>
                    ))}
                  </Slider>
                ) : (
                  <p className="noSavedDevices">
                    No active BMEssentials available
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        <div className="userDashboardBmessenceSection">
          {isLoadingBmessence ? (
            <ShimmerActiveSection />
          ) : (
            <>
              <div className="bmeActiveHeading">
                <p>
                  Active <span>BME</span>ssence Guides<span>.</span>
                </p>
              </div>
              <div className="bmeActiveSliderComp">
                {visibleBmessenceModules.length > 0 ? (
                  <Slider
                    {...getSliderSettings(visibleBmessenceModules.length)}
                  >
                    {visibleBmessenceModules.map((mod) => (
                      <div key={mod.id} className="bmeActiveSlideWrap">
                        <div
                          className="bmeActiveCard"
                          onClick={() => handleBmessenceNavigate(mod.id)}
                        >
                          <div className="bmeActiveCardTitle">{mod.title}</div>
                          <div className="bmeActiveCardImg">
                            <img src={mod.thumbnailUrl} alt={mod.title} />
                          </div>
                          <div className="bmeActiveProgressWrapper">
                            <div className="bmeActiveProgressOuter">
                              <div
                                className="bmeActiveProgressInner bmeActiveProgressInnerBmessence"
                                style={{
                                  width: `${mod.progressPercent || 0}%`,
                                }}
                              />
                              <span className="bmeActiveProgressLabelCenter">
                                {mod.progressPercent || 0}%
                              </span>
                            </div>
                          </div>
                          <button
                            className="bmeActiveCardBtn"
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBmessenceNavigate(mod.id);
                            }}
                          >
                            Continue
                          </button>
                        </div>
                      </div>
                    ))}
                  </Slider>
                ) : (
                  <p className="noSavedDevices">
                    No active BMEssence available
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {showAdvancedAnalytics && (
          <div className="preogreeBarDash">
            <ProgressTrackingGraph />
          </div>
        )}
        <div className="activeCouresesDash">
          <ActiveCoursesSliders institutionalApproved={institutionalApproved} />
        </div>
      </div>

      {showShareDialog && selectedUpdate && (
        <div className="customDialogOverlay" onClick={handleCloseDialog}>
          <div
            className="customDialog menhooooo"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="congratsCrossIcon"
              onClick={handleCloseDialog}
              style={{ cursor: "pointer", marginBottom: "10px" }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 0 0 0 0-1.41z" />
              </svg>
            </div>
            <div className="userDashbaordUpdatesBoxHeading omenia_seen">
              <p>
                Updates from the <span>BME</span>ssentia Team!
              </p>
            </div>
            <div className="userDashbaordUpdatesBoxPara seen_oraclee">
              <p>{selectedUpdate.note}</p>
            </div>
            <div className="userDashbaordUpdatesBoxImgs manis_sheep">
              <img
                src={selectedUpdate.image}
                alt={`Update ${selectedUpdate.id}`}
                onError={(e) => (e.target.src = trend)}
              />
            </div>
            {allowExport &&
              selectedUpdate.pdf &&
              typeof selectedUpdate.pdf === "string" &&
              selectedUpdate.pdf.trim() !== "" && (
                <div className="userDashbaordUpdatesBoxPdf">
                  <button
                    type="button"
                    className="userDashboardDownloadPdfBtn"
                    onClick={handleDownloadPdf}
                  >
                    Download PDF
                  </button>
                </div>
              )}
          </div>
        </div>
      )}

      {showCompletedCoursesDialog && (
        <div className="quizDialogOverlay">
          <div className="quizDialog">
            <div className="quizDialogHeader">
              <h2>Completed Courses</h2>
              <div className="quizDialogClose" onClick={handleCloseDialog}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="red"
                >
                  <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 0 0 0 0-1.41z" />
                </svg>
              </div>
            </div>
            <div className="quizDialogList">
              {completedCoursesList.length === 0 ? (
                <p>No completed courses available.</p>
              ) : (
                completedCoursesList.map((course, index) => (
                  <div
                    key={course.courseId}
                    className={`quizDialogItem${course.isLocked ? " quizDialogItemLocked" : ""}`}
                    onClick={() => handleCourseClick(course)}
                  >
                    <p>
                      {course.courseName}
                      {course.isLocked ? " (Not in stack)" : ""}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showCompletedDevicesDialog && (
        <div className="quizDialogOverlay">
          <div className="quizDialog">
            <div className="quizDialogHeader">
              <h2>Completed Devices</h2>
              <div className="quizDialogClose" onClick={handleCloseDialog}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="red"
                >
                  <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 0 0 0 0-1.41z" />
                </svg>
              </div>
            </div>
            <div className="quizDialogList">
              {completedDevicesList.length === 0 ? (
                <p>No completed devices available.</p>
              ) : (
                completedDevicesList.map((device, index) => (
                  <div
                    key={device.deviceId}
                    className={`quizDialogItem${device.isLocked ? " quizDialogItemLocked" : ""}`}
                    onClick={() => handleDeviceClick(device)}
                  >
                    <p>
                      {device.productName}
                      {device.isLocked ? " (Not in stack)" : ""}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {showCompletedBmessentialsDialog && (
        <div className="quizDialogOverlay">
          <div className="quizDialog">
            <div className="quizDialogHeader">
              <h2>Completed BMEssentials</h2>
              <div className="quizDialogClose" onClick={handleCloseDialog}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="red"
                >
                  <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 0 0 0 0-1.41z" />
                </svg>
              </div>
            </div>
            <div className="quizDialogList">
              {completedBmessentialsList.length === 0 ? (
                <p>No completed BMEssentials available.</p>
              ) : (
                completedBmessentialsList.map((module) => (
                  <div
                    key={module.id}
                    className={`quizDialogItem${module.isLocked ? " quizDialogItemLocked" : ""}`}
                    onClick={() => {
                      if (module.isLocked) {
                        showNotInStackToast(module.title);
                        return;
                      }
                      handleBmessentialsNavigate(module.id);
                      setShowCompletedBmessentialsDialog(false);
                    }}
                  >
                    <p>
                      {module.title}
                      {module.isLocked ? " (Locked)" : ""}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {showCompletedBmessenceDialog && (
        <div className="quizDialogOverlay">
          <div className="quizDialog">
            <div className="quizDialogHeader">
              <h2>Completed BMEssence</h2>
              <div className="quizDialogClose" onClick={handleCloseDialog}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="red"
                >
                  <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 0 0 0 0-1.41z" />
                </svg>
              </div>
            </div>
            <div className="quizDialogList">
              {completedBmessenceList.length === 0 ? (
                <p>No completed BMEssence available.</p>
              ) : (
                completedBmessenceList.map((module) => (
                  <div
                    key={module.id}
                    className={`quizDialogItem${module.isLocked ? " quizDialogItemLocked" : ""}`}
                    onClick={() => {
                      if (module.isLocked) {
                        showNotInStackToast(module.title);
                        return;
                      }
                      handleBmessenceNavigate(module.id);
                      setShowCompletedBmessenceDialog(false);
                    }}
                  >
                    <p>
                      {module.title}
                      {module.isLocked ? " (Locked)" : ""}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {!isLoadingTrending &&
        !isLoadingUpdates &&
        !isLoadingActiveDevices &&
        !isLoadingActiveCourses &&
        !isLoadingBmessentials &&
        !isLoadingBmessence &&
        showTour &&
        !dashboardTourCompleted && (
          <ProductTour
            steps={tourSteps}
            onComplete={() => {
              console.log("Tour completed, calling markTourCompleted");
              markTourCompleted();
            }}
          />
        )}
    </>
  );
}
