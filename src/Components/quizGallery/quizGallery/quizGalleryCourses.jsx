import "./quizGalleryCourses.css";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useNavigate } from "react-router-dom";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import SearchBar from "../../CourseSectionPage/courseSearchComp/courseSearchBar";
import ProductTour from "../../../customComponents/ProductTour/ProductTour";
import { useApprovedInstitutional } from "../../../hooks/useApprovedInstitutional";
import { useUserPrebuildStack } from "../../../hooks/useUserPrebuildStack";
import { useInstitutionalAccessOption } from "../../../hooks/useInstitutionalAccessOption";
import { useBulkUserAccess } from "../../../hooks/useBulkUserAccess";
import { useSeatStudentContentLock } from "../../../hooks/useSeatStudentContentLock";
import { useTutorEnrolledSubjects } from "../../../hooks/useTutorEnrolledSubjects";
import { prioritizeBulkCourses, resolveContentSubscriptionStatus } from "../../../utils/bulkAccessUtils";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import { openLockedItemUpsellIfNeeded } from "../../../utils/lockedItemUpsell";
import {
  FREE_TRIAL_ACCESSIBLE_COURSES,
  isFreeTrialCourseId,
} from "../../../utils/freeTrialContent";
import { ORDERED_COURSES } from "../../../utils/courseCatalogOrder";
import {
  getCourseDisplayTitle,
  findOrderedCourseIndexForDoc,
  courseDocMatchesTitleList,
  courseTitlesMatch,
} from "../../../utils/courseTitles";
import {
  CATALOG_PAGE_SIZE,
  fetchCatalogAllPaged,
  readCatalogCache,
  writeCatalogCache,
  useCatalogVisibleWindow,
} from "../../../utils/catalogInfiniteScroll";
import "../../../utils/catalogInfiniteScroll.css";

gsap.registerPlugin(ScrollTrigger);

const orderedCourses = ORDERED_COURSES;
const freeTrialAccessibleCourses = FREE_TRIAL_ACCESSIBLE_COURSES;

export default function QuizGalleryCards() {
  const navigate = useNavigate();
  const cardsRef = useRef([]);
  const [courseData, setCourseData] = useState([]);
  const [filteredCourses, setFilteredCourses] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState(""); // New state for dialog type
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState("none");
  const [completedCourses, setCompletedCourses] = useState([]);
  const [completedCoursesQuizRequired, setCompletedCoursesQuizRequired] =
    useState([]);
  const [activeCourses, setActiveCourses] = useState([]);
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const [showTour, setShowTour] = useState(false);
  const userId = localStorage.getItem("uid");
  const { isApprovedInstitutional } = useApprovedInstitutional();
  const { stackData, subscriptionPlan, isCustomStack } = useUserPrebuildStack();
  const { isInstitutionalUser, accessOption } = useInstitutionalAccessOption();
  const { checkCourseAccess, hasLimitedAccess, bulkAccessConfig } =
    useBulkUserAccess();
  const {
    isSeatStudentWithoutSubscription,
    applySeatCatalogItemLock,
    isCourseAllowed: isSeatCourseAllowed,
  } = useSeatStudentContentLock();
  const { isTutorSubjectByName, isTutorSubjectById } = useTutorEnrolledSubjects();
  const effectiveSubscriptionStatus = applySeatCatalogItemLock
    ? "none"
    : isApprovedInstitutional
      ? "active"
      : subscriptionStatus;
  // Same as /courses: stack-based lock for assigned stack (not yearly custom arrange-only).
  const useStackBasedLock =
    stackData &&
    (stackData.courses?.length > 0 || stackData.expertiseCourse) &&
    (isInstitutionalUser
      ? accessOption !== "full_platform" &&
        accessOption !== "device_focused" &&
        accessOption !== "course_focused" &&
        accessOption !== "bmessentials_focused"
      : subscriptionPlan !== "yearly" || !isCustomStack);

  const tourSteps = [
    {
      // selector: '.oddCourseSectionCards',
      title: "Welcome to your Quiz Gallery!",
      description: "Here, you’ll find all of our Quizzes",
      completePage: true,
      scrollPrecentage: 0,
    },

    {
      selector: ".courseSearchBar .searchBar",
      title:
        "Prefer searching? Just type in the course name or keyword in the search bar.",
      description: "",
      position: "bottom",
    },
    {
      selector: ".quizGalleryCardsCont .quizGalleryCards",
      title:
        "Your full BME course curriculum falls under Master Biomedical Engineering, and your 1-of-1 custom courses fall under Expand Your Expertise",
      description: "",
      position: "right",
    },
  ];

  const markTourCompleted = async () => {
    if (!userId) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(userTutorialDocRef, { quizCourse: true }, { merge: true });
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
      await setDoc(userTutorialDocRef, { quizCourse: true }, { merge: true });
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
          setShowTour(!tutorialData.quizCourse);
          console.log("Show tour set to:", !tutorialData.quizCourse);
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

  useEffect(() => {
    const fetchCourses = async () => {
      setIsLoading(true);
      try {
        // Fetch user subscription status
        const userId = localStorage.getItem("uid");
        let isActiveSubscription = false;
        let isFreeTrial = false;

        if (userId) {
          const userDocRef = doc(firestore, "users", userId);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setCompletedCourses(userData.completedCourses || []);
            setCompletedCoursesQuizRequired(
              userData.completedCoursesQuizRequired || [],
            );
            setActiveCourses(userData.activeCourses || []);
            const subscription = userData.subscriptionPlan;
            const status = resolveContentSubscriptionStatus(
              subscription,
              userData.freeTrialExpired || false,
            );
            isActiveSubscription = status === "active";
            isFreeTrial = status === "free_trial";
          }
        } else {
          setSubscriptionStatus("none");
          setIsFreeTrialActive(false);
        }

        setSubscriptionStatus(
          isActiveSubscription ? "active" : isFreeTrial ? "free_trial" : "none"
        );
        setIsFreeTrialActive(isFreeTrial);

        const cacheKey = `quiz_gallery_hub_v1_${isFreeTrial ? "trial" : "full"}`;
        const cached = readCatalogCache(cacheKey);
        if (cached?.regularCourses) {
          setCourseData(cached.regularCourses);
          setFilteredCourses(cached.regularCourses);
          return;
        }

        // Fetch courses (paged limit queries; same map/sort as before)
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
              icon: data.icon || "https://via.placeholder.com/150",
              order: findOrderedCourseIndexForDoc(data, orderedCourses),
              orderKey: data.orderKey || "",
              previousTitles: Array.isArray(data.previousTitles)
                ? data.previousTitles
                : [],
              course: data.course || "",
              courseTitle: data.courseTitle || "",
            };
          })
          .sort((a, b) => {
            const indexA = a.order;
            const indexB = b.order;
            return (
              (indexA === -1 ? Infinity : indexA) -
              (indexB === -1 ? Infinity : indexB)
            );
          });

        // Sort courses for free trial: accessible courses first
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
              .sort((a, b) => {
                const indexA = a.order;
                const indexB = b.order;
                return (
                  (indexA === -1 ? Infinity : indexA) -
                  (indexB === -1 ? Infinity : indexB)
                );
              }),
          ];
        }

        setCourseData(regularCourses);
        setFilteredCourses(regularCourses);
        writeCatalogCache(cacheKey, { regularCourses });
      } catch (error) {
        console.error("Error fetching courses:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourses();
  }, []);

  // Prebuild stack + bulk limited access: allowed courses first
  useEffect(() => {
    if (isLoading) return;
    setCourseData((prev) => {
      if (!prev.length) return prev;
      let result = prev;
      if (stackData?.courses?.length) {
        const stackTitles = stackData.courses.map((t) => (t || "").trim());
        const inStack = result.filter((c) =>
          stackTitles.some(
            (t) => t && (courseDocMatchesTitleList(c, [t]) || courseTitlesMatch(c.title, t)),
          ),
        );
        const notInStack = result.filter(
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
        result = [...inStack, ...notInStack];
      }
      if (hasLimitedAccess) {
        result = prioritizeBulkCourses(result, bulkAccessConfig);
      }
      return result;
    });
  }, [stackData, isLoading, hasLimitedAccess, bulkAccessConfig]);

  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredCourses(courseData);
    }
  }, [courseData, searchQuery]);

  // Handle search input
  const handleSearch = (query) => {
    setSearchQuery(query);
    if (query.trim() === "") {
      setFilteredCourses(courseData);
    } else {
      const filtered = courseData.filter((course) =>
        course.title.toLowerCase().includes(query.toLowerCase())
      );
      // Reapply sorting for free trial
      if (isFreeTrialActive) {
        setFilteredCourses([
          ...filtered.filter((course) =>
            courseDocMatchesTitleList(course, freeTrialAccessibleCourses),
          ),
          ...filtered
            .filter(
              (course) =>
                !courseDocMatchesTitleList(
                  course,
                  freeTrialAccessibleCourses,
                ),
            )
            .sort((a, b) => {
              const indexA = a.order;
              const indexB = b.order;
              return (
                (indexA === -1 ? Infinity : indexA) -
                (indexB === -1 ? Infinity : indexB)
              );
            }),
        ]);
      } else {
        setFilteredCourses(
          hasLimitedAccess
            ? prioritizeBulkCourses(filtered, bulkAccessConfig)
            : filtered,
        );
      }
    }
  };

  useEffect(() => {
    if (!isLoading) {
      const validCards = cardsRef.current.filter(
        (card) => card !== null && card !== undefined
      );

      validCards.forEach((card, index) => {
        gsap.fromTo(
          card,
          { opacity: 0, y: 30 },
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
          }
        );

        const onMouseEnter = () => {
          gsap.to(card, {
            scale: 1.05,
            duration: 0.3,
            ease: "power2.out",
          });
        };

        const onMouseLeave = () => {
          gsap.to(card, {
            scale: 1,
            duration: 0.3,
            ease: "power2.out",
          });
        };

        card.addEventListener("mouseenter", onMouseEnter);
        card.addEventListener("mouseleave", onMouseLeave);

        return () => {
          card.removeEventListener("mouseenter", onMouseEnter);
          card.removeEventListener("mouseleave", onMouseLeave);
        };
      });

      return () => {
        ScrollTrigger.getAll().forEach((st) => st.kill());
      };
    }
  }, [filteredCourses, isLoading]);

  const checkActiveCourse = async (courseId) => {
    const uid = localStorage.getItem("uid");
    if (!uid) return false;
    try {
      const userDocRef = doc(firestore, "users", uid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const active = userData.activeCourses || [];
        const courses = userData.courses || [];
        return active.includes(courseId) || courses.includes(courseId);
      }
      return false;
    } catch (error) {
      console.error("Error checking active courses:", error);
      return false;
    }
  };

  /** Same rules as /courses (Master BME tab). */
  const isCourseAccessible = (courseTitle, isExpertiseTab = false, courseId) => {
    let accessible;
    if (applySeatCatalogItemLock) {
      return isSeatCourseAllowed(courseId, courseTitle) === true;
    }
    if (isInstitutionalUser && accessOption === "course_focused") {
      accessible = true;
    } else if (
      isInstitutionalUser &&
      (accessOption === "device_focused" ||
        accessOption === "bmessentials_focused")
    ) {
      accessible = false;
    } else if (isFreeTrialActive) {
      // Free trial: exactly the 2 starter courses only
      const live = (courseData || []).find((c) => c.id === courseId);
      accessible =
        isFreeTrialCourseId(courseId) ||
        courseDocMatchesTitleList(
          live || courseTitle,
          freeTrialAccessibleCourses,
        );
    } else if (useStackBasedLock) {
      const live = (courseData || []).find((c) => c.id === courseId);
      const t = (courseTitle || live?.title || "").trim();
      if (isExpertiseTab) {
        const expertList = stackData?.expandCourseList?.length
          ? stackData.expandCourseList
          : stackData?.expertiseCourse
            ? [stackData.expertiseCourse]
            : [];
        accessible = expertList.some((x) =>
          live
            ? courseDocMatchesTitleList(live, [x])
            : courseTitlesMatch(x, t),
        );
      } else {
        accessible =
          Array.isArray(stackData?.courses) &&
          stackData.courses.some((x) =>
            live
              ? courseDocMatchesTitleList(live, [x])
              : courseTitlesMatch(x, t),
          );
      }
      if (!accessible) {
        accessible =
          isTutorSubjectByName(t) || isTutorSubjectById(courseId);
      }
    } else if (isApprovedInstitutional || effectiveSubscriptionStatus === "active") {
      accessible = true;
    } else {
      accessible = false;
    }
    return checkCourseAccess(accessible, { id: courseId, title: courseTitle });
  };

  const handleQuizNavigate = async (courseId, title) => {
    const userUID = localStorage.getItem("uid");
    if (!userUID && localStorage.getItem("isStudent") !== "true") {
      navigate(getTasteEntryPath() || "/taste");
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
    const canOpen = isCourseAccessible(title, false, courseId);

    if (applySeatCatalogItemLock && !canOpen) {
      setDialogType("stackLocked");
      setShowDialog(true);
      return;
    }

    const isStackLocked =
      ((useStackBasedLock || hasLimitedAccess) && !canOpen) ||
      (isInstitutionalUser &&
        (accessOption === "device_focused" ||
          accessOption === "bmessentials_focused"));
    const isLocked =
      isStackLocked || (!canOpen && isFreeTrialActive);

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
        isStackLocked
          ? "stackLocked"
          : userUID
            ? "paidCourse"
            : "loginRequired",
      );
      setShowDialog(true);
      return;
    }

    const isActive = await checkActiveCourse(courseId);

    if (completedCoursesQuizRequired.includes(courseId)) {
      navigate(`/quiz/${courseId}/${safeTitle}`);
      return;
    }

    if (isActive || completedCourses.includes(courseId)) {
      try {
        const uid = localStorage.getItem("uid");
        const userDocRef = doc(firestore, "users", uid);
        const userDoc = await getDoc(userDocRef);
        let hasActiveSubscription = false;

        if (userDoc.exists()) {
          const userData = userDoc.data();
          const sub = userData.subscriptionPlan;
          if (sub && sub.status === "active") {
            hasActiveSubscription = true;
          }
        }

        if (
          !hasActiveSubscription &&
          !isApprovedInstitutional &&
          !(isSeatStudentWithoutSubscription && canOpen)
        ) {
          setDialogType("paidCourse");
          setShowDialog(true);
          return;
        }

        navigate(`/quiz/${courseId}/${safeTitle}`);
      } catch (error) {
        console.error("Error checking subscription status:", error);
        setDialogType("error");
        setShowDialog(true);
      }
    } else {
      navigate(`/course-intro/${courseId}/${safeTitle}`);
    }
  };

  const closeDialog = () => {
    setShowDialog(false);
    setDialogType("");
  };

  const handleLoginNavigate = () => {
    navigate("/login");
    setShowDialog(false);
    setDialogType("");
  };

  const handleUpgradeNavigate = () => {
    navigate("/pricing"); // Adjust to your pricing page route
    setShowDialog(false);
    setDialogType("");
  };

  const truncateHeading = (text) => {
    const words = text.split(" ");
    if (words.length > 7) {
      return words.slice(0, 8).join(" ") + "...";
    }
    return text;
  };

  const { visibleCount, hasMoreVisible, sentinelRef: catalogSentinelRef } =
    useCatalogVisibleWindow({
      itemCount: filteredCourses.length,
      pageSize: CATALOG_PAGE_SIZE,
      resetKey: searchQuery,
      enabled: !isLoading,
    });

  if (isLoading) {
    return (
      <div className="quizgalleryCardsMain">
        <SearchBar
          placeholder={"Search for any course..."}
          onSearch={handleSearch}
        />
        <div className="quizGalleryCardsCont">
          {[...Array(8)].map((_, index) => (
            <div className="shimmer-card" key={`shimmer-${index}`}>
              <div className="shimmer-image"></div>
              <div className="shimmer-text"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="quizgalleryCardsMain">
      <SearchBar
        placeholder={"Search for any course..."}
        onSearch={handleSearch}
      />
      <div className="quizGalleryCardsCont">
        {filteredCourses.length > 0 ? (
          filteredCourses.slice(0, visibleCount).map((data, index) => {
            const isAccessible = isCourseAccessible(data.title, false, data.id);
            const showLock =
              applySeatCatalogItemLock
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
            return (
              <div
                className={`quizGalleryCards ${showLock ? "locked-course" : ""}`}
                key={data.id || index}
                onClick={() => handleQuizNavigate(data.id, data.title)}
                ref={(el) => (cardsRef.current[index] = el)}
              >
                {showLock && (
                  <div className="lock-overlay">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="var(--secondColor)"
                    >
                      <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                    </svg>
                  </div>
                )}
                <img src={data.icon} alt={data.title} />
                <p>{truncateHeading(data.title)}</p>
              </div>
            );
          })
        ) : (
          <p className="noCourseText">No courses found matching your search!</p>
        )}
      </div>

      {hasMoreVisible && (
        <div
          ref={catalogSentinelRef}
          className="catalog-scroll-loader"
          aria-hidden="true"
        />
      )}

      {showDialog && (
        <div className="customDialogOverlay" ref={overlayRef}>
          <div className="customDialog" ref={dialogRef}>
            <div className="congratsCrossIcon" onClick={closeDialog}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
              </svg>
            </div>
            <div className="congratsDilogHeading">
              <h2>
                {dialogType === "stackLocked"
                  ? "Not in your stack"
                  : dialogType === "loginRequired"
                  ? "Login Required"
                  : dialogType === "error"
                    ? "Something went wrong"
                    : "Subscription Required"}
              </h2>
            </div>
            <div className="congratsDilogText">
              <p>
                {dialogType === "stackLocked"
                  ? "This Quiz is not part of your assigned stack. Only Quiz in your stack are available to open."
                  : dialogType === "loginRequired"
                  ? "Please log in to access this quiz."
                  : dialogType === "error"
                    ? "Please try again."
                    : "Please subscribe to access this quiz."}
              </p>
            </div>
            <div className="dilogBoxCongratsButtons">
              {dialogType === "stackLocked" ? (
                <button onClick={closeDialog}>OK</button>
              ) : (
                <>
                  <button onClick={closeDialog}>Cancel</button>
                  <button
                    onClick={
                      dialogType === "loginRequired"
                        ? handleLoginNavigate
                        : dialogType === "error"
                          ? closeDialog
                          : handleUpgradeNavigate
                    }
                  >
                    {dialogType === "loginRequired"
                      ? "Login"
                      : dialogType === "error"
                        ? "OK"
                        : "Upgrade"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {/* {!isLoading && showTour && (
        <ProductTour
          steps={tourSteps}
          onComplete={() => {
            console.log("Tour completed, calling markTourCompleted");
            markTourCompleted();
          }}
        />
      )} */}
    </div>
  );
}
