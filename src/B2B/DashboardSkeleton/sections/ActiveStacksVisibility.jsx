import React, { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./InternalAdmin.css";

/**
 * #16 ADMIN VISIBILITY INTO ACTIVE LEARNING STACKS
 * All active monthly stacks, all active yearly users; per-stack: selected courses, devices, stack name, time remaining.
 */
export default function ActiveStacksVisibility() {
  const [monthlyStacks, setMonthlyStacks] = useState([]);
  const [yearlyUsers, setYearlyUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [usersSnap, stacksSnap] = await Promise.all([
          getDocs(collection(firestore, "users")),
          getDocs(collection(firestore, "userStacks")).catch(() => ({ docs: [] })),
        ]);
        if (cancelled) return;
        const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const stacks = stacksSnap.docs?.map((d) => ({ id: d.id, ...d.data() })) || [];
        setMonthlyStacks(stacks.filter((s) => s.cycle === "monthly" || !s.cycle));
        setYearlyUsers(users.filter((u) => u.subscriptionType === "yearly" || u.architect === true));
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
        <div className="internalAdminSection__loading">Loading active stacks…</div>
      </div>
    );
  }

  return (
    <div className="internalAdminSection">
      <h2 className="internalAdminSection__title">Active learning stacks visibility</h2>
      <p className="internalAdminSection__subtitle">
        Active monthly stacks and yearly (Architect) users; per-stack: courses, devices, name, time remaining.
      </p>
      <section style={{ marginBottom: 24 }}>
        <h3 className="internalAdminSection__sectionTitle">Active monthly stacks</h3>
        {monthlyStacks.length === 0 ? (
          <p className="internalAdminSection__empty">No monthly stack data in userStacks. Wire to your real collection.</p>
        ) : (
          <div className="internalAdminSection__tableWrap">
            <table className="internalAdminSection__table">
              <thead>
                <tr>
                  <th>User / Stack ID</th>
                  <th>Stack name</th>
                  <th>Courses</th>
                  <th>Devices</th>
                  <th>Time remaining</th>
                </tr>
              </thead>
              <tbody>
                {monthlyStacks.map((s) => (
                  <tr key={s.id}>
                    <td>{s.userId || s.id}</td>
                    <td>{s.stackName || "—"}</td>
                    <td>{(s.courses || []).length}</td>
                    <td>{(s.devices || []).length}</td>
                    <td>{s.endDate ? new Date(s.endDate).toLocaleDateString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section>
        <h3 className="internalAdminSection__sectionTitle">Active yearly (Architect) users</h3>
        {yearlyUsers.length === 0 ? (
          <p className="internalAdminSection__empty">No yearly/Architect users found.</p>
        ) : (
          <ul className="internalAdminSection__ul">
            {yearlyUsers.slice(0, 50).map((u) => (
              <li key={u.id}>{u.email || u.name || u.id}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
