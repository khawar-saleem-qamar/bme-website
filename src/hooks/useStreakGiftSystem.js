import { useEffect, useState, useRef, useCallback } from "react";
import {
  doc,
  onSnapshot,
  getDoc,
  updateDoc,
  setDoc,
  Timestamp,
  serverTimestamp,
  arrayUnion,
  collection,
  addDoc,
} from "firebase/firestore";
import { firestore } from "../firebase";
import { isInstituteUser } from "../utils/isInstituteUser";
import {
  selectReward,
  isTenDayMilestone,
  hasReceivedRewardForStreak,
  REWARD_TYPES,
  ALLOWED_EP_VALUES,
} from "../utils/streakGiftUtils";

// List of all EPPoints fields that should be affected by EP Boost
const EPPOINTS_FIELDS = [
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

/**
 * Hook to detect 10-day streak milestones and trigger gift system
 * This hook monitors streak changes and automatically processes gift rewards
 */
export function useStreakGiftSystem() {
  const [pendingReward, setPendingReward] = useState(null);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const previousStreakRef = useRef(0);
  const processedMilestonesRef = useRef(new Set());
  const userId = localStorage.getItem("uid");

  useEffect(() => {
    if (!userId) return;

    const userDocRef = doc(firestore, "EssentiaPoints", userId);

    const unsubscribe = onSnapshot(
      userDocRef,
      async (snap) => {
        if (!snap.exists()) return;

        const data = snap.data();
        const currentStreak = Number(data.streak) || 0;
        const previousStreak = previousStreakRef.current;

        // Check if streak increased and we hit a 10-day milestone
        if (
          currentStreak > previousStreak &&
          isTenDayMilestone(currentStreak)
        ) {
          // Prevent duplicate processing
          if (processedMilestonesRef.current.has(currentStreak)) {
            previousStreakRef.current = currentStreak;
            return;
          }

          // Check if reward already received
          const alreadyReceived = hasReceivedRewardForStreak(
            data,
            currentStreak
          );

          if (!alreadyReceived) {
            try {
              // Process the gift reward
              await processGiftReward(userId, currentStreak, data);
            } catch (error) {
              console.error("Error processing streak gift:", error);
            }
          }

          processedMilestonesRef.current.add(currentStreak);
        }

        previousStreakRef.current = currentStreak;
      },
      (error) => {
        console.error("Error in streak gift system:", error);
      }
    );

    return () => unsubscribe();
  }, [userId]);

  /**
   * Process and award gift reward for milestone
   * Now splits: selection happens first, processing happens after wheel stops
   */
  const processGiftReward = async (userId, streakDay, userData) => {
    if (isInstituteUser()) return;
    try {
      // Double-check from server that this streak gift was not already given (avoid showing modal again)
      const userDocRef = doc(firestore, "EssentiaPoints", userId);
      const freshSnap = await getDoc(userDocRef);
      if (freshSnap.exists()) {
        const freshData = freshSnap.data();
        if (hasReceivedRewardForStreak(freshData, streakDay)) {
          return;
        }
      }

      // Select reward using weighted system (but don't process yet)
      const reward = selectReward(userData, streakDay);

      // Store userData for later processing
      const rewardWithContext = {
        ...reward,
        streakDay,
        userId,
        userData, // Store for processing after wheel stops
      };

      // Show gift modal with wheel first (reward will be processed after wheel stops)
      setPendingReward(rewardWithContext);
      setShowGiftModal(true);
    } catch (error) {
      console.error("Error selecting streak gift:", error);
      throw error;
    }
  };

  /**
   * Process the reward to Firestore (called AFTER wheel stops)
   */
  const applyRewardToFirestore = useCallback(
    async (reward, streakDay) => {
      if (isInstituteUser()) return;
      try {
        // Get fresh user data for processing (to ensure we have latest state)
        const userDocRef = doc(firestore, "EssentiaPoints", userId);
        const userSnap = await getDoc(userDocRef);
        if (!userSnap.exists()) {
          throw new Error("User document not found");
        }
        const userData = userSnap.data();

        // Create gift history item with regular Timestamp (serverTimestamp can't be used in arrayUnion)
        const giftHistoryItem = {
          streakDay,
          rewardType: reward.type,
          rewardData: reward,
          received: true,
          timestamp: Timestamp.now(),
        };

        const updateData = {
          lastStreakGiftDate: serverTimestamp(),
          streakGiftHistory: arrayUnion(giftHistoryItem),
        };

        // Apply reward-specific updates
        switch (reward.type) {
          case REWARD_TYPES.ESSENTIA_POINTS:
            // EP stacks normally. Allowed values: 20, 30, 50, 75, 100, 150, 200, 300, 500. No lifetime cap.
            const epRewardValue = ALLOWED_EP_VALUES.includes(reward.value)
              ? reward.value
              : Math.min(reward.value || 100, 500);
            const currentTotalEP = Number(userData.totalEP) || 0;
            const currentHiddenPoints = Number(userData.hiddenPoints) || 0;
            updateData.totalEP = currentTotalEP + epRewardValue;
            updateData.hiddenPoints = currentHiddenPoints + epRewardValue;
            break;

          case REWARD_TYPES.DISCOUNT_CODE:
            // Check and update discount wins count (within last 90 days)
            const discountHistory = userData.discountHistory || [];
            const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
            const recentWins = discountHistory.filter((d) => {
              if (!d.timestamp) return false;
              const winDate = d.timestamp?.toDate
                ? d.timestamp.toDate().getTime()
                : d.timestamp instanceof Date
                ? d.timestamp.getTime()
                : 0;
              return winDate > ninetyDaysAgo;
            }).length;

            // Convert expiresAt to Timestamp if it's a Date
            const expiresAtTimestamp =
              reward.expiresAt instanceof Date
                ? Timestamp.fromDate(reward.expiresAt)
                : Timestamp.fromDate(new Date(reward.expiresAt));

            // Create one-time discount object
            // Note: Can't use serverTimestamp() in array elements, use Timestamp.now() instead
            const oneTimeDiscount = {
              couponCode: reward.code,
              discountPercentage: reward.percentage,
              discountType: "streak_gift",
              createdAt: Timestamp.now(),
              expiresAt: expiresAtTimestamp,
              isActive: true,
            };

            // Store discount in Discounts collection (userId document)
            const discountsDocRef = doc(firestore, "Discounts", userId);
            const discountsSnap = await getDoc(discountsDocRef);

            if (discountsSnap.exists()) {
              // Update existing document - add to oneTime array
              const discountsData = discountsSnap.data();
              const oneTimeDiscounts = discountsData.oneTime || [];

              // Add new discount to array
              await updateDoc(discountsDocRef, {
                oneTime: [...oneTimeDiscounts, oneTimeDiscount],
                updatedAt: serverTimestamp(),
              });
            } else {
              // Create new document
              await setDoc(discountsDocRef, {
                userId: userId,
                permanent: [],
                oneTime: [oneTimeDiscount],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }

            // Also store reference in user data for history
            updateData.discountHistory = arrayUnion({
              code: reward.code,
              percentage: reward.percentage,
              timestamp: Timestamp.now(),
            });
            updateData.discountWinsLast90Days = recentWins + 1;
            break;

          case REWARD_TYPES.TIER_UPGRADE:
            // Helper function to get tier from EP points
            const getTierFromEP = (ep) => {
              if (ep >= 10000) return "platinum";
              if (ep >= 4000) return "gold";
              if (ep >= 1500) return "silver";
              return "normal";
            };

            // Get current tier based on user's actual points
            const userTotalEP =
              Number(userData.totalPoints) || Number(userData.totalEP) || 0;
            const currentTier = getTierFromEP(userTotalEP);

            // Tier order for comparison
            const tierOrder = { normal: 0, silver: 1, gold: 2, platinum: 3 };
            const currentTierLevel = tierOrder[currentTier] || 0;
            const rewardTierLevel = tierOrder[reward.tier] || 0;

            // Only allow higher tier upgrades (if user is silver, don't give silver or lower)
            if (rewardTierLevel <= currentTierLevel) {
              console.log(
                `⚠️ Cannot give ${reward.tier} tier upgrade. User is already at ${currentTier} tier or higher.`
              );
              // Fallback: Don't apply tier upgrade if user already has equal or higher tier
              // This should ideally be prevented in selectReward, but adding safeguard here
              break;
            }

            // Update tier field with temporary tier (this is what the EP bar reads)
            // This is the key field that determines what tier icon/badge is shown
            updateData.tier = reward.tier;

            // Store tier upgrade metadata
            updateData.tierUpgradeActive = true;
            updateData.tierUpgradeType = reward.tier;
            updateData.tierUpgradeExpiresAt = Timestamp.fromDate(
              new Date(Date.now() + reward.durationDays * 24 * 60 * 60 * 1000)
            );
            updateData.tierUpgradeLastDate = serverTimestamp();

            console.log(
              `✅ Tier upgrade applied: Setting tier to ${reward.tier} for ${reward.durationDays} days`
            );

            // Also update users collection with temporary tier
            try {
              const usersDocRef = doc(firestore, "users", userId);
              await updateDoc(usersDocRef, {
                currentTier: reward.tier,
                tierUpdatedAt: serverTimestamp(),
              });
            } catch (error) {
              console.error("Error updating tier in users collection:", error);
            }
            break;

          case REWARD_TYPES.EP_BOOST:
            // EP Velocity Boost: ×1.2 hard cap, 24h. Cannot stack.
            const boostMultiplier = Math.min(
              typeof reward.multiplier === "number" ? reward.multiplier : 1.2,
              1.2
            );

            // Check if there's already an active EP Boost
            const existingEpBoostActive = userData.epBoostActive;
            const existingEpBoostExpiresAt = userData.epBoostExpiresAt;

            // If there's an existing active boost, check if it's expired
            if (existingEpBoostActive && existingEpBoostExpiresAt) {
              let existingExpiryMs;
              if (existingEpBoostExpiresAt.toDate) {
                existingExpiryMs = existingEpBoostExpiresAt.toDate().getTime();
              } else if (existingEpBoostExpiresAt instanceof Date) {
                existingExpiryMs = existingEpBoostExpiresAt.getTime();
              } else {
                existingExpiryMs = new Date(existingEpBoostExpiresAt).getTime();
              }

              // If existing boost is still active (not expired), restore backup first
              if (Date.now() < existingExpiryMs) {
                // Restore original values from existing backup before applying new boost
                const epPointsRef = doc(firestore, "EPPoints", userId);
                const epPointsSnap = await getDoc(epPointsRef);

                if (epPointsSnap.exists()) {
                  const epPointsData = epPointsSnap.data();
                  const existingBackup = epPointsData?.epBoostBackup;

                  if (existingBackup && typeof existingBackup === "object") {
                    // Restore original values first
                    const restoreUpdates = {};
                    EPPOINTS_FIELDS.forEach((field) => {
                      if (existingBackup.hasOwnProperty(field)) {
                        restoreUpdates[field] = existingBackup[field];
                      }
                    });
                    await updateDoc(epPointsRef, restoreUpdates);
                    console.log(
                      "⚠️ Existing EP Boost detected. Restored original values before applying new boost."
                    );
                  }
                }
              }
            }

            // Get current EPPoints document to create backup and apply boost
            const epPointsRef = doc(firestore, "EPPoints", userId);
            const epPointsSnap = await getDoc(epPointsRef);

            if (epPointsSnap.exists()) {
              const epPointsData = epPointsSnap.data();

              // Create backup of all current point values (these are now original/unboosted values)
              const pointsBackup = {};
              EPPOINTS_FIELDS.forEach((field) => {
                const currentValue = Number(epPointsData[field]) || 0;
                if (currentValue > 0) {
                  pointsBackup[field] = currentValue; // Store original value
                }
              });

              // Apply boost to all EPPoints fields (multiply by boost percentage)
              const epPointsUpdates = {};
              EPPOINTS_FIELDS.forEach((field) => {
                const currentValue = Number(epPointsData[field]) || 0;
                if (currentValue > 0) {
                  // Apply multiplier (e.g. 1.2 = 20% boost from predefined table)
                  const boostedValue = Math.round(
                    currentValue * boostMultiplier
                  );
                  epPointsUpdates[field] = Math.max(
                    boostedValue,
                    currentValue + 1
                  ); // Ensure at least +1
                }
              });

              // Store backup in EPPoints document with timestamp
              epPointsUpdates.epBoostBackup = pointsBackup;
              epPointsUpdates.epBoostBackupTimestamp = serverTimestamp();
              epPointsUpdates.epBoostMultiplier = boostMultiplier;

              // Update EPPoints document with boosted values and backup
              await updateDoc(epPointsRef, epPointsUpdates);

              console.log(
                `✅ EP Boost applied: ${(boostMultiplier * 100 - 100).toFixed(
                  0
                )}% increase to all EPPoints. Backup created.`
              );
            }

            // Update user data with boost info
            updateData.epBoostActive = true;
            updateData.temporaryBoost = true; // Set flag to prevent getting EP boost again until it expires
            updateData.multiplier = boostMultiplier; // Set to 1.04x directly (4% boost), not multiplied
            updateData.epBoostMultiplier = boostMultiplier;
            updateData.epBoostExpiresAt = Timestamp.fromDate(
              new Date(Date.now() + reward.durationHours * 60 * 60 * 1000)
            );
            updateData.epBoostLastDate = serverTimestamp();
            break;

          case REWARD_TYPES.COURSE_UNLOCK_MONTH: {
            const now = new Date();
            const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
            updateData.courseUnlockFromStreak = (reward.courses ?? 1);
            updateData.courseUnlockFromStreakExpiresAt = Timestamp.fromDate(endOfMonth);
            break;
          }

          case REWARD_TYPES.DEVICE_UNLOCK_MONTH: {
            const now = new Date();
            const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
            updateData.deviceUnlockFromStreak = (reward.devices ?? 2);
            updateData.deviceUnlockFromStreakExpiresAt = Timestamp.fromDate(endOfMonth);
            break;
          }

          case REWARD_TYPES.BME_MODULE_UNLOCK_MONTH: {
            const now = new Date();
            const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
            updateData.bmeModuleUnlockFromStreak = (reward.modules ?? 1);
            updateData.bmeModuleUnlockFromStreakExpiresAt = Timestamp.fromDate(endOfMonth);
            break;
          }

          case REWARD_TYPES.STREAK_PROTECTION:
            updateData.streakProtectionActive = true;
            updateData.streakProtectionExpiresAt = Timestamp.fromDate(
              new Date(Date.now() + reward.durationHours * 60 * 60 * 1000)
            );
            updateData.streakProtectionLastDate = serverTimestamp();
            break;

          case REWARD_TYPES.STREAK_FREEZE_TOKEN:
            const currentFreezes = Number(userData.streakFreeze) || 0;
            const freezeTokenExpiresAt = userData.streakFreezeTokenExpiresAt;

            // Check if existing token is expired
            let isFreezeTokenExpired = true;
            if (freezeTokenExpiresAt) {
              let expiryMs;
              if (freezeTokenExpiresAt.toDate) {
                expiryMs = freezeTokenExpiresAt.toDate().getTime();
              } else if (freezeTokenExpiresAt instanceof Date) {
                expiryMs = freezeTokenExpiresAt.getTime();
              } else {
                expiryMs = new Date(freezeTokenExpiresAt).getTime();
              }
              isFreezeTokenExpired = Date.now() >= expiryMs;
            }

            // Only add if they don't have one or existing token is expired (cap: max 1 token)
            if (currentFreezes === 0 || isFreezeTokenExpired) {
              updateData.streakFreeze = 1;
              updateData.streakFreezeTokenExpiresAt = Timestamp.fromDate(
                new Date(
                  Date.now() + reward.expiresInDays * 24 * 60 * 60 * 1000
                )
              );
            }
            break;
        }

        // Update Firestore
        await updateDoc(userDocRef, updateData);

        console.log(`✅ Reward processed and applied: ${reward.type}`);
      } catch (error) {
        console.error("Error applying reward to Firestore:", error);
        throw error;
      }
    },
    [userId]
  );

  const closeGiftModal = () => {
    setShowGiftModal(false);
    setPendingReward(null);
  };

  return {
    pendingReward,
    showGiftModal,
    closeGiftModal,
    applyRewardToFirestore,
  };
}
