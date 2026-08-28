import React, { useState, useEffect } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./InternalAdmin.css";

/**
 * #19 STACK HISTORY & CONTINUITY MEMORY
 * View full user stack history, past stack compositions, repeated courses/devices across months.
 */
export default function StackHistory() {
  const [userId, setUserId] = useState("");
  const [history, setHistory] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getDocs(collection(firestore, "users"))
      .then((snap) => {
        if (cancelled) return;
        setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!userId) {
      setHistory([]);
      setLoaded(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const load = async () => {
      try {
        const ref = collection(firestore, "userStacks");
        const q = query(ref, where("userId", "==", userId));
        const snap = await getDocs(q).catch(() => ({ docs: [] }));
        if (cancelled) return;
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setHistory(list);
      } catch (err) {
        if (!cancelled) console.error(err);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setLoaded(true);
        }
      }
    };
    load();
    return () => { cancelled = true; };
  }, [userId]);

  return (
    <div className="internalAdminSection">
      <h2 className="internalAdminSection__title">Stack history & continuity</h2>
      <p className="internalAdminSection__subtitle">
        View full user stack history, past compositions, repeated courses/devices across months.
      </p>
      <div className="internalAdminSection__field">
        <label>Select user</label>
        <select
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="internalAdminSection__select"
          style={{ maxWidth: 320 }}
        >
          <option value="">— Select user —</option>
          {users.slice(0, 200).map((u) => (
            <option key={u.id} value={u.id}>
              {u.email || u.name || u.id}
            </option>
          ))}
        </select>
      </div>
      {loading && <p className="internalAdminSection__loading">Loading…</p>}
      {loaded && !loading && (
        <>
          {history.length === 0 ? (
            <p className="internalAdminSection__empty">No stack history for this user. Wire to userStacks or stackHistory collection.</p>
          ) : (
            <div className="internalAdminSection__tableWrap">
              <table className="internalAdminSection__table">
                <thead>
                  <tr>
                    <th>Stack name</th>
                    <th>Cycle</th>
                    <th>Courses</th>
                    <th>Devices</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td>{h.stackName || "—"}</td>
                      <td>{h.cycle || "—"}</td>
                      <td>{(h.courses || []).join(", ") || "—"}</td>
                      <td>{(h.devices || []).join(", ") || "—"}</td>
                      <td>{h.endDate || h.updatedAt ? new Date(h.endDate || h.updatedAt).toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
