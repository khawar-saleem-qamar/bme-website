import "./stack.css";
import CustomScrollArea from "../CustomScrollArea/CustomScrollArea";
import arrow from "../../B2B/assets/inspect.svg";
import { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from "react";
import { gsap } from "gsap";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import logo from "../../assets/MainLogo.png";

// Firebase imports
import { firestore } from "../../firebase";
import {
  collection,
  getDocs,
  query,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { restoreDocumentScrollSoon } from "../../utils/restoreDocumentScroll";
import {
  FREE_TRIAL_ACCESSIBLE_COURSES,
  FREE_TRIAL_ACCESSIBLE_DEVICES,
  FREE_TRIAL_ACCESSIBLE_BMESSENTIALS,
  FREE_TRIAL_ACCESSIBLE_BMESSENCE,
  FREE_TRIAL_BMESSENCE_COUNT,
  applyLiveFreeTrialStackConfig,
  titlesLooselyMatch,
  uniqueFreeTrialCourseTitles,
  uniqueFreeTrialBmessenceTitles,
  resolveBmessenceDisplayPara,
  freeTrialItemMatchesModule,
} from "../../utils/freeTrialContent";
import {
  loadFreeTrialStackConfig,
  getCachedFreeTrialStackConfig,
} from "../../utils/freeTrialStackConfig";
import { useFreeTrialStackConfig } from "../../hooks/useFreeTrialStackConfig";
import {
  getCourseDisplayTitle,
  resolveLiveCourseTitle,
  resolveLiveTitleList,
  uniqueResolveLiveTitleList,
} from "../../utils/courseTitles";
import {
  BLOCK_BACK_AFTER_STACK_BUILD_KEY,
  clearSacredStackJustCompleted,
  exitStackOnboarding,
  getStackChooseResumePath,
  isSacredStackOnboardingPlan,
  isStackChooseReadyForReview,
  loadStackChooseSelections,
  markSacredStackJustCompleted,
  releaseSacredStackClosedFlow,
  setStackChooseWizardStep,
} from "../../utils/stackOnboarding";
import {
  getNormalizedPlanType,
  isYearlySubscriptionPlan,
} from "../../utils/bulkAccessUtils";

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

const DEFAULT_STACK_LABEL =
  "Learn how biomedical engineers actually operate inside hospitals, manage equipment, and support clinical care in the real world.";

// fromPreviousStack: limits for modify flow (changeable counts)
const PREV_STACK_CHANGEABLE = {
  courses: 2,
  expertise: 1,
  devices: 5,
  bmessentials: 3,
};

const REQUIRED_CUSTOM_STACK_COUNTS = {
  courses: 4,
  expertise: 1,
  devices: 10,
  bmessentials: 5,
  bmessence: 13,
};

const normalizeBmessenceTitle = (value) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const stripHtml = (html) => {
  if (!html || typeof html !== "string") return "";
  if (typeof document === "undefined") {
    return html
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  return (tmp.textContent || tmp.innerText || "").trim();
};

const sanitizeOverviewHtml = (html) => {
  if (!html || typeof html !== "string") return "";
  return html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "").trim();
};

const getSelectionLabel = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  return String(value?.title || value?.name || value?.text || "").trim();
};

const normalizeBmessenceModuleFromDoc = (docSnap) => {
  const m = { id: docSnap.id, ...docSnap.data() };
  if (m.type === "slot") {
    const video = m.video || {};
    return {
      id: m.id,
      title: video.title || m.title || "",
      moduleOverviewHtml: video.moduleOverviewHtml ?? "",
      skillsHtml: video.skillsHtml ?? "",
    };
  }
  if (m.type === "pdf") {
    return {
      id: m.id,
      title: m.title || m.video?.title || m.pdf?.fileName || "",
      moduleOverviewHtml:
        m.moduleOverviewHtml ??
        m.video?.moduleOverviewHtml ??
        m.skillsHtml ??
        m.video?.skillsHtml ??
        "",
      skillsHtml: m.skillsHtml ?? m.video?.skillsHtml ?? "",
    };
  }
  return {
    id: m.id,
    title: m.title || m.video?.title || "",
    moduleOverviewHtml:
      m.moduleOverviewHtml ?? m.video?.moduleOverviewHtml ?? "",
    skillsHtml: m.skillsHtml ?? m.video?.skillsHtml ?? "",
  };
};

export default function StackReady() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [slidesMounted, setSlidesMounted] = useState(false);
  const [prebuiltSlides, setPrebuiltSlides] = useState([]); // real data from Firestore

  const sliderRef = useRef(null);
  const slideRefs = useRef([]);
  const mountedCheckRef = useRef(false);
  const { tier } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isFreeTrial = tier === "freetrial";
  const isPrebuilt = tier === "prebuild-stack";
  useFreeTrialStackConfig();

  const prebuildTab = searchParams.get("tab");
  const prebuildStackIdFromUrl = searchParams.get("stackId"); // from choose-stack-duration flow
  const isPrebuildDefault = isPrebuilt && !prebuildTab;
  const isPrebuildChoose = isPrebuilt && prebuildTab === "choose";
  const isPrebuildEdit = isPrebuilt && prebuildTab === "edit";

  const [subscriptionPlan, setSubscriptionPlan] = useState(null);
  const [selectedPrebuildStack, setSelectedPrebuildStack] = useState(null);
  /** Architect/yearly stack-choose wizard hydrated from sessionStorage — never overwrite with empty customStack doc. */
  const stackChooseHydratedRef = useRef(false);
  useEffect(() => {
    restoreDocumentScrollSoon();
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    const uid = localStorage.getItem("uid") || null;
    if (!uid) return;

    let cancelled = false;
    const run = async () => {
      try {
        const snap = await getDoc(doc(firestore, "users", uid));
        if (cancelled || !snap.exists()) return;
        const data = snap.data() || {};
        setSubscriptionPlan(
          getNormalizedPlanType(data?.subscriptionPlan) ?? null,
        );
        setSelectedPrebuildStack(data?.selectedPrebuildStack ?? null);
      } catch (_) {
        // non-critical
      }
    };
    run();

    return () => {
      cancelled = true;
    };
  }, []);

  // Detect institutional user_choose flow so prebuilt stacks are selected directly
  const [isInstitutionalUserChoose, setIsInstitutionalUserChoose] =
    useState(false);
  useEffect(() => {
    const isStudentFlag = localStorage.getItem("isStudent") === "true";
    const instituteId = localStorage.getItem("instituteId");
    const currentUid = localStorage.getItem("uid");
    if (!isStudentFlag || !instituteId || !currentUid) return;
    let cancelled = false;
    const check = async () => {
      try {
        const snap = await getDoc(
          doc(firestore, "Institutional", instituteId, "allUsers", currentUid),
        );
        if (cancelled || !snap.exists()) return;
        const data = snap.data();
        if (
          data.assignedRole === "prebuilt_stacks" &&
          data.prebuiltOption === "user_choose"
        ) {
          setIsInstitutionalUserChoose(true);
        }
      } catch (_) {}
    };
    check();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleBuildStackClick = () => {
    if (!isPrebuilt) return;
    // Select current prebuilt stack and go to dashboard (no choose tab)
    handleBuildMyStackClick();
  };
  const handleEditStackClick = () => {
    // When fromPreviousStack: always open dialog in-place, never navigate or change tab
    if (fromPreviousStack) {
      const selections =
        customStackSelectionsRef.current ?? customStackSelections;
      setLockedCourses([]);
      setLockedExpertise("");
      setLockedDevices([]);
      setLockedBMEssentials([]);
      if (selections) {
        setDialogCourses(selections.courses || []);
        syncExpertiseDialogFromRaw(selections.expertise);
        setDialogDevices(selections.devices || []);
        setDialogBMEssentials(selections.bmessentials || []);
        setDialogBmessence(
          Array.isArray(selections.bmessence) ? [...selections.bmessence] : [],
        );
      }
      setDialogStep("courses");
      setEditDialogStep(null);
      setShowChooseDialog(true);
      return;
    }
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set("tab", "edit");
      return p;
    });
  };
  const [editUsed, setEditUsed] = useState(false);
  const [stackName, setStackName] = useState("");
  const [buildStackSaving, setBuildStackSaving] = useState(false);
  const [buildStackSuccess, setBuildStackSuccess] = useState(false);

  // Choose-stack dialog: multi-step selection
  const [showChooseDialog, setShowChooseDialog] = useState(false);
  const [dialogStep, setDialogStep] = useState("courses"); // courses | expertise | devices | bmessentials | bmessence
  const suppressChooseDialogOpenOnceRef = useRef(false); // suppress auto-open when editing from current page
  const [dialogCourses, setDialogCourses] = useState([]);
  const [dialogExpertise, setDialogExpertise] = useState("");
  /** Yearly custom-stack edit: multiple expertise titles (free-hand add/remove) */
  const [dialogExpertiseSelected, setDialogExpertiseSelected] = useState([]);
  const [dialogDevices, setDialogDevices] = useState([]);
  const [dialogBMEssentials, setDialogBMEssentials] = useState([]);
  const [dialogBmessence, setDialogBmessence] = useState([]);
  const [customStackSelections, setCustomStackSelections] = useState(null); // set when dialog completes
  const customStackSelectionsRef = useRef(null);
  customStackSelectionsRef.current = customStackSelections;
  const [dialogDataLoading, setDialogDataLoading] = useState(false);
  const [dialogCoursesList, setDialogCoursesList] = useState([]);
  const [liveCourses, setLiveCourses] = useState([]);
  const [dialogExpertiseList, setDialogExpertiseList] = useState([]);
  const [dialogDevicesList, setDialogDevicesList] = useState([]);
  const [dialogBMEssentialsList, setDialogBMEssentialsList] = useState([]);
  const [dialogBmessenceList, setDialogBmessenceList] = useState([]);
  const [bmessenceModules, setBmessenceModules] = useState([]);
  const [courseSearch, setCourseSearch] = useState("");
  const [deviceSearch, setDeviceSearch] = useState("");
  const [bmessenceSearch, setBmessenceSearch] = useState("");
  // When fromFreeTrialContinue: items from previous free-trial stack cannot be unselected (only add new)
  const [lockedCourses, setLockedCourses] = useState([]);
  const [lockedExpertise, setLockedExpertise] = useState("");
  const [lockedDevices, setLockedDevices] = useState([]);
  const [lockedBMEssentials, setLockedBMEssentials] = useState([]);
  const [previousBaseCourses, setPreviousBaseCourses] = useState([]);
  const [previousBaseExpertise, setPreviousBaseExpertise] = useState("");
  const [previousBaseDevices, setPreviousBaseDevices] = useState([]);
  const [previousBaseBMEssentials, setPreviousBaseBMEssentials] = useState([]);
  // Edit mode: open dialog for a single section (courses | expertise | devices | bmessentials | bmessence)
  const [editDialogStep, setEditDialogStep] = useState(null);
  // fromPreviousStack: when true, edit was already used once — no more edits
  const [previousStackModified, setPreviousStackModified] = useState(false);
  // While resolving yearly custom-stack edit (async Firestore), block tab=choose → /courses redirect
  const [yearlyCustomEditResolving, setYearlyCustomEditResolving] =
    useState(false);

  const getCustomSelectionCounts = (selections) => {
    const courses = Array.isArray(selections?.courses) ? selections.courses : [];
    const devices = Array.isArray(selections?.devices) ? selections.devices : [];
    const bmessentials = Array.isArray(selections?.bmessentials)
      ? selections.bmessentials
      : [];
    const bmessence = Array.isArray(selections?.bmessence)
      ? selections.bmessence
      : [];
    const expertiseRaw = selections?.expertise;
    const expertise = Array.isArray(expertiseRaw)
      ? expertiseRaw.filter(Boolean).length
      : expertiseRaw
        ? 1
        : 0;

    return {
      courses: courses.length,
      expertise,
      devices: devices.length,
      bmessentials: bmessentials.length,
      bmessence: bmessence.length,
    };
  };

  const hasRequiredNonYearlyCounts = (selections) => {
    const counts = getCustomSelectionCounts(selections);
    return (
      counts.courses === REQUIRED_CUSTOM_STACK_COUNTS.courses &&
      counts.expertise === REQUIRED_CUSTOM_STACK_COUNTS.expertise &&
      counts.devices === REQUIRED_CUSTOM_STACK_COUNTS.devices &&
      counts.bmessentials === REQUIRED_CUSTOM_STACK_COUNTS.bmessentials &&
      counts.bmessence === REQUIRED_CUSTOM_STACK_COUNTS.bmessence
    );
  };

  const syncExpertiseDialogFromRaw = (expertiseRaw) => {
    const exArr = Array.isArray(expertiseRaw)
      ? expertiseRaw.filter(Boolean)
      : expertiseRaw
        ? [expertiseRaw]
        : [];
    setDialogExpertiseSelected(exArr);
    setDialogExpertise(exArr[0] || "");
  };

  const handleModifyStackClick = () => {
    setEditUsed(true);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set("tab", "choose");
      return p;
    });
    setShowChooseDialog(true);
    if (customStackSelections) {
      setDialogCourses(customStackSelections.courses || []);
      syncExpertiseDialogFromRaw(customStackSelections.expertise);
      setDialogDevices(customStackSelections.devices || []);
      setDialogBMEssentials(customStackSelections.bmessentials || []);
      setDialogBmessence(
        Array.isArray(customStackSelections.bmessence)
          ? [...customStackSelections.bmessence]
          : [],
      );
    }
    setDialogStep("courses");
  };

  const handleEditStackClickWithDialog = () => {
    if (editUsed && !fromPreviousStack) return;
    if (fromPreviousStack && previousStackModified) return;
    setEditUsed(true);
    setEditDialogStep(null);
    // When fromPreviousStack: open dialog with locked items (set in fetch effect)
    if (fromPreviousStack) {
      const selections =
        customStackSelectionsRef.current ?? customStackSelections;
      if (selections) {
        setDialogCourses(selections.courses || []);
        syncExpertiseDialogFromRaw(selections.expertise);
        setDialogDevices(selections.devices || []);
        setDialogBMEssentials(selections.bmessentials || []);
        setDialogBmessence(
          Array.isArray(selections.bmessence) ? [...selections.bmessence] : [],
        );
      }
      setDialogStep("courses");
      setShowChooseDialog(true);
      return;
    }
    // Yearly custom stack edit needs `stackId` (and `edit=yearlyCustom`) in the URL
    // so chooseStackDialog can load the right doc and show yearly free-hand UI.
    // Query string uses `&stackId=...` (not a second `?`).
    const maybeSetYearlyStackIdAndTab = async () => {
      setYearlyCustomEditResolving(true);
      const mergeChooseTab = () => {
        setSearchParams((prev) => {
          const p = new URLSearchParams(prev);
          p.set("tab", "choose");
          return p;
        });
      };
      try {
        const uid = resolveUid();
        if (!uid) {
          mergeChooseTab();
          return;
        }

        const userSnap = await getDoc(doc(firestore, "users", uid));
        if (!userSnap.exists()) {
          mergeChooseTab();
          return;
        }

        const data = userSnap.data() || {};
        const plan =
          getNormalizedPlanType(data?.subscriptionPlan) ??
          data?.subscriptionPlan?.plan ??
          null;
        const selected = data?.selectedPrebuildStack ?? null;

        setSubscriptionPlan(plan);
        setSelectedPrebuildStack(selected);

        const candidateId = selected?.stackId ?? null;
        if (!isYearlySubscriptionPlan(data?.subscriptionPlan) || !candidateId) {
          mergeChooseTab();
          return;
        }

        let isCustomStack = selected?.customStack === true;
        if (!isCustomStack) {
          const customRef = doc(
            firestore,
            "users",
            uid,
            "customStack",
            candidateId,
          );
          const customSnap = await getDoc(customRef);
          isCustomStack = customSnap.exists();
        }

        if (!isCustomStack) {
          mergeChooseTab();
          return;
        }

        suppressChooseDialogOpenOnceRef.current = true;
        setSearchParams((prev) => {
          const p = new URLSearchParams(prev);
          p.set("tab", "choose");
          p.set("stackId", candidateId);
          p.set("edit", "yearlyCustom");
          return p;
        });
      } catch (_) {
        mergeChooseTab();
      } finally {
        setYearlyCustomEditResolving(false);
      }
    };

    maybeSetYearlyStackIdAndTab();
  };

  const openEditStepDialog = (step) => {
    const selections =
      customStackSelectionsRef.current ?? customStackSelections;
    if (!selections) return;
    if (fromPreviousStack && previousStackModified) return;
    setDialogCourses(selections.courses || []);
    syncExpertiseDialogFromRaw(selections.expertise);
    setDialogDevices(selections.devices || []);
    setDialogBMEssentials(selections.bmessentials || []);
    setDialogBmessence(
      Array.isArray(selections.bmessence) ? [...selections.bmessence] : [],
    );
    setDialogStep(step);
    setEditDialogStep(step);
    setShowChooseDialog(true);
  };

  // When from=previewStack: click section opens dialog (existing selections locked if any; else start empty)
  const openPreviewStackSection = (step) => {
    const courses = customStackSelections?.courses || [];
    const devices = customStackSelections?.devices || [];
    const bmessentials = customStackSelections?.bmessentials || [];
    const bmessence = customStackSelections?.bmessence || [];
    const expertiseRaw = customStackSelections?.expertise;
    const expertiseStr = Array.isArray(expertiseRaw)
      ? expertiseRaw[0] || ""
      : expertiseRaw || "";
    if (lockedCourses.length === 0) setLockedCourses(courses);
    if (lockedDevices.length === 0) setLockedDevices(devices);
    if (lockedBMEssentials.length === 0) setLockedBMEssentials(bmessentials);
    if (!lockedExpertise && expertiseStr) setLockedExpertise(expertiseStr);
    setDialogCourses(courses);
    syncExpertiseDialogFromRaw(expertiseRaw);
    setDialogDevices(devices);
    setDialogBMEssentials(bmessentials);
    setDialogBmessence(Array.isArray(bmessence) ? [...bmessence] : []);
    setDialogStep(step);
    setEditDialogStep(step);
    setShowChooseDialog(true);
  };

  const handleCloseChooseDialog = () => {
    // fromPreviousStack: do NOT overwrite – closing without Done preserves the stack
    if (fromFreeTrialContinue || fromPreviewStack) {
      setCustomStackSelections({
        courses: [...dialogCourses],
        expertise: isYearlyCustomStackEdit
          ? [...dialogExpertiseSelected]
          : dialogExpertise
            ? [dialogExpertise]
            : [],
        devices: [...dialogDevices],
        bmessentials: [...dialogBMEssentials],
        bmessence: Array.isArray(customStackSelections?.bmessence)
          ? [...customStackSelections.bmessence]
          : [],
      });
    }
    setShowChooseDialog(false);
    setEditDialogStep(null);
  };

  const applyEditStepAndClose = () => {
    setCustomStackSelections({
      courses: [...dialogCourses],
      expertise: isYearlyCustomStackEdit
        ? [...dialogExpertiseSelected]
        : dialogExpertise
          ? [dialogExpertise]
          : [],
      devices: [...dialogDevices],
      bmessentials: [...dialogBMEssentials],
      bmessence: [...dialogBmessence],
    });
    setShowChooseDialog(false);
    setEditDialogStep(null);
    setDialogStep("courses");
  };

  const resolveUid = () => localStorage.getItem("uid") || null;

  // Flexible match for "selected" state (handles case/whitespace, and objects like {title: "..."})
  const normItem = (x) => {
    const s = typeof x === "string" ? x : (x?.title ?? x?.name ?? String(x));
    return String(s).trim().toLowerCase();
  };
  const isItemInSelection = (listItem, selectedArr, loose = false) =>
    selectedArr.some((s) =>
      loose
        ? titlesLooselyMatch(
            typeof s === "string" ? s : s?.title ?? s?.name,
            typeof listItem === "string"
              ? listItem
              : listItem?.title ?? listItem?.name,
          )
        : normItem(s) === normItem(listItem),
    );
  const removeItemFromSelection = (listItem, selectedArr, loose = false) =>
    selectedArr.filter((s) =>
      loose
        ? !titlesLooselyMatch(
            typeof s === "string" ? s : s?.title ?? s?.name,
            typeof listItem === "string"
              ? listItem
              : listItem?.title ?? listItem?.name,
          )
        : normItem(s) !== normItem(listItem),
    );
  const getReplacedCount = (selectedArr = [], baseArr = []) => {
    const baseNorm = new Set((baseArr || []).map((x) => normItem(x)));
    return (selectedArr || []).filter((x) => !baseNorm.has(normItem(x))).length;
  };

  // Save to userStackProgress collection (unified structure for prebuilt and custom)
  const saveToUserStackProgress = async (payload) => {
    const currentUid = resolveUid();
    if (!currentUid) return;
    const ref = collection(firestore, "userStackProgress");
    await addDoc(ref, {
      uid: currentUid,
      ...payload,
      createdAt: serverTimestamp(),
    });
  };

  const handleBuildMyStackClick = async () => {
    const currentUid = resolveUid();
    if (!currentUid) {
      navigate("/login");
      return;
    }
    const slide = displayedSlides[currentSlide];
    const isCustomStack = !!customStackSelections;
    const finalStackName =
      stackName?.trim() ||
      slide?.stackName ||
      (isCustomStack ? "My custom stack" : "") ||
      "My Stack";
    setBuildStackSaving(true);
    setBuildStackSuccess(false);
    try {
      const userDocRef = doc(firestore, "users", currentUid);
      const userSnap = await getDoc(userDocRef);
      const userData = userSnap.exists() ? userSnap.data() : {};
      const plan =
        getNormalizedPlanType(userData.subscriptionPlan) ||
        userData.subscriptionPlan?.plan ||
        null;
      const isYearlyPlan = isYearlySubscriptionPlan(userData.subscriptionPlan);
      if (isCustomStack) {
        if (
          !isYearlyPlan &&
          !hasRequiredNonYearlyCounts(customStackSelections)
        ) {
          setBuildStackSaving(false);
          return;
        }
        // Unlock before Firestore writes so the live snapshot cannot bounce
        // back to /courses?from=stack-choose while the stack is saving.
        markSacredStackJustCompleted();
        const courses = customStackSelections.courses || [];
        const devices = customStackSelections.devices || [];
        const bmessentials = customStackSelections.bmessentials || [];
        const bmessence = Array.isArray(customStackSelections.bmessence)
          ? customStackSelections.bmessence
          : [];
        const expertiseRaw = customStackSelections.expertise;
        const expertiseList = Array.isArray(expertiseRaw)
          ? expertiseRaw.filter(Boolean)
          : expertiseRaw
            ? [expertiseRaw]
            : [];
        const expertiseCourse = expertiseList[0] || null;
        const expandCourseList = expertiseList.length
          ? expertiseList.map((t, i) => ({ id: `expert-${i + 1}`, text: t }))
          : null;
        const stackData = {
          stackId: prebuildStackIdFromUrl || null,
          stackName: finalStackName,
          courses,
          expertiseCourse,
          expandCourseList,
          devices,
          bmessentials,
          bmessence,
          duration: null,
        };
        const pattern =
          "4_courses_1_expertise_10_devices_5_bmessentials_13_bmessence";

        const updatePayload = {
          stackName: finalStackName,
          courses,
          expertiseCourse,
          devices,
          bmessentials,
          bmessence,
        };
        if (expandCourseList) updatePayload.expandCourseList = expandCourseList;
        if (isYearlyPlan) updatePayload.yearlyStack = true;
        if (fromPreviousStack) updatePayload.previousStackModified = true;

        if (prebuildStackIdFromUrl) {
          const existingStackRef = doc(
            firestore,
            "users",
            currentUid,
            "customStack",
            prebuildStackIdFromUrl,
          );
          await updateDoc(existingStackRef, updatePayload);
          await setDoc(
            userDocRef,
            {
              selectedPrebuildStack: {
                stackId: prebuildStackIdFromUrl,
                stackName: finalStackName,
                dateTime: serverTimestamp(),
                customStack: true,
                ...(isYearlyPlan ? { yearlyStack: true } : {}),
              },
            },
            { merge: true },
          );
          stackData.stackId = prebuildStackIdFromUrl;
        } else {
          // When continuing from free-trial, deactivate the previous (free-trial) stack
          if (fromFreeTrialContinue) {
            try {
              const prev = userData.selectedPrebuildStack;
              if (prev?.stackId) {
                const prevStackRef = doc(
                  firestore,
                  "users",
                  currentUid,
                  "customStack",
                  prev.stackId,
                );
                await updateDoc(prevStackRef, { active: false });
              }
            } catch (e) {
              console.error("Deactivate previous stack:", e);
            }
          }
          let durationDays = 30;
          try {
            if (plan === "3_months" || plan === "quarterly") durationDays = 90;
            else if (plan === "6_months") durationDays = 180;
          } catch (_) {}
          stackData.duration = durationDays;
          const customStackRef = collection(
            firestore,
            "users",
            currentUid,
            "customStack",
          );
          const newStackRef = await addDoc(customStackRef, {
            stackName: finalStackName,
            courses,
            expertiseCourse,
            expandCourseList: expandCourseList || null,
            devices,
            bmessentials,
            bmessence,
            createdAt: serverTimestamp(),
            duration: durationDays,
            active: true,
            ...(isYearlyPlan ? { yearlyStack: true } : {}),
          });
          stackData.stackId = newStackRef.id;
          await setDoc(
            userDocRef,
            {
              selectedPrebuildStack: {
                stackId: newStackRef.id,
                stackName: finalStackName,
                dateTime: serverTimestamp(),
                customStack: true,
                ...(isYearlyPlan ? { yearlyStack: true } : {}),
              },
            },
            { merge: true },
          );
        }
        await saveToUserStackProgress({
          isPrebuildStack: false,
          isCustomStack: true,
          stackData,
          pattern,
        });
      } else {
        if (!slide?.stackId) {
          setBuildStackSaving(false);
          return;
        }
        markSacredStackJustCompleted();
        const prebuildDocRef = doc(firestore, "preBuildStacks", slide.stackId);
        const prebuildSnap = await getDoc(prebuildDocRef);
        const prebuildData = prebuildSnap.exists() ? prebuildSnap.data() : {};
        const stackData = {
          stackId: slide.stackId,
          stackName: finalStackName,
          courses: Array.isArray(prebuildData.courses)
            ? prebuildData.courses
            : (slide.courseList || []).map((c) => c.text).filter(Boolean),
          expertiseCourse:
            prebuildData.expertiseCourse ??
            slide.expandCourseList?.[0]?.text ??
            null,
          devices: Array.isArray(prebuildData.devices)
            ? prebuildData.devices
            : (slide.deviceList || []).map((d) => d.text).filter(Boolean),
          bmessentials: Array.isArray(prebuildData.bmessentials)
            ? prebuildData.bmessentials
            : [],
          bmessence: Array.isArray(prebuildData.bmessence)
            ? prebuildData.bmessence
            : Array.isArray(prebuildData.bmessenceList)
              ? prebuildData.bmessenceList
              : [],
          duration: null,
        };
        await setDoc(
          userDocRef,
          {
            selectedPrebuildStack: {
              stackId: slide.stackId,
              stackName: finalStackName,
              dateTime: serverTimestamp(),
              customStack: false,
            },
          },
          { merge: true },
        );
        await saveToUserStackProgress({
          isPrebuildStack: true,
          isCustomStack: false,
          stackData,
          pattern: null,
        });
      }
      setBuildStackSuccess(true);

      try {
        await setDoc(
          userDocRef,
          { "subscriptionPlan.forceStackSelection": false },
          { merge: true },
        );
      } catch {
        /* non-critical */
      }

      // Mark stack as chosen for institutional students (per-user role tracking)
      const isStudentFlag = localStorage.getItem("isStudent") === "true";
      const instituteId = localStorage.getItem("instituteId");
      if (isStudentFlag && instituteId && currentUid) {
        try {
          const allUserRef = doc(
            firestore,
            "Institutional",
            instituteId,
            "allUsers",
            currentUid,
          );
          await updateDoc(allUserRef, { userStackChosen: true });
        } catch (_) {
          /* non-critical */
        }
      }

      sessionStorage.setItem(BLOCK_BACK_AFTER_STACK_BUILD_KEY, "1");
      // End closed flow immediately so guard cannot bounce back to stack-choose
      releaseSacredStackClosedFlow();
      const isStackAndTutorFlow =
        localStorage.getItem("individualType") === "stackAndTutor" ||
        userData.stackAndTutor === true;
      const nextRoute = isStackAndTutorFlow
        ? "/stack-live-tutoring"
        : "/userDashboard";
      setTimeout(() => navigate(nextRoute, { replace: true }), 600);
    } catch (err) {
      console.error("Error saving/updating stack:", err);
      clearSacredStackJustCompleted();
    } finally {
      setBuildStackSaving(false);
    }
  };

  const LearnNaviagte = () => {
    navigate("/learn-stack-system");
  };

  // Save free-trial stack to customStack and user doc, then go to dashboard
  const [freeTrialSaving, setFreeTrialSaving] = useState(false);
  const [skipStackSaving, setSkipStackSaving] = useState(false);

  /**
   * Skip / exit stack onboarding — allowed for yearly / free-trial / institute.
   * Monthly / 3-month closed flow cannot skip until a stack is saved.
   * Exception: /stack/freetrial?from=previewStack may skip by saving current
   * preview selections first (avoids redirect loop back to this page).
   */
  const canSkipStackOnboarding =
    isFreeTrial ||
    (subscriptionPlan != null &&
      !isSacredStackOnboardingPlan(subscriptionPlan));

  const handleSkipStackOnboarding = async () => {
    const currentUid = resolveUid();
    if (!currentUid) {
      navigate("/login");
      return;
    }

    const previewSkip =
      isFreeTrial &&
      (searchParams.get("from") === "previewStack" ||
        searchParams.get("from") === "previousStack");

    // Preview-stack page: always allow leave. If a paid closed-flow user is here,
    // save current selections as their stack so the lock guard won't bounce them.
    if (previewSkip) {
      setSkipStackSaving(true);
      try {
        if (
          customStackSelections &&
          isSacredStackOnboardingPlan(subscriptionPlan)
        ) {
          const userDocRef = doc(firestore, "users", currentUid);
          const courses = customStackSelections.courses || [];
          const devices = customStackSelections.devices || [];
          const bmessentials = customStackSelections.bmessentials || [];
          const bmessence = Array.isArray(customStackSelections.bmessence)
            ? customStackSelections.bmessence
            : [];
          const expertiseRaw = customStackSelections.expertise;
          const expertiseList = Array.isArray(expertiseRaw)
            ? expertiseRaw.filter(Boolean)
            : expertiseRaw
              ? [expertiseRaw]
              : [];
          const expertiseCourse = expertiseList[0] || null;
          const expandCourseList = expertiseList.length
            ? expertiseList.map((t, i) => ({
                id: `expert-${i + 1}`,
                text: t,
              }))
            : null;
          const finalStackName =
            stackName?.trim() || "Your Preview's Learning Stack";
          let durationDays = 30;
          if (
            subscriptionPlan === "3_months" ||
            subscriptionPlan === "quarterly"
          ) {
            durationDays = 90;
          }
          const customStackRef = collection(
            firestore,
            "users",
            currentUid,
            "customStack",
          );
          const newStackRef = await addDoc(customStackRef, {
            stackName: finalStackName,
            courses,
            expertiseCourse,
            expandCourseList: expandCourseList || null,
            devices,
            bmessentials,
            bmessence,
            createdAt: serverTimestamp(),
            duration: durationDays,
            active: true,
            fromPreviewStackSkip: true,
          });
          await setDoc(
            userDocRef,
            {
              selectedPrebuildStack: {
                stackId: newStackRef.id,
                stackName: finalStackName,
                dateTime: serverTimestamp(),
                customStack: true,
              },
            },
            { merge: true },
          );
          releaseSacredStackClosedFlow();
        }
        await exitStackOnboarding(navigate, { replace: true });
      } catch (err) {
        console.error("Error skipping preview stack:", err);
        navigate("/userDashboard", { replace: true });
      } finally {
        setSkipStackSaving(false);
      }
      return;
    }

    if (!canSkipStackOnboarding) return;
    setSkipStackSaving(true);
    try {
      await exitStackOnboarding(navigate, { replace: true });
    } catch (err) {
      console.error("Error skipping stack onboarding:", err);
      navigate("/userDashboard", { replace: true });
    } finally {
      setSkipStackSaving(false);
    }
  };

  const handleStartMyJourney = async () => {
    const currentUid = resolveUid();
    if (!currentUid) {
      navigate("/login");
      return;
    }
    setFreeTrialSaving(true);
    try {
      // Prefer admin Free Trial Stack config; fall back to hardcoded defaults
      const liveCfg = await loadFreeTrialStackConfig({ force: true });
      applyLiveFreeTrialStackConfig(liveCfg);
      const cfg = getCachedFreeTrialStackConfig();

      const stackName =
        (cfg?.stackName && String(cfg.stackName).trim()) ||
        "BMEssentia starter stack";
      const courseTitles = uniqueFreeTrialCourseTitles(
        cfg?.courses?.length
          ? cfg.courses.map((c) => c.title).filter(Boolean)
          : [...FREE_TRIAL_ACCESSIBLE_COURSES],
      );
      const deviceTitles = cfg?.devices?.length
        ? cfg.devices.map((d) => d.title).filter(Boolean)
        : [...FREE_TRIAL_ACCESSIBLE_DEVICES];
      const bmessentialsForTrial = cfg?.bmessentials?.length
        ? cfg.bmessentials.map((m) => m.title).filter(Boolean)
        : [...FREE_TRIAL_ACCESSIBLE_BMESSENTIALS];
      const bmessenceForTrial = uniqueFreeTrialBmessenceTitles(
        cfg?.bmessence?.length
          ? cfg.bmessence.map((m) => m.title).filter(Boolean)
          : [...FREE_TRIAL_ACCESSIBLE_BMESSENCE],
      );
      const expertiseCourse = cfg?.expertiseCourse || null;
      const expandCourseList = Array.isArray(cfg?.expandCourseList)
        ? cfg.expandCourseList
        : [];
      const duration = cfg?.duration > 0 ? cfg.duration : 7;

      const customStackRef = collection(
        firestore,
        "users",
        currentUid,
        "customStack",
      );
      const newStackRef = await addDoc(customStackRef, {
        stackName,
        courses: uniqueResolveLiveTitleList(courseTitles, liveCourses),
        expertiseCourse,
        expandCourseList,
        devices: [...deviceTitles],
        bmessentials: bmessentialsForTrial,
        bmessence: bmessenceForTrial,
        createdAt: serverTimestamp(),
        duration,
        active: true,
        isFreeTrialStack: true,
      });
      const userDocRef = doc(firestore, "users", currentUid);
      await setDoc(
        userDocRef,
        {
          selectedPrebuildStack: {
            stackId: newStackRef.id,
            stackName,
            dateTime: serverTimestamp(),
            customStack: true,
          },
        },
        { merge: true },
      );
      await saveToUserStackProgress({
        isPrebuildStack: false,
        isCustomStack: true,
        stackData: {
          stackId: newStackRef.id,
          stackName,
          courses: uniqueResolveLiveTitleList(courseTitles, liveCourses),
          expertiseCourse,
          devices: deviceTitles,
          bmessentials: bmessentialsForTrial,
          bmessence: bmessenceForTrial,
          duration,
        },
        pattern: "free_trial",
      });
      sessionStorage.setItem(BLOCK_BACK_AFTER_STACK_BUILD_KEY, "1");
      releaseSacredStackClosedFlow();

      // Resume taste section if they signed up mid-taste; otherwise dashboard
      let enterPath = "/userDashboard";
      try {
        const fromSession = sessionStorage.getItem("bme_taste_return");
        const fromLocal = localStorage.getItem("bme_taste_resume_url");
        const resume =
          (fromSession && fromSession.startsWith("/") && fromSession) ||
          (fromLocal && fromLocal.startsWith("/") && fromLocal) ||
          null;
        if (resume) {
          // Strip taste= query so content opens with full free-trial access
          try {
            const u = new URL(resume, window.location.origin);
            u.searchParams.delete("taste");
            // Avoid forcing scroll progress to 100 on resume
            u.searchParams.delete("openImage");
            enterPath = `${u.pathname}${u.search}${u.hash}` || resume;
          } catch {
            enterPath = resume;
          }
          sessionStorage.removeItem("bme_taste_return");
        }
      } catch {
        /* ignore */
      }

      // End anonymous taste session so authenticated free-trial access applies
      try {
        localStorage.removeItem("bme_taste_active");
        localStorage.removeItem("bme_taste_hard_locked");
      } catch {
        /* ignore */
      }

      // Soft/Hard dialog / tour may leave body overflow locked
      restoreDocumentScrollSoon();

      // First-time study tour locks body scroll; skip once on taste resume (§G)
      try {
        if (enterPath && enterPath !== "/userDashboard") {
          sessionStorage.setItem("bme_skip_study_tour_once", "1");
        }
      } catch {
        /* ignore */
      }

      navigate(enterPath, { replace: true });
    } catch (err) {
      console.error("Error saving free-trial stack:", err);
    } finally {
      setFreeTrialSaving(false);
    }
  };

  // ── Free trial accessible content (shared allowlists) ───────────────────────
  const freeTrialAccessibleCourses = uniqueFreeTrialCourseTitles(
    FREE_TRIAL_ACCESSIBLE_COURSES,
  );
  const freeTrialAccessibleDevices = FREE_TRIAL_ACCESSIBLE_DEVICES;
  const freeTrialBMEssentials = FREE_TRIAL_ACCESSIBLE_BMESSENTIALS;
  const freeTrialBMEssence = uniqueFreeTrialBmessenceTitles(
    FREE_TRIAL_ACCESSIBLE_BMESSENCE,
    FREE_TRIAL_BMESSENCE_COUNT,
  );

  // ── Full fallback lists (only used for free trial) ──────────────────────────
  const allPossibleCourses = [
    "Intro to BME",
    "Medical Imaging Physics",
    "Biomaterials Science",
    "Biomechanics Fundamentals",
    "Physiological Systems",
    "Medical Device Design",
    "Clinical Engineering",
    "Signals and Systems in BME",
    "Bioinstrumentation",
    "Tissue Engineering Basics",
    "Biomedical Optics",
    "Biomedical Signal Processing",
    "Rehabilitation Engineering",
  ];

  const allPossibleExpertiseCourses = [
    "Advanced Medical Imaging",
    "AI in Biomedical Engineering",
    "Tissue Engineering Applications",
    "Surgical Robotics & Automation",
    "Wearable Biosensors & IoT",
    "Regenerative Medicine",
    "Neural Engineering",
    "Biomedical Data Analytics",
    "3D Printing in Medicine",
  ];

  const allPossibleDevices = [
    "MAGNETIC RESONANCE IMAGING",
    "COMPUTED TOMOGRAPHY SCANNER",
    "SURGICAL ROBOTS",
    "VAGUS NERVE STIMULATOR (VNS)",
    "MAGNET CONTROLLED CAPSULE ENDOSCOPY",
    "ULTRASOUND MACHINE",
    "ECMO MACHINE",
    "IMPLANTABLE PACEMAKER",
    "IMPLANTABLE CARDIOVERTER DEFIBRILLATOR",
    "MECHANICAL VENTILATOR",
    "HEMODIALYSIS MACHINE",
    "INSULIN PUMP",
    "COCHLEAR IMPLANT",
    "PROSTHETIC HAND",
    "EXOSKELETON FOR REHABILITATION",
    "PULSE OXIMETER",
    "ELECTROCARDIOGRAPH (ECG)",
    "BLOOD GLUCOSE MONITOR",
    "INFUSION PUMP",
    "DEFIBRILLATOR",
  ];

  const fromExpired = searchParams.get("from") === "expired";
  const expiredAction = searchParams.get("action"); // "modify" | "new"
  const fromFreeTrialContinue =
    searchParams.get("from") === "freeTrialContinue";
  const fromPreviousStack = searchParams.get("from") === "previousStack";
  const fromPreviewStack = searchParams.get("from") === "previewStack";

  const fromPreviewStackInitDone = useRef(false);
  const yearlyCustomEditFromUrl = searchParams.get("edit") === "yearlyCustom";
  const isYearlyCustomStackEdit =
    (subscriptionPlan === "yearly" || yearlyCustomEditFromUrl) &&
    isPrebuildChoose &&
    !!prebuildStackIdFromUrl &&
    !fromPreviousStack;
  // Wait until plan is known before enforcing monthly/quarterly exact counts.
  // Architect/yearly may select any counts; blocking while plan===null breaks Build.
  const shouldEnforceStrictCounts =
    subscriptionPlan != null &&
    subscriptionPlan !== "yearly" &&
    !isYearlyCustomStackEdit;
  const isBuildBlockedByCounts =
    shouldEnforceStrictCounts &&
    customStackSelections &&
    !hasRequiredNonYearlyCounts(customStackSelections);
  // ── When from=previewStack: init with free-trial starter content (2 courses, 1 expertise empty, 6 devices, 3 BMEssentials); user completes rest via dialog ─────────
  useEffect(() => {
    if (!isFreeTrial || !fromPreviewStack || fromPreviewStackInitDone.current)
      return;
    fromPreviewStackInitDone.current = true;
    setCustomStackSelections({
      courses: uniqueResolveLiveTitleList(
        freeTrialAccessibleCourses,
        liveCourses,
      ),
      expertise: "",
      devices: [...freeTrialAccessibleDevices],
      bmessentials: [...FREE_TRIAL_ACCESSIBLE_BMESSENTIALS],
      bmessence: [...freeTrialBMEssence],
    });
    // Lock only the initial preview items (new additions should remain editable)
    setLockedCourses(
      uniqueResolveLiveTitleList(freeTrialAccessibleCourses, liveCourses),
    );
    setLockedDevices([...freeTrialAccessibleDevices]);
    setLockedBMEssentials([...FREE_TRIAL_ACCESSIBLE_BMESSENTIALS]);
    setLockedExpertise("");
    setStackName("Your Preview's Learning Stack");
  }, [isFreeTrial, fromPreviewStack]);

  // ── When tab=choose&stackId= (edit existing stack): load that stack and open choose dialog ─────────
  // Skip when from=previousStack so the previous-stack effect handles load and edit mode.
  // Skip when sessionStorage has wizard selections (user returning from /courses → … → /bmessence).
  // Skip after hydrate — otherwise setting stackId from session re-runs this and empty Firestore wipes selections.
  useEffect(() => {
    if (!isPrebuildChoose || !prebuildStackIdFromUrl || fromPreviousStack)
      return;
    if (stackChooseHydratedRef.current) return;
    try {
      const p = loadStackChooseSelections();
      if (p && isStackChooseReadyForReview(p)) {
        return;
      }
    } catch (_) {}
    const uid = resolveUid();
    if (!uid) return;

    let cancelled = false;
    const run = async () => {
      try {
        const stackRef = doc(
          firestore,
          "users",
          uid,
          "customStack",
          prebuildStackIdFromUrl,
        );
        const stackSnap = await getDoc(stackRef);
        if (cancelled || !stackSnap.exists()) return;
        // Wizard hydrate may have won the race while this fetch was in flight
        if (stackChooseHydratedRef.current) return;
        try {
          const p = loadStackChooseSelections();
          if (p && isStackChooseReadyForReview(p)) {
            return;
          }
        } catch (_) {}
        const d = stackSnap.data();
        setStackName(d.stackName || "My custom stack");

        // Load saved custom-stack selections for chooseStackDialog editing.
        const courses = Array.isArray(d.courses) ? d.courses : [];
        const devices = Array.isArray(d.devices) ? d.devices : [];
        const bmessentials = Array.isArray(d.bmessentials) ? d.bmessentials : [];
        const bmessence = Array.isArray(d.bmessence)
          ? d.bmessence
          : Array.isArray(d.bmessenceList)
            ? d.bmessenceList
            : [];

        const expertiseList =
          Array.isArray(d.expandCourseList) && d.expandCourseList.length
            ? d.expandCourseList.map((x) => x?.text ?? x).filter(Boolean)
            : d.expertiseCourse
              ? [d.expertiseCourse]
              : [];

        setCustomStackSelections({
          courses,
          expertise: expertiseList,
          devices,
          bmessentials,
          bmessence,
        });

        setDialogCourses(courses);
        syncExpertiseDialogFromRaw(expertiseList);
        setDialogDevices(devices);
        setDialogBMEssentials(bmessentials);
        setDialogBmessence(bmessence);

        setLockedCourses([]);
        setLockedExpertise("");
        setLockedDevices([]);
        setLockedBMEssentials([]);

        const suppress = suppressChooseDialogOpenOnceRef.current;
        suppressChooseDialogOpenOnceRef.current = false;
        if (!suppress) setShowChooseDialog(true);
        else setShowChooseDialog(false);
        // Enable per-section edit clicks (courses/expertise/…/BMEssence) on the stack preview
        setEditUsed(true);
        setDialogStep("courses");
      } catch (err) {
        if (!cancelled) console.error("Fetch stack from stackId:", err);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [isPrebuildChoose, prebuildStackIdFromUrl, fromPreviousStack]);

  // ── When from=expired&action=modify: fetch previous (expired) stack and prefill dialog ─────────
  useEffect(() => {
    if (!isPrebuildChoose || !fromExpired || expiredAction !== "modify") return;
    const uid = resolveUid();
    if (!uid) return;

    let cancelled = false;
    const run = async () => {
      try {
        const userSnap = await getDoc(doc(firestore, "users", uid));
        if (cancelled) return;
        const selected = userSnap.exists()
          ? userSnap.data().selectedPrebuildStack
          : null;
        if (!selected?.stackId) return;
        const stackRef = doc(
          firestore,
          "users",
          uid,
          "customStack",
          selected.stackId,
        );
        const stackSnap = await getDoc(stackRef);
        if (cancelled || !stackSnap.exists()) return;
        const d = stackSnap.data();
        setDialogCourses(Array.isArray(d.courses) ? d.courses : []);
        const expList =
          Array.isArray(d.expandCourseList) && d.expandCourseList.length
            ? d.expandCourseList.map((x) => x?.text ?? x).filter(Boolean)
            : d.expertiseCourse
              ? [d.expertiseCourse]
              : [];
        syncExpertiseDialogFromRaw(expList);
        setDialogDevices(Array.isArray(d.devices) ? d.devices : []);
        setDialogBMEssentials(
          Array.isArray(d.bmessentials) ? d.bmessentials : [],
        );
        setDialogBmessence(
          Array.isArray(d.bmessence)
            ? d.bmessence
            : Array.isArray(d.bmessenceList)
              ? d.bmessenceList
              : [],
        );
        setStackName(d.stackName || "My custom stack");
        setDialogStep("courses");
        setLockedCourses([]);
        setLockedExpertise("");
        setLockedDevices([]);
        setLockedBMEssentials([]);
        setShowChooseDialog(true);
      } catch (err) {
        if (!cancelled) console.error("Fetch expired stack:", err);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [isPrebuildChoose, fromExpired, expiredAction]);

  // ── When from=freeTrialContinue: show only default free trial stack (2 courses, 6 devices, 3 BMEssentials). No Firestore fetch. Dialog to add 2 more courses, 1 expertise, 4 devices, 2 BMEssentials. ─────────
  const fromFreeTrialContinueInitDone = useRef(false);
  useEffect(() => {
    if (!isPrebuildChoose || !fromFreeTrialContinue) return;
    if (fromFreeTrialContinueInitDone.current) return;
    fromFreeTrialContinueInitDone.current = true;

    const courses = uniqueResolveLiveTitleList(
      freeTrialAccessibleCourses,
      liveCourses,
    );
    const devices = [...freeTrialAccessibleDevices];
    const bmessentials = [...freeTrialBMEssentials];
    const expertise = "";

    setDialogCourses(courses);
    syncExpertiseDialogFromRaw(expertise);
    setDialogDevices(devices);
    setDialogBMEssentials(bmessentials);
    setDialogBmessence([...freeTrialBMEssence]);
    setLockedCourses(courses);
    setLockedExpertise(expertise);
    setLockedDevices(devices);
    setLockedBMEssentials(bmessentials);
    setStackName("Your Preview's Learning Stack");
    setDialogStep("courses");
    setShowChooseDialog(true);
    setCustomStackSelections({
      courses: [...courses],
      expertise,
      devices: [...devices],
      bmessentials: [...bmessentials],
      bmessence: [...freeTrialBMEssence],
    });
  }, [isPrebuildChoose, fromFreeTrialContinue]);

  // ── When tab=choose: hydrate only when wizard is complete (review). Incomplete progress resumes mid-step. ─────────
  useEffect(() => {
    if (!isPrebuildChoose) return;
    if (fromFreeTrialContinue) return;
    if (fromPreviousStack) return; // previous stack is fetched from Firestore, do not overwrite
    try {
      const parsed = loadStackChooseSelections();
      if (!parsed) return;
      // Mid-wizard: bounce back to the step they left (Back / reconnect)
      if (!isStackChooseReadyForReview(parsed)) {
        const resume = getStackChooseResumePath();
        if (resume && !resume.includes("tab=choose")) {
          navigate(resume, { replace: true });
        }
        return;
      }
      if (
        Array.isArray(parsed.courses) &&
        Array.isArray(parsed.devices) &&
        Array.isArray(parsed.bmessentials)
      ) {
        const expertiseRaw = parsed.expertise;
        const expertiseNormalized = Array.isArray(expertiseRaw)
          ? expertiseRaw
          : expertiseRaw
            ? [expertiseRaw]
            : [];
        // Mark before URL stackId update so the Firestore load effect does not wipe this
        stackChooseHydratedRef.current = true;
        setStackChooseWizardStep("review", parsed.stackId || null);
        setCustomStackSelections({
          courses: parsed.courses || [],
          expertise: expertiseNormalized,
          devices: parsed.devices || [],
          bmessentials: parsed.bmessentials || [],
          bmessence: Array.isArray(parsed.bmessence) ? parsed.bmessence : [],
        });
        setStackName((prev) => prev || parsed.stackName || "My custom stack");
        setShowChooseDialog(false);
        if (parsed.stackId) {
          setSearchParams(
            (prev) => {
              const p = new URLSearchParams(prev);
              p.set("stackId", parsed.stackId);
              return p;
            },
            { replace: true },
          );
        }
        // Keep localStorage progress until Build succeeds (reconnect-safe)
      }
    } catch (_) {}
  }, [
    isPrebuildChoose,
    fromFreeTrialContinue,
    fromPreviousStack,
    navigate,
    setSearchParams,
  ]);

  // ── When tab=choose without complete selections: resume last step or start at courses ─────────
  useEffect(() => {
    if (!isPrebuildChoose) return;
    if (yearlyCustomEditResolving) return; // async attach of stackId for yearly custom edit
    if (prebuildStackIdFromUrl) return; // use dialog for editing existing stack
    if (fromExpired && expiredAction === "modify") return;
    if (fromFreeTrialContinue) return;
    if (fromPreviousStack) return;
    if (customStackSelections) return; // already have selections (e.g. from sessionStorage)
    if (stackChooseHydratedRef.current) return;
    try {
      const parsed = loadStackChooseSelections();
      if (parsed && isStackChooseReadyForReview(parsed)) {
        return; // other effect will hydrate review
      }
      if (parsed) {
        const resume = getStackChooseResumePath();
        if (resume) {
          navigate(resume, { replace: true });
          return;
        }
      }
    } catch (_) {}
    setLockedCourses([]);
    setLockedExpertise("");
    setLockedDevices([]);
    setLockedBMEssentials([]);
    const start =
      getStackChooseResumePath() ||
      "/courses?from=stack-choose" +
        (prebuildStackIdFromUrl ? `&stackId=${prebuildStackIdFromUrl}` : "");
    navigate(start, { replace: true });
  }, [
    isPrebuildChoose,
    prebuildStackIdFromUrl,
    fromExpired,
    expiredAction,
    fromFreeTrialContinue,
    fromPreviousStack,
    customStackSelections,
    yearlyCustomEditResolving,
    navigate,
  ]);

  // ── When from=previousStack: fetch previous stack and show in edit mode (click each part to open dialog) ─────────
  useEffect(() => {
    if (!isPrebuildChoose || !fromPreviousStack) return;
    const uid = resolveUid();
    if (!uid) return;

    let cancelled = false;
    const run = async () => {
      try {
        let stackIdToFetch = prebuildStackIdFromUrl;
        if (!stackIdToFetch) {
          const userSnap = await getDoc(doc(firestore, "users", uid));
          if (cancelled) return;
          const selected = userSnap.exists()
            ? userSnap.data().selectedPrebuildStack
            : null;
          if (!selected?.stackId || !selected.customStack) return;
          stackIdToFetch = selected.stackId;
        }

        const stackRef = doc(
          firestore,
          "users",
          uid,
          "customStack",
          stackIdToFetch,
        );
        const stackSnap = await getDoc(stackRef);
        if (cancelled || !stackSnap.exists()) return;
        const d = stackSnap.data();

        const courses = Array.isArray(d.courses) ? d.courses : [];
        const devices = Array.isArray(d.devices) ? d.devices : [];
        const bmessentials = Array.isArray(d.bmessentials)
          ? d.bmessentials
          : [];
        const expertiseList =
          Array.isArray(d.expandCourseList) && d.expandCourseList.length
            ? d.expandCourseList.map((x) => x?.text ?? x).filter(Boolean)
            : d.expertiseCourse
              ? [d.expertiseCourse]
              : [];

        setPreviousStackModified(!!d.previousStackModified);

        // fromPreviousStack: baseline is full previous stack, allow changing only quotas
        setLockedCourses([]);
        setLockedExpertise("");
        setLockedDevices([]);
        setLockedBMEssentials([]);
        setPreviousBaseCourses(courses);
        setPreviousBaseExpertise(expertiseList[0] || "");
        setPreviousBaseDevices(devices);
        setPreviousBaseBMEssentials(bmessentials);

        setCustomStackSelections({
          courses,
          expertise: expertiseList,
          devices,
          bmessentials,
          bmessence: Array.isArray(d.bmessence)
            ? d.bmessence
            : Array.isArray(d.bmessenceList)
              ? d.bmessenceList
              : [],
        });
        setDialogCourses(courses);
        syncExpertiseDialogFromRaw(expertiseList);
        setDialogDevices(devices);
        setDialogBMEssentials(bmessentials);
        setDialogBmessence(
          Array.isArray(d.bmessence)
            ? d.bmessence
            : Array.isArray(d.bmessenceList)
              ? d.bmessenceList
              : [],
        );
        setStackName(d.stackName || "My custom stack");
        setDialogStep("courses");
        setShowChooseDialog(false);
        setEditDialogStep(null);
        setEditUsed(true);
        // If we had no stackId in URL but fetched one, add it so "Build my stack" updates the right doc
        if (!prebuildStackIdFromUrl && stackIdToFetch) {
          setSearchParams(
            (prev) => {
              const p = new URLSearchParams(prev);
              p.set("stackId", stackIdToFetch);
              return p;
            },
            { replace: true },
          );
        }
      } catch (err) {
        if (!cancelled) {
          // eslint-disable-next-line no-console
          console.error("Fetch previous learning stack:", err);
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [isPrebuildChoose, fromPreviousStack, prebuildStackIdFromUrl]);

  useEffect(() => {
    if (!isPrebuilt) return;
    let cancelled = false;
    const fetchBmessenceModules = async () => {
      try {
        const snap = await getDocs(collection(firestore, "bmessence_module"));
        if (cancelled) return;
        setBmessenceModules(
          snap.docs
            .map(normalizeBmessenceModuleFromDoc)
            .filter((mod) => mod.title),
        );
      } catch (err) {
        console.error("Error fetching BMEssence modules:", err);
      }
    };
    fetchBmessenceModules();
    return () => {
      cancelled = true;
    };
  }, [isPrebuilt]);

  const bmessenceByTitle = useMemo(() => {
    const map = new Map();
    bmessenceModules.forEach((mod) => {
      const key = normalizeBmessenceTitle(mod.title);
      if (key && !map.has(key)) map.set(key, mod);
    });
    return map;
  }, [bmessenceModules]);

  const bmessenceById = useMemo(() => {
    const map = new Map();
    bmessenceModules.forEach((mod) => {
      if (mod.id) map.set(mod.id, mod);
    });
    return map;
  }, [bmessenceModules]);

  const getBmessenceDisplay = useCallback(
    (value) => {
      if (!value) return null;
      const rawLabel = getSelectionLabel(value);
      const valueId =
        typeof value === "object" && value?.id != null
          ? String(value.id)
          : "";
      const key = normalizeBmessenceTitle(rawLabel);

      let mod =
        (valueId ? bmessenceById.get(valueId) : null) ||
        (rawLabel ? bmessenceById.get(rawLabel) : null) ||
        (key ? bmessenceByTitle.get(key) : null) ||
        null;

      if (!mod && rawLabel) {
        mod =
          bmessenceModules.find(
            (m) =>
              titlesLooselyMatch(rawLabel, m.title) ||
              freeTrialItemMatchesModule(rawLabel, m),
          ) || null;
      }

      // Prefer paragraph-style stack label (long guide text), not short G.x title
      const paraLabel = resolveBmessenceDisplayPara(rawLabel || mod?.title);
      const overviewHtml = sanitizeOverviewHtml(
        mod?.moduleOverviewHtml || mod?.skillsHtml || "",
      );
      return {
        title: paraLabel || rawLabel || mod?.title || "",
        overviewHtml,
      };
    },
    [bmessenceByTitle, bmessenceById, bmessenceModules],
  );

  // Live course titles from the panel (so stack / free-trial labels stay in sync)
  useEffect(() => {
    let cancelled = false;
    const loadLiveCourses = async () => {
      try {
        const snap = await getDocs(collection(firestore, "courses"));
        if (cancelled) return;
        setLiveCourses(
          snap.docs
            .filter((d) => d.data().isDeleted !== true)
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: getCourseDisplayTitle(data),
                course: data.course || "",
                courseTitle: data.courseTitle || "",
                orderKey: data.orderKey || "",
                previousTitles: Array.isArray(data.previousTitles)
                  ? data.previousTitles
                  : [],
              };
            }),
        );
      } catch (err) {
        console.error("Error fetching live course titles:", err);
      }
    };
    loadLiveCourses();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!liveCourses.length) return;
    const resolveCourses = (list) => resolveLiveTitleList(list, liveCourses);
    setCustomStackSelections((prev) => {
      if (!prev?.courses?.length) return prev;
      const next = resolveCourses(prev.courses);
      if (next.every((t, i) => t === prev.courses[i])) return prev;
      return { ...prev, courses: next };
    });
    const sameList = (prev, next) =>
      Array.isArray(prev) &&
      next.length === prev.length &&
      next.every((t, i) => t === prev[i]);
    setLockedCourses((prev) => {
      const next = resolveCourses(prev);
      return sameList(prev, next) ? prev : next;
    });
    setDialogCourses((prev) => {
      const next = resolveCourses(prev);
      return sameList(prev, next) ? prev : next;
    });
    setPreviousBaseCourses((prev) => {
      const next = resolveCourses(prev);
      return sameList(prev, next) ? prev : next;
    });
  }, [liveCourses]);

  // ── Fetch dialog options (courses, expertise, devices, BMEssentials, BMEssence) ─────────
  useEffect(() => {
    if (!showChooseDialog) return;
    setDialogDataLoading(true);
    const fetchDialogData = async () => {
      try {
        const [coursesSnap, expSnap, productsSnap, modSnap, bmessSnap] =
          await Promise.all([
            getDocs(collection(firestore, "courses")),
            getDocs(collection(firestore, "expertiesCourse")),
            getDocs(collection(firestore, "products")),
            getDocs(collection(firestore, "bmessential_module")),
            getDocs(collection(firestore, "bmessence_module")),
          ]);
        setDialogCoursesList(
          coursesSnap.docs
            .filter((d) => !d.data().isDeleted)
            .map((d) => getCourseDisplayTitle(d.data()) || "Untitled Course"),
        );
        setDialogExpertiseList(
          expSnap.docs.map((d) => d.data().title || "Untitled"),
        );
        setDialogDevicesList(
          productsSnap.docs.map(
            (d) => d.data().productName || "Unnamed Device",
          ),
        );
        setDialogBMEssentialsList(
          modSnap.docs.map(
            (d) => d.data().video?.title || d.data().title || "Untitled Module",
          ),
        );
        setDialogBmessenceList(
          bmessSnap.docs
            .map((d) => normalizeBmessenceModuleFromDoc(d).title)
            .filter(Boolean),
        );
      } catch (err) {
        console.error("Error fetching dialog data:", err);
      } finally {
        setDialogDataLoading(false);
      }
    };
    fetchDialogData();
  }, [showChooseDialog]);

  // Auto-advance dialog: 4 courses -> expertise, 1 expertise -> devices, 10 devices -> bmessentials, 5 bmessentials -> bmessence (skip when edit single-step)
  useEffect(() => {
    if (!showChooseDialog || editDialogStep) return;
    if (isYearlyCustomStackEdit) return;
    if (dialogStep === "courses" && dialogCourses.length === 4)
      setDialogStep("expertise");
  }, [showChooseDialog, dialogStep, dialogCourses.length, editDialogStep]);
  useEffect(() => {
    if (!showChooseDialog || editDialogStep) return;
    if (isYearlyCustomStackEdit) return;
    if (dialogStep === "expertise" && dialogExpertise) setDialogStep("devices");
  }, [showChooseDialog, dialogStep, dialogExpertise, editDialogStep]);
  useEffect(() => {
    if (!showChooseDialog || editDialogStep) return;
    if (isYearlyCustomStackEdit) return;
    if (dialogStep === "devices" && dialogDevices.length === 10)
      setDialogStep("bmessentials");
  }, [showChooseDialog, dialogStep, dialogDevices.length, editDialogStep]);
  useEffect(() => {
    if (!showChooseDialog || editDialogStep) return;
    if (isYearlyCustomStackEdit) return;
    if (dialogStep === "bmessentials" && dialogBMEssentials.length === 5)
      setDialogStep("bmessence");
  }, [showChooseDialog, dialogStep, dialogBMEssentials.length, editDialogStep]);

  const completeChooseDialog = () => {
    if (editDialogStep) {
      applyEditStepAndClose();
      return;
    }
    setCustomStackSelections({
      courses: [...dialogCourses],
      expertise: isYearlyCustomStackEdit
        ? [...dialogExpertiseSelected]
        : dialogExpertise
          ? [dialogExpertise]
          : [],
      devices: [...dialogDevices],
      bmessentials: [...dialogBMEssentials],
      bmessence:
        dialogBmessence.length > 0
          ? [...dialogBmessence]
          : Array.isArray(customStackSelections?.bmessence)
            ? [...customStackSelections.bmessence]
            : [],
    });
    setStackName((prev) => prev || "My custom stack");
    setShowChooseDialog(false);
    setDialogStep("courses");
    setCurrentSlide(0);
  };

  // ── Fetch prebuilt stacks from Firestore ────────────────────────────────────
  useEffect(() => {
    if (!isPrebuilt) return;

    const fetchPrebuiltStacks = async () => {
      try {
        const q = query(collection(firestore, "preBuildStacks"));
        const querySnapshot = await getDocs(q);

        const stacks = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        const formattedSlides = stacks.slice(0, 5).map((stack) => ({
          stackId: stack.id,
          stackName: stack.stackName || `Stack ${stack.id}`,
          label:
            typeof stack.label === "string" && stack.label.trim()
              ? stack.label.trim()
              : DEFAULT_STACK_LABEL,
          courseList: (stack.courses || []).slice(0, 4).map((text, idx) => ({
            id: idx + 1,
            text: resolveLiveCourseTitle(text, liveCourses),
          })),
          expandCourseList: stack.expertiseCourse
            ? [{ id: "expert-1", text: stack.expertiseCourse }]
            : [{ id: "expert-empty", text: null }],
          deviceList: (stack.devices || []).slice(0, 10).map((text, idx) => ({
            id: idx + 1,
            text,
          })),
          bmessentialsList: Array.isArray(stack.bmessentials)
            ? stack.bmessentials
            : stack.module
              ? [stack.module]
              : [],
          bmessenceList: Array.isArray(stack.bmessence)
            ? stack.bmessence
            : Array.isArray(stack.bmessenceList)
              ? stack.bmessenceList
              : [],
        }));

        setPrebuiltSlides(formattedSlides);
      } catch (error) {
        console.error("Error fetching prebuilt stacks:", error);
        setPrebuiltSlides([]); // fallback to empty
      }
    };

    fetchPrebuiltStacks();
  }, [isPrebuilt, liveCourses]);

  // ── slidesData logic ────────────────────────────────────────────────────────
  const slidesData = useMemo(() => {
    if (isFreeTrial) {
      // from=previewStack or from=freeTrialContinue: build slide from current selections
      if (fromPreviewStack || fromFreeTrialContinue) {
        const courses = customStackSelections?.courses || [];
        const devices = customStackSelections?.devices || [];
        const bmessentials = customStackSelections?.bmessentials || [];
        const bmessence = customStackSelections?.bmessence || [];
        const expertiseRaw = customStackSelections?.expertise;
        const expertiseList = Array.isArray(expertiseRaw)
          ? expertiseRaw.filter(Boolean)
          : expertiseRaw
            ? [expertiseRaw]
            : [];
        return [
          {
            stackName: stackName || "Your Preview's Learning Stack",
            courseList: [
              ...courses.map((text, i) => ({
                id: i + 1,
                text: resolveLiveCourseTitle(text, liveCourses),
              })),
              ...Array(Math.max(0, 4 - courses.length))
                .fill(null)
                .map((_, i) => ({ id: `cross-course-${i}`, text: null })),
            ],
            expandCourseList: expertiseList.length
              ? expertiseList.map((text, i) => ({
                  id: `expert-${i + 1}`,
                  text,
                }))
              : [{ id: "cross-expert", text: null }],
            deviceList: [
              ...devices.map((text, i) => ({ id: i + 1, text })),
              ...Array(Math.max(0, 10 - devices.length))
                .fill(null)
                .map((_, i) => ({ id: `cross-dev-${i}`, text: null })),
            ],
            bmessentialsList: [
              ...bmessentials.map((t) =>
                typeof t === "string" ? t : t?.title || "",
              ),
              ...Array(Math.max(0, 5 - bmessentials.length)).fill(null),
            ],
            bmessenceList: [
              ...bmessence.map((t) =>
                typeof t === "string" ? t : t?.title || "",
              ),
              ...Array(
                Math.max(
                  0,
                  (isFreeTrial ? 7 : 13) - bmessence.length,
                ),
              ).fill(null),
            ],
          },
        ];
      }
      return [
        {
          courseList: (() => {
            const courseTitles = uniqueResolveLiveTitleList(
              freeTrialAccessibleCourses,
              liveCourses,
            );
            return [
              ...courseTitles.map((title, i) => ({
                id: i + 1,
                text: title,
              })),
              ...Array(Math.max(0, 4 - courseTitles.length))
                .fill(null)
                .map((_, i) => ({ id: `cross-course-${i}`, text: null })),
            ];
          })(),
          expandCourseList: [{ id: "cross-expert", text: null }],
          deviceList: [
            ...freeTrialAccessibleDevices.map((title, i) => ({
              id: i + 1,
              text: title,
            })),
            ...Array(Math.max(0, 10 - freeTrialAccessibleDevices.length))
              .fill(null)
              .map((_, i) => ({ id: `cross-dev-${i}`, text: null })),
          ],
          bmessentialsList: [...freeTrialBMEssentials],
          bmessenceList: [...freeTrialBMEssence],
        },
      ];
    }

    if (isPrebuilt && isPrebuildChoose && customStackSelections) {
      const courses = customStackSelections.courses || [];
      const devices = customStackSelections.devices || [];
      const bmessentials = customStackSelections.bmessentials || [];
      const bmessence = customStackSelections.bmessence || [];
      const expertiseRaw = customStackSelections.expertise;
      const expertiseList = Array.isArray(expertiseRaw)
        ? expertiseRaw.filter(Boolean)
        : expertiseRaw
          ? [expertiseRaw]
          : [];
      const bmessentialsNormalized = bmessentials.map((t) =>
        typeof t === "string" ? t : t?.title || t || "",
      );
      const bmessenceNormalized = (
        isFreeTrial
          ? uniqueFreeTrialBmessenceTitles(
              bmessence.map((t) =>
                typeof t === "string" ? t : t?.title || t || "",
              ),
              FREE_TRIAL_BMESSENCE_COUNT,
            )
          : bmessence.map((t) =>
              typeof t === "string" ? t : t?.title || t || "",
            )
      );
      const courseTitlesUnique = isFreeTrial
        ? uniqueResolveLiveTitleList(courses, liveCourses)
        : courses.map((text) => resolveLiveCourseTitle(text, liveCourses));
      return [
        {
          stackId: "custom",
          stackName: stackName || "My custom stack",
          courseList: [
            ...courseTitlesUnique.map((text, idx) => ({
              id: idx + 1,
              text,
            })),
            ...Array(Math.max(0, 4 - courseTitlesUnique.length))
              .fill(null)
              .map((_, i) => ({ id: `cross-course-${i}`, text: null })),
          ],
          expandCourseList: expertiseList.length
            ? expertiseList.map((text, i) => ({ id: `expert-${i + 1}`, text }))
            : [{ id: "cross-expert", text: null }],
          deviceList: [
            ...devices.map((text, idx) => ({ id: idx + 1, text })),
            ...Array(Math.max(0, 10 - devices.length))
              .fill(null)
              .map((_, i) => ({ id: `cross-dev-${i}`, text: null })),
          ],
          bmessentialsList: isYearlyCustomStackEdit
            ? [...bmessentialsNormalized]
            : [
                ...bmessentialsNormalized,
                ...Array(Math.max(0, 5 - bmessentials.length)).fill(null),
              ],
          bmessenceList: isYearlyCustomStackEdit
            ? [...bmessenceNormalized]
            : [
                ...bmessenceNormalized,
                ...Array(
                  Math.max(
                    0,
                    (isFreeTrial ? FREE_TRIAL_BMESSENCE_COUNT : 13) -
                      bmessenceNormalized.length,
                  ),
                ).fill(null),
              ],
        },
      ];
    }

    if (isPrebuilt) {
      return prebuiltSlides; // ← real Firestore data
    }

    return [];
  }, [
    isFreeTrial,
    fromPreviewStack,
    fromFreeTrialContinue,
    isPrebuilt,
    isPrebuildChoose,
    prebuiltSlides,
    customStackSelections,
    stackName,
    isYearlyCustomStackEdit,
    liveCourses,
  ]);

  const displayedSlides = isFreeTrial ? slidesData.slice(0, 1) : slidesData;
  const activeSlide =
    displayedSlides[currentSlide] || displayedSlides[0] || null;

  // When landing on ?tab=choose (e.g. direct URL), init stackName from preBuildStacks
  useEffect(() => {
    if (
      isPrebuildChoose &&
      displayedSlides.length > 0 &&
      displayedSlides[currentSlide]
    ) {
      setStackName((prev) => {
        if (prev) return prev;
        const slide = displayedSlides[currentSlide];
        return slide.stackName || `Stack ${slide.stackId || ""}`;
      });
    }
  }, [isPrebuildChoose, displayedSlides, currentSlide]);

  function truncateText(text, maxLength = 100, ellipsis = "…") {
    if (!text) return "";
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength).trim() + ellipsis;
  }

  const goToNext = () => {
    if (isFreeTrial) return;
    if (currentSlide < displayedSlides.length - 1) {
      setCurrentSlide((prev) => prev + 1);
    }
  };

  const goToPrevious = () => {
    if (isFreeTrial) return;
    if (currentSlide > 0) {
      setCurrentSlide((prev) => prev - 1);
    }
  };

  const prevSlideRef = useRef(-1);
  const timelineRef = useRef(null);

  useLayoutEffect(() => {
    return () => {
      if (timelineRef.current) {
        timelineRef.current.kill();
      }
    };
  }, []);

  useLayoutEffect(() => {
    const slides = slideRefs.current.filter(Boolean);
    if (slides.length !== displayedSlides.length) return;

    const currentIdx = currentSlide;
    const prevIdx = prevSlideRef.current;

    if (prevIdx === -1) {
      gsap.set(slides, { x: "100%" });
      gsap.set(slides[0], { x: 0 });
      prevSlideRef.current = 0;
      return;
    }

    if (prevIdx === currentIdx) return;

    const direction = currentIdx > prevIdx ? 1 : -1;

    if (timelineRef.current) {
      timelineRef.current.kill();
      timelineRef.current = null;
    }

    slides.forEach((slide, i) => {
      if (i !== currentIdx && i !== prevIdx) {
        gsap.set(slide, { x: "100%" });
      }
    });

    gsap.set(slides[currentIdx], { x: `${100 * direction}%` });

    timelineRef.current = gsap.timeline({ overwrite: "auto" });

    if (slides[prevIdx]) {
      timelineRef.current.to(
        slides[prevIdx],
        {
          x: `${-100 * direction}%`,
          duration: 0.5,
          ease: "power3.out",
          overwrite: "auto",
        },
        0,
      );
    }

    timelineRef.current.to(
      slides[currentIdx],
      {
        x: 0,
        duration: 0.5,
        ease: "power3.out",
        overwrite: "auto",
      },
      0,
    );

    prevSlideRef.current = currentIdx;
  }, [currentSlide, displayedSlides.length]);

  function truncateText(text, maxLength = 100) {
    if (!text) return "";

    if (text.length <= maxLength) {
      return text;
    }

    return text.slice(0, maxLength).trim() + "...";
  }

  const bmessentialsItems = [
    ...FREE_TRIAL_ACCESSIBLE_BMESSENTIALS,
    "Regulatory & Standards",
    "Patient Safety Systems",
    "Innovation & Trends",
  ];
  const bmessentialsCount = isFreeTrial ? 3 : 5;
  const bmessentialsList = bmessentialsItems.slice(0, bmessentialsCount);

  const isEditMode = isPrebuildChoose && !!customStackSelections && editUsed;

  const Slide = ({ data, slideIndex }) => {
    const courseList = data.courseList || [];
    const expandCourseList = data.expandCourseList || [];
    const deviceList = data.deviceList || [];
    const stackName = data.stackName;
    const slideBMEssentials = Array.isArray(data.bmessentialsList)
      ? data.bmessentialsList
      : bmessentialsList;
    const slideBMEssence = Array.isArray(data.bmessenceList)
      ? data.bmessenceList
      : [];

    // Split devices evenly across left/right lists.
    // Examples: 12 => 6/6, 13 => 6/7 (left uses floor).
    const splitIndex = Math.floor(deviceList.length / 2);
    const firstHalf = deviceList.slice(0, splitIndex);
    const secondHalf = deviceList.slice(splitIndex);

    const wrapEdit = (step, children) => {
      const isClickable =
        (isEditMode || (fromPreviousStack && customStackSelections)) &&
        !(fromPreviousStack && previousStackModified);
      if (!isClickable) return children;
      return (
        <div
          className="stackEditBox"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            openEditStepDialog(step);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openEditStepDialog(step);
            }
          }}
          style={{ cursor: "pointer" }}
          title="Click to edit"
        >
          {children}
        </div>
      );
    };

    const allowPreviewEdit =
      (isFreeTrial && fromPreviewStack) ||
      (!isFreeTrial && fromFreeTrialContinue);

    const wrapSection = (step, children) =>
      allowPreviewEdit ? (
        <div
          className="stackEditBox"
          onClick={() => openPreviewStackSection(step)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && openPreviewStackSection(step)}
          style={{ cursor: "pointer" }}
          title="Click to add or change"
        >
          {children}
        </div>
      ) : (
        wrapEdit(step, children)
      );

    return (
      <div
        className={`slide-item ${slideIndex === currentSlide ? "active" : ""}`}
        ref={(el) => {
          if (el) {
            slideRefs.current[slideIndex] = el;
            if (
              !mountedCheckRef.current &&
              slideRefs.current.length === displayedSlides.length &&
              slideRefs.current.every(
                (ref) => ref !== null && ref !== undefined,
              )
            ) {
              mountedCheckRef.current = true;
              setSlidesMounted(true);
            }
          }
        }}
      >
        <CustomScrollArea
          scrollClassName="stackBoxesScrollWrapper"
          outerClassName="stackBoxesScrollWrapper-outer"
        >
          <div className="stackFirstBox">
            <h1>
              {isFreeTrial && !fromPreviewStack && !fromFreeTrialContinue && (
                <>BMEssentia starter stack.</>
              )}
              {isFreeTrial && (fromPreviewStack || fromFreeTrialContinue) && (
                <>
                  {truncateText(stackName, 32) ||
                    "Your Preview's Learning Stack"}
                </>
              )}
              {isPrebuilt && !isFreeTrial && (
                <>
                  {truncateText(stackName, 32) || "Clinical Engineering"}{" "}
                  <span>Stack</span>
                </>
              )}
            </h1>
            <p>The Stack structure:</p>

            {wrapSection(
              "courses",
              <div className="stackFirstBoxTitile">
                <h1>
                  <span>{courseList.filter((c) => c.text).length || 4}</span>{" "}
                  Master BME Courses
                </h1>
                <div className="firstboxMain">
                  <div className="firstBoxList">
                    <ul>
                      {courseList.map((item) => (
                        <li
                          key={item.id}
                          className={item.text ? "" : "placeholder-item"}
                          style={
                            item.text ? {} : { color: "var(--secondColor)" }
                          }
                        >
                          {item.text ? (
                            truncateText(item.text, 60)
                          ) : (
                            <CrossIcon />
                          )}
                        </li>
                      ))}
                    </ul>
                    {fromPreviousStack && !previousStackModified ? (
                      <span className="stackcountss">
                        {Math.min(
                          PREV_STACK_CHANGEABLE.courses,
                          getReplacedCount(
                            courseList.filter((c) => c.text).map((c) => c.text),
                            previousBaseCourses,
                          ),
                        )}
                        /<p>{PREV_STACK_CHANGEABLE.courses}</p>
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>,
            )}
          </div>

          {wrapSection(
            "expertise",
            <div className="stackFirstBox stackSecondBox">
              <div className="stackFirstBoxTitile">
                <h1>
                  <span>
                    {expandCourseList.filter((e) => e?.text).length || 1}
                  </span>{" "}
                  Expand Your Expertise Course
                  {expandCourseList.filter((e) => e?.text).length !== 1
                    ? "s"
                    : ""}
                </h1>

                <div className="firstboxMain">
                  <div className="firstBoxList">
                    <ul>
                      {expandCourseList.length > 0 ? (
                        expandCourseList.map((item, idx) =>
                          item?.text ? (
                            <li key={item.id || `expert-${idx}`}>
                              {truncateText(item.text, 60)}
                            </li>
                          ) : (
                            <li
                              key={item.id || `placeholder-${idx}`}
                              className="placeholder-item"
                              style={{ color: "var(--secondColor)" }}
                            >
                              <CrossIcon />
                            </li>
                          ),
                        )
                      ) : (
                        <li
                          className="placeholder-item"
                          style={{ color: "var(--secondColor)" }}
                        >
                          <CrossIcon />
                        </li>
                      )}
                    </ul>
                    {fromPreviousStack && !previousStackModified ? (
                      <span className="stackcountss">
                        {Math.min(
                          PREV_STACK_CHANGEABLE.expertise,
                          expandCourseList.filter((e) => e?.text).length &&
                            previousBaseExpertise &&
                            normItem(
                              expandCourseList.find((e) => e?.text)?.text,
                            ) !== normItem(previousBaseExpertise)
                            ? 1
                            : 0,
                        )}
                        /<p>{PREV_STACK_CHANGEABLE.expertise}</p>
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>,
          )}

          {wrapSection(
            "devices",
            <div className="stackFirstBox stackThiirdBox">
              <div className="stackFirstBoxTitile">
                <h1>
                  <span>{deviceList.filter((d) => d.text).length || 10}</span>{" "}
                  Devices in Your Stack
                </h1>

                <div className="thirdBoxMain">
                  <div className="firstBoxList ThirdBoxList">
                    <ul>
                      {firstHalf.map((item) => (
                        <li
                          key={item.id}
                          className={`listItems ${item.text ? "" : "placeholder-item"}`}
                          style={
                            item.text ? {} : { color: "var(--secondColor)" }
                          }
                        >
                          {item.text ? (
                            truncateText(item.text, 160)
                          ) : (
                            <CrossIcon />
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="firstBoxList ThirdBoxList">
                    <ul>
                      {secondHalf.map((item) => (
                        <li
                          key={item.id}
                          className={`listItems ${item.text ? "" : "placeholder-item"}`}
                          style={
                            item.text ? {} : { color: "var(--secondColor)" }
                          }
                        >
                          {item.text ? (
                            truncateText(item.text, 165)
                          ) : (
                            <CrossIcon />
                          )}
                        </li>
                      ))}
                    </ul>
                    {fromPreviousStack && !previousStackModified ? (
                      <span className="stackcountss">
                        {Math.min(
                          PREV_STACK_CHANGEABLE.devices,
                          getReplacedCount(
                            deviceList.filter((d) => d.text).map((d) => d.text),
                            previousBaseDevices,
                          ),
                        )}
                        /<p>{PREV_STACK_CHANGEABLE.devices}</p>
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>,
          )}

          {wrapSection(
            "bmessentials",
            <div className="stackFirstBox stackThiirdBox stackFourthBox stackFourthBoxPenultimate">
              <div className="stackFirstBoxTitile">
                <h1>
                  <span>{slideBMEssentials.length}</span> BMEssentials
                </h1>
                <div className="firstboxMain">
                  <div className="firstBoxList">
                    <ul>
                      {slideBMEssentials.map((text, idx) => {
                        const label = getSelectionLabel(text);
                        return (
                        <li
                          key={idx}
                          className={label ? "" : "placeholder-item"}
                          style={label ? {} : { color: "var(--secondColor)" }}
                        >
                          {label ? truncateText(label, 160) : <CrossIcon />}
                        </li>
                        );
                      })}
                    </ul>
                    {fromPreviousStack && !previousStackModified ? (
                      <span className="stackcountss">
                        {Math.min(
                          PREV_STACK_CHANGEABLE.bmessentials,
                          getReplacedCount(
                            slideBMEssentials.filter(Boolean),
                            previousBaseBMEssentials,
                          ),
                        )}
                        /<p>{PREV_STACK_CHANGEABLE.bmessentials}</p>
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>,
          )}

          {wrapSection(
            "bmessence",
            <div className="stackFirstBox stackThiirdBox stackFourthBox">
              <div className="stackFirstBoxTitile">
                <h1>
                  <span>{slideBMEssence.length}</span> BMEssence
                </h1>
                <div className="firstboxMain">
                  <div className="firstBoxList stackBmessenceList">
                    <ul>
                      {slideBMEssence.map((text, idx) => {
                        const display = getBmessenceDisplay(text);
                        // Prefer overview paragraph; else long descriptive para label
                        const overviewHtml = display?.overviewHtml || "";
                        const hasOverview = stripHtml(overviewHtml).length > 0;
                        const paraText =
                          display?.title ||
                          resolveBmessenceDisplayPara(text) ||
                          getSelectionLabel(text) ||
                          "";

                        return (
                          <li
                            key={idx}
                            className={paraText || hasOverview ? "" : "placeholder-item"}
                            style={
                              paraText || hasOverview
                                ? {}
                                : { color: "var(--secondColor)" }
                            }
                          >
                            {hasOverview ? (
                              <div
                                className="stackBmessenceEntryOverview"
                                dangerouslySetInnerHTML={{
                                  __html: overviewHtml,
                                }}
                              />
                            ) : paraText ? (
                              <span className="stackBmessenceEntryTitle">
                                {truncateText(paraText, 220)}
                              </span>
                            ) : (
                              <CrossIcon />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            </div>,
          )}
        </CustomScrollArea>
      </div>
    );
  };

  return (
    <>
      <div className="stackMain">
        <div className="stack">
          <h1>
            {isFreeTrial && !fromPreviewStack && (
              <>
                Your BMEssentia <span>Starter Stack Is Ready!</span>
              </>
            )}
            {isFreeTrial && fromPreviewStack && (
              <>
                Your preview <span>learning stack!</span>
              </>
            )}
            {fromPreviousStack && (
              <>
                Modify your <span>Previous Month&apos;s learning Stack!</span>
              </>
            )}
            {isPrebuildChoose &&
              !fromPreviousStack &&
              !fromFreeTrialContinue && (
                <>
                  Your custom <span>Learning Stack is ready!</span>
                </>
              )}
            {fromFreeTrialContinue && (
              <>
                Your Preview&apos;s <span>Learning Stack</span>
              </>
            )}
            {isPrebuilt && !isPrebuildChoose && !fromPreviousStack && (
              <>
                Our Expert-Designed <span>Learning Stacks</span>
              </>
            )}
          </h1>

          <div className="stackMainParent">
            <div className="stackArrowBox">
              {isPrebuilt && (isPrebuildDefault || isPrebuildEdit) && (
                <div className="stackNumbers">
                  <p>
                    Stack <span>{currentSlide + 1}</span>/
                    {displayedSlides.length}
                  </p>
                </div>
              )}

              {isPrebuilt && !isPrebuildChoose && (
                <button
                  className="arrow-button"
                  onClick={goToPrevious}
                  disabled={currentSlide === 0 || isPrebuildChoose}
                  style={{
                    background: "none",
                    border: "none",
                    cursor:
                      currentSlide === 0 || isPrebuildChoose
                        ? "not-allowed"
                        : "pointer",
                    opacity: currentSlide === 0 || isPrebuildChoose ? 0.5 : 1,
                  }}
                >
                  <img src={arrow} alt="previous arrow" />
                </button>
              )}

              <p>
                {isFreeTrial && !fromPreviewStack && (
                  <>
                    You've been placed into a <span>guided starter stack</span>{" "}
                    designed to introduce how learning works inside BMEssentia.
                  </>
                )}
              </p>
            </div>

            <div className="mainStackBox" ref={sliderRef}>
              <div className="slider-container">
                {displayedSlides.map((data, index) => (
                  <Slide key={index} data={data} slideIndex={index} />
                ))}
              </div>
            </div>

            <div className="stackArrowBox stackArrowBox2">
              {isPrebuilt && !isPrebuildChoose && (
                <button
                  className="arrow-button"
                  onClick={goToNext}
                  disabled={
                    currentSlide === displayedSlides.length - 1 ||
                    isPrebuildChoose
                  }
                  style={{
                    background: "none",
                    border: "none",
                    cursor:
                      currentSlide === displayedSlides.length - 1 ||
                      isPrebuildChoose
                        ? "not-allowed"
                        : "pointer",
                    opacity:
                      currentSlide === displayedSlides.length - 1 ||
                      isPrebuildChoose
                        ? 0.5
                        : 1,
                  }}
                >
                  <img src={arrow} alt="next arrow" />
                </button>
              )}

              {isFreeTrial && !fromPreviewStack ? (
                <>
                  <span>
                    Explore freely for the next <br /> 7 days.
                  </span>
                  <p>
                    Follow the structure, interact with the devices, and
                    experience the system before building your own path.
                  </p>
                </>
              ) : null}
            </div>

          </div>
          {isFreeTrial && !fromPreviewStack ? (
            <div className="stackMobileHelperText" aria-hidden="true">
              <p className="stackMobileHelperText__line1">
                You've been placed into a <span>guided starter stack</span>{" "}
                designed to introduce how learning works inside BMEssentia.
              </p>
              <p className="stackMobileHelperText__line2">
                Explore freely for the next <span>7 days.</span>
              </p>
              <p className="stackMobileHelperText__line3">
                Follow the structure, interact with the devices, and experience
                the system before building your own path.
              </p>
            </div>
          ) : null}

          {isPrebuildDefault && (
            <div className="stackPrebuildBelowSlider buildEditStackbutton buildEditStackbuttonBelow buildEditStackbuttonEndOnly">
              <button
                type="button"
                className="buildStackButton"
                onClick={handleBuildStackClick}
                disabled={isInstitutionalUserChoose && buildStackSaving}
              >
                {isInstitutionalUserChoose
                  ? buildStackSaving
                    ? "Saving…"
                    : "Select this stack"
                  : "Build stack"}
              </button>
              {!isInstitutionalUserChoose && canSkipStackOnboarding && (
                <button
                  type="button"
                  className="buildStackButton stackSkipButton"
                  onClick={handleSkipStackOnboarding}
                  disabled={skipStackSaving || buildStackSaving}
                >
                  {skipStackSaving ? "Leaving…" : "Skip for now"}
                </button>
              )}
              {isInstitutionalUserChoose && canSkipStackOnboarding && (
                <button
                  type="button"
                  className="buildStackButton stackSkipButton"
                  onClick={handleSkipStackOnboarding}
                  disabled={skipStackSaving || buildStackSaving}
                >
                  {skipStackSaving ? "Leaving…" : "Exit to dashboard"}
                </button>
              )}
            </div>
          )}
          {(isPrebuildChoose || isPrebuildEdit) && (
            <div className="stackPrebuildBelowSlider">
              <div className="buildEditStackbutton buildEditStackbuttonBelow">
                <div className="edit_stack_col_fixed">
                  <button
                    type="button"
                    className="buildStackButton edit_Stack_iron"
                    onClick={
                      isPrebuildChoose
                        ? handleEditStackClickWithDialog
                        : handleEditStackClick
                    }
                    disabled={
                      (editUsed && !fromPreviousStack) ||
                      (fromPreviousStack && previousStackModified)
                    }
                  >
                    Edit Stack
                  </button>
                  <div className="edit_Stack_Count">
                    <span>
                      {editUsed || (fromPreviousStack && previousStackModified)
                        ? 1
                        : 0}
                    </span>
                    /1
                  </div>
                </div>
                {isPrebuildChoose && (
                  <button
                    type="button"
                    className="buildStackButton"
                    onClick={handleBuildMyStackClick}
                    disabled={
                      buildStackSaving ||
                      !customStackSelections ||
                      isBuildBlockedByCounts
                    }
                  >
                    {buildStackSaving ? "Saving…" : "Build my stack"}
                  </button>
                )}
                {isPrebuildEdit && (
                  <button
                    type="button"
                    className="buildStackButton"
                    onClick={handleModifyStackClick}
                  >
                    modify your Stack
                  </button>
                )}
                {isPrebuildEdit && canSkipStackOnboarding && (
                  <button
                    type="button"
                    className="buildStackButton stackSkipButton"
                    onClick={handleSkipStackOnboarding}
                    disabled={skipStackSaving || buildStackSaving}
                  >
                    {skipStackSaving ? "Leaving…" : "Exit to dashboard"}
                  </button>
                )}
              </div>
              <div className="name_Stack_mained_row">
                <div className="name_your_Stack_text">
                  {isPrebuildChoose
                    ? "Name your Stack: "
                    : "Update your Stack Name: "}
                </div>
                <input
                  type="text"
                  className="name_your_Stack_input_field"
                  value={stackName}
                  onChange={(e) => setStackName(e.target.value)}
                  disabled={editUsed}
                  placeholder={editUsed ? "" : undefined}
                />
              </div>
              {isPrebuildChoose && buildStackSuccess && (
                <div className="chooseStackSuccessText">
                  Saved. This stack’s courses, expertise, devices, and
                  BMEssentials modules will appear first on their pages.
                </div>
              )}
            </div>
          )}

          {isFreeTrial && fromPreviewStack ? (
            <div className="stackPrebuildBelowSlider buildEditStackbutton buildEditStackbuttonBelow buildEditStackbuttonEndOnly">
              <button
                type="button"
                className="buildStackButton"
                onClick={handleBuildMyStackClick}
                disabled={
                  buildStackSaving || !customStackSelections || isBuildBlockedByCounts
                }
              >
                {buildStackSaving ? "Saving…" : "Build stack"}
              </button>
              <button
                type="button"
                className="buildStackButton stackSkipButton"
                onClick={handleSkipStackOnboarding}
                disabled={skipStackSaving || buildStackSaving}
              >
                {skipStackSaving ? "Leaving…" : "Skip for now"}
              </button>
            </div>
          ) : isFreeTrial ? (
            <div className="stackJourney">
              <button onClick={handleStartMyJourney} disabled={freeTrialSaving}>
                {freeTrialSaving ? "Saving…" : "Enter dashboard"}
              </button>
            </div>
          ) : (
            <div className="stackFootLine">
              {isPrebuilt && !isPrebuildChoose && !fromPreviousStack && (
                <>
                  <p>{activeSlide?.label || DEFAULT_STACK_LABEL}</p>
                </>
              )}
              {isPrebuildChoose && !fromPreviousStack && <></>}
              {fromPreviousStack && <></>}
            </div>
          )}

          {/* Uncomment if needed */}
          {/* {isPrebuilt && (
            <div className="customstackFooter">
              <div className="footImgbox">
                <img src={logo} alt="" />
                <p>{new Date().getFullYear()} BMEssentia L.L.C, All Rights Reserved.</p>
              </div>
              <p onClick={LearnNaviagte}>
                <span>Learn How the BMEssentia Stack System Works</span>
              </p>
            </div>
          )} */}
        </div>

        <style jsx>{`
          .placeholder-item {
            color: var(--secondColor) !important;
          }
          .placeholder-item::marker {
            color: var(--secondColor);
          }
        `}</style>
      </div>

      {/* Choose Stack Dialog — theme matches stack (dark + secondColor) */}
      {showChooseDialog &&
        (isPrebuildChoose ||
          fromPreviewStack ||
          fromFreeTrialContinue ||
          fromPreviousStack) && (
          <div
            className="chooseStackDialogOverlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                handleCloseChooseDialog();
              }
            }}
          >
            <div
              className="chooseStackDialog"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="chooseStackDialogHeader">
                <h2>
                  {dialogStep === "courses" &&
                    (fromPreviousStack
                      ? "Change 2 of 4 Master BME Courses (2 locked)"
                      : isYearlyCustomStackEdit
                        ? "Select Master BME Courses"
                        : "Select 4 Master BME Courses")}
                  {dialogStep === "expertise" &&
                    (fromPreviousStack
                      ? "Change 1 Expand Your Expertise Course"
                      : isYearlyCustomStackEdit
                        ? "Select Expand Your Expertise Courses"
                        : "Select 1 Expand Your Expertise Course")}
                  {dialogStep === "devices" &&
                    (fromPreviousStack
                      ? "Change 5 of 10 Devices (5 locked)"
                      : isYearlyCustomStackEdit
                        ? "Select Medical Devices"
                        : "Select 10 Medical Devices")}
                  {dialogStep === "bmessentials" &&
                    (fromPreviousStack
                      ? "Change 3 of 5 BMEssentials (2 locked)"
                      : isYearlyCustomStackEdit
                        ? "Select BMEssentials"
                        : "Select 5 BMEssentials")}
                  {dialogStep === "bmessence" &&
                    (isYearlyCustomStackEdit
                      ? "Select BMEssence"
                      : isFreeTrial
                        ? "Select 7 BMEssence Guides"
                        : "Select 13 BMEssence Guides")}
                </h2>
                <button
                  type="button"
                  className="chooseStackDialogClose"
                  onClick={handleCloseChooseDialog}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
              {![
                "courses",
              ].includes(dialogStep) &&
                !editDialogStep && (
                  <div className="chooseStackDialogNavRow">
                    <button
                      type="button"
                      className="chooseStackDialogBack"
                      onClick={() => {
                        const steps = [
                          "courses",
                          "expertise",
                          "devices",
                          "bmessentials",
                          "bmessence",
                        ];
                        const idx = steps.indexOf(dialogStep);
                        if (idx > 0) setDialogStep(steps[idx - 1]);
                      }}
                    >
                      ← Back
                    </button>
                  </div>
                )}
              <div className="chooseStackDialogBody">
                {dialogDataLoading ? (
                  <p className="chooseStackDialogLoading">Loading options…</p>
                ) : (
                  <>
                    {dialogStep === "courses" && (
                      <>
                        <input
                          type="text"
                          placeholder="Search courses..."
                          value={courseSearch}
                          onChange={(e) => setCourseSearch(e.target.value)}
                          className="chooseStackDialogInput"
                        />
                        <p className="chooseStackDialogCount">
                          Selected: {dialogCourses.length}
                          {isYearlyCustomStackEdit ? "" : "/4"}
                          {(fromFreeTrialContinue || fromPreviewStack) &&
                            !isYearlyCustomStackEdit &&
                            lockedCourses.length > 0 && (
                              <span className="chooseStackDialogLockedHint">
                                {" "}
                                (previous items cannot be removed — add more to
                                complete)
                              </span>
                            )}
                          {fromPreviousStack && (
                            <span className="chooseStackDialogLockedHint">
                              {" "}
                              (replace exactly {
                                PREV_STACK_CHANGEABLE.courses
                              }{" "}
                              of previous 4)
                            </span>
                          )}
                        </p>
                        <div className="chooseStackDialogList">
                          {dialogCoursesList
                            .filter((c) =>
                              c
                                .toLowerCase()
                                .includes(courseSearch.toLowerCase()),
                            )
                            .sort((a, b) => {
                              if (!fromPreviousStack) return 0;
                              const aSel = isItemInSelection(
                                a,
                                dialogCourses,
                                true,
                              );
                              const bSel = isItemInSelection(
                                b,
                                dialogCourses,
                                true,
                              );
                              return (aSel ? 0 : 1) - (bSel ? 0 : 1);
                            })
                            .map((course, idx) => {
                              const isLocked =
                                (fromFreeTrialContinue || fromPreviewStack) &&
                                lockedCourses.length > 0 &&
                                lockedCourses.some((l) =>
                                  titlesLooselyMatch(l, course),
                                );
                              const isSelected = isItemInSelection(
                                course,
                                dialogCourses,
                                true,
                              );
                              const replacementCount = fromPreviousStack
                                ? getReplacedCount(
                                    dialogCourses,
                                    previousBaseCourses,
                                  )
                                : 0;
                              const canAdd = isYearlyCustomStackEdit
                                ? true
                                : fromPreviousStack
                                  ? dialogCourses.length < 4 ||
                                    (!isSelected &&
                                      dialogCourses.length === 4 &&
                                      replacementCount <
                                        PREV_STACK_CHANGEABLE.courses)
                                  : dialogCourses.length < 4;
                              const canRemoveInPrevious = fromPreviousStack
                                ? dialogCourses.length > 4 ||
                                  (isItemInSelection(
                                    course,
                                    previousBaseCourses,
                                    true,
                                  ) &&
                                    4 - (dialogCourses.length - 1) >=
                                      4 - PREV_STACK_CHANGEABLE.courses)
                                : true;
                              return (
                                <div
                                  key={idx}
                                  className={`chooseStackDialogItem ${isSelected ? "selected" : ""} ${isLocked ? "chooseStackDialogItemLocked" : ""}`}
                                  onClick={() => {
                                    if (isSelected) {
                                      if (isLocked) return;
                                      if (
                                        fromPreviousStack &&
                                        !canRemoveInPrevious
                                      )
                                        return;
                                      setDialogCourses(
                                        removeItemFromSelection(
                                          course,
                                          dialogCourses,
                                          true,
                                        ),
                                      );
                                    } else if (canAdd) {
                                      setDialogCourses([
                                        ...dialogCourses,
                                        course,
                                      ]);
                                    }
                                  }}
                                >
                                  {course}
                                  {isLocked && " (locked)"}
                                </div>
                              );
                            })}
                        </div>
                        {editDialogStep === "courses" && (
                          <button
                            type="button"
                            className="buildStackButton chooseStackDialogDone"
                            onClick={completeChooseDialog}
                            disabled={
                              fromPreviousStack &&
                              (dialogCourses.length !== 4 ||
                                getReplacedCount(
                                  dialogCourses,
                                  previousBaseCourses,
                                ) !== PREV_STACK_CHANGEABLE.courses)
                            }
                          >
                            Done
                          </button>
                        )}
                      </>
                    )}
                    {dialogStep === "expertise" && (
                      <>
                        <p className="chooseStackDialogCount">
                          {fromPreviousStack
                            ? `Change 1: ${
                                dialogExpertise &&
                                normItem(dialogExpertise) !==
                                  normItem(previousBaseExpertise)
                                  ? "1"
                                  : "0"
                              }/${PREV_STACK_CHANGEABLE.expertise}`
                            : isYearlyCustomStackEdit
                              ? `Selected: ${dialogExpertiseSelected.length}`
                              : "Select one"}
                        </p>
                        <div className="chooseStackDialogList">
                          {dialogExpertiseList
                            .sort((a, b) => {
                              if (!fromPreviousStack) return 0;
                              const aSel =
                                dialogExpertise &&
                                normItem(dialogExpertise) === normItem(a);
                              const bSel =
                                dialogExpertise &&
                                normItem(dialogExpertise) === normItem(b);
                              return (aSel ? 0 : 1) - (bSel ? 0 : 1);
                            })
                            .map((exp, idx) => {
                              const isExpSelected = isYearlyCustomStackEdit
                                ? isItemInSelection(exp, dialogExpertiseSelected)
                                : dialogExpertise &&
                                  String(dialogExpertise).trim().toLowerCase() ===
                                    String(exp).trim().toLowerCase();
                              return (
                                <div
                                  key={idx}
                                  className={`chooseStackDialogItem ${isExpSelected ? "selected" : ""}`}
                                  onClick={() => {
                                    if (isYearlyCustomStackEdit) {
                                      if (isExpSelected) {
                                        const next = removeItemFromSelection(
                                          exp,
                                          dialogExpertiseSelected,
                                        );
                                        setDialogExpertiseSelected(next);
                                        setDialogExpertise(next[0] || "");
                                      } else {
                                        const next = [
                                          ...dialogExpertiseSelected,
                                          exp,
                                        ];
                                        setDialogExpertiseSelected(next);
                                        setDialogExpertise(exp);
                                      }
                                    } else {
                                      setDialogExpertise(exp);
                                    }
                                  }}
                                >
                                  {exp}
                                </div>
                              );
                            })}
                        </div>
                        {editDialogStep === "expertise" && (
                          <button
                            type="button"
                            className="buildStackButton chooseStackDialogDone"
                            onClick={completeChooseDialog}
                            disabled={
                              fromPreviousStack &&
                              (!dialogExpertise ||
                                normItem(dialogExpertise) ===
                                  normItem(previousBaseExpertise))
                            }
                          >
                            Done
                          </button>
                        )}
                      </>
                    )}
                    {dialogStep === "devices" && (
                      <>
                        <input
                          type="text"
                          placeholder="Search devices..."
                          value={deviceSearch}
                          onChange={(e) => setDeviceSearch(e.target.value)}
                          className="chooseStackDialogInput"
                        />
                        <p className="chooseStackDialogCount">
                          Selected: {dialogDevices.length}
                          {isYearlyCustomStackEdit ? "" : "/10"}
                          {(fromFreeTrialContinue || fromPreviewStack) &&
                            !isYearlyCustomStackEdit &&
                            lockedDevices.length > 0 && (
                              <span className="chooseStackDialogLockedHint">
                                {" "}
                                (previous items cannot be removed — add more to
                                complete)
                              </span>
                            )}
                          {fromPreviousStack && (
                            <span className="chooseStackDialogLockedHint">
                              {" "}
                              (replace exactly {
                                PREV_STACK_CHANGEABLE.devices
                              }{" "}
                              of previous 10)
                            </span>
                          )}
                        </p>
                        <div className="chooseStackDialogList">
                          {dialogDevicesList
                            .filter((d) =>
                              d
                                .toLowerCase()
                                .includes(deviceSearch.toLowerCase()),
                            )
                            .sort((a, b) => {
                              if (!fromPreviousStack) return 0;
                              const aSel = isItemInSelection(a, dialogDevices);
                              const bSel = isItemInSelection(b, dialogDevices);
                              return (aSel ? 0 : 1) - (bSel ? 0 : 1);
                            })
                            .map((device, idx) => {
                              const isLocked =
                                (fromFreeTrialContinue || fromPreviewStack) &&
                                lockedDevices.length > 0 &&
                                lockedDevices.some(
                                  (l) => normItem(l) === normItem(device),
                                );
                              const isSelected = isItemInSelection(
                                device,
                                dialogDevices,
                              );
                              const replacementCount = fromPreviousStack
                                ? getReplacedCount(
                                    dialogDevices,
                                    previousBaseDevices,
                                  )
                                : 0;
                              const canAdd = isYearlyCustomStackEdit
                                ? true
                                : fromPreviousStack
                                  ? dialogDevices.length < 10 ||
                                    (!isSelected &&
                                      dialogDevices.length === 10 &&
                                      replacementCount <
                                        PREV_STACK_CHANGEABLE.devices)
                                  : dialogDevices.length < 10;
                              const canRemoveInPrevious = fromPreviousStack
                                ? dialogDevices.length > 10 ||
                                  (isItemInSelection(
                                    device,
                                    previousBaseDevices,
                                  ) &&
                                    10 - (dialogDevices.length - 1) >=
                                      10 - PREV_STACK_CHANGEABLE.devices)
                                : true;
                              return (
                                <div
                                  key={idx}
                                  className={`chooseStackDialogItem ${isSelected ? "selected" : ""} ${isLocked ? "chooseStackDialogItemLocked" : ""}`}
                                  onClick={() => {
                                    if (isSelected) {
                                      if (isLocked) return;
                                      if (
                                        fromPreviousStack &&
                                        !canRemoveInPrevious
                                      )
                                        return;
                                      setDialogDevices(
                                        removeItemFromSelection(
                                          device,
                                          dialogDevices,
                                        ),
                                      );
                                    } else if (canAdd) {
                                      setDialogDevices([
                                        ...dialogDevices,
                                        device,
                                      ]);
                                    }
                                  }}
                                >
                                  {device}
                                  {isLocked && " (locked)"}
                                </div>
                              );
                            })}
                        </div>
                        {editDialogStep === "devices" && (
                          <button
                            type="button"
                            className="buildStackButton chooseStackDialogDone"
                            onClick={completeChooseDialog}
                            disabled={
                              fromPreviousStack &&
                              (dialogDevices.length !== 10 ||
                                getReplacedCount(
                                  dialogDevices,
                                  previousBaseDevices,
                                ) !== PREV_STACK_CHANGEABLE.devices)
                            }
                          >
                            Done
                          </button>
                        )}
                      </>
                    )}
                    {dialogStep === "bmessentials" && (
                      <>
                        <p className="chooseStackDialogCount">
                          Selected: {dialogBMEssentials.length}
                          {isYearlyCustomStackEdit ? "" : "/5"}
                          {(fromFreeTrialContinue || fromPreviewStack) &&
                            !isYearlyCustomStackEdit &&
                            lockedBMEssentials.length > 0 && (
                              <span className="chooseStackDialogLockedHint">
                                {" "}
                                (previous items cannot be removed — add more to
                                complete)
                              </span>
                            )}
                          {fromPreviousStack && (
                            <span className="chooseStackDialogLockedHint">
                              {" "}
                              (replace exactly{" "}
                              {PREV_STACK_CHANGEABLE.bmessentials} of previous
                              5)
                            </span>
                          )}
                        </p>
                        <div className="chooseStackDialogList">
                          {dialogBMEssentialsList
                            .sort((a, b) => {
                              if (!fromPreviousStack) return 0;
                              const aSel = isItemInSelection(
                                a,
                                dialogBMEssentials,
                              );
                              const bSel = isItemInSelection(
                                b,
                                dialogBMEssentials,
                              );
                              return (aSel ? 0 : 1) - (bSel ? 0 : 1);
                            })
                            .map((bm, idx) => {
                              const isLocked =
                                (fromFreeTrialContinue || fromPreviewStack) &&
                                lockedBMEssentials.length > 0 &&
                                lockedBMEssentials.some(
                                  (l) => normItem(l) === normItem(bm),
                                );
                              const isSelected = isItemInSelection(
                                bm,
                                dialogBMEssentials,
                              );
                              const replacementCount = fromPreviousStack
                                ? getReplacedCount(
                                    dialogBMEssentials,
                                    previousBaseBMEssentials,
                                  )
                                : 0;
                              const canAdd =
                                isYearlyCustomStackEdit
                                  ? true
                                  : fromPreviousStack
                                    ? dialogBMEssentials.length < 5 ||
                                      (!isSelected &&
                                        dialogBMEssentials.length === 5 &&
                                        replacementCount <
                                          PREV_STACK_CHANGEABLE.bmessentials)
                                    : dialogBMEssentials.length < 5;
                              const canRemoveInPrevious = fromPreviousStack
                                ? dialogBMEssentials.length > 5 ||
                                  (isItemInSelection(
                                    bm,
                                    previousBaseBMEssentials,
                                  ) &&
                                    5 - (dialogBMEssentials.length - 1) >=
                                      5 - PREV_STACK_CHANGEABLE.bmessentials)
                                : true;
                              return (
                                <div
                                  key={idx}
                                  className={`chooseStackDialogItem ${isSelected ? "selected" : ""} ${isLocked ? "chooseStackDialogItemLocked" : ""}`}
                                  onClick={() => {
                                    if (isSelected) {
                                      if (isLocked) return;
                                      if (
                                        fromPreviousStack &&
                                        !canRemoveInPrevious
                                      )
                                        return;
                                      setDialogBMEssentials(
                                        removeItemFromSelection(
                                          bm,
                                          dialogBMEssentials,
                                        ),
                                      );
                                    } else if (canAdd) {
                                      setDialogBMEssentials([
                                        ...dialogBMEssentials,
                                        bm,
                                      ]);
                                    }
                                  }}
                                >
                                  {bm}
                                  {isLocked && " (locked)"}
                                </div>
                              );
                            })}
                        </div>
                        {editDialogStep === "bmessentials" && (
                          <button
                            type="button"
                            className="buildStackButton chooseStackDialogDone"
                            onClick={completeChooseDialog}
                            disabled={
                              fromPreviousStack &&
                              (dialogBMEssentials.length !== 5 ||
                                getReplacedCount(
                                  dialogBMEssentials,
                                  previousBaseBMEssentials,
                                ) !== PREV_STACK_CHANGEABLE.bmessentials)
                            }
                          >
                            Done
                          </button>
                        )}
                      </>
                    )}
                    {dialogStep === "bmessence" && (
                      <>
                        <input
                          type="text"
                          placeholder="Search BMEssence..."
                          value={bmessenceSearch}
                          onChange={(e) =>
                            setBmessenceSearch(e.target.value)
                          }
                          className="chooseStackDialogInput"
                        />
                        <p className="chooseStackDialogCount">
                          Selected: {dialogBmessence.length}
                          {isYearlyCustomStackEdit ? "" : "/13"}
                        </p>
                        <div className="chooseStackDialogList">
                          {dialogBmessenceList
                            .filter(
                              (x) =>
                                x &&
                                String(x)
                                  .toLowerCase()
                                  .includes(bmessenceSearch.toLowerCase()),
                            )
                            .sort((a, b) => {
                              if (!isYearlyCustomStackEdit) return 0;
                              const aSel = isItemInSelection(a, dialogBmessence);
                              const bSel = isItemInSelection(b, dialogBmessence);
                              return (aSel ? 0 : 1) - (bSel ? 0 : 1);
                            })
                            .map((be, idx) => {
                              const isSelected = isItemInSelection(
                                be,
                                dialogBmessence,
                              );
                              const canAdd = isYearlyCustomStackEdit
                                ? true
                                : dialogBmessence.length < 13;
                              const display = getBmessenceDisplay(be);
                              const titleText =
                                getSelectionLabel(be) || display?.title || "";
                              const overviewHtml = display?.overviewHtml || "";
                              const hasOverview =
                                stripHtml(overviewHtml).length > 0;
                              return (
                                <div
                                  key={idx}
                                  className={`chooseStackDialogItem ${isSelected ? "selected" : ""}`}
                                  onClick={() => {
                                    if (isSelected) {
                                      setDialogBmessence(
                                        removeItemFromSelection(
                                          be,
                                          dialogBmessence,
                                        ),
                                      );
                                    } else if (canAdd) {
                                      setDialogBmessence([
                                        ...dialogBmessence,
                                        be,
                                      ]);
                                    }
                                  }}
                                >
                                  {titleText ? (
                                    <span className="stackBmessenceEntryTitle">
                                      {titleText}
                                    </span>
                                  ) : null}
                                  {hasOverview ? (
                                    <div
                                      className="stackBmessenceEntryOverview"
                                      dangerouslySetInnerHTML={{
                                        __html: overviewHtml,
                                      }}
                                    />
                                  ) : null}
                                </div>
                              );
                            })}
                        </div>
                        {(editDialogStep === "bmessence" || !editDialogStep) && (
                          <button
                            type="button"
                            className="buildStackButton chooseStackDialogDone"
                            onClick={completeChooseDialog}
                            disabled={
                              !isYearlyCustomStackEdit &&
                              !editDialogStep &&
                              dialogBmessence.length !== 13
                            }
                          >
                            Done
                          </button>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
    </>
  );
}
