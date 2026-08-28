import { useState, useEffect } from "react";
import { doc, getDoc, onSnapshot, collection, getDocs } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { firestore, auth } from "../firebase";
import { getNormalizedPlanType } from "../utils/bulkAccessUtils";
import {
  FREE_TRIAL_ACCESSIBLE_BMESSENTIALS,
  FREE_TRIAL_ACCESSIBLE_BMESSENCE,
  FREE_TRIAL_ACCESSIBLE_COURSES,
  FREE_TRIAL_ACCESSIBLE_DEVICES,
  FREE_TRIAL_BMESSENCE_COUNT,
  filterToFreeTrialAllowlist,
  applyLiveFreeTrialStackConfig,
  uniqueFreeTrialCourseTitles,
  uniqueFreeTrialBmessenceTitles,
} from "../utils/freeTrialContent";
import {
  loadFreeTrialStackConfig,
  getCachedFreeTrialStackConfig,
} from "../utils/freeTrialStackConfig";
import {
  getCourseDisplayTitle,
  resolveLiveCourseTitle,
  resolveLiveTitleList,
  uniqueResolveLiveTitleList,
} from "../utils/courseTitles";

/**
 * Returns the current user's selected prebuild stack (if any) and the stack data
 * for prioritizing courses, expertise, devices, BMEssentials modules, and BMEssence guides.
 * Also returns subscription plan and whether stack is custom (for yearly = arrange only, no lock).
 * Course titles are resolved to live Firestore names after panel renames.
 * @returns {{ stackId, stackName, stackData, loading, subscriptionPlan, isCustomStack }}
 */
export function useUserPrebuildStack() {
  const [stackId, setStackId] = useState(null);
  const [stackName, setStackName] = useState(null);
  const [stackData, setStackData] = useState(null);
  const [subscriptionPlan, setSubscriptionPlan] = useState(null);
  const [isCustomStack, setIsCustomStack] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadLiveCourses = async () => {
      try {
        const [snap, expertiseSnap] = await Promise.all([
          getDocs(collection(firestore, "courses")),
          getDocs(collection(firestore, "expertiesCourse")),
        ]);
        const mapDoc = (d) => {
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
        };
        return {
          liveCourses: snap.docs
            .filter((d) => d.data().isDeleted !== true)
            .map(mapDoc),
          liveExpertise: expertiseSnap.docs
            .filter((d) => d.data().isDeleted !== true)
            .map(mapDoc),
        };
      } catch (err) {
        console.error("useUserPrebuildStack live courses:", err);
        return { liveCourses: [], liveExpertise: [] };
      }
    };

    const applyUserSnap = async (userSnap, uid) => {
      try {
        // Keep free-trial allowlists in sync with admin Free Trial Stack
        try {
          const liveCfg = await loadFreeTrialStackConfig();
          applyLiveFreeTrialStackConfig(liveCfg);
        } catch (_) {}

        if (cancelled) return;

        const selected = userSnap.exists()
          ? userSnap.data().selectedPrebuildStack
          : null;

        if (!selected || !selected.stackId) {
          setStackId(null);
          setStackName(null);
          setStackData(null);
          setSubscriptionPlan(
            getNormalizedPlanType(userSnap.data()?.subscriptionPlan) ?? null,
          );
          setIsCustomStack(false);
          setLoading(false);
          return;
        }

        setStackId(selected.stackId);
        setStackName(selected.stackName || null);
        setSubscriptionPlan(
          getNormalizedPlanType(userSnap.data().subscriptionPlan) ?? null,
        );
        const isCustom = selected.customStack === true;
        setIsCustomStack(isCustom);
        const stackDocRef = isCustom
          ? doc(
              firestore,
              "users",
              uid,
              "customStack",
              selected.stackId,
            )
          : doc(firestore, "preBuildStacks", selected.stackId);
        const [stackSnap, liveMaps] = await Promise.all([
          getDoc(stackDocRef),
          loadLiveCourses(),
        ]);
        if (cancelled) return;
        const { liveCourses, liveExpertise } = liveMaps;

        if (stackSnap.exists()) {
          const d = stackSnap.data();
          // Support both prebuild (courses, devices) and custom stack (courseList, deviceList, etc.)
          const coursesRaw = Array.isArray(d.courses)
            ? d.courses
            : Array.isArray(d.courseList)
              ? (d.courseList || [])
                  .map((c) => (c && c.text) || c)
                  .filter(Boolean)
              : [];
          const courses = resolveLiveTitleList(coursesRaw, liveCourses);
          const devices = Array.isArray(d.devices)
            ? d.devices
            : Array.isArray(d.deviceList)
              ? (d.deviceList || [])
                  .map((x) => (x && x.text) || x)
                  .filter(Boolean)
              : [];
          const expertiseCourseRaw =
            d.expertiseCourse ||
            (Array.isArray(d.expandCourseList) && d.expandCourseList[0]
              ? (d.expandCourseList[0].text ?? d.expandCourseList[0])
              : null);
          const expertiseCourse = expertiseCourseRaw
            ? resolveLiveCourseTitle(expertiseCourseRaw, [
                ...liveExpertise,
                ...liveCourses,
              ])
            : null;
          const expandCourseListRaw = Array.isArray(d.expandCourseList)
            ? d.expandCourseList.map((x) => x?.text ?? x).filter(Boolean)
            : expertiseCourseRaw
              ? [expertiseCourseRaw]
              : [];
          const expandCourseList = resolveLiveTitleList(expandCourseListRaw, [
            ...liveExpertise,
            ...liveCourses,
          ]);
          const bmessentialsRaw = Array.isArray(d.bmessentials)
            ? d.bmessentials
            : Array.isArray(d.bmessentialsList)
              ? d.bmessentialsList
              : [];
          const bmessenceRaw = Array.isArray(d.bmessence)
            ? d.bmessence
            : Array.isArray(d.bmessenceList)
              ? d.bmessenceList
              : [];
          const module =
            d.module ||
            (bmessentialsRaw.length > 0
              ? typeof bmessentialsRaw[0] === "string"
                ? bmessentialsRaw[0]
                : (bmessentialsRaw[0]?.id ?? bmessentialsRaw[0])
              : null);
          const planType = getNormalizedPlanType(
            userSnap.data().subscriptionPlan,
          );
          const mappedEssentials = bmessentialsRaw.map((m) =>
            typeof m === "string" ? m : (m && m.id) || m,
          );
          const mappedEssence = bmessenceRaw.map((m) =>
            typeof m === "string" ? m : (m && m.id) || m,
          );
          const isFreeTrialStack =
            planType === "free_trial" || d.isFreeTrialStack === true;
          const liveFreeTrial = getCachedFreeTrialStackConfig();
          const coursesResolved = isFreeTrialStack
            ? uniqueResolveLiveTitleList(
                uniqueFreeTrialCourseTitles(
                  filterToFreeTrialAllowlist(
                    courses,
                    FREE_TRIAL_ACCESSIBLE_COURSES,
                  ).length
                    ? filterToFreeTrialAllowlist(
                        courses,
                        FREE_TRIAL_ACCESSIBLE_COURSES,
                      )
                    : FREE_TRIAL_ACCESSIBLE_COURSES,
                ),
                liveCourses,
              )
            : courses;
          const devicesResolved = isFreeTrialStack
            ? filterToFreeTrialAllowlist(
                devices,
                FREE_TRIAL_ACCESSIBLE_DEVICES,
              ).length
              ? filterToFreeTrialAllowlist(
                  devices,
                  FREE_TRIAL_ACCESSIBLE_DEVICES,
                )
              : [...FREE_TRIAL_ACCESSIBLE_DEVICES]
            : devices;
          const expertiseFromConfig =
            isFreeTrialStack && liveFreeTrial?.expertiseCourse
              ? liveFreeTrial.expertiseCourse
              : expertiseCourse || null;
          const expandFromConfig =
            isFreeTrialStack &&
            Array.isArray(liveFreeTrial?.expandCourseList) &&
            liveFreeTrial.expandCourseList.length
              ? liveFreeTrial.expandCourseList.map((x) => x.text || x.title || x).filter(Boolean)
              : expandCourseList;
          setStackData({
            courses: coursesResolved,
            devices: devicesResolved,
            expertiseCourse: expertiseFromConfig,
            expandCourseList: expandFromConfig,
            module: module || null,
            bmessentials: isFreeTrialStack
              ? filterToFreeTrialAllowlist(
                  mappedEssentials,
                  FREE_TRIAL_ACCESSIBLE_BMESSENTIALS,
                ).length
                ? filterToFreeTrialAllowlist(
                    mappedEssentials,
                    FREE_TRIAL_ACCESSIBLE_BMESSENTIALS,
                  )
                : [...FREE_TRIAL_ACCESSIBLE_BMESSENTIALS]
              : mappedEssentials,
            bmessence: isFreeTrialStack
              ? uniqueFreeTrialBmessenceTitles(
                  filterToFreeTrialAllowlist(
                    mappedEssence,
                    FREE_TRIAL_ACCESSIBLE_BMESSENCE,
                  ).length
                    ? filterToFreeTrialAllowlist(
                        mappedEssence,
                        FREE_TRIAL_ACCESSIBLE_BMESSENCE,
                      )
                    : FREE_TRIAL_ACCESSIBLE_BMESSENCE,
                  FREE_TRIAL_BMESSENCE_COUNT,
                )
              : mappedEssence,
          });
        } else {
          setStackData(null);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("useUserPrebuildStack:", err);
          setStackId(null);
          setStackName(null);
          setStackData(null);
          setSubscriptionPlan(null);
          setIsCustomStack(false);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    let userUnsub = null;
    const attachUser = (userOrUid) => {
      if (typeof userUnsub === "function") {
        userUnsub();
        userUnsub = null;
      }
      // Firebase Auth user OR seat CSV uid in localStorage (no Auth session).
      const uidFromAuth = userOrUid?.uid || (typeof userOrUid === "string" ? userOrUid : null);
      const uidFromLs =
        typeof window !== "undefined" ? localStorage.getItem("uid") : null;
      const resolvedUid = uidFromAuth || uidFromLs || null;
      if (!resolvedUid) {
        if (!cancelled) {
          setStackId(null);
          setStackName(null);
          setStackData(null);
          setLoading(false);
        }
        return;
      }
      const userDocRef = doc(firestore, "users", resolvedUid);
      userUnsub = onSnapshot(
        userDocRef,
        (userSnap) => {
          applyUserSnap(userSnap, resolvedUid);
        },
        (err) => {
          if (!cancelled) {
            console.error("useUserPrebuildStack:", err);
            setLoading(false);
          }
        },
      );
    };

    const unsub = onAuthStateChanged(auth, (user) => {
      attachUser(user);
    });
    // Seat / CSV login fires authChange without Firebase Auth.
    const onAuthChange = () => {
      attachUser(auth.currentUser);
    };
    if (typeof window !== "undefined") {
      window.addEventListener("authChange", onAuthChange);
      // Immediate attach for already-logged-in seat sessions.
      if (!auth.currentUser && localStorage.getItem("uid")) {
        attachUser(localStorage.getItem("uid"));
      }
    }
    return () => {
      cancelled = true;
      unsub();
      if (typeof userUnsub === "function") userUnsub();
      if (typeof window !== "undefined") {
        window.removeEventListener("authChange", onAuthChange);
      }
    };
  }, []);

  return {
    stackId,
    stackName,
    stackData,
    loading,
    subscriptionPlan,
    isCustomStack,
  };
}
