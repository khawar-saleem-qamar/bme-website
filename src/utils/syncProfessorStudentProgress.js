import { doc, getDoc, setDoc, updateDoc, increment } from "firebase/firestore";
import { firestore } from "../firebase";
import {
  dayKey,
  normalizeStudentAssignments,
  isAssignmentActive,
} from "./professorCourseUtils";
import { computeCourseTopicProgress } from "./computeCourseTopicProgress";

/** Compact progress payload stored on student docs under courseAnalytics. */
function buildCourseAnalyticsEntry({
  courseId,
  progressPercent,
  completed,
  completedAt,
  completedTopics,
  totalTopics,
  lastActiveAt,
  professorId,
  title,
}) {
  return {
    courseId,
    title: title || "",
    progressPercent: Math.max(
      0,
      Math.min(100, Math.round(progressPercent || 0))
    ),
    completed: !!completed,
    completedAt: completedAt || null,
    completedTopics: completedTopics ?? null,
    totalTopics: totalTopics ?? null,
    progressSource: "topicRead",
    lastActiveAt: lastActiveAt || new Date().toISOString(),
    professorId: professorId || null,
  };
}

/**
 * Mirror progress onto seat + users student docs:
 * - Institutional/.../allUsers/{id}.courseAnalytics.{courseId}
 * - users/{id}.courseAnalytics.{courseId}
 * - professorAssignedCourses.{courseId}.progress* on seat doc
 */
async function mirrorProgressOntoStudentDocs({
  instituteId,
  studentId,
  courseId,
  professorId,
  title,
  progressPercent,
  completed,
  completedAt,
  completedTopics,
  totalTopics,
  lastActiveAt,
}) {
  const entry = buildCourseAnalyticsEntry({
    courseId,
    progressPercent,
    completed,
    completedAt,
    completedTopics,
    totalTopics,
    lastActiveAt,
    professorId,
    title,
  });

  const seatRef = doc(
    firestore,
    "Institutional",
    instituteId,
    "allUsers",
    studentId
  );
  const userRef = doc(firestore, "users", studentId);

  await Promise.allSettled([
    setDoc(
      seatRef,
      {
        courseAnalytics: {
          [courseId]: entry,
        },
      },
      { merge: true }
    ).then(() =>
      updateDoc(seatRef, {
        [`professorAssignedCourses.${courseId}.progressPercent`]:
          entry.progressPercent,
        [`professorAssignedCourses.${courseId}.completed`]: entry.completed,
        [`professorAssignedCourses.${courseId}.completedTopics`]:
          entry.completedTopics,
        [`professorAssignedCourses.${courseId}.totalTopics`]: entry.totalTopics,
        [`professorAssignedCourses.${courseId}.lastActiveAt`]:
          entry.lastActiveAt,
      }).catch(() => {
        /* assignment key may not exist yet */
      })
    ),
    setDoc(
      userRef,
      {
        courseAnalytics: {
          [courseId]: entry,
        },
      },
      { merge: true }
    ),
  ]);
}

/**
 * Sync student progress into
 * institutesAnalytics/{instituteId}/professors/{professorId}/selectedCourses/{courseId}/students/{studentId}
 * (including courseAnalytics on that student doc), and mirror to seat/users.
 */
export async function syncProfessorStudentProgress({
  courseId,
  progressPercent = 0,
  completed = false,
  timeSpentDeltaSeconds = 0,
  chapterId = null,
  quizId = null,
  note = null,
  completedTopics = null,
  totalTopics = null,
}) {
  if (typeof window === "undefined") return;
  const uid = localStorage.getItem("uid");
  const isStudent = localStorage.getItem("isStudent") === "true";
  if (!uid || !isStudent || !courseId) return;

  let instituteId = localStorage.getItem("instituteId");
  if (!instituteId) {
    try {
      const userSnap = await getDoc(doc(firestore, "users", uid));
      if (userSnap.exists()) {
        const d = userSnap.data();
        instituteId = d.institutionalOrgId || d.instituteId || null;
      }
    } catch {
      return;
    }
  }
  if (!instituteId) return;

  try {
    const seatSnap = await getDoc(
      doc(firestore, "Institutional", instituteId, "allUsers", uid)
    );
    if (!seatSnap.exists()) return;
    const assignments = normalizeStudentAssignments(
      seatSnap.data()?.professorAssignedCourses
    );
    const assignment = assignments[courseId];
    if (!assignment || !assignment.professorId) return;
    if (!isAssignmentActive(assignment)) return;

    const studentRef = doc(
      firestore,
      "institutesAnalytics",
      instituteId,
      "professors",
      assignment.professorId,
      "selectedCourses",
      courseId,
      "students",
      uid
    );

    const existing = await getDoc(studentRef);
    const nowIso = new Date().toISOString();
    const day = dayKey();
    const pct = Math.max(0, Math.min(100, Math.round(progressPercent || 0)));
    const isComplete = completed || pct >= 100;

    const courseAnalytics = buildCourseAnalyticsEntry({
      courseId,
      progressPercent: pct,
      completed: isComplete,
      completedAt: isComplete ? nowIso : null,
      completedTopics,
      totalTopics,
      lastActiveAt: nowIso,
      professorId: assignment.professorId,
      title: assignment.title,
    });

    const topicMeta = {
      progressSource: "topicRead",
      progressSyncedAt: nowIso,
      courseAnalytics,
    };
    if (completedTopics != null) topicMeta.completedTopics = completedTopics;
    if (totalTopics != null) topicMeta.totalTopics = totalTopics;

    if (!existing.exists()) {
      await setDoc(
        studentRef,
        {
          studentId: uid,
          courseId,
          instituteId,
          professorId: assignment.professorId,
          startAt: assignment.startAt,
          endAt: assignment.endAt,
          status: "active",
          progressPercent: pct,
          completed: isComplete,
          completedAt: isComplete ? nowIso : null,
          timeSpentSeconds: Math.max(0, timeSpentDeltaSeconds || 0),
          timeSpentByDay: {
            [day]: Math.max(0, timeSpentDeltaSeconds || 0),
          },
          progressHistory: [
            {
              at: nowIso,
              progressPercent: pct,
              note: note || "Progress sync",
            },
          ],
          chaptersCompleted: chapterId ? [chapterId] : [],
          quizzesCompleted: quizId ? [quizId] : [],
          lastActiveAt: nowIso,
          previousProgressSnapshots: [],
          ...topicMeta,
        },
        { merge: true }
      );
    } else {
      const prev = existing.data() || {};
      const history = Array.isArray(prev.progressHistory)
        ? [...prev.progressHistory]
        : [];
      const prevPct = prev.progressPercent || 0;
      if (pct !== prevPct || note) {
        history.push({
          at: nowIso,
          progressPercent: pct,
          note: note || (pct > prevPct ? "Progress updated" : "Sync"),
        });
        if (history.length > 100) history.splice(0, history.length - 100);
      }

      const chaptersCompleted = Array.isArray(prev.chaptersCompleted)
        ? [...prev.chaptersCompleted]
        : [];
      if (chapterId && !chaptersCompleted.includes(chapterId)) {
        chaptersCompleted.push(chapterId);
      }

      const quizzesCompleted = Array.isArray(prev.quizzesCompleted)
        ? [...prev.quizzesCompleted]
        : [];
      if (quizId && !quizzesCompleted.includes(quizId)) {
        quizzesCompleted.push(quizId);
      }

      const timeSpentByDay = {
        ...(prev.timeSpentByDay && typeof prev.timeSpentByDay === "object"
          ? prev.timeSpentByDay
          : {}),
      };
      if (timeSpentDeltaSeconds > 0) {
        timeSpentByDay[day] =
          (Number(timeSpentByDay[day]) || 0) + timeSpentDeltaSeconds;
      }

      const patchCompleted = isComplete || prev.completed === true;
      const patchCompletedAt = patchCompleted
        ? prev.completedAt || nowIso
        : null;

      const patch = {
        progressPercent: pct,
        completed: patchCompleted,
        completedAt: patchCompletedAt,
        timeSpentByDay,
        progressHistory: history,
        chaptersCompleted,
        quizzesCompleted,
        lastActiveAt: nowIso,
        status: "active",
        ...topicMeta,
        courseAnalytics: buildCourseAnalyticsEntry({
          courseId,
          progressPercent: pct,
          completed: patchCompleted,
          completedAt: patchCompletedAt,
          completedTopics,
          totalTopics,
          lastActiveAt: nowIso,
          professorId: assignment.professorId,
          title: assignment.title,
        }),
      };

      if (timeSpentDeltaSeconds > 0) {
        await updateDoc(studentRef, {
          ...patch,
          timeSpentSeconds: increment(timeSpentDeltaSeconds),
        });
      } else {
        await updateDoc(studentRef, patch);
      }
    }

    await mirrorProgressOntoStudentDocs({
      instituteId,
      studentId: uid,
      courseId,
      professorId: assignment.professorId,
      title: assignment.title,
      progressPercent: pct,
      completed: isComplete,
      completedAt: isComplete ? nowIso : null,
      completedTopics,
      totalTopics,
      lastActiveAt: nowIso,
    });
  } catch (err) {
    console.error("syncProfessorStudentProgress:", err);
  }
}

/**
 * Recompute progress from topicRead (same as /course-introduction) and sync.
 */
export async function syncCourseProgressFromTopicReads(
  courseId,
  { isBasicCourse = false, chapterId = null, note = null } = {}
) {
  if (typeof window === "undefined") return null;
  const uid = localStorage.getItem("uid");
  const isStudent = localStorage.getItem("isStudent") === "true";
  if (!uid || !isStudent || !courseId) return null;

  const { percentage, completedTopics, totalTopics } =
    await computeCourseTopicProgress(courseId, uid, { isBasicCourse });

  await syncProfessorStudentProgress({
    courseId,
    progressPercent: percentage,
    completed: percentage >= 100,
    chapterId,
    note: note || "Lesson topicRead progress",
    completedTopics,
    totalTopics,
  });

  return { percentage, completedTopics, totalTopics };
}

/**
 * Professor/dashboard: refresh one student's analytics + courseAnalytics mirrors.
 */
export async function refreshAnalyticsProgressFromTopicReads({
  instituteId,
  professorId,
  courseId,
  studentId,
  isBasicCourse = false,
  title = "",
}) {
  if (!instituteId || !professorId || !courseId || !studentId) return null;

  const { percentage, completedTopics, totalTopics } =
    await computeCourseTopicProgress(courseId, studentId, { isBasicCourse });

  const studentRef = doc(
    firestore,
    "institutesAnalytics",
    instituteId,
    "professors",
    professorId,
    "selectedCourses",
    courseId,
    "students",
    studentId
  );

  const nowIso = new Date().toISOString();
  const isComplete = percentage >= 100;
  const existing = await getDoc(studentRef);
  const prev = existing.exists() ? existing.data() || {} : {};
  const history = Array.isArray(prev.progressHistory)
    ? [...prev.progressHistory]
    : [];
  if (percentage !== (prev.progressPercent || 0)) {
    history.push({
      at: nowIso,
      progressPercent: percentage,
      note: "Refreshed from topicRead (course-introduction formula)",
    });
    if (history.length > 100) history.splice(0, history.length - 100);
  }

  const completedAt =
    isComplete || prev.completed ? prev.completedAt || nowIso : null;
  const courseAnalytics = buildCourseAnalyticsEntry({
    courseId,
    progressPercent: percentage,
    completed: isComplete || prev.completed === true,
    completedAt,
    completedTopics,
    totalTopics,
    lastActiveAt: nowIso,
    professorId,
    title: title || prev.title || "",
  });

  const patch = {
    studentId,
    courseId,
    instituteId,
    professorId,
    progressPercent: percentage,
    completed: isComplete || prev.completed === true,
    completedAt,
    completedTopics,
    totalTopics,
    progressSource: "topicRead",
    progressSyncedAt: nowIso,
    progressHistory: history,
    courseAnalytics,
    lastActiveAt: nowIso,
  };

  if (existing.exists()) {
    await updateDoc(studentRef, patch);
  } else {
    await setDoc(studentRef, { ...patch, status: "active" }, { merge: true });
  }

  await mirrorProgressOntoStudentDocs({
    instituteId,
    studentId,
    courseId,
    professorId,
    title: title || prev.title || "",
    progressPercent: percentage,
    completed: patch.completed,
    completedAt,
    completedTopics,
    totalTopics,
    lastActiveAt: nowIso,
  });

  return { percentage, completedTopics, totalTopics };
}
