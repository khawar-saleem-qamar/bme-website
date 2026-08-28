import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from "firebase/firestore";

export const DEVICE_SECTION_TOPICS = [
  "overview",
  "operations",
  "importance",
  "physics",
  "features",
  "applications",
  "physiology",
  "safety",
  "advancements",
  "research",
  "logistics",
  "alternative",
  "ethical",
];

export const DEVICE_QUIZ_PASS_MARK = 70;

export function getUserDeviceTopicsRead(topicsRead, userId) {
  if (!userId || !Array.isArray(topicsRead)) return [];
  const seen = new Set();
  topicsRead.forEach((item) => {
    if (item?.userId !== userId) return;
    const topic = String(item.topic || "").trim();
    if (topic) seen.add(topic);
  });
  return [...seen];
}

export function getDeviceContentProgress(
  topicsRead,
  userId,
  requiredTopics = DEVICE_SECTION_TOPICS,
) {
  const read = getUserDeviceTopicsRead(topicsRead, userId);
  const required = (requiredTopics || []).filter(Boolean);
  const completed = required.filter((topic) => read.includes(topic)).length;
  const total = required.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return {
    completed,
    total,
    percent,
    isContentComplete: total > 0 && completed >= total,
  };
}

export function quizScorePercent(result) {
  const total = Number(result?.quiz_total_marks) || 0;
  const got = Number(result?.quiz_obtained_marks) || 0;
  if (total <= 0) return 0;
  return (got / total) * 100;
}

export function didQuizPass(result, mark = DEVICE_QUIZ_PASS_MARK) {
  return quizScorePercent(result) >= mark;
}

async function scoreQuizDocs(db, docs, resultsCollectionPath) {
  let passed = 0;
  let failed = 0;
  for (const quizDoc of docs) {
    const resultSnap = await getDoc(doc(db, resultsCollectionPath, quizDoc.id));
    if (resultSnap.exists() && didQuizPass(resultSnap.data())) {
      passed += 1;
    } else {
      failed += 1;
    }
  }
  return { total: docs.length, passed, failed };
}

export async function evaluateDeviceQuizzes(db, deviceId, userId) {
  if (!db || !deviceId || !userId) {
    return {
      mcq: { total: 0, passed: 0, failed: 0 },
      fib: { total: 0, passed: 0, failed: 0 },
      bothPassed: false,
    };
  }

  const [mcqSnap, fibSnap] = await Promise.all([
    getDocs(collection(db, `products/${deviceId}/quiz`)),
    getDocs(collection(db, `products/${deviceId}/fillinblanks`)),
  ]);

  const mcqDocs = mcqSnap.docs.filter((d) => !d.data()?.isPersonalStudy);
  const fibDocs = fibSnap.docs;

  const [mcq, fib] = await Promise.all([
    scoreQuizDocs(
      db,
      mcqDocs,
      `quizResults/${userId}/devices/${deviceId}/quizzes`,
    ),
    scoreQuizDocs(
      db,
      fibDocs,
      `quizResults/${userId}/devices/${deviceId}/fillinblanks`,
    ),
  ]);

  // Empty quiz type is treated as satisfied (device may have only MCQ or only FIB).
  const mcqOk = mcq.total === 0 || mcq.failed === 0;
  const fibOk = fib.total === 0 || fib.failed === 0;
  return {
    mcq,
    fib,
    bothPassed: mcqOk && fibOk,
  };
}

export function deviceCompletionStatus(progress, quizzes) {
  if (!progress?.isContentComplete) {
    return progress?.percent > 0 ? "in_progress" : "not_started";
  }
  if (!quizzes?.bothPassed) return "certificate_pending";
  return "completed";
}

export async function syncUserDeviceCompletion(db, userId, deviceId) {
  if (!db || !userId || !deviceId) {
    return { status: "unknown", progress: null, quizzes: null };
  }

  const userRef = doc(db, "users", userId);
  const [productSnap, userSnap] = await Promise.all([
    getDoc(doc(db, "products", deviceId)),
    getDoc(userRef),
  ]);

  if (!userSnap.exists()) {
    return { status: "unknown", progress: null, quizzes: null };
  }

  const progress = getDeviceContentProgress(
    productSnap.exists() ? productSnap.data()?.topicsRead : [],
    userId,
  );
  const quizzes = await evaluateDeviceQuizzes(db, deviceId, userId);
  const status = deviceCompletionStatus(progress, quizzes);
  const userData = userSnap.data() || {};
  const inComplete = Array.isArray(userData.completedDevices)
    ? userData.completedDevices.includes(deviceId)
    : false;
  const inPending = Array.isArray(userData.completedDevicesQuizRequired)
    ? userData.completedDevicesQuizRequired.includes(deviceId)
    : false;

  if (status === "in_progress" || status === "not_started") {
    if (inComplete || inPending) {
      await updateDoc(userRef, {
        completedDevices: arrayRemove(deviceId),
        completedDevicesQuizRequired: arrayRemove(deviceId),
        activeDevices: arrayUnion(deviceId),
      });
    }
    return { status, progress, quizzes };
  }

  if (status === "certificate_pending") {
    if (inComplete || !inPending) {
      await updateDoc(userRef, {
        completedDevices: arrayRemove(deviceId),
        completedDevicesQuizRequired: arrayUnion(deviceId),
        activeDevices: arrayRemove(deviceId),
      });
    }
    return { status, progress, quizzes };
  }

  if (!inComplete || inPending) {
    await updateDoc(userRef, {
      completedDevices: arrayUnion(deviceId),
      completedDevicesQuizRequired: arrayRemove(deviceId),
      activeDevices: arrayRemove(deviceId),
    });
  }
  return { status, progress, quizzes };
}

export async function repairUserDeviceCompletionFlags(db, userId) {
  if (!db || !userId) return;
  const userSnap = await getDoc(doc(db, "users", userId));
  if (!userSnap.exists()) return;
  const data = userSnap.data() || {};
  const ids = [
    ...new Set(
      [
        ...(Array.isArray(data.completedDevices) ? data.completedDevices : []),
        ...(Array.isArray(data.completedDevicesQuizRequired)
          ? data.completedDevicesQuizRequired
          : []),
      ].filter(Boolean),
    ),
  ];
  for (const deviceId of ids) {
    await syncUserDeviceCompletion(db, userId, deviceId);
  }
}
