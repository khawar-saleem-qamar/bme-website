// src/hooks/useAppLogic.js
import { useEffect, useRef, useState } from "react";
import { auth, firestore } from "../firebase";
import { isInstituteUser } from "../utils/isInstituteUser";
import {
  collection,
  query,
  onSnapshot,
  orderBy,
  limit,
  doc,
  updateDoc,
  serverTimestamp,
  arrayUnion,
  getDoc,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { showFloatingPoints } from "../customComponents/XP-ProgressBar/FloatingPoints";
import gif from "../assets/block.gif"; // if needed elsewhere, but not used here
import {
  isAccountDeletedGateActive,
  requiresUsersCollectionDoc,
  markAccountDeletedGate,
  clearAccountDeletedGate,
  resolveLoggedInUid,
} from "../utils/accountDeletedGate";
import { isCompleteUserProfile } from "../utils/isCompleteUserProfile";

function readSessionUid() {
  return resolveLoggedInUid(null);
}

export function useAppLogic() {
  const [currentUserUid, setCurrentUserUid] = useState(readSessionUid);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [latestAnnouncement, setLatestAnnouncement] = useState(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialExpired, setIsFreeTrialExpired] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const initialUid = readSessionUid();
  const [isAccountDeleted, setIsAccountDeleted] = useState(() =>
    Boolean(
      initialUid &&
        requiresUsersCollectionDoc() &&
        isAccountDeletedGateActive(initialUid),
    ),
  );
  const [isAccountGateChecking, setIsAccountGateChecking] = useState(() =>
    Boolean(
      initialUid &&
        requiresUsersCollectionDoc() &&
        !isAccountDeletedGateActive(initialUid),
    ),
  );
  const accountDeletedStickyRef = useRef(
    Boolean(
      initialUid &&
        requiresUsersCollectionDoc() &&
        isAccountDeletedGateActive(initialUid),
    ),
  );
  const [xp, setXp] = useState(45);
  const userId = currentUserUid || readSessionUid();
  const hasRunThisSession = useRef(false);

  // Logged-in = Firebase Auth and/or localStorage uid
  useEffect(() => {
    const syncUid = (authUser) => {
      const next = resolveLoggedInUid(authUser ?? auth.currentUser);
      setCurrentUserUid((prev) => (prev === next ? prev : next));
    };

    const unsubAuth = auth.onAuthStateChanged((user) => {
      syncUid(user);
    });

    const onAuthChange = () => syncUid(auth.currentUser);
    window.addEventListener("storage", onAuthChange);
    window.addEventListener("authChange", onAuthChange);
    return () => {
      unsubAuth();
      window.removeEventListener("storage", onAuthChange);
      window.removeEventListener("authChange", onAuthChange);
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    if (isInstituteUser()) return;

    if (hasRunThisSession.current) return;
    hasRunThisSession.current = true;

    const processDailyLogin = async () => {
      const userDocRef = doc(firestore, "EssentiaPoints", userId);

      try {
        const snap = await getDoc(userDocRef);

        const data = snap.data();
        const accum = Number(data?.dailyActions?.daily_login_accum) || 0;
        const alreadyCompleted = data?.dailyActions?.daily_login === true;

        if (alreadyCompleted || accum >= 2) {
          console.log("Daily login already fully claimed today (2/2)");
          return;
        }

        console.log(`Waiting 10 seconds for daily login #${accum + 1}...`);
        await new Promise((r) => setTimeout(r, 15000));

        const freshSnap = await getDoc(userDocRef);
        const freshData = freshSnap.data();
        const currentAccum =
          Number(freshData?.dailyActions?.daily_login_accum) || 0;
        const currentCompleted = freshData?.dailyActions?.daily_login === true;

        if (currentCompleted || currentAccum >= 2) {
          console.log("Already claimed in another tab/session");
          return;
        }

        const dailyEP = Number(freshData?.dailyEP) || 0;
        const totalEP = Number(freshData?.totalEP) || 0;
        const tier = freshData?.tier || "bronze";

        if (dailyEP >= 200) {
          console.log("Daily EP cap reached");
          return;
        }
        const loginPointsRef = doc(firestore, "EPPoints", userId);
        const loginPointsSnap = await getDoc(loginPointsRef);
        const loginPointsData = loginPointsSnap.data();
        const loginPoints = Number(loginPointsData?.DailyLogin) || 10;

        const pointsToAdd = Math.min(loginPoints, 200 - dailyEP);
        const newAccum = currentAccum + 1;
        const isNowComplete = newAccum >= 1;

        const newDailyEP = dailyEP + pointsToAdd;
        const newTotalEP = totalEP + pointsToAdd;

        let newTier = tier;
        if (newTotalEP >= 10000) newTier = "platinum";
        else if (newTotalEP >= 4000) newTier = "gold";
        else if (newTotalEP >= 1500) newTier = "silver";

        await setDoc(
          userDocRef,
          {
            dailyActions: {
              daily_login_accum: newAccum,
              daily_login: isNowComplete,
            },
            dailyEP: newDailyEP,
            totalEP: newTotalEP,
            tier: newTier,
            lastUpdated: serverTimestamp(),
          },
          { merge: true },
        );
        showFloatingPoints(loginPoints);

        console.log(
          `Daily Login #${newAccum}/2 → +${pointsToAdd} EP ` +
            `${isNowComplete ? "TASK COMPLETED!" : ""}`,
        );
      } catch (error) {
        console.error("Daily login reward error:", error);
        hasRunThisSession.current = false;
      }
    };

    processDailyLogin();
  }, [userId]);

  // useEffect(() => {
  //   const syncUid = () => {
  //     const storedUid = localStorage.getItem("uid");
  //     const authUid = auth.currentUser?.uid;
  //     if (storedUid !== authUid && authUid) {
  //       console.warn("UID mismatch. localStorage:", storedUid, "Auth:", authUid);
  //       localStorage.setItem("uid", authUid);
  //       setCurrentUserUid(authUid);
  //     } else if (!storedUid && !authUid) {
  //       console.warn("No UID found, redirecting to login");
  //       setCurrentUserUid(null);
  //     }
  //   };

  //   syncUid();
  //   const unsubscribe = auth.onAuthStateChanged((user) => {
  //     if (user) {
  //       localStorage.setItem("uid", user.uid);
  //       setCurrentUserUid(user.uid);
  //     } else {
  //       localStorage.removeItem("uid");
  //       setCurrentUserUid(null);
  //     }
  //   });

  //   return () => unsubscribe();
  // }, []);

  useEffect(() => {
    const checkAndResetDailyActions = async () => {
      const uid = localStorage.getItem("uid");
      if (!uid) return;
      if (isInstituteUser()) return;

      const userDocRef = doc(firestore, "EssentiaPoints", uid);
      const userSnap = await getDoc(userDocRef);
      if (!userSnap.exists()) return;

      const data = userSnap.data();
      const createdAt = data.lastCycleStart;
      if (!createdAt) return;

      const createdDate = createdAt.toDate();
      const now = new Date();
      const oneDayMs = 24 * 60 * 60 * 1000;

      let newCreatedDate = new Date(createdDate.getTime());
      let shouldReset = false;

      while (now.getTime() - newCreatedDate.getTime() > oneDayMs) {
        newCreatedDate.setTime(newCreatedDate.getTime() + oneDayMs);
        shouldReset = true;
      }

      if (!shouldReset) return;

      // Check if streak is broken (dailyEP < 30 on the previous day)
      const dailyEP = Number(data.dailyEP) || 0;
      let streakBroken = dailyEP < 30;

      const streakFreeze = Number(data.streakFreeze) || 0;
      const freezesUsed = Number(data.freezesUsed) || 0;

      // Initialize updatePayload early
      const updatePayload = {
        lastCycleStart: Timestamp.fromDate(newCreatedDate),
        dailyEP: 0,
        streakAdded: false,
        streakHistory: [],
        dailyActions: {}, // Will fill this next
      };

      // Handle Streak Freeze logic
      if (streakBroken && streakFreeze > 0) {
        // Automatically use one freeze to save the streak
        streakBroken = false;
        updatePayload.streakFreeze = streakFreeze - 1;
        updatePayload.freezesUsed = freezesUsed + 1;
        console.log("Streak Freeze used automatically! Streak preserved.");
      }

      // Prepare dailyActions reset (keeps some persistent fields)
      const dailyActions = data.dailyActions || {};
      const kept = {
        open_course_ids: dailyActions.open_course_ids || [],
        mcq_done_quizzes: dailyActions.mcq_done_quizzes || [],
        device_milestones: dailyActions.device_milestones || {},
        course_milestones: dailyActions.course_milestones || {},
      };

      const resetDailyActions = {
        add_friend: false,
        add_friend_accum: 0,
        audio: false,
        audio_accum: 0,
        chapter_complete_count: 0,
        comment: false,
        comment_accum: 0,
        comment_count: 0,
        course_25: false,
        course_50: false,
        course_complete: false,
        course_note_saved: false,
        course_slide_interaction: 0,
        create_post: false,
        create_post_accum: 0,
        daily_login: false,
        daily_login_accum: 0,
        deviceOftheDay: false,
        deviceOftheDay_accum: 0,
        device_25: false,
        device_50: false,
        device_5min_count: 0,
        device_complete: false,
        device_image_saved_count: 0,
        device_note_saved: false,
        device_section_study_count: 0,
        device_slide_interaction: 0,
        fib_done_quizzes: [],
        fib_quiz_count: 0,
        mcq_quiz: false,
        mcq_quiz_count: 0,
        notepad: false,
        notepad_accum: 0,
        open_course: false,
        open_course_count: 0,
        react_count: 0,
        react_post: false,
        read_news: false,
        read_news_accum: 0,
        reply_comment: false,
        reply_comment_accum: 0,
        search: false,
        search_accum: 0,
        open_course_ids: kept.open_course_ids,
        mcq_done_quizzes: kept.mcq_done_quizzes,
        device_milestones: kept.device_milestones,
        course_milestones: kept.course_milestones,
      };

      updatePayload.dailyActions = resetDailyActions;

      // If no freeze was available and streak was broken → break streak
      if (streakBroken) {
        updatePayload.streakBreak = true;
        const currentStreak = Number(data.streak) || 0;
        const oldStreaksArray = Array.isArray(data.oldStreaks)
          ? data.oldStreaks
          : [];
        updatePayload.oldStreaks = [...oldStreaksArray, currentStreak];
        updatePayload.streak = 0; // Reset current streak
        console.log("Streak broken — no freezes available.");
      }

      await updateDoc(userDocRef, updatePayload);
    };

    checkAndResetDailyActions();
  }, []);
  useEffect(() => {
    const preventCopy = (e) => {
      e.preventDefault();
      alert("Copying is not allowed!");
    };
    const preventCut = (e) => {
      e.preventDefault();
      alert("Cutting is not allowed!");
    };
    const preventPrint = (e) => {
      e.preventDefault();
      alert("Printing is not allowed!");
    };
    const preventScreenshot = (e) => {
      if (e.key === "PrintScreen") {
        e.preventDefault();
        alert("Screenshots are not allowed!");
        document.body.style.filter = "blur(10px)";
        setTimeout(() => {
          document.body.style.filter = "none";
        }, 100);
      }
    };
    const preventContextMenu = (e) => {
      e.preventDefault();
    };

    // document.addEventListener("copy", preventCopy);
    document.addEventListener("cut", preventCut);
    window.addEventListener("beforeprint", preventPrint);
    document.addEventListener("keydown", preventScreenshot);
    document.addEventListener("contextmenu", preventContextMenu);

    return () => {
      document.removeEventListener("copy", preventCopy);
      document.removeEventListener("cut", preventCut);
      window.removeEventListener("beforeprint", preventPrint);
      document.removeEventListener("keydown", preventScreenshot);
      document.removeEventListener("contextmenu", preventContextMenu);
    };
  }, []);

  useEffect(() => {
    if (!currentUserUid) {
      accountDeletedStickyRef.current = false;
      clearAccountDeletedGate();
      setIsBlocked(false);
      setIsAccountDeleted(false);
      setIsAccountGateChecking(false);
      return;
    }

    // Tutors / institute / seat — not gated on users/{uid}
    if (!requiresUsersCollectionDoc()) {
      accountDeletedStickyRef.current = false;
      clearAccountDeletedGate();
      setIsAccountDeleted(false);
      setIsAccountGateChecking(false);
      return;
    }

    // Sticky: once deleted this session, never drop the gate until logout
    if (
      accountDeletedStickyRef.current ||
      isAccountDeletedGateActive(currentUserUid)
    ) {
      accountDeletedStickyRef.current = true;
      markAccountDeletedGate(currentUserUid);
      setIsAccountDeleted(true);
      setIsAccountGateChecking(false);
      setIsBlocked(false);
      return;
    }

    let cancelled = false;

    const lockDeleted = () => {
      if (cancelled) return;
      accountDeletedStickyRef.current = true;
      markAccountDeletedGate(currentUserUid);
      setIsBlocked(false);
      setIsAccountDeleted(true);
      setIsAccountGateChecking(false);
    };

    const unlockOk = (blocked = false) => {
      if (cancelled || accountDeletedStickyRef.current) return;
      clearAccountDeletedGate();
      setIsAccountDeleted(false);
      setIsBlocked(blocked);
      setIsAccountGateChecking(false);
    };

    // Just finished signup — users/{uid} was written; don't block route transition
    try {
      if (sessionStorage.getItem("bme_fresh_signup") === "1") {
        sessionStorage.removeItem("bme_fresh_signup");
        unlockOk(false);
        return;
      }
    } catch {
      /* ignore */
    }

    const onSuccessRoute = (() => {
      try {
        const p = window.location.pathname || "";
        return p === "/success" || p.startsWith("/success/");
      } catch {
        return false;
      }
    })();

    /**
     * Condition: user is logged in (uid/Auth) AND users/{uid} does not exist
     * → hard account-deleted modal. Also skip if they are a tutorAccounts doc.
     */
    const checkLoggedInUserExistsInDb = async () => {
      try {
        const userDocRef = doc(firestore, "users", currentUserUid);
        const tutorDocRef = doc(firestore, "tutorAccounts", currentUserUid);
        const [userDoc, tutorDoc] = await Promise.all([
          getDoc(userDocRef),
          getDoc(tutorDocRef),
        ]);

        if (tutorDoc.exists()) {
          // Tutor login path — do not treat missing users/{uid} as deleted
          unlockOk(false);
          return;
        }

        if (userDoc.exists()) {
          const userData = userDoc.data();
          if (!isCompleteUserProfile(userData)) {
            // Zombie stub after delete — treat as deleted, do not unlock
            lockDeleted();
            return;
          }
          unlockOk(userData.is_blocked || false);
        } else {
          // Logged in but profile missing in database → show hard popup
          lockDeleted();
        }
      } catch (error) {
        console.error("Error checking if logged-in user exists:", error);
        if (!accountDeletedStickyRef.current && !onSuccessRoute) {
          setIsAccountGateChecking(false);
        }
      }
    };

    if (!onSuccessRoute) {
      setIsAccountGateChecking(true);
    }

    checkLoggedInUserExistsInDb();
    return () => {
      cancelled = true;
    };
  }, [currentUserUid]);

  useEffect(() => {
    if (!currentUserUid) {
      setSubscriptionStatus(null);
      setIsFreeTrialExpired(false);
      setIsBlocked(false);
      return;
    }

    if (!requiresUsersCollectionDoc()) {
      return;
    }

    const userDocRef = doc(firestore, "users", currentUserUid);
    const unsubscribe = onSnapshot(
      userDocRef,
      async (userDoc) => {
        try {
          if (userDoc.exists()) {
            // Never unlock if already sticky-deleted this session
            if (accountDeletedStickyRef.current) return;
            const userData = userDoc.data();
            const subscription = userData.subscriptionPlan;
            const freeTrialExpired = userData.freeTrialExpired || false;
            const blocked = userData.is_blocked || false;
            setSubscriptionStatus(subscription ? subscription.status : null);
            setIsFreeTrialExpired(freeTrialExpired);
            setIsBlocked(blocked);
            setIsAccountDeleted(false);
            setIsAccountGateChecking(false);
          } else {
            // Confirm not a tutor before locking deleted
            try {
              const tutorSnap = await getDoc(
                doc(firestore, "tutorAccounts", currentUserUid),
              );
              if (tutorSnap.exists()) {
                if (!accountDeletedStickyRef.current) {
                  setIsAccountDeleted(false);
                  setIsAccountGateChecking(false);
                }
                return;
              }
            } catch {
              /* fall through to deleted */
            }
            // Logged in but users/{uid} gone → hard deleted gate
            accountDeletedStickyRef.current = true;
            markAccountDeletedGate(currentUserUid);
            setSubscriptionStatus(null);
            setIsFreeTrialExpired(false);
            setIsBlocked(false);
            setIsAccountDeleted(true);
            setIsAccountGateChecking(false);
          }
        } catch (error) {
          console.error("Error in snapshot listener:", error);
        }
      },
      (error) => {
        console.error("Snapshot error for UID:", currentUserUid, error);
      },
    );

    return () => unsubscribe();
  }, [currentUserUid]);

  useEffect(() => {
    if (!currentUserUid || isBlocked) return;

    const userDocRef = doc(firestore, "users", currentUserUid);
    const announcementsQuery = query(
      collection(firestore, "admin_announcement"),
      orderBy("timestamp", "desc"),
      limit(1),
    );

    const unsubscribe = onSnapshot(announcementsQuery, async (snapshot) => {
      if (!snapshot.empty) {
        const announcement = snapshot.docs[0].data();
        const announcementId = snapshot.docs[0].id;
        try {
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const readAnnouncements = userData.readAnnouncements || [];
            if (!readAnnouncements.includes(announcementId)) {
              setLatestAnnouncement({ id: announcementId, ...announcement });
              setIsModalOpen(true);
            }
          }
        } catch (error) {
          console.error("Error checking announcement:", error);
        }
      }
    });

    return () => unsubscribe();
  }, [currentUserUid, isBlocked]);

  const closeModal = async () => {
    if (!currentUserUid || !latestAnnouncement) return;

    try {
      const userDocRef = doc(firestore, "users", currentUserUid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        await setDoc(
          doc(firestore, "user_backups", `${currentUserUid}_${Date.now()}`),
          userDoc.data(),
        );
        await updateDoc(userDocRef, {
          readAnnouncements: arrayUnion(latestAnnouncement.id),
        });
        setIsModalOpen(false);
        setLatestAnnouncement(null);
      }
    } catch (error) {
      console.error("Error marking announcement as read:", error);
    }
  };

  useEffect(() => {
    if (!currentUserUid || isBlocked || isAccountDeleted) return;

    const userDocRef = doc(firestore, "users", currentUserUid);

    const checkSubscriptionStatus = async () => {
      try {
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const subscription = userData.subscriptionPlan;

          if (
            subscription &&
            subscription.status === "active" &&
            subscription.expiryDate
          ) {
            const expiryDate = subscription.expiryDate.toDate();
            const currentDate = new Date();

            if (expiryDate <= currentDate) {
              await setDoc(
                doc(
                  firestore,
                  "user_backups",
                  `${currentUserUid}_${Date.now()}`,
                ),
                userDoc.data(),
              );
              await updateDoc(userDocRef, {
                "subscriptionPlan.status": "expired",
                "subscriptionPlan.updatedAt": serverTimestamp(),
                freeTrialExpired:
                  subscription.plan === "free_trial"
                    ? true
                    : userData.freeTrialExpired || false,
              });
              setIsFreeTrialExpired(
                subscription.plan === "free_trial"
                  ? true
                  : userData.freeTrialExpired || false,
              );
            }
          }
        }
        // Missing users/{uid}: do NOT recreate a stub doc (that let deleted users log back in).
      } catch (error) {
        console.error("Error checking subscription status:", error);
      }
    };

    const updateLastVisit = async () => {
      try {
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          await setDoc(
            doc(firestore, "user_backups", `${currentUserUid}_${Date.now()}`),
            userDoc.data(),
          );
          await updateDoc(userDocRef, { lastVisit: serverTimestamp() });
        }
      } catch (error) {
        console.error("Error updating lastVisit:", error);
      }
    };

    checkSubscriptionStatus();
    updateLastVisit();
  }, [currentUserUid, isBlocked, isAccountDeleted]);

  // Check EP Boost expiration and restore original EPPoints values
  useEffect(() => {
    if (!userId || isBlocked || isInstituteUser()) return;

    const checkEPBoostExpiration = async () => {
      try {
        // Check EssentiaPoints collection for EP Boost status
        const essentiaPointsRef = doc(firestore, "EssentiaPoints", userId);
        const essentiaPointsSnap = await getDoc(essentiaPointsRef);

        if (!essentiaPointsSnap.exists()) return;

        const essentiaPointsData = essentiaPointsSnap.data();
        const epBoostActive = essentiaPointsData?.epBoostActive;
        const epBoostExpiresAt = essentiaPointsData?.epBoostExpiresAt;

        // Check if EP Boost is active and has expired
        if (epBoostActive && epBoostExpiresAt) {
          let expiryMs;
          if (epBoostExpiresAt.toDate) {
            expiryMs = epBoostExpiresAt.toDate().getTime();
          } else if (epBoostExpiresAt instanceof Date) {
            expiryMs = epBoostExpiresAt.getTime();
          } else {
            expiryMs = new Date(epBoostExpiresAt).getTime();
          }

          const now = Date.now();

          if (now >= expiryMs) {
            // EP Boost has expired - restore original values from backup
            console.log(
              "EP Boost expired. Restoring original EPPoints values...",
            );

            const epPointsRef = doc(firestore, "EPPoints", userId);
            const epPointsSnap = await getDoc(epPointsRef);

            if (epPointsSnap.exists()) {
              const epPointsData = epPointsSnap.data();
              const backup = epPointsData?.epBoostBackup;

              if (backup && typeof backup === "object") {
                // Restore original values from backup
                const restoreUpdates = {};

                // List of all EPPoints fields (excluding boolean fields)
                const epPointsFields = [
                  "AddNewFriend",
                  "AiVoice",
                  "ChapterComplete",
                  "CommentOnCommunityPost",
                  "Course100",
                  "Course25",
                  "Course50",
                  "CreateCommunityPost",
                  "DailyLogin",
                  "DailyNews",
                  "DailySearch",
                  "Device100",
                  "Device25",
                  "Device50",
                  "DeviceImageSaved",
                  "DeviceOfTheDay",
                  "DeviceSlideInteraction",
                  "DeviceStudy",
                  "DigitalNotePad",
                  "FillInTheeBlanksQuiz",
                  "MCQS",
                  "ReactOnCommunityPost",
                  "ReplyOnComment",
                  "SaveCourseNotePad",
                  "SaveDeviceNotePad",
                  "audio",
                  "openCourse",
                ];

                // Restore only fields that were backed up
                epPointsFields.forEach((field) => {
                  if (backup.hasOwnProperty(field)) {
                    restoreUpdates[field] = backup[field];
                  }
                });

                // Clear backup and boost-related fields
                restoreUpdates.epBoostBackup = null;
                restoreUpdates.epBoostBackupTimestamp = null;
                restoreUpdates.epBoostMultiplier = null;

                // Update EPPoints document with restored values
                await updateDoc(epPointsRef, restoreUpdates);

                // Clear EP Boost status from EssentiaPoints and reset temporaryBoost flag
                await updateDoc(essentiaPointsRef, {
                  epBoostActive: false,
                  temporaryBoost: false, // Reset flag so user can get EP boost again
                  epBoostExpiresAt: null,
                  epBoostMultiplier: null,
                });

                console.log(
                  "✅ EP Boost expired. Original EPPoints values restored successfully.",
                );
              } else {
                // No backup found - just clear the boost status
                console.warn(
                  "EP Boost expired but no backup found. Clearing boost status only.",
                );
                await updateDoc(essentiaPointsRef, {
                  epBoostActive: false,
                  temporaryBoost: false, // Reset flag so user can get EP boost again
                  epBoostExpiresAt: null,
                  epBoostMultiplier: null,
                });
              }
            }
          }
        }
      } catch (error) {
        console.error("Error checking EP Boost expiration:", error);
      }
    };

    // Check immediately on mount
    checkEPBoostExpiration();

    // Check every 5 minutes for expiration
    const interval = setInterval(checkEPBoostExpiration, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [userId, isBlocked]);

  useEffect(() => {
    if (isBlocked || isAccountDeleted) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [isBlocked, isAccountDeleted]);

  const gainXP = (amount) => {
    if (isInstituteUser()) return;
    setXp((prev) => Math.min(prev + amount, 200));
    setTimeout(() => {
      window.triggerXP?.(amount);
    }, 100);
  };

  return {
    isBlocked,
    isAccountDeleted,
    isAccountGateChecking,
    isModalOpen,
    latestAnnouncement,
    closeModal,
    xp,
    gainXP, // if needed elsewhere
  };
}
