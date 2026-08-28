import React, { useState, useEffect, useMemo } from "react";
import { doc, getDoc, getDocs, collection } from "firebase/firestore";
import { firestore } from "../../../firebase";
import {
  PAGE_SIZE,
  formatDuration,
  formatWhen,
  avgProgress,
  loadProfessorCourseSummaries,
  loadCourseStudents,
  StatCard,
  DetailBox,
  ProgressCell,
  Pagination,
  usePagedList,
  DetailPageShell,
  MaterialTypeBadge,
  materialOverviewLabel,
} from "./InstitutionalDashboard";
import {
  MATERIAL_TYPES,
  MATERIAL_TYPE_LABELS,
  normalizeMaterialType,
} from "../../../utils/professorCourseUtils";
import {
  isStudentAtRisk,
  computeDepartmentUsage,
  computeCompletionAndRisk,
  computeProfessorComparisonFromSeats,
  computeCourseDropOffHeatmap,
  computeQuizPerformanceForCourse,
  downloadCSV,
  downloadPDFReport,
} from "../../../utils/instituteAnalyticsEngine";
import "./InstitutionalDashboard.css";
import "./CourseConfiguration.css";
import "./TierAnalyticsSections.css";

function RankedList({ items, emptyLabel }) {
  if (!items || items.length === 0) {
    return <p className="analyticsVisibility__empty">{emptyLabel || "No data yet."}</p>;
  }
  return (
    <ul className="analyticsVisibility__list">
      {items.map((it, i) => (
        <li key={it.id || i}>
          <span className="analyticsVisibility__rank">#{i + 1}</span> {it.name} — {it.count}{" "}
          {it.count === 1 ? "view" : "views"}
        </li>
      ))}
    </ul>
  );
}

function heatLevel(pct) {
  if (pct >= 70) return "high";
  if (pct >= 40) return "mid";
  return "low";
}

/* ─────────────────────────── TIER 1 — MAIN ADMIN ─────────────────────────── */

export function MainAdminTierAnalytics({
  orgId,
  mostViewedCourses = [],
  leastViewedCourses = [],
  mostViewedDevices = [],
  leastViewedDevices = [],
}) {
  const [loading, setLoading] = useState(true);
  const [seats, setSeats] = useState([]);
  const [professors, setProfessors] = useState([]);
  const [view, setView] = useState("overview"); // overview | atRisk | professors | professorCourses
  const [selectedProfessor, setSelectedProfessor] = useState(null);
  const [professorCourses, setProfessorCourses] = useState([]);
  const [professorCoursesLoading, setProfessorCoursesLoading] = useState(false);

  useEffect(() => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const [seatSnap, professorsSnap, orgSnap] = await Promise.all([
          getDocs(collection(firestore, "Institutional", orgId, "allUsers")),
          getDocs(collection(firestore, "institutesAnalytics", orgId, "professors")),
          getDoc(doc(firestore, "Institutional", orgId)),
        ]);
        if (cancelled) return;

        const seatRows = seatSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setSeats(seatRows);

        const orgData = orgSnap.exists() ? orgSnap.data() : {};
        const adminsArr = Array.isArray(orgData?.admins) ? orgData.admins : [];
        const professorDocs = professorsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const professorMap = new Map(professorDocs.map((p) => [p.id, p]));
        adminsArr.forEach((a) => {
          if (a?.uid && a.role !== "main" && !professorMap.has(a.uid)) {
            professorMap.set(a.uid, {
              id: a.uid,
              email: a.email || "",
              role: "sub",
              name: a.email || a.uid,
            });
          }
        });

        const bundles = await Promise.all(
          [...professorMap.values()].map(async (p) => {
            const list = await loadProfessorCourseSummaries(orgId, p.id, p);
            return { professor: p, courses: list };
          })
        );
        if (cancelled) return;

        const professorRows = bundles.map(({ professor: p, courses: list }) => ({
          id: p.id,
          email: p.email || "",
          name: p.name || p.email || p.id,
          role: p.role || "sub",
          courseCount: list.length,
          studentCount: list.reduce((acc, c) => acc + (c.studentCount || 0), 0),
        }));
        setProfessors(professorRows);
      } catch (err) {
        console.error("MainAdminTierAnalytics load error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [orgId]);

  const usage = useMemo(() => computeDepartmentUsage(seats), [seats]);
  const completionRisk = useMemo(() => computeCompletionAndRisk(seats), [seats]);
  const professorComparison = useMemo(
    () => computeProfessorComparisonFromSeats(seats, professors),
    [seats, professors]
  );

  const atRiskPaged = usePagedList(completionRisk.atRiskList);
  const professorPaged = usePagedList(professorComparison);

  const handleExportProfessorsCSV = () => {
    downloadCSV(
      "professor_performance.csv",
      ["name", "email", "courseCount", "studentCount", "avgProgress", "activeStudents", "atRiskStudents", "completedCount"],
      professorComparison
    );
  };

  const handleExportAtRiskCSV = () => {
    downloadCSV(
      "at_risk_students.csv",
      ["email", "courseTitle", "progressPercent", "lastActiveAt", "reason", "professorId"],
      completionRisk.atRiskList
    );
  };

  const handleExportPDF = () => {
    downloadPDFReport("Department Analytics Report", [
      {
        heading: "Overview",
        lines: [
          `Licensed seats: ${usage.total}`,
          `Activated seats: ${usage.activated} (${usage.activatedPct}%)`,
          `Dormant seats: ${usage.dormant} (${usage.dormantPct}%)`,
          `Daily active students: ${usage.daily} (${usage.dailyPct}%)`,
          `Weekly active students: ${usage.weekly} (${usage.weeklyPct}%)`,
          `Monthly active students: ${usage.monthly} (${usage.monthlyPct}%)`,
          `Completion rate: ${completionRisk.completionPct}% (${completionRisk.completed}/${completionRisk.totalAssignments})`,
          `At-risk students: ${completionRisk.atRisk} (${completionRisk.atRiskPct}%)`,
        ],
      },
      {
        heading: "Professor / sub-admin comparison",
        lines: professorComparison.map(
          (p) =>
            `${p.name} — ${p.studentCount} students, avg progress ${p.avgProgress}%, active ${p.activeStudents}, at-risk ${p.atRiskStudents}, completed ${p.completedCount}`
        ),
      },
      {
        heading: "Most used courses",
        lines: mostViewedCourses.length
          ? mostViewedCourses.map((c) => `${c.name} — ${c.count} views`)
          : ["No data yet."],
      },
      {
        heading: "Least used courses",
        lines: leastViewedCourses.length
          ? leastViewedCourses.map((c) => `${c.name} — ${c.count} views`)
          : ["No data yet."],
      },
    ]);
  };

  if (view === "atRisk") {
    const numbered = atRiskPaged.pageItems.map((r, i) => ({
      ...r,
      _rowNum: (atRiskPaged.page - 1) * PAGE_SIZE + i + 1,
    }));
    return (
      <DetailPageShell
        title="At-risk students"
        subtitle="Disengaging or stalled students, aggregated across the whole department"
        onBack={() => setView("overview")}
        search={atRiskPaged.search}
        setSearch={atRiskPaged.setSearch}
        pagination={
          <Pagination
            page={atRiskPaged.page}
            pageCount={atRiskPaged.pageCount}
            total={atRiskPaged.total}
            pageSize={PAGE_SIZE}
            onPageChange={atRiskPaged.setPage}
          />
        }
      >
        {numbered.length === 0 ? (
          <p className="instDash__empty">No at-risk students right now.</p>
        ) : (
          <div className="seatControl__tableWrap">
            <table className="seatControl__table instDash__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Progress</th>
                  <th>Last active</th>
                  <th>Flag</th>
                </tr>
              </thead>
              <tbody>
                {numbered.map((r) => (
                  <tr key={`${r.studentId}-${r.courseId}`}>
                    <td>{r._rowNum}</td>
                    <td>{r.email}</td>
                    <td>{r.courseTitle}</td>
                    <td>
                      <ProgressCell percent={r.progressPercent} />
                    </td>
                    <td>{formatWhen(r.lastActiveAt)}</td>
                    <td>
                      <span className="instDash__activation instDash__activation--off">
                        {r.reason}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DetailPageShell>
    );
  }

  if (view === "professorCourses") {
    return (
      <DetailPageShell
        title={selectedProfessor?.name || "Professor courses"}
        subtitle="Materials assigned to this professor / sub-admin — individual course performance"
        onBack={() => {
          setView("professors");
          setSelectedProfessor(null);
          setProfessorCourses([]);
        }}
      >
        {professorCoursesLoading ? (
          <p className="instDash__empty">Loading courses…</p>
        ) : professorCourses.length === 0 ? (
          <p className="instDash__empty">No courses assigned yet.</p>
        ) : (
          <div className="seatControl__tableWrap">
            <table className="seatControl__table instDash__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Course / material</th>
                  <th>Type</th>
                  <th>Students</th>
                  <th>Avg progress</th>
                  <th>Completed</th>
                </tr>
              </thead>
              <tbody>
                {professorCourses.map((c, i) => (
                  <tr key={c.id || i}>
                    <td>{i + 1}</td>
                    <td>{c.title || c.courseTitle || c.name || c.id}</td>
                    <td>
                      <MaterialTypeBadge
                        materialType={normalizeMaterialType(c.materialType || c.type)}
                      />
                    </td>
                    <td>{c.studentCount || 0}</td>
                    <td>
                      <ProgressCell
                        percent={
                          Number(c.avgProgress) ||
                          avgProgress(Array.isArray(c.students) ? c.students : []) ||
                          0
                        }
                      />
                    </td>
                    <td>{c.completedCount ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DetailPageShell>
    );
  }

  if (view === "professors") {
    const numbered = professorPaged.pageItems.map((p, i) => ({
      ...p,
      _rowNum: (professorPaged.page - 1) * PAGE_SIZE + i + 1,
    }));
    return (
      <DetailPageShell
        title="Professor & sub-admin comparison"
        subtitle="Ranked by average student progress and active engagement"
        onBack={() => setView("overview")}
        search={professorPaged.search}
        setSearch={professorPaged.setSearch}
        pagination={
          <Pagination
            page={professorPaged.page}
            pageCount={professorPaged.pageCount}
            total={professorPaged.total}
            pageSize={PAGE_SIZE}
            onPageChange={professorPaged.setPage}
          />
        }
      >
        {numbered.length === 0 ? (
          <p className="instDash__empty">No professor data yet.</p>
        ) : (
          <div className="seatControl__tableWrap">
            <table className="seatControl__table instDash__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Professor</th>
                  <th>Courses</th>
                  <th>Students</th>
                  <th>Avg progress</th>
                  <th>Active (30d)</th>
                  <th>At-risk</th>
                  <th>Completed</th>
                </tr>
              </thead>
              <tbody>
                {numbered.map((p) => (
                  <tr
                    key={p.id}
                    className="instDash__clickRow"
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      setSelectedProfessor(p);
                      setProfessorCourses([]);
                      setProfessorCoursesLoading(true);
                      setView("professorCourses");
                      loadProfessorCourseSummaries(orgId, p.id, p)
                        .then(async (list) => {
                          const base = list || [];
                          const enriched = await Promise.all(
                            base.map(async (c) => {
                              try {
                                const students = await loadCourseStudents(
                                  orgId,
                                  p.id,
                                  c.id
                                );
                                const completedCount = (students || []).filter(
                                  (s) =>
                                    s.completed === true ||
                                    Number(s.progressPercent) >= 100
                                ).length;
                                return {
                                  ...c,
                                  students,
                                  avgProgress: avgProgress(students || []),
                                  completedCount,
                                };
                              } catch (_e) {
                                return {
                                  ...c,
                                  avgProgress: Number(c.avgProgress) || 0,
                                  completedCount: c.completedCount ?? 0,
                                };
                              }
                            })
                          );
                          setProfessorCourses(enriched);
                        })
                        .catch((err) => {
                          console.error("Professor courses load error:", err);
                          setProfessorCourses([]);
                        })
                        .finally(() => setProfessorCoursesLoading(false));
                    }}
                  >
                    <td>{p._rowNum}</td>
                    <td>
                      <div className="instDash__studentCell">
                        <strong>{p.name}</strong>
                        {p.email && p.email !== p.name ? (
                          <span className="instDash__muted">{p.email}</span>
                        ) : null}
                      </div>
                    </td>
                    <td>{p.courseCount}</td>
                    <td>{p.studentCount}</td>
                    <td>
                      <ProgressCell percent={p.avgProgress} />
                    </td>
                    <td>{p.activeStudents}</td>
                    <td>{p.atRiskStudents}</td>
                    <td>{p.completedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DetailPageShell>
    );
  }

  return (
    <div className="tierAnalytics instDash instDash--tier1">
      <div className="instDash__header">
        <h2 className="instDash__title">Department analytics — Tier 1 (Main admin)</h2>
        <p className="instDash__subtitle">
          Bird's-eye view of the whole department's health, computed from {usage.total} seat
          accounts — for justifying renewal and reporting upward.
        </p>
      </div>

      {loading ? (
        <div className="instDash__loading">Loading department analytics…</div>
      ) : (
        <>
          <div className="tierAnalytics__statsRow">
            <StatCard label="Daily active" value={`${usage.daily} (${usage.dailyPct}%)`} sub="Last 24h" />
            <StatCard label="Weekly active" value={`${usage.weekly} (${usage.weeklyPct}%)`} sub="Last 7 days" />
            <StatCard label="Monthly active" value={`${usage.monthly} (${usage.monthlyPct}%)`} sub="Last 30 days" />
            <StatCard label="Licensed seats" value={usage.total} sub="Total allocated" />
          </div>

          <div className="userDashbpardSavedDevices">
            <div className="userDashboardSavedDevicesBox">
              <div className="userDashboardSavedDevicesBoxHeading">
                <p>Seat utilization</p>
                <p>License adoption</p>
              </div>
              <div className="institutionalDashboard__cardContent">
                <div className="institutionalDashboard__metricValue">{usage.activatedPct}%</div>
                <div className="institutionalDashboard__metricLabel">
                  {usage.activated} activated · {usage.dormant} dormant seats
                </div>
              </div>
            </div>
            <div className="userDashboardSavedDevicesBox">
              <div className="userDashboardSavedDevicesBoxHeading">
                <p>Completion & progression</p>
                <p>Department-wide</p>
              </div>
              <div className="institutionalDashboard__cardContent">
                <div className="institutionalDashboard__metricValue">
                  {completionRisk.completionPct}%
                </div>
                <div className="institutionalDashboard__metricLabel">
                  {completionRisk.completed} of {completionRisk.totalAssignments} assignments
                  finished
                </div>
              </div>
            </div>
          </div>

          <div className="userDashbpardSavedDevices">
            <DetailBox
              title="At-risk students"
              subtitle="Browse"
              value={completionRisk.atRisk}
              hint={`${completionRisk.atRiskPct}% of assignments — inactive or stalled`}
              onClick={() => setView("atRisk")}
              disabled={!completionRisk.atRiskList.length}
            />
            <DetailBox
              title="Professor comparison"
              subtitle="Browse"
              value={professors.length}
              hint="Ranked by avg progress & engagement"
              onClick={() => setView("professors")}
              disabled={!professors.length}
            />
          </div>

          <div className="seatControl__listWrap">
            <h2 className="seatControl__listTitle">Course & device coverage</h2>
            <p className="analyticsVisibility__hint">
              Most and least used courses/devices across the whole department.
            </p>
            <div className="analyticsVisibility__twoCol">
              <div className="analyticsVisibility__block">
                <h3 className="analyticsVisibility__blockTitle">Most used courses</h3>
                <RankedList items={mostViewedCourses} emptyLabel="No course views yet." />
              </div>
              <div className="analyticsVisibility__block">
                <h3 className="analyticsVisibility__blockTitle">Least used courses</h3>
                <RankedList items={leastViewedCourses} emptyLabel="No course data yet." />
              </div>
            </div>
            <div className="analyticsVisibility__twoCol" style={{ marginTop: 16 }}>
              <div className="analyticsVisibility__block">
                <h3 className="analyticsVisibility__blockTitle">Most used devices</h3>
                <RankedList items={mostViewedDevices} emptyLabel="No device views yet." />
              </div>
              <div className="analyticsVisibility__block">
                <h3 className="analyticsVisibility__blockTitle">Least used devices</h3>
                <RankedList items={leastViewedDevices} emptyLabel="No device data yet." />
              </div>
            </div>
          </div>

          <div className="tierAnalytics__exportRow">
            <button type="button" className="instDash__pageBtn" onClick={handleExportProfessorsCSV}>
              Export professor performance (CSV)
            </button>
            <button type="button" className="instDash__pageBtn" onClick={handleExportAtRiskCSV}>
              Export at-risk students (CSV)
            </button>
            <button type="button" className="instDash__pageBtn" onClick={handleExportPDF}>
              Export summary report (PDF)
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ─────────────────────────── TIER 2 — PROFESSOR ─────────────────────────── */

export function ProfessorTierAnalytics({ orgId, professorId }) {
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [heatmap, setHeatmap] = useState(null);
  const [heatmapLoading, setHeatmapLoading] = useState(false);
  const [quizPerf, setQuizPerf] = useState(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [drillStudent, setDrillStudent] = useState(null);
  const [view, setView] = useState("overview"); // overview | heatmap | quiz

  useEffect(() => {
    if (!orgId || !professorId) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const list = await loadProfessorCourseSummaries(orgId, professorId, {
          email: localStorage.getItem("email") || "",
        });
        if (cancelled) return;
        setCourses(list);
        setSelectedCourseId((prev) =>
          prev && list.some((c) => c.id === prev) ? prev : list[0]?.id || null
        );
      } catch (err) {
        console.error("ProfessorTierAnalytics load error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [orgId, professorId]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  useEffect(() => {
    if (!selectedCourseId || !orgId || !professorId) {
      setStudents([]);
      return;
    }
    let cancelled = false;

    (async () => {
      setStudentsLoading(true);
      setHeatmap(null);
      setQuizPerf(null);
      setView("overview");
      try {
        const list = await loadCourseStudents(orgId, professorId, selectedCourseId);
        if (!cancelled) setStudents(list);
      } catch (err) {
        console.error(err);
        if (!cancelled) setStudents([]);
      } finally {
        if (!cancelled) setStudentsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedCourseId, orgId, professorId]);

  const leaderboard = useMemo(
    () => [...students].sort((a, b) => (b.progressPercent || 0) - (a.progressPercent || 0)),
    [students]
  );
  const leaderboardPaged = usePagedList(leaderboard);

  const atRiskStudents = useMemo(
    () =>
      students
        .map((s) => ({ ...s, ...isStudentAtRisk(s) }))
        .filter((s) => s.atRisk),
    [students]
  );

  const assignmentBreakdown = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    let notStarted = 0;
    students.forEach((s) => {
      const pct = s.progressPercent || 0;
      if (s.completed || pct >= 100) completed += 1;
      else if (pct > 0) inProgress += 1;
      else notStarted += 1;
    });
    return { total: students.length, completed, inProgress, notStarted };
  }, [students]);

  const loadHeatmap = async () => {
    if (!selectedCourse || !students.length) return;
    setHeatmapLoading(true);
    try {
      const ids = students.map((s) => s.studentId || s.id);
      const data = await computeCourseDropOffHeatmap(selectedCourse.id, ids, {
        isBasicCourse: selectedCourse.isBasicCourse,
      });
      setHeatmap(data);
      setView("heatmap");
    } catch (err) {
      console.error(err);
    } finally {
      setHeatmapLoading(false);
    }
  };

  const loadQuizPerf = async () => {
    if (!selectedCourse || !students.length) return;
    setQuizLoading(true);
    try {
      const ids = students.map((s) => s.studentId || s.id);
      const data = await computeQuizPerformanceForCourse(selectedCourse.id, ids);
      setQuizPerf(data);
      setView("quiz");
    } catch (err) {
      console.error(err);
    } finally {
      setQuizLoading(false);
    }
  };

  const handleExportCSV = () => {
    if (!selectedCourse) return;
    downloadCSV(
      `${(selectedCourse.title || selectedCourse.id).replace(/\s+/g, "_")}_students.csv`,
      ["studentId", "email", "name", "progressPercent", "completed", "timeSpentSeconds", "lastActiveAt"],
      students.map((s) => ({
        studentId: s.studentId || s.id,
        email: s.email,
        name: s.name,
        progressPercent: s.progressPercent,
        completed: s.completed,
        timeSpentSeconds: s.timeSpentSeconds,
        lastActiveAt: s.lastActiveAt,
      }))
    );
  };

  if (loading) {
    return <div className="instDash__loading">Loading your material analytics…</div>;
  }

  if (!courses.length) {
    return (
      <p className="instDash__empty">
        Assign materials in <strong>Material Configuration</strong> to unlock
        per-item analytics here.
      </p>
    );
  }

  if (drillStudent) {
    const s = drillStudent;
    const risk = isStudentAtRisk(s);
    return (
      <div className="instDash instDash--detail">
        <button
          type="button"
          className="instDash__backBtn"
          onClick={() => setDrillStudent(null)}
        >
          ← Back to {selectedCourse?.title || "course"}
        </button>
        <div className="instDash__header">
          <h1 className="instDash__title">{s.name || s.email || s.studentId}</h1>
          <p className="instDash__subtitle">{s.email}</p>
        </div>
        <div className="tierAnalytics__statsRow">
          <StatCard
            label="Progress"
            value={`${s.progressPercent || 0}%`}
            sub={s.totalTopics ? `${s.completedTopics || 0}/${s.totalTopics} topics` : undefined}
          />
          <StatCard label="Time spent" value={formatDuration(s.timeSpentSeconds)} />
          <StatCard label="Last active" value={formatWhen(s.lastActiveAt)} />
          <StatCard
            label="Status"
            value={risk.atRisk ? "At risk" : "On track"}
            sub={risk.reason || (s.completed ? "Completed" : undefined)}
          />
        </div>
        <div className="userDashbpardSavedDevices">
          <div className="userDashboardSavedDevicesBox">
            <div className="userDashboardSavedDevicesBoxHeading">
              <p>Chapters completed</p>
              <p>{(s.chaptersCompleted || []).length}</p>
            </div>
            <div className="institutionalDashboard__cardContent">
              {(s.chaptersCompleted || []).length === 0 ? (
                <p className="institutionalDashboard__empty">None yet</p>
              ) : (
                <ul className="institutionalDashboard__rankList">
                  {(s.chaptersCompleted || []).slice(0, 10).map((c, i) => (
                    <li key={i}>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="userDashboardSavedDevicesBox">
            <div className="userDashboardSavedDevicesBoxHeading">
              <p>Quizzes completed</p>
              <p>{(s.quizzesCompleted || []).length}</p>
            </div>
            <div className="institutionalDashboard__cardContent">
              {(s.quizzesCompleted || []).length === 0 ? (
                <p className="institutionalDashboard__empty">None yet</p>
              ) : (
                <ul className="institutionalDashboard__rankList">
                  {(s.quizzesCompleted || []).slice(0, 10).map((q, i) => (
                    <li key={i}>
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
        <div className="seatControl__listWrap">
          <h2 className="seatControl__listTitle">Progress history</h2>
          {(s.progressHistory || []).length === 0 ? (
            <p className="analyticsVisibility__empty">No history yet.</p>
          ) : (
            <ul className="analyticsVisibility__list">
              {[...(s.progressHistory || [])]
                .reverse()
                .slice(0, 15)
                .map((h, i) => (
                  <li key={i}>
                    {formatWhen(h.at)} — {h.progressPercent}% {h.note ? `(${h.note})` : ""}
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  if (view === "heatmap") {
    return (
      <div className="instDash instDash--detail">
        <button type="button" className="instDash__backBtn" onClick={() => setView("overview")}>
          ← Back to course
        </button>
        <div className="instDash__header">
          <h1 className="instDash__title">
            {selectedCourse?.title || selectedCourseId} — engagement heat map
          </h1>
          <p className="instDash__subtitle">
            % of assigned students who reached each topic. Lowest numbers show exactly where
            students drop off.
          </p>
        </div>
        {heatmapLoading ? (
          <div className="instDash__loading">Computing heat map…</div>
        ) : !heatmap || heatmap.length === 0 ? (
          <p className="instDash__empty">No chapter/topic data found for this course.</p>
        ) : (
          heatmap.map((chapter) => (
            <div key={chapter.chapterId} className="seatControl__listWrap">
              <h2 className="seatControl__listTitle">
                {chapter.chapterTitle} — avg {chapter.avgCompletionPct}%
              </h2>
              <div className="tierAnalytics__heatmapRow">
                {chapter.topics.map((t) => (
                  <div
                    key={t.id}
                    className={`tierAnalytics__heatCell tierAnalytics__heatCell--${heatLevel(t.completionPct)}`}
                    title={`${t.title}: ${t.completionPct}% (${t.completedCount}/${t.totalStudents})`}
                  >
                    <span className="tierAnalytics__heatCellPct">{t.completionPct}%</span>
                    <span className="tierAnalytics__heatCellTitle">{t.title}</span>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (view === "quiz") {
    return (
      <div className="instDash instDash--detail">
        <button type="button" className="instDash__backBtn" onClick={() => setView("overview")}>
          ← Back to course
        </button>
        <div className="instDash__header">
          <h1 className="instDash__title">
            {selectedCourse?.title || selectedCourseId} — quiz performance
          </h1>
          <p className="instDash__subtitle">
            Average score per quiz across the class (weakest first), and each student's overall
            quiz score.
          </p>
        </div>
        {quizLoading ? (
          <div className="instDash__loading">Computing quiz performance…</div>
        ) : !quizPerf ? null : (
          <>
            <div className="seatControl__listWrap">
              <h2 className="seatControl__listTitle">Quiz averages</h2>
              {quizPerf.quizzes.length === 0 ? (
                <p className="analyticsVisibility__empty">
                  No quiz attempts recorded yet for this course.
                </p>
              ) : (
                <div className="seatControl__tableWrap">
                  <table className="seatControl__table instDash__table">
                    <thead>
                      <tr>
                        <th>Quiz</th>
                        <th>Chapter</th>
                        <th>Attempts</th>
                        <th>Avg score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {quizPerf.quizzes.map((q) => (
                        <tr key={`${q.chapterId}-${q.quizId}`}>
                          <td>{q.quizId}</td>
                          <td>{q.chapterId || "—"}</td>
                          <td>{q.attempts}</td>
                          <td>
                            <ProgressCell percent={q.avgScorePct} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="seatControl__listWrap">
              <h2 className="seatControl__listTitle">Student quiz scores</h2>
              {quizPerf.studentScores.length === 0 ? (
                <p className="analyticsVisibility__empty">No student scores yet.</p>
              ) : (
                <ul className="analyticsVisibility__list">
                  {quizPerf.studentScores.map((s, i) => {
                    const match = students.find((st) => (st.studentId || st.id) === s.studentId);
                    return (
                      <li key={s.studentId}>
                        <span className="analyticsVisibility__rank">#{i + 1}</span>{" "}
                        {match?.email || match?.name || s.studentId} — {s.scorePct}% (
                        {s.quizzesTaken} quizzes)
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  const numbered = leaderboardPaged.pageItems.map((s, i) => ({
    ...s,
    _rowNum: (leaderboardPaged.page - 1) * PAGE_SIZE + i + 1,
  }));

  const selectedMaterialType = normalizeMaterialType(selectedCourse?.materialType);
  const isCourseMaterial = selectedMaterialType === MATERIAL_TYPES.COURSE;

  return (
    <div className="tierAnalytics instDash instDash--tier2">
      <div className="instDash__header">
        <h2 className="instDash__title">Material analytics — Tier 2 (Professor)</h2>
        <p className="instDash__subtitle">
          Pick a course, device, or BMEssence module to see student progress,
          assignment tracking, and at-risk flags. Course-only tools include
          drop-off heat maps and quiz performance.
        </p>
      </div>

      <div className="instDash__chips" role="tablist" aria-label="Your materials">
        {courses.map((c) => {
          const active = c.id === selectedCourseId;
          const materialType = normalizeMaterialType(c.materialType);
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`instDash__chip ${active ? "instDash__chip--active" : ""}`}
              onClick={() => setSelectedCourseId(c.id)}
            >
              <span className="instDash__chipTitleRow">
                <MaterialTypeBadge materialType={materialType} />
                <span className="instDash__chipTitle">{c.title || c.id}</span>
              </span>
              <span className="instDash__chipMeta">
                {c.studentCount} student{c.studentCount === 1 ? "" : "s"}
              </span>
            </button>
          );
        })}
      </div>

      {studentsLoading ? (
        <div className="instDash__loading">Loading students…</div>
      ) : selectedCourse ? (
        <>
          <div className="instDash__selectedHeader instDash__selectedHeader--inline">
            <div>
              <span className="instDash__eyebrow">
                {materialOverviewLabel(selectedCourse.materialType)}
              </span>
              <div className="instDash__selectedTitleRow">
                <MaterialTypeBadge materialType={selectedCourse.materialType} />
                <h3>{selectedCourse.title || selectedCourse.id}</h3>
              </div>
            </div>
          </div>

          <div className="tierAnalytics__statsRow">
            <StatCard label="Students" value={students.length} />
            <StatCard label="Avg progress" value={`${avgProgress(students)}%`} />
            <StatCard
              label="Completed"
              value={`${assignmentBreakdown.completed}/${assignmentBreakdown.total}`}
            />
            <StatCard label="At-risk" value={atRiskStudents.length} sub="Inactive or stalled" />
          </div>

          <div className="userDashbpardSavedDevices">
            <div className="userDashboardSavedDevicesBox">
              <div className="userDashboardSavedDevicesBoxHeading">
                <p>Assignment tracking</p>
                <p>{MATERIAL_TYPE_LABELS[selectedMaterialType]}</p>
              </div>
              <div className="institutionalDashboard__cardContent institutionalDashboard__analyticsGrid">
                <div className="institutionalDashboard__miniMetric">
                  <span className="institutionalDashboard__miniValue">
                    {assignmentBreakdown.completed}
                  </span>
                  <span className="institutionalDashboard__miniLabel">Completed</span>
                </div>
                <div className="institutionalDashboard__miniMetric">
                  <span className="institutionalDashboard__miniValue">
                    {assignmentBreakdown.inProgress}
                  </span>
                  <span className="institutionalDashboard__miniLabel">In progress</span>
                </div>
                <div className="institutionalDashboard__miniMetric">
                  <span className="institutionalDashboard__miniValue">
                    {assignmentBreakdown.notStarted}
                  </span>
                  <span className="institutionalDashboard__miniLabel">Not started</span>
                </div>
              </div>
            </div>
            <DetailBox
              title="Drop-off heat map"
              subtitle={isCourseMaterial ? "Load" : "Courses only"}
              value={heatmapLoading ? "…" : isCourseMaterial ? "Engagement" : "N/A"}
              hint={
                isCourseMaterial
                  ? "Which sections/topics students disengage from"
                  : "Available for course assignments only"
              }
              onClick={loadHeatmap}
              disabled={!isCourseMaterial || !students.length || heatmapLoading}
            />
          </div>

          <div className="userDashbpardSavedDevices">
            <DetailBox
              title="Quiz performance"
              subtitle={isCourseMaterial ? "Load" : "Courses only"}
              value={quizLoading ? "…" : isCourseMaterial ? "Scores" : "N/A"}
              hint={
                isCourseMaterial
                  ? "Average score per quiz, weakest first"
                  : "Available for course assignments only"
              }
              onClick={loadQuizPerf}
              disabled={!isCourseMaterial || !students.length || quizLoading}
            />
            <div className="userDashboardSavedDevicesBox">
              <div className="userDashboardSavedDevicesBoxHeading">
                <p>Export</p>
                <p>{MATERIAL_TYPE_LABELS[selectedMaterialType]}</p>
              </div>
              <div className="institutionalDashboard__cardContent">
                <button type="button" className="instDash__pageBtn" onClick={handleExportCSV}>
                  Export roster (CSV)
                </button>
              </div>
            </div>
          </div>

          <div className="seatControl__listWrap">
            <h2 className="seatControl__listTitle">Student leaderboard</h2>
            <p className="analyticsVisibility__hint">
              Ranked by progress within {selectedCourse.title || selectedCourse.id}{" "}
              ({MATERIAL_TYPE_LABELS[selectedMaterialType]}). Click a student to drill
              into their full activity.
            </p>
            <div className="instDash__searchRow">
              <input
                type="search"
                className="instDash__search"
                placeholder="Search students…"
                value={leaderboardPaged.search}
                onChange={(e) => leaderboardPaged.setSearch(e.target.value)}
              />
            </div>
            {numbered.length === 0 ? (
              <p className="instDash__empty">No students match this view.</p>
            ) : (
              <div className="seatControl__tableWrap">
                <table className="seatControl__table instDash__table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>Progress</th>
                      <th>Time spent</th>
                      <th>Last active</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {numbered.map((s) => {
                      const risk = isStudentAtRisk(s);
                      return (
                        <tr
                          key={s.id}
                          className="tierAnalytics__clickableRow"
                          onClick={() => setDrillStudent(s)}
                        >
                          <td>{s._rowNum}</td>
                          <td>
                            <div className="instDash__studentCell">
                              <strong>{s.name || s.email || s.studentId}</strong>
                              {s.email && s.name ? (
                                <span className="instDash__muted">{s.email}</span>
                              ) : null}
                            </div>
                          </td>
                          <td>
                            <ProgressCell
                              percent={s.progressPercent}
                              completedTopics={s.completedTopics}
                              totalTopics={s.totalTopics}
                            />
                          </td>
                          <td>{formatDuration(s.timeSpentSeconds)}</td>
                          <td>{formatWhen(s.lastActiveAt)}</td>
                          <td>
                            {risk.atRisk ? (
                              <span className="instDash__activation instDash__activation--off">
                                At risk · {risk.reason}
                              </span>
                            ) : (
                              <span className="instDash__activation instDash__activation--on">
                                On track
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={leaderboardPaged.page}
              pageCount={leaderboardPaged.pageCount}
              total={leaderboardPaged.total}
              pageSize={PAGE_SIZE}
              onPageChange={leaderboardPaged.setPage}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
