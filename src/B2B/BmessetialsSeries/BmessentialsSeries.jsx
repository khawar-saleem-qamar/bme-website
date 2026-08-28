import React, {
  useState,
  useLayoutEffect,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  collection,
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
} from "firebase/firestore";
import { firestore, auth } from "../../firebase";
import "./series.css";
import "../../Components/StackChooseModal/stackChooseModal.css";
import DraggableStackChooseModal from "../../Components/StackChooseModal/DraggableStackChooseModal";
import "../../Components/deviceLibrarySection/devicePresentation/devicePresentation.css";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { useHorizontalFilterBar } from "../../hooks/useHorizontalFilterBar";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import "../../Pages/Home/home.css";
import "../../Components/home/HeadCompHome/homeHead.css";
import { useUserPrebuildStack } from "../../hooks/useUserPrebuildStack";
import { useFreeTrialStackConfig } from "../../hooks/useFreeTrialStackConfig";
import { useApprovedInstitutional } from "../../hooks/useApprovedInstitutional";
import { useInstitutionalAccessOption } from "../../hooks/useInstitutionalAccessOption";
import { useBulkUserAccess } from "../../hooks/useBulkUserAccess";
import { useSeatStudentContentLock } from "../../hooks/useSeatStudentContentLock";
import { useTutorEnrolledSubjects } from "../../hooks/useTutorEnrolledSubjects";
import { prioritizeBulkBmessentials, resolveContentSubscriptionStatus } from "../../utils/bulkAccessUtils";
import { shouldBlockContentOpenForTrialUpsell } from "../../utils/freeTrialUpsell";
import {
  FREE_TRIAL_ACCESSIBLE_BMESSENTIALS,
  FREE_TRIAL_BMESSENTIAL_MODULE_IDS,
  isFreeTrialBmessentialTitle,
  isFreeTrialBmessentialModule,
  isModuleInFreeTrialAccess,
  freeTrialItemMatchesModule,
  titlesLooselyMatch,
} from "../../utils/freeTrialContent";
import { getTasteEntryPath } from "../../utils/tasteSystem";
import {
  exitStackOnboarding,
  getStackChooseNavigateOpts,
  isSacredStackOnboardingPlan,
  loadStackChooseSelections,
  saveStackChooseSelections,
  setStackChooseWizardStep,
} from "../../utils/stackOnboarding";
import { openLockedItemUpsellIfNeeded } from "../../utils/lockedItemUpsell";

import video from "../../B2B/assets/video.png";
import big2 from "../../B2B/assets/big.png";
import logo from "../../assets/vite.svg";
import CourseNotebook from "../../customComponents/draggableNotebook/draggableNotebook";
import { FaHeart } from "react-icons/fa";
import { MdForward10, MdReplay10 } from "react-icons/md";
import toast, { Toaster } from "react-hot-toast";
import { getPdfPageCountFromUrl } from "../../utils/getPdfPageCountFromUrl";
import { ensurePdfWorker } from "../../utils/pdfWorker";
import { Document, Page } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import pin from "../../assets/pin.webp";
import BlurUpImage from "../../customComponents/BlurUpImage/BlurUpImage";
import {
  CATALOG_PAGE_SIZE,
  useCatalogVisibleWindow,
} from "../../utils/catalogInfiniteScroll";
import "../../utils/catalogInfiniteScroll.css";

ensurePdfWorker();

const DESIGN_WIDTH = 1500;

// Module Tabs Data
const MODULE_TABS = [
  { id: 1, text: "what is this module about" },
  { id: 2, text: "Skills you'll gain from this module" },
];

function moduleHasPdf(mod) {
  return Boolean(mod?.pdfUrl || mod?.pdf?.pdfUrl);
}

function getModulePdfUrl(mod) {
  if (!mod) return "";
  return mod.pdfUrl || mod.pdf?.pdfUrl || "";
}

const BmessentialsSeries = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = searchParams.get("tab");
  const moduleId = searchParams.get("moduleId");
  const fromStackChoose = searchParams.get("from") === "stack-choose";
  const stackIdFromUrl = searchParams.get("stackId");
  const videoRef = useRef(null);
  const progressVideoRef = useRef(null);
  const progressContainerRef = useRef(null);
  const progressBarRef = useRef(null);
  const isScrubbingRef = useRef(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [selectedStackBmessentials, setSelectedStackBmessentials] = useState(
    [],
  );

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Firebase data
  const [filters, setFilters] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilterId, setSelectedFilterId] = useState(null);
  const filterBarRef = useHorizontalFilterBar([loading, filters.length]);

  // State for active module tab
  const [activeModuleTab, setActiveModuleTab] = useState(1);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isProgressVideoPlaying, setIsProgressVideoPlaying] = useState(false);
  const [isDetailedVideoPlaying, setIsDetailedVideoPlaying] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [savedStartTime, setSavedStartTime] = useState(null);
  const progressSaveTimeoutRef = useRef(null);
  const seekControlsTimeoutRef = useRef(null);
  const progressPercentRef = useRef(0);
  progressPercentRef.current = progressPercent;
  const [showSeekControls, setShowSeekControls] = useState(false);
  const [isProgressVideoLoading, setIsProgressVideoLoading] = useState(false);

  const [pdfCurrentPage, setPdfCurrentPage] = useState(0);
  const [selectedPdfModule, setSelectedPdfModule] = useState(null);
  const [pdfNumPages, setPdfNumPages] = useState(null);
  const [pdfDocLoaded, setPdfDocLoaded] = useState(false);
  const [pdfBaseWidth, setPdfBaseWidth] = useState(0);
  const pdfProgressLoadDoneRef = useRef(false);
  const pdfScrollRef = useRef(null);
  const pdfPageRefs = useRef([]);

  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState("");
  const [pdfScale, setPdfScale] = useState(1.0);
  const [isSavedBmessential, setIsSavedBmessential] = useState(false);
  /** Module ids in `users/{uid}.saved_bmessentials` — same source as userDashboard "Saved BMEssentials" */
  const [savedBmessentialIds, setSavedBmessentialIds] = useState([]);

  const userId =
    typeof window !== "undefined" ? localStorage.getItem("uid") : null;
  const { stackData, subscriptionPlan, isCustomStack } = useUserPrebuildStack();
  useFreeTrialStackConfig();
  const isYearlyStackChoose = fromStackChoose && subscriptionPlan === "yearly";
  const { isApprovedInstitutional } = useApprovedInstitutional();
  const { isInstitutionalUser, accessOption } = useInstitutionalAccessOption();
  const { checkBmessentialAccess, hasLimitedAccess, bulkAccessConfig } =
    useBulkUserAccess();
  const {
    applySeatCatalogItemLock,
    isBmessentialsAllowed,
  } = useSeatStudentContentLock();
  const { isTutorSubjectByName, isTutorSubjectById } = useTutorEnrolledSubjects();
  const effectiveSubscriptionStatus = applySeatCatalogItemLock
    ? "none"
    : isApprovedInstitutional
      ? "active"
      : subscriptionStatus;

  // Stack-based lock: institutional = prebuild/scratch only; individual = any stack except yearly custom (yearly custom = arrange only, no lock).
  const useStackBasedLock =
    stackData &&
    (stackData.module ||
      (stackData.bmessentials && stackData.bmessentials.length > 0)) &&
    (isInstitutionalUser
      ? accessOption !== "full_platform" &&
        accessOption !== "device_focused" &&
        accessOption !== "course_focused" &&
        accessOption !== "bmessentials_focused"
      : subscriptionPlan !== "yearly" || !isCustomStack);

  const isModuleInStack = (mod) => {
    if (!stackData || !mod) return false;
    const id = (mod.id || "").toString().trim();
    const title = (mod.title || "").trim();
    if (stackData.module) {
      const m = (stackData.module || "").toString().trim();
      if (id === m || title === m || titlesLooselyMatch(title, m)) return true;
    }
    const list = stackData.bmessentials || [];
    return list.some((x) => freeTrialItemMatchesModule(x, mod));
  };

  const isModuleUnlocked = (mod) =>
    isModuleInStack(mod) ||
    isTutorSubjectByName(mod?.title) ||
    isTutorSubjectById(mod?.id);

  // Stack-choose: init from persisted progress
  useEffect(() => {
    if (!fromStackChoose) return;
    try {
      const parsed = loadStackChooseSelections();
      if (parsed && Array.isArray(parsed.bmessentials))
        setSelectedStackBmessentials(
          isYearlyStackChoose
            ? parsed.bmessentials
            : parsed.bmessentials.slice(0, 5),
        );
      setStackChooseWizardStep("bmessentials", stackIdFromUrl);
    } catch (_) {}
  }, [fromStackChoose, isYearlyStackChoose, stackIdFromUrl]);

  // Stack-choose: Continue from BMEssentials (5/5 or yearly: any number) → save and go to BMEssence
  const handleStackChooseBMEssentialsContinue = () => {
    if (!fromStackChoose) return;
    if (!isYearlyStackChoose && selectedStackBmessentials.length !== 5) return;
    try {
      const existing = loadStackChooseSelections();
      const payload = existing
        ? {
            ...existing,
            bmessentials: selectedStackBmessentials,
            ...(stackIdFromUrl ? { stackId: stackIdFromUrl } : {}),
          }
        : {
            courses: [],
            expertise: "",
            devices: [],
            bmessentials: selectedStackBmessentials,
            bmessence: [],
            ...(stackIdFromUrl ? { stackId: stackIdFromUrl } : {}),
          };
      saveStackChooseSelections(payload);
      setStackChooseWizardStep("bmessence", stackIdFromUrl);
    } catch (_) {}
    navigate(
      stackIdFromUrl
        ? `/bmessence-series?from=stack-choose&stackId=${stackIdFromUrl}`
        : "/bmessence-series?from=stack-choose",
      getStackChooseNavigateOpts(subscriptionPlan),
    );
  };

  // Same `saved_bmessentials` field as userDashboard "Saved BMEssentials" — blue border on grid cards
  useEffect(() => {
    if (!userId) {
      setSavedBmessentialIds([]);
      return;
    }
    const userDocRef = doc(firestore, "users", userId);
    const unsub = onSnapshot(
      userDocRef,
      (snap) => {
        if (!snap.exists()) {
          setSavedBmessentialIds([]);
          return;
        }
        const raw = snap.data().saved_bmessentials || [];
        setSavedBmessentialIds(
          Array.isArray(raw)
            ? raw.map((id) => (id != null ? String(id) : "")).filter(Boolean)
            : [],
        );
      },
      (err) => {
        console.error("Error listening for saved BMEssentials:", err);
      },
    );
    return () => unsub();
  }, [userId]);

  const isSavedBmessentialInUserDoc = (mod) => {
    const id = mod?.id;
    if (id == null) return false;
    return savedBmessentialIds.includes(String(id));
  };

  const pdfModules = modules.filter((m) => m.type === "pdf" || m.pdf);

  const selectedModule =
    moduleId != null ? modules.find((m) => m.id === moduleId) : modules[0];
  const filteredModules =
    selectedFilterId == null
      ? modules
      : modules.filter((m) => m.tagIds && m.tagIds.includes(selectedFilterId));
  const displayModulesBase = filteredModules.filter(
    (mod) => mod && mod.id && (mod.title || mod.thumbnailUrl),
  );
  const shouldPrioritizeStackModules =
    !fromStackChoose &&
    (isApprovedInstitutional || effectiveSubscriptionStatus === "active") &&
    !!stackData;

  const getBmessentialsStackIndex = (mod) => {
    if (!stackData || !mod) return Number.MAX_SAFE_INTEGER;
    const id = (mod.id || "").toString().trim();
    const title = (mod.title || "").toString().trim();
    const moduleRef = (stackData.module || "").toString().trim();
    if (moduleRef && (moduleRef === id || moduleRef === title)) return 0;
    const list = Array.isArray(stackData.bmessentials) ? stackData.bmessentials : [];
    const idx = list.findIndex((x) => {
      const s = (x || "").toString().trim();
      return s === id || s === title;
    });
    return idx === -1 ? Number.MAX_SAFE_INTEGER : idx + 1;
  };

  const displayModules = useMemo(() => {
    let result = displayModulesBase;
    if (useStackBasedLock || shouldPrioritizeStackModules) {
      const inStack = displayModulesBase.filter((m) => isModuleInStack(m));
      const notInStack = displayModulesBase.filter((m) => !isModuleInStack(m));
      inStack.sort(
        (a, b) => getBmessentialsStackIndex(a) - getBmessentialsStackIndex(b),
      );
      result = [...inStack, ...notInStack];
    }
    if (isFreeTrialActive) {
      const open = result.filter((m) => isFreeTrialBmessentialModule(m));
      const rest = result.filter((m) => !isFreeTrialBmessentialModule(m));
      // Keep free-trial allowlist / fingerprint order
      open.sort((a, b) => {
        const ai = FREE_TRIAL_ACCESSIBLE_BMESSENTIALS.findIndex((t) =>
          freeTrialItemMatchesModule(t, a),
        );
        const bi = FREE_TRIAL_ACCESSIBLE_BMESSENTIALS.findIndex((t) =>
          freeTrialItemMatchesModule(t, b),
        );
        const aId = FREE_TRIAL_BMESSENTIAL_MODULE_IDS.indexOf(String(a?.id || ""));
        const bId = FREE_TRIAL_BMESSENTIAL_MODULE_IDS.indexOf(String(b?.id || ""));
        const aOrd = ai >= 0 ? ai : aId >= 0 ? aId : 999;
        const bOrd = bi >= 0 ? bi : bId >= 0 ? bId : 999;
        return aOrd - bOrd;
      });
      result = [...open, ...rest];
    }
    if (hasLimitedAccess) {
      result = prioritizeBulkBmessentials(result, bulkAccessConfig);
    }
    return result;
  }, [
    displayModulesBase,
    useStackBasedLock,
    shouldPrioritizeStackModules,
    stackData?.module,
    stackData?.bmessentials,
    hasLimitedAccess,
    bulkAccessConfig,
    isFreeTrialActive,
  ]);

  const {
    visibleCount: catalogVisibleCount,
    hasMoreVisible: catalogHasMore,
    sentinelRef: catalogSentinelRef,
  } = useCatalogVisibleWindow({
    itemCount: displayModules.length,
    pageSize: CATALOG_PAGE_SIZE,
    resetKey: String(selectedFilterId ?? "all"),
    enabled: !loading,
  });

  useEffect(() => {
    let doneFilters = false;
    let doneModules = false;
    const maybeDone = () => {
      if (doneFilters && doneModules) setLoading(false);
    };
    const unsubFilters = onSnapshot(
      collection(firestore, "bmessentials_filters"),
      (snap) => {
        doneFilters = true;
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        list.sort((a, b) => (a.position ?? 9999) - (b.position ?? 9999));
        setFilters(list);
        maybeDone();
      },
      (err) => {
        doneFilters = true;
        console.error("Error fetching bmessentials_filters:", err);
        maybeDone();
      },
    );
    const unsubModules = onSnapshot(
      collection(firestore, "bmessential_module"),
      (snap) => {
        doneModules = true;
        const raw = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const normalized = raw.map((m) => {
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
              // Optional captions for accessibility (WebVTT / track URLs)
              subtitleUrl:
                video.subtitleUrl ||
                video.captionsUrl ||
                video.vttUrl ||
                video.subtitle ||
                "",
              subtitleTracks:
                video.subtitleTracks || video.captions || video.tracks || [],
              pdf: m.pdf || null,
            };
          }
          if (m.type === "video") {
            return {
              ...m,
              subtitleUrl:
                m.subtitleUrl ||
                m.captionsUrl ||
                m.vttUrl ||
                m.subtitle ||
                "",
              subtitleTracks:
                m.subtitleTracks || m.captions || m.tracks || [],
              pdf: null,
            };
          }
          if (m.type === "pdf") {
            return {
              ...m,
              pdf: m.pdf || {
                pdfUrl: m.pdfUrl,
                pageCount: m.pageCount,
                fileName: m.fileName,
              },
            };
          }
          return m;
        });
        setModules(
          normalized.filter(
            (m) =>
              m &&
              m.id &&
              (m.title ||
                m.thumbnailUrl ||
                m.videoUrl ||
                m.type === "pdf" ||
                m.pdf),
          ),
        );
        maybeDone();
      },
      (err) => {
        doneModules = true;
        console.error("Error fetching bmessential_module:", err);
        maybeDone();
      },
    );
    return () => {
      unsubFilters();
      unsubModules();
    };
  }, []);

  // Fetch subscription status (same condition as courseSectionCards / deviceLibraryCards for lock overlay)
  useEffect(() => {
    const fetchSubscription = async () => {
      if (!userId) {
        setSubscriptionStatus("none");
        setIsFreeTrialActive(false);
        return;
      }
      try {
        const userDocRef = doc(firestore, "users", userId);
        const userDoc = await getDoc(userDocRef);
        if (!userDoc.exists()) {
          setSubscriptionStatus("none");
          setIsFreeTrialActive(false);
          return;
        }
        const userData = userDoc.data();
        const subscription = userData.subscriptionPlan;
        const freeTrialExpired = userData.freeTrialExpired || false;
        const status = resolveContentSubscriptionStatus(
          subscription,
          freeTrialExpired,
        );
        setSubscriptionStatus(status);
        setIsFreeTrialActive(status === "free_trial");
      } catch (err) {
        console.error("Error fetching subscription:", err);
        setSubscriptionStatus("none");
        setIsFreeTrialActive(false);
      }
    };
    fetchSubscription();
  }, [userId]);

  const saveProgressToFirebase = async (uid, modId, currentTime, percent) => {
    if (!uid || !modId) return;
    try {
      // Same doc ID per user+module: if document already exists, use it; no new document ID
      const docId = `${uid}_${modId}`;
      const docRef = doc(firestore, "bmessentials_video_progress", docId);
      // Always write to same ref: if doc already exists we update it; else create with this id (no new id)
      await setDoc(
        docRef,
        {
          userId: uid,
          moduleId: modId,
          currentTime: Math.max(0, currentTime),
          progressPercent: Math.min(100, Math.max(0, percent)),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      console.error("Error saving video progress:", err);
    }
  };

  const savePdfProgressToFirebase = async (
    uid,
    modId,
    lastReadPageIndex,
    pageCount,
  ) => {
    if (!uid || !modId || lastReadPageIndex == null) return;
    const totalPages =
      typeof pageCount === "number" && pageCount >= 1 ? pageCount : 0;
    if (totalPages < 1) return;
    try {
      const docId = `${uid}_${modId}`;
      const docRef = doc(firestore, "bmessentials_pdf_progress", docId);
      const lastPage = Math.max(0, lastReadPageIndex);
      const completed = totalPages > 0 && lastPage >= totalPages - 1;
      await setDoc(
        docRef,
        {
          userId: uid,
          moduleId: modId,
          lastReadPageIndex: lastPage,
          completed: completed,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      console.error("Error saving PDF progress:", err);
    }
  };

  useEffect(() => {
    if (tab !== "progress" || !moduleId) return;
    const user = auth.currentUser;
    if (!user) return;
    const mod = modules.find((m) => m.id === moduleId);
    if (!mod?.videoDuration) return;
    let cancelled = false;
    (async () => {
      try {
        // Same doc ID: if document already exists, use it (no new document ID)
        const docId = `${user.uid}_${moduleId}`;
        const docRef = doc(firestore, "bmessentials_video_progress", docId);
        const snap = await getDoc(docRef);
        if (cancelled) return;
        if (snap.exists()) {
          const d = snap.data();
          const pct = d.progressPercent ?? 0;
          if (pct >= 100) {
            setProgressPercent(100);
            setSavedStartTime(mod.videoDuration ?? 0);
          } else {
            const t = d.currentTime ?? 0;
            setSavedStartTime(t);
            setProgressPercent((t / (mod.videoDuration || 1)) * 100);
          }
        }
      } catch (err) {
        if (!cancelled) console.error("Error loading video progress:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, moduleId, modules]);

  useEffect(() => {
    if (savedStartTime == null || tab !== "progress") return;
    const v = progressVideoRef.current;
    const mod = selectedModule || modules[0];
    if (!v || !mod?.videoDuration) return;
    if (v.readyState >= 2) {
      v.currentTime = savedStartTime;
      setProgressPercent((savedStartTime / mod.videoDuration) * 100);
      setSavedStartTime(null);
    }
  }, [savedStartTime, tab, selectedModule, modules]);

  useEffect(() => {
    if (tab !== "progress") return;
    return () => {
      const user = auth.currentUser;
      const modId = searchParams.get("moduleId");
      const v = progressVideoRef.current;
      if (!user?.uid || !modId) return;
      if (progressSaveTimeoutRef.current)
        clearTimeout(progressSaveTimeoutRef.current);
      if (progressPercentRef.current >= 100 && v?.duration) {
        saveProgressToFirebase(user.uid, modId, v.duration, 100);
        return;
      }
      if (v && !isNaN(v.currentTime)) {
        const pct = v.duration ? (v.currentTime / v.duration) * 100 : 0;
        saveProgressToFirebase(
          user.uid,
          modId,
          v.currentTime,
          Math.min(100, pct),
        );
      }
    };
  }, [tab, searchParams]);

  useEffect(() => {
    if (tab !== "pdf") return;

    let nextModule = null;
    if (moduleId && modules.length > 0) {
      const match = modules.find((m) => m.id === moduleId);
      if (match && moduleHasPdf(match)) {
        nextModule = match;
      }
    }
    if (!nextModule && pdfModules.length > 0) {
      nextModule = pdfModules[0];
    }

    setSelectedPdfModule(nextModule);
    if (!nextModule) {
      setPdfCurrentPage(0);
    }
  }, [tab, pdfModules, modules, moduleId]);

  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule) return;
    setPdfNumPages(null);
    setPdfDocLoaded(false);
    pdfPageRefs.current = [];
  }, [tab, selectedPdfModule?.id]);

  const onPdfDocumentLoadSuccess = useCallback(({ numPages: n }) => {
    setPdfNumPages(n);
    setPdfDocLoaded(true);
  }, []);

  const onPdfDocumentLoadError = useCallback((err) => {
    console.error("BMEssentials PDF load error:", err);
    setPdfDocLoaded(false);
    setPdfNumPages(null);
  }, []);

  useLayoutEffect(() => {
    if (tab !== "pdf") return;
    const node = pdfScrollRef.current;
    if (!node) return;
    const measure = () => {
      const w = node.clientWidth;
      if (w > 0) setPdfBaseWidth(w);
    };
    measure();
    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(node);
    }
    window.addEventListener("resize", measure);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [tab, selectedPdfModule?.id, pdfDocLoaded]);

  /* Load PDF read progress from Firebase and resume at saved page */
  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule) return;
    pdfProgressLoadDoneRef.current = false;
    const user = auth.currentUser;
    if (!user?.uid) {
      setPdfCurrentPage(0);
      pdfProgressLoadDoneRef.current = true;
      return;
    }
    let cancelled = false;
    const modulePageCount =
      selectedPdfModule?.pageCount ?? selectedPdfModule?.pdf?.pageCount ?? 0;
    (async () => {
      try {
        const docId = `${user.uid}_${selectedPdfModule.id}`;
        const docRef = doc(firestore, "bmessentials_pdf_progress", docId);
        const snap = await getDoc(docRef);
        if (cancelled) return;
        const maxPage = modulePageCount >= 1 ? modulePageCount - 1 : 999;
        if (snap.exists()) {
          const d = snap.data();
          const lastRead = d.lastReadPageIndex ?? -1;
          const restored = Math.min(Math.max(0, lastRead), maxPage);
          setPdfCurrentPage(restored);
        } else {
          setPdfCurrentPage(0);
        }
      } catch (err) {
        if (!cancelled) console.error("Error loading PDF progress:", err);
        setPdfCurrentPage(0);
      } finally {
        if (!cancelled) pdfProgressLoadDoneRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, selectedPdfModule?.id]);

  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule) return;
    const pdfUrl = getModulePdfUrl(selectedPdfModule);
    const fromModule =
      selectedPdfModule?.pageCount ?? selectedPdfModule?.pdf?.pageCount ?? 0;
    if (fromModule >= 1) {
      setPdfNumPages(fromModule);
      return;
    }
    if (!pdfUrl) return;
    let cancelled = false;
    (async () => {
      const n = await getPdfPageCountFromUrl(pdfUrl);
      if (!cancelled && n != null) setPdfNumPages(n);
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, selectedPdfModule?.id]);

  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule || !pdfNumPages) return;
    setPdfCurrentPage((p) => Math.min(p, pdfNumPages - 1));
  }, [tab, selectedPdfModule?.id, pdfNumPages]);

  /* Save PDF read progress when user changes page (scroll) */
  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule) return;
    if (!pdfProgressLoadDoneRef.current) return;
    const user = auth.currentUser;
    if (!user?.uid) return;
    const pageCount =
      selectedPdfModule?.pageCount ??
      selectedPdfModule?.pdf?.pageCount ??
      pdfNumPages ??
      0;
    savePdfProgressToFirebase(
      user.uid,
      selectedPdfModule.id,
      pdfCurrentPage,
      pageCount,
    );
  }, [
    tab,
    selectedPdfModule?.id,
    selectedPdfModule?.pageCount,
    pdfCurrentPage,
    pdfNumPages,
  ]);

  // Check if current BMEssential module is saved (when on progress tab with moduleId)
  useEffect(() => {
    if (tab !== "progress" || !moduleId || !userId) {
      setIsSavedBmessential(false);
      return;
    }
    const checkSaved = async () => {
      try {
        const userDocRef = doc(firestore, "users", userId);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          const saved = userSnap.data().saved_bmessentials || [];
          setIsSavedBmessential(saved.includes(moduleId));
        }
      } catch (err) {
        console.error("Error checking saved BMEssential:", err);
      }
    };
    checkSaved();
  }, [tab, moduleId, userId]);

  /* Ensure scrollbar shows only when content overflows (not when content is less) */
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add("bmessentials-series-page");
    if (tab === "pdf") html.classList.add("bmessentials-pdf-tab");
    return () => {
      html.classList.remove("bmessentials-series-page", "bmessentials-pdf-tab");
    };
  }, [tab]);

  useLayoutEffect(() => {
    const updateScale = () => {
      // Keep scale-based sizing for larger screens only.
      // Mobile (<=600px) uses explicit CSS media queries instead.
      if (window.innerWidth <= 600) {
        document.documentElement.style.removeProperty("--scale");
        return;
      }
      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty("--scale", String(scaleFactor));
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  const isModuleAccessible = (mod) => {
    if (applySeatCatalogItemLock) {
      return isBmessentialsAllowed(mod?.id, mod?.title) === true;
    }
    let accessible;
    if (
      (isInstitutionalUser &&
        (accessOption === "device_focused" || accessOption === "course_focused"))
    ) {
      accessible = false;
    } else if (
      isFreeTrialActive ||
      effectiveSubscriptionStatus === "free_trial" ||
      subscriptionPlan === "free_trial"
    ) {
      const stackList = [
        ...(Array.isArray(stackData?.bmessentials)
          ? stackData.bmessentials
          : []),
        stackData?.module,
      ].filter(Boolean);
      accessible =
        isFreeTrialBmessentialModule(mod) ||
        isModuleInFreeTrialAccess(
          mod,
          stackList,
          FREE_TRIAL_ACCESSIBLE_BMESSENTIALS,
        ) ||
        isModuleUnlocked(mod);
    } else if (useStackBasedLock) {
      accessible = isModuleUnlocked(mod);
    } else if (
      isApprovedInstitutional ||
      effectiveSubscriptionStatus === "active"
    ) {
      accessible = true;
    } else {
      accessible = false;
    }
    return checkBmessentialAccess(accessible, mod);
  };
  const showLockOnCardBase =
    subscriptionStatus != null &&
    !isApprovedInstitutional &&
    effectiveSubscriptionStatus !== "active" &&
    (isFreeTrialActive || effectiveSubscriptionStatus === "none");
  const showLockOnCard = (mod) => {
    if (!userId) return true;
    if (applySeatCatalogItemLock) return !isModuleAccessible(mod);
    if (
      isInstitutionalUser &&
      (accessOption === "device_focused" || accessOption === "course_focused")
    ) {
      return true;
    }
    // Free trial: lock UI must match allowlist/stack access (not blanket-lock)
    if (
      isFreeTrialActive ||
      effectiveSubscriptionStatus === "free_trial" ||
      subscriptionPlan === "free_trial"
    ) {
      return !isModuleAccessible(mod);
    }
    if (useStackBasedLock) return !isModuleUnlocked(mod);
    if (hasLimitedAccess) return !isModuleAccessible(mod);
    return showLockOnCardBase;
  };
  const canShowYearlyFocusBadge =
    !fromStackChoose &&
    subscriptionPlan === "yearly" &&
    effectiveSubscriptionStatus === "active" &&
    !useStackBasedLock;

  const markBmessentialsActive = async (modId) => {
    if (!userId || !modId) return;
    try {
      const userDocRef = doc(firestore, "users", userId);
      await updateDoc(userDocRef, {
        active_bmessentials: arrayUnion(modId),
      });
    } catch (err) {
      console.error("Error marking BMEssentials active:", err);
    }
  };

  // Navigation handlers
  const handleCardClick = (mod) => {
    if (fromStackChoose) {
      const title = (mod?.title || "").trim();
      if (!title) return;
      setSelectedStackBmessentials((prev) => {
        if (prev.includes(title)) return prev.filter((t) => t !== title);
        if (!isYearlyStackChoose && prev.length >= 5) return prev;
        return [...prev, title];
      });
      return;
    }
    if (!userId) {
      navigate(getTasteEntryPath() || "/taste");
      return;
    }
    if (
      !isInstitutionalUser &&
      shouldBlockContentOpenForTrialUpsell() &&
      effectiveSubscriptionStatus !== "active" &&
      effectiveSubscriptionStatus !== "free_trial"
    ) {
      navigate("/bme-preview");
      return;
    }
    // Seat login clears localStorage "institute"; do not send institutional seats to preview.
    if (
      !isInstitutionalUser &&
      !localStorage.getItem("institute") &&
      !isApprovedInstitutional &&
      effectiveSubscriptionStatus === "none"
    ) {
      navigate("/bme-preview");
      return;
    }
    if (showLockOnCard(mod)) {
      if (
        openLockedItemUpsellIfNeeded({
          isFreeTrialActive,
          subscriptionPlan,
          isInstitutionalUser,
        })
      ) {
        return;
      }
      setDialogType(
        isInstitutionalUser &&
          (accessOption === "device_focused" ||
            accessOption === "course_focused")
          ? "stackLocked"
          : useStackBasedLock
            ? "stackLocked"
            : "paidCourse",
      );
      setShowDialog(true);
      return;
    }
    markBmessentialsActive(mod.id);
    navigate(`/bmessentials-series?tab=series_detailed&moduleId=${mod.id}`);
  };

  const handleVideoClick = () => {
    const id = moduleId || selectedModule?.id;
    if (id) {
      markBmessentialsActive(id);
      navigate(`/bmessentials-series?tab=progress&moduleId=${id}`);
    }
    else navigate("/bmessentials-series?tab=progress");
  };

  const handleVideoProgress = () => {
    if (tab !== "progress" || !moduleId) return;
    if (isScrubbingRef.current) return;
    const v = progressVideoRef.current;
    if (!v || !selectedModule?.videoDuration) return;
    const pct = (v.currentTime / selectedModule.videoDuration) * 100;
    const capped = Math.min(100, pct);
    setProgressPercent(capped);
    const user = auth.currentUser;
    if (!user?.uid || !moduleId) return;
    if (progressSaveTimeoutRef.current)
      clearTimeout(progressSaveTimeoutRef.current);
    progressSaveTimeoutRef.current = setTimeout(() => {
      progressSaveTimeoutRef.current = null;
      saveProgressToFirebase(user.uid, moduleId, v.currentTime, capped);
    }, 2000);
  };

  const handleProgressPlayPauseClick = () => {
    const v = progressVideoRef.current;
    if (!v) return;
    if (v.paused) {
      setIsProgressVideoLoading(true);
      const playPromise = v.play();
      if (playPromise?.catch) {
        playPromise.catch((err) => {
          console.error("BMEssentials playback failed:", err);
          setIsProgressVideoLoading(false);
        });
      }
    } else {
      v.pause();
    }
  };

  /** Resolve WebVTT / caption sources from module fields (when admin provides them). */
  const getProgressCaptionTracks = (mod) => {
    if (!mod) return [];
    const tracks = [];
    const list = Array.isArray(mod.subtitleTracks) ? mod.subtitleTracks : [];
    list.forEach((item, i) => {
      if (!item) return;
      if (typeof item === "string" && item.trim()) {
        tracks.push({
          src: item.trim(),
          srclang: "en",
          label: i === 0 ? "Subtitles" : `Subtitles ${i + 1}`,
        });
        return;
      }
      const src = String(
        item.src || item.url || item.vttUrl || item.subtitleUrl || "",
      ).trim();
      if (!src) return;
      tracks.push({
        src,
        srclang: item.srclang || item.lang || "en",
        label: item.label || item.name || "Subtitles",
      });
    });
    const single = String(mod.subtitleUrl || "").trim();
    if (single && !tracks.some((t) => t.src === single)) {
      tracks.unshift({
        src: single,
        srclang: "en",
        label: "Subtitles",
      });
    }
    return tracks;
  };

  const seekProgressVideoToRatio = (ratio) => {
    const v = progressVideoRef.current;
    if (!v) return;
    const duration =
      Number.isFinite(v.duration) && v.duration > 0
        ? v.duration
        : Number(selectedModule?.videoDuration) || 0;
    if (!duration) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    const nextTime = clamped * duration;
    v.currentTime = nextTime;
    setProgressPercent(clamped * 100);
    showSeekControlsWithTimeout();
  };

  const getProgressBarRatioFromClientX = (clientX) => {
    const bar = progressBarRef.current;
    if (!bar) return 0;
    const rect = bar.getBoundingClientRect();
    if (!rect.width) return 0;
    return (clientX - rect.left) / rect.width;
  };

  const handleProgressBarPointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!progressVideoRef.current) return;
    isScrubbingRef.current = true;
    seekProgressVideoToRatio(getProgressBarRatioFromClientX(e.clientX));

    const onMove = (ev) => {
      if (!isScrubbingRef.current) return;
      seekProgressVideoToRatio(getProgressBarRatioFromClientX(ev.clientX));
    };
    const onUp = (ev) => {
      if (!isScrubbingRef.current) return;
      isScrubbingRef.current = false;
      seekProgressVideoToRatio(getProgressBarRatioFromClientX(ev.clientX));
      handleVideoProgress();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleProgressVideoReady = () => {
    const v = progressVideoRef.current;
    if (!v) return;
    if (v.readyState >= 3) {
      setIsProgressVideoLoading(false);
    }
  };

  const handleDetailedVideoOverlayClick = () => {
    if (!isVideoPlaying) {
      setIsVideoPlaying(true);
      window.setTimeout(() => {
        const playPromise = videoRef.current?.play();
        playPromise?.catch?.((err) => {
          console.error("BMEssentials detailed playback failed:", err);
        });
      }, 0);
    } else {
      const v = videoRef.current;
      if (!v) return;
      if (v.paused) {
        v.play()?.catch?.((err) => {
          console.error("BMEssentials detailed playback failed:", err);
        });
      } else v.pause();
    }
  };

  const handleFullscreenClick = () => {
    const el = progressContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      el.requestFullscreen?.() || el.webkitRequestFullScreen?.();
    } else {
      document.exitFullscreen?.() || document.webkitExitFullscreen?.();
    }
  };

  const handleToggleSaveBmessential = async () => {
    if (!userId || !moduleId) {
      toast.error("Please log in to save BMEssentials.");
      return;
    }
    try {
      const userDocRef = doc(firestore, "users", userId);
      if (isSavedBmessential) {
        await updateDoc(userDocRef, {
          saved_bmessentials: arrayRemove(moduleId),
        });
        setIsSavedBmessential(false);
        toast.success("BMEssential removed from favorites!");
      } else {
        await updateDoc(userDocRef, {
          saved_bmessentials: arrayUnion(moduleId),
        });
        setIsSavedBmessential(true);
        toast.success("BMEssential added to favorites!");
      }
    } catch (err) {
      console.error("Error toggling saved BMEssential:", err);
      toast.error("Something went wrong.");
    }
  };

  const clearSeekControlsTimeout = () => {
    if (seekControlsTimeoutRef.current) {
      clearTimeout(seekControlsTimeoutRef.current);
      seekControlsTimeoutRef.current = null;
    }
  };

  const showSeekControlsWithTimeout = () => {
    setShowSeekControls(true);
    clearSeekControlsTimeout();
    seekControlsTimeoutRef.current = setTimeout(() => {
      setShowSeekControls(false);
      seekControlsTimeoutRef.current = null;
    }, 3000);
  };

  const handleProgressVideoInteraction = () => {
    showSeekControlsWithTimeout();
  };

  const handleSeekBySeconds = (seconds) => {
    const v = progressVideoRef.current;
    if (!v) return;
    const duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    const current = Number.isFinite(v.currentTime) ? v.currentTime : 0;
    const max = duration > 0 ? duration : Math.max(0, current + Math.abs(seconds));
    const nextTime = Math.min(max, Math.max(0, current + seconds));
    v.currentTime = nextTime;
    showSeekControlsWithTimeout();
    handleVideoProgress();
  };

  const handleSlideDeckClick = () => {
    const id = moduleId || selectedModule?.id;
    if (id) {
      navigate(`/bmessentials-series?tab=pdf&moduleId=${id}`);
      return;
    }
    navigate("/bmessentials-series?tab=pdf");
  };

  useEffect(() => {
    return () => {
      clearSeekControlsTimeout();
    };
  }, []);

  // Spacebar play/pause on the progress video (same as standard players)
  useEffect(() => {
    if (tab !== "progress") return undefined;
    const onKeyDown = (e) => {
      if (e.code !== "Space" && e.key !== " ") return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        e.target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      handleProgressPlayPauseClick();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab]);

  useEffect(() => {
    if (tab !== "progress") {
      setIsProgressVideoLoading(false);
      return;
    }
    const mod = modules.find((m) => m.id === moduleId) || modules[0];
    setIsProgressVideoLoading(Boolean(mod?.videoUrl));
  }, [tab, moduleId]);

  const handlePdfZoomIn = () => {
    setPdfScale((prev) => Math.min(prev + 0.1, 1.0));
  };

  const handlePdfZoomOut = () => {
    setPdfScale((prev) => Math.max(prev - 0.1, 0.1));
  };

  // Header (same pattern as /mystack)
  const pageHeader = (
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
            The BM<span>Essentials</span> Series<span>.</span>
          </p>
        </div>
      </div>
    </>
  );

  // ============ PROGRESS VIEW ============
  if (tab === "progress") {
    const progressModule = selectedModule || modules[0];
    const duration = progressModule?.videoDuration || 0;
    const progressCaptionTracks = getProgressCaptionTracks(progressModule);
    const progressTitle =
      (progressModule?.title || "").trim() ||
      "Why does Biomedical Engineering feel so much harder than it is.";
    return (
      <>
        <Toaster position="bottom-center" reverseOrder={true} />
        {pageHeader}
        <div className="why_does_biomdeia_text_maineddd">
          <div className="why_does_biomdeia_text">
            {progressTitle}
          </div>
          <div
            className="why_does_biomdeial_contaoner_box"
            ref={progressContainerRef}
            onMouseMove={handleProgressVideoInteraction}
            onMouseEnter={handleProgressVideoInteraction}
            onTouchStart={handleProgressVideoInteraction}
          >
            <div className="bio_mdeial_counter_space_between">
              <div className="big_imge_video_Set">
                <img src={logo} alt="" />
              </div>
              <div className="bio_mdeial_counter_space_between_actions">
                <button
                  type="button"
                  className="bmessential_save_heart_btn"
                  onClick={handleToggleSaveBmessential}
                  aria-label={
                    isSavedBmessential
                      ? "Remove from favorites"
                      : "Save BMEssential"
                  }
                  style={{
                    color: isSavedBmessential ? "var(--secondColor)" : "white",
                  }}
                >
                  <FaHeart />
                </button>
                <div
                  className="big_imge_video_Set bmessential_fullscreen_btn"
                  onClick={handleFullscreenClick}
                  role="button"
                  aria-label="Fullscreen"
                >
                  <img src={big2} alt="" />
                </div>
              </div>{" "}
            </div>
            {progressModule?.videoUrl ? (
              <>
                <video
                  ref={progressVideoRef}
                  className="bmessential_video_element"
                  src={progressModule.videoUrl}
                  playsInline
                  webkit-playsinline="true"
                  preload="metadata"
                  onTimeUpdate={handleVideoProgress}
                  onLoadStart={() => setIsProgressVideoLoading(true)}
                  onWaiting={() => setIsProgressVideoLoading(true)}
                  onPlaying={() => {
                    setIsProgressVideoPlaying(true);
                    setIsProgressVideoLoading(false);
                  }}
                  onPause={() => setIsProgressVideoPlaying(false)}
                  onCanPlay={handleProgressVideoReady}
                  onCanPlayThrough={() => setIsProgressVideoLoading(false)}
                  onSeeked={handleProgressVideoReady}
                  onError={() => setIsProgressVideoLoading(false)}
                  onLoadedMetadata={(e) => {
                    const v = e.target;
                    const dur = progressModule?.videoDuration || v.duration || 1;
                    if (savedStartTime != null && savedStartTime > 0) {
                      const resumeAt = Math.min(savedStartTime, Math.max(0, dur - 1));
                      const applyResume = () => {
                        try {
                          v.currentTime = resumeAt;
                        } catch {
                          /* Safari can reject early seeks */
                        }
                        setProgressPercent((resumeAt / dur) * 100);
                        setSavedStartTime(null);
                      };
                      if (v.readyState >= 2) applyResume();
                      else v.addEventListener("canplay", applyResume, { once: true });
                    } else {
                      setProgressPercent((v.currentTime / dur) * 100);
                    }
                    if (v.paused && v.readyState >= 2) {
                      setIsProgressVideoLoading(false);
                    }
                    // Show captions by default when tracks exist
                    try {
                      const tracks = v.textTracks;
                      if (tracks && tracks.length > 0) {
                        for (let i = 0; i < tracks.length; i += 1) {
                          tracks[i].mode = i === 0 ? "showing" : "hidden";
                        }
                      }
                    } catch (_) {
                      /* ignore */
                    }
                  }}
                  onEnded={() => {
                    const v = progressVideoRef.current;
                    const user = auth.currentUser;
                    const endedDuration =
                      progressModule?.videoDuration ?? v?.duration ?? 0;
                    if (user?.uid && moduleId) {
                      saveProgressToFirebase(
                        user.uid,
                        moduleId,
                        endedDuration,
                        100,
                      );
                    }
                    setProgressPercent(100);
                    setIsProgressVideoPlaying(false);
                    if (v) {
                      v.currentTime = endedDuration;
                    }
                  }}
                >
                  {progressCaptionTracks.map((track, idx) => (
                    <track
                      key={`${track.src}-${idx}`}
                      kind="captions"
                      src={track.src}
                      srcLang={track.srclang || "en"}
                      label={track.label || "Subtitles"}
                      default={idx === 0}
                    />
                  ))}
                </video>
                {isProgressVideoLoading && (
                  <div
                    className="bmessential_video_loader_overlay"
                    aria-live="polite"
                    aria-busy="true"
                    aria-label="Loading video"
                  >
                    <div className="bmessential_video_spinner" />
                  </div>
                )}
                {showSeekControls && (
                  <div className="bmessential_seek_controls" aria-hidden="true">
                    <button
                      type="button"
                      className="bmessential_seek_button bmessential_seek_button_back"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleSeekBySeconds(-10);
                      }}
                      aria-label="Back 10 seconds"
                    >
                      <MdReplay10 />
                    </button>
                    <button
                      type="button"
                      className="bmessential_seek_button bmessential_seek_button_forward"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleSeekBySeconds(10);
                      }}
                      aria-label="Forward 10 seconds"
                    >
                      <MdForward10 />
                    </button>
                  </div>
                )}
                <div
                  className="biomdeial_video_absolute bmessential_play_overlay_progress"
                  onClick={handleProgressPlayPauseClick}
                  role="button"
                  aria-label="Play or pause video"
                >
                  <div className="biomedical_open_img">
                    {!isProgressVideoPlaying && !isProgressVideoLoading && (
                      <img src={video} alt="" />
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="biomdeial_video_absolute">
                  <div className="biomedical_open_img">
                    <img src={video} alt="" />
                  </div>
                </div>
                <div className="bmessential_thumb_placeholder bmessential_thumb_placeholder_progress" />
              </>
            )}
            <CourseNotebook courseId={moduleId} />
          </div>
          <div className="why_your_Slide_containersss_mained">
            <div
              className="why_your_Slide_containersss why_your_Slide_containersss_mained_clickable"
              onClick={handleSlideDeckClick}
              onKeyDown={(e) => e.key === "Enter" && handleSlideDeckClick()}
              role="button"
              tabIndex={0}
              aria-label="Open slide deck for personal study"
            >
              Your Slide Deck for <br /> personal study
            </div>
            <div
              ref={progressBarRef}
              className={`bio_eng_progress_bar bio_eng_progress_bar_scrubbable${progressPercent >= 50 ? " bio_eng_progress_bar_filled" : ""}`}
              style={
                duration
                  ? {
                      background: `linear-gradient(to right, #ff7505 0%, #ff7505 ${progressPercent}%, #041d32 ${progressPercent}%, #041d32 100%)`,
                    }
                  : {}
              }
              onPointerDown={handleProgressBarPointerDown}
              onClick={(e) => e.stopPropagation()}
              role="slider"
              aria-label="Video progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progressPercent)}
              tabIndex={0}
              onKeyDown={(e) => {
                const v = progressVideoRef.current;
                if (!v) return;
                const dur =
                  Number.isFinite(v.duration) && v.duration > 0
                    ? v.duration
                    : Number(progressModule?.videoDuration) || 0;
                if (!dur) return;
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  handleSeekBySeconds(5);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  handleSeekBySeconds(-5);
                } else if (e.key === "Home") {
                  e.preventDefault();
                  seekProgressVideoToRatio(0);
                  handleVideoProgress();
                } else if (e.key === "End") {
                  e.preventDefault();
                  seekProgressVideoToRatio(1);
                  handleVideoProgress();
                }
              }}
            >
              {Math.round(progressPercent)} <span>%</span>
            </div>
          </div>
        </div>
      </>
    );
  }

  // ============ SERIES DETAILED VIEW ============
  if (tab === "series_detailed") {
    const mod = selectedModule;
    const thumbUrl = mod?.thumbnailUrl || "";
    const videoUrl = mod?.videoUrl || "";
    const detailedTitle =
      (mod?.title || "").trim() ||
      "Why does Biomedical Engineering feel so much harder than it is.";
    return (
      <>
        {pageHeader}
        <div className="series_detailed_container">
          <div className="the_bm_essentials_text_trianed">
            {/* <div className="the_bm_essentials_text">
              The BM<span>Essentials</span> Series<span>.</span>
            </div> */}
            <div className="biomedial_engineer_video">
              <div className="biomdeial_new_logo">
                <div className="biomdeial_new_logo_mained">
                  <img src={logo} alt="" />
                </div>
              </div>
              {videoUrl && isVideoPlaying ? (
                <video
                  ref={videoRef}
                  className="bmessential_video_element"
                  src={videoUrl}
                  playsInline
                  webkit-playsinline="true"
                  preload="metadata"
                  onPlay={() => setIsDetailedVideoPlaying(true)}
                  onPause={() => setIsDetailedVideoPlaying(false)}
                  onEnded={() => {
                    setIsDetailedVideoPlaying(false);
                    setIsVideoPlaying(false);
                  }}
                />
              ) : thumbUrl ? (
                <BlurUpImage src={thumbUrl} alt="" objectFit="cover" />
              ) : (
                <div className="bmessential_thumb_placeholder bmessential_thumb_placeholder_detailed" />
              )}
              {videoUrl ? (
                <div
                  className="biomdeial_video_absolute bmessential_play_overlay_progress"
                  onClick={handleDetailedVideoOverlayClick}
                  role="button"
                  aria-label="Play or pause video"
                >
                  <div className="biomedical_open_img">
                    {!isDetailedVideoPlaying && <img src={video} alt="" />}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="the_bm_essentials_text biomedial_eng_text">
              {detailedTitle}
            </div>

            {/* Clickable Module Tabs */}
            {/* <div className="the_bm_essentials_text_film_Started">
              {MODULE_TABS.map((moduleTab) => (
                <div
                  key={moduleTab.id}
                  className={`the_bm_essentials_text_film_Start ${
                    activeModuleTab === moduleTab.id
                      ? "active_tab_option_bio"
                      : ""
                  }`}
                  onClick={() => setActiveModuleTab(moduleTab.id)}
                >
                  <div className="the_bm_essentials_text_film">
                    <div className="the_bm_essentials_text biomedial_eng_text_biggg">
                      {activeModuleTab === moduleTab.id ? (
                        <span>{moduleTab.id}</span>
                      ) : (
                        moduleTab.id
                      )}
                    </div>
                    <div className="the_bm_essentials_text biomedial_eng_text_biggg_module">
                      {moduleTab.text}
                    </div>
                  </div>
                </div>
              ))}
            </div> */}

            {/* Tab Content */}
            {/* <div className="module_tab_content">
              {activeModuleTab === 1 && (
                // <textarea

                //   value={mod?.description || ""}
                //   readOnly
                //   disabled
                // />
                <div className="start_modeule_button_clicked">
                  {mod?.description || ""}
                </div>
              )}
              {activeModuleTab === 2 && (
                <div
                  className="start_modeule_button_clicked start_modeule_skills_html"
                  dangerouslySetInnerHTML={{
                    __html: mod?.skillsHtml ?? "",
                  }}
                />
              )}
            </div> */}

            <div
              className="start_module_button_textss"
              onClick={handleVideoClick}
            >
              <button>Start Module</button>
            </div>
          </div>
        </div>

        {/* <DynamicFooter /> */}
      </>
    );
  }

  // ============ PDF VIEW (exact same as devicePresentation: object, scroll down, toolbar zoom, overlay) ============
  if (tab === "pdf") {
    const pdfModule = selectedPdfModule;
    const pdfUrl = getModulePdfUrl(pdfModule);
    const pdfLoading = loading;
    const pdfError =
      !pdfLoading &&
      (moduleId && modules.length > 0 && !moduleHasPdf(modules.find((m) => m.id === moduleId))
        ? "No PDF available for this module."
        : pdfModules.length === 0 && !pdfUrl
          ? "No PDF modules found."
          : pdfModule && !pdfUrl
            ? "No PDF to view."
            : null);
    const useMobilePdfViewer =
      typeof window !== "undefined" &&
      (window.innerWidth <= 800 ||
        /iPad|iPhone|iPod|Android/i.test(navigator.userAgent));

    return (
      <>
        {pageHeader}
        <div className="device-presentation-main">
          {pdfLoading && (
            <div className="loading-overlay">
              <div className="loading-content">
                <div className="spinner"></div>
                <p>Loading PDF...</p>
              </div>
            </div>
          )}
          {pdfError && (
            <div className="error-overlay">
              <div className="error-content">
                <p>{pdfError}</p>
              </div>
            </div>
          )}
          {pdfUrl && (
            <div className="device-presentation">
              <div className="pdf-container">
                <div className="pdf-container">
                  <div
                    className="pdf-overlay"
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <p>
                      The Standard of Biomedical Engineering Education{" "}
                      <span>.</span>
                    </p>
                  </div>
                  <div
                    className="pdf-page"
                    style={
                      useMobilePdfViewer
                        ? undefined
                        : { transform: `scale(${pdfScale})` }
                    }
                  >
                    {useMobilePdfViewer ? (
                      <div
                        className="pdf-object bmessentials_pdf_scroll"
                        ref={pdfScrollRef}
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        <Document
                          key={`${pdfModule?.id || "pdf"}-${pdfUrl}`}
                          file={pdfUrl}
                          onLoadSuccess={onPdfDocumentLoadSuccess}
                          onLoadError={onPdfDocumentLoadError}
                          loading={
                            <div className="bmessentials_pdf_inline_loading">
                              Loading PDF...
                            </div>
                          }
                          error={
                            <div className="bmessentials_pdf_inline_loading">
                              Failed to load PDF.
                            </div>
                          }
                        >
                          {pdfDocLoaded && pdfNumPages
                            ? Array.from({ length: pdfNumPages }, (_, i) => (
                                <div
                                  key={`bmessentials-pdf-page-${pdfModule.id}-${i}`}
                                  ref={(el) => {
                                    pdfPageRefs.current[i] = el;
                                  }}
                                  className="bmessentials_pdf_page_item"
                                >
                                  <Page
                                    pageNumber={i + 1}
                                    width={
                                      pdfBaseWidth > 0
                                        ? pdfBaseWidth
                                        : undefined
                                    }
                                    scale={1}
                                    renderTextLayer={false}
                                    renderAnnotationLayer={false}
                                    loading={
                                      <div className="bmessentials_pdf_page_placeholder" />
                                    }
                                  />
                                </div>
                              ))
                            : null}
                        </Document>
                      </div>
                    ) : (
                      <object
                        key={pdfModule.id}
                        data={`${pdfUrl}#zoom=70`}
                        type="application/pdf"
                        width="100%"
                        height="100%"
                        className="pdf-object"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        <CourseNotebook courseId={moduleId} />
      </>
    );
  }

  // ============ DEFAULT VIEW (ORIGINAL) ============
  return (
    <>
      {pageHeader}
     

      {fromStackChoose && (
        <DraggableStackChooseModal>
          <p className="stack-choose-modal-title">
            {isYearlyStackChoose
              ? "Choose BMEssentials for your stack"
              : "Choose 5 BMEssentials to complete your stack"}
          </p>
          <p className="stack-choose-modal-counter">
            <span className="stack-choose-modal-current">
              {selectedStackBmessentials.length}
            </span>
            /
            <span className="stack-choose-modal-total">
              {isYearlyStackChoose ? "—" : "5"}
            </span>
          </p>
          {(isYearlyStackChoose
            ? true
            : selectedStackBmessentials.length === 5) && (
            <button
              type="button"
              className="stack-choose-modal-continue"
              onClick={handleStackChooseBMEssentialsContinue}
            >
              Continue
            </button>
          )}
          {subscriptionPlan != null &&
            !isSacredStackOnboardingPlan(subscriptionPlan) && (
            <button
              type="button"
              className="stack-choose-modal-exit"
              onClick={() => exitStackOnboarding(navigate)}
            >
              Exit to dashboard
            </button>
          )}
        </DraggableStackChooseModal>
      )}
      <div className="bmessential_buttons_text_mainedd">
        <div className="bmessential_buttons_text" ref={filterBarRef}>
          <div className="bmessential_buttons_text_inner">
            {loading
              ? [...Array(6)].map((_, i) => (
                  <div
                    key={i}
                    className="bmessential_shimmer bmessential_shimmer_button"
                  />
                ))
              : filters.map((f) => (
                  <button
                    key={f.id}
                    className={
                      selectedFilterId === f.id ? "bmessential_filter_active" : ""
                    }
                    type="button"
                    onClick={() =>
                      setSelectedFilterId((prev) => (prev === f.id ? null : f.id))
                    }
                  >
                    {f.name}
                  </button>
                ))}
          </div>
        </div>

        <div className="bmessential_colus_set_mainned">
          {loading ? (
            [...Array(8)].map((_, i) => (
              <div key={i} className="bmessential_colus_set">
                <div className="bmessential_Why_does_box bmessential_shimmer bmessential_shimmer_card" />
                <div className="bmessential_shimmer bmessential_shimmer_card_title" />
              </div>
            ))
          ) : displayModules.length === 0 ? (
            <p className="bmessential_no_data_message">
              No videos to show for this filter.
            </p>
          ) : (
            displayModules.slice(0, catalogVisibleCount).map((mod) => {
              const modTitle = (mod?.title || "").trim();
              const isStackSelected =
                fromStackChoose && selectedStackBmessentials.includes(modTitle);
              const showLock = fromStackChoose ? false : showLockOnCard(mod);
              const isUserSavedBmessential = isSavedBmessentialInUserDoc(mod);
              return (
                <div
                  key={mod.id}
                  className={`bmessential_colus_set ${showLock ? "locked-course" : ""} ${isStackSelected ? "stack-choose-selected" : ""} ${isUserSavedBmessential ? "bmessential-saved-from-dashboard" : ""}`}
                  onClick={() => handleCardClick(mod)}
                  style={{ position: "relative" }}
                >
                  {canShowYearlyFocusBadge && isModuleInStack(mod) && (
                    <div
                      style={{
                        position: "absolute",
                        top: "8px",
                        left: "8px",
                        zIndex: 4,
                        fontSize: "12px",
                        lineHeight: "1",
                        padding: "5px 7px",
                        borderRadius: "999px",
                        fontWeight: 700,
                      }}
                      title="Selected in your yearly focus stack"
                    >
                      <img className="pinImage" src={pin} alt="Focus" />
                    </div>
                  )}
                  <div className="bmessential_Why_does_box">
                    <div
                      className="bmessential_thumb_placeholder"
                      aria-hidden="true"
                    />
                    {mod.thumbnailUrl ? (
                      <BlurUpImage
                        src={mod.thumbnailUrl}
                        alt=""
                        objectFit="cover"
                      />
                    ) : null}
                  </div>
                  <div className="bmessential_why_does" title={mod.title || ""}>
                    {mod.title || ""}
                  </div>
                  {showLock && (
                    <div className="lock-overlay" aria-hidden="true">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="36"
                        height="36"
                        viewBox="0 0 24 24"
                        fill="#ff7505"
                        className="lock-overlay-icon"
                      >
                        <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                      </svg>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
        {!loading && catalogHasMore && (
          <div
            ref={catalogSentinelRef}
            className="catalog-scroll-loader"
            aria-hidden="true"
          />
        )}
      </div>

      {showDialog && (
        <div
          className="customDialogOverlay"
          style={{ zIndex: 9999 }}
          onClick={() => setShowDialog(false)}
        >
          <div className="customDialog" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="congratsCrossIcon"
              onClick={() => setShowDialog(false)}
              aria-label="Close"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
              </svg>
            </button>
            <div className="congratsDilogHeading">
              <h2>
                {dialogType === "stackLocked"
                  ? "Not in your stack"
                  : dialogType === "loginRequired"
                    ? "Login Required"
                    : "Subscription Required"}
              </h2>
            </div>
            <div className="congratsDilogText">
              <p>
                {dialogType === "stackLocked"
                  ? "This BMEssential Module is not part of your assigned stack. Only Modules in your stack are available to open."
                  : dialogType === "loginRequired"
                    ? "Please log in to access this content."
                    : "This content is locked. Subscribe to access the BME Essentials series."}
              </p>
            </div>
            <div className="dilogBoxCongratsButtons">
              {dialogType === "stackLocked" ? (
                <button type="button" onClick={() => setShowDialog(false)}>
                  OK
                </button>
              ) : (
                <>
                  <button type="button" onClick={() => setShowDialog(false)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDialog(false);
                      navigate(
                        dialogType === "loginRequired" ? "/login" : "/pricing",
                      );
                    }}
                  >
                    {dialogType === "loginRequired" ? "Login" : "Subscribe"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* <DynamicFooter /> */}
      <NewHomeFooter />
    </>
  );
};

export default BmessentialsSeries;
