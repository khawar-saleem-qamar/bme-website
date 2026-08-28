import CustomProgressBar from "../../customComponents/XP-ProgressBar/customProgressBar";
import CustomInput from "../instituteType/instituteSteps/step3/custominput";
import "./MyStack.css";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import sword from "../assets/t.webp";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import { firestore } from "../../firebase";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  updateDoc,
  deleteField,
} from "firebase/firestore";
import ProductTour from "../../customComponents/ProductTour/ProductTour";
import CustomScrollArea from "../CustomScrollArea/CustomScrollArea";
import { getMyStackRoutePlan } from "../../utils/bulkAccessUtils";
import {
  titlesLooselyMatch,
  resolveBmessenceDisplayPara,
} from "../../utils/freeTrialContent";
import {
  getCourseDisplayTitle,
  resolveLiveCourseTitle,
} from "../../utils/courseTitles";
import { markStackChooseSession } from "../../utils/stackOnboarding";

function goStartStackCreation(navigate, path) {
  markStackChooseSession();
  navigate(path);
}

// ── Cross icon (only used when you still want placeholder slots) ─────────────
function CrossIcon() {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{
        color: "var(--secondColor)",
        transform: "skewX(-12deg)",
        display: "inline-block",
        verticalAlign: "middle",
        margin: "0 4px 1px 2px",
      }}
      aria-hidden="true"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function truncateText(text, maxLength = 40, ellipsis = "…") {
  if (!text) return "My Stack";
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + ellipsis;
}

function stripHtmlToText(html) {
  if (!html || typeof html !== "string") return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Prefer long BMEssence paragraph label over short G.x admin title. */
function resolveMyStackBmessenceLabel(raw, modules = []) {
  const label =
    typeof raw === "string"
      ? raw.trim()
      : String(raw?.title || raw?.name || raw?.text || "").trim();
  if (!label) return "";

  const para = resolveBmessenceDisplayPara(label);
  if (para && (para.includes("—") || para.includes(" - ") || para.length >= 48)) {
    return para;
  }

  const mod = (modules || []).find(
    (m) =>
      titlesLooselyMatch(label, m.title) ||
      (para && titlesLooselyMatch(para, m.title)),
  );
  if (mod) {
    const fromTitle = resolveBmessenceDisplayPara(mod.title || "");
    if (
      fromTitle &&
      (fromTitle.includes("—") ||
        fromTitle.includes(" - ") ||
        fromTitle.length >= 48)
    ) {
      return fromTitle;
    }
    const overview = stripHtmlToText(
      mod.moduleOverviewHtml || mod.video?.moduleOverviewHtml || "",
    );
    if (overview.length >= 48) return overview;
    if (mod.title && mod.title.length > label.length) return mod.title;
  }

  return para || label;
}

function toListItems(arr) {
  return (arr || []).map((text, idx) => ({
    id: idx + 1,
    text: text || null,
  }));
}

const MY_STACK_CATALOG_TTL_MS = 5 * 60 * 1000;
let myStackCatalogCache = null;
let myStackCatalogInflight = null;

function fetchMyStackCatalogs() {
  if (
    myStackCatalogCache &&
    Date.now() - myStackCatalogCache.at < MY_STACK_CATALOG_TTL_MS
  ) {
    return Promise.resolve(myStackCatalogCache);
  }
  if (myStackCatalogInflight) return myStackCatalogInflight;
  myStackCatalogInflight = Promise.all([
    getDocs(collection(firestore, "courses")),
    getDocs(collection(firestore, "expertiesCourse")),
    getDocs(collection(firestore, "products")),
    getDocs(collection(firestore, "bmessential_module")),
    getDocs(collection(firestore, "bmessence_module")),
  ])
    .then(
      ([
        coursesSnap,
        expertiseSnap,
        productsSnap,
        bmeModSnap,
        essenceModSnap,
      ]) => {
        myStackCatalogCache = {
          coursesSnap,
          expertiseSnap,
          productsSnap,
          bmeModSnap,
          essenceModSnap,
          at: Date.now(),
        };
        myStackCatalogInflight = null;
        return myStackCatalogCache;
      },
    )
    .catch((err) => {
      myStackCatalogInflight = null;
      throw err;
    });
  return myStackCatalogInflight;
}

export default function MyStackInterface() {
  const [stackName, setStackName] = useState("My Stack");
  const [stackLoading, setStackLoading] = useState(true);
  const [stackError, setStackError] = useState(null);
  const [hasNoActiveStack, setHasNoActiveStack] = useState(false);
  const [stackData, setStackData] = useState({
    courseList: [],
    expandCourseList: [],
    deviceList: [],
    bmessentialsList: [],
    bmessenceList: [],
  });

  const { courseList, expandCourseList, deviceList, bmessentialsList } =
    stackData;

  const { bmessenceList } = stackData;
  // Split devices evenly across left/right lists.
  // Examples: 12 => 6/6, 13 => 6/7 (left uses floor).
  const splitIndex = Math.floor(deviceList.length / 2);
  const firstHalf = deviceList.slice(0, splitIndex);
  const secondHalf = deviceList.slice(splitIndex);

  const navigate = useNavigate();
  const onGoWeb = () => {
    navigate("/userDashboard");
  };
  const { cycle } = useParams();
  const [isScrolled, setIsScrolled] = useState(false);

  const [daysLeft, setDaysLeft] = useState(0);
  const [durationLabel, setDurationLabel] = useState("30 Day Cycle");
  const [subscriptionTypeLabel, setSubscriptionTypeLabel] = useState("Monthly");
  const [currentCycle, setCurrentCycle] = useState(1);
  const [showStackHistoryModal, setShowStackHistoryModal] = useState(false);
  const [previousStack, setPreviousStack] = useState(null);
  const [currentStackId, setCurrentStackId] = useState(null);
  const [currentStackIsCustom, setCurrentStackIsCustom] = useState(false);
  const [stackExpiredForYearly, setStackExpiredForYearly] = useState(false);
  const hasLoadedInitialStackRef = useRef(false);
  const lastSavedStackNameRef = useRef("My Stack");

  const [stackCoursesCompleted, setStackCoursesCompleted] = useState(0);
  const [stackDevicesCompleted, setStackDevicesCompleted] = useState(0);
  const [stackBMEssentialsCompleted, setStackBMEssentialsCompleted] =
    useState(0);
  const [stackBMEssenceCompleted, setStackBMEssenceCompleted] = useState(0);
  const [stackProgressPercent, setStackProgressPercent] = useState(0);

  const isThreeMonthPlan = cycle === "2";
  const isYearlyPlan = cycle === "3";
  const showCancelFocusStackButton =
    isYearlyPlan && subscriptionTypeLabel === "Yearly";
  const showStackHistoryButton =
    (cycle === "2" || cycle === "3") && currentCycle >= 2;

  const [showTour, setShowTour] = useState(false);
  const userId = localStorage.getItem("uid");

  // Tutorial steps are tailored per plan so selectors always match what is visible.
  const tourSteps = (() => {
    const steps = [
      {
        title: "Welcome to Your Stack Interface!",
        description:
          "This is your personal stack dashboard where you can track everything assigned in your learning stack — courses, devices, expertise, and BMEssentials.",
        completePage: true,
        scrollPrecentage: 0,
      },
      {
        selector: ".mtStackProgressBox",
        title: "Stack Progress",
        description:
          "This section shows your overall stack progress — how many courses, devices, BMEssentials and BMEssence you have completed out of the total assigned in your stack.",
        position: "right",
      },
      {
        selector: ".mtStackProgressBoxprogressbar",
        title: "XP Progress Bar",
        description:
          "This progress bar visually tracks your stack completion percentage. As you complete courses, devices, and BMEssentials, the bar fills up toward 100%.",
        position: "right",
      },
      {
        selector: ".stackLeftName",
        title: "Update Stack Name",
        description:
          "You can rename your stack here. Use a name that helps you identify this learning path.",
        position: "right",
      },
    ];

    // Learning Cycle + Duration/Subscription only exist for non-yearly plans.
    if (!isYearlyPlan) {
      steps.push(
        {
          selector: ".stackLearningCycle",
          title: "Learning Cycle",
          description:
            "This shows how many days are left in your current learning cycle and, for quarterly plans, which cycle (1–3) you are in.",
          position: "right",
        },
        {
          selector: ".stackLeftLearning",
          title: "Duration & Subscription",
          description:
            "Your learning path duration and subscription type (Monthly, Quarterly, or Yearly) are shown here.",
          position: "right",
        },
      );
    } else {
      // Yearly plan: highlight the focus window instead of the standard cycle box.
      steps.push({
        selector: ".focusWindow",
        title: "Focus Window",
        description:
          "For yearly plans, this shows your active focus window — how many days you have to focus on this stack within your year-long subscription.",
        position: "right",
      });
    }

    // Stack History is only relevant when the button is visible.
    if (showStackHistoryButton) {
      steps.push({
        selector: ".stackHistorySection",
        title: "Stack History",
        description:
          "For multi-cycle plans, you can view and switch to previous stacks you have completed.",
        position: "right",
      });
    }

    steps.push(
      {
        selector: ".stackFirstBox",
        title: "Master BME Courses",
        description:
          "These are the core BME courses included in your stack. Complete them to build your foundational biomedical engineering knowledge.",
        position: "left",
      },
      {
        selector: ".stackSecondBox",
        title: "Expand Your Expertise",
        description:
          "This is your expertise course — a specialized course to deepen your knowledge in a specific area beyond the core curriculum.",
        position: "left",
      },
      {
        selector: ".stackThiirdBox:not(.stackFourthBox)",
        title: "Devices",
        description:
          "These are the medical devices assigned in your stack. Study each device to understand its workings, applications, and clinical relevance.",
        position: "left",
      },
          {
            selector: ".stackFourthBox",
            title: "BMEssentials",
            description:
              "BMEssentials are focused learning modules — short videos and PDFs that cover essential biomedical engineering topics in your stack.",
            position: "left",
          },
          {
            selector: ".stackFifthBox",
            title: "BMEssence",
            description:
              "BMEssence are focused learning modules — PDFs that cover essential biomedical engineering topics in your stack.",
            position: "left",
          },
      {
        selector: ".myStackLearningCont",
        title: "Continue Learning",
        description:
          "Click here to jump back to your dashboard and continue learning from where you left off it!",
        position: "top",
      },
    );

    return steps;
  })();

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
          MyStack: true,
        },
        { merge: true },
      );
      console.log("MyStack tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking MyStack tour as completed:", error);
    }
  };

  // ── Handle Open Stack History ───────────────────────────────────────────────
  const handleOpenStackHistory = async () => {
    const uid = localStorage.getItem("uid");
    if (!uid || !currentStackId) return;
    try {
      const snap = await getDocs(
        collection(firestore, "users", uid, "customStack"),
      );
      const docs = snap.docs
        .map((doc) => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate?.() || new Date(0),
        }))
        .sort((a, b) => b.createdAt - a.createdAt);
      const idx = docs.findIndex((s) => s.id === currentStackId);
      const prev = idx >= 0 && idx + 1 < docs.length ? docs[idx + 1] : null;
      setPreviousStack(prev);
      setShowStackHistoryModal(true);
    } catch (err) {
      console.error("Stack history fetch:", err);
    }
  };

  useEffect(() => {
    const checkTourStatus = async () => {
      if (!userId) {
        setShowTour(false);
        return;
      }

      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", userId);
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          setShowTour(!tutorialData.MyStack);
        } else {
          setShowTour(true);
        }
      } catch (error) {
        console.error("Error checking MyStack tour status:", error);
        setShowTour(true);
      }
    };

    checkTourStatus();
  }, [userId]);

  // ────────────────────────────────────────────────────────────────────────────
  // Fetch logic – using localStorage uid
  // ────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const loadStack = async () => {
      setStackLoading(true);
      setStackError(null);
      setHasNoActiveStack(false);

      const uid = localStorage.getItem("uid"); // ← adjust key if different (e.g. "userId")

      console.log("[MyStack] UID from localStorage:", uid || "NOT FOUND");

      if (!uid) {
        console.warn(
          "[MyStack] No user ID in localStorage → showing empty stack",
        );
        setStackData({
          courseList: [],
          expandCourseList: [],
          deviceList: [],
          bmessentialsList: [],
          bmessenceList: [],
        });
        setStackName("My Stack");
        setCurrentStackId(null);
        setHasNoActiveStack(true);
        setStackLoading(false);
        return;
      }

      try {
        console.log("[MyStack] Loading stack for UID:", uid);

        const userDocRef = doc(firestore, "users", uid);
        const userSnap = await getDoc(userDocRef);
        if (cancelled) return;

        const selected = userSnap.exists()
          ? userSnap.data().selectedPrebuildStack
          : null;

        if (!selected || !selected.stackId) {
          console.log("[MyStack] No selected stack found in user document");
          setStackData({
            courseList: [],
            expandCourseList: [],
            deviceList: [],
            bmessentialsList: [],
            bmessenceList: [],
          });
          setStackName("My Stack");
          setCurrentStackId(null);
          setDaysLeft(0);
          setDurationLabel("30 Day Cycle");
          setSubscriptionTypeLabel("Monthly");
          setCurrentCycle(1);
          setStackCoursesCompleted(0);
          setStackDevicesCompleted(0);
          setStackBMEssentialsCompleted(0);
          setStackBMEssenceCompleted(0);
          setStackProgressPercent(0);
          setHasNoActiveStack(true);
          setStackLoading(false);
          return;
        }

        console.log("[MyStack] Selected stack ID:", selected.stackId);
        console.log("[MyStack] Is custom stack?", !!selected.customStack);

        const isCustomStack = selected.customStack === true;
        setCurrentStackIsCustom(isCustomStack);
        let stackDocRef = isCustomStack
          ? doc(firestore, "users", uid, "customStack", selected.stackId)
          : doc(firestore, "preBuildStacks", selected.stackId);

        console.log("[MyStack] Fetching from path:", stackDocRef.path);

        const catalogsPromise = fetchMyStackCatalogs();
        let stackSnap = await getDoc(stackDocRef);
        if (cancelled) return;

        if (!stackSnap.exists() && isCustomStack) {
          console.log(
            "[MyStack] Custom stack not found → trying preBuildStacks fallback",
          );
          stackDocRef = doc(firestore, "preBuildStacks", selected.stackId);
          stackSnap = await getDoc(stackDocRef);
        }

        if (!stackSnap.exists()) {
          console.error(
            "[MyStack] Stack document not found for ID:",
            selected.stackId,
          );
          setStackError("Stack not found.");
          setStackData({
            courseList: [],
            expandCourseList: [],
            deviceList: [],
            bmessentialsList: [],
            bmessenceList: [],
          });
          setStackName(selected.stackName || "My Stack");
          setDaysLeft(0);
          setStackCoursesCompleted(0);
          setStackDevicesCompleted(0);
          setStackBMEssentialsCompleted(0);
          setStackBMEssenceCompleted(0);
          setStackProgressPercent(0);
          setStackLoading(false);
          return;
        }

        // ── Document successfully fetched ─────────────────────────────────────
        console.log("[MyStack] Document fetched successfully");
        console.log("  → Document ID:", stackSnap.id);
        console.log("  → Full path:", stackSnap.ref.path);
        console.log(
          "  → Stack name:",
          stackSnap.data()?.stackName || "(not set)",
        );

        const d = stackSnap.data();
        const userData = userSnap.exists() ? userSnap.data() : {};

        const coursesRaw = Array.isArray(d.courses) ? d.courses : [];
        const devices = Array.isArray(d.devices) ? d.devices : [];
        const expandCourseListRaw =
          Array.isArray(d.expandCourseList) && d.expandCourseList.length > 0
            ? d.expandCourseList.map((x) => x?.text ?? x).filter(Boolean)
            : d.expertiseCourse
              ? [d.expertiseCourse]
              : [];
        const bmessentials = Array.isArray(d.bmessentials)
          ? d.bmessentials
          : d.module
            ? [d.module]
            : [];
        const bmessence = Array.isArray(d.bmessence)
          ? d.bmessence
          : Array.isArray(d.bmessenceList)
            ? d.bmessenceList
            : [];

        const resolvedStackName = d.stackName || selected.stackName || "My Stack";
        setStackName(resolvedStackName);
        lastSavedStackNameRef.current = resolvedStackName;
        hasLoadedInitialStackRef.current = true;
        setCurrentStackId(selected.stackId);
        setStackData({
          courseList: toListItems(coursesRaw),
          expandCourseList: expandCourseListRaw.map((text, idx) => ({
            id: idx + 1,
            text,
          })),
          deviceList: toListItems(devices),
          bmessentialsList: bmessentials,
          bmessenceList: (bmessence || []).map((item) =>
            resolveMyStackBmessenceLabel(item),
          ),
        });

        // ── Cycle & subscription logic (createdAt + duration from customStack) ──
        const subPlan = userData.subscriptionPlan || {};
        const plan = getMyStackRoutePlan(subPlan) || subPlan.plan;
        const expiryDate = subPlan.expiryDate?.toDate?.();
        const cycleStart =
          selected.dateTime?.toDate?.() ||
          d.createdAt?.toDate?.() ||
          new Date();
        let cycleDurationDays = 30;
        if (plan === "yearly") {
          if (selected?.yearlyStack && typeof d.duration === "number") {
            cycleDurationDays = d.duration;
          } else {
            cycleDurationDays = typeof d.duration === "number" ? d.duration : 30;
          }
        } else if (plan === "monthly" || plan === "3_months" || plan === "quarterly") {
          cycleDurationDays = 30;
        } else {
          cycleDurationDays = typeof d.duration === "number" ? d.duration : 30;
        }
        const expiresAt = new Date(cycleStart.getTime());
        expiresAt.setDate(expiresAt.getDate() + cycleDurationDays);
        const now = new Date();
        const daysRemaining = Math.max(
          0,
          Math.ceil((expiresAt - now) / (24 * 60 * 60 * 1000)),
        );

        setDaysLeft(daysRemaining);

        if (plan === "monthly" || !plan) {
          setDurationLabel("30 Day Cycle");
          setSubscriptionTypeLabel("Monthly");
          setCurrentCycle(1);
          setStackExpiredForYearly(false);
        } else if (plan === "3_months" || plan === "quarterly") {
          setDurationLabel("30 Day Cycle");
          setSubscriptionTypeLabel("Quarterly");
          if (expiryDate) {
            const start = new Date(expiryDate);
            start.setDate(start.getDate() - 90);
            const daysSinceStart = (now - start) / (24 * 60 * 60 * 1000);
            const cycleNum = Math.min(3, Math.floor(daysSinceStart / 30) + 1);
            setCurrentCycle(Math.max(1, cycleNum));
          } else {
            setCurrentCycle(1);
          }
          setStackExpiredForYearly(false);
        } else if (plan === "yearly") {
          setDurationLabel(`${cycleDurationDays} Day Cycle`);
          setSubscriptionTypeLabel("Yearly");
          setCurrentCycle(1);
          setStackExpiredForYearly(d.active === false || now >= expiresAt);
        } else {
          setDurationLabel(`${cycleDurationDays} Day Cycle`);
          setSubscriptionTypeLabel(plan || "Monthly");
          setCurrentCycle(1);
          setStackExpiredForYearly(false);
        }

        if (!cancelled) setStackLoading(false);

        const {
          coursesSnap,
          expertiseSnap,
          productsSnap,
          bmeModSnap,
          essenceModSnap,
        } = await catalogsPromise;
        if (cancelled) return;
        const liveCourses = coursesSnap.docs
          .filter((docSnap) => docSnap.data().isDeleted !== true)
          .map((docSnap) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              title: getCourseDisplayTitle(data),
              course: data.course || "",
              courseTitle: data.courseTitle || "",
              orderKey: data.orderKey || "",
              previousTitles: Array.isArray(data.previousTitles)
                ? data.previousTitles
                : [],
            };
          });
        const liveExpertise = expertiseSnap.docs
          .filter((docSnap) => docSnap.data().isDeleted !== true)
          .map((docSnap) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              title: getCourseDisplayTitle(data),
              course: data.course || "",
              courseTitle: data.courseTitle || "",
              orderKey: data.orderKey || "",
              previousTitles: Array.isArray(data.previousTitles)
                ? data.previousTitles
                : [],
            };
          });
        const courses = coursesRaw.map((t) =>
          resolveLiveCourseTitle(t, liveCourses),
        );
        const expandCourseList = expandCourseListRaw.map((text, idx) => ({
          id: idx + 1,
          text: resolveLiveCourseTitle(text, [
            ...liveExpertise,
            ...liveCourses,
          ]),
        }));
        if (!cancelled) {
          setStackData((prev) => ({
            ...prev,
            courseList: toListItems(courses),
            expandCourseList,
          }));
        }

        // ── Progress calculation ──────────────────────────────────────────────
        const userCourses = Array.isArray(userData.courses)
          ? userData.courses
          : [];
        const userCompletedDevices = Array.isArray(userData.completedDevices)
          ? userData.completedDevices
          : [];
        const stackCourseTitles = courses.filter(Boolean);
        const stackDeviceNames = devices.filter(Boolean);
        const stackBMETitles = bmessentials.filter(Boolean);
        const stackBMESenceTitles = bmessence.filter(Boolean);

        let coursesDone = 0;
        let devicesDone = 0;
        let bmeDone = 0;
        let bmeEssenceDone = 0;

        // ── Courses progress ──────────────────────────────────────────────────
        if (stackCourseTitles.length > 0) {
          const titleToId = {};
          coursesSnap.docs.forEach((docSnap) => {
            const liveTitle = getCourseDisplayTitle(docSnap.data());
            if (
              stackCourseTitles.some((st) => titlesLooselyMatch(st, liveTitle))
            ) {
              titleToId[liveTitle.trim().toLowerCase()] = docSnap.id;
            }
          });
          const stackCourseIds = stackCourseTitles
            .map((t) => {
              const key = (t || "").trim().toLowerCase();
              if (titleToId[key]) return titleToId[key];
              const match = coursesSnap.docs.find((d) =>
                titlesLooselyMatch(t, getCourseDisplayTitle(d.data())),
              );
              return match?.id;
            })
            .filter(Boolean);
          coursesDone = userCourses.filter((id) =>
            stackCourseIds.includes(id),
          ).length;
        }

        // ── Devices progress ──────────────────────────────────────────────────
        if (stackDeviceNames.length > 0) {
          const nameToId = {};
          productsSnap.docs.forEach((docSnap) => {
            const n = (docSnap.data().productName || "").trim().toUpperCase();
            if (
              stackDeviceNames.some(
                (sd) => (sd || "").trim().toUpperCase() === n,
              )
            ) {
              nameToId[n] = docSnap.id;
            }
          });
          const stackDeviceIds = stackDeviceNames
            .map((n) => nameToId[(n || "").trim().toUpperCase()])
            .filter(Boolean);
          devicesDone = userCompletedDevices.filter((id) =>
            stackDeviceIds.includes(id),
          ).length;
        }

        // ── BMEssentials progress ─────────────────────────────────────────────
        if (stackBMETitles.length > 0) {
          const modSnap = bmeModSnap;
          const titleToMod = {};
          modSnap.docs.forEach((docSnap) => {
            const data = docSnap.data();
            const t = (data.video?.title || data.title || "")
              .trim()
              .toLowerCase();
            if (
              stackBMETitles.some((st) => (st || "").trim().toLowerCase() === t)
            ) {
              titleToMod[t] = {
                id: docSnap.id,
                pageCount: data.pdf?.pageCount ?? data.pageCount ?? 0,
              };
            }
          });

          const bmeFlags = await Promise.all(
            stackBMETitles.map(async (title) => {
            const key = (title || "").trim().toLowerCase();
            const mod = titleToMod[key];
            if (!mod) return 0;

            const modId = mod.id;
            const videoProgRef = doc(
              firestore,
              "bmessentials_video_progress",
              `${uid}_${modId}`,
            );
            const videoSnap = await getDoc(videoProgRef);
            if (
              videoSnap.exists() &&
              (videoSnap.data().progressPercent ?? 0) >= 100
            ) {
              return 1;
            }

            const pdfProgRef = doc(
              firestore,
              "bmessentials_pdf_progress",
              `${uid}_${modId}`,
            );
            const pdfSnap = await getDoc(pdfProgRef);
            const pageCount = mod.pageCount;
            const pdfComplete =
              pdfSnap.exists() &&
              (pdfSnap.data().completed === true ||
                (typeof pageCount === "number" &&
                  pageCount >= 1 &&
                  (pdfSnap.data().lastReadPageIndex ?? -1) >= pageCount - 1));

            return pdfComplete ? 1 : 0;
            }),
          );
          bmeDone = bmeFlags.reduce((sum, n) => sum + n, 0);
        }

        // ── BMEssence progress + paragraph display labels ───────────────────
        if (stackBMESenceTitles.length > 0) {
          const modSnap = essenceModSnap;
          const modulesForDisplay = modSnap.docs.map((docSnap) => {
            const data = docSnap.data() || {};
            return {
              id: docSnap.id,
              title: data.video?.title || data.title || "",
              moduleOverviewHtml:
                data.moduleOverviewHtml ??
                data.video?.moduleOverviewHtml ??
                "",
              video: data.video,
              pageCount: data.pdf?.pageCount ?? data.pageCount ?? 0,
            };
          });

          // Show proper BMEssence paragraphs (not short G.x titles)
          if (!cancelled) {
            setStackData((prev) => ({
              ...prev,
              bmessenceList: stackBMESenceTitles.map((item) =>
                resolveMyStackBmessenceLabel(item, modulesForDisplay),
              ),
            }));
          }

          const titleToMod = {};
          modulesForDisplay.forEach((mod) => {
            const t = (mod.title || "").trim().toLowerCase();
            if (
              t &&
              stackBMESenceTitles.some(
                (st) =>
                  (st || "").trim().toLowerCase() === t ||
                  titlesLooselyMatch(st, mod.title),
              )
            ) {
              titleToMod[t] = {
                id: mod.id,
                pageCount: mod.pageCount,
              };
            }
          });

          const essenceFlags = await Promise.all(
            stackBMESenceTitles.map(async (title) => {
            const key = (title || "").trim().toLowerCase();
            let mod = titleToMod[key];
            if (!mod) {
              const matched = modulesForDisplay.find((m) =>
                titlesLooselyMatch(title, m.title),
              );
              if (matched) {
                mod = { id: matched.id, pageCount: matched.pageCount };
              }
            }
            if (!mod) return 0;

            const modId = mod.id;
            const pdfProgRef = doc(
              firestore,
              "bmessence_pdf_progress",
              `${uid}_${modId}`,
            );
            const pdfSnap = await getDoc(pdfProgRef);
            const pageCount = mod.pageCount;
            const pdfComplete =
              pdfSnap.exists() &&
              (pdfSnap.data().completed === true ||
                (typeof pageCount === "number" &&
                  pageCount >= 1 &&
                  (pdfSnap.data().lastReadPageIndex ?? -1) >= pageCount - 1));

            return pdfComplete ? 1 : 0;
            }),
          );
          bmeEssenceDone = essenceFlags.reduce((sum, n) => sum + n, 0);
        }

        const totalItems =
          stackCourseTitles.length +
          stackDeviceNames.length +
          stackBMETitles.length +
          stackBMESenceTitles.length;
        const completedItems =
          coursesDone + devicesDone + bmeDone + bmeEssenceDone;
        const pct =
          totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

        setStackCoursesCompleted(coursesDone);
        setStackDevicesCompleted(devicesDone);
        setStackBMEssentialsCompleted(bmeDone);
        setStackBMEssenceCompleted(bmeEssenceDone);
        setStackProgressPercent(pct);
      } catch (err) {
        console.error("[MyStack] Error loading stack:", err);
        setStackError("Failed to load stack.");
      } finally {
        if (!cancelled) setStackLoading(false);
      }
    };

    loadStack();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasLoadedInitialStackRef.current) return;
    if (stackLoading) return;
    if (!currentStackId) return;

    const normalizedName = (stackName || "").trim() || "My Stack";
    if (normalizedName === lastSavedStackNameRef.current) return;

    const saveTimer = setTimeout(async () => {
      try {
        const uid = localStorage.getItem("uid");
        if (!uid) return;

        // Keep selected stack metadata synced with edited stack name.
        await updateDoc(doc(firestore, "users", uid), {
          "selectedPrebuildStack.stackName": normalizedName,
        });

        // Persist stack name on custom stacks (prebuilt stacks remain shared/global).
        if (currentStackIsCustom) {
          await setDoc(
            doc(firestore, "users", uid, "customStack", currentStackId),
            { stackName: normalizedName },
            { merge: true },
          );
        }

        lastSavedStackNameRef.current = normalizedName;
      } catch (error) {
        console.error("[MyStack] Failed to auto-save stack name:", error);
      }
    }, 700);

    return () => clearTimeout(saveTimer);
  }, [stackName, currentStackId, currentStackIsCustom, stackLoading]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleCancelFocusStack = async () => {
    if (!showCancelFocusStackButton) return;
    const uid = localStorage.getItem("uid");
    if (!uid) return;
    try {
      await updateDoc(doc(firestore, "users", uid), {
        selectedPrebuildStack: deleteField(),
      });
      navigate("/bme-stack-interface");
    } catch (error) {
      console.error("[MyStack] Failed to cancel focus stack:", error);
    }
  };

  // ────────────────────────────────────────────────────────────────────────────
  // Render – header always visible; loading/error/content shown below
  // ────────────────────────────────────────────────────────────────────────────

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
          {isYearlyPlan ? (
            <>
              <img src={sword} alt="Architect icon" />
              <p>
                My Architect Stack Interface<span>.</span>
              </p>
            </>
          ) : (
            <p>
              My Stack Interface <span>.</span>
            </p>
          )}
        </div>
      </div>

      <div className="myStackMain">
        <div className="myStack">
          {stackLoading ? (
            <>
              <div
                className={`myStackParent myStackSkeleton ${
                  isYearlyPlan ? "myStackSkeletonYearly" : ""
                }`}
              >
                <div className="myStackLeft">
                  <div
                    className={
                      isYearlyPlan
                        ? "mtStackProgressBox mtStackProgressBox3"
                        : "mtStackProgressBox"
                    }
                  >
                    <div className="myStackSkelLine w60"></div>
                    <div className="myStackSkelBar"></div>
                    <div className="myStackSkelLine w80"></div>
                    <div className="myStackSkelLine w75"></div>
                    <div className="myStackSkelLine w70"></div>
                  </div>

                  <div className="stackLeftName">
                    <div className="myStackSkelLine w55"></div>
                    <div className="stackLeftInput">
                      <div className="myStackSkelInput"></div>
                    </div>
                  </div>

                  {isYearlyPlan ? (
                    <>
                      <div className="mtStackProgressBox mtStackProgressBox3">
                        <div className="myStackSkelLine w65"></div>
                        <div className="myStackSkelBar"></div>
                        <div className="myStackSkelLine w80"></div>
                        <div className="myStackSkelLine w75"></div>
                        <div className="myStackSkelLine w70"></div>
                      </div>
                      <div className="focusWindow">
                        <div className="myStackSkelLine w50"></div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="stackLearningCycle">
                        <div className="myStackSkelLine w85"></div>
                        {isThreeMonthPlan && (
                          <div className="myStackSkelLine w45"></div>
                        )}
                      </div>
                      <div className="stackLeftLearning">
                        <div className="myStackSkelLine w70"></div>
                        <div className="myStackSkelLine w60"></div>
                      </div>
                    </>
                  )}
                </div>

                <div className="myStackRight">
                  <div className="myStackRightScroll-outer">
                    <div className="myStackRightScroll myStackRightScrollSkeleton">
                      {[0, 1, 2, 3].map((idx) => (
                        <div
                          key={idx}
                          className={`stackFirstBox myStackSkelCard ${
                            isYearlyPlan ? "stackFirstBox3" : ""
                          }`}
                        >
                          <div className="myStackSkelLine w45"></div>
                          <div className="myStackSkelLine w35"></div>
                          <div className="myStackSkelLine w90"></div>
                          <div className="myStackSkelLine w85"></div>
                          <div className="myStackSkelLine w70"></div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className={
                  isYearlyPlan
                    ? "myStackLearningCont myStackLearningCont3"
                    : "myStackLearningCont"
                }
              >
                <div className="myStackSkelButton"></div>
              </div>
            </>
          ) : hasNoActiveStack ? (
            <div className="myStackError">
              <p>No active stack found</p>
              <button
                type="button"
                onClick={() =>
                  goStartStackCreation(
                    navigate,
                    isYearlyPlan
                      ? "/choose-stack-duration"
                      : "/stack/prebuild-stack?tab=choose",
                  )
                }
              >
                Build a stack
              </button>
            </div>
          ) : stackError ? (
            <div className="myStackError">
              <p>{stackError}</p>
              <button
                type="button"
                onClick={() =>
                  goStartStackCreation(
                    navigate,
                    isYearlyPlan
                      ? "/choose-stack-duration"
                      : "/stack/prebuild-stack?tab=choose",
                  )
                }
              >
                Build a stack
              </button>
            </div>
          ) : isYearlyPlan && stackExpiredForYearly ? (
            <div className="myStackExpiredRebuild">
              <p>Your previous stack ended. Rebuild it.</p>
              <button
                type="button"
                onClick={() =>
                  goStartStackCreation(navigate, "/choose-stack-duration")
                }
              >
                Create a custom stack
              </button>
            </div>
          ) : (
            <>
              <div className="myStackParent">
                {/* LEFT COLUMN */}
                <div className="myStackLeft">
                  <div
                    className={
                      isYearlyPlan
                        ? "mtStackProgressBox mtStackProgressBox3"
                        : "mtStackProgressBox"
                    }
                  >
                    <div className="stackProgressHeading">
                      {isYearlyPlan ? (
                        <p>Focus Stack Progress</p>
                      ) : (
                        <p>Stack Progress</p>
                      )}
                    </div>
                    <div
                      className={
                        isYearlyPlan
                          ? "mtStackProgressBoxprogressbar mtStackProgressBoxprogressbar3"
                          : "mtStackProgressBoxprogressbar"
                      }
                    >
                      <CustomProgressBar
                        progress={stackProgressPercent}
                        height={30}
                      />
                    </div>
                    <div className="stackprogressCourses">
                      <p>
                        {isYearlyPlan ? (
                          <>
                            Courses completed:{" "}
                            <span>{stackCoursesCompleted}</span>
                          </>
                        ) : (
                          <>
                            Courses: <span>{stackCoursesCompleted}</span> of{" "}
                            {courseList.length}
                          </>
                        )}
                      </p>
                      <p>
                        {isYearlyPlan ? (
                          <>
                            Devices completed:{" "}
                            <span>{stackDevicesCompleted}</span>
                          </>
                        ) : (
                          <>
                            Devices: <span>{stackDevicesCompleted}</span> of{" "}
                            {deviceList.length}
                          </>
                        )}
                      </p>
                      {bmessentialsList.length > 0 && (
                        <p>
                          BMEssentials:{" "}
                          <span>{stackBMEssentialsCompleted}</span> of{" "}
                          {bmessentialsList.length}
                        </p>
                      )}

                      {bmessenceList.length > 0 && (
                        <p>
                          BMEssence: <span>{stackBMEssenceCompleted}</span> of{" "}
                          {bmessenceList.length}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Stack Name Input */}
                  <div className="stackLeftName">
                    <p>
                      Update your {isYearlyPlan && "Focus"} Stack Name
                      <span>:</span>
                    </p>
                    <div className="stackLeftInput">
                      <CustomInput
                        height="30px"
                        value={stackName}
                        onChange={(e) => setStackName(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Yearly Plan: Your Year at a Glance */}
                  {isYearlyPlan ? (
                    <>
                      <div className="mtStackProgressBox mtStackProgressBox3">
                        <div className="stackProgressHeading">
                          <p>
                            Your Year at a Glance<span>.</span>
                          </p>
                        </div>
                        <div className="mtStackProgressBoxprogressbar mtStackProgressBoxprogressbar3">
                          {/* <CustomProgressBar progress={12} height={30} /> */}
                        </div>
                        <div className="stackprogressCourses stackprogressCoursesBox2">
                          <p>
                            Courses Studied:
                            <span> {stackCoursesCompleted}</span>
                          </p>
                          <p>
                            Devices Explored:
                            <span>{stackDevicesCompleted}</span>
                          </p>
                          <p>
                            BMEssentials completed:
                            <span> {stackBMEssentialsCompleted}</span>
                          </p>

                          <p>
                            BMEssence completed:
                            <span> {stackBMEssenceCompleted}</span>
                          </p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Learning Cycle Info */}
                      <div className="stackLearningCycle">
                        <p>
                          <span>{daysLeft} </span>
                          days left to complete this learning cycle
                          <span>.</span>
                        </p>
                        {isThreeMonthPlan && (
                          <p>
                            Cycle <span>{currentCycle}</span>/3
                          </p>
                        )}
                      </div>

                      {/* Learning Path Duration & Subscription Type */}
                      <div className="stackLeftLearning">
                        <p>
                          Learning Path Duration
                          <span>: {durationLabel}</span>
                        </p>
                        <p>
                          Subscription Type
                          <span>: {subscriptionTypeLabel}</span>
                        </p>
                      </div>
                    </>
                  )}

                  {/* Focus Window for Yearly Plan */}
                  {isYearlyPlan && (
                    <>
                      <div className="focusWindow">
                        <p>
                          Focus Window: <span>{daysLeft}</span> Days
                        </p>
                      </div>
                    </>
                  )}
                  <div className="focusWindowButon">
                <button onClick={onGoWeb}>Continue Learning</button>

                  </div>

                  {showStackHistoryButton && (
                    <div className="focusWindow stackHistorySection">
                      <button
                        type="button"
                        onClick={() => setShowStackHistoryModal(true)}
                      >
                        Stack History
                      </button>
                    </div>
                  )}
                </div>

                {/* RIGHT COLUMN – only shows real data */}
                <div className="myStackRight">
                  <CustomScrollArea
                    scrollClassName="myStackRightScroll"
                    outerClassName="myStackRightScroll-outer"
                  >
                    {/* Master BME Courses */}
                    <div
                      className={
                        isYearlyPlan
                          ? "stackFirstBox stackFirstBox3"
                          : "stackFirstBox"
                      }
                    >
                      <h1 className="myStackRightHeading">
                        {truncateText(stackName, 20)} <span>Stack</span>
                      </h1>
                      <p>The Stack structure:</p>
                      <div className="stackFirstBoxTitile">
                        <h1>
                          {isYearlyPlan ? "" : <span>{courseList.length}</span>}{" "}
                          Master BME Courses
                        </h1>
                        <div className="firstboxMain">
                          <div className="firstBoxList">
                            <ul>
                              {courseList.length === 0 ? (
                                <li>No courses in this stack</li>
                              ) : (
                                courseList.map((item) => (
                                  <li key={item.id}>
                                    {truncateText(item.text || "", 60)}
                                  </li>
                                ))
                              )}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Expand Expertise */}
                    <div
                      className={
                        isYearlyPlan
                          ? "stackFirstBox stackSecondBox stackSecondBox3"
                          : "stackFirstBox stackSecondBox"
                      }
                    >
                      <div className="stackFirstBoxTitile">
                        <h1>
                          {isYearlyPlan ? (
                            ""
                          ) : (
                            <span>{expandCourseList.length}</span>
                          )}{" "}
                          Expand Your Expertise
                        </h1>
                        <div className="firstboxMain">
                          <ul>
                            {expandCourseList.length === 0 ? (
                              <li>No expertise course selected</li>
                            ) : (
                              expandCourseList.map((item) => (
                                <li key={item.id}>
                                  {truncateText(item.text || "", 60)}
                                </li>
                              ))
                            )}
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* Devices */}
                    <div
                      className={
                        isYearlyPlan
                          ? "stackFirstBox stackThiirdBox stackThiirdBox3"
                          : "stackFirstBox stackThiirdBox"
                      }
                    >
                      <div className="stackFirstBoxTitile">
                        <h1>
                          {isYearlyPlan ? "" : <span>{deviceList.length}</span>}{" "}
                          Devices
                        </h1>
                        <div className="thirdBoxMain">
                          <div className="firstBoxList ThirdBoxList">
                            <ul>
                              {firstHalf.length === 0 &&
                              secondHalf.length === 0 ? (
                                <li>No devices in this stack</li>
                              ) : (
                                firstHalf.map((item) => (
                                  <li key={item.id}>
                                    {truncateText(item.text || "", 15)}
                                  </li>
                                ))
                              )}
                            </ul>
                          </div>
                          <div className="firstBoxList ThirdBoxList">
                            <ul>
                              {secondHalf.map((item) => (
                                <li key={item.id}>
                                  {truncateText(item.text || "", 16)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* BMEssentials */}
                    <div
                      className={
                        isYearlyPlan
                          ? "stackFirstBox stackThiirdBox stackThiirdBox3 stackFourthBox stackFourthBox3 stackFourthBoxPenultimate"
                          : "stackFirstBox stackThiirdBox stackFourthBox stackFourthBoxPenultimate"
                      }
                    >
                      <div className="stackFirstBoxTitile">
                        <h1>
                          {isYearlyPlan ? (
                            ""
                          ) : (
                            <span>{bmessentialsList.length}</span>
                          )}{" "}
                          BMEssentials
                        </h1>
                        <div className="firstboxMain">
                          <div className="firstBoxList">
                            <ul>
                              {bmessentialsList.length === 0 ? (
                                <li>No BMEssentials selected</li>
                              ) : (
                                bmessentialsList.map((text, i) => (
                                  <li key={i}>{truncateText(text, 160)}</li>
                                ))
                              )}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* BMEssence */}
                    <div
                      className={
                        isYearlyPlan
                          ? "stackFirstBox stackThiirdBox stackThiirdBox3 stackFourthBox stackFourthBox3 stackFifthBox"
                          : "stackFirstBox stackThiirdBox stackFourthBox stackFifthBox"
                      }
                    >
                      <div className="stackFirstBoxTitile">
                        <h1>
                          {isYearlyPlan ? (
                            ""
                          ) : (
                            <span>{bmessenceList.length}</span>
                          )}{" "}
                          BMEssence
                        </h1>
                        <div className="firstboxMain">
                          <div className="firstBoxList">
                            <ul>
                              {bmessenceList.length === 0 ? (
                                <li>No BMEssence selected</li>
                              ) : (
                                bmessenceList.map((text, i) => {
                                  const para =
                                    resolveMyStackBmessenceLabel(text) ||
                                    (typeof text === "string"
                                      ? text
                                      : text?.title || text?.name || "");
                                  return (
                                    <li key={i}>
                                      {truncateText(para, 220)}
                                    </li>
                                  );
                                })
                              )}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CustomScrollArea>

                  {showStackHistoryButton && (
                    <div
                      className={
                        isYearlyPlan ? "stackRightButton3" : "stackRightButton"
                      }
                    >
                      <button type="button" onClick={handleOpenStackHistory}>
                        Stack History
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div
                className={
                  isYearlyPlan
                    ? "myStackLearningCont myStackLearningCont3"
                    : "myStackLearningCont"
                }
                // style={{ display: "flex", gap: "12px", justifyContent: "center" }}
              >
                {showCancelFocusStackButton && (
                  <button type="button" onClick={handleCancelFocusStack}>
                    Cancel Focus Stack
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {!stackLoading && !stackError && !hasNoActiveStack && showTour && (
        <ProductTour
          steps={tourSteps}
          onComplete={() => {
            markTourCompleted();
          }}
        />
      )}
    </>
  );
}
