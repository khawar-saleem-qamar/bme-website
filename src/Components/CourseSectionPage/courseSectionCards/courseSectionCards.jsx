import "./courseSectionCards.css";
import "../../StackChooseModal/stackChooseModal.css";
import DraggableStackChooseModal from "../../StackChooseModal/DraggableStackChooseModal";
import CourseSearchTabs from "../courseSearchComp/courseSearchTabs";
import { Fragment, useRef, useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import SearchBar from "../courseSearchComp/courseSearchBar";
import ProductTour from "../../../customComponents/ProductTour/ProductTour";
import { useUserPrebuildStack } from "../../../hooks/useUserPrebuildStack";
import { useFreeTrialStackConfig } from "../../../hooks/useFreeTrialStackConfig";
import { useApprovedInstitutional } from "../../../hooks/useApprovedInstitutional";
import { useInstitutionalAccessOption } from "../../../hooks/useInstitutionalAccessOption";
import { useBulkUserAccess } from "../../../hooks/useBulkUserAccess";
import { useSeatStudentContentLock } from "../../../hooks/useSeatStudentContentLock";
import { useTutorEnrolledSubjects } from "../../../hooks/useTutorEnrolledSubjects";
import { prioritizeBulkCourses, resolveContentSubscriptionStatus } from "../../../utils/bulkAccessUtils";
import { shouldBlockContentOpenForTrialUpsell } from "../../../utils/freeTrialUpsell";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import {
  FREE_TRIAL_ACCESSIBLE_COURSES,
  isFreeTrialCourseId,
} from "../../../utils/freeTrialContent";
import {
  ORDERED_COURSES,
  YEAR_COURSE_MAP,
} from "../../../utils/courseCatalogOrder";
import {
  getCourseDisplayTitle,
  findOrderedCourseIndexForDoc,
  isTitleInList,
  courseDocMatchesTitleList,
  courseTitlesMatch,
} from "../../../utils/courseTitles";
import TruncatedHoverText from "../../../customComponents/TruncatedHoverText/TruncatedHoverText";
import {
  exitStackOnboarding,
  getStackChooseNavigateOpts,
  getStackChooseWizardStep,
  isSacredStackOnboardingPlan,
  loadStackChooseSelections,
  saveStackChooseSelections,
  setStackChooseWizardStep,
} from "../../../utils/stackOnboarding";
import { openLockedItemUpsellIfNeeded } from "../../../utils/lockedItemUpsell";
import {
  CATALOG_PAGE_SIZE,
  fetchCatalogAllPaged,
  readCatalogCache,
  writeCatalogCache,
  useCatalogVisibleWindow,
} from "../../../utils/catalogInfiniteScroll";
import "../../../utils/catalogInfiniteScroll.css";
import pin from "../../../assets/pin.webp";

gsap.registerPlugin(ScrollTrigger);

// Fixed grid order keys (display names stay live from Firestore)
const orderedCourses = ORDERED_COURSES;
const yearCourseMap = YEAR_COURSE_MAP;
const freeTrialAccessibleCourses = FREE_TRIAL_ACCESSIBLE_COURSES;

export default function CourseSectionCards({
  fromStackChoose = false,
  stackId: stackIdProp = null,
}) {
  const [searchParams] = useSearchParams();
  const [courseData, setCourseData] = useState([]);
  const [expertiesCourse, setExpertiesCourse] = useState([]);
  const [filteredCourses, setFilteredCourses] = useState([]);
  const [filteredExpertiesCourses, setFilteredExpertiesCourses] = useState([]);
  const [activeTab, setActiveTab] = useState(1);
  const [selectedStackCourses, setSelectedStackCourses] = useState([]);
  const [selectedStackExpertiseList, setSelectedStackExpertiseList] = useState(
    [],
  );
  const [activeFilterTab, setActiveFilterTab] = useState("all");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [showContent, setShowContent] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [completedCourses, setCompletedCourses] = useState([]);
  const [completedCoursesQuizRequired, setCompletedCoursesQuizRequired] =
    useState([]);
  const [activeCourses, setActiveCourses] = useState([]);
  const [showQuizDialog, setShowQuizDialog] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [dialogType, setDialogType] = useState("");
  const [showDialog, setShowDialog] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const navigate = useNavigate();
  const cardRefs = useRef([]);
  const userId = localStorage.getItem("uid");
  const { stackData, subscriptionPlan, isCustomStack } = useUserPrebuildStack();
  useFreeTrialStackConfig();
  const isYearlyStackChoose = fromStackChoose && subscriptionPlan === "yearly";
  const { isApprovedInstitutional } = useApprovedInstitutional();
  const { isInstitutionalUser, accessOption } = useInstitutionalAccessOption();
  const { checkCourseAccess, hasLimitedAccess, bulkAccessConfig } =
    useBulkUserAccess();
  const {
    applySeatCatalogItemLock,
    mustUseLectureAssignmentsOnly,
    isCourseAllowed: isSeatCourseAllowed,
    loading: seatAccessLoading,
  } = useSeatStudentContentLock();
  const { isTutorSubjectByName, isTutorSubjectById } = useTutorEnrolledSubjects();
  // Seat students without personal subscription must NOT inherit org "approved" as full access
  // (stack seats excluded — they use useStackBasedLock instead).
  const effectiveSubscriptionStatus =
    applySeatCatalogItemLock || mustUseLectureAssignmentsOnly
      ? "none"
      : isApprovedInstitutional
        ? "active"
        : subscriptionStatus;
  // Stack-based lock: institutional = prebuild/scratch only; individual = any stack except yearly custom (yearly custom = arrange only, no lock).
  const useStackBasedLock =
    stackData &&
    (stackData.courses?.length > 0 || stackData.expertiseCourse) &&
    (isInstitutionalUser
      ? accessOption !== "full_platform" &&
        accessOption !== "device_focused" &&
        accessOption !== "course_focused" &&
        accessOption !== "bmessentials_focused"
      : subscriptionPlan !== "yearly" || !isCustomStack);
  const canShowYearlyFocusBadge =
    !fromStackChoose &&
    subscriptionPlan === "yearly" &&
    effectiveSubscriptionStatus === "active" &&
    !useStackBasedLock;

  const tourSteps = [
    {
      // selector: '.oddCourseSectionCards',
      title: "Welcome to your learning hub!",
      description:
        "Here, you’ll find all of our featured biomedical engineering courses",
      completePage: true,
      scrollPrecentage: 0,
    },

    {
      selector: ".coursesTabsNew",
      title: "",
      description:
        "Use the filters at the top to browse by your preferred sorting style.",
      position: "bottom",
    },
    {
      selector: ".courseSearchBarN",
      title:
        "Prefer searching? Just type in the course name or keyword in the search bar.",
      description: "",
      position: "top",
    },
    {
      selector: ".courseSearchBarTabs",
      title:
        "Your full BME course curriculum falls under Master Biomedical Engineering, and your 1-of-1 custom courses fall under Expand Your Expertise",
      description: "",
      position: "top",
    },
    {
      selector: ".courseSectionCard:nth-child(1)",
      title:
        "•	Press on any course card to dive in and start mastering the Art of Biomedical engineering",
      description: "",
      position: "right",
    },
  ];

  // Function to mark the course page tour as completed in Firestore
  const markTourCompleted = async () => {
    if (!userId) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(userTutorialDocRef, { CoursePage: true }, { merge: true });
      console.log("CoursePage tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking course page tour as completed:", error);
    }
  };

  // Function to set CoursePage to true when tour starts
  const markTourStarted = async () => {
    if (!userId) {
      console.error("No user ID found when marking tour started");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(userTutorialDocRef, { CoursePage: true }, { merge: true });
      console.log("CoursePage field set to true when tour started");
    } catch (error) {
      console.error("Error setting CoursePage to true:", error);
    }
  };

  // Check tour status from userTutorials collection
  useEffect(() => {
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
          setShowTour(!tutorialData.CoursePage);
          console.log("Show tour set to:", !tutorialData.CoursePage);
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
  }, [userId]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Tour is starting for user:", userId);
      markTourStarted();
    } else {
      console.log("Tour is not shown for user:", userId);
    }
  }, [showTour, userId]);

  // Fetch courses and user's course status
  useEffect(() => {
    const fetchCourses = async () => {
      setIsLoading(true);
      try {
        let completedCourseIds = [];
        let quizRequiredCourseIds = [];
        let activeCourseIds = [];
        let subscription = null;
        let freeTrialExpired = false;

        const userId = localStorage.getItem("uid");
        if (userId) {
          const userDocRef = doc(firestore, "users", userId);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            completedCourseIds = userData.completedCourses || [];
            quizRequiredCourseIds = userData.completedCoursesQuizRequired || [];
            activeCourseIds = userData.activeCourses || [];
            subscription = userData.subscriptionPlan;
            freeTrialExpired = userData.freeTrialExpired || false;
          }
        }

        setCompletedCourses(completedCourseIds);
        setCompletedCoursesQuizRequired(quizRequiredCourseIds);
        setActiveCourses(activeCourseIds);

        // Determine subscription status
        const status = resolveContentSubscriptionStatus(
          subscription,
          freeTrialExpired,
        );
        const isActiveSubscription = status === "active";
        const isFreeTrial = status === "free_trial";

        setSubscriptionStatus(status);
        setIsFreeTrialActive(isFreeTrial);

        const cacheKey = `courses_hub_v1_${isFreeTrial ? "trial" : "full"}`;
        const cached = readCatalogCache(cacheKey);
        if (cached?.regularCourses && cached?.expertiseCourses) {
          setCourseData(cached.regularCourses);
          setFilteredCourses(cached.regularCourses);
          setExpertiesCourse(cached.expertiseCourses);
          setFilteredExpertiesCourses(cached.expertiseCourses);
          window.scrollTo({
            top: 70,
            behavior: "smooth",
          });
          return;
        }

        const courseDocs = await fetchCatalogAllPaged({
          firestore,
          collectionName: "courses",
        });
        let regularCourses = courseDocs
          .filter((docSnap) => docSnap.data().isDeleted !== true)
          .map((docSnap) => {
            const data = docSnap.data();
            const title = getCourseDisplayTitle(data);
            return {
              id: docSnap.id,
              title,
              description: data.description,
              icon: data.icon || "default-icon-url",
              order: findOrderedCourseIndexForDoc(data, orderedCourses),
              orderKey: data.orderKey || "",
              previousTitles: Array.isArray(data.previousTitles)
                ? data.previousTitles
                : [],
              course: data.course || "",
              courseTitle: data.courseTitle || "",
              year: data.year || "",
              categories: data.categories || [],
            };
          })
          .filter((course) => course.order !== -1); // Only include courses in orderedCourses

        // Sort courses based on subscription status
        if (isFreeTrial) {
          regularCourses = [
            ...regularCourses.filter((course) =>
              courseDocMatchesTitleList(course, freeTrialAccessibleCourses),
            ),
            ...regularCourses
              .filter(
                (course) =>
                  !courseDocMatchesTitleList(
                    course,
                    freeTrialAccessibleCourses,
                  ),
              )
              .sort((a, b) => a.order - b.order),
          ];
        } else {
          regularCourses = regularCourses.sort((a, b) => a.order - b.order);
        }

        setCourseData(regularCourses);
        setFilteredCourses(regularCourses);

        const expertiseDocs = await fetchCatalogAllPaged({
          firestore,
          collectionName: "expertiesCourse",
        });
        const expertiseCourses = expertiseDocs
          .filter((docSnap) => docSnap.data().isDeleted !== true)
          .map((docSnap) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              title: getCourseDisplayTitle(data) || data.title || "",
              description: data.description,
              icon: data.icon || "default-icon-url",
              order: data.order || 0,
              year: data.year || "",
              categories: data.categories || [],
              course: data.course || "",
              courseTitle: data.courseTitle || "",
              orderKey: data.orderKey || "",
              previousTitles: Array.isArray(data.previousTitles)
                ? data.previousTitles
                : [],
            };
          })
          .sort((a, b) => a.order - b.order);
        setExpertiesCourse(expertiseCourses);
        setFilteredExpertiesCourses(expertiseCourses);

        writeCatalogCache(cacheKey, {
          regularCourses,
          expertiseCourses,
        });

        window.scrollTo({
          top: 70,
          behavior: "smooth",
        });
      } catch (error) {
        console.error("Error fetching courses:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourses();
  }, []);

  // Stack-choose mode: init from persisted progress when returning / reconnecting
  useEffect(() => {
    if (!fromStackChoose) return;
    try {
      const parsed = loadStackChooseSelections();
      if (parsed && Array.isArray(parsed.courses)) {
        setSelectedStackCourses(
          isYearlyStackChoose
            ? parsed.courses || []
            : (parsed.courses || []).slice(0, 4),
        );
        const expertiseRaw = parsed.expertise;
        const expertiseList = Array.isArray(expertiseRaw)
          ? expertiseRaw
          : expertiseRaw
            ? [expertiseRaw]
            : [];
        setSelectedStackExpertiseList(
          isYearlyStackChoose ? expertiseList : expertiseList.slice(0, 1),
        );
      }
      const step = getStackChooseWizardStep()?.step;
      if (step === "expertise") {
        setActiveTab(2);
      } else {
        setStackChooseWizardStep("courses", stackIdProp);
      }
    } catch (_) {}
  }, [fromStackChoose, isYearlyStackChoose, stackIdProp]);

  // Stack-choose: Continue from courses (4/4 or yearly: any number) → switch to expertise tab
  const handleStackChooseCoursesContinue = () => {
    if (!fromStackChoose) return;
    if (!isYearlyStackChoose && selectedStackCourses.length !== 4) return;
    // Persist courses early so reconnect can resume on expertise tab
    const existing = loadStackChooseSelections() || {};
    saveStackChooseSelections({
      ...existing,
      courses: selectedStackCourses,
      expertise: existing.expertise ?? (isYearlyStackChoose ? [] : ""),
      devices: Array.isArray(existing.devices) ? existing.devices : [],
      bmessentials: Array.isArray(existing.bmessentials)
        ? existing.bmessentials
        : [],
      bmessence: Array.isArray(existing.bmessence) ? existing.bmessence : [],
      ...(stackIdProp ? { stackId: stackIdProp } : {}),
    });
    setStackChooseWizardStep("expertise", stackIdProp);
    setActiveTab(2);
  };

  // Stack-choose: Continue from expertise (1/1 or yearly: any number including none) → save and go to device-library
  const handleStackChooseExpertiseContinue = () => {
    if (!fromStackChoose) return;
    if (!isYearlyStackChoose && selectedStackExpertiseList.length < 1) return;
    const payload = {
      courses: selectedStackCourses,
      expertise: isYearlyStackChoose
        ? selectedStackExpertiseList
        : selectedStackExpertiseList[0] || "",
      devices: [],
      bmessentials: [],
      bmessence: [],
      ...(stackIdProp ? { stackId: stackIdProp } : {}),
    };
    saveStackChooseSelections(payload);
    setStackChooseWizardStep("devices", stackIdProp);
    navigate(
      stackIdProp
        ? `/device-library?from=stack-choose&stackId=${stackIdProp}`
        : "/device-library?from=stack-choose",
      getStackChooseNavigateOpts(subscriptionPlan),
    );
  };

  // Handle tab changes from CourseSearchTabs
  const handleFilterTabChange = (tabId, description) => {
    setActiveFilterTab(tabId);
    setCategoryDescription(description);
  };

  // Apply filters based on activeTab and activeFilterTab
  useEffect(() => {
    const applyFilters = () => {
      if (activeTab === 2) {
        // Show expertise courses, fallback to all if no matches
        let filteredExperties = expertiesCourse;

        if (activeFilterTab.startsWith("year-")) {
          const yearCourses = yearCourseMap[activeFilterTab] || [];
          filteredExperties = expertiesCourse.filter(
            (course) =>
              courseDocMatchesTitleList(course, yearCourses) ||
              course.year === activeFilterTab.replace("year-", "") + " Year",
          );
          if (filteredExperties.length === 0) {
            filteredExperties = expertiesCourse;
          }
        } else if (activeFilterTab !== "all") {
          filteredExperties = expertiesCourse.filter((course) =>
            course.categories.includes(activeFilterTab),
          );
          if (filteredExperties.length === 0) {
            filteredExperties = expertiesCourse;
          }
        }

        // Prebuild stack: show stack expertise course first (prioritize only)
        if (stackData?.expertiseCourse) {
          const expertTitle = (stackData.expertiseCourse || "").trim();
          const match = filteredExperties.find(
            (c) =>
              c.title &&
              (courseTitlesMatch(c.title, expertTitle) ||
                courseDocMatchesTitleList(c, [expertTitle])),
          );
          if (match) {
            filteredExperties = [
              match,
              ...filteredExperties.filter((c) => c.id !== match.id),
            ];
          }
        }

        if (hasLimitedAccess) {
          filteredExperties = prioritizeBulkCourses(
            filteredExperties,
            bulkAccessConfig,
          );
        }

        setFilteredCourses([]);
        setFilteredExpertiesCourses(filteredExperties);
      } else {
        // Show regular courses
        let filteredRegular = courseData;

        if (activeFilterTab.startsWith("year-")) {
          const yearCourses = yearCourseMap[activeFilterTab] || [];
          filteredRegular = courseData.filter(
            (course) =>
              courseDocMatchesTitleList(course, yearCourses) ||
              course.year === activeFilterTab.replace("year-", "") + " Year",
          );
        } else if (activeFilterTab !== "all") {
          filteredRegular = courseData.filter((course) =>
            course.categories.includes(activeFilterTab),
          );
        }

        // Reapply sorting for filtered courses during free trial
        if (isFreeTrialActive) {
          filteredRegular = [
            ...filteredRegular.filter((course) =>
              courseDocMatchesTitleList(course, freeTrialAccessibleCourses),
            ),
            ...filteredRegular
              .filter(
                (course) =>
                  !courseDocMatchesTitleList(
                    course,
                    freeTrialAccessibleCourses,
                  ),
              )
              .sort((a, b) => a.order - b.order),
          ];
        } else {
          filteredRegular = filteredRegular.sort((a, b) => a.order - b.order);
        }

        // Prebuild stack: show stack courses first in the same order as in the stack document
        if (stackData?.courses?.length) {
          const stackTitles = stackData.courses.map((t) => (t || "").trim());
          const inStack = filteredRegular.filter((c) =>
            stackTitles.some(
              (t) =>
                t &&
                (courseDocMatchesTitleList(c, [t]) ||
                  courseTitlesMatch(c.title, t)),
            ),
          );
          const notInStack = filteredRegular.filter(
            (c) =>
              !stackTitles.some(
                (t) =>
                  t &&
                  (courseDocMatchesTitleList(c, [t]) ||
                    courseTitlesMatch(c.title, t)),
              ),
          );
          inStack.sort((a, b) => {
            const aIdx = stackTitles.findIndex(
              (t) =>
                courseDocMatchesTitleList(a, [t]) ||
                courseTitlesMatch(t, a.title),
            );
            const bIdx = stackTitles.findIndex(
              (t) =>
                courseDocMatchesTitleList(b, [t]) ||
                courseTitlesMatch(t, b.title),
            );
            return (aIdx === -1 ? 9999 : aIdx) - (bIdx === -1 ? 9999 : bIdx);
          });
          filteredRegular = [...inStack, ...notInStack];
        }

        if (hasLimitedAccess) {
          filteredRegular = prioritizeBulkCourses(
            filteredRegular,
            bulkAccessConfig,
          );
        }

        setFilteredCourses(filteredRegular);
        setFilteredExpertiesCourses([]);
      }
    };

    applyFilters();
  }, [
    activeFilterTab,
    activeTab,
    courseData,
    expertiesCourse,
    isFreeTrialActive,
    stackData,
    hasLimitedAccess,
    bulkAccessConfig,
  ]);

  // Handle search with filters
  const handleSearch = (query) => {
    const lowerCaseQuery = query.toLowerCase();

    if (activeTab === 2) {
      let filteredExperties = expertiesCourse;

      if (activeFilterTab.startsWith("year-")) {
        const yearCourses = yearCourseMap[activeFilterTab] || [];
        filteredExperties = expertiesCourse.filter(
          (course) =>
            (isTitleInList(course.title, yearCourses) ||
              course.year === activeFilterTab.replace("year-", "") + " Year") &&
            course.title.toLowerCase().includes(lowerCaseQuery),
        );
        if (filteredExperties.length === 0) {
          filteredExperties = expertiesCourse.filter((course) =>
            course.title.toLowerCase().includes(lowerCaseQuery),
          );
        }
      } else if (activeFilterTab !== "all") {
        filteredExperties = expertiesCourse.filter(
          (course) =>
            course.categories.includes(activeFilterTab) &&
            course.title.toLowerCase().includes(lowerCaseQuery),
        );
        if (filteredExperties.length === 0) {
          filteredExperties = expertiesCourse.filter((course) =>
            course.title.toLowerCase().includes(lowerCaseQuery),
          );
        }
      } else {
        filteredExperties = expertiesCourse.filter((course) =>
          course.title.toLowerCase().includes(lowerCaseQuery),
        );
      }

      if (stackData?.expertiseCourse) {
        const expertTitle = (stackData.expertiseCourse || "").trim();
        const match = filteredExperties.find(
          (c) =>
            c.title &&
            (courseTitlesMatch(c.title, expertTitle) ||
              courseDocMatchesTitleList(c, [expertTitle])),
        );
        if (match) {
          filteredExperties = [
            match,
            ...filteredExperties.filter((c) => c.id !== match.id),
          ];
        }
      }

      if (hasLimitedAccess) {
        filteredExperties = prioritizeBulkCourses(
          filteredExperties,
          bulkAccessConfig,
        );
      }

      setFilteredCourses([]);
      setFilteredExpertiesCourses(filteredExperties);
    } else {
      let filteredRegular = courseData;

      if (activeFilterTab.startsWith("year-")) {
        const yearCourses = yearCourseMap[activeFilterTab] || [];
        filteredRegular = courseData.filter(
          (course) =>
            (courseDocMatchesTitleList(course, yearCourses) ||
              course.year === activeFilterTab.replace("year-", "") + " Year") &&
            course.title.toLowerCase().includes(lowerCaseQuery),
        );
      } else if (activeFilterTab !== "all") {
        filteredRegular = courseData.filter(
          (course) =>
            course.categories.includes(activeFilterTab) &&
            course.title.toLowerCase().includes(lowerCaseQuery),
        );
      } else {
        filteredRegular = courseData.filter((course) =>
          course.title.toLowerCase().includes(lowerCaseQuery),
        );
      }

      if (isFreeTrialActive) {
        filteredRegular = [
          ...filteredRegular.filter((course) =>
            courseDocMatchesTitleList(course, freeTrialAccessibleCourses),
          ),
          ...filteredRegular
            .filter(
              (course) =>
                !courseDocMatchesTitleList(
                  course,
                  freeTrialAccessibleCourses,
                ),
            )
            .sort((a, b) => a.order - b.order),
        ];
      } else {
        filteredRegular = filteredRegular.sort((a, b) => a.order - b.order);
      }

      if (stackData?.courses?.length) {
        const stackTitles = stackData.courses.map((t) => (t || "").trim());
        const inStack = filteredRegular.filter((c) =>
          stackTitles.some((t) => t && c.title && courseTitlesMatch(c.title, t)),
        );
        const notInStack = filteredRegular.filter(
          (c) =>
            !stackTitles.some(
              (t) => t && c.title && courseTitlesMatch(c.title, t),
            ),
        );
        inStack.sort((a, b) => {
          const aTitle = (a.title || "").trim();
          const bTitle = (b.title || "").trim();
          const aIdx = stackTitles.findIndex((t) =>
            courseTitlesMatch(t, aTitle),
          );
          const bIdx = stackTitles.findIndex((t) =>
            courseTitlesMatch(t, bTitle),
          );
          return (aIdx === -1 ? 9999 : aIdx) - (bIdx === -1 ? 9999 : bIdx);
        });
        filteredRegular = [...inStack, ...notInStack];
      }

      if (hasLimitedAccess) {
        filteredRegular = prioritizeBulkCourses(
          filteredRegular,
          bulkAccessConfig,
        );
      }

      setFilteredCourses(filteredRegular);
      setFilteredExpertiesCourses([]);
    }
  };

  const chunkCards = (array, size) => {
    const result = [];
    for (let i = 0; i < array.length; i += size) {
      result.push(array.slice(i, i + size));
    }
    return result;
  };

  const getCardsPerRow = () => {
    if (window.innerWidth <= 750) return 2;
    if (window.innerWidth <= 950) return 3;
    return 4;
  };

  const [cardsPerRow, setCardsPerRow] = useState(getCardsPerRow());

  useEffect(() => {
    const handleResize = () => {
      setCardsPerRow(getCardsPerRow());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Seat students: assigned (unlocked) courses first, locked courses after
  const displayCourses = useMemo(() => {
    if (
      !(applySeatCatalogItemLock || mustUseLectureAssignmentsOnly) ||
      seatAccessLoading
    ) {
      return filteredCourses;
    }
    const unlocked = [];
    const locked = [];
    for (const course of filteredCourses) {
      if (isSeatCourseAllowed(course.id, course.title) === true) {
        unlocked.push(course);
      } else {
        locked.push(course);
      }
    }
    return [...unlocked, ...locked];
  }, [
    filteredCourses,
    applySeatCatalogItemLock,
    mustUseLectureAssignmentsOnly,
    seatAccessLoading,
    isSeatCourseAllowed,
  ]);

  const displayExpertiseCourses = useMemo(() => {
    if (
      !(applySeatCatalogItemLock || mustUseLectureAssignmentsOnly) ||
      seatAccessLoading
    ) {
      return filteredExpertiesCourses;
    }
    const unlocked = [];
    const locked = [];
    for (const course of filteredExpertiesCourses) {
      if (isSeatCourseAllowed(course.id, course.title) === true) {
        unlocked.push(course);
      } else {
        locked.push(course);
      }
    }
    return [...unlocked, ...locked];
  }, [
    filteredExpertiesCourses,
    applySeatCatalogItemLock,
    mustUseLectureAssignmentsOnly,
    seatAccessLoading,
    isSeatCourseAllowed,
  ]);

  const activeDisplayLength =
    activeTab === 1 ? displayCourses.length : displayExpertiseCourses.length;
  const catalogResetKey = `${activeTab}|${activeFilterTab}`;
  const { visibleCount, hasMoreVisible, sentinelRef: catalogSentinelRef } =
    useCatalogVisibleWindow({
      itemCount: activeDisplayLength,
      pageSize: CATALOG_PAGE_SIZE,
      resetKey: catalogResetKey,
      enabled: !isLoading,
    });

  const cardChunks = chunkCards(
    displayCourses.slice(0, visibleCount),
    cardsPerRow,
  );
  const expertiesChunk = chunkCards(
    displayExpertiseCourses.slice(0, visibleCount),
    cardsPerRow,
  );
  const shimmerRows = 3;

  useEffect(() => {
    const validCards = cardRefs.current.filter(
      (card) => card !== null && card !== undefined,
    );

    validCards.forEach((card, index) => {
      gsap.fromTo(
        card,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          ease: "power2.out",
          scrollTrigger: {
            trigger: card,
            start: "top 80%",
            toggleActions: "play none none none",
          },
          delay: index * 0.02,
        },
      );

      const onMouseEnter = () => {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          return;
        }
        gsap.to(card, { scale: 1.05, duration: 0.3, ease: "power2.out" });
      };

      const onMouseLeave = () => {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          return;
        }
        gsap.to(card, { scale: 1, duration: 0.3, ease: "power2.out" });
      };

      card.addEventListener("mouseenter", onMouseEnter);
      card.addEventListener("mouseleave", onMouseLeave);
    });

    return () => {
      validCards.forEach((card) => {
        ScrollTrigger.getAll().forEach((st) => st.kill());
        if (card) {
          card.removeEventListener("mouseenter", () => {});
          card.removeEventListener("mouseleave", () => {});
        }
      });
    };
  }, [activeTab, displayCourses, displayExpertiseCourses]);

  const handleTabClick = (tabIndex) => {
    if (activeTab !== tabIndex) {
      setShowContent(false);
      setTimeout(() => {
        setActiveTab(tabIndex);
        setShowContent(true);
      }, 200);
    }
  };

  useEffect(() => {
    const tab = (searchParams.get("tab") || "").toLowerCase();
    if (tab === "expertise" || tab === "expand-expertise") {
      setActiveTab(2);
    }
  }, [searchParams]);

  const checkActiveCourse = async (courseId) => {
    const userId = localStorage.getItem("uid");
    if (!userId) {
      console.error("User ID not found in localStorage");
      return false;
    }

    try {
      const userDocRef = doc(firestore, "users", userId);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const activeCourses = userData.activeCourses || [];
        const courses = userData.courses || [];
        return activeCourses.includes(courseId) || courses.includes(courseId);
      } else {
        console.error("User document not found");
        return false;
      }
    } catch (error) {
      console.error("Error checking active courses:", error);
      return false;
    }
  };

  const isCourseAccessible = (courseTitle, isExpertiseTab, courseId) => {
    // Seat / CSV students: assignment-only, unless full_platform / course_focused
    // (license-valid) unlocks the course catalog via useSeatStudentContentLock.
    if (applySeatCatalogItemLock || mustUseLectureAssignmentsOnly) {
      if (seatAccessLoading) return false;
      return isSeatCourseAllowed(courseId, courseTitle) === true;
    }
    let accessible;
    if (
      isInstitutionalUser &&
      (accessOption === "device_focused" ||
        accessOption === "bmessentials_focused" ||
        accessOption === "course_focused" ||
        accessOption === "no_access")
    ) {
      // course_focused without personal subscription is handled above;
      // if we reach here they have a subscription / non-seat path.
      accessible = accessOption === "course_focused";
    } else if (isFreeTrialActive) {
      // Free trial: exactly the 2 starter courses (ids + allowlist). No extra
      // stack/tutor unlocks — "Medical Imaging" must not open as Physics.
      const live = isExpertiseTab
        ? (expertiesCourse || []).find((c) => c.id === courseId)
        : (courseData || []).find((c) => c.id === courseId);
      accessible =
        isFreeTrialCourseId(courseId) ||
        courseDocMatchesTitleList(
          live || courseTitle,
          freeTrialAccessibleCourses,
        );
    } else if (useStackBasedLock) {
      const live = isExpertiseTab
        ? (expertiesCourse || []).find((c) => c.id === courseId)
        : (courseData || []).find((c) => c.id === courseId);
      const title = (courseTitle || live?.title || "").trim();
      if (isExpertiseTab) {
        const expertList = stackData?.expandCourseList?.length
          ? stackData.expandCourseList
          : stackData?.expertiseCourse
            ? [stackData.expertiseCourse]
            : [];
        accessible = expertList.some((t) =>
          live
            ? courseDocMatchesTitleList(live, [t])
            : courseTitlesMatch(t, title),
        );
      } else {
        accessible =
          Array.isArray(stackData?.courses) &&
          stackData.courses.some((t) =>
            live
              ? courseDocMatchesTitleList(live, [t])
              : courseTitlesMatch(t, title),
          );
      }
      if (!accessible) {
        accessible =
          isTutorSubjectByName(title) || isTutorSubjectById(courseId);
      }
    } else if (isApprovedInstitutional || effectiveSubscriptionStatus === "active") {
      accessible = true;
    } else {
      accessible = false;
    }
    return checkCourseAccess(accessible, { id: courseId, title: courseTitle });
  };

  const handleQuizNavigation = () => {
    if (selectedCourse) {
      const safeTitle = selectedCourse.title.replace(/\//g, "-");
      setShowQuizDialog(false);
      setSelectedCourse(null);
      navigate(`/quiz/${selectedCourse.id}/${safeTitle}`);
    }
  };

  const handleCourseNavigate = async (courseId, title) => {
    if (fromStackChoose) {
      if (activeTab === 1) {
        setSelectedStackCourses((prev) => {
          if (isTitleInList(title, prev)) {
            return prev.filter((t) => !courseTitlesMatch(t, title));
          }
          if (!isYearlyStackChoose && prev.length >= 4) return prev;
          return [...prev, title];
        });
      } else {
        setSelectedStackExpertiseList((prev) => {
          if (isYearlyStackChoose) {
            if (prev.includes(title)) return prev.filter((t) => t !== title);
            return [...prev, title];
          }
          return prev[0] === title ? [] : [title];
        });
      }
      return;
    }
    // Guests: any card → tasting menu (or signup if already tasted)
    if (!localStorage.getItem("uid") && localStorage.getItem("isStudent") !== "true") {
      navigate(getTasteEntryPath() || "/taste");
      return;
    }
    // Day-7 / post-trial hard upsell: opening any course → 4-option page
    // Active paid (incl. Yearly Architect) must never be blocked by leftover trial flag
    // Institutional seat students use assignedRole / lecture gates — never this upsell.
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
    const safeTitle = title.replace(/\//g, "-");
    const canOpen = isCourseAccessible(title, activeTab === 2, courseId);

    // Seat / lecture students: hard-block any course not assigned to them
    if (
      (applySeatCatalogItemLock || mustUseLectureAssignmentsOnly) &&
      !canOpen
    ) {
      setDialogType("stackLocked");
      setShowDialog(true);
      return;
    }

    const isLocked =
      ((useStackBasedLock || hasLimitedAccess) && !canOpen) ||
      (isInstitutionalUser &&
        (accessOption === "device_focused" ||
          accessOption === "bmessentials_focused")) ||
      (!canOpen && isFreeTrialActive);
    if (isLocked) {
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
        hasLimitedAccess || isFreeTrialActive ? "paidCourse" : "stackLocked"
      );
      setShowDialog(true);
      return;
    }
    const isActive = await checkActiveCourse(courseId);

    if (completedCoursesQuizRequired.includes(courseId)) {
      setSelectedCourse({ id: courseId, title });
      setShowQuizDialog(true);
      return;
    }

    if (isActive || completedCourses.includes(courseId)) {
      try {
        const userId = localStorage.getItem("uid");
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

        const seatAssignedOk =
          (applySeatCatalogItemLock || mustUseLectureAssignmentsOnly) &&
          canOpen;
        if (
          !hasActiveSubscription &&
          !isApprovedInstitutional &&
          !seatAssignedOk
        ) {
          setDialogType("paidCourse");
          setShowDialog(true);
          return;
        }

        const path =
          activeTab === 2
            ? `/course-introduction/${courseId}/basicCourse`
            : `/course-introduction/${courseId}/${title}`;
        navigate(path);
      } catch (error) {
        console.error("Error checking subscription status:", error);
        setDialogType("error");
        setShowDialog(true);
      }
    } else {
      const path =
        activeTab === 2
          ? `/course-intro/${courseId}/${safeTitle}/basicCourse`
          : `/course-intro/${courseId}/${safeTitle}`;
      navigate(path);
    }
  };

  const handleReadCourseNavigation = async () => {
    if (
      !isInstitutionalUser &&
      !localStorage.getItem("institute") &&
      !isApprovedInstitutional &&
      effectiveSubscriptionStatus === "none"
    ) {
      navigate("/bme-preview");
      return;
    }
    if (selectedCourse) {
      const safeTitle = selectedCourse.title.replace(/\//g, "-");
      const isActive = await checkActiveCourse(selectedCourse.id);
      setShowQuizDialog(false);
      setSelectedCourse(null);

      if (
        !isCourseAccessible(
          selectedCourse.title,
          activeTab === 2,
          selectedCourse.id,
        )
      ) {
        setDialogType("paidCourse");
        setShowDialog(true);
        return;
      }

      if (isActive || completedCourses.includes(selectedCourse.id)) {
        try {
          const userId = localStorage.getItem("uid");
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

          const seatAssignedOk =
            (applySeatCatalogItemLock || mustUseLectureAssignmentsOnly) &&
            isCourseAccessible(
              selectedCourse.title,
              activeTab === 2,
              selectedCourse.id,
            );
          if (
            !hasActiveSubscription &&
            !isApprovedInstitutional &&
            !seatAssignedOk
          ) {
            setDialogType("paidCourse");
            setShowDialog(true);
            return;
          }

          const path =
            activeTab === 2
              ? `/course-introduction/${selectedCourse.id}/basicCourse`
              : `/course-introduction/${selectedCourse.id}`;
          navigate(path);
        } catch (error) {
          console.error("Error checking subscription status:", error);
          setDialogType("error");
          setShowDialog(true);
        }
      } else {
        const path =
          activeTab === 2
            ? `/course-intro/${selectedCourse.id}/${safeTitle}/basicCourse`
            : `/course-intro/${selectedCourse.id}/${safeTitle}`;
        navigate(path);
      }

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  };

  const truncateHeading = (text) => {
    if (text.length > 47) {
      return text.slice(0, 48) + "...";
    }
    return text;
  };

  const getCardStatus = (courseId) => {
    if (completedCourses.includes(courseId)) {
      return { className: "completed-course", buttonText: "Course Completed" };
    } else if (completedCoursesQuizRequired.includes(courseId)) {
      return {
        className: "incomplete-quizzes",
        buttonText: "Certificate Pending",
      };
    } else if (activeCourses.includes(courseId)) {
      return { className: "in-progress", buttonText: "In Progress" };
    }
    return { className: "", buttonText: "Start Course" };
  };

  const ShimmerCard = () => (
    <div
      className={`courseSectionAllCards ${activeTab === 2 ? "courseSectionAllCardsExpert" : ""}`}
    >
      <div className="courseSectionCard">
        <div className="courseSectioncardImg shimmer"></div>
        <div className="courseSectionCardHeading">
          <div className="shimmer shimmer-text"></div>
        </div>
        <div className="courseSectionCardCont">
          <div className="shimmer shimmer-text"></div>
          <div className="shimmer shimmer-text short"></div>
        </div>
        <div className="courseSectionCardbutton">
          <div className="shimmer shimmer-button"></div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="CourseCardsMainMain">
        <div className="coursesTabsNew">
          <CourseSearchTabs onTabChange={handleFilterTabChange} />
        </div>
        <div className="courseSearchBarN">
          <SearchBar
            placeholder={"Search for any course..."}
            onSearch={handleSearch}
          />
        </div>
        <div className="courseSectionCardsMain">
          {fromStackChoose && (
            <DraggableStackChooseModal>
              {activeTab === 1 ? (
                <>
                  <p className="stack-choose-modal-title">
                    {isYearlyStackChoose
                      ? "Choose Master BME courses for your stack"
                      : "Choose 4 Master BME courses to complete your stack"}
                  </p>
                  <p className="stack-choose-modal-counter">
                    <span className="stack-choose-modal-current">
                      {selectedStackCourses.length}
                    </span>
                    /
                    <span className="stack-choose-modal-total">
                      {isYearlyStackChoose ? "—" : "4"}
                    </span>
                  </p>
                  {(isYearlyStackChoose
                    ? true
                    : selectedStackCourses.length === 4) && (
                    <button
                      type="button"
                      className="stack-choose-modal-continue"
                      onClick={handleStackChooseCoursesContinue}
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
                </>
              ) : (
                <>
                  <p className="stack-choose-modal-title">
                    {isYearlyStackChoose
                      ? "Choose Expand Your Expertise course(s) for your stack"
                      : "Choose 1 Expand Your Expertise course to complete your stack"}
                  </p>
                  <p className="stack-choose-modal-counter">
                    <span className="stack-choose-modal-current">
                      {selectedStackExpertiseList.length}
                    </span>
                    /
                    <span className="stack-choose-modal-total">
                      {isYearlyStackChoose ? "—" : "1"}
                    </span>
                  </p>
                  {(isYearlyStackChoose
                    ? true
                    : selectedStackExpertiseList.length >= 1) && (
                    <button
                      type="button"
                      className="stack-choose-modal-continue"
                      onClick={handleStackChooseExpertiseContinue}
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
                </>
              )}
            </DraggableStackChooseModal>
          )}
          <div className="courseSearchBarTabs" style={{ marginBottom: "20px" }}>
            <button
              onClick={() => handleTabClick(1)}
              className={activeTab === 1 ? "active" : ""}
            >
              Master Biomedical Engineering
            </button>
            <button
              onClick={() => handleTabClick(2)}
              className={activeTab === 2 ? "active" : ""}
            >
              Expand Your Expertise
            </button>
          </div>
          {categoryDescription &&
            activeFilterTab !== "all" &&
            !activeFilterTab.startsWith("year-") && (
              <div
                className="categoryDescription"
                style={{ marginBottom: "20px" }}
              >
                <p>{categoryDescription}</p>
              </div>
            )}
          <div
            key={activeTab}
            className={`courseSectionCards ${showContent ? "fade-in" : "fade-out"}`}
          >
            {isLoading
              ? Array.from({ length: shimmerRows }).map((_, rowIndex) => (
                  <div key={`shimmer-row-${rowIndex}`} className="oddCourseSectionCards">
                    {Array.from({ length: cardsPerRow }).map((_, i) => (
                      <ShimmerCard key={`shimmer-card-${rowIndex}-${i}`} />
                    ))}
                  </div>
                ))
              : (activeTab === 1 ? cardChunks : expertiesChunk).map(
                  (chunk, index) => (
                    <div
                      key={index}
                      className={`oddCourseSectionCards ${
                        activeTab === 1 && chunk.length < cardsPerRow
                          ? "justify-start"
                          : ""
                      }`}
                    >
                      {chunk.map((card, i) => {
                        const { className, buttonText } = getCardStatus(
                          card.id,
                        );
                        const isAccessible = isCourseAccessible(
                          card.title,
                          activeTab === 2,
                          card.id,
                        );
                        const isGuestVisitor =
                          !userId &&
                          localStorage.getItem("isStudent") !== "true";
                        const showLock = fromStackChoose
                          ? false
                          : isGuestVisitor
                            ? true
                            : applySeatCatalogItemLock ||
                                mustUseLectureAssignmentsOnly
                              ? !isAccessible
                              : isInstitutionalUser &&
                                  (accessOption === "device_focused" ||
                                    accessOption === "bmessentials_focused")
                                ? true
                                : useStackBasedLock || hasLimitedAccess
                                  ? !isAccessible
                                  : !isAccessible &&
                                    (isFreeTrialActive ||
                                      effectiveSubscriptionStatus === "none");
                        const isStackSelected =
                          fromStackChoose &&
                          (activeTab === 1
                            ? isTitleInList(card.title, selectedStackCourses)
                            : selectedStackExpertiseList.includes(card.title));
                        const isInFocusStack =
                          activeTab === 1
                            ? Array.isArray(stackData?.courses) &&
                              stackData.courses.some((t) =>
                                courseDocMatchesTitleList(card, [t]) ||
                                courseTitlesMatch(t, card.title),
                              )
                            : (() => {
                                const expertList = stackData?.expandCourseList?.length
                                  ? stackData.expandCourseList
                                  : stackData?.expertiseCourse
                                    ? [stackData.expertiseCourse]
                                    : [];
                                return expertList.some(
                                  (t) =>
                                    courseDocMatchesTitleList(card, [t]) ||
                                    courseTitlesMatch(t, card.title),
                                );
                              })();
                        return (
                          <Fragment key={card.id || `${index}-${i}`}>
                            <div
                              className={`courseSectionAllCards ${
                                activeTab === 2
                                  ? "courseSectionAllCardsExpert"
                                  : ""
                              } ${className} ${showLock ? "locked-course" : ""} ${isStackSelected ? "stack-choose-selected" : ""}`}
                              ref={(el) =>
                                (cardRefs.current[index * cardsPerRow + i] = el)
                              }
                              onClick={() =>
                                handleCourseNavigate(card.id, card.title)
                              }
                              style={{ position: "relative" }}
                            >
                              <div className="courseSectionCard">
                                {canShowYearlyFocusBadge && isInFocusStack && (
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
                                {/* Show lock if course not accessible (stack-based lock or free trial / no sub) */}
                                {showLock && (
                                  <div className="lock-overlay">
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      width="24"
                                      height="24"
                                      viewBox="0 0 24 24"
                                      fill="var(--secondColor)"
                                    >
                                      <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1 .9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                                    </svg>
                                  </div>
                                )}
                                <div className="courseSectioncardImg">
                                  <img src={card.icon} alt={card.title} />
                                </div>
                                <div className="courseSectionCardHeading">
                                  <TruncatedHoverText
                                    text={card.title || ""}
                                    lines={2}
                                    tipPlacement="above"
                                    as="p"
                                  />
                                </div>
                                <div className="courseSectionCardCont">
                                  <TruncatedHoverText
                                    text={card.description || ""}
                                    maxLength={47}
                                  />
                                </div>
                                <div className="courseSectionCardbutton">
                                  <button>{buttonText}</button>
                                </div>
                              </div>
                            </div>
                            {i < chunk.length - 1 && (
                              <div className="oddCourseSectionLine"></div>
                            )}
                          </Fragment>
                        );
                      })}
                    </div>
                  ),
                )}
          </div>

          {!isLoading && hasMoreVisible && (
            <div
              ref={catalogSentinelRef}
              className="catalog-scroll-loader"
              aria-hidden="true"
            />
          )}

          {showQuizDialog && selectedCourse && (
            <div className="customDialogOverlay">
              <div className="customDialog">
                <button
                  className="congratsCrossIcon"
                  onClick={() => {
                    setShowQuizDialog(false);
                    setSelectedCourse(null);
                  }}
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
                <div className="congratsDilogHeading">
                  <h2>Congratulations!</h2>
                </div>
                <div className="congratsDilogText">
                  <p>
                    This is the final step required to complete this course.
                  </p>
                  <p>
                    You need to solve all quizzes and score above 70% to fully
                    complete your course and claim your certificate!
                  </p>
                  <p>Now it's time to test your mastery of this course.</p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button
                    onClick={handleQuizNavigation}
                    className="quizGalleryMcqsNextButton"
                  >
                    Start Quizzes
                  </button>
                  <button
                    onClick={handleReadCourseNavigation}
                    className="quizGalleryMcqsRestartButton"
                  >
                    Read Course
                  </button>
                  <button
                    onClick={() => {
                      setShowQuizDialog(false);
                      setSelectedCourse(null);
                      navigate("/userDashboard");
                    }}
                    className="quizGalleryMcqsQuitButton"
                  >
                    Return to Dashboard
                  </button>
                </div>
              </div>
            </div>
          )}
          {showDialog &&
            (dialogType === "paidCourse" || dialogType === "stackLocked") && (
              <div className="customDialogOverlay">
                <div className="customDialog">
                  <button
                    className="congratsCrossIcon"
                    onClick={() => setShowDialog(false)}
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
                  <div className="congratsDilogHeading">
                    <h2>
                      {dialogType === "stackLocked"
                        ? "Not in your stack"
                        : "Subscription required"}
                    </h2>
                  </div>
                  <div className="congratsDilogText">
                    <p>
                      {dialogType === "stackLocked"
                        ? "This course is not part of your assigned stack. Only courses in your stack are available to open."
                        : "Please subscribe to access this course."}
                    </p>
                  </div>
                  <div className="dilogBoxCongratsButtons">
                    <button onClick={() => setShowDialog(false)}>OK</button>
                  </div>
                </div>
              </div>
            )}
        </div>
        {!isLoading && showTour && (
          <ProductTour
            steps={tourSteps}
            onComplete={() => {
              console.log("Tour completed, calling markTourCompleted");
              markTourCompleted();
            }}
          />
        )}
      </div>
    </>
  );
}
