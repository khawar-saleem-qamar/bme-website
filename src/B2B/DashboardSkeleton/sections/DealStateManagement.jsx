import React, { useState, useEffect } from "react";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import "./InternalAdmin.css";

const DEAL_STATES = [
  "pending_review",
  "approved_pre_activation",
  "active",
  "expired",
  "deactivated",
];

/**
 * #11 DEAL STATE MANAGEMENT
 * Lifecycle: Pending review → Approved (pre-activation) → Active → Expired / Deactivated.
 * Controls whether org dashboard exists, access enabled, users can log in.
 * #13 INTERNAL PRIORITY SUPPORT FLAG – ability to flag org as Enterprise (priority routing).
 */
export default function DealStateManagement() {
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const snap = await getDocs(collection(firestore, "Institutional"));
        if (cancelled) return;
        setOrgs(
          snap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
            dealState: d.data()?.dealState || "pending_review",
          }))
        );
      } catch (err) {
        if (!cancelled) console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const setDealState = async (orgId, dealState) => {
    setUpdating(orgId);
    try {
      await updateDoc(doc(firestore, "Institutional", orgId), {
        dealState,
        dealStateUpdatedAt: new Date().toISOString(),
        ...(dealState === "active"
          ? { approved: "approved", contractStart: new Date().toISOString() }
          : {}),
      });
      setOrgs((prev) =>
        prev.map((o) => (o.id === orgId ? { ...o, dealState } : o))
      );
      toast.success("Deal state updated.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update deal state.");
    } finally {
      setUpdating(null);
    }
  };

  const setPrioritySupport = async (orgId, priority) => {
    setUpdating(orgId);
    try {
      const org = orgs.find((o) => o.id === orgId);
      const toggles = { ...(org?.featureToggles || {}), prioritySupport: priority };
      await updateDoc(doc(firestore, "Institutional", orgId), {
        featureToggles: toggles,
        featureTogglesUpdatedAt: new Date().toISOString(),
      });
      setOrgs((prev) =>
        prev.map((o) =>
          o.id === orgId
            ? { ...o, featureToggles: toggles }
            : o
        )
      );
      toast.success(priority ? "Priority support enabled." : "Priority support disabled.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update.");
    } finally {
      setUpdating(null);
    }
  };

  if (loading) {
    return (
      <div className="internalAdminSection">
        <div className="internalAdminSection__loading">Loading orgs…</div>
      </div>
    );
  }

  return (
    <div className="internalAdminSection">
      <Toaster position="top-center" />
      <h2 className="internalAdminSection__title">Deal state management</h2>
      <p className="internalAdminSection__subtitle">
        Pending review → Approved (pre-activation) → Active → Expired / Deactivated.
      </p>
      <div className="internalAdminSection__prioritySupportNote">
        <strong>Internal priority support flag:</strong> Use the &quot;Priority support&quot; column to flag an organization for Enterprise support handling. Issues are routed as priority internally. No SLA tooling; internal use only (not visible to the org).
      </div>
      <div className="internalAdminSection__tableWrap">
        <table className="internalAdminSection__table">
          <thead>
            <tr>
              <th>Org / Submitter</th>
              <th>Deal state</th>
              <th>Set state</th>
              <th title="Internal operational signal for priority support routing">Priority support</th>
            </tr>
          </thead>
          <tbody>
            {orgs.map((o) => (
              <tr key={o.id}>
                <td>
                  {o.organizationName || o.fullName || o.step3?.organizationName || o.id}
                </td>
                <td>
                  <span className="internalAdminSection__badge">{o.dealState}</span>
                </td>
                <td>
                  <select
                    value={o.dealState}
                    onChange={(e) => setDealState(o.id, e.target.value)}
                    disabled={updating === o.id}
                    className="internalAdminSection__select"
                  >
                    {DEAL_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <button
                    type="button"
                    className={`internalAdminSection__smallBtn ${o.featureToggles?.prioritySupport ? "isOn" : ""}`}
                    onClick={() =>
                      setPrioritySupport(o.id, !o.featureToggles?.prioritySupport)
                    }
                    disabled={updating === o.id}
                    title={o.featureToggles?.prioritySupport ? "Priority support on – clear flag" : "Flag org for priority support (internal)"}
                  >
                    {o.featureToggles?.prioritySupport ? "On" : "Off"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {orgs.length === 0 && (
        <p className="internalAdminSection__empty">No organizations.</p>
      )}
    </div>
  );
}
