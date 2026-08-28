import React, { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./InternalAdmin.css";

/**
 * #10 INSTITUTIONAL REQUEST INTAKE
 * When an organization submits a request, admin panel receives:
 * Organization name, type, tier, estimated seats, contract duration,
 * intended access logic, free-text intent, timestamp, status Pending Review.
 */
export default function InstitutionalRequestIntake() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const ref = collection(firestore, "Institutional");
        const snap = await getDocs(ref);
        if (cancelled) return;
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...d.data(),
            requestedAt: d.data()?.step6UpdatedAt || d.data()?.requestedAt || null,
          }))
          .sort((a, b) => {
            const ta = a.requestedAt ? new Date(a.requestedAt).getTime() : 0;
            const tb = b.requestedAt ? new Date(b.requestedAt).getTime() : 0;
            return tb - ta;
          });
        setRequests(list);
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          setError("Failed to load requests.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const pending = requests.filter(
    (r) => r.approved === "pending" || r.dealState === "pending_review" || !r.dealState
  );
  const displayList = pending.length > 0 ? pending : requests;

  if (loading) {
    return (
      <div className="internalAdminSection">
        <div className="internalAdminSection__loading">Loading requests…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="internalAdminSection">
        <p className="internalAdminSection__error">{error}</p>
      </div>
    );
  }

  return (
    <div className="internalAdminSection">
      <h2 className="internalAdminSection__title">Institutional request intake</h2>
      <p className="internalAdminSection__subtitle">
        All licensing requests; status set to Pending Review on submit.
      </p>
      {pending.length > 0 && (
        <p className="internalAdminSection__badge">
          {pending.length} pending
        </p>
      )}
      <div className="internalAdminSection__tableWrap">
        <table className="internalAdminSection__table">
          <thead>
            <tr>
              <th>Org name</th>
              <th>Type</th>
              <th>Tier</th>
              <th>Est. seats</th>
              <th>Duration</th>
              <th>Access logic</th>
              <th>Submitted</th>
              <th>Status / Deal state</th>
            </tr>
          </thead>
          <tbody>
            {displayList.map((r) => (
              <tr key={r.id}>
                <td>{r.organizationName || r.fullName || r.step3?.organizationName || "—"}</td>
                <td>{r.organizationType || r.institutionTypeNew || r.step1 || "—"}</td>
                <td>{r.step4?.preferredLicenseTier || r.LicenseType || "—"}</td>
                <td>{r.step4?.estimatedNumberOfUsers || r.seatCount || "—"}</td>
                <td>{r.step4?.preferredContractDuration || "—"}</td>
                <td>{r.step4?.intendedPrimaryUse || "—"}</td>
                <td>
                  {r.requestedAt
                    ? new Date(r.requestedAt).toLocaleString()
                    : "—"}
                </td>
                <td>{r.dealState || r.approved || "pending_review"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {displayList.length === 0 && (
        <p className="internalAdminSection__empty">No institutional requests found.</p>
      )}
    </div>
  );
}
