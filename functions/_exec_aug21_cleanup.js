/**
 * EXECUTE AUG21_STATS_RESET_AND_USER_CLEANUP_KEEP_FOUR_PLAN.md
 * Scoped only — tutors + KEEP never touched.
 */
const admin = require("firebase-admin");
const path = require("path");

const saPath = path.join(
  __dirname,
  "biomedica-609f0-firebase-adminsdk-fbsvc-380a39adbf.json",
);
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(require(saPath)),
  });
}
const db = admin.firestore();
const auth = admin.auth();

const KEEP_EMAILS = new Set(
  [
    "ceohasankhalid@gmail.com",
    "hasanismailceo@gmail.com",
    "hasankhalid@bmessentia.com",
    "netzerokaro@gmail.com",
  ].map((e) => e.toLowerCase()),
);

const BATCH = 400;

function emailOf(data) {
  return String(data?.email || data?.Email || "")
    .trim()
    .toLowerCase();
}

async function deleteQueryInBatches(query) {
  let total = 0;
  for (;;) {
    const snap = await query.limit(BATCH).get();
    if (snap.empty) break;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    total += snap.size;
    if (snap.size < BATCH) break;
  }
  return total;
}

async function deleteCollectionAll(colName) {
  const n = await deleteQueryInBatches(db.collection(colName));
  return n;
}

async function deleteDocRecursive(docRef) {
  const cols = await docRef.listCollections();
  for (const col of cols) {
    const docs = await col.listDocuments();
    for (const child of docs) {
      await deleteDocRecursive(child);
    }
  }
  await docRef.delete();
}

async function deleteIfExists(col, id) {
  const ref = db.collection(col).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await deleteDocRecursive(ref);
  return true;
}

async function deleteWhereFieldEquals(col, field, value) {
  return deleteQueryInBatches(db.collection(col).where(field, "==", value));
}

async function zeroTasteSummary() {
  const ref = db.collection("tasteAnalytics").doc("summary");
  const snap = await ref.get();
  const prev = snap.exists ? snap.data() || {} : {};

  const zeroMaps = {
    startsByType: { device: 0, course: 0, guide: 0 },
    accountsCreatedByType: { device: 0, course: 0, guide: 0 },
    signupsByType: { device: 0, course: 0, guide: 0 },
    depthByType: { device: 0, course: 0, guide: 0 },
    depthByKey: {},
    paidByPlan: { monthly: 0, quarterly: 0, yearly: 0 },
    paidBySource: { day4: 0, day7: 0, mid_trial: 0, after_trial: 0 },
    visitsByChannel: {},
  };

  const scalarKeys = [
    "menuViews",
    "tasteStarts",
    "lockedIllustrationTaps",
    "accountPrompts",
    "accountPromptsSoft",
    "accountPromptsHard",
    "accountDismissals",
    "accountDismissalsSoft",
    "accountDismissalsHard",
    "accountSignupClicks",
    "signupClicksSoft",
    "signupClicksHard",
    "accountsCreated",
    "accountsCreatedSoft",
    "accountsCreatedHard",
    "dashboardEnters",
    "activeDay2",
    "activeDay3",
    "activeDay4",
    "mobilePopupShown",
    "mobilePopupStart",
    "mobilePopupApp",
    "mobilePopupAppReturn",
    "trialStarts",
    "trialToPaid",
    "day4UpsellShown",
    "day4UpsellClicked",
    "day4UpsellConverted",
    "day7UpsellShown",
    "day7UpsellClicked",
    "day7UpsellConverted",
    "landingVisits",
    "landingClicks",
    "landingConversions",
  ];

  const next = { ...zeroMaps };
  for (const k of scalarKeys) next[k] = 0;

  // Preserve-zero any other numeric / legacy flat keys from previous summary
  for (const [k, v] of Object.entries(prev)) {
    if (k in next) continue;
    if (typeof v === "number") next[k] = 0;
    if (typeof k === "string" && k.includes(".")) next[k] = 0;
  }

  next.updatedAt = admin.firestore.FieldValue.serverTimestamp();
  next.resetAt = admin.firestore.FieldValue.serverTimestamp();
  next.resetNote = "AUG21_STATS_RESET_AND_USER_CLEANUP_KEEP_FOUR_PLAN";

  await ref.set(next, { merge: false });
  return { beforeKeys: Object.keys(prev).length };
}

(async () => {
  const log = [];
  const push = (m) => {
    console.log(m);
    log.push(m);
  };

  push("=== AUG21 CLEANUP START (scoped) ===");

  // 1) Load tutors — never delete these UIDs/emails
  const tutorsSnap = await db.collection("tutorAccounts").get();
  const tutorUids = new Set(tutorsSnap.docs.map((d) => d.id));
  const tutorEmails = new Set();
  tutorsSnap.forEach((d) => {
    const e = emailOf(d.data());
    if (e) tutorEmails.add(e);
  });
  push(`Tutors protected: ${tutorsSnap.size}`);
  if (tutorsSnap.size < 1) {
    throw new Error("FATAL: tutorAccounts empty — aborting for safety");
  }

  // 2) Classify users
  const usersSnap = await db.collection("users").get();
  const keep = [];
  const del = [];
  const skippedTutors = [];

  for (const docSnap of usersSnap.docs) {
    const data = docSnap.data() || {};
    const e = emailOf(data);
    const row = { uid: docSnap.id, email: e || "(no email)", name: data.name || "" };

    if (tutorUids.has(docSnap.id) || (e && tutorEmails.has(e))) {
      skippedTutors.push(row);
      continue;
    }
    if (e && KEEP_EMAILS.has(e)) {
      keep.push(row);
      continue;
    }
    del.push(row);
  }

  push(`Users total: ${usersSnap.size}`);
  push(`KEEP: ${keep.length} → ${keep.map((k) => k.email).join(", ")}`);
  push(`Skip tutors in users: ${skippedTutors.length}`);
  push(`DELETE: ${del.length}`);
  del.forEach((d, i) => push(`  DEL ${i + 1}: ${d.uid} | ${d.email}`));

  if (keep.length !== 4) {
    throw new Error(
      `FATAL: expected exactly 4 KEEP users, found ${keep.length} — aborting`,
    );
  }
  const keepUids = new Set(keep.map((k) => k.uid));
  const delUids = del.map((d) => d.uid);

  // Safety: never delete a KEEP or tutor uid
  for (const uid of delUids) {
    if (keepUids.has(uid) || tutorUids.has(uid)) {
      throw new Error(`FATAL: delete list contains protected uid ${uid}`);
    }
  }

  // 3) Global resets (allowed collections only)
  push("--- Zero tasteAnalytics/summary ---");
  const tasteRes = await zeroTasteSummary();
  push(`taste summary rewritten (prev keys≈${tasteRes.beforeKeys})`);

  push("--- Clear tasteFunnel ---");
  push(`tasteFunnel deleted: ${await deleteCollectionAll("tasteFunnel")}`);

  push("--- Clear userVisited ---");
  push(`userVisited deleted: ${await deleteCollectionAll("userVisited")}`);

  push("--- Clear companyReports ---");
  push(`companyReports deleted: ${await deleteCollectionAll("companyReports")}`);

  push("--- Clear certificateApplications ---");
  push(
    `certificateApplications deleted: ${await deleteCollectionAll("certificateApplications")}`,
  );

  // Extra empty cert collections if any docs appeared
  for (const c of ["certificates", "Certificates", "userCertificates", "certificate"]) {
    const n = await deleteCollectionAll(c);
    if (n) push(`${c} deleted: ${n}`);
  }

  // 4) Cascade delete users
  push("--- Cascade delete users ---");
  const cascadeColsById = [
    "EssentiaPoints",
    "EPPoints",
    "userTutorials",
    "chat",
    "chatBotMessages",
    "userStackProgress",
  ];
  const cascadeWhereUserId = [
    "paymentHistory",
    "userChapterTracking",
    "userCourseTracking",
    "userDeviceTracking",
    "userLessonTracking",
    "userStackProgress",
    "Posts",
    "certificateApplications",
    "tasteFunnel",
    "userVisited",
    "companyReports",
    "trackedContentVisits",
  ];
  const cascadeWhereFields = ["userId", "uid", "linkedUid"];

  let deletedOk = 0;
  for (const uid of delUids) {
    push(`Deleting uid ${uid}...`);
    const stats = {};

    // users doc + subcollections
    if (await deleteIfExists("users", uid)) stats.users = 1;

    for (const col of cascadeColsById) {
      if (await deleteIfExists(col, uid)) stats[col] = (stats[col] || 0) + 1;
    }

    for (const col of cascadeWhereUserId) {
      for (const field of cascadeWhereFields) {
        try {
          const n = await deleteWhereFieldEquals(col, field, uid);
          if (n) stats[`${col}.${field}`] = (stats[`${col}.${field}`] || 0) + n;
        } catch (e) {
          // field may not be indexed / may not exist — skip
        }
      }
    }

    // user_backups docs with id prefix uid_
    try {
      const backups = await db
        .collection("user_backups")
        .orderBy(admin.firestore.FieldPath.documentId())
        .startAt(uid + "_")
        .endAt(uid + "_\uf8ff")
        .get();
      if (!backups.empty) {
        let i = 0;
        while (i < backups.docs.length) {
          const batch = db.batch();
          const chunk = backups.docs.slice(i, i + BATCH);
          chunk.forEach((d) => batch.delete(d.ref));
          await batch.commit();
          i += chunk.length;
        }
        stats.user_backups = backups.size;
      }
    } catch (e) {
      push(`  user_backups warn: ${e.message}`);
    }

    // Auth
    try {
      await auth.deleteUser(uid);
      stats.auth = "deleted";
    } catch (e) {
      if (e.code === "auth/user-not-found") stats.auth = "already-missing";
      else throw e;
    }

    deletedOk += 1;
    push(`  OK ${uid} ${JSON.stringify(stats)}`);
  }

  // 5) Orphan / non-KEEP paymentHistory (any remaining where userId not in KEEP)
  push("--- Clean non-KEEP paymentHistory ---");
  const paySnap = await db.collection("paymentHistory").get();
  let payDeleted = 0;
  let payKept = 0;
  const payBatchDocs = [];
  for (const d of paySnap.docs) {
    const uid = String(d.data()?.userId || d.data()?.uid || "").trim();
    if (uid && keepUids.has(uid)) {
      payKept += 1;
      continue;
    }
    payBatchDocs.push(d.ref);
  }
  for (let i = 0; i < payBatchDocs.length; i += BATCH) {
    const batch = db.batch();
    payBatchDocs.slice(i, i + BATCH).forEach((ref) => batch.delete(ref));
    await batch.commit();
    payDeleted += Math.min(BATCH, payBatchDocs.length - i);
  }
  push(`paymentHistory kept(KEEP): ${payKept}, deleted: ${payDeleted}`);

  // 6) VERIFY
  push("--- VERIFY ---");
  const usersAfter = await db.collection("users").get();
  const tutorsAfter = await db.collection("tutorAccounts").get();
  const emailsAfter = [];
  usersAfter.forEach((d) => emailsAfter.push(emailOf(d.data()) || d.id));

  for (const e of KEEP_EMAILS) {
    const found = [...usersAfter.docs].some((d) => emailOf(d.data()) === e);
    if (!found) throw new Error(`FATAL VERIFY: KEEP missing ${e}`);
  }
  if (tutorsAfter.size !== tutorsSnap.size) {
    throw new Error(
      `FATAL VERIFY: tutors changed ${tutorsSnap.size} → ${tutorsAfter.size}`,
    );
  }
  for (const uid of tutorUids) {
    if (!(await db.collection("tutorAccounts").doc(uid).get()).exists) {
      throw new Error(`FATAL VERIFY: tutor missing ${uid}`);
    }
  }

  const tasteAfter = (await db.collection("tasteAnalytics").doc("summary").get()).data() || {};
  const funnelAfter = (await db.collection("tasteFunnel").count().get()).data().count;
  const visitedAfter = (await db.collection("userVisited").count().get()).data().count;
  const crAfter = (await db.collection("companyReports").count().get()).data().count;
  const payAfter = (await db.collection("paymentHistory").count().get()).data().count;

  push(`users after: ${usersAfter.size} → ${emailsAfter.join(", ")}`);
  push(`tutors after: ${tutorsAfter.size} (unchanged)`);
  push(`taste menuViews=${tasteAfter.menuViews} tasteStarts=${tasteAfter.tasteStarts}`);
  push(`tasteFunnel=${funnelAfter} userVisited=${visitedAfter} companyReports=${crAfter}`);
  push(`paymentHistory after: ${payAfter}`);
  push(`deletedOk: ${deletedOk}/${delUids.length}`);
  push("=== AUG21 CLEANUP DONE ===");
  process.exit(0);
})().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
