import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  doc,
  getDocs,
  collection,
  getDoc,
} from "firebase/firestore";
import { firestore } from "../../../firebase";
import { useInstitutionalAdmin } from "../../../hooks/useInstitutionalAdmin";
import {
  getAssignmentStatus,
  toDate,
  MATERIAL_TYPES,
  MATERIAL_TYPE_LABELS,
  parseMaterialDocId,
  normalizeMaterialType,
} from "../../../utils/professorCourseUtils";
import { refreshAnalyticsProgressFromTopicReads } from "../../../utils/syncProfessorStudentProgress";
import { isStudentAtRisk } from "../../../utils/instituteAnalyticsEngine";
import "../../../userDashbord/userDashboard/userDashboard.css";
import "../../../userDashbord/seatControl/seatControl.css";
import "./InstitutionalDashboard.css";
import "./CourseConfiguration.css";
import "./TierAnalyticsSections.css";

export const PAGE_SIZE = 25;

export function formatDuration(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm ? `${h}h ${rm}m` : `${h}h`;
}

export function formatRemaining(endAt) {
  const end = toDate(endAt);
  if (!end) return "—";
  const ms = end.getTime() - Date.now();
  if (ms <= 0) return "Expired";
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  if (days > 0) return `${days}d ${hours}h left`;
  const mins = Math.floor((ms % 3600000) / 60000);
  return `${hours}h ${mins}m left`;
}

export function formatWhen(value) {
  const d = toDate(value);
  return d ? d.toLocaleString() : "—";
}

export function isRecentlyActive(lastActiveAt, days = 7) {
  const d = toDate(lastActiveAt);
  if (!d) return false;
  return Date.now() - d.getTime() < days * 86400000;
}

export function avgProgress(students) {
  if (!students?.length) return 0;
  const sum = students.reduce(
    (acc, s) => acc + (Number(s.progressPercent) || 0),
    0
  );
  return Math.round(sum / students.length);
}

/** Course summaries only (no student docs) — safe for large institutes. */
export async function loadProfessorCourseSummaries(
  instituteId,
  professorId,
  professorMeta = {}
) {
  const coursesSnap = await getDocs(
    collection(
      firestore,
      "institutesAnalytics",
      instituteId,
      "professors",
      professorId,
      "selectedCourses"
    )
  );

  const courses = coursesSnap.docs.map((cDoc) => {
    const raw = { id: cDoc.id, ...cDoc.data() };
    const parsed = parseMaterialDocId(cDoc.id, raw);
    const course = {
      ...raw,
      id: cDoc.id,
      itemId: parsed.itemId,
      materialType: parsed.materialType,
      courseId:
        parsed.materialType === MATERIAL_TYPES.COURSE
          ? parsed.itemId
          : raw.courseId || null,
    };
    const count =
      Number(course.studentCount) ||
      (Array.isArray(course.studentIds) ? course.studentIds.length : 0);
    return {
      ...course,
      professorId,
      professorEmail: course.professorEmail || professorMeta.email || "",
      professorName: professorMeta.name || professorMeta.email || professorId,
      studentCount: count,
      status: getAssignmentStatus(course),
    };
  });

  courses.sort((a, b) => {
    const aT =
      toDate(a.updatedAt || a.assignedAt || a.createdAt)?.getTime() || 0;
    const bT =
      toDate(b.updatedAt || b.assignedAt || b.createdAt)?.getTime() || 0;
    return bT - aT;
  });

  return courses;
}

export async function loadCourseStudents(instituteId, professorId, courseId) {
  const studentsSnap = await getDocs(
    collection(
      firestore,
      "institutesAnalytics",
      instituteId,
      "professors",
      professorId,
      "selectedCourses",
      courseId,
      "students"
    )
  );
  const students = studentsSnap.docs.map((s) => ({
    id: s.id,
    studentId: s.id,
    ...s.data(),
  }));
  students.sort(
    (a, b) => (b.progressPercent || 0) - (a.progressPercent || 0)
  );
  return students;
}

export function MaterialTypeBadge({ materialType, className = "" }) {
  const type = normalizeMaterialType(materialType);
  return (
    <span
      className={`instDash__materialTypeBadge instDash__materialTypeBadge--${type}${className ? ` ${className}` : ""}`}
    >
      {MATERIAL_TYPE_LABELS[type]}
    </span>
  );
}

export function materialOverviewLabel(materialType) {
  const type = normalizeMaterialType(materialType);
  if (type === MATERIAL_TYPES.DEVICE) return "Device overview";
  if (type === MATERIAL_TYPES.BMESSENCE) return "BMEssence overview";
  return "Course overview";
}

export function splitMaterialsByType(materials = []) {
  const groups = {
    [MATERIAL_TYPES.COURSE]: [],
    [MATERIAL_TYPES.DEVICE]: [],
    [MATERIAL_TYPES.BMESSENCE]: [],
  };
  materials.forEach((item) => {
    const type = normalizeMaterialType(item.materialType);
    if (groups[type]) groups[type].push(item);
    else groups[MATERIAL_TYPES.COURSE].push(item);
  });
  return groups;
}

export const PROFESSOR_MATERIAL_TABS = [
  {
    type: MATERIAL_TYPES.COURSE,
    label: "Courses",
    selectTitle: "Select a course",
    selectHint: "Switch between your assigned courses.",
    selectionHint: "Selected course updates below",
    emptyHint: "No courses configured yet. Add courses in Material Configuration.",
  },
  {
    type: MATERIAL_TYPES.DEVICE,
    label: "Devices",
    selectTitle: "Select a device",
    selectHint: "Switch between your assigned devices from the device library.",
    selectionHint: "Selected device updates below",
    emptyHint: "No devices configured yet. Add devices in Material Configuration.",
  },
  {
    type: MATERIAL_TYPES.BMESSENCE,
    label: "BMEssence",
    selectTitle: "Select a BMEssence module",
    selectHint: "Switch between your assigned BMEssence modules.",
    selectionHint: "Selected module updates below",
    emptyHint: "No BMEssence modules configured yet. Add modules in Material Configuration.",
  },
];

export function StatCard({ label, value, sub }) {
  return (
    <div className="instDash__statCard">
      <span className="instDash__statLabel">{label}</span>
      <span className="instDash__statValue">{value}</span>
      {sub ? <span className="instDash__statSub">{sub}</span> : null}
    </div>
  );
}

export function DetailBox({ title, subtitle = "Details", value, hint, onClick, disabled }) {
  return (
    <button
      type="button"
      className={`userDashboardSavedDevicesBox instDash__browseBox ${disabled ? "instDash__browseBox--disabled" : ""}`}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
    >
      <div className="userDashboardSavedDevicesBoxHeading">
        <p>{title}</p>
        <p>{subtitle}</p>
      </div>
      <div className="institutionalDashboard__cardContent">
        <div className="institutionalDashboard__metricValue">{value}</div>
        <div className="institutionalDashboard__metricLabel">
          {hint || "Open full list"}
        </div>
        {!disabled ? (
          <p className="instDash__browseCta">View details →</p>
        ) : null}
      </div>
    </button>
  );
}

export function ProgressCell({ percent, completedTopics, totalTopics }) {
  const pct = Math.min(100, Math.max(0, Math.round(percent || 0)));
  return (
    <div className="courseConfig__progressCell">
      <div className="courseConfig__progressBar">
        <div
          className="courseConfig__progressFill"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span>
        {pct}%
        {totalTopics > 0 ? ` (${completedTopics || 0}/${totalTopics})` : ""}
      </span>
    </div>
  );
}

export function StatusBadge({ status }) {
  return (
    <span
      className={`courseConfig__statusBadge courseConfig__statusBadge--${status || "inactive"}`}
    >
      {status || "—"}
    </span>
  );
}

export function Pagination({ page, pageCount, total, pageSize, onPageChange }) {
  if (pageCount <= 1) {
    return total > 0 ? (
      <p className="instDash__pageMeta">
        Showing {total} item{total === 1 ? "" : "s"}
      </p>
    ) : null;
  }
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="instDash__pagination">
      <p className="instDash__pageMeta">
        {from}–{to} of {total}
      </p>
      <div className="instDash__pageBtns">
        <button
          type="button"
          className="instDash__pageBtn"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <span className="instDash__pageNum">
          Page {page} / {pageCount}
        </span>
        <button
          type="button"
          className="instDash__pageBtn"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function usePagedList(items, pageSize = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items || [];
    return (items || []).filter((row) => {
      const hay = [
        row.name,
        row.email,
        row.title,
        row.studentId,
        row.id,
        row.professorName,
        row.professorEmail,
        row.courseTitle,
        row.assignedRole,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize) || 1);

  useEffect(() => {
    setPage(1);
  }, [search, items]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const pageItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return {
    page,
    setPage,
    search,
    setSearch,
    filtered,
    pageItems,
    pageCount,
    total: filtered.length,
  };
}

export function DetailPageShell({ title, subtitle, onBack, search, setSearch, children, pagination }) {
  return (
    <div className="instDash instDash--detail">
      <button type="button" className="instDash__backBtn" onClick={onBack}>
        ← Back to overview
      </button>
      <div className="instDash__header">
        <h1 className="instDash__title">{title}</h1>
        {subtitle ? <p className="instDash__subtitle">{subtitle}</p> : null}
      </div>
      {typeof setSearch === "function" ? (
        <div className="instDash__searchRow">
          <input
            type="search"
            className="instDash__search"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      ) : null}
      {children}
      {pagination}
    </div>
  );
}

export function StudentAnalyticsTable({ students, showProfessor = false, showCourse = false }) {
  if (!students?.length) {
    return (
      <p className="instDash__empty">No students match this view.</p>
    );
  }
  return (
    <div className="seatControl__tableWrap">
      <table className="seatControl__table instDash__table">
        <thead>
          <tr>
            <th>#</th>
            <th>Student</th>
            {showProfessor ? <th>Professor</th> : null}
            {showCourse ? <th>Course</th> : null}
            <th>Progress</th>
            <th>Completed</th>
            <th>Time spent</th>
            <th>Last active</th>
            <th>Activation</th>
            <th>Time remaining</th>
            <th>Window</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s, i) => {
            const active = isRecentlyActive(s.lastActiveAt);
            const windowStatus = getAssignmentStatus(s);
            return (
              <tr key={`${s.id || s.studentId}-${s.courseId || ""}-${i}`}>
                <td>{s._rowNum ?? i + 1}</td>
                <td>
                  <div className="instDash__studentCell">
                    <strong>{s.name || s.email || s.studentId || s.id}</strong>
                    {s.name && s.email ? (
                      <span className="instDash__muted">{s.email}</span>
                    ) : null}
                  </div>
                </td>
                {showProfessor ? (
                  <td>
                    {s.professorName || s.professorEmail || s.professorId || "—"}
                  </td>
                ) : null}
                {showCourse ? <td>{s.courseTitle || s.title || s.courseId || "—"}</td> : null}
                <td>
                  <ProgressCell
                    percent={s.progressPercent}
                    completedTopics={
                      s.completedTopics ?? s.courseAnalytics?.completedTopics
                    }
                    totalTopics={
                      s.totalTopics ?? s.courseAnalytics?.totalTopics
                    }
                  />
                </td>
                <td>
                  {s.completed || (s.progressPercent || 0) >= 100
                    ? "Yes"
                    : "No"}
                </td>
                <td>{formatDuration(s.timeSpentSeconds)}</td>
                <td>{formatWhen(s.lastActiveAt)}</td>
                <td>
                  <span
                    className={`instDash__activation ${active ? "instDash__activation--on" : "instDash__activation--off"}`}
                  >
                    {active
                      ? "Active"
                      : s.lastActiveAt
                        ? "Idle"
                        : "Not started"}
                  </span>
                </td>
                <td>{formatRemaining(s.endAt)}</td>
                <td>
                  <StatusBadge status={windowStatus} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function PagedStudentsView({
  students,
  loading,
  title,
  subtitle,
  onBack,
  showProfessor,
  showCourse,
}) {
  const {
    page,
    setPage,
    search,
    setSearch,
    pageItems,
    pageCount,
    total,
  } = usePagedList(students);

  const numbered = pageItems.map((s, i) => ({
    ...s,
    _rowNum: (page - 1) * PAGE_SIZE + i + 1,
  }));

  return (
    <DetailPageShell
      title={title}
      subtitle={subtitle}
      onBack={onBack}
      search={search}
      setSearch={setSearch}
      pagination={
        <Pagination
          page={page}
          pageCount={pageCount}
          total={total}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      }
    >
      {loading ? (
        <div className="instDash__loading">Loading students…</div>
      ) : (
        <StudentAnalyticsTable
          students={numbered}
          showProfessor={showProfessor}
          showCourse={showCourse}
        />
      )}
    </DetailPageShell>
  );
}

function computeMaterialStudentAnalytics(students = []) {
  let completed = 0;
  let inProgress = 0;
  let notStarted = 0;
  let atRisk = 0;
  let active7d = 0;
  let totalTime = 0;
  let totalProgress = 0;
  let totalActiveDays = 0;
  const atRiskList = [];

  students.forEach((s) => {
    const pct = Number(s.progressPercent) || 0;
    totalProgress += pct;
    totalTime += Number(s.timeSpentSeconds) || 0;
    totalActiveDays += Object.keys(s.timeSpentByDay || {}).length;

    if (s.completed || pct >= 100) completed += 1;
    else if (pct > 0) inProgress += 1;
    else notStarted += 1;

    const risk = isStudentAtRisk(s);
    if (risk.atRisk) {
      atRisk += 1;
      atRiskList.push({ ...s, riskReason: risk.reason });
    }
    if (isRecentlyActive(s.lastActiveAt, 7)) active7d += 1;
  });

  const total = students.length;
  return {
    total,
    completed,
    inProgress,
    notStarted,
    atRisk,
    active7d,
    avgProgress: total ? Math.round(totalProgress / total) : 0,
    totalTimeSeconds: totalTime,
    avgTimeSeconds: total ? Math.round(totalTime / total) : 0,
    avgActiveDays: total ? Math.round((totalActiveDays / total) * 10) / 10 : 0,
    completionRate: total ? Math.round((completed / total) * 100) : 0,
    atRiskList: atRiskList.sort(
      (a, b) => (a.progressPercent || 0) - (b.progressPercent || 0)
    ),
  };
}

async function loadMaterialStudentsEnriched(instituteId, professorId, material) {
  if (!material) return [];
  const list = await loadCourseStudents(instituteId, professorId, material.id);
  const materialType = normalizeMaterialType(material.materialType);

  if (materialType !== MATERIAL_TYPES.COURSE) {
    return list;
  }

  const parsed = parseMaterialDocId(material.id, material);
  const courseId = parsed.itemId;

  const refreshed = await Promise.all(
    list.map(async (s) => {
      const studentId = s.studentId || s.id;
      try {
        const live = await refreshAnalyticsProgressFromTopicReads({
          instituteId,
          professorId,
          courseId: material.id,
          studentId,
          isBasicCourse: false,
          title: material.title || "",
        });
        if (!live) return s;
        return {
          ...s,
          progressPercent: live.percentage,
          completed: live.percentage >= 100 || s.completed === true,
          completedTopics: live.completedTopics,
          totalTopics: live.totalTopics,
          progressSource: "topicRead",
          courseAnalytics: {
            ...(s.courseAnalytics || {}),
            courseId,
            progressPercent: live.percentage,
            completed: live.percentage >= 100 || s.completed === true,
            completedTopics: live.completedTopics,
            totalTopics: live.totalTopics,
            progressSource: "topicRead",
          },
        };
      } catch {
        return s;
      }
    })
  );

  refreshed.sort((a, b) => (b.progressPercent || 0) - (a.progressPercent || 0));
  return refreshed;
}

function downloadMaterialStudentCsv(material, students) {
  const type = MATERIAL_TYPE_LABELS[normalizeMaterialType(material.materialType)];
  const headers = [
    "studentId",
    "email",
    "name",
    "progressPercent",
    "completed",
    "timeSpentSeconds",
    "lastActiveAt",
    "assignedAt",
    "status",
  ];
  const rows = students.map((s) =>
    [
      s.studentId || s.id,
      s.email || "",
      s.name || "",
      s.progressPercent ?? 0,
      s.completed ? "yes" : "no",
      s.timeSpentSeconds ?? 0,
      s.lastActiveAt || "",
      s.assignedAt || "",
      s.status || "",
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",")
  );
  const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${type}_${(material.title || material.id).replace(/\s+/g, "_")}_students.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function ProfessorCategoryOverviewTable({ items, selectedId, onSelect }) {
  if (!items?.length) return null;
  return (
    <div className="seatControl__listWrap instDash__categoryOverview">
      <h2 className="seatControl__listTitle">All assignments in this category</h2>
      <p className="analyticsVisibility__hint">
        Compare every item in this tab. Select a row to load full analytics below.
      </p>
      <div className="seatControl__tableWrap">
        <table className="seatControl__table instDash__table">
          <thead>
            <tr>
              <th>Material</th>
              <th>Status</th>
              <th>Students</th>
              <th>Starts</th>
              <th>Ends</th>
              <th>Last updated</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const active = item.id === selectedId;
              return (
                <tr
                  key={item.id}
                  className={`tierAnalytics__clickableRow${active ? " instDash__overviewRow--active" : ""}`}
                  onClick={() => onSelect(item.id)}
                >
                  <td>
                    <div className="instDash__studentCell">
                      <strong>{item.title || item.id}</strong>
                      <MaterialTypeBadge materialType={item.materialType} />
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td>{item.studentCount ?? 0}</td>
                  <td>{formatWhen(item.startAt)}</td>
                  <td>{formatWhen(item.endAt)}</td>
                  <td>{formatWhen(item.updatedAt || item.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ProfessorMaterialDetailPanel({ material, students, loading }) {
  const [drillStudent, setDrillStudent] = useState(null);
  const analytics = useMemo(
    () => computeMaterialStudentAnalytics(students),
    [students]
  );
  const leaderboardPaged = usePagedList(students);
  const numbered = leaderboardPaged.pageItems.map((s, i) => ({
    ...s,
    _rowNum: (leaderboardPaged.page - 1) * PAGE_SIZE + i + 1,
  }));

  const parsed = material
    ? parseMaterialDocId(material.id, material)
    : { materialType: MATERIAL_TYPES.COURSE, itemId: "" };
  const materialType = normalizeMaterialType(material?.materialType ?? parsed.materialType);
  const typeLabel = MATERIAL_TYPE_LABELS[materialType];
  const isCourse = materialType === MATERIAL_TYPES.COURSE;

  useEffect(() => {
    setDrillStudent(null);
  }, [material?.id]);

  if (!material) return null;

  if (drillStudent) {
    const s = drillStudent;
    const risk = isStudentAtRisk(s);
    return (
      <section className="instDash__analyticsPanel">
        <button
          type="button"
          className="instDash__backBtn"
          onClick={() => setDrillStudent(null)}
        >
          ← Back to {material.title}
        </button>
        <div className="instDash__selectedHeader">
          <div>
            <span className="instDash__eyebrow">Student drill-down</span>
            <h2>{s.name || s.email || s.studentId || s.id}</h2>
            <p className="instDash__subtitle">{s.email || "—"}</p>
          </div>
          <MaterialTypeBadge materialType={materialType} />
        </div>
        <div className="tierAnalytics__statsRow">
          <StatCard label="Progress" value={`${s.progressPercent || 0}%`} />
          <StatCard
            label="Topics"
            value={
              s.totalTopics > 0
                ? `${s.completedTopics || 0}/${s.totalTopics}`
                : "—"
            }
          />
          <StatCard label="Time spent" value={formatDuration(s.timeSpentSeconds)} />
          <StatCard label="Last active" value={formatWhen(s.lastActiveAt)} />
          <StatCard
            label="Window"
            value={formatRemaining(s.endAt)}
            sub={risk.atRisk ? `At risk · ${risk.reason}` : "On track"}
          />
        </div>
        <div className="instDash__detailGrid">
          <div className="userDashboardSavedDevicesBox">
            <div className="userDashboardSavedDevicesBoxHeading">
              <p>Assignment window</p>
              <p>{typeLabel}</p>
            </div>
            <div className="institutionalDashboard__cardContent instDash__metaList">
              <p><span>Starts</span><strong>{formatWhen(s.startAt || material.startAt)}</strong></p>
              <p><span>Ends</span><strong>{formatWhen(s.endAt || material.endAt)}</strong></p>
              <p><span>Assigned</span><strong>{formatWhen(s.assignedAt)}</strong></p>
            </div>
          </div>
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
                  {(s.chaptersCompleted || []).slice(0, 12).map((c, i) => (
                    <li key={i}>{c}</li>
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
                  {(s.quizzesCompleted || []).slice(0, 12).map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="userDashboardSavedDevicesBox">
            <div className="userDashboardSavedDevicesBoxHeading">
              <p>Active days</p>
              <p>{Object.keys(s.timeSpentByDay || {}).length}</p>
            </div>
            <div className="institutionalDashboard__cardContent instDash__metaList">
              {Object.keys(s.timeSpentByDay || {}).length === 0 ? (
                <p className="institutionalDashboard__empty">No daily activity yet</p>
              ) : (
                Object.entries(s.timeSpentByDay || {}).slice(-8).map(([day, secs]) => (
                  <p key={day}><span>{day}</span><strong>{formatDuration(secs)}</strong></p>
                ))
              )}
            </div>
          </div>
        </div>
        <div className="seatControl__listWrap">
          <h2 className="seatControl__listTitle">Progress history</h2>
          {(s.progressHistory || []).length === 0 ? (
            <p className="instDash__empty">No history recorded yet.</p>
          ) : (
            <ul className="analyticsVisibility__list">
              {[...(s.progressHistory || [])].reverse().slice(0, 20).map((h, i) => (
                <li key={i}>
                  {formatWhen(h.at)} — {h.progressPercent ?? 0}% {h.note ? `(${h.note})` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="instDash__analyticsPanel" aria-live="polite">
      <div className="instDash__selectedHeader instDash__analyticsHeader">
        <div className="instDash__analyticsHeaderMain">
          {material.image ? (
            <div className="instDash__analyticsThumb">
              <img src={material.image} alt={material.title || ""} />
            </div>
          ) : null}
          <div>
            <span className="instDash__eyebrow">{materialOverviewLabel(material.materialType)}</span>
            <div className="instDash__selectedTitleRow">
              <MaterialTypeBadge materialType={material.materialType} />
              <h2>{material.title || material.id}</h2>
            </div>
            <p className="instDash__analyticsId">Item ID: {parsed.itemId}</p>
          </div>
        </div>
        <button
          type="button"
          className="instDash__pageBtn"
          disabled={!students.length}
          onClick={() => downloadMaterialStudentCsv(material, students)}
        >
          Export CSV
        </button>
      </div>

      <div className="instDash__metaGrid">
        <div className="instDash__metaCard"><span className="instDash__metaLabel">Status</span><StatusBadge status={material.status} /></div>
        <div className="instDash__metaCard"><span className="instDash__metaLabel">Starts</span><strong>{formatWhen(material.startAt)}</strong></div>
        <div className="instDash__metaCard"><span className="instDash__metaLabel">Ends</span><strong>{formatWhen(material.endAt)}</strong></div>
        <div className="instDash__metaCard"><span className="instDash__metaLabel">Time remaining</span><strong>{formatRemaining(material.endAt)}</strong></div>
        <div className="instDash__metaCard"><span className="instDash__metaLabel">Created</span><strong>{formatWhen(material.createdAt)}</strong></div>
        <div className="instDash__metaCard"><span className="instDash__metaLabel">Updated</span><strong>{formatWhen(material.updatedAt)}</strong></div>
        <div className="instDash__metaCard"><span className="instDash__metaLabel">Professor</span><strong>{material.professorEmail || material.professorId || "—"}</strong></div>
        <div className="instDash__metaCard"><span className="instDash__metaLabel">Students</span><strong>{material.studentCount ?? students.length}</strong></div>
      </div>

      {loading ? (
        <div className="instDash__loading">Loading student analytics…</div>
      ) : students.length === 0 ? (
        <p className="instDash__empty">No students assigned to this {typeLabel.toLowerCase()} yet.</p>
      ) : (
        <>
          <div className="tierAnalytics__statsRow instDash__kpiRow">
            <StatCard label="Students" value={analytics.total} />
            <StatCard label="Avg progress" value={`${analytics.avgProgress}%`} />
            <StatCard label="Completed" value={`${analytics.completed}/${analytics.total}`} sub={`${analytics.completionRate}% rate`} />
            <StatCard label="In progress" value={analytics.inProgress} />
            <StatCard label="Not started" value={analytics.notStarted} />
            <StatCard label="At risk" value={analytics.atRisk} sub="Inactive or stalled" />
            <StatCard label="Active (7d)" value={analytics.active7d} />
            <StatCard label="Total time" value={formatDuration(analytics.totalTimeSeconds)} sub={`Avg ${formatDuration(analytics.avgTimeSeconds)}`} />
          </div>

          <div className="instDash__detailGrid">
            <div className="userDashboardSavedDevicesBox">
              <div className="userDashboardSavedDevicesBoxHeading"><p>Progress breakdown</p><p>{typeLabel}</p></div>
              <div className="institutionalDashboard__cardContent institutionalDashboard__analyticsGrid">
                <div className="institutionalDashboard__miniMetric"><span className="institutionalDashboard__miniValue">{analytics.completed}</span><span className="institutionalDashboard__miniLabel">Completed</span></div>
                <div className="institutionalDashboard__miniMetric"><span className="institutionalDashboard__miniValue">{analytics.inProgress}</span><span className="institutionalDashboard__miniLabel">In progress</span></div>
                <div className="institutionalDashboard__miniMetric"><span className="institutionalDashboard__miniValue">{analytics.notStarted}</span><span className="institutionalDashboard__miniLabel">Not started</span></div>
                <div className="institutionalDashboard__miniMetric"><span className="institutionalDashboard__miniValue">{analytics.avgActiveDays}</span><span className="institutionalDashboard__miniLabel">Avg active days</span></div>
              </div>
            </div>
            <div className="userDashboardSavedDevicesBox">
              <div className="userDashboardSavedDevicesBoxHeading"><p>Engagement</p><p>Summary</p></div>
              <div className="institutionalDashboard__cardContent instDash__metaList">
                <p><span>Completion rate</span><strong>{analytics.completionRate}%</strong></p>
                <p><span>Avg progress</span><strong>{analytics.avgProgress}%</strong></p>
                <p><span>Active this week</span><strong>{analytics.active7d}</strong></p>
                <p><span>At risk</span><strong>{analytics.atRisk}</strong></p>
                <p><span>Tracking</span><strong>{isCourse ? "Topic reads (live)" : "Time & activation"}</strong></p>
              </div>
            </div>
          </div>

          {analytics.atRiskList.length > 0 && (
            <div className="seatControl__listWrap instDash__atRiskBlock">
              <h2 className="seatControl__listTitle">Students at risk</h2>
              <ul className="analyticsVisibility__list">
                {analytics.atRiskList.slice(0, 10).map((s) => (
                  <li key={s.studentId || s.id}>
                    <button type="button" className="instDash__linkBtn" onClick={() => setDrillStudent(s)}>
                      {s.name || s.email || s.studentId} — {s.progressPercent || 0}% · {s.riskReason}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="seatControl__listWrap">
            <h2 className="seatControl__listTitle">Student roster & leaderboard</h2>
            <p className="analyticsVisibility__hint">Click any student for chapters, quizzes, daily time, and history.</p>
            <div className="instDash__searchRow">
              <input type="search" className="instDash__search" placeholder="Search students…" value={leaderboardPaged.search} onChange={(e) => leaderboardPaged.setSearch(e.target.value)} />
            </div>
            {numbered.length === 0 ? (
              <p className="instDash__empty">No students match your search.</p>
            ) : (
              <div className="seatControl__tableWrap">
                <table className="seatControl__table instDash__table">
                  <thead>
                    <tr>
                      <th>#</th><th>Student</th><th>Progress</th><th>Done</th><th>Time</th><th>Days</th><th>Last active</th><th>Assigned</th><th>Window</th><th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {numbered.map((s) => {
                      const risk = isStudentAtRisk(s);
                      return (
                        <tr key={s.id || s.studentId} className="tierAnalytics__clickableRow" onClick={() => setDrillStudent(s)}>
                          <td>{s._rowNum}</td>
                          <td><div className="instDash__studentCell"><strong>{s.name || s.email || s.studentId}</strong>{s.email && s.name ? <span className="instDash__muted">{s.email}</span> : null}</div></td>
                          <td><ProgressCell percent={s.progressPercent} completedTopics={s.completedTopics ?? s.courseAnalytics?.completedTopics} totalTopics={s.totalTopics ?? s.courseAnalytics?.totalTopics} /></td>
                          <td>{s.completed || (s.progressPercent || 0) >= 100 ? "Yes" : "No"}</td>
                          <td>{formatDuration(s.timeSpentSeconds)}</td>
                          <td>{Object.keys(s.timeSpentByDay || {}).length}</td>
                          <td>{formatWhen(s.lastActiveAt)}</td>
                          <td>{formatWhen(s.assignedAt)}</td>
                          <td>{formatRemaining(s.endAt)}</td>
                          <td>{risk.atRisk ? <span className="instDash__activation instDash__activation--off">At risk · {risk.reason}</span> : <span className="instDash__activation instDash__activation--on">On track</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination page={leaderboardPaged.page} pageCount={leaderboardPaged.pageCount} total={leaderboardPaged.total} pageSize={PAGE_SIZE} onPageChange={leaderboardPaged.setPage} />
          </div>
        </>
      )}
    </section>
  );
}

function ProfessorDashboard({
  courses,
  loading,
  instituteId,
  professorId,
}) {
  const materialsByType = useMemo(() => splitMaterialsByType(courses), [courses]);
  const [materialTab, setMaterialTab] = useState(MATERIAL_TYPES.COURSE);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);

  const activeTabConfig =
    PROFESSOR_MATERIAL_TABS.find((t) => t.type === materialTab) ||
    PROFESSOR_MATERIAL_TABS[0];
  const tabItems = materialsByType[materialTab] || [];

  useEffect(() => {
    if (tabItems.length) return;
    const nextTab = PROFESSOR_MATERIAL_TABS.find(
      (t) => (materialsByType[t.type] || []).length > 0
    );
    if (nextTab && nextTab.type !== materialTab) {
      setMaterialTab(nextTab.type);
    }
  }, [materialsByType, materialTab, tabItems.length]);

  useEffect(() => {
    if (!tabItems.length) {
      setSelectedCourseId(null);
      return;
    }
    setSelectedCourseId((prev) => {
      if (prev && tabItems.some((c) => c.id === prev)) return prev;
      return tabItems[0].id;
    });
  }, [materialTab, tabItems]);

  const selected = useMemo(
    () => tabItems.find((c) => c.id === selectedCourseId) || null,
    [tabItems, selectedCourseId]
  );

  useEffect(() => {
    if (!selected || !instituteId || !professorId) {
      setStudents([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setStudentsLoading(true);
      try {
        const list = await loadMaterialStudentsEnriched(
          instituteId,
          professorId,
          selected
        );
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
  }, [selected, instituteId, professorId]);

  const tabTotals = useMemo(() => {
    const items = tabItems || [];
    return {
      assignments: items.length,
      students: items.reduce((sum, i) => sum + (i.studentCount || 0), 0),
      active: items.filter((i) => i.status === "active").length,
      expired: items.filter((i) => i.status === "expired").length,
    };
  }, [tabItems]);

  if (loading) {
    return (
      <div className="instDash__loading">Loading your material analytics…</div>
    );
  }

  if (!courses.length) {
    return (
      <div className="instDash">
        <div className="instDash__header">
          <h1 className="instDash__title">Professor dashboard</h1>
          <p className="instDash__subtitle">
            Assign materials in Material Configuration to see student analytics here.
          </p>
        </div>
        <p className="instDash__empty">
          You have no configured materials yet. Open{" "}
          <strong>Material Configuration</strong> to pick a course, device, or
          BMEssence module, set dates, and assign students.
        </p>
      </div>
    );
  }

  return (
    <div className="instDash instDash--professor">
      <div className="instDash__header instDash__professorHeader">
        <div>
          <span className="instDash__eyebrow">Professor workspace</span>
          <h1 className="instDash__title">My assignments</h1>
          <p className="instDash__subtitle">
            Review courses, devices, and BMEssence modules separately. Pick a
            category, then choose an item to see student analytics.
          </p>
        </div>
        <div className="instDash__materialStats" aria-label="Assignment counts">
          {PROFESSOR_MATERIAL_TABS.map((tab) => (
            <div key={tab.type} className="instDash__materialStat">
              <strong>{materialsByType[tab.type]?.length || 0}</strong>
              <span>{tab.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div
        className="instDash__materialTabs"
        role="tablist"
        aria-label="Material categories"
      >
        {PROFESSOR_MATERIAL_TABS.map((tab) => {
          const count = materialsByType[tab.type]?.length || 0;
          const active = materialTab === tab.type;
          return (
            <button
              key={tab.type}
              type="button"
              role="tab"
              aria-selected={active}
              className={`instDash__materialTab instDash__materialTab--${tab.type}${active ? " instDash__materialTab--active" : ""}`}
              onClick={() => setMaterialTab(tab.type)}
            >
              {tab.label}
              <span className="instDash__materialTabCount">{count}</span>
            </button>
          );
        })}
      </div>

      <section
        className="instDash__courseSelector"
        aria-labelledby="professor-material-selector"
      >
        <div className="instDash__sectionHeading">
          <div>
            <h2 id="professor-material-selector">{activeTabConfig.selectTitle}</h2>
            <p>{activeTabConfig.selectHint}</p>
          </div>
          <span className="instDash__selectionHint">
            {activeTabConfig.selectionHint}
          </span>
        </div>

        {tabItems.length === 0 ? (
          <p className="instDash__empty instDash__empty--tab">{activeTabConfig.emptyHint}</p>
        ) : (
          <div
            className="instDash__chips"
            role="tablist"
            aria-label={`Your ${activeTabConfig.label.toLowerCase()}`}
          >
            {tabItems.map((c, index) => {
              const active = c.id === selectedCourseId;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`instDash__chip ${active ? "instDash__chip--active" : ""}`}
                  onClick={() => setSelectedCourseId(c.id)}
                >
                  <span className="instDash__chipIndex">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="instDash__chipContent">
                    <span className="instDash__chipTitle">{c.title || c.id}</span>
                    <span className="instDash__chipMeta">
                      {c.studentCount} student{c.studentCount === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="instDash__chipStatus">
                    <StatusBadge status={c.status} />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {tabItems.length > 0 ? (
        <div className="tierAnalytics__statsRow instDash__tabSummaryRow">
          <StatCard label={`${activeTabConfig.label} assigned`} value={tabTotals.assignments} />
          <StatCard label="Total students" value={tabTotals.students} sub="Across this category" />
          <StatCard label="Active windows" value={tabTotals.active} />
          <StatCard label="Expired" value={tabTotals.expired} />
        </div>
      ) : null}

      <ProfessorCategoryOverviewTable
        items={tabItems}
        selectedId={selectedCourseId}
        onSelect={setSelectedCourseId}
      />

      {selected ? (
        <ProfessorMaterialDetailPanel
          material={selected}
          students={students}
          loading={studentsLoading}
        />
      ) : null}
    </div>
  );
}

function MainAdminDashboard({
  loading,
  licenseLabel,
  summary,
  classic,
  professors,
  courses,
  seatUsers,
  instituteId,
}) {
  const [view, setView] = useState("overview");
  // professors | courses | seats | courseStudents | allProgress | professorCourses
  const [focusCourse, setFocusCourse] = useState(null);
  const [focusProfessor, setFocusProfessor] = useState(null);
  const [detailStudents, setDetailStudents] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const professorsPaged = usePagedList(professors);
  const coursesPaged = usePagedList(courses);
  const seatsPaged = usePagedList(seatUsers);

  const openCourseStudents = async (course) => {
    setFocusCourse(course);
    setView("courseStudents");
    setDetailLoading(true);
    try {
      const list = await loadCourseStudents(
        instituteId,
        course.professorId,
        course.id
      );
      setDetailStudents(
        list.map((s) => ({
          ...s,
          courseTitle: course.title,
          professorName: course.professorName,
          professorEmail: course.professorEmail,
          professorId: course.professorId,
        }))
      );
    } catch (err) {
      console.error(err);
      setDetailStudents([]);
    } finally {
      setDetailLoading(false);
    }
  };

  const openAllProgress = async () => {
    setView("allProgress");
    setDetailLoading(true);
    try {
      const bundles = await Promise.all(
        courses.map(async (c) => {
          const list = await loadCourseStudents(
            instituteId,
            c.professorId,
            c.id
          );
          return list.map((s) => ({
            ...s,
            courseTitle: c.title,
            courseId: c.id,
            professorName: c.professorName,
            professorEmail: c.professorEmail,
            professorId: c.professorId,
          }));
        })
      );
      const flat = bundles.flat();
      flat.sort(
        (a, b) => (b.progressPercent || 0) - (a.progressPercent || 0)
      );
      setDetailStudents(flat);
    } catch (err) {
      console.error(err);
      setDetailStudents([]);
    } finally {
      setDetailLoading(false);
    }
  };

  const openProfessorCourses = (professor) => {
    setFocusProfessor(professor);
    setView("professorCourses");
  };

  if (view === "courseStudents" && focusCourse) {
  return (
      <PagedStudentsView
        students={detailStudents}
        loading={detailLoading}
        title={`${focusCourse.title} — students`}
        subtitle={`Professor: ${focusCourse.professorName || focusCourse.professorEmail || focusCourse.professorId}`}
        onBack={() => setView("courses")}
        showProfessor
      />
    );
  }

  if (view === "allProgress") {
    return (
      <PagedStudentsView
        students={detailStudents}
        loading={detailLoading}
        title="All students — course progress"
        subtitle="Every assignment across professors · paginated"
        onBack={() => setView("overview")}
        showProfessor
        showCourse
      />
    );
  }

  if (view === "professors") {
    const numbered = professorsPaged.pageItems.map((p, i) => ({
      ...p,
      _rowNum: (professorsPaged.page - 1) * PAGE_SIZE + i + 1,
    }));
    return (
      <DetailPageShell
        title="Professors & sub-admins"
        subtitle="Click a professor to see their courses"
        onBack={() => setView("overview")}
        search={professorsPaged.search}
        setSearch={professorsPaged.setSearch}
        pagination={
          <Pagination
            page={professorsPaged.page}
            pageCount={professorsPaged.pageCount}
            total={professorsPaged.total}
            pageSize={PAGE_SIZE}
            onPageChange={professorsPaged.setPage}
          />
        }
      >
        {numbered.length === 0 ? (
          <p className="instDash__empty">No professors found.</p>
        ) : (
          <div className="seatControl__tableWrap">
            <table className="seatControl__table instDash__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Professor</th>
                  <th>Role</th>
                  <th>Courses</th>
                  <th>Students</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {numbered.map((p) => (
                  <tr key={p.id}>
                    <td>{p._rowNum}</td>
                    <td>
                      <div className="instDash__studentCell">
                        <strong>{p.name || p.email || p.id}</strong>
                        {p.email && p.name ? (
                          <span className="instDash__muted">{p.email}</span>
                        ) : null}
                      </div>
                    </td>
                    <td>{p.role || "sub"}</td>
                    <td>{p.courseCount}</td>
                    <td>{p.studentCount}</td>
                    <td>
                      <button
                        type="button"
                        className="instDash__linkBtn"
                        onClick={() => openProfessorCourses(p)}
                      >
                        Courses →
                      </button>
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

  if (view === "professorCourses" && focusProfessor) {
    const profCourses = courses.filter(
      (c) => c.professorId === focusProfessor.id
    );
    return (
      <div className="instDash instDash--detail">
        <button
          type="button"
          className="instDash__backBtn"
          onClick={() => setView("professors")}
        >
          ← Back to professors
        </button>
        <div className="instDash__header">
          <h1 className="instDash__title">
            {focusProfessor.name || focusProfessor.email} — materials
          </h1>
          <p className="instDash__subtitle">
            Open an item to browse its students with pagination.
          </p>
        </div>
        {profCourses.length === 0 ? (
          <p className="instDash__empty">No materials configured.</p>
        ) : (
          <div className="userDashbpardSavedDevices instDash__browseRow">
            {profCourses.map((c) => (
              <DetailBox
                key={c.id}
                title={c.title || c.id}
                subtitle={MATERIAL_TYPE_LABELS[normalizeMaterialType(c.materialType)]}
                value={c.studentCount}
                hint={`${c.status} · ${formatRemaining(c.endAt)}`}
                onClick={() => openCourseStudents(c)}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (view === "courses") {
    const numbered = coursesPaged.pageItems.map((c, i) => ({
      ...c,
      _rowNum: (coursesPaged.page - 1) * PAGE_SIZE + i + 1,
    }));
    return (
      <DetailPageShell
        title="Configured materials"
        subtitle="Click a row to open that item’s students (paginated)"
        onBack={() => setView("overview")}
        search={coursesPaged.search}
        setSearch={coursesPaged.setSearch}
        pagination={
          <Pagination
            page={coursesPaged.page}
            pageCount={coursesPaged.pageCount}
            total={coursesPaged.total}
            pageSize={PAGE_SIZE}
            onPageChange={coursesPaged.setPage}
          />
        }
      >
        {numbered.length === 0 ? (
          <p className="instDash__empty">No courses found.</p>
        ) : (
          <div className="seatControl__tableWrap">
            <table className="seatControl__table instDash__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Type</th>
                  <th>Material</th>
                  <th>Professor</th>
                  <th>Students</th>
                  <th>Time remaining</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {numbered.map((c) => (
                  <tr key={`${c.professorId}-${c.id}`}>
                    <td>{c._rowNum}</td>
                    <td>
                      <MaterialTypeBadge materialType={c.materialType} />
                    </td>
                    <td>{c.title || c.id}</td>
                    <td>
                      {c.professorName || c.professorEmail || c.professorId}
                    </td>
                    <td>{c.studentCount}</td>
                    <td>{formatRemaining(c.endAt)}</td>
                    <td>
                      <StatusBadge status={c.status} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="instDash__linkBtn"
                        onClick={() => openCourseStudents(c)}
                      >
                        Students →
                      </button>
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

  if (view === "seats") {
    const numbered = seatsPaged.pageItems.map((u, i) => ({
      ...u,
      _rowNum: (seatsPaged.page - 1) * PAGE_SIZE + i + 1,
    }));
    return (
      <DetailPageShell
        title="Seat users"
        subtitle="Institute seat accounts · paginated"
        onBack={() => setView("overview")}
        search={seatsPaged.search}
        setSearch={seatsPaged.setSearch}
        pagination={
          <Pagination
            page={seatsPaged.page}
            pageCount={seatsPaged.pageCount}
            total={seatsPaged.total}
            pageSize={PAGE_SIZE}
            onPageChange={seatsPaged.setPage}
          />
        }
      >
        {numbered.length === 0 ? (
          <p className="instDash__empty">No seat users found.</p>
        ) : (
          <div className="seatControl__tableWrap">
            <table className="seatControl__table instDash__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Access role</th>
                  <th>Assigned courses</th>
                  <th>Lecture lock</th>
                </tr>
              </thead>
              <tbody>
                {numbered.map((u) => {
                  const assigned = Object.keys(
                    u.professorAssignedCourses || {}
                  ).length;
                  return (
                    <tr key={u.id}>
                      <td>{u._rowNum}</td>
                      <td>{u.email || u.name || u.id}</td>
                      <td>{u.assignedRole || "—"}</td>
                      <td>{assigned}</td>
                      <td>{u.professorCourseLock ? "Yes" : "No"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </DetailPageShell>
    );
  }

  // ——— Overview: original dashboard boxes + detail entry boxes ———
  return (
    <div className="instDash instDash--main">
      {/* Row 1 — same design as before */}
      <div className="userDashboardTrendingNow userDashboardTrendingNow--four">
        <div className="userDashboardTrending userDashboardTrendingLocked institutionalDashboard__row1Box">
          <div className="userDashboardTrendingCont">
            <p>Seat users</p>
            {loading ? (
              <div className="institutionalDashboard__row1Shimmer shimmer" aria-hidden="true" />
            ) : (
              <p>{classic.seatUsers}</p>
            )}
          </div>
        </div>
        <div className="userDashboardTrending userDashboardTrendingLocked institutionalDashboard__row1Box">
          <div className="userDashboardTrendingCont">
            <p>Learners active</p>
            {loading ? (
              <div className="institutionalDashboard__row1Shimmer shimmer" aria-hidden="true" />
            ) : (
              <p>{classic.learnersActive}</p>
            )}
          </div>
        </div>
        <div className="userDashboardTrending userDashboardTrendingLocked institutionalDashboard__row1Box">
          <div className="userDashboardTrendingCont">
            <p>License</p>
            {loading ? (
              <div className="institutionalDashboard__row1Shimmer shimmer" aria-hidden="true" />
            ) : (
              <p className="institutionalDashboard__licenseText">
                {classic.licenseLabel || licenseLabel || "—"}
              </p>
            )}
          </div>
        </div>
        <div className="userDashboardTrending userDashboardTrendingLocked institutionalDashboard__row1Box">
          <div className="userDashboardTrendingCont">
            <p>Org admins</p>
            {loading ? (
              <div className="institutionalDashboard__row1Shimmer shimmer" aria-hidden="true" />
            ) : (
              <p>{classic.orgAdmins}</p>
            )}
          </div>
        </div>
      </div>

      {/* Row 2 — All Users + Analytics snapshot */}
      <div className="userDashbpardSavedDevices">
        <div className="userDashboardSavedDevicesBox">
          <div className="userDashboardSavedDevicesBoxHeading">
            <p>All Users</p>
            <p>Summary</p>
          </div>
          <div className="institutionalDashboard__cardContent">
            <div className="institutionalDashboard__metricValue">
              {classic.seatUsers}
            </div>
            <div className="institutionalDashboard__metricLabel">Seat users</div>
            {classic.recentUsers.length > 0 && (
              <ul className="institutionalDashboard__recentList">
                {classic.recentUsers.slice(0, 3).map((u) => (
                  <li key={u.userId || u.id}>{u.email || u.userId || u.id}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="userDashboardSavedDevicesBox">
          <div className="userDashboardSavedDevicesBoxHeading">
            <p>Analytics snapshot</p>
            <p>Metrics</p>
          </div>
          <div className="institutionalDashboard__cardContent institutionalDashboard__analyticsGrid">
            <div className="institutionalDashboard__miniMetric">
              <span className="institutionalDashboard__miniValue">
                {classic.seatUsers}
              </span>
              <span className="institutionalDashboard__miniLabel">Users</span>
            </div>
            <div className="institutionalDashboard__miniMetric">
              <span className="institutionalDashboard__miniValue">
                {classic.completedCourses}
              </span>
              <span className="institutionalDashboard__miniLabel">Courses</span>
            </div>
            <div className="institutionalDashboard__miniMetric">
              <span className="institutionalDashboard__miniValue">
                {classic.completedDevices}
              </span>
              <span className="institutionalDashboard__miniLabel">Devices</span>
            </div>
            <div className="institutionalDashboard__miniMetric">
              <span className="institutionalDashboard__miniValue">
                {classic.quizzesCompleted}
              </span>
              <span className="institutionalDashboard__miniLabel">Quizzes</span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3 */}
      <div className="userDashboardTrendingNow userDashboardTrendingNow--three">
        <div className="userDashboardTrending institutionalDashboard__thirdBox">
          <div className="userDashboardTrendingCont">
            <p>Seat users</p>
            <p>{classic.seatUsers} active seat users</p>
          </div>
        </div>
        <div className="userDashboardTrending institutionalDashboard__thirdBox">
          <div className="userDashboardTrendingCont">
            <p>Completed</p>
            <p>
              {classic.completedCourses} courses · {classic.completedDevices}{" "}
              devices
            </p>
          </div>
        </div>
        <div className="userDashboardTrending institutionalDashboard__thirdBox">
          <div className="userDashboardTrendingCont">
            <p>Quizzes</p>
            <p>{classic.quizzesCompleted} quizzes completed</p>
          </div>
        </div>
      </div>

      {/* Row 4 — Time spent + Top users */}
      <div className="userDashbpardSavedDevices">
        <div className="userDashboardSavedDevicesBox">
          <div className="userDashboardSavedDevicesBoxHeading">
            <p>Time spent (est.)</p>
            <p>From Analytics</p>
          </div>
          <div className="institutionalDashboard__cardContent">
            {classic.timeSpent.length === 0 && !loading ? (
              <p className="institutionalDashboard__empty">No data yet</p>
            ) : loading ? (
              <ul className="institutionalDashboard__rankList institutionalDashboard__rankListShimmer">
                {[1, 2, 3].map((i) => (
                  <li key={i}>
                    <span className="institutionalDashboard__row4Shimmer shimmer" />
                    <span className="institutionalDashboard__row4Shimmer shimmer" />
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="institutionalDashboard__rankList">
                {classic.timeSpent.slice(0, 5).map((t, i) => (
                  <li key={i}>
                    <span>
                      {String(t.label).slice(0, 22)}
                      {String(t.label).length > 22 ? "…" : ""}
                    </span>
                    <span>~{t.minutes} min</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="userDashboardSavedDevicesBox">
          <div className="userDashboardSavedDevicesBoxHeading">
            <p>Top users</p>
            <p>By activity</p>
          </div>
          <div className="institutionalDashboard__cardContent">
            {classic.topUsers.length === 0 ? (
              <p className="institutionalDashboard__empty">No user activity yet</p>
            ) : (
              <ul className="institutionalDashboard__rankList">
                {classic.topUsers.slice(0, 5).map((u) => (
                  <li key={u.userId}>
                    <span>
                      {String(u.email).slice(0, 20)}
                      {u.email && u.email.length > 20 ? "…" : ""}
                    </span>
                    <span>{u.courses + u.devices} items</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Browse details — same Saved Devices box design */}
      <div className="userDashbpardSavedDevices">
        <DetailBox
          title="Professors & sub-admins"
          subtitle="Browse"
          value={summary.professors}
          hint={`${summary.mainAdmins} main · ${summary.subAdmins} sub`}
          onClick={() => setView("professors")}
          disabled={!professors.length}
        />
        <DetailBox
          title="Configured courses"
          subtitle="Browse"
          value={summary.courses}
          hint="Per-course students & windows"
          onClick={() => setView("courses")}
          disabled={!courses.length}
        />
      </div>
      <div className="userDashbpardSavedDevices">
        <DetailBox
          title="Student progress"
          subtitle="Browse"
          value={summary.enrolledStudents}
          hint="All assignments · open for full list"
          onClick={openAllProgress}
          disabled={!courses.length}
        />
        <DetailBox
          title="Seat users"
          subtitle="Browse"
          value={summary.seatUsers}
          hint="Roles, lecture locks, assignments"
          onClick={() => setView("seats")}
          disabled={!seatUsers.length}
        />
      </div>
    </div>
  );
}

/**
 * Role-based institutional Dashboard tab.
 * Overview = summary boxes only; details open in paginated sub-pages.
 */
export default function InstitutionalDashboard({
  licenseLabel,
  institutionalApproved,
} = {}) {
  const uid = localStorage.getItem("uid");
  const { isMainAdmin, isSubAdmin, orgDoc, loading: adminLoading } =
    useInstitutionalAdmin();
  // Prefer the org id resolved by the admin hook (repairs stale localStorage).
  const orgId =
    orgDoc?.id ||
    (typeof window !== "undefined"
      ? localStorage.getItem("instituteId")
      : null) ||
    uid;
  const isLocked = institutionalApproved === false;

  const [loading, setLoading] = useState(true);
  const [professorCourses, setProfessorCourses] = useState([]);
  const [allCourses, setAllCourses] = useState([]);
  const [professors, setProfessors] = useState([]);
  const [seatUsers, setSeatUsers] = useState([]);
  const [summary, setSummary] = useState({
    seatUsers: 0,
    professors: 0,
    mainAdmins: 0,
    subAdmins: 0,
    courses: 0,
    enrolledStudents: 0,
  });
  const [classic, setClassic] = useState({
    seatUsers: 0,
    learnersActive: 0,
    licenseLabel: "",
    orgAdmins: 0,
    completedCourses: 0,
    completedDevices: 0,
    quizzesCompleted: 0,
    recentUsers: [],
    topUsers: [],
    timeSpent: [],
  });
  const loadRequestIdRef = useRef(0);

  const load = useCallback(async () => {
    if (!orgId || !uid) {
      setLoading(false);
      return;
    }
    // Wait until role is known. Running the main-admin path while isSubAdmin is
    // still the default `false` races with the real professor load and wipes
    // professorCourses via setProfessorCourses([]).
    if (!isMainAdmin && !isSubAdmin) {
      setLoading(false);
      return;
    }

    const requestId = ++loadRequestIdRef.current;
    const isStale = () => requestId !== loadRequestIdRef.current;

    setLoading(true);
    try {
      if (isSubAdmin && !isMainAdmin) {
        const courses = await loadProfessorCourseSummaries(orgId, uid, {
          email: localStorage.getItem("email") || "",
        });
        if (isStale()) return;
        setProfessorCourses(courses);
        setAllCourses([]);
        setProfessors([]);
        setSeatUsers([]);
        return;
      }

      const [seatSnap, professorsSnap, orgSnap] = await Promise.all([
        getDocs(collection(firestore, "Institutional", orgId, "allUsers")),
        getDocs(
          collection(firestore, "institutesAnalytics", orgId, "professors")
        ),
        getDoc(doc(firestore, "Institutional", orgId)),
      ]);
      if (isStale()) return;

      const seats = seatSnap.docs.map((d) => ({
        id: d.id,
        userId: d.id,
        ...d.data(),
      }));
      setSeatUsers(seats);

      const orgData = orgSnap.exists() ? orgSnap.data() : orgDoc || {};
      const adminsArr = Array.isArray(orgData?.admins) ? orgData.admins : [];
      const orgAdmins = orgSnap.exists() ? 1 + adminsArr.length : adminsArr.length;
      const mainAdmins =
        1 + adminsArr.filter((a) => a && a.role === "main").length;
      const subAdmins = adminsArr.filter(
        (a) => a && a.role !== "main"
      ).length;
      const license = (
        orgData?.LicenseType ||
        orgData?.licenseType ||
        licenseLabel ||
        "Advanced"
      )
        .toString()
        .toUpperCase();

      // Classic dashboard metrics from seat docs (no per-user fan-out)
      let learnersActive = 0;
      let completedCourses = 0;
      const userActivity = [];
      seats.forEach((seat) => {
        const analytics =
          seat.courseAnalytics && typeof seat.courseAnalytics === "object"
            ? Object.values(seat.courseAnalytics)
            : [];
        const assigned = Object.keys(seat.professorAssignedCourses || {}).length;
        const completed = analytics.filter(
          (e) => e && (e.completed === true || (e.progressPercent || 0) >= 100)
        ).length;
        const courseHits = Math.max(assigned, analytics.length, completed);
        if (courseHits > 0) learnersActive += 1;
        completedCourses += completed;
        userActivity.push({
          userId: seat.id,
          email: seat.email || seat.name || seat.id,
          courses: completed || assigned,
          devices: 0,
          quizzes: 0,
        });
      });
      const topUsers = [...userActivity]
        .sort((a, b) => b.courses + b.devices - (a.courses + a.devices))
        .slice(0, 5);
      const timeSpent = topUsers.map((u) => ({
        label: u.email || u.userId,
        minutes: (u.courses + u.devices) * 15,
      }));

      setClassic({
        seatUsers: seats.length,
        learnersActive,
        licenseLabel: license,
        orgAdmins,
        completedCourses,
        completedDevices: 0,
        quizzesCompleted: 0,
        recentUsers: seats.slice(0, 5),
        topUsers,
        timeSpent,
      });

      const professorDocs = professorsSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));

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

      const courseBundles = await Promise.all(
        [...professorMap.values()].map(async (p) => {
          const courses = await loadProfessorCourseSummaries(orgId, p.id, p);
          return { professor: p, courses };
        })
      );
      if (isStale()) return;

      const flatCourses = [];
      const professorRows = [];

      courseBundles.forEach(({ professor: p, courses }) => {
        flatCourses.push(...courses);
        const studentCount = courses.reduce(
          (acc, c) => acc + (c.studentCount || 0),
          0
        );
        professorRows.push({
          id: p.id,
          email: p.email || "",
          name: p.name || p.email || p.id,
          role: p.role || "sub",
          courseCount: courses.length,
          studentCount,
        });
      });

      professorRows.sort((a, b) => b.studentCount - a.studentCount);
      flatCourses.sort((a, b) => b.studentCount - a.studentCount);

      setProfessors(professorRows);
      setAllCourses(flatCourses);
      // Only clear professorCourses on the main-admin path when this request is still current
      setProfessorCourses([]);

      setSummary({
        seatUsers: seats.length,
        professors: professorRows.length,
        mainAdmins,
        subAdmins,
        courses: flatCourses.length,
        enrolledStudents: flatCourses.reduce(
          (acc, c) => acc + (c.studentCount || 0),
          0
        ),
      });
    } catch (err) {
      console.error("InstitutionalDashboard load error:", err);
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, [orgId, uid, isMainAdmin, isSubAdmin, orgDoc, licenseLabel]);

  useEffect(() => {
    if (adminLoading) return;
    load();
  }, [adminLoading, load]);

  // Keep showing a loader until the admin role is resolved for professors,
  // otherwise the empty-state flash ("no configured courses") appears.
  const showProfessorLoading = adminLoading || (isSubAdmin && !isMainAdmin && loading);

  return (
    <div
      className="userDashboard institutionalDashboard"
      data-institutional-locked={isLocked ? "true" : undefined}
    >
      {isSubAdmin && !isMainAdmin ? (
        <ProfessorDashboard
          courses={professorCourses}
          loading={showProfessorLoading}
          instituteId={orgId}
          professorId={uid}
        />
      ) : (
        <MainAdminDashboard
          loading={adminLoading || loading}
          licenseLabel={licenseLabel}
          summary={summary}
          classic={classic}
          professors={professors}
          courses={allCourses}
          seatUsers={seatUsers}
          instituteId={orgId}
        />
      )}
    </div>
  );
}
