import React, { useState } from "react";
import { doc, setDoc, collection } from "firebase/firestore";
import { firestore } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import "./InternalAdmin.css";

const PLANS = [
  { id: "1-month", label: "1-Month B2C" },
  { id: "3-month", label: "3-Month B2C" },
  { id: "1-year", label: "1-Year (Essentia Architect)" },
];

/**
 * #14 MANUAL B2C SUBSCRIPTION GRANTING
 * Admin can create: 1-Month, 3-Month, 1-Year (Essentia Architect).
 * For each: subscription type, start date, end date, auto-renew ON/OFF.
 */
export default function B2CSubscriptionGranting() {
  const [plan, setPlan] = useState("1-month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [autoRenew, setAutoRenew] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [saving, setSaving] = useState(false);

  const handleGrant = async (e) => {
    e.preventDefault();
    if (!userEmail.trim()) {
      toast.error("Enter user email.");
      return;
    }
    const start = startDate || new Date().toISOString().slice(0, 10);
    const end = endDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setSaving(true);
    try {
      const subscriptionId = `admin_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      const ref = doc(firestore, "b2cAdminGrants", subscriptionId);
      await setDoc(ref, {
        plan,
        userEmail: userEmail.trim().toLowerCase(),
        startDate: start,
        endDate: end,
        autoRenew,
        grantedAt: new Date().toISOString(),
        grantedBy: localStorage.getItem("uid") || "admin",
      });
      toast.success("B2C grant recorded. Wire your backend to create the user/subscription from this doc.");
      setUserEmail("");
      setStartDate("");
      setEndDate("");
    } catch (err) {
      console.error(err);
      toast.error("Failed to save grant.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="internalAdminSection">
      <Toaster position="top-center" />
      <h2 className="internalAdminSection__title">Manual B2C subscription granting</h2>
      <p className="internalAdminSection__subtitle">
        1-Month, 3-Month, or 1-Year (Essentia Architect). Set start/end date and auto-renew.
      </p>
      <form onSubmit={handleGrant} className="internalAdminSection__form">
        <div className="internalAdminSection__field">
          <label>Subscription type</label>
          <select
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            className="internalAdminSection__select"
            style={{ maxWidth: 280 }}
          >
            {PLANS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
        <div className="internalAdminSection__field">
          <label>User email</label>
          <input
            type="email"
            value={userEmail}
            onChange={(e) => setUserEmail(e.target.value)}
            placeholder="user@example.com"
            required
            className="internalAdminSection__input"
          />
        </div>
        <div className="internalAdminSection__fieldRow">
          <div className="internalAdminSection__field">
            <label>Start date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="internalAdminSection__input"
            />
          </div>
          <div className="internalAdminSection__field">
            <label>End date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="internalAdminSection__input"
            />
          </div>
        </div>
        <div className="internalAdminSection__row">
          <label>
            <input
              type="checkbox"
              checked={autoRenew}
              onChange={(e) => setAutoRenew(e.target.checked)}
            />
            {" "}Auto-renew ON
          </label>
        </div>
        <button type="submit" className="internalAdminSection__submitBtn" disabled={saving}>
          {saving ? "Saving…" : "Grant subscription"}
        </button>
      </form>
    </div>
  );
}
