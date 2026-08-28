import React, { useState, useEffect } from "react";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import "./InternalAdmin.css";

const PREBUILT_STACKS = ["Stack A", "Stack B", "Stack C", "Stack D", "Stack E"];
const START_OPTIONS = [
  "continue_preview",
  "custom_from_scratch",
  "prebuilt_stack",
];

/**
 * #15 ADMIN-DEFINED LEARNING PATH ASSIGNMENT (B2C)
 * Continue preview stack, build custom from scratch, assign one of 5 pre-built stacks,
 * choose which pre-built, lock or unlock stack modification.
 */
export default function LearningPathAssignment() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [startOption, setStartOption] = useState("continue_preview");
  const [prebuiltStack, setPrebuiltStack] = useState(PREBUILT_STACKS[0]);
  const [lockStack, setLockStack] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const snap = await getDocs(collection(firestore, "users"));
        if (cancelled) return;
        setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        if (!cancelled) console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const handleSave = async () => {
    if (!selectedUserId) {
      toast.error("Select a user.");
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(firestore, "users", selectedUserId), {
        learningPath: {
          startOption,
          prebuiltStack: startOption === "prebuilt_stack" ? prebuiltStack : null,
          lockStackModification: lockStack,
          updatedAt: new Date().toISOString(),
        },
      });
      toast.success("Learning path updated.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="internalAdminSection">
        <div className="internalAdminSection__loading">Loading users…</div>
      </div>
    );
  }

  return (
    <div className="internalAdminSection">
      <Toaster position="top-center" />
      <h2 className="internalAdminSection__title">Admin-defined learning path (B2C)</h2>
      <p className="internalAdminSection__subtitle">
        Set starting experience: continue preview, custom from scratch, or one of 5 pre-built stacks. Lock or unlock stack modification.
      </p>
      <div className="internalAdminSection__field">
        <label>Select user</label>
        <select
          value={selectedUserId}
          onChange={(e) => setSelectedUserId(e.target.value)}
          className="internalAdminSection__select"
          style={{ maxWidth: 320 }}
        >
          <option value="">— Select —</option>
          {users.slice(0, 200).map((u) => (
            <option key={u.id} value={u.id}>
              {u.email || u.name || u.id}
            </option>
          ))}
        </select>
      </div>
      <div className="internalAdminSection__field">
        <label>Starting option</label>
        <select
          value={startOption}
          onChange={(e) => setStartOption(e.target.value)}
          className="internalAdminSection__select"
          style={{ maxWidth: 280 }}
        >
          <option value="continue_preview">Continue preview stack</option>
          <option value="custom_from_scratch">Build custom stack from scratch</option>
          <option value="prebuilt_stack">Assign pre-built stack</option>
        </select>
      </div>
      {startOption === "prebuilt_stack" && (
        <div className="internalAdminSection__field">
          <label>Pre-built stack</label>
          <select
            value={prebuiltStack}
            onChange={(e) => setPrebuiltStack(e.target.value)}
            className="internalAdminSection__select"
            style={{ maxWidth: 280 }}
          >
            {PREBUILT_STACKS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      )}
      <div className="internalAdminSection__row">
        <label>
          <input
            type="checkbox"
            checked={lockStack}
            onChange={(e) => setLockStack(e.target.checked)}
          />
          {" "}Lock stack modification
        </label>
      </div>
      <button
        type="button"
        className="internalAdminSection__submitBtn"
        onClick={handleSave}
        disabled={saving || !selectedUserId}
      >
        {saving ? "Saving…" : "Save learning path"}
      </button>
    </div>
  );
}
