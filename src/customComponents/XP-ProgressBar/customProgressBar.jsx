import { useEffect, useState } from "react";
import "./customProgressBar.css";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore } from "../../firebase";

const CustomProgressBar = ({ height = 70, progress: progressProp }) => {
  const [totalPoints, setTotalPoints] = useState(0);
  const [percentage, setPercentage] = useState(0);
  const [tier, setTier] = useState("Normal");
  const [loading, setLoading] = useState(true);

  const userId = localStorage.getItem("uid");
  const useExternalProgress = typeof progressProp === "number";

  // Tier thresholds
  const tiers = [
    { name: "Normal", min: 0, max: 1499, color: "#94a3b8" }, // slate-400
    { name: "Silver", min: 1500, max: 3999, color: "#cbd5e1" }, // slate-300 + shine
    { name: "Gold", min: 4000, max: 9999, color: "#facc15" }, // yellow-400
    { name: "Platinum", min: 10000, max: Infinity, color: "#e879f9" }, // purple/pink gradient
  ];

  useEffect(() => {
    if (useExternalProgress) {
      setPercentage(Math.min(100, Math.max(0, Math.round(progressProp))));
      setLoading(false);
      return;
    }
    if (!userId) {
      setTotalPoints(0);
      setPercentage(0);
      setTier("Normal");
      setLoading(false);
      return;
    }

    const userDocRef = doc(firestore, "EssentiaPoints", userId);

    const unsubscribe = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          // Change this field name if your actual field is different
          const points = data.totalPoints || data.totalEP || 0;
          setTotalPoints(points);

          // Determine current tier and progress within the tier
          const currentTier =
            tiers.find((t) => points >= t.min && points <= t.max) ||
            tiers[tiers.length - 1];

          setTier(currentTier.name);

          // Progress percentage within the current tier
          let progress = 0;
          if (currentTier.name === "Platinum") {
            progress = 100; // Platinum = maxed
          } else {
            const tierStart = currentTier.min;
            const tierEnd = currentTier.max;
            progress = Math.round(
              ((points - tierStart) / (tierEnd - tierStart)) * 100
            );
          }

          setPercentage(progress);
        } else {
          setTotalPoints(0);
          setPercentage(0);
          setTier("Normal");
        }
        setLoading(false);
      },
      (err) => {
        console.error("Firestore listener error:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [userId, useExternalProgress, progressProp]);

  // Get color for current tier
  const currentColor = tiers.find((t) => t.name === tier)?.color || "#94a3b8";

  if (loading) {
    return (
      <div
        className="liquid-progress-wrapper"
        style={{ height: `${height}px` }}
      >
        <div className="liquid-bar">
          <div className="liquid" style={{ width: "40%", opacity: 0.5 }} />
          <span className="progress-text">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="liquid-progress-wrapper" style={{ height: `${height}px` }}>
      <div className="liquid-bar">
        {/* Liquid fill with tier color */}
        <div
          className="liquid"
          style={{
            width: `${percentage}%`,
          }}
        />

        {/* Tier label + points + percentage */}
        <div className="progress-text">
          {/* <strong style={{ fontSize: "1.1em" }}>{tier}</strong> */}

          <span style={{ fontSize: "0.85em", opacity: 0.9 }}>
            {percentage}%
          </span>
        </div>
      </div>
    </div>
  );
};

export default CustomProgressBar;
