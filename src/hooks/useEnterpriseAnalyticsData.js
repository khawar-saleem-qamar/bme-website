import { useState, useEffect } from "react";
import { doc, getDoc, getDocs, collection, query, where } from "firebase/firestore";
import { firestore } from "../firebase";
import {
  computeUsageOverTime,
  computeSeatTimeSpentRanking,
} from "../utils/instituteAnalyticsEngine";

const ACCESS_PATH_LABELS = {
  full_platform: "Full platform",
  prebuilt_stacks: "Pre-built stacks",
  scratch_stacks: "Build-from-scratch stacks",
  device_focused: "Device-focused",
  course_focused: "Course-focused",
  bmessentials_focused: "BMEssentials-focused",
};

/**
 * Fetches per-user stack and progress for enterprise analytics.
 * Returns one row per seat user with: access path, stack type, stack contents, completed/active counts, quiz count, progress %.
 * Used by AnalyticsVisibility (enterprise) and ExportControls.
 */
export function useEnterpriseAnalyticsData(orgId, enabled = true) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [rows, setRows] = useState([]);
  const [snapshot, setSnapshot] = useState({
    seatUsers: 0,
    completedCourses: 0,
    completedDevices: 0,
    quizzesCompleted: 0,
  });

  useEffect(() => {
    if (!orgId || !enabled) {
      setRows([]);
      setSnapshot({ seatUsers: 0, completedCourses: 0, completedDevices: 0, quizzesCompleted: 0 });
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const MAX_USERS = 50;
        const allUsersRef = collection(firestore, "Institutional", orgId, "allUsers");
        const allUsersSnap = await getDocs(allUsersRef);
        if (cancelled) return;

        const allSeatUsers = allUsersSnap.docs;
        const seatUsers = allSeatUsers.length;

        const getEmailNumericSuffix = (emailOrId) => {
          if (!emailOrId) return 0;
          const local = (emailOrId.split("@")[0] || "").trim();
          const match = local.match(/(\d+)\s*$/);
          return match ? parseInt(match[1], 10) : 0;
        };

        const sortedSeatUsers = [...allSeatUsers].sort((a, b) => {
          const aData = a.data();
          const bData = b.data();
          const aEmail = aData.email || a.id;
          const bEmail = bData.email || b.id;
          return getEmailNumericSuffix(bEmail) - getEmailNumericSuffix(aEmail);
        });

        const limitedSeatUsers = sortedSeatUsers.slice(0, MAX_USERS);

        let completedCoursesTotal = 0;
        let completedDevicesTotal = 0;
        let quizzesTotal = 0;

        const resultRows = await Promise.all(
          limitedSeatUsers.map(async (d) => {
            const userId = d.id;
            const roleData = d.data();
            const userRef = doc(firestore, "users", userId);
            const userSnap = await getDoc(userRef);
            if (cancelled) return null;

            const u = userSnap.exists() ? userSnap.data() : {};
            const email = roleData.email || u.email || userId;
            const accessRole = roleData.assignedRole || "full_platform";
            const accessPathLabel =
              ACCESS_PATH_LABELS[accessRole] ||
              (roleData.prebuiltOption === "admin_assign"
                ? "Pre-built (admin-assigned)"
                : roleData.prebuiltOption === "user_choose"
                  ? "Pre-built (user choice)"
                  : accessRole);

            let stackType = "None";
            let stackName = "";
            let coursesInStack = [];
            let devicesInStack = [];
            let bmessentialsInStack = [];
            let bmessenceInStack = [];
            const selected = u.selectedPrebuildStack;
            if (selected && selected.stackId) {
              const isCustom = selected.customStack === true;
              stackType = isCustom ? "Custom" : "Pre-built";
              stackName = selected.stackName || (isCustom ? "Custom stack" : "Pre-built stack");
              const stackRef = isCustom
                ? doc(firestore, "users", userId, "customStack", selected.stackId)
                : doc(firestore, "preBuildStacks", selected.stackId);
              const stackSnap = await getDoc(stackRef);
              if (cancelled) return null;
              if (stackSnap.exists()) {
                const s = stackSnap.data();
                coursesInStack = Array.isArray(s.courses)
                  ? s.courses
                  : Array.isArray(s.courseList)
                    ? (s.courseList || []).map((c) => (c && c.text) || c).filter(Boolean)
                    : [];
                devicesInStack = Array.isArray(s.devices)
                  ? s.devices
                  : Array.isArray(s.deviceList)
                    ? (s.deviceList || []).map((x) => (x && x.text) || x).filter(Boolean)
                    : [];
                bmessentialsInStack = Array.isArray(s.bmessentials)
                  ? s.bmessentials
                  : Array.isArray(s.bmessentialsList)
                    ? s.bmessentialsList
                    : [];

                bmessenceInStack = Array.isArray(s.bmessence)
                  ? s.bmessence
                  : Array.isArray(s.bmessenceList)
                    ? s.bmessenceList
                    : [];
              }
            } else if (accessRole === "device_focused") {
              stackType = "Device-focused";
              stackName = "All devices";
            } else if (accessRole === "course_focused") {
              stackType = "Course-focused";
              stackName = "All courses";
            } else if (accessRole === "bmessentials_focused") {
              stackType = "BMEssentials-focused";
              stackName = "All BMEssentials";
            }

            const completedCourseIds = Array.isArray(u.courses) ? u.courses : [];
            const completedDeviceIds = Array.isArray(u.completedDevices) ? u.completedDevices : [];
            const activeCourseIds = Array.isArray(u.activeCourses) ? u.activeCourses : [];
            const activeDeviceIds = Array.isArray(u.activeDevices) ? u.activeDevices : [];
            const quizzesCompleted = Array.isArray(u.mcq_done_quizzes) ? u.mcq_done_quizzes.length : 0;

            completedCoursesTotal += completedCourseIds.length;
            completedDevicesTotal += completedDeviceIds.length;
            quizzesTotal += quizzesCompleted;

            let progressPercent = null;
            const totalStackItems =
              coursesInStack.length +
              devicesInStack.length +
              bmessentialsInStack.length +
              bmessenceInStack.length;
            if (
              totalStackItems > 0 &&
              (coursesInStack.length > 0 ||
                devicesInStack.length > 0 ||
                bmessentialsInStack.length > 0 ||
                bmessenceInStack.length > 0)
            ) {
              let completedInStack = 0;
              if (coursesInStack.length > 0 && completedCourseIds.length > 0) {
                const courseTitlesById = {};
                const batch = completedCourseIds.slice(0, 50).map(async (cid) => {
                  const ref = doc(firestore, "courses", cid);
                  const snap = await getDoc(ref).catch(() => null);
                  if (snap?.exists()) {
                    const data = snap.data();
                    courseTitlesById[cid] = (data.title || data.courseTitle || "").trim();
                  }
                });
                await Promise.all(batch);
                const completedTitles = Object.values(courseTitlesById).filter(Boolean);
                const stackCourseSet = new Set(
                  coursesInStack.map((t) => (t || "").trim().toLowerCase())
                );
                completedInStack += completedTitles.filter((t) =>
                  stackCourseSet.has(t.toLowerCase())
                ).length;
              }
              if (devicesInStack.length > 0 && completedDeviceIds.length > 0) {
                const productNamesById = {};
                const batch = completedDeviceIds.slice(0, 50).map(async (pid) => {
                  const ref = doc(firestore, "products", pid);
                  const snap = await getDoc(ref).catch(() => null);
                  if (snap?.exists()) {
                    const data = snap.data();
                    productNamesById[pid] = (data.productName || "").trim().toUpperCase();
                  }
                });
                await Promise.all(batch);
                const completedNames = Object.values(productNamesById).filter(Boolean);
                const stackDeviceSet = new Set(
                  devicesInStack.map((t) => (t || "").trim().toUpperCase())
                );
                completedInStack += completedNames.filter((n) => stackDeviceSet.has(n)).length;
              }
              progressPercent =
                totalStackItems > 0
                  ? Math.round((completedInStack / totalStackItems) * 100)
                  : 0;
            }

            return {
              userId,
              email,
              accessPath: accessPathLabel,
              accessRole,
              stackType,
              stackName,
              coursesInStack,
              devicesInStack,
              bmessentialsInStack,
              bmessenceInStack,
              completedCourseIds,
              completedDeviceIds,
              activeCourseIds,
              activeDeviceIds,
              completedCoursesCount: completedCourseIds.length,
              completedDevicesCount: completedDeviceIds.length,
              quizzesCompleted,
              progressPercent,
              totalStackItems,
            };
          })
        );

        if (cancelled) return;
        setRows(resultRows.filter(Boolean));
        setSnapshot({
          seatUsers,
          completedCourses: completedCoursesTotal,
          completedDevices: completedDevicesTotal,
          quizzesCompleted: quizzesTotal,
        });
      } catch (err) {
        if (!cancelled) {
          console.error("useEnterpriseAnalyticsData:", err);
          setError(err.message || "Failed to load analytics");
          setRows([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [orgId, enabled]);

  return { rows, snapshot, loading, error };
}

/**
 * One-off fetch of enterprise analytics data (for export). Returns same shape as useEnterpriseAnalyticsData.
 */
export async function fetchEnterpriseAnalyticsData(orgId) {
  if (!orgId) return { rows: [], snapshot: { seatUsers: 0, completedCourses: 0, completedDevices: 0, quizzesCompleted: 0 } };

  const allUsersRef = collection(firestore, "Institutional", orgId, "allUsers");
  const allUsersSnap = await getDocs(allUsersRef);
  const seatUsers = allUsersSnap.docs.length;
  let completedCoursesTotal = 0;
  let completedDevicesTotal = 0;
  let quizzesTotal = 0;
  const resultRows = [];

  for (const d of allUsersSnap.docs) {
    const userId = d.id;
    const roleData = d.data();
    const userRef = doc(firestore, "users", userId);
    const userSnap = await getDoc(userRef);
    const u = userSnap.exists() ? userSnap.data() : {};
    const email = roleData.email || u.email || userId;
    const accessRole = roleData.assignedRole || "full_platform";
    const accessPathLabel =
      ACCESS_PATH_LABELS[accessRole] ||
      (roleData.prebuiltOption === "admin_assign"
        ? "Pre-built (admin-assigned)"
        : roleData.prebuiltOption === "user_choose"
          ? "Pre-built (user choice)"
          : accessRole);

    let stackType = "None";
    let stackName = "";
    let coursesInStack = [];
    let devicesInStack = [];
    let bmessentialsInStack = [];
    let bmessenceInStack = [];
    const selected = u.selectedPrebuildStack;
    if (selected && selected.stackId) {
      const isCustom = selected.customStack === true;
      stackType = isCustom ? "Custom" : "Pre-built";
      stackName = selected.stackName || (isCustom ? "Custom stack" : "Pre-built stack");
      const stackRef = isCustom
        ? doc(firestore, "users", userId, "customStack", selected.stackId)
        : doc(firestore, "preBuildStacks", selected.stackId);
      const stackSnap = await getDoc(stackRef);
      if (stackSnap.exists()) {
        const s = stackSnap.data();
        coursesInStack = Array.isArray(s.courses)
          ? s.courses
          : Array.isArray(s.courseList)
            ? (s.courseList || []).map((c) => (c && c.text) || c).filter(Boolean)
            : [];
        devicesInStack = Array.isArray(s.devices)
          ? s.devices
          : Array.isArray(s.deviceList)
            ? (s.deviceList || []).map((x) => (x && x.text) || x).filter(Boolean)
            : [];
        bmessentialsInStack = Array.isArray(s.bmessentials)
          ? s.bmessentials
          : Array.isArray(s.bmessentialsList)
            ? s.bmessentialsList
            : [];

        bmessenceInStack = Array.isArray(s.bmessence)
          ? s.bmessence
          : Array.isArray(s.bmessenceList)
            ? s.bmessenceList
            : [];
      }
    } else if (accessRole === "device_focused") {
      stackType = "Device-focused";
      stackName = "All devices";
    } else if (accessRole === "course_focused") {
      stackType = "Course-focused";
      stackName = "All courses";
    } else if (accessRole === "bmessentials_focused") {
      stackType = "BMEssentials-focused";
      stackName = "All BMEssentials";
    }

    const completedCourseIds = Array.isArray(u.courses) ? u.courses : [];
    const completedDeviceIds = Array.isArray(u.completedDevices) ? u.completedDevices : [];
    const activeCourseIds = Array.isArray(u.activeCourses) ? u.activeCourses : [];
    const activeDeviceIds = Array.isArray(u.activeDevices) ? u.activeDevices : [];
    const savedBme = Array.isArray(u.saved_bmessentials) ? u.saved_bmessentials : [];
    const quizzesCompleted = Array.isArray(u.mcq_done_quizzes) ? u.mcq_done_quizzes.length : 0;
    completedCoursesTotal += completedCourseIds.length;
    completedDevicesTotal += completedDeviceIds.length;
    quizzesTotal += quizzesCompleted;

    const totalStackItems =
      coursesInStack.length +
      devicesInStack.length +
      bmessentialsInStack.length +
      bmessenceInStack.length;
    let progressPercent = null;
    if (totalStackItems > 0) {
      let completedInStack = 0;
      if (coursesInStack.length > 0 && completedCourseIds.length > 0) {
        const stackCourseSet = new Set(coursesInStack.map((t) => (t || "").trim().toLowerCase()));
        const courseTitles = await Promise.all(
          completedCourseIds.slice(0, 50).map(async (cid) => {
            const ref = doc(firestore, "courses", cid);
            const snap = await getDoc(ref).catch(() => null);
            if (snap?.exists()) {
              const data = snap.data();
              return (data.title || data.courseTitle || "").trim().toLowerCase();
            }
            return "";
          })
        );
        completedInStack += courseTitles.filter((t) => t && stackCourseSet.has(t)).length;
      }
      if (devicesInStack.length > 0 && completedDeviceIds.length > 0) {
        const stackDeviceSet = new Set(devicesInStack.map((t) => (t || "").trim().toUpperCase()));
        const deviceNames = await Promise.all(
          completedDeviceIds.slice(0, 50).map(async (pid) => {
            const ref = doc(firestore, "products", pid);
            const snap = await getDoc(ref).catch(() => null);
            if (snap?.exists()) {
              return (snap.data().productName || "").trim().toUpperCase();
            }
            return "";
          })
        );
        completedInStack += deviceNames.filter((n) => n && stackDeviceSet.has(n)).length;
      }
      progressPercent = totalStackItems > 0 ? Math.round((completedInStack / totalStackItems) * 100) : 0;
    }

    resultRows.push({
      userId,
      email,
      accessPath: accessPathLabel,
      stackType,
      stackName,
      coursesInStack: coursesInStack.join("; "),
      devicesInStack: devicesInStack.join("; "),
      completedCoursesCount: completedCourseIds.length,
      completedDevicesCount: completedDeviceIds.length,
      quizzesCompleted,
      progressPercent: progressPercent != null ? `${progressPercent}%` : "—",
      completedCourseIds,
      completedDeviceIds,
      activeCourseIds,
      activeDeviceIds,
      bmessentialsInStack,
      bmessenceInStack,
      savedBme,
    });
  }

  const deviceCompCounts = {};
  const bmeCounts = {};
  const courseViewCounts = {};
  const deviceViewCounts = {};
  const bmeViewCounts = {};
  const courseCounts = {};
  const userActivity = [];

  for (const r of resultRows) {
    (r.completedDeviceIds || []).forEach((id) => {
      deviceCompCounts[id] = (deviceCompCounts[id] || 0) + 1;
    });
    const bmeItems = [...(r.bmessentialsInStack || []), ...(r.savedBme || [])];
    bmeItems.forEach((item) => {
      const id = typeof item === "string" ? item : item?.id || "";
      if (id) {
        bmeCounts[id] = (bmeCounts[id] || 0) + 1;
        bmeViewCounts[id] = (bmeViewCounts[id] || 0) + 1;
      }
    });
    const allC = new Set([...(r.activeCourseIds || []), ...(r.completedCourseIds || [])]);
    allC.forEach((id) => { courseViewCounts[id] = (courseViewCounts[id] || 0) + 1; });
    (r.completedCourseIds || []).forEach((id) => {
      courseCounts[id] = (courseCounts[id] || 0) + 1;
    });
    const allD = new Set([...(r.activeDeviceIds || []), ...(r.completedDeviceIds || [])]);
    allD.forEach((id) => { deviceViewCounts[id] = (deviceViewCounts[id] || 0) + 1; });
    userActivity.push({
      userId: r.userId,
      email: r.email,
      courses: r.completedCoursesCount,
      devices: r.completedDevicesCount,
    });
  }

  const top5 = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const resolveNames = async (entries, collName, nameFields) =>
    Promise.all(
      entries.map(async ([id, count]) => {
        try {
          const ref = doc(firestore, collName, id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            const d = snap.data();
            const name = nameFields.reduce((acc, f) => acc || d[f], "") || id;
            return { id, name, count };
          }
          return { id, name: id, count };
        } catch (_e) {
          return { id, name: id, count };
        }
      })
    );

  const [topDevices, topBmessentials, mostViewedCourses, mostViewedDevices, mostViewedBmessentials] = await Promise.all([
    resolveNames(top5(deviceCompCounts), "products", ["productName"]),
    resolveNames(top5(bmeCounts), "bmessential_module", ["title", "moduleName"]),
    resolveNames(top5(courseViewCounts), "courses", ["title", "courseTitle"]),
    resolveNames(top5(deviceViewCounts), "products", ["productName"]),
    resolveNames(top5(bmeViewCounts), "bmessential_module", ["title", "moduleName"]),
  ]);

  const topCoursesResolved = await resolveNames(top5(courseCounts), "courses", ["title", "courseTitle"]);
  const topCourses = topCoursesResolved.map(({ id, name, count }) => ({ id, name, count }));
  const topUsers = userActivity.sort((a, b) => (b.courses + b.devices) - (a.courses + a.devices)).slice(0, 5);
  const usageDepthMostViewed = mostViewedCourses.slice(0, 3).map((c) => ({ id: c.id, label: c.name, views: c.count }));
  const seatRows = allUsersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const usageDepthTimeSpent = computeSeatTimeSpentRanking(seatRows, 3);
  const usageOverTime = computeUsageOverTime(seatRows, 7);

  return {
    rows: resultRows.map(({ completedCourseIds, completedDeviceIds, activeCourseIds, activeDeviceIds, bmessentialsInStack, savedBme, ...rest }) => rest),
    snapshot: {
      seatUsers,
      completedCourses: completedCoursesTotal,
      completedDevices: completedDevicesTotal,
      quizzesCompleted: quizzesTotal,
    },
    topDevices,
    topBmessentials,
    mostViewedCourses,
    mostViewedDevices,
    mostViewedBmessentials,
    rankings: { topCourses, topUsers },
    usageDepth: { mostViewed: usageDepthMostViewed, timeSpent: usageDepthTimeSpent },
    usageOverTime,
  };
}

export { ACCESS_PATH_LABELS };
