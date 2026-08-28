import React, { useState, useEffect } from "react";
import { doc, getDocs, collection, getDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import { useEnterpriseFeatureTogglesContext } from "../../../contexts/EnterpriseFeatureTogglesContext";
import { useEnterpriseAnalyticsData } from "../../../hooks/useEnterpriseAnalyticsData";
import { useInstitutionalAdmin } from "../../../hooks/useInstitutionalAdmin";
import { MainAdminTierAnalytics, ProfessorTierAnalytics } from "./TierAnalyticsSections";
import {
  computeUsageOverTime,
  computeSeatTimeSpentRanking,
} from "../../../utils/instituteAnalyticsEngine";
import "../../../userDashbord/seatControl/seatControl.css";
import "./AnalyticsVisibility.css";

/**
 * Analytics visibility (point 8).
 * Advanced: Snapshot metrics only.
 * Enterprise: Snapshot + per-user stack progress (path, stack contents, progress, quizzes).
 * Enterprise with advancedAnalytics: + time-based trends, rankings, usage depth.
 */
export default function AnalyticsVisibility() {
  const uid = localStorage.getItem("uid");
  const orgId = localStorage.getItem("instituteId") || uid;
  const { isEnterprise, featureToggles } = useEnterpriseFeatureTogglesContext();
  const showAdvancedAnalytics = isEnterprise && featureToggles.advancedAnalytics === true;
  const { isMainAdmin, isSubAdmin, loading: adminLoading } = useInstitutionalAdmin();

  const {
    rows: enterpriseRows,
    snapshot: enterpriseSnapshot,
    loading: enterpriseLoading,
    error: enterpriseError,
  } = useEnterpriseAnalyticsData(orgId, !!isEnterprise);

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState({
    seatUsers: 0,
    completedCourses: 0,
    completedDevices: 0,
    quizzesCompleted: 0,
  });
  const [usageOverTime, setUsageOverTime] = useState([]);
  const [rankings, setRankings] = useState({ topCourses: [], topUsers: [] });
  const [usageDepth, setUsageDepth] = useState({ mostViewed: [], timeSpent: [] });
  const [topDevicesData, setTopDevicesData] = useState([]);
  const [topBmessentialsData, setTopBmessentialsData] = useState([]);
  const [mostViewedCoursesData, setMostViewedCoursesData] = useState([]);
  const [mostViewedDevicesData, setMostViewedDevicesData] = useState([]);
  const [mostViewedBmessentialsData, setMostViewedBmessentialsData] = useState([]);
  const [leastViewedCoursesData, setLeastViewedCoursesData] = useState([]);
  const [leastViewedDevicesData, setLeastViewedDevicesData] = useState([]);
  const [contentMetricsLoading, setContentMetricsLoading] = useState(true);

  const [expandedUserId, setExpandedUserId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const getEmailNumericSuffix = (email) => {
    if (!email) return 0;
    const local = (email.split("@")[0] || "").trim();
    const match = local.match(/(\d+)\s*$/);
    return match ? parseInt(match[1], 10) : 0;
  };

  const sortedEnterpriseRows = React.useMemo(
    () =>
      [...enterpriseRows].sort(
        (a, b) => getEmailNumericSuffix(b.email) - getEmailNumericSuffix(a.email)
      ),
    [enterpriseRows]
  );

  const totalPages = Math.max(1, Math.ceil(sortedEnterpriseRows.length / pageSize));
  const paginatedEnterpriseRows = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    return sortedEnterpriseRows.slice(start, end);
  }, [sortedEnterpriseRows, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
    setExpandedUserId(null);
  }, [enterpriseRows.length]);

  // ─── Enterprise: compute Top Devices, Top BMEssentials, Most Viewed from enterpriseRows ───
  useEffect(() => {
    if (!isEnterprise || enterpriseLoading || enterpriseRows.length === 0) {
      if (isEnterprise && !enterpriseLoading) setContentMetricsLoading(false);
      return;
    }
    let cancelled = false;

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

    const compute = async () => {
      const deviceCompCounts = {};
      const bmeCounts = {};
      const courseViewCounts = {};
      const deviceViewCounts = {};
      const bmeViewCounts = {};

      enterpriseRows.forEach((r) => {
        (r.completedDeviceIds || []).forEach((id) => {
          deviceCompCounts[id] = (deviceCompCounts[id] || 0) + 1;
        });
        (r.bmessentialsInStack || []).forEach((item) => {
          const id = typeof item === "string" ? item : item?.id || "";
          if (id) {
            bmeCounts[id] = (bmeCounts[id] || 0) + 1;
            bmeViewCounts[id] = (bmeViewCounts[id] || 0) + 1;
          }
        });
        const allC = new Set([...(r.activeCourseIds || []), ...(r.completedCourseIds || [])]);
        allC.forEach((id) => {
          courseViewCounts[id] = (courseViewCounts[id] || 0) + 1;
        });
        const allD = new Set([...(r.activeDeviceIds || []), ...(r.completedDeviceIds || [])]);
        allD.forEach((id) => {
          deviceViewCounts[id] = (deviceViewCounts[id] || 0) + 1;
        });
      });

      const top5 = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 5);
      const bottom5 = (obj) => Object.entries(obj).sort((a, b) => a[1] - b[1]).slice(0, 5);

      const [rDev, rBme, rVC, rVD, rVB, rLeastC, rLeastD] = await Promise.all([
        resolveNames(top5(deviceCompCounts), "products", ["productName"]),
        resolveNames(top5(bmeCounts), "bmessential_module", ["title", "moduleName"]),
        resolveNames(top5(courseViewCounts), "courses", ["title", "courseTitle"]),
        resolveNames(top5(deviceViewCounts), "products", ["productName"]),
        resolveNames(top5(bmeViewCounts), "bmessential_module", ["title", "moduleName"]),
        resolveNames(bottom5(courseViewCounts), "courses", ["title", "courseTitle"]),
        resolveNames(bottom5(deviceViewCounts), "products", ["productName"]),
      ]);

      if (cancelled) return;
      setTopDevicesData(rDev);
      setTopBmessentialsData(rBme);
      setMostViewedCoursesData(rVC);
      setMostViewedDevicesData(rVD);
      setMostViewedBmessentialsData(rVB);
      setLeastViewedCoursesData(rLeastC);
      setLeastViewedDevicesData(rLeastD);
      setContentMetricsLoading(false);
    };

    compute();
    return () => { cancelled = true; };
  }, [isEnterprise, enterpriseLoading, enterpriseRows]);

  // Use enterprise data for snapshot when enterprise; else legacy load
  useEffect(() => {
    if (isEnterprise && !enterpriseLoading) {
      setSnapshot({
        seatUsers: enterpriseSnapshot.seatUsers,
        completedCourses: enterpriseSnapshot.completedCourses,
        completedDevices: enterpriseSnapshot.completedDevices,
        quizzesCompleted: enterpriseSnapshot.quizzesCompleted,
      });
      setLoading(false);
      return;
    }
    if (!isEnterprise) {
      setLoading(true);
    }
  }, [isEnterprise, enterpriseLoading, enterpriseSnapshot]);

  // Enterprise + advancedAnalytics: fill usage-over-time / rankings / depth from seats
  useEffect(() => {
    if (!orgId || !isEnterprise || !showAdvancedAnalytics) return undefined;
    let cancelled = false;

    const loadAdvanced = async () => {
      try {
        const allUsersSnap = await getDocs(
          collection(firestore, "Institutional", orgId, "allUsers")
        );
        if (cancelled) return;
        const seatRows = allUsersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setUsageOverTime(computeUsageOverTime(seatRows, 7));
        setUsageDepth({
          mostViewed: [],
          timeSpent: computeSeatTimeSpentRanking(seatRows, 3),
        });

        const courseCounts = {};
        const userActivity = [];
        seatRows.forEach((seat) => {
          const analytics =
            seat.courseAnalytics && typeof seat.courseAnalytics === "object"
              ? seat.courseAnalytics
              : {};
          const courseIds = Object.keys(analytics);
          courseIds.forEach((id) => {
            courseCounts[id] = (courseCounts[id] || 0) + 1;
          });
          userActivity.push({
            userId: seat.id,
            email: seat.email || seat.id,
            courses: courseIds.length,
            devices: Array.isArray(seat.completedDevices)
              ? seat.completedDevices.length
              : 0,
          });
        });

        const topEntries = Object.entries(courseCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5);
        const namedTopCourses = await Promise.all(
          topEntries.map(async ([id, count]) => {
            try {
              const snap = await getDoc(doc(firestore, "courses", id));
              if (snap.exists()) {
                const d = snap.data();
                return { id, name: d.title || d.courseTitle || id, count };
              }
            } catch (_e) {
              /* ignore */
            }
            return { id, name: id, count };
          })
        );
        if (cancelled) return;
        const topUsers = userActivity
          .sort((a, b) => b.courses + b.devices - (a.courses + a.devices))
          .slice(0, 5);
        setRankings({ topCourses: namedTopCourses, topUsers });
        setUsageDepth({
          mostViewed: namedTopCourses.slice(0, 3).map((c) => ({
            id: c.id,
            label: c.name,
            views: c.count,
          })),
          timeSpent: computeSeatTimeSpentRanking(seatRows, 3),
        });
      } catch (err) {
        if (!cancelled) console.error("Enterprise advanced analytics error:", err);
      }
    };

    loadAdvanced();
    return () => {
      cancelled = true;
    };
  }, [orgId, isEnterprise, showAdvancedAnalytics]);

  useEffect(() => {
    if (!orgId || isEnterprise) return;
    let cancelled = false;

    const load = async () => {
      try {
        const allUsersRef = collection(firestore, "Institutional", orgId, "allUsers");
        const allUsersSnap = await getDocs(allUsersRef);
        if (cancelled) return;
        const seatUsers = allUsersSnap.docs.length;

        // Show basic snapshot as soon as seat count is known
        setSnapshot({
          seatUsers,
          completedCourses: 0,
          completedDevices: 0,
          quizzesCompleted: 0,
        });
        setLoading(false);

        let completedCourses = 0;
        let completedDevices = 0;
        let quizzesCompleted = 0;
        const courseCounts = {};
        const userActivity = [];

        // Fetch all user documents in parallel to avoid slow sequential requests
        const userDocs = await Promise.all(
          allUsersSnap.docs.map(async (d) => {
            const userId = d.id;
            const userRef = doc(firestore, "users", userId);
            const userSnap = await getDoc(userRef);
            return { userId, userSnap };
          })
        );

        if (cancelled) return;

        userDocs.forEach(({ userId, userSnap }) => {
          if (!userSnap.exists()) return;
          const u = userSnap.data();
          const courses = u.courses || [];
          const devices = u.completedDevices || [];
          const quizzes = u.mcq_done_quizzes || [];
          completedCourses += courses.length;
          completedDevices += devices.length;
          quizzesCompleted += quizzes.length;
          courses.forEach((c) => {
            courseCounts[c] = (courseCounts[c] || 0) + 1;
          });
          userActivity.push({
            userId,
            email: u.email || userId,
            courses: courses.length,
            devices: devices.length,
            quizzes: quizzes.length,
          });
        });

        if (cancelled) return;
        setSnapshot({
          seatUsers,
          completedCourses,
          completedDevices,
          quizzesCompleted,
        });

        if (!showAdvancedAnalytics) {
          setUsageOverTime([]);
          setRankings({ topCourses: [], topUsers: [] });
          setUsageDepth({ mostViewed: [], timeSpent: [] });
        } else {
          const seatRows = allUsersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setUsageOverTime(computeUsageOverTime(seatRows, 7));

          const topCourseEntries = Object.entries(courseCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
          const topUsers = userActivity
            .sort((a, b) => b.courses + b.devices - (a.courses + a.devices))
            .slice(0, 5);

          const resolveCourseNames = async (entries) =>
            Promise.all(
              entries.map(async ([id, count]) => {
                try {
                  const snap = await getDoc(doc(firestore, "courses", id));
                  if (snap.exists()) {
                    const d = snap.data();
                    return {
                      id,
                      name: d.title || d.courseTitle || id,
                      count,
                    };
                  }
                } catch (_e) {
                  /* ignore */
                }
                return { id, name: id, count };
              })
            );

          const namedTopCourses = await resolveCourseNames(topCourseEntries);
          if (cancelled) return;
          setRankings({ topCourses: namedTopCourses, topUsers });

          const timeSpent = computeSeatTimeSpentRanking(seatRows, 3);
          setUsageDepth({
            mostViewed: namedTopCourses.slice(0, 3).map((c) => ({
              id: c.id,
              label: c.name,
              views: c.count,
            })),
            timeSpent,
          });
        }

        // ─── Content rankings: Top Devices, Top BMEssentials, Most Viewed ───
        if (cancelled) return;
        const deviceCompCounts = {};
        const bmeUsageCounts = {};
        const courseViewCounts = {};
        const deviceViewCounts = {};
        const bmeViewCounts = {};

        userDocs.forEach(({ userId: _uid, userSnap: uSnap }) => {
          if (!uSnap.exists()) return;
          const ud = uSnap.data();
          (ud.completedDevices || []).forEach((id) => {
            deviceCompCounts[id] = (deviceCompCounts[id] || 0) + 1;
          });
          (ud.saved_bmessentials || []).forEach((item) => {
            const bmId = typeof item === "string" ? item : item?.id || "";
            if (bmId) {
              bmeUsageCounts[bmId] = (bmeUsageCounts[bmId] || 0) + 1;
              bmeViewCounts[bmId] = (bmeViewCounts[bmId] || 0) + 1;
            }
          });
          const allUC = new Set([...(ud.activeCourses || []), ...(ud.courses || [])]);
          allUC.forEach((id) => {
            courseViewCounts[id] = (courseViewCounts[id] || 0) + 1;
          });
          const allUD = new Set([...(ud.activeDevices || []), ...(ud.completedDevices || [])]);
          allUD.forEach((id) => {
            deviceViewCounts[id] = (deviceViewCounts[id] || 0) + 1;
          });
        });

        const resolveContentNames = async (entries, collName, nameFields) =>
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

        const top5 = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 5);
        const bottom5 = (obj) => Object.entries(obj).sort((a, b) => a[1] - b[1]).slice(0, 5);

        const [rDev, rBme, rVCourses, rVDevices, rVBme, rLeastCourses, rLeastDevices] = await Promise.all([
          resolveContentNames(top5(deviceCompCounts), "products", ["productName"]),
          resolveContentNames(top5(bmeUsageCounts), "bmessential_module", ["title", "moduleName"]),
          resolveContentNames(top5(courseViewCounts), "courses", ["title", "courseTitle"]),
          resolveContentNames(top5(deviceViewCounts), "products", ["productName"]),
          resolveContentNames(top5(bmeViewCounts), "bmessential_module", ["title", "moduleName"]),
          resolveContentNames(bottom5(courseViewCounts), "courses", ["title", "courseTitle"]),
          resolveContentNames(bottom5(deviceViewCounts), "products", ["productName"]),
        ]);

        if (!cancelled) {
          setTopDevicesData(rDev);
          setTopBmessentialsData(rBme);
          setMostViewedCoursesData(rVCourses);
          setMostViewedDevicesData(rVDevices);
          setMostViewedBmessentialsData(rVBme);
          setLeastViewedCoursesData(rLeastCourses);
          setLeastViewedDevicesData(rLeastDevices);
          setContentMetricsLoading(false);
        }
      } catch (err) {
        if (!cancelled) console.error("Analytics load error:", err);
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [orgId, isEnterprise, showAdvancedAnalytics]);

  return (
    <div className="analyticsVisibility seatControl">
      <div className="seatControl__header">
        <h1 className="seatControl__title">Analytics visibility</h1>
        <p className="seatControl__subtitle">
          {isEnterprise ? (
            showAdvancedAnalytics ? (
              <>Enterprise: <strong>Time-based trends</strong>, <strong>Rankings</strong>, <strong>Usage depth</strong>.</>
            ) : (
              <>Enterprise: <strong>Snapshot metrics only</strong> (enable Advanced analytics in Enterprise settings for more).</>
            )
          ) : (
            <>Advanced license: <strong>Snapshot metrics only</strong>.</>
          )}
        </p>
      </div>

      {/* Snapshot metrics (all licenses) */}
      <div className="seatControl__listWrap">
        <h2 className="seatControl__listTitle">Snapshot metrics</h2>
        <p className="analyticsVisibility__hint">Current state only — no time-based trends.</p>
        {(loading || (isEnterprise && enterpriseLoading)) ? (
          <div className="seatControl__loading">Loading…</div>
        ) : (
          <>
            <div className="analyticsVisibility__cards">
              <div className="analyticsVisibility__card">
                <span className="analyticsVisibility__cardValue">{snapshot.seatUsers}</span>
                <span className="analyticsVisibility__cardLabel">Seat users</span>
              </div>
              <div className="analyticsVisibility__card">
                <span className="analyticsVisibility__cardValue">{snapshot.completedCourses}</span>
                <span className="analyticsVisibility__cardLabel">Completed courses</span>
              </div>
              <div className="analyticsVisibility__card">
                <span className="analyticsVisibility__cardValue">{snapshot.completedDevices}</span>
                <span className="analyticsVisibility__cardLabel">Completed devices</span>
              </div>
              <div className="analyticsVisibility__card">
                <span className="analyticsVisibility__cardValue">{snapshot.quizzesCompleted}</span>
                <span className="analyticsVisibility__cardLabel">Quizzes completed</span>
              </div>
            </div>
          </>
        )}
      </div>

   

      {/* ─── Most viewed content: Courses, Devices, BMEssentials ─── */}
      <div className="seatControl__listWrap">
        <h2 className="seatControl__listTitle">Most viewed content</h2>
        <p className="analyticsVisibility__hint">Courses, devices, and BMEssentials with the most user interactions (active + completed).</p>
        {contentMetricsLoading ? (
          <div className="seatControl__loading">Loading…</div>
        ) : (
          <div className="analyticsVisibility__threeCol">
            <div className="analyticsVisibility__block">
              <h3 className="analyticsVisibility__blockTitle">Most viewed courses</h3>
              {mostViewedCoursesData.length === 0 ? (
                <p className="analyticsVisibility__empty">No course views yet.</p>
              ) : (
                <ul className="analyticsVisibility__list">
                  {mostViewedCoursesData.map((c, i) => (
                    <li key={c.id}>
                      <span className="analyticsVisibility__rank">#{i + 1}</span> {c.name} — {c.count} {c.count === 1 ? "view" : "views"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="analyticsVisibility__block">
              <h3 className="analyticsVisibility__blockTitle">Most viewed devices</h3>
              {mostViewedDevicesData.length === 0 ? (
                <p className="analyticsVisibility__empty">No device views yet.</p>
              ) : (
                <ul className="analyticsVisibility__list">
                  {mostViewedDevicesData.map((d, i) => (
                    <li key={d.id}>
                      <span className="analyticsVisibility__rank">#{i + 1}</span> {d.name} — {d.count} {d.count === 1 ? "view" : "views"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="analyticsVisibility__block">
              <h3 className="analyticsVisibility__blockTitle">Most viewed BMEssentials</h3>
              {mostViewedBmessentialsData.length === 0 ? (
                <p className="analyticsVisibility__empty">No BMEssentials views yet.</p>
              ) : (
                <ul className="analyticsVisibility__list">
                  {mostViewedBmessentialsData.map((b, i) => (
                    <li key={b.id}>
                      <span className="analyticsVisibility__rank">#{i + 1}</span> {b.name} — {b.count} {b.count === 1 ? "view" : "views"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Enterprise only: Per-user stack & progress detail */}
      {isEnterprise && !enterpriseLoading && (enterpriseError || enterpriseRows.length > 0) && (
        <div className="seatControl__listWrap analyticsVisibility__perUserWrap">
          <h2 className="seatControl__listTitle">Per-user stack & progress</h2>
          <p className="analyticsVisibility__hint">
            Access path, stack contents, and progress for each user. Expand a row for course/device detail.
          </p>
          {enterpriseError && (
            <p className="analyticsVisibility__empty" style={{ color: "var(--error, #e74c3c)" }}>{enterpriseError}</p>
          )}
          {enterpriseRows.length === 0 && !enterpriseError && (
            <p className="analyticsVisibility__empty">No seat users yet. Add users in Seat control.</p>
          )}
          {enterpriseRows.length > 0 && (
            <div className="seatControl__tableWrap analyticsVisibility__tableWrap">
              <table className="seatControl__table analyticsVisibility__perUserTable">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Access path</th>
                    <th>Stack</th>
                    <th>Courses</th>
                    <th>Devices</th>
                    <th>Completed (C/D)</th>
                    <th>Quizzes</th>
                    <th>Progress</th>
                    <th aria-label="Expand row" />
                  </tr>
                </thead>
                <tbody>
                  {paginatedEnterpriseRows.map((r) => (
                    <React.Fragment key={r.userId}>
                      <tr
                        className={`analyticsVisibility__perUserRow ${expandedUserId === r.userId ? "analyticsVisibility__perUserRow--expanded" : ""}`}
                        onClick={() => setExpandedUserId((prev) => (prev === r.userId ? null : r.userId))}
                      >
                        <td>
                          <span className="seatControl__copyable" title={r.email}>
                            {r.email || "—"}
                          </span>
                        </td>
                        <td>{r.accessPath}</td>
                        <td>
                          <span className="analyticsVisibility__stackBadge">
                            {r.stackType}
                            {r.stackName ? ` · ${r.stackName}` : ""}
                          </span>
                        </td>
                        <td>{r.coursesInStack.length}</td>
                        <td>{r.devicesInStack.length}</td>
                        <td>
                          {r.completedCoursesCount} / {r.completedDevicesCount}
                        </td>
                        <td>{r.quizzesCompleted}</td>
                        <td>
                          {r.progressPercent != null ? (
                            <strong className="analyticsVisibility__progressPct">{r.progressPercent}%</strong>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="analyticsVisibility__expandBtn"
                            aria-expanded={expandedUserId === r.userId}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedUserId((prev) => (prev === r.userId ? null : r.userId));
                            }}
                          >
                            {expandedUserId === r.userId ? "▼" : "▶"}
                          </button>
                        </td>
                      </tr>
                      {expandedUserId === r.userId && (
                        <tr className="analyticsVisibility__detailRow">
                          <td colSpan={9}>
                            <div className="analyticsVisibility__detailPanel">
                              <div className="analyticsVisibility__detailBlock">
                                <h4>Courses in stack</h4>
                                {r.coursesInStack.length === 0 ? (
                                  <p className="analyticsVisibility__empty">None</p>
                                ) : (
                                  <ul className="analyticsVisibility__detailList">
                                    {r.coursesInStack.map((title, i) => (
                                      <li key={i}>{title}</li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                              <div className="analyticsVisibility__detailBlock">
                                <h4>Devices in stack</h4>
                                {r.devicesInStack.length === 0 ? (
                                  <p className="analyticsVisibility__empty">None</p>
                                ) : (
                                  <ul className="analyticsVisibility__detailList">
                                    {r.devicesInStack.slice(0, 20).map((name, i) => (
                                      <li key={i}>{name}</li>
                                    ))}
                                    {r.devicesInStack.length > 20 && (
                                      <li>… and {r.devicesInStack.length - 20} more</li>
                                    )}
                                  </ul>
                                )}
                              </div>
                              {r.bmessentialsInStack.length > 0 && (
                                <div className="analyticsVisibility__detailBlock">
                                  <h4>BMEssentials in stack</h4>
                                  <ul className="analyticsVisibility__detailList">
                                    {r.bmessentialsInStack.map((m, i) => (
                                      <li key={i}>{typeof m === "string" ? m : (m && m.id) || "—"}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              <div className="analyticsVisibility__detailBlock">
                                <h4>Progress summary</h4>
                                <p>
                                  Completed courses: <strong>{r.completedCoursesCount}</strong>
                                  {" · "}
                                  Completed devices: <strong>{r.completedDevicesCount}</strong>
                                  {" · "}
                                  Quizzes completed: <strong>{r.quizzesCompleted}</strong>
                                  {r.totalStackItems > 0 && (
                                    <> · Stack progress: <strong>{r.progressPercent ?? 0}%</strong></>
                                  )}
                                </p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {enterpriseRows.length > 0 && (
            <div className="analyticsVisibility__pagination">
              <button
                type="button"
                className="analyticsVisibility__paginationBtn"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </button>
              <span className="analyticsVisibility__paginationInfo">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                className="analyticsVisibility__paginationBtn"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                Next
              </button>

            </div>
          )}
        </div>
      )}

      {showAdvancedAnalytics && (
        <>
          {/* Usage over time (Enterprise only) */}
          <div className="seatControl__listWrap">
            <h2 className="seatControl__listTitle">Usage over time</h2>
            <p className="analyticsVisibility__hint">Activity by period.</p>
            <div className="seatControl__tableWrap">
              <table className="seatControl__table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Activity</th>
                  </tr>
                </thead>
                <tbody>
                  {usageOverTime.length === 0 ? (
                    <tr>
                      <td colSpan={2}>No activity data yet.</td>
                    </tr>
                  ) : (
                    usageOverTime.map((row, i) => (
                      <tr key={i}>
                        <td>{row.period}</td>
                        <td>{row.activity}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Completion trends / Rankings (Enterprise only) */}
          <div className="seatControl__listWrap">
            <h2 className="seatControl__listTitle">Rankings</h2>
            <p className="analyticsVisibility__hint">Most completed courses · Top users by activity.</p>
            <div className="analyticsVisibility__twoCol">
              <div className="analyticsVisibility__block">
                <h3 className="analyticsVisibility__blockTitle">Top courses (completions)</h3>
                {rankings.topCourses.length === 0 ? (
                  <p className="analyticsVisibility__empty">No data yet.</p>
                ) : (
                  <ul className="analyticsVisibility__list">
                    {rankings.topCourses.map((c, i) => (
                      <li key={c.id}>
                        <span className="analyticsVisibility__rank">#{i + 1}</span>{" "}
                        {c.name || c.id} — {c.count}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="analyticsVisibility__block">
                <h3 className="analyticsVisibility__blockTitle">Top users (activity)</h3>
                {rankings.topUsers.length === 0 ? (
                  <p className="analyticsVisibility__empty">No data yet.</p>
                ) : (
                  <ul className="analyticsVisibility__list">
                    {rankings.topUsers.map((u, i) => (
                      <li key={u.userId}>
                        <span className="analyticsVisibility__rank">#{i + 1}</span> {u.email} — {u.courses + u.devices} items
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
              {/* ─── Top content: Top Devices & Top BMEssentials ─── */}
      <div className="seatControl__listWrap">
        <h2 className="seatControl__listTitle">Top content</h2>
        <p className="analyticsVisibility__hint">
          Devices and BMEssentials with the highest completion or engagement across seat users.
        </p>
        {contentMetricsLoading ? (
          <div className="seatControl__loading">Loading…</div>
        ) : (
          <div className="analyticsVisibility__twoCol">
            <div className="analyticsVisibility__block">
              <h3 className="analyticsVisibility__blockTitle">Top devices (completions)</h3>
              {topDevicesData.length === 0 ? (
                <p className="analyticsVisibility__empty">No device completions yet.</p>
              ) : (
                <ul className="analyticsVisibility__list">
                  {topDevicesData.map((d, i) => (
                    <li key={d.id}>
                      <span className="analyticsVisibility__rank">#{i + 1}</span> {d.name} — {d.count} {d.count === 1 ? "completion" : "completions"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="analyticsVisibility__block">
              <h3 className="analyticsVisibility__blockTitle">Top BMEssentials (engagement)</h3>
              {topBmessentialsData.length === 0 ? (
                <p className="analyticsVisibility__empty">No BMEssentials engagement yet.</p>
              ) : (
                <ul className="analyticsVisibility__list">
                  {topBmessentialsData.map((b, i) => (
                    <li key={b.id}>
                      <span className="analyticsVisibility__rank">#{i + 1}</span> {b.name} — {b.count} {b.count === 1 ? "user" : "users"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
          </div>

          {/* Usage depth (Enterprise only) */}
          <div className="seatControl__listWrap">
            <h2 className="seatControl__listTitle">Usage depth</h2>
            <p className="analyticsVisibility__hint">Most-viewed content · Time spent per user or device.</p>
            <div className="analyticsVisibility__twoCol">
              <div className="analyticsVisibility__block">
                <h3 className="analyticsVisibility__blockTitle">Most-viewed content</h3>
                {usageDepth.mostViewed.length === 0 ? (
                  <p className="analyticsVisibility__empty">No data yet.</p>
                ) : (
                  <ul className="analyticsVisibility__list">
                    {usageDepth.mostViewed.map((m, i) => (
                      <li key={m.id}>{m.label} — {m.views} views</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="analyticsVisibility__block">
                <h3 className="analyticsVisibility__blockTitle">Time spent (est.)</h3>
                {usageDepth.timeSpent.length === 0 ? (
                  <p className="analyticsVisibility__empty">No data yet.</p>
                ) : (
                  <ul className="analyticsVisibility__list">
                    {usageDepth.timeSpent.map((t, i) => (
                      <li key={i}>{t.label} — ~{t.minutes} min</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {!showAdvancedAnalytics && isEnterprise && (
        <p className="analyticsVisibility__upgradeHint">
          Enable <strong>Advanced analytics visibility</strong> in Enterprise settings to see time-based trends, rankings, and usage depth.
        </p>
      )}

      {/* ─── Institutional role-based analytics (Tier 1 main admin / Tier 2 professor) ─── */}
      {!adminLoading && isMainAdmin && (
        <MainAdminTierAnalytics
          orgId={orgId}
          mostViewedCourses={mostViewedCoursesData}
          leastViewedCourses={leastViewedCoursesData}
          mostViewedDevices={mostViewedDevicesData}
          leastViewedDevices={leastViewedDevicesData}
        />
      )}
      {!adminLoading && isSubAdmin && !isMainAdmin && (
        <ProfessorTierAnalytics orgId={orgId} professorId={uid} />
      )}
    </div>
  );
}
