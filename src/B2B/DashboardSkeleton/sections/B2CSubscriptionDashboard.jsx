import React, { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./InternalAdmin.css";

const now = () => new Date().getTime();
const day = 24 * 60 * 60 * 1000;

/**
 * #20 B2C SUBSCRIPTION STATE DASHBOARD
 * Active Monthly, Active 3-Month, Active Yearly; Expiring soon; Recently renewed; Recently churned.
 */
export default function B2CSubscriptionDashboard() {
  const [stats, setStats] = useState({
    activeMonthly: 0,
    active3Month: 0,
    activeYearly: 0,
    expiringSoon: [],
    recentlyRenewed: [],
    recentlyChurned: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const snap = await getDocs(collection(firestore, "users"));
        if (cancelled) return;
        const users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const t = now();
        const expiringSoon = [];
        const recentlyRenewed = [];
        const recentlyChurned = [];
        let activeMonthly = 0;
        let active3Month = 0;
        let activeYearly = 0;
        users.forEach((u) => {
          const end = u.subscriptionEnd ? new Date(u.subscriptionEnd).getTime() : 0;
          const start = u.subscriptionStart ? new Date(u.subscriptionStart).getTime() : 0;
          const type = (u.subscriptionType || "").toLowerCase();
          if (end > t) {
            if (type === "monthly" || type === "1-month") activeMonthly++;
            else if (type === "3-month" || type === "quarterly") active3Month++;
            else if (type === "yearly" || type === "1-year") activeYearly++;
          }
          if (end > t && end < t + 7 * day) expiringSoon.push(u);
          if (start > t - 30 * day && start <= t) recentlyRenewed.push(u);
          if (end > 0 && end < t && end > t - 30 * day) recentlyChurned.push(u);
        });
        setStats({
          activeMonthly,
          active3Month,
          activeYearly,
          expiringSoon,
          recentlyRenewed,
          recentlyChurned,
        });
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
        <div className="internalAdminSection__loading">Loading B2C subscription state…</div>
      </div>
    );
  }

  const { activeMonthly, active3Month, activeYearly, expiringSoon, recentlyRenewed, recentlyChurned } = stats;

  return (
    <div className="internalAdminSection">
      <h2 className="internalAdminSection__title">B2C subscription state dashboard</h2>
      <p className="internalAdminSection__subtitle">
        Active Monthly / 3-Month / Yearly; Expiring soon; Recently renewed; Recently churned.
      </p>
      <div className="internalAdminSection__cards">
        <div className="internalAdminSection__card">
          <span className="internalAdminSection__cardValue">{activeMonthly}</span>
          <span className="internalAdminSection__cardLabel">Active Monthly</span>
        </div>
        <div className="internalAdminSection__card">
          <span className="internalAdminSection__cardValue">{active3Month}</span>
          <span className="internalAdminSection__cardLabel">Active 3-Month</span>
        </div>
        <div className="internalAdminSection__card">
          <span className="internalAdminSection__cardValue">{activeYearly}</span>
          <span className="internalAdminSection__cardLabel">Active Yearly</span>
        </div>
      </div>
      <section className="internalAdminSection__block">
        <h3 className="internalAdminSection__sectionTitle">Expiring soon (7 days)</h3>
        {expiringSoon.length === 0 ? (
          <p className="internalAdminSection__empty">None.</p>
        ) : (
          <ul className="internalAdminSection__ul">
            {expiringSoon.map((u) => (
              <li key={u.id}>
                {u.email || u.id} — {u.subscriptionEnd ? new Date(u.subscriptionEnd).toLocaleDateString() : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="internalAdminSection__block">
        <h3 className="internalAdminSection__sectionTitle">Recently renewed (30 days)</h3>
        {recentlyRenewed.length === 0 ? (
          <p className="internalAdminSection__empty">None.</p>
        ) : (
          <ul className="internalAdminSection__ul">
            {recentlyRenewed.slice(0, 20).map((u) => (
              <li key={u.id}>{u.email || u.id}</li>
            ))}
          </ul>
        )}
      </section>
      <section className="internalAdminSection__block">
        <h3 className="internalAdminSection__sectionTitle">Recently churned (30 days)</h3>
        {recentlyChurned.length === 0 ? (
          <p className="internalAdminSection__empty">None.</p>
        ) : (
          <ul className="internalAdminSection__ul">
            {recentlyChurned.slice(0, 20).map((u) => (
              <li key={u.id}>{u.email || u.id}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
