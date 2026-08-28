import { doc, getDoc, getDocs, collection } from "firebase/firestore";
import { firestore } from "../firebase";
import { toDate } from "./professorCourseUtils";

/**
 * Tier 1 (main admin) + Tier 2 (professor) analytics computations.
 * Designed to work off data already loaded in bulk (seat docs, course/professor
 * summaries) so the heavy per-student fan-out only happens when the admin
 * explicitly asks for it (matches the paginated-detail-page pattern used
 * elsewhere in the institutional dashboard).
 */

export const DEFAULT_INACTIVITY_DAYS = 14;
export const DEFAULT_AT_RISK_PROGRESS = 30;

export const COURSES_COLLECTION = "courses";
export const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

/** A single student/course pairing is "at risk" if inactive too long, or stalled at low progress. */
export function isStudentAtRisk(
  entry,
  { inactivityDays = DEFAULT_INACTIVITY_DAYS, minProgress = DEFAULT_AT_RISK_PROGRESS } = {}
) {
  const pct = Number(entry?.progressPercent) || 0;
  if (entry?.completed || pct >= 100) return { atRisk: false, reason: "" };

  const last = toDate(entry?.lastActiveAt);
  if (!last) return { atRisk: true, reason: "Never started" };

  const inactiveDays = (Date.now() - last.getTime()) / 86400000;
  if (inactiveDays > inactivityDays) {
    return { atRisk: true, reason: `Inactive ${Math.floor(inactiveDays)}d` };
  }
  if (pct < minProgress) {
    const started = toDate(entry?.assignedAt || entry?.startAt);
    const ageDays = started ? (Date.now() - started.getTime()) / 86400000 : inactiveDays;
    if (ageDays > inactivityDays) {
      return { atRisk: true, reason: `Low progress (${pct}%)` };
    }
  }
  return { atRisk: false, reason: "" };
}

/** Department-wide active usage + seat utilization from seat docs (single collection read). */
export function computeDepartmentUsage(seats) {
  const total = seats.length;
  let daily = 0;
  let weekly = 0;
  let monthly = 0;
  let activated = 0;
  const now = Date.now();

  seats.forEach((seat) => {
    const analytics =
      seat.courseAnalytics && typeof seat.courseAnalytics === "object"
        ? Object.values(seat.courseAnalytics)
        : [];
    if (analytics.length > 0) activated += 1;

    let lastActiveMs = 0;
    analytics.forEach((entry) => {
      const d = toDate(entry?.lastActiveAt);
      if (d && d.getTime() > lastActiveMs) lastActiveMs = d.getTime();
    });
    if (lastActiveMs) {
      const days = (now - lastActiveMs) / 86400000;
      if (days <= 1) daily += 1;
      if (days <= 7) weekly += 1;
      if (days <= 30) monthly += 1;
    }
  });

  const pct = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);
  return {
    total,
    activated,
    dormant: total - activated,
    activatedPct: pct(activated),
    dormantPct: pct(total - activated),
    daily,
    weekly,
    monthly,
    dailyPct: pct(daily),
    weeklyPct: pct(weekly),
    monthlyPct: pct(monthly),
  };
}

/** Department-wide completion rate + at-risk roster, derived from seat.courseAnalytics. */
export function computeCompletionAndRisk(seats, options) {
  let totalAssignments = 0;
  let completed = 0;
  let atRisk = 0;
  const atRiskList = [];

  seats.forEach((seat) => {
    const analytics =
      seat.courseAnalytics && typeof seat.courseAnalytics === "object"
        ? seat.courseAnalytics
        : {};
    Object.entries(analytics).forEach(([courseId, entry]) => {
      if (!entry) return;
      totalAssignments += 1;
      if (entry.completed || (entry.progressPercent || 0) >= 100) completed += 1;

      const { atRisk: risky, reason } = isStudentAtRisk(entry, options);
      if (risky) {
        atRisk += 1;
        atRiskList.push({
          studentId: seat.id,
          email: seat.email || seat.name || seat.id,
          courseId,
          courseTitle: entry.title || courseId,
          progressPercent: entry.progressPercent || 0,
          lastActiveAt: entry.lastActiveAt,
          reason,
          professorId: entry.professorId,
        });
      }
    });
  });

  atRiskList.sort((a, b) => (a.progressPercent || 0) - (b.progressPercent || 0));

  return {
    totalAssignments,
    completed,
    completionPct: totalAssignments > 0 ? Math.round((completed / totalAssignments) * 100) : 0,
    atRisk,
    atRiskPct: totalAssignments > 0 ? Math.round((atRisk / totalAssignments) * 100) : 0,
    atRiskList,
  };
}

/** Ranked professor comparison, derived from seat.courseAnalytics entries (no extra reads). */
export function computeProfessorComparisonFromSeats(seats, professors = []) {
  const byProf = new Map();
  professors.forEach((p) =>
    byProf.set(p.id, {
      id: p.id,
      name: p.name || p.email || p.id,
      email: p.email || "",
      courseCount: p.courseCount || 0,
      studentCount: p.studentCount || 0,
      totalProgress: 0,
      progressCount: 0,
      activeStudents: 0,
      atRiskStudents: 0,
      completedCount: 0,
    })
  );

  seats.forEach((seat) => {
    const analytics =
      seat.courseAnalytics && typeof seat.courseAnalytics === "object"
        ? seat.courseAnalytics
        : {};
    Object.values(analytics).forEach((entry) => {
      if (!entry || !entry.professorId) return;
      let row = byProf.get(entry.professorId);
      if (!row) {
        row = {
          id: entry.professorId,
          name: entry.professorId,
          email: "",
          courseCount: 0,
          studentCount: 0,
          totalProgress: 0,
          progressCount: 0,
          activeStudents: 0,
          atRiskStudents: 0,
          completedCount: 0,
        };
        byProf.set(entry.professorId, row);
      }
      row.totalProgress += Number(entry.progressPercent) || 0;
      row.progressCount += 1;
      if (entry.completed) row.completedCount += 1;

      const { atRisk } = isStudentAtRisk(entry);
      if (atRisk) row.atRiskStudents += 1;

      const lastActive = toDate(entry.lastActiveAt);
      if (lastActive && Date.now() - lastActive.getTime() <= 30 * 86400000) {
        row.activeStudents += 1;
      }
    });
  });

  const rows = [...byProf.values()].map((r) => ({
    ...r,
    avgProgress: r.progressCount > 0 ? Math.round(r.totalProgress / r.progressCount) : 0,
  }));

  rows.sort((a, b) => b.avgProgress - a.avgProgress || b.activeStudents - a.activeStudents);
  return rows;
}

/**
 * Drop-off / engagement heat map for a single course: per-chapter, per-topic
 * completion % among the given student roster. Cost scales with course size
 * (chapters × topics), not student count.
 */
export async function computeCourseDropOffHeatmap(
  courseId,
  studentIds,
  { isBasicCourse = false } = {}
) {
  if (!courseId || !studentIds?.length) return [];
  const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
  const studentSet = new Set(studentIds);

  const chaptersSnap = await getDocs(
    collection(firestore, collectionName, courseId, "chapters")
  );
  const chapters = chaptersSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.chapterNo || 0) - (b.chapterNo || 0));

  const result = [];
  for (const chapter of chapters) {
    const topicsSnap = await getDocs(
      collection(
        firestore,
        collectionName,
        courseId,
        "chapters",
        chapter.id,
        "chapterTopics"
      )
    );
    const topics = topicsSnap.docs.map((t) => {
      const data = t.data();
      const readers = (data.topicRead || []).filter((uid) => studentSet.has(uid));
      const completionPct =
        studentSet.size > 0 ? Math.round((readers.length / studentSet.size) * 100) : 0;
      return {
        id: t.id,
        title: data.title || data.topicTitle || t.id,
        completedCount: readers.length,
        totalStudents: studentSet.size,
        completionPct,
      };
    });
    result.push({
      chapterId: chapter.id,
      chapterTitle: chapter.title || `Chapter ${chapter.chapterNo || chapter.id}`,
      topics,
      avgCompletionPct: topics.length
        ? Math.round(topics.reduce((a, t) => a + t.completionPct, 0) / topics.length)
        : 0,
    });
  }
  return result;
}

/**
 * Quiz / assessment performance for a course's roster.
 * Reads users/{id}.quizzes (single doc per student — cheap) rather than
 * fanning out into quizResults subcollections.
 */
export async function computeQuizPerformanceForCourse(courseId, studentIds) {
  if (!courseId || !studentIds?.length) return { quizzes: [], studentScores: [] };
  const quizMap = new Map();
  const studentScores = [];

  await Promise.all(
    studentIds.map(async (studentId) => {
      try {
        const snap = await getDoc(doc(firestore, "users", studentId));
        if (!snap.exists()) return;
        const quizzes = Array.isArray(snap.data().quizzes) ? snap.data().quizzes : [];
        const mine = quizzes.filter((q) => q.courseId === courseId);
        let obtained = 0;
        let total = 0;
        mine.forEach((q) => {
          const qObtained = Number(q.quiz_obtained_marks) || 0;
          const qTotal = Number(q.quiz_total_marks) || 0;
          obtained += qObtained;
          total += qTotal;
          const key = `${q.chapterId || ""}_${q.quizId}`;
          const bucket =
            quizMap.get(key) || {
              quizId: q.quizId,
              chapterId: q.chapterId,
              totalObtained: 0,
              totalPossible: 0,
              attempts: 0,
            };
          bucket.totalObtained += qObtained;
          bucket.totalPossible += qTotal;
          bucket.attempts += 1;
          quizMap.set(key, bucket);
        });
        studentScores.push({
          studentId,
          quizzesTaken: mine.length,
          obtained,
          total,
          scorePct: total > 0 ? Math.round((obtained / total) * 100) : 0,
        });
      } catch (_e) {
        /* skip unreadable user doc */
      }
    })
  );

  const quizzes = [...quizMap.values()]
    .map((q) => ({
      ...q,
      avgScorePct: q.totalPossible > 0 ? Math.round((q.totalObtained / q.totalPossible) * 100) : 0,
    }))
    .sort((a, b) => a.avgScorePct - b.avgScorePct);

  studentScores.sort((a, b) => b.scorePct - a.scorePct);

  return { quizzes, studentScores };
}

/**
 * Real 7-day (or N-day) activity series from seat courseAnalytics —
 * prefers timeSpentByDay keys, falls back to lastActiveAt day buckets.
 */
export function computeUsageOverTime(seats = [], dayCount = 7) {
  const days = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  for (let i = dayCount - 1; i >= 0; i -= 1) {
    const d = new Date(start);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({
      key,
      period: d.toLocaleDateString("en-US", {
        weekday: "short",
        day: "2-digit",
        month: "short",
      }),
      activity: 0,
      _unique: new Set(),
    });
  }
  const byKey = Object.fromEntries(days.map((d) => [d.key, d]));

  (seats || []).forEach((seat) => {
    const seatId = seat?.id || seat?.email || "seat";
    const analytics =
      seat?.courseAnalytics && typeof seat.courseAnalytics === "object"
        ? Object.values(seat.courseAnalytics)
        : [];
    analytics.forEach((entry) => {
      const byDay = entry?.timeSpentByDay;
      let matched = false;
      if (byDay && typeof byDay === "object") {
        Object.entries(byDay).forEach(([dayKey, seconds]) => {
          const k = String(dayKey).slice(0, 10);
          if (byKey[k] && Number(seconds) > 0) {
            byKey[k]._unique.add(`${seatId}:${k}`);
            matched = true;
          }
        });
      }
      if (!matched) {
        const last = toDate(entry?.lastActiveAt);
        if (last) {
          const k = last.toISOString().slice(0, 10);
          if (byKey[k]) byKey[k]._unique.add(`${seatId}:${k}`);
        }
      }
    });
  });

  return days.map(({ period, _unique }) => ({
    period,
    activity: _unique.size,
  }));
}

/** Rank seats by summed course timeSpentSeconds for usage-depth panels. */
export function computeSeatTimeSpentRanking(seats = [], limit = 5) {
  return (seats || [])
    .map((seat) => {
      const analytics =
        seat?.courseAnalytics && typeof seat.courseAnalytics === "object"
          ? Object.values(seat.courseAnalytics)
          : [];
      const seconds = analytics.reduce(
        (acc, entry) => acc + (Number(entry?.timeSpentSeconds) || 0),
        0
      );
      return {
        id: seat?.id || "",
        label: seat?.email || seat?.name || seat?.id || "Student",
        minutes: Math.round(seconds / 60),
        seconds,
      };
    })
    .filter((row) => row.seconds > 0)
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, limit)
    .map(({ id, label, minutes }) => ({ id, label, minutes }));
}

/** Trigger a browser download of rows as CSV. */
export function downloadCSV(filename, headers, rows) {
  const escape = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(escape).join(",")];
  rows.forEach((row) => {
    lines.push(headers.map((h) => escape(row[h])).join(","));
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Trigger a browser download of a simple text-based PDF report (uses jsPDF, already a dependency). */
export async function downloadPDFReport(title, sections) {
  const { default: jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const marginX = 40;
  const pageHeight = pdf.internal.pageSize.getHeight();
  const lineHeight = 16;
  let y = 50;

  const addLine = (text, { size = 11, bold = false } = {}) => {
    pdf.setFontSize(size);
    pdf.setFont(undefined, bold ? "bold" : "normal");
    const wrapped = pdf.splitTextToSize(String(text), 515);
    wrapped.forEach((line) => {
      if (y > pageHeight - 40) {
        pdf.addPage();
        y = 50;
      }
      pdf.text(line, marginX, y);
      y += lineHeight;
    });
  };

  addLine(title, { size: 18, bold: true });
  addLine(new Date().toLocaleString(), { size: 10 });
  y += 8;

  sections.forEach((section) => {
    y += 6;
    addLine(section.heading, { size: 13, bold: true });
    (section.lines || []).forEach((line) => addLine(line, { size: 10.5 }));
  });

  pdf.save(`${title.replace(/\s+/g, "_")}.pdf`);
}
