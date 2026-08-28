import React, { useState, useEffect } from 'react';
import { doc, getDoc, updateDoc, serverTimestamp, Timestamp, arrayUnion, collection, addDoc } from 'firebase/firestore';
import { firestore } from '../../firebase';
import { selectReward, REWARD_TYPES, isTenDayMilestone } from '../../utils/streakGiftUtils';
import StreakGiftModal from '../../Components/StreakGiftModal/StreakGiftModal';
import './TestStreakGift.css';

const TestStreakGift = () => {
  const [currentStreak, setCurrentStreak] = useState(0);
  const [testStreak, setTestStreak] = useState(10);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastReward, setLastReward] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [rewardHistory, setRewardHistory] = useState([]);
  const [message, setMessage] = useState('');
  
  const userId = localStorage.getItem('uid');

  useEffect(() => {
    if (userId) {
      loadUserData();
    }
  }, [userId]);

  const loadUserData = async () => {
    if (!userId) {
      setMessage('No user ID found. Please log in.');
      return;
    }

    try {
      setLoading(true);
      const userDocRef = doc(firestore, 'EssentiaPoints', userId);
      const snap = await getDoc(userDocRef);
      
      if (snap.exists()) {
        const data = snap.data();
        setUserData(data);
        setCurrentStreak(data.streak || 0);
        setRewardHistory(data.streakGiftHistory || []);
      } else {
        setMessage('User document not found. Creating test data...');
        await initializeTestData();
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const initializeTestData = async () => {
    const userDocRef = doc(firestore, 'EssentiaPoints', userId);
    const initialData = {
      streak: 0,
      totalEP: 0,
      hiddenPoints: 0,
      tier: 'normal',
      streakGiftHistory: [],
      dailyEP: 0,
      streakFreeze: 0
    };
    
    await updateDoc(userDocRef, initialData);
    setUserData(initialData);
    setCurrentStreak(0);
  };

  const handleSetStreak = async () => {
    if (!userId) {
      setMessage('No user ID found. Please log in.');
      return;
    }

    try {
      setLoading(true);
      setMessage('');
      const userDocRef = doc(firestore, 'EssentiaPoints', userId);
      
      // Streaks are unlimited - no maximum cap. Can set to 100, 200, 1000, etc.
      await updateDoc(userDocRef, {
        streak: testStreak,
        streakUpdatedAt: serverTimestamp()
      });
      
      setCurrentStreak(testStreak);
      setMessage(`Streak set to ${testStreak} days`);
      
      // Reload user data
      await loadUserData();
    } catch (error) {
      console.error('Error setting streak:', error);
      setMessage(`Error setting streak: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerGift = async () => {
    if (!userId || !userData) {
      setMessage('User data not loaded. Please wait...');
      return;
    }

    if (!isTenDayMilestone(testStreak)) {
      setMessage(`⚠️ ${testStreak} is not a 10-day milestone. Use 10, 20, 30, 40, etc.`);
      return;
    }

    try {
      setLoading(true);
      setMessage('');
      
      // Check if already received
      const hasReceived = (userData.streakGiftHistory || []).some(
        gift => gift.streakDay === testStreak && gift.received === true
      );

      if (hasReceived) {
        setMessage(`⚠️ Reward already received for ${testStreak}-day streak. Reset test data to test again.`);
        setLoading(false);
        return;
      }

      // Select reward
      const reward = selectReward(userData, testStreak);
      
      // Process reward (similar to useStreakGiftSystem)
      const userDocRef = doc(firestore, 'EssentiaPoints', userId);
      
      // Create gift history item with regular Timestamp (serverTimestamp can't be used in arrayUnion)
      const giftHistoryItem = {
        streakDay: testStreak,
        rewardType: reward.type,
        rewardData: reward,
        received: true,
        timestamp: Timestamp.now()
      };
      
      const updateData = {
        lastStreakGiftDate: serverTimestamp(),
        streakGiftHistory: arrayUnion(giftHistoryItem)
      };

      // Apply reward-specific updates
      switch (reward.type) {
        case REWARD_TYPES.ESSENTIA_POINTS:
          const currentTotalEP = Number(userData.totalEP) || 0;
          const currentHiddenPoints = Number(userData.hiddenPoints) || 0;
          updateData.totalEP = currentTotalEP + reward.value;
          updateData.hiddenPoints = currentHiddenPoints + reward.value;
          break;

        case REWARD_TYPES.DISCOUNT_CODE:
          const discountHistory = userData.discountHistory || [];
          const ninetyDaysAgo = Date.now() - (90 * 24 * 60 * 60 * 1000);
          const recentWins = discountHistory.filter(d => {
            if (!d.timestamp) return false;
            const winDate = d.timestamp?.toDate ? d.timestamp.toDate().getTime() : 
                          (d.timestamp instanceof Date ? d.timestamp.getTime() : 0);
            return winDate > ninetyDaysAgo;
          }).length;

          const expiresAtTimestamp = reward.expiresAt instanceof Date 
            ? Timestamp.fromDate(reward.expiresAt)
            : Timestamp.fromDate(new Date(reward.expiresAt));

          // Create discount document in Discount collection (matching existing structure)
          const discountData = {
            adminId: "",
            couponCode: reward.code,
            createdAt: serverTimestamp(),
            discountPercentage: reward.percentage,
            userId: userId,
            tierDiscount: false,
            discountType: "streak_gift",
            isActive: true,
            expiresAt: expiresAtTimestamp,
            updatedAt: serverTimestamp()
          };
          
          const discountRef = collection(firestore, "Discount");
          await addDoc(discountRef, discountData);

          // Also store reference in user data
          updateData.activeDiscount = {
            code: reward.code,
            percentage: reward.percentage,
            expiresAt: expiresAtTimestamp,
            createdAt: serverTimestamp()
          };
          updateData.discountHistory = arrayUnion({
            code: reward.code,
            percentage: reward.percentage,
            timestamp: Timestamp.now()
          });
          updateData.discountWinsLast90Days = recentWins + 1;
          break;

        case REWARD_TYPES.TIER_UPGRADE:
          // Update the actual tier field in EssentiaPoints collection
          // This is what the UI reads to display the tier badge/icon
          updateData.tier = reward.tier;
          
          // Store tier upgrade metadata for tracking expiration
          updateData.tierUpgradeActive = true;
          updateData.tierUpgradeType = reward.tier;
          updateData.tierUpgradeExpiresAt = Timestamp.fromDate(
            new Date(Date.now() + reward.durationDays * 24 * 60 * 60 * 1000)
          );
          updateData.tierUpgradeLastDate = serverTimestamp();
          break;

        case REWARD_TYPES.EP_BOOST:
          const boostMultiplier = typeof reward.multiplier === 'number' ? reward.multiplier : 1.2;
          updateData.epBoostActive = true;
          updateData.temporaryBoost = true;
          updateData.multiplier = boostMultiplier;
          updateData.epBoostMultiplier = boostMultiplier;
          updateData.epBoostExpiresAt = Timestamp.fromDate(
            new Date(Date.now() + (reward.durationHours ?? 24) * 60 * 60 * 1000)
          );
          updateData.epBoostLastDate = serverTimestamp();
          break;

        case REWARD_TYPES.STREAK_PROTECTION:
          updateData.streakProtectionActive = true;
          updateData.streakProtectionExpiresAt = Timestamp.fromDate(
            new Date(Date.now() + reward.durationHours * 60 * 60 * 1000)
          );
          updateData.streakProtectionLastDate = serverTimestamp();
          break;

        case REWARD_TYPES.STREAK_FREEZE_TOKEN:
          const currentFreezes = Number(userData.streakFreeze) || 0;
          if (currentFreezes === 0) {
            updateData.streakFreeze = 1;
            updateData.streakFreezeTokenExpiresAt = Timestamp.fromDate(
              new Date(Date.now() + (reward.expiresInDays ?? 30) * 24 * 60 * 60 * 1000)
            );
          }
          break;

        case REWARD_TYPES.COURSE_UNLOCK_MONTH: {
          const now = new Date();
          const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
          updateData.courseUnlockFromStreak = reward.courses ?? 1;
          updateData.courseUnlockFromStreakExpiresAt = Timestamp.fromDate(endOfMonth);
          break;
        }
        case REWARD_TYPES.DEVICE_UNLOCK_MONTH: {
          const now = new Date();
          const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
          updateData.deviceUnlockFromStreak = reward.devices ?? 2;
          updateData.deviceUnlockFromStreakExpiresAt = Timestamp.fromDate(endOfMonth);
          break;
        }
        case REWARD_TYPES.BME_MODULE_UNLOCK_MONTH: {
          const now = new Date();
          const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
          updateData.bmeModuleUnlockFromStreak = reward.modules ?? 1;
          updateData.bmeModuleUnlockFromStreakExpiresAt = Timestamp.fromDate(endOfMonth);
          break;
        }
      }

      await updateDoc(userDocRef, updateData);
      
      // Show modal
      setLastReward({
        ...reward,
        streakDay: testStreak
      });
      setShowModal(true);
      setMessage(`✅ Gift reward triggered for ${testStreak}-day streak!`);
      
      // Reload data
      await loadUserData();
      
    } catch (error) {
      console.error('Error triggering gift:', error);
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleResetTestData = async () => {
    if (!userId) return;
    
    if (!window.confirm('Are you sure you want to reset all test gift data? This will clear streakGiftHistory and related fields.')) {
      return;
    }

    try {
      setLoading(true);
      setMessage('');
      const userDocRef = doc(firestore, 'EssentiaPoints', userId);
      
      await updateDoc(userDocRef, {
        streakGiftHistory: [],
        lastStreakGiftDate: null,
        lastUnluckyDate: null,
        freeMonthlyUsed: false,
        freeQuarterlyUsed: false,
        freeAnnualUsed: false,
        activeSubscription: null,
        subscriptionExpiresAt: null,
        activeDiscount: null,
        discountWinsLast90Days: 0,
        discountHistory: [],
        tierUpgradeActive: false,
        tierUpgradeType: null,
        tierUpgradeExpiresAt: null,
        tierUpgradeLastDate: null,
        epBoostActive: false,
        temporaryBoost: false,
        epBoostMultiplier: null,
        epBoostExpiresAt: null,
        epBoostLastDate: null,
        streakProtectionActive: false,
        streakProtectionExpiresAt: null,
        streakProtectionLastDate: null,
        nextStreakBoostOdds: null
      });
      
      setMessage('✅ Test data reset successfully!');
      await loadUserData();
    } catch (error) {
      console.error('Error resetting test data:', error);
      setMessage(`Error resetting: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatRewardType = (type) => {
    return type.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const getRewardDescription = (gift) => {
    const rewardData = gift.rewardData || {};
    switch (gift.rewardType) {
      case 'essentia_points':
        return `${rewardData.value} EP`;
      case 'discount_code':
        return `${rewardData.percentage}% discount (${rewardData.code || ''})`;
      case 'tier_upgrade':
        return `${rewardData.tier} tier (${rewardData.durationDays}d)`;
      case 'ep_boost':
        return `EP Boost ×${rewardData.multiplier ?? 1.2} (${rewardData.durationHours ?? 24}h)`;
      case 'streak_protection':
        return `${rewardData.durationHours ?? 48}h Streak Protection`;
      case 'streak_freeze_token':
        return 'Streak Freeze Token';
      case 'course_unlock_month':
        return `Course Unlock (${rewardData.courses ?? 1} this month)`;
      case 'device_unlock_month':
        return `Device Unlock (${rewardData.devices ?? 2} this month)`;
      case 'bme_module_unlock_month':
        return `BME Module Unlock (${rewardData.modules ?? 1} this month)`;
      case 'free_subscription':
      case 'unlucky':
        return rewardData.description || gift.rewardType;
      default:
        return rewardData.description || 'Unknown';
    }
  };

  // Quick streak buttons - unlimited, showing common milestones
  // Streaks can go beyond 100, 200, 1000+ - no maximum limit
  const quickStreakButtons = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 200, 250, 300, 500, 1000];

  return (
    <div className="test-streak-gift-container">
      <div className="test-streak-gift-content">
        <div className="test-header">
          <h1>🧪 Streak Gift System Test Page</h1>
          <p className="test-warning">
            ⚠️ This is a TEST page only. Remove this route after testing.
          </p>
        </div>

        <div className="test-controls">
          <div className="control-section">
            <h2>Current Status</h2>
            <div className="status-info">
              <div className="status-item">
                <span className="label">Current Streak:</span>
                <span className="value">{currentStreak} days</span>
              </div>
              <div className="status-item">
                <span className="label">Total EP:</span>
                <span className="value">{userData?.totalEP || 0}</span>
              </div>
              <div className="status-item">
                <span className="label">Active Subscription:</span>
                <span className="value">{userData?.activeSubscription || 'None'}</span>
              </div>
              <div className="status-item">
                <span className="label">Active Discount:</span>
                <span className="value">
                  {userData?.activeDiscount 
                    ? `${userData.activeDiscount.percentage}% (${userData.activeDiscount.code})`
                    : 'None'}
                </span>
              </div>
            </div>
          </div>

          <div className="control-section">
            <h2>Set Test Streak</h2>
            <div className="input-group">
              <label>Streak Value (must be 10, 20, 30, etc. - unlimited, no maximum):</label>
              <input
                type="number"
                value={testStreak}
                onChange={(e) => setTestStreak(Number(e.target.value))}
                min="10"
                step="10"
                className="streak-input"
                // No max attribute - streaks are unlimited
              />
              <div className="quick-buttons">
                {quickStreakButtons.map(streak => (
                  <button
                    key={streak}
                    className={`quick-btn ${testStreak === streak ? 'active' : ''}`}
                    onClick={() => setTestStreak(streak)}
                  >
                    {streak}
                  </button>
                ))}
              </div>
              <button
                onClick={handleSetStreak}
                disabled={loading}
                className="btn btn-primary"
              >
                Set Streak
              </button>
            </div>
          </div>

          <div className="control-section">
            <h2>Test Gift Reward</h2>
            <div className="button-group">
              <button
                onClick={handleTriggerGift}
                disabled={loading || !isTenDayMilestone(testStreak)}
                className="btn btn-success"
              >
                🎁 Trigger Gift for {testStreak}-Day Streak
              </button>
              <button
                onClick={loadUserData}
                disabled={loading}
                className="btn btn-secondary"
              >
                🔄 Reload Data
              </button>
              <button
                onClick={handleResetTestData}
                disabled={loading}
                className="btn btn-danger"
              >
                🗑️ Reset Test Data
              </button>
            </div>
          </div>

          {message && (
            <div className={`message ${message.includes('Error') || message.includes('⚠️') ? 'error' : 'success'}`}>
              {message}
            </div>
          )}

          {loading && (
            <div className="loading-indicator">Loading...</div>
          )}
        </div>

        <div className="reward-history-section">
          <h2>Test Reward History</h2>
          {rewardHistory.length === 0 ? (
            <p className="no-history">No rewards received yet. Trigger a gift to see history.</p>
          ) : (
            <div className="history-list">
              {rewardHistory
                .filter(gift => gift.received === true)
                .sort((a, b) => {
                  const timeA = a.timestamp?.toDate ? a.timestamp.toDate() : new Date(0);
                  const timeB = b.timestamp?.toDate ? b.timestamp.toDate() : new Date(0);
                  return timeB - timeA;
                })
                .map((gift, index) => (
                  <div key={index} className="history-item">
                    <div className="history-header">
                      <span className="history-streak">{gift.streakDay}-Day Streak</span>
                      <span className={`history-type ${gift.rewardType}`}>
                        {formatRewardType(gift.rewardType)}
                      </span>
                    </div>
                    <div className="history-description">
                      {getRewardDescription(gift)}
                    </div>
                    {gift.rewardData?.rarity && (
                      <div className="history-rarity">
                        Rarity: {gift.rewardData.rarity.replace('_', ' ').toUpperCase()}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="test-info">
          <h2>Testing Guidelines</h2>
          <ul>
            <li>Set streak to 10, 20, 30, etc. (multiples of 10) to trigger rewards</li>
            <li>Each 10-day milestone can only receive one reward (reset test data to test again)</li>
            <li>Test different streak values to see different reward probabilities</li>
            <li>Use "Reset Test Data" to clear history and test again</li>
            <li>Check the modal appearance and all reward types</li>
            <li>Verify constraints (subscriptions, discounts, etc.)</li>
          </ul>
        </div>
      </div>

      {showModal && lastReward && (
        <StreakGiftModal
          reward={lastReward}
          streakDay={lastReward.streakDay}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
};

export default TestStreakGift;
