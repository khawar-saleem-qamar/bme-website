import React, {
  useState,
  useLayoutEffect,
  useEffect,
  useRef,
  useCallback,
  useMemo,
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
import "./essenceSeries.css";
import "../../Components/deviceLibrarySection/devicePresentation/devicePresentation.css";
import "../../Components/StackChooseModal/stackChooseModal.css";
import DraggableStackChooseModal from "../../Components/StackChooseModal/DraggableStackChooseModal";
import NavBarImg from "../../Components/Navbar/navbarImg";
import { useHorizontalFilterBar } from "../../hooks/useHorizontalFilterBar";
import NavBar from "../../Components/Navbar/navbar";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import "../../Pages/Home/home.css";
import "../../Components/home/HeadCompHome/homeHead.css";
import { useApprovedInstitutional } from "../../hooks/useApprovedInstitutional";
import { useInstitutionalAccessOption } from "../../hooks/useInstitutionalAccessOption";
import { useUserPrebuildStack } from "../../hooks/useUserPrebuildStack";
import { useFreeTrialStackConfig } from "../../hooks/useFreeTrialStackConfig";
import { useBulkUserAccess } from "../../hooks/useBulkUserAccess";
import { useTutorEnrolledSubjects } from "../../hooks/useTutorEnrolledSubjects";
import { useSeatStudentContentLock } from "../../hooks/useSeatStudentContentLock";
import { prioritizeBulkBmessence, resolveContentSubscriptionStatus } from "../../utils/bulkAccessUtils";
import {
  FREE_TRIAL_ACCESSIBLE_BMESSENCE,
  isFreeTrialBmessenceTitle,
  isFreeTrialBmessenceModule,
  isModuleInFreeTrialAccess,
  freeTrialItemMatchesModule,
} from "../../utils/freeTrialContent";
import {
  isInTasteMode,
  TASTE_CONFIG,
  getTasteEntryPath,
} from "../../utils/tasteSystem";
import { shouldBlockContentOpenForTrialUpsell } from "../../utils/freeTrialUpsell";
import {
  exitStackOnboarding,
  getStackChooseNavigateOpts,
  isSacredStackOnboardingPlan,
  loadStackChooseSelections,
  saveStackChooseSelections,
  setStackChooseWizardStep,
} from "../../utils/stackOnboarding";
import { openLockedItemUpsellIfNeeded } from "../../utils/lockedItemUpsell";
import "../../Components/TasteLock/tasteLock.css";
import {
  CATALOG_PAGE_SIZE,
  useCatalogVisibleWindow,
} from "../../utils/catalogInfiniteScroll";
import "../../utils/catalogInfiniteScroll.css";

import logo from "../../assets/vite.svg";
import CourseNotebook from "../../customComponents/draggableNotebook/draggableNotebook";
import { FaHeart } from "react-icons/fa";
import { FiZoomIn, FiZoomOut } from "react-icons/fi";
import toast, { Toaster } from "react-hot-toast";
import BmessenceSeriesCard from "./BmessenceSeriesCard";
import BlurUpImage from "../../customComponents/BlurUpImage/BlurUpImage";

const BmessencePdfLib = React.lazy(() => import("./BmessencePdfLib"));

const DESIGN_WIDTH = 1500;

const MODULE_TABS = [
  { id: 1, text: "what is this module about" },
  { id: 2, text: "Summary" },
];

const stripHtml = (html) => {
  if (!html || typeof html !== "string") return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const normalizeSeriesName = (value) =>
  String(value || "")
    .trim()
    .replace(/[\s,–-]+$/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();

const parseBmessenceSeriesTitle = (title) => {
  const text = String(title || "").trim();
  const match = text.match(/^(.*?)(?:[\s,–-]*?(?:guide|g\.|g)\s*\.?\s*(\d+))/i);
  if (match) {
    return {
      series: normalizeSeriesName(match[1]),
      number: Number(match[2]),
    };
  }
  const trailingNumber = text.match(/(\d+)\s*$/);
  return {
    series: normalizeSeriesName(
      text.replace(/([\s,–-]*\d+\s*)$/, ""),
    ),
    number: trailingNumber ? Number(trailingNumber[1]) : null,
  };
};

const SERIES_PRIORITY = [
  "device intelligence series",
  "business mastery series",
  "career architecture series",
  "medical device series",
  "bmessentials series",
  "bmessence series",
];

const getSeriesPriority = (series) => {
  const normalized = normalizeSeriesName(series);
  for (let index = 0; index < SERIES_PRIORITY.length; index += 1) {
    if (normalized.includes(SERIES_PRIORITY[index])) {
      return index;
    }
  }
  return SERIES_PRIORITY.length;
};

const compareBmessenceModules = (a, b) => {
  const aInfo = parseBmessenceSeriesTitle(a?.title || "");
  const bInfo = parseBmessenceSeriesTitle(b?.title || "");
  const priorityDiff = getSeriesPriority(aInfo.series) - getSeriesPriority(bInfo.series);
  if (priorityDiff !== 0) return priorityDiff;
  const seriesDiff = aInfo.series.localeCompare(bInfo.series);
  if (seriesDiff !== 0) return seriesDiff;
  if (aInfo.number != null && bInfo.number != null) {
    return aInfo.number - bInfo.number;
  }
  if (aInfo.number != null) return -1;
  if (bInfo.number != null) return 1;
  return String(a?.title || "").localeCompare(String(b?.title || ""));
};

const sortBmessenceModules = (list) => [...list].sort(compareBmessenceModules);

const BMESSENCE_FILTERS = "bmessence_filters";
const BMESSENCE_MODULE = "bmessence_module";

const isResolveTroubleshootingFilter = (filter) => {
  const name = String(filter?.name || "").toLowerCase();
  return (
    name.includes("resolve troubleshooting") ||
    name.includes("troubleshooting series")
  );
};

const BMESSENCE_PDF_PROGRESS = "bmessence_pdf_progress";

const BMESSENCE_STATIC_CARD_COPY = [
  {
    prefix: "",
    accent: "69 devices.",
    suffix: " Every system. Every failure point. Every parameter.",
    sub: "Not summaries. Full engineering breakdowns of how each device actually works, why it breaks, and what every variable controls. The depth your degree promised and never delivered.",
  },
  {
    prefix: "You don't have a knowledge problem. You have a ",
    accent: "learning system problem.",
    suffix: "",
    sub: "31+ protocols that rebuild how you study, retain, and apply complex biomedical systems. Faster integration. Permanent retention. Zero wasted hours.",
  },
  {
    prefix: "Most BMEs ",
    accent: "plateau at $85K",
    suffix: " and call it a career.",
    sub: "31+ guides with the exact skill stacks, salary frameworks, and positioning moves that compound from first role to $200K. Every step mapped. No guesswork.",
  },
  {
    prefix: "Your technical knowledge is worth ",
    accent: "ten times your salary.",
    suffix: " You just don't know how to monetize it yet.",
    sub: "31+ guides on device sales, market entry, distribution deals, consulting contracts, and financial strategy. The commercial layer that turns engineers into operators.",
  },
];

const BmessenceSeries = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = searchParams.get("tab");
  const moduleId = searchParams.get("moduleId");
  const fromStackChoose = searchParams.get("from") === "stack-choose";
  const stackIdFromUrl = searchParams.get("stackId");
  const tasteMode =
    searchParams.get("taste") === "guide" || isInTasteMode("guide");

  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setIsScrolled(window.scrollY > 0);
        ticking = false;
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const [filters, setFilters] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilterId, setSelectedFilterId] = useState(null);
  const [activeModuleTab, setActiveModuleTab] = useState(1);
  const defaultFilterAppliedRef = useRef(false);
  const filterBarRef = useHorizontalFilterBar([loading, filters.length]);

  const [pdfCurrentPage, setPdfCurrentPage] = useState(0);
  const [selectedPdfModule, setSelectedPdfModule] = useState(null);
  const [pdfNumPages, setPdfNumPages] = useState(null);
  const [pdfScale, setPdfScale] = useState(1.0);
  const [pdfBaseWidth, setPdfBaseWidth] = useState(0);
  const [isSavedBmessence, setIsSavedBmessence] = useState(false);
  const [savedBmessenceIds, setSavedBmessenceIds] = useState([]);
  const pdfProgressLoadDoneRef = useRef(false);
  const [pdfDocLoaded, setPdfDocLoaded] = useState(false);
  const pdfScrollRef = useRef(null);
  const pdfPageRefs = useRef([]);
  const pdfRestoreTargetRef = useRef(0);
  const pdfRestoredRef = useRef(false);
  const pdfProgrammaticScrollRef = useRef(false);

  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState("");

  const userId =
    typeof window !== "undefined" ? localStorage.getItem("uid") : null;
  const { stackData, subscriptionPlan, isCustomStack } = useUserPrebuildStack();
  useFreeTrialStackConfig();
  const isYearlyStackChoose = fromStackChoose && subscriptionPlan === "yearly";
  const { isApprovedInstitutional } = useApprovedInstitutional();
  const { isInstitutionalUser, accessOption } = useInstitutionalAccessOption();
  const { checkBmessenceAccess, hasLimitedAccess, bulkAccessConfig } =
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

  const [selectedStackBmessence, setSelectedStackBmessence] = useState([]);

  // Stack-choose: init from persisted progress
  useEffect(() => {
    if (!fromStackChoose) return;
    try {
      const parsed = loadStackChooseSelections();
      if (!parsed) return;
      if (parsed && Array.isArray(parsed.bmessence)) {
        setSelectedStackBmessence(
          isYearlyStackChoose
            ? parsed.bmessence
            : parsed.bmessence.slice(0, 13),
        );
      }
      setStackChooseWizardStep("bmessence", stackIdFromUrl);
    } catch (_) {}
  }, [fromStackChoose, isYearlyStackChoose, stackIdFromUrl]);

  const handleStackChooseBMEssenceContinue = () => {
    if (!fromStackChoose) return;
    if (!isYearlyStackChoose && selectedStackBmessence.length !== 13) return;

    try {
      const existing = loadStackChooseSelections();
      const payload = existing
        ? {
            ...existing,
            bmessence: selectedStackBmessence,
            ...(stackIdFromUrl ? { stackId: stackIdFromUrl } : {}),
          }
        : {
            courses: [],
            expertise: "",
            devices: [],
            bmessentials: [],
            bmessence: selectedStackBmessence,
            ...(stackIdFromUrl ? { stackId: stackIdFromUrl } : {}),
          };

      saveStackChooseSelections(payload);
      setStackChooseWizardStep("review", stackIdFromUrl);
    } catch (_) {}

    navigate(
      stackIdFromUrl
        ? `/stack/prebuild-stack?tab=choose&stackId=${stackIdFromUrl}`
        : "/stack/prebuild-stack?tab=choose",
      getStackChooseNavigateOpts(subscriptionPlan),
    );
  };

  useEffect(() => {
    if (tab === "progress") {
      const next = new URLSearchParams(searchParams);
      next.set("tab", "pdf");
      setSearchParams(next, { replace: true });
    }
  }, [tab, searchParams, setSearchParams]);

  useEffect(() => {
    if (!userId) {
      setSavedBmessenceIds([]);
      return;
    }
    const userDocRef = doc(firestore, "users", userId);
    const unsub = onSnapshot(
      userDocRef,
      (snap) => {
        if (!snap.exists()) {
          setSavedBmessenceIds([]);
          return;
        }
        const raw = snap.data().saved_bmessence || [];
        setSavedBmessenceIds((prev) => {
          const next = Array.isArray(raw)
            ? raw.map((id) => (id != null ? String(id) : "")).filter(Boolean)
            : [];
          if (
            prev.length === next.length &&
            prev.every((id, i) => id === next[i])
          ) {
            return prev;
          }
          return next;
        });
      },
      (err) => console.error("Error listening for saved BMEssence:", err),
    );
    return () => unsub();
  }, [userId]);

  const savedBmessenceIdSet = useMemo(
    () => new Set(savedBmessenceIds),
    [savedBmessenceIds],
  );

  const isSavedBmessenceInUserDoc = (mod) => {
    const id = mod?.id;
    if (id == null) return false;
    return savedBmessenceIdSet.has(String(id));
  };

  const pdfModules = useMemo(
    () => modules.filter((m) => m.type === "pdf" || m.pdf),
    [modules],
  );

  const selectedModule =
    moduleId != null ? modules.find((m) => m.id === moduleId) : modules[0];
  const filteredModules = useMemo(
    () =>
      selectedFilterId == null
        ? modules
        : modules.filter((m) => m.tagIds && m.tagIds.includes(selectedFilterId)),
    [modules, selectedFilterId],
  );
  const displayModulesBase = useMemo(
    () =>
      filteredModules.filter(
        (mod) => mod && mod.id && (mod.title || mod.thumbnailUrl),
      ),
    [filteredModules],
  );
  const selectedFilter = filters.find((f) => f.id === selectedFilterId);
  const isTroubleshootingFilter =
    isResolveTroubleshootingFilter(selectedFilter);

  useEffect(() => {
    let doneFilters = false;
    let doneModules = false;
    const maybeDone = () => {
      if (doneFilters && doneModules) setLoading(false);
    };
    const unsubFilters = onSnapshot(
      collection(firestore, BMESSENCE_FILTERS),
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
        console.error("Error fetching bmessence_filters:", err);
        maybeDone();
      },
    );
    const unsubModules = onSnapshot(
      collection(firestore, BMESSENCE_MODULE),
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
              description: video.description,
              skillsHtml: video.skillsHtml,
              moduleOverviewHtml: video.moduleOverviewHtml ?? "",
              summary: video.summary ?? video.description ?? "",
              tagIds: video.tagIds,
              pdf: m.pdf || null,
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
        setModules((prev) => {
          const next = sortBmessenceModules(
            normalized.filter(
              (m) =>
                m &&
                m.id &&
                (m.title || m.thumbnailUrl || m.type === "pdf" || m.pdf),
            ),
          );
          if (
            prev.length === next.length &&
            prev.every(
              (p, i) =>
                p.id === next[i].id &&
                p.title === next[i].title &&
                p.thumbnailUrl === next[i].thumbnailUrl &&
                p.moduleOverviewHtml === next[i].moduleOverviewHtml &&
                p.summary === next[i].summary &&
                p.skillsHtml === next[i].skillsHtml,
            )
          ) {
            return prev;
          }
          return next;
        });
        maybeDone();
      },
      (err) => {
        doneModules = true;
        console.error("Error fetching bmessence_module:", err);
        maybeDone();
      },
    );
    return () => {
      unsubFilters();
      unsubModules();
    };
  }, []);

  // Default tab: Resolve Troubleshooting Series (not "All")
  useEffect(() => {
    if (defaultFilterAppliedRef.current || !filters.length) return;
    const resolveFilter = filters.find(isResolveTroubleshootingFilter);
    if (!resolveFilter?.id) return;
    setSelectedFilterId(resolveFilter.id);
    defaultFilterAppliedRef.current = true;
  }, [filters]);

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
      const docRef = doc(firestore, BMESSENCE_PDF_PROGRESS, docId);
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
    if (tab !== "pdf") return;
    if (pdfModules.length > 0) {
      const fromUrl = moduleId
        ? pdfModules.find((m) => m.id === moduleId)
        : null;
      setSelectedPdfModule((prev) => {
        if (fromUrl) return fromUrl;
        if (!prev || !pdfModules.find((m) => m.id === prev.id))
          return pdfModules[0];
        return prev;
      });
    } else {
      setSelectedPdfModule(null);
      setPdfCurrentPage(0);
    }
  }, [tab, pdfModules, moduleId]);

  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule) return;
    setPdfNumPages(null);
    setPdfDocLoaded(false);
    pdfPageRefs.current = [];
  }, [
    tab,
    selectedPdfModule?.id,
    selectedPdfModule?.pdfUrl,
    selectedPdfModule?.pdf?.pdfUrl,
  ]);

  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule) return;
    pdfProgressLoadDoneRef.current = false;
    pdfRestoredRef.current = false;
    pdfRestoreTargetRef.current = 0;
    pdfPageRefs.current = [];
    const user = auth.currentUser;
    if (!user?.uid) {
      setPdfCurrentPage(0);
      pdfRestoreTargetRef.current = 0;
      pdfProgressLoadDoneRef.current = true;
      return;
    }
    let cancelled = false;
    const modulePageCount =
      selectedPdfModule?.pageCount ?? selectedPdfModule?.pdf?.pageCount ?? 0;
    (async () => {
      try {
        const docId = `${user.uid}_${selectedPdfModule.id}`;
        const docRef = doc(firestore, BMESSENCE_PDF_PROGRESS, docId);
        const snap = await getDoc(docRef);
        if (cancelled) return;
        const maxPage = modulePageCount >= 1 ? modulePageCount - 1 : 999;
        if (snap.exists()) {
          const d = snap.data();
          const lastRead = d.lastReadPageIndex ?? -1;
          const restored = Math.min(Math.max(0, lastRead), maxPage);
          setPdfCurrentPage(restored);
          pdfRestoreTargetRef.current = restored;
        } else {
          setPdfCurrentPage(0);
          pdfRestoreTargetRef.current = 0;
        }
      } catch (err) {
        if (!cancelled) console.error("Error loading PDF progress:", err);
        setPdfCurrentPage(0);
        pdfRestoreTargetRef.current = 0;
      } finally {
        if (!cancelled) pdfProgressLoadDoneRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, selectedPdfModule?.id]);

  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule || !pdfNumPages) return;
    setPdfCurrentPage((p) => Math.min(p, pdfNumPages - 1));
  }, [tab, selectedPdfModule?.id, pdfNumPages]);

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

  const setPdfPageRef = useCallback((i, el) => {
    pdfPageRefs.current[i] = el;
  }, []);

  const onDocumentLoadSuccess = useCallback(({ numPages: n }) => {
    setPdfNumPages(n);
    setPdfDocLoaded(true);
  }, []);

  const onDocumentLoadError = useCallback((err) => {
    console.error("Bmessence PDF load error:", err);
    setPdfDocLoaded(false);
    setPdfNumPages(null);
  }, []);

  // Measure scroll container width so react-pdf pages fit on screen.
  useLayoutEffect(() => {
    if (tab !== "pdf") return;
    const node = pdfScrollRef.current;
    if (!node) return;
    const measure = () => {
      const w = node.clientWidth;
      if (w > 0) setPdfBaseWidth((prev) => (prev === w ? prev : w));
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

  // Restore scroll to the last-read page once the PDF is rendered.
  // Re-snaps for a couple seconds because page canvases render asynchronously
  // and their growing heights shift the scroll target.
  useEffect(() => {
    if (tab !== "pdf" || !selectedPdfModule) return;
    if (!pdfDocLoaded) return;
    if (!pdfProgressLoadDoneRef.current) return;
    if (pdfRestoredRef.current) return;
    const target = pdfRestoreTargetRef.current || 0;
    pdfProgrammaticScrollRef.current = true;
    let attempts = 0;
    const maxAttempts = target === 0 ? 1 : 12;
    const snap = () => {
      const el = pdfPageRefs.current[target];
      if (el) {
        el.scrollIntoView({ behavior: "auto", block: "start" });
      }
    };
    snap();
    const interval = window.setInterval(() => {
      attempts += 1;
      snap();
      if (attempts >= maxAttempts) {
        window.clearInterval(interval);
        pdfRestoredRef.current = true;
        window.setTimeout(() => {
          pdfProgrammaticScrollRef.current = false;
        }, 250);
      }
    }, 200);
    return () => {
      window.clearInterval(interval);
    };
  }, [tab, selectedPdfModule?.id, pdfDocLoaded]);

  // Track the most-visible PDF page while the user scrolls.
  useEffect(() => {
    if (tab !== "pdf") return;
    if (!pdfDocLoaded || !pdfNumPages) return;
    const root = pdfScrollRef.current;
    if (!root) return;
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (pdfProgrammaticScrollRef.current) return;
        if (!pdfRestoredRef.current) return;
        let bestIdx = null;
        let bestRatio = 0;
        entries.forEach((entry) => {
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            const idxStr = entry.target.getAttribute("data-page-index");
            const idx = idxStr != null ? Number(idxStr) : NaN;
            if (!Number.isNaN(idx)) bestIdx = idx;
          }
        });
        if (bestIdx == null) return;
        if (bestRatio < 0.25) return;
        setPdfCurrentPage((prev) => (prev === bestIdx ? prev : bestIdx));
      },
      {
        root,
        threshold: [0.25, 0.5, 0.75],
      },
    );
    pdfPageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [tab, pdfDocLoaded, pdfNumPages, selectedPdfModule?.id]);

  const scrollToPdfPage = useCallback(
    (idx) => {
      if (pdfNumPages == null) return;
      const freePages = TASTE_CONFIG.guide.freePages;
      let clamped = Math.max(0, Math.min(pdfNumPages - 1, idx));

      // Taste: cannot navigate past first 7 pages — silent cap (no Soft/Hard)
      if (tasteMode && clamped >= freePages) {
        clamped = freePages - 1;
      }

      setPdfCurrentPage(clamped);
      const el = pdfPageRefs.current[clamped];
      if (el) {
        pdfProgrammaticScrollRef.current = true;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        window.setTimeout(() => {
          pdfProgrammaticScrollRef.current = false;
        }, 800);
      }
    },
    [pdfNumPages, tasteMode],
  );

  // Taste guide: no pages past 7 are mounted, so no snap-back listener.

  useEffect(() => {
    const mid = moduleId || selectedPdfModule?.id;
    if (tab !== "pdf" || !mid || !userId) {
      setIsSavedBmessence(false);
      return;
    }
    const checkSaved = async () => {
      try {
        const userDocRef = doc(firestore, "users", userId);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          const saved = userSnap.data().saved_bmessence || [];
          setIsSavedBmessence(saved.includes(mid));
        }
      } catch (err) {
        console.error("Error checking saved BMEssence:", err);
      }
    };
    checkSaved();
  }, [tab, moduleId, userId, selectedPdfModule?.id]);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [tab, moduleId]);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add("bmessence-series-page");
    if (tab === "pdf") html.classList.add("bmessence-pdf-tab");
    return () => {
      html.classList.remove("bmessence-series-page", "bmessence-pdf-tab");
    };
  }, [tab]);

  useLayoutEffect(() => {
    const updateScale = () => {
      // Keep scale-based sizing for larger screens only.
      // Mobile / tablet (<=800px) uses explicit CSS media queries instead.
      if (window.innerWidth <= 800) {
        document.documentElement.style.removeProperty("--scale");
        return;
      }
      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty(
        "--scale",
        String(scaleFactor),
      );
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  // Stack-based lock (only applies when user's stack has assigned BMEssence guides)
  const useStackBasedLock =
    stackData &&
    Array.isArray(stackData.bmessence) &&
    stackData.bmessence.length > 0 &&
    (isInstitutionalUser
      ? accessOption !== "full_platform" &&
        accessOption !== "device_focused" &&
        accessOption !== "course_focused" &&
        accessOption !== "bmessentials_focused"
      : subscriptionPlan !== "yearly" || !isCustomStack);

  const isModuleInStack = (mod) => {
    if (!stackData || !mod) return false;
    const list = stackData.bmessence || [];
    return list.some((x) => freeTrialItemMatchesModule(x, mod));
  };

  const isModuleUnlocked = (mod) =>
    isModuleInStack(mod) ||
    isTutorSubjectByName(mod?.title) ||
    isTutorSubjectById(mod?.id);

  const shouldPrioritizeStackModules =
    !fromStackChoose &&
    (isApprovedInstitutional || effectiveSubscriptionStatus === "active") &&
    !!stackData;
  const getBmessenceStackIndex = (mod) => {
    if (!stackData || !mod) return Number.MAX_SAFE_INTEGER;
    const id = (mod.id || "").toString().trim();
    const title = (mod.title || "").toString().trim();
    const list = Array.isArray(stackData.bmessence) ? stackData.bmessence : [];
    const idx = list.findIndex((x) => {
      const s = (x || "").toString().trim();
      return s === id || s === title;
    });
    return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
  };
  const displayModules = useMemo(() => {
    let result = displayModulesBase;
    if (useStackBasedLock || shouldPrioritizeStackModules) {
      const inStack = displayModulesBase.filter((m) => isModuleInStack(m));
      const notInStack = displayModulesBase.filter((m) => !isModuleInStack(m));
      inStack.sort(
        (a, b) => getBmessenceStackIndex(a) - getBmessenceStackIndex(b),
      );
      result = [...inStack, ...notInStack];
    }
    if (isFreeTrialActive) {
      const open = result.filter((m) => isFreeTrialBmessenceTitle(m?.title));
      const rest = result.filter((m) => !isFreeTrialBmessenceTitle(m?.title));
      open.sort((a, b) => {
        const ai = FREE_TRIAL_ACCESSIBLE_BMESSENCE.findIndex(
          (t) =>
            (t || "").trim().toLowerCase() ===
            (a?.title || "").trim().toLowerCase(),
        );
        const bi = FREE_TRIAL_ACCESSIBLE_BMESSENCE.findIndex(
          (t) =>
            (t || "").trim().toLowerCase() ===
            (b?.title || "").trim().toLowerCase(),
        );
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      });
      result = [...open, ...rest];
    }
    if (hasLimitedAccess) {
      result = prioritizeBulkBmessence(result, bulkAccessConfig);
    }
    return result;
  }, [
    displayModulesBase,
    useStackBasedLock,
    shouldPrioritizeStackModules,
    stackData?.bmessence,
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

  const isModuleAccessible = (mod) => {
    if (applySeatCatalogItemLock) {
      return isBmessentialsAllowed(mod?.id, mod?.title) === true;
    }
    let accessible;
    if (
      isInstitutionalUser &&
      (accessOption === "device_focused" || accessOption === "course_focused")
    ) {
      accessible = false;
    } else if (
      isFreeTrialActive ||
      effectiveSubscriptionStatus === "free_trial" ||
      subscriptionPlan === "free_trial"
    ) {
      accessible =
        isFreeTrialBmessenceModule(mod) ||
        isModuleInFreeTrialAccess(
          mod,
          Array.isArray(stackData?.bmessence) ? stackData.bmessence : [],
          FREE_TRIAL_ACCESSIBLE_BMESSENCE,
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
    return checkBmessenceAccess(accessible, mod);
  };

  const showLockOnCardBase =
    subscriptionStatus != null &&
    !isApprovedInstitutional &&
    effectiveSubscriptionStatus !== "active" &&
    (isFreeTrialActive || effectiveSubscriptionStatus === "none");

  const showLockOnCard = (mod) => {
    // Taste: only the fixed guide is open; guests otherwise see everything locked
    if (tasteMode) {
      return mod?.id !== TASTE_CONFIG.guide.moduleId;
    }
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

  const openPdfForModule = (mod) => {
    if (!mod?.id) return;
    navigate(`/bmessence-series?tab=pdf&moduleId=${mod.id}`);
  };

  const markBmessenceActive = async (modId) => {
    if (!userId || !modId) return;
    try {
      const userDocRef = doc(firestore, "users", userId);
      await updateDoc(userDocRef, {
        active_bmessence: arrayUnion(modId),
      });
    } catch (err) {
      console.error("Error marking BMEssence active:", err);
    }
  };

  const handleCardClick = (mod) => {
    if (fromStackChoose) {
      const modTitle = (mod?.title || "").trim();
      if (!modTitle) return;
      setSelectedStackBmessence((prev) => {
        if (prev.includes(modTitle)) return prev.filter((t) => t !== modTitle);
        if (!isYearlyStackChoose && prev.length >= 13) return prev;
        return [...prev, modTitle];
      });
      return;
    }
    // Guests: any card → tasting menu (taste session can still open its guide)
    if (!userId && !tasteMode) {
      navigate(getTasteEntryPath() || "/taste");
      return;
    }
    if (
      !tasteMode &&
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
      !tasteMode &&
      !isInstitutionalUser &&
      !localStorage.getItem("institute") &&
      !isApprovedInstitutional &&
      effectiveSubscriptionStatus === "none"
    ) {
      navigate("/bme-preview");
      return;
    }
    if (!tasteMode && showLockOnCard(mod)) {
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
          : userId
            ? "paidCourse"
            : "loginRequired",
      );
      setShowDialog(true);
      return;
    }
    markBmessenceActive(mod.id);
    const hasPdf = !!(mod?.pdf?.pdfUrl || mod?.pdfUrl);
    if (hasPdf) openPdfForModule(mod);
    else navigate(`/bmessence-series?tab=series_detailed&moduleId=${mod.id}`);
  };

  const handleToggleSaveBmessence = async () => {
    const mid = moduleId || selectedPdfModule?.id;
    if (!userId || !mid) {
      toast.error("Please log in to save BMEssence.");
      return;
    }
    try {
      const userDocRef = doc(firestore, "users", userId);
      if (isSavedBmessence) {
        await updateDoc(userDocRef, {
          saved_bmessence: arrayRemove(mid),
        });
        setIsSavedBmessence(false);
        toast.success("BMEssence removed from favorites!");
      } else {
        await updateDoc(userDocRef, {
          saved_bmessence: arrayUnion(mid),
        });
        setIsSavedBmessence(true);
        toast.success("BMEssence added to favorites!");
      }
    } catch (err) {
      console.error("Error toggling saved BMEssence:", err);
      toast.error("Something went wrong.");
    }
  };

  const PDF_ZOOM_MIN = 0.5;
  const PDF_ZOOM_MAX = 2.5;
  const PDF_ZOOM_STEP = 0.25;
  const handlePdfZoomIn = () =>
    setPdfScale((prev) =>
      Math.min(
        PDF_ZOOM_MAX,
        Math.round((prev + PDF_ZOOM_STEP) * 100) / 100,
      ),
    );
  const handlePdfZoomOut = () =>
    setPdfScale((prev) =>
      Math.max(
        PDF_ZOOM_MIN,
        Math.round((prev - PDF_ZOOM_STEP) * 100) / 100,
      ),
    );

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
          <p className="home_head_beamer bmessence_series_page_title">
            The <span className="bmessence_title_bm">BM</span>
            <span className="bmessence_title_essence">Essence</span> Series
            <span>.</span>
          </p>
        </div>
      </div>
    </>
  );

  if (tab === "series_detailed") {
    const mod = selectedModule;
    const thumbUrl = mod?.thumbnailUrl || "";
    return (
      <>
        {pageHeader}
        <div className="series_detailed_container">
          <div className="the_bm_essentials_text_trianed">
            <div className="biomedial_engineer_video">
              <div className="biomdeial_new_logo">
                <div className="biomdeial_new_logo_mained">
                  <img src={logo} alt="" />
                </div>
              </div>
              {thumbUrl ? (
                <BlurUpImage src={thumbUrl} alt="" objectFit="cover" />
              ) : (
                <div className="bmessential_thumb_placeholder bmessential_thumb_placeholder_detailed" />
              )}
            </div>
            <div className="the_bm_essentials_text biomedial_eng_text">
              Why does Biomedical Engineering feel so much harder than it is.
            </div>

            <div className="the_bm_essentials_text_film_Started">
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
            </div>

            <div className="module_tab_content">
              {activeModuleTab === 1 && (
                <>
                  {stripHtml(mod?.moduleOverviewHtml || mod?.skillsHtml || "")
                    .length > 0 ? (
                    <div
                      className="start_modeule_button_clicked start_modeule_skills_html"
                      dangerouslySetInnerHTML={{
                        __html:
                          mod?.moduleOverviewHtml || mod?.skillsHtml || "",
                      }}
                    />
                  ) : (
                    <div className="start_modeule_button_clicked">
                      {mod?.description || ""}
                    </div>
                  )}
                </>
              )}
              {activeModuleTab === 2 && (
                <>
                  {(mod?.summary || "").trim().length > 0 ? (
                    <div className="start_modeule_button_clicked">
                      {mod.summary}
                    </div>
                  ) : (
                    <div
                      className="start_modeule_button_clicked start_modeule_skills_html"
                      dangerouslySetInnerHTML={{
                        __html: mod?.skillsHtml ?? "",
                      }}
                    />
                  )}
                </>
              )}
            </div>

            <div className="start_module_button_textss">
              <button
                type="button"
                onClick={() => {
                  if (mod?.pdf?.pdfUrl || mod?.pdfUrl) openPdfForModule(mod);
                  else navigate("/bmessence-series");
                }}
              >
                {mod?.pdf?.pdfUrl || mod?.pdfUrl
                  ? "Open PDF"
                  : "Back to guides"}
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (tab === "pdf") {
    const pdfModule = selectedPdfModule;
    const pdfUrl = pdfModule?.pdfUrl || pdfModule?.pdf?.pdfUrl;
    const pdfLoading = loading;
    const modulePageCountHint =
      pdfModule?.pageCount ?? pdfModule?.pdf?.pageCount ?? null;
    const pdfPageTotalRaw = pdfNumPages ?? modulePageCountHint ?? 0;
    const pdfPageTotal =
      tasteMode && pdfPageTotalRaw > 0
        ? Math.min(pdfPageTotalRaw, TASTE_CONFIG.guide.freePages)
        : pdfPageTotalRaw;
    const pdfError =
      !pdfLoading &&
      (pdfModules.length === 0
        ? "No PDF modules found."
        : pdfModule && !pdfUrl
          ? "No PDF to view."
          : null);

    const progressPercent =
      pdfPageTotal > 0
        ? Math.min(
            100,
            Math.round(((pdfCurrentPage + 1) / pdfPageTotal) * 100),
          )
        : 0;

    return (
      <>
        <Toaster position="bottom-center" reverseOrder={true} />
        {pageHeader}
        <div className="bmessence_pdf_toolbar_row">
          <div className="bmessence_pdf_zoom_group">
            <button
              type="button"
              className="bmessence_pdf_zoom_btn"
              onClick={handlePdfZoomOut}
              disabled={pdfScale <= PDF_ZOOM_MIN + 0.001}
              aria-label="Zoom out"
            >
              <FiZoomOut />
            </button>
            <span className="bmessence_pdf_zoom_label">
              {Math.round(pdfScale * 100)}%
            </span>
            <button
              type="button"
              className="bmessence_pdf_zoom_btn"
              onClick={handlePdfZoomIn}
              disabled={pdfScale >= PDF_ZOOM_MAX - 0.001}
              aria-label="Zoom in"
            >
              <FiZoomIn />
            </button>
          </div>
          <button
            type="button"
            className="bmessential_save_heart_btn"
            onClick={handleToggleSaveBmessence}
            aria-label={
              isSavedBmessence ? "Remove from favorites" : "Save BMEssence"
            }
            style={{
              color: isSavedBmessence ? "var(--secondColor)" : "white",
            }}
          >
            <FaHeart />
          </button>
        </div>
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
                  <div className="pdf-page">
                    <div
                      className={`pdf-object bmessence_pdf_scroll${
                        tasteMode ? " taste-guide-capped" : ""
                      }`}
                      ref={pdfScrollRef}
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      <React.Suspense
                        fallback={
                          <div className="bmessence_pdf_inline_loading">
                            Loading PDF...
                          </div>
                        }
                      >
                        <BmessencePdfLib
                          file={pdfUrl}
                          docKey={`${selectedPdfModule?.id || "pdf"}-${pdfUrl}`}
                          onLoadSuccess={onDocumentLoadSuccess}
                          onLoadError={onDocumentLoadError}
                          loading={
                            <div className="bmessence_pdf_inline_loading">
                              Loading PDF...
                            </div>
                          }
                          error={
                            <div className="bmessence_pdf_inline_loading">
                              Failed to load PDF.
                            </div>
                          }
                          pdfDocLoaded={pdfDocLoaded}
                          pdfNumPages={pdfNumPages}
                          tasteMode={tasteMode}
                          freePages={TASTE_CONFIG.guide.freePages}
                          selectedId={selectedPdfModule?.id}
                          pdfScale={pdfScale}
                          pdfBaseWidth={pdfBaseWidth}
                          setPageRef={setPdfPageRef}
                        />
                      </React.Suspense>
                    </div>
                  </div>
                </div>
              </div>
              {pdfPageTotal > 0 && (
                <div className="bmessence_pdf_progress_bar_row">
                  <button
                    type="button"
                    className="bmessence_pdf_nav_btn"
                    disabled={pdfCurrentPage <= 0 || !pdfDocLoaded}
                    onClick={() => scrollToPdfPage(pdfCurrentPage - 1)}
                  >
                    ‹ Prev
                  </button>
                  <span className="bmessence_pdf_page_info">
                    Page {pdfCurrentPage + 1} / {pdfPageTotal}
                  </span>
                  <div className="bmessence_pdf_progress_track">
                    <div
                      className="bmessence_pdf_progress_fill"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <span className="bmessence_pdf_progress_label">
                    {progressPercent}%
                  </span>
                  <button
                    type="button"
                    className="bmessence_pdf_nav_btn"
                    disabled={
                      !pdfDocLoaded ||
                      pdfCurrentPage >=
                        (tasteMode
                          ? TASTE_CONFIG.guide.freePages - 1
                          : pdfPageTotal - 1)
                    }
                    onClick={() => scrollToPdfPage(pdfCurrentPage + 1)}
                  >
                    Next ›
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        <CourseNotebook courseId={moduleId || selectedPdfModule?.id} />
      </>
    );
  }

  const clientIntro =
    "The world's first complete professional intelligence system built exclusively for biomedical engineers — 162+ masterclass guides that tear open every major medical device at the engineering level, expose exactly why most BMEs never cross from technical competence into commercial authority, and hand you complete mastery of this industry's machinery — how its devices work, how its money moves, how its markets operate, and how its careers are built — so that you understand and control this industry from all 4 aspects, its devices, its money, its power & its politics.";

  return (
    <>
      <Toaster position="bottom-center" reverseOrder={true} />
      {pageHeader}
     
      {fromStackChoose && (
        <DraggableStackChooseModal>
          <p className="stack-choose-modal-title">
            {isYearlyStackChoose
              ? "Choose BMEssence for your stack"
              : "Choose 13 BMEssence to complete your stack"}
          </p>
          <p className="stack-choose-modal-counter">
            <span className="stack-choose-modal-current">
              {selectedStackBmessence.length}
            </span>
            /
            <span className="stack-choose-modal-total">
              {isYearlyStackChoose ? "—" : "13"}
            </span>
          </p>
          {(isYearlyStackChoose
            ? true
            : selectedStackBmessence.length === 13) && (
            <button
              type="button"
              className="stack-choose-modal-continue"
              onClick={handleStackChooseBMEssenceContinue}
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
                      setSelectedFilterId((prev) =>
                        prev === f.id ? null : f.id,
                      )
                    }
                  >
                    {f.name}
                  </button>
                ))}
          </div>
        </div>

        <div className="bmessential_colus_set_mainned bmessence-series-cards-grid">
          {loading ? (
            [...Array(8)].map((_, i) => (
              <div
                key={i}
                className={`bmessential_colus_set bmessence-series-card ${i % 2 === 0 ? "bmessence-series-card--stripe-blue" : "bmessence-series-card--stripe-purple"}`}
              >
                <div className="bmessence-series-card-title bmessential_shimmer" />
                <div className="bmessential_Why_does_box bmessence-series-card-media bmessential_shimmer" />
                <div className="bmessence-series-card-desc bmessential_shimmer" />
                <div className="bmessence-series-card-subdesc bmessential_shimmer" />
              </div>
            ))
          ) : displayModules.length === 0 ? (
            <p className="bmessential_no_data_message">
              No guides to show for this filter.
            </p>
          ) : (
            displayModules.slice(0, catalogVisibleCount).map((mod, index) => {
              const modTitle = (mod?.title || "").trim();
              const overviewHtml =
                mod?.moduleOverviewHtml || mod?.skillsHtml || "";
              const summaryText = (mod?.summary || "").trim();
              return (
                <BmessenceSeriesCard
                  key={mod.id}
                  mod={mod}
                  stripeClass={
                    index % 2 === 0
                      ? "bmessence-series-card--stripe-blue"
                      : "bmessence-series-card--stripe-purple"
                  }
                  showLock={fromStackChoose ? false : showLockOnCard(mod)}
                  isStackSelected={
                    fromStackChoose && selectedStackBmessence.includes(modTitle)
                  }
                  isUserSaved={isSavedBmessenceInUserDoc(mod)}
                  showFocusPin={
                    canShowYearlyFocusBadge && isModuleInStack(mod)
                  }
                  isTroubleshootingFilter={isTroubleshootingFilter}
                  staticCopy={
                    BMESSENCE_STATIC_CARD_COPY[
                      index % BMESSENCE_STATIC_CARD_COPY.length
                    ]
                  }
                  hasCustomOverview={stripHtml(overviewHtml).length > 0}
                  overviewHtml={overviewHtml}
                  hasCustomSummary={summaryText.length > 0}
                  summaryText={summaryText}
                  eagerImage={index < 8}
                  onClick={() => handleCardClick(mod)}
                />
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

        {/* <div className="bmessence-series-unlock-wrap">
          <button type="button" className="bmessence-series-unlock-btn">
            Unlock All 162+ Guides
          </button>
        </div> */}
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
                    : "Not in your Stack"}
              </h2>
            </div>
            <div className="congratsDilogText">
              <p>
                {dialogType === "stackLocked"
                  ? "This content is not available for your current access."
                  : dialogType === "loginRequired"
                    ? "Please log in to access this content."
                    : "This BMEssence Guide is not part of your assigned stack. Only Guides in your stack are available to open."}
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
                    Ok
                  </button>
                 
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <NewHomeFooter />
    </>
  );
};

export default BmessenceSeries;
