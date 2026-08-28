import React, { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./InternalAdmin.css";

/**
 * #17 STACK ANALYTICS (INTERNAL ONLY)
 * Most chosen stacks, pre-built stack rankings, common custom patterns,
 * drop-off points, repeatedly abandoned courses or devices.
 */
export default function StackAnalytics() {
  const [stats, setStats] = useState({
    mostChosenStacks: [],
    prebuiltRankings: [],
    dropOffPoints: [],
    abandonedCourses: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const snap = await getDocs(collection(firestore, "userStacks")).catch(() => ({ docs: [] }));
        if (cancelled) return;
        const stacks = snap.docs?.map((d) => d.data()) || [];
        const byName = {};
        stacks.forEach((s) => {
          const name = s.stackName || s.prebuiltStack || "Custom";
          byName[name] = (byName[name] || 0) + 1;
        });
        const mostChosen = Object.entries(byName)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([name, count]) => ({ name, count }));
        setStats((prev) => ({
          ...prev,
          mostChosenStacks: mostChosen,
          prebuiltRankings: mostChosen,
        }));
      } catch (err) {
        if (!cancelled) console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="internalAdminSection">
        <div className="internalAdminSection__loading">Loading stack analytics…</div>
      </div>
    );
  }

  return (
    <div className="internalAdminSection">
      <h2 className="internalAdminSection__title">Stack analytics (internal)</h2>
      <p className="internalAdminSection__subtitle">
        Most chosen stacks, pre-built rankings, common patterns, drop-off points, abandoned courses/devices.
      </p>
      <section className="internalAdminSection__block">
        <h3 className="internalAdminSection__sectionTitle">Most chosen stacks</h3>
        {stats.mostChosenStacks.length === 0 ? (
          <p className="internalAdminSection__empty">No stack data yet. Wire to userStacks or analytics collection.</p>
        ) : (
          <ul className="internalAdminSection__ul">
            {stats.mostChosenStacks.map((s, i) => (
              <li key={s.name}>
                #{i + 1} {s.name} — {s.count} users
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="internalAdminSection__block">
        <h3 className="internalAdminSection__sectionTitle">Pre-built stack rankings</h3>
        <p className="internalAdminSection__empty">Same as above when prebuiltStack is set. Add aggregation for drop-off and abandoned items when events exist.</p>
      </section>
    </div>
  );
}
