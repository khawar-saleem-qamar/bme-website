import React, { useEffect, useState, useRef } from "react";
import "./streakhistory.css";
import fire from "../epbar/flame1.gif";
import { FaLocationDot } from "react-icons/fa6";
import { doc, onSnapshot, updateDoc, setDoc } from "firebase/firestore";
import { firestore } from "../firebase";
import { RiArrowGoBackFill } from "react-icons/ri";
import { MdDashboard } from "react-icons/md";
import { useNavigate } from "react-router-dom";

const StreakHistory = () => {
  const [currentStreak, setCurrentStreak] = useState(0);
  const [hiddenPoints, setHiddenPoints] = useState(0);
  const [totalEP, setTotalEP] = useState(0);
  const [currentMultiplier, setCurrentMultiplier] = useState(1.0);
  const [streakHistory, setStreakHistory] = useState([]);
  const [streakFreezes, setStreakFreezes] = useState(0);
  const [tierIndicator, setTierIndicator] = useState("");

  // Dialog states
  const [showFreezeUsed, setShowFreezeUsed] = useState(false);
  const [showStreakLost, setShowStreakLost] = useState(false);
  const [dailyEP, setDailyEP] = useState(0);

  // Refs to track previous values for change detection
  const prevStreakRef = useRef(0);
  const prevFreezesRef = useRef(0);
  const navigate = useNavigate();

  const totalDays = 7;
  const middleIndex = 3;

  const userId = localStorage.getItem("uid");

  const baseRewards = { 7: 40, 14: 80, 30: 200 };

  const calculateExpectedPoints = (streak, multiplier) => {
    let total = 0;
    const currentCycle = Math.ceil(streak / 30);

    for (let cycle = 1; cycle <= currentCycle; cycle++) {
      const cycleMultiplier = 1.0 + (cycle - 1) * 0.1;
      const cycleStart = (cycle - 1) * 30 + 1;
      const cycleEnd = cycle * 30;

      [7, 14, 30].forEach(milestone => {
        const milestoneDay = cycleStart - 1 + milestone;
        if (milestoneDay <= streak && milestoneDay <= cycleEnd) {
          total += Math.floor(baseRewards[milestone] * cycleMultiplier);
        }
      });
    }

    return total;
  };

  const updateStreakRewards = async (streak, currentData) => {
    try {
      if (!userId || !currentData) return;

      const currentHiddenPoints = currentData.hiddenPoints || 0;
      const currentTotalEP = currentData.totalEP || 0;
      const currentMultiplierValue = currentData.multiplier || 1.0;


      const currentCycle = Math.ceil(streak / 30);
      const cycleMultiplier = 1.0 + (currentCycle - 1) * 0.1;

      const expectedPoints = calculateExpectedPoints(streak, cycleMultiplier);

      if (currentHiddenPoints < expectedPoints) {
        const reward = expectedPoints - currentHiddenPoints;

        const updatedHiddenPoints = currentHiddenPoints + reward;
        const updatedTotalEP = currentTotalEP + reward;
        const updatedMultiplier = cycleMultiplier;

        const userDocRef = doc(firestore, "EssentiaPoints", userId);
        await updateDoc(userDocRef, {
          hiddenPoints: updatedHiddenPoints,
          totalEP: updatedTotalEP,
          multiplier: updatedMultiplier
        });

        setHiddenPoints(updatedHiddenPoints);
        setTotalEP(updatedTotalEP);
        setCurrentMultiplier(updatedMultiplier);

      }
    } catch (error) {
      console.error("Error updating streak rewards:", error);
    }
  };

  useEffect(() => {
    if (!userId) {
      setCurrentStreak(0);
      setHiddenPoints(0);
      setTotalEP(0);
      setCurrentMultiplier(1.0);
      setStreakHistory([]);
      setStreakFreezes(0);
      setTierIndicator("Bronze");

      prevStreakRef.current = 0;
      prevFreezesRef.current = 0;
      return;
    }

    const userDocRef = doc(firestore, "EssentiaPoints", userId);

    const unsubscribe = onSnapshot(
      userDocRef,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const streak = data.streak || 0;
          const hPoints = data.hiddenPoints || 0;
          const tEP = data.totalEP || 0;
          const multiplier = data.multiplier || 1.0;
          const history = data.streakHistory || [];
          const streakFrzzesTokens = data.streakFreeze || 0;
          const tier = data.tier || "";
          const dailyEpP = data.dailyEP || 0;

          // === DETECT STREAK LOST ===
          if (prevStreakRef.current > streak && prevStreakRef.current > 0) {
            setShowStreakLost(true);
          }

          // === DETECT FREEZE USED ===
          // Freeze count decreased, but streak did NOT decrease (or even increased)
          if (
            prevFreezesRef.current > streakFrzzesTokens &&
            streak >= prevStreakRef.current
          ) {
            setShowFreezeUsed(true);
          }

          const sortedHistory = [...history]
            .sort((a, b) => {
              const timeA = a.timestamp?.toDate ? a.timestamp.toDate() : new Date(0);
              const timeB = b.timestamp?.toDate ? b.timestamp.toDate() : new Date(0);
              return timeB - timeA;
            })
            .slice(0, 10);

          setCurrentStreak(streak);
          setHiddenPoints(hPoints);
          setTotalEP(tEP);
          setCurrentMultiplier(multiplier);
          setStreakHistory(sortedHistory);
          setStreakFreezes(streakFrzzesTokens);
          setTierIndicator(tier);
          setDailyEP(dailyEpP);
          console.log("daiyEpL", dailyEpP);

          // Update refs for next snapshot
          prevStreakRef.current = streak;
          prevFreezesRef.current = streakFrzzesTokens;

          // Update rewards if needed
          updateStreakRewards(streak, data);
        } else {
          console.log("No EssentiaPoints document found. Creating new one...");
          const initialData = {
            streak: 0,
            hiddenPoints: 0,
            totalEP: 0,
            multiplier: 1.0,
            streakHistory: [],
            streakFreeze: 0,
            tier: "Bronze"
          };

          try {
            await setDoc(userDocRef, initialData);
            setCurrentStreak(0);
            setHiddenPoints(0);
            setTotalEP(0);
            setCurrentMultiplier(1.0);
            setStreakHistory([]);
            setStreakFreezes(0);
            setTierIndicator("Bronze");
            prevStreakRef.current = 0;
            prevFreezesRef.current = 0;
          } catch (error) {
            console.error("Error creating new document:", error);
          }
        }
      },
      (err) => {
        console.error("Firestore onSnapshot error:", err);
        setCurrentStreak(0);
        setHiddenPoints(0);
        setTotalEP(0);
        setCurrentMultiplier(1.0);
        setStreakHistory([]);
        setStreakFreezes(0);
        setTierIndicator("Bronze");
      }
    );

    return () => unsubscribe();
  }, [userId]);

  const formatTimeAgo = (timestamp) => {
    if (!timestamp) return "Just now";
    const now = new Date();
    const diffMs = now - timestamp.toDate();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  };

  const currentStreakDay = currentStreak;
  let startDay = currentStreakDay - middleIndex;
  if (startDay < 1) startDay = 1;

  const displayedDays = Array.from(
    { length: totalDays },
    (_, i) => startDay + i
  );

  const getNextMilestoneInfo = () => {
    const milestones = [7, 14, 30];
    const currentCycle = Math.ceil(currentStreak / 30);

    for (const milestone of milestones) {
      const milestoneDay = (currentCycle - 1) * 30 + milestone;
      if (milestoneDay > currentStreak) {
        const cycleMultiplier = 1.0 + (currentCycle - 1) * 0.1;
        const reward = Math.floor(baseRewards[milestone] * cycleMultiplier);
        return {
          day: milestoneDay,
          reward: reward,
          multiplier: cycleMultiplier
        };
      }
    }

    const nextCycleDay = currentCycle * 30 + 1;
    const nextCycleMultiplier = 1.0 + currentCycle * 0.1;
    return {
      day: nextCycleDay,
      reward: Math.floor(baseRewards[7] * nextCycleMultiplier),
      multiplier: nextCycleMultiplier,
      isNextCycle: true
    };
  };

  const nextMilestone = getNextMilestoneInfo();

  // Auto-close dialogs
  useEffect(() => {
    if (showFreezeUsed) {
      const timer = setTimeout(() => setShowFreezeUsed(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [showFreezeUsed]);

  useEffect(() => {
    if (showStreakLost) {
      const timer = setTimeout(() => setShowStreakLost(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [showStreakLost]);
  const handleBackNavigate = () => {
      navigate(-1);
    }
    const handleDashboardNavigate = () => {
      navigate("/userDashboard");
    }

  return (
    <>
      <div className="rank_perk_main_container">
        <div className="rank_perk_main max-roman">
          <div className="rank_perk_heading">
                      <div className="epBackButton">
            <button onClick={handleBackNavigate}>
              Back <RiArrowGoBackFill/>
            </button>
          </div>
            <h2>
              Streak & History<span>.</span>
            </h2>
             <div className="epBackButton">
            <button onClick={handleDashboardNavigate}>
              Dashboard  <MdDashboard/>
            </button>
          </div>
          </div>
          <div className="current_combo_left_mained">
            <div className="current_combo_left">
              <div className="current_streak_history_main">
                <div className="current_streak_fired">
                  <div className="current_streak_milk">
                 {currentStreak > 0 ? (
  <div className="current_montain_heist">
    <img
      src={fire}
      alt="Streak Fire"
      style={{
        filter: [
          currentStreak >= 7 ? 'brightness(10)' : '',
          currentStreak >= 14 ? 'saturate(20)' : '',
        currentStreak >= 30 &&
        'drop-shadow(0 0 25px rgba(255, 0, 0, 0.8)) saturate(20) ',
      dailyEP < 30 && 'saturate(20)' // streak at risk
        ].filter(Boolean).join(' ') || 'drop-shadow(10px 10px 40px #f85206)' // fallback
      }}
    />
  </div>
) : (<></>)}
                    <div className="current_streak_power">
                      <div className="current_streak_fire">
                        Current Streak: <span>{currentStreak} days</span>
                      </div>
                      {dailyEP < 30 ? (
                        <div className="current_least_earn">
                          Earn at least <span>30 EP</span> today to keep your streak alive
                        </div>
                      ) : (
                        <></>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="current_streak_history_main">
                <div className="current_streak_calenderr">
                  <div className="current_streak_fired">
                    <div className="current_streak_fire">Streak Calendar</div>
                  </div>
                  <div className="streak_calender_flex_mained">
                    {displayedDays.map((day) => {
                      const isCurrentDay = day === currentStreakDay;
                      const isActiveStreak = day <= currentStreakDay;

                      if (isCurrentDay) {
                        return (
                          <div
                            key={day}
                            className="streak_calender_flex curent_day_streak"
                          >
                            <div className="streak_image_colling">
                              <img src={fire} alt="Fire streak" />
                            </div>
                            <div className="streak_calender_days">{day}</div>
                          </div>
                        );
                      }

                      return (
                        <div key={day} className="streak_calender_flex">
                          <div
                            className={`streak_calender_green ${isActiveStreak ? "active_day_streak" : ""
                              }`}
                          ></div>
                          <div className="streak_calender_days">{day}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            <div className="current_combo_right">
              <div className="current_combo_covered">
                <div className="current_streak_fire recent_vintage">
                  Recent EP Activity Feed
                </div>
                <div className="plus_flight_mained_col">
                  {streakHistory.length > 0 ? (
                    streakHistory.map((activity, index) => (
                      <div className="plus_flight_mained" key={index}>
                        <div className="plus_twenty_points_mained">
                          <div className="plus_twenty_points">
                            <span>+{activity.ep || 0} EP</span> - {activity.title || "Activity"}
                            {activity.subtitle && (
                              <>
                                <br />
                                ({activity.subtitle})
                              </>
                            )}
                          </div>
                          <div className="streak_minuate_ago">
                            {formatTimeAgo(activity.timestamp)} {" "}
                            <span>
                              <FaLocationDot />
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="plus_flight_mained">
                      <div className="plus_twenty_points_mained">
                        <div className="plus_twenty_points">
                          No recent activity yet.
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="current_combo_covered2 streak_freeze_trip">
                <div className="current_streak_fire recent_vintage">
                  Streak Freeze Indicator
                </div>
                <div className="golden_tier_heightest">
                  <div className="gholden_ties_user">{tierIndicator} Tier user</div>
                  <div className="gholden_ties_user_remaisns">
                    Streak Freeze Tokens: <span>{streakFreezes}</span> remaining this month
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==== STREAK FREEZE USED DIALOG ==== */}
      {showFreezeUsed && (
        <div className="streak-dialog-overlay">
          <div className="streak-freeze-dialog">
            <div className="freeze-glow-circle"></div>
            <div className="freeze-content">
              <h3>Streak Freeze Used!</h3>
              <p>Your streak has been protected with a freeze token.</p>
              <div className="freeze-count">
                <span>{streakFreezes}</span> freeze{streakFreezes !== 1 ? 's' : ''} remaining
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==== STREAK LOST DIALOG ==== */}
      {showStreakLost && (
        <div className="streak-dialog-overlay">
          <div className="streak-lost-dialog">
            <div className="lost-fire">
              <img src={fire} alt="Broken fire" />
            </div>
            <div className="lost-content">
              <h3>Streak Lost!</h3>
              <p>Your <span>{prevStreakRef.current}</span>-day streak has ended.</p>
              <p className="motivation">Start a new one today — the fire awaits!</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default StreakHistory;