import React, { useState, useEffect } from "react";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import "./InternalAdmin.css";

/**
 * #18 MONTHLY → YEARLY CONVERSION MANAGEMENT
 * Track conversions; separate list of Yearly (Architect) users; grant/revoke Architect,
 * toggle badge visibility; enable Architect-only perks: instant full access, multiple gift spins, founder calls eligibility.
 */
export default function ArchitectManagement() {
  const [yearlyUsers, setYearlyUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const snap = await getDocs(collection(firestore, "users"));
        if (cancelled) return;
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((u) => u.architect === true || u.subscriptionType === "yearly");
        setYearlyUsers(list);
      } catch (err) {
        if (!cancelled) console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const setArchitect = async (userId, value) => {
    try {
      await updateDoc(doc(firestore, "users", userId), {
        architect: value,
        architectBadgeVisible: value,
        architectPerks: value
          ? {
              instantFullAccess: true,
              multipleGiftSpins: true,
              founderCallsEligible: true,
            }
          : null,
        architectUpdatedAt: new Date().toISOString(),
      });
      setYearlyUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, architect: value } : u))
      );
      toast.success(value ? "Architect status granted." : "Architect status revoked.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update.");
    }
  };

  const setBadgeVisible = async (userId, visible) => {
    try {
      await updateDoc(doc(firestore, "users", userId), {
        architectBadgeVisible: visible,
      });
      setYearlyUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, architectBadgeVisible: visible } : u))
      );
      toast.success("Badge visibility updated.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update.");
    }
  };

  if (loading) {
    return (
      <div className="internalAdminSection">
        <div className="internalAdminSection__loading">Loading Architect users…</div>
      </div>
    );
  }

  return (
    <div className="internalAdminSection">
      <Toaster position="top-center" />
      <h2 className="internalAdminSection__title">Monthly → Yearly conversion (Architect)</h2>
      <p className="internalAdminSection__subtitle">
        Grant/revoke Architect status, toggle badge, enable perks: instant full access, multiple gift spins, founder calls.
      </p>
      <div className="internalAdminSection__tableWrap">
        <table className="internalAdminSection__table">
          <thead>
            <tr>
              <th>User</th>
              <th>Architect</th>
              <th>Badge visible</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {yearlyUsers.map((u) => (
              <tr key={u.id}>
                <td>{u.email || u.name || u.id}</td>
                <td>{u.architect ? "Yes" : "No"}</td>
                <td>{u.architectBadgeVisible !== false ? "Yes" : "No"}</td>
                <td>
                  <button
                    type="button"
                    className="internalAdminSection__smallBtn"
                    onClick={() => setArchitect(u.id, !u.architect)}
                  >
                    {u.architect ? "Revoke" : "Grant"}
                  </button>
                  {u.architect && (
                    <button
                      type="button"
                      className="internalAdminSection__smallBtn"
                      onClick={() => setBadgeVisible(u.id, !u.architectBadgeVisible)}
                      style={{ marginLeft: 8 }}
                    >
                      {u.architectBadgeVisible !== false ? "Hide badge" : "Show badge"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {yearlyUsers.length === 0 && (
        <p className="internalAdminSection__empty">No Architect/yearly users. Add users with architect: true or subscriptionType: yearly.</p>
      )}
    </div>
  );
}
