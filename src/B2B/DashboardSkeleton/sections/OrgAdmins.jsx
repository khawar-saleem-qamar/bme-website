import React, { useState, useEffect, useMemo } from "react";
import {
  doc,
  updateDoc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  limit,
} from "firebase/firestore";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { firestore, auth } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import {
  getDashboardOptions,
  getDashboardOptionSlugs,
} from "../dashboardOptions";
import "../../../userDashbord/seatControl/seatControl.css";
import "./OrgAdmins.css";

/** License-specific caps. Main count includes the organization owner. */
export const ADMIN_LIMITS = {
  enterprise: { main: 5, sub: 15 },
  advanced: { main: 2, sub: 8 },
};

const ROLE_MAIN = "main";
const ROLE_SUB = "sub";

/** Same as Seat Control — random alphanumeric password (default 12 chars). */
function randomPassword(length = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function normalizeAdmin(entry, defaultSlugs) {
  if (typeof entry === "string") {
    return {
      email: entry,
      uid: null,
      // Legacy email-only entries are sub-admins so they don't fill main slots
      role: ROLE_SUB,
      allowedOptions: [...defaultSlugs].filter((s) => s !== "org-admins"),
      createdBy: null,
      createdByEmail: null,
      createdAt: null,
    };
  }
  const opts = entry?.allowedOptions;
  // Only explicit role:"main" counts as main. Missing/legacy → sub so owner can still add mains.
  const role = entry?.role === ROLE_MAIN ? ROLE_MAIN : ROLE_SUB;
  const allowed =
    Array.isArray(opts) && opts.length > 0 ? opts : [...defaultSlugs];
  return {
    email: entry?.email || "",
    uid: entry?.uid || null,
    role,
    password: entry?.password || null,
    allowedOptions:
      role === ROLE_SUB
        ? allowed.filter((s) => s !== "org-admins")
        : allowed,
    createdBy: entry?.createdBy || null,
    createdByEmail: entry?.createdByEmail || null,
    createdAt: entry?.createdAt || null,
  };
}

function getDefaultOptionsForRole(role, isEnterprise) {
  const slugs = getDashboardOptionSlugs(isEnterprise);
  if (role === ROLE_SUB) {
    // Course Configuration is always required for sub-admins
    const filtered = slugs.filter((s) => s !== "org-admins");
    if (!filtered.includes("course-configuration")) {
      filtered.push("course-configuration");
    }
    return filtered;
  }
  return [...slugs];
}

/**
 * Org admin hierarchy:
 * - Enterprise: 5 main (owner + 4) and 15 sub-admins (20 total)
 * - Advanced: 2 main (owner + 1) and 8 sub-admins (10 total)
 * All main admins have full dashboard access and can add main/sub admins.
 * Only the owner (primary main admin) can remove other main admins.
 */
export default function OrgAdmins({
  institutionalApproved,
  orgDoc,
  isOrgAdmin,
  isInternalAdmin,
  isEnterprise = false,
}) {
  const uid = localStorage.getItem("uid");
  const [admins, setAdmins] = useState([]);
  const [ownerInfo, setOwnerInfo] = useState(null);
  const [adminNames, setAdminNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [createMode, setCreateMode] = useState(false);
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState(() => randomPassword());
  const [createName, setCreateName] = useState("");
  const [addRole, setAddRole] = useState(ROLE_MAIN);
  const [expandedAccessKey, setExpandedAccessKey] = useState(null);
  const [mainEmail, setMainEmail] = useState("");
  const [subEmail, setSubEmail] = useState("");

  const limits = isEnterprise ? ADMIN_LIMITS.enterprise : ADMIN_LIMITS.advanced;
  // Owner = Institutional doc id matches logged-in uid (also when instituteId === uid)
  const instituteId =
    typeof window !== "undefined"
      ? localStorage.getItem("instituteId") || uid
      : uid;
  const isOwner = !!(
    orgDoc?.id &&
    uid &&
    (orgDoc.id === uid || (instituteId === uid && orgDoc.id === instituteId))
  );

  const mainAdmins = useMemo(
    () => admins.filter((a) => a.role === ROLE_MAIN),
    [admins]
  );
  const subAdmins = useMemo(
    () => admins.filter((a) => a.role === ROLE_SUB),
    [admins]
  );

  /** Owner counts as 1 main admin toward the cap. */
  const mainCount = 1 + mainAdmins.length;
  const subCount = subAdmins.length;
  const isMainAdmin =
    isOwner ||
    mainAdmins.some((a) => a.uid && a.uid === uid);
  const canAddSub = isMainAdmin && subCount < limits.sub;
  const canAddMain = isMainAdmin && mainCount < limits.main;
  const canManageAdmins = isMainAdmin;
  const isLocked =
    institutionalApproved === false || !canManageAdmins;

  const allOptionSlugs = getDashboardOptionSlugs(isEnterprise);
  const dashboardOptions = getDashboardOptions(isEnterprise);
  const optionsForRole = (role) =>
    role === ROLE_SUB
      ? dashboardOptions.filter((o) => o.slug !== "org-admins")
      : dashboardOptions;
  const slugsForRole = (role) =>
    optionsForRole(role).map((o) => o.slug);

  useEffect(() => {
    if (!orgDoc) {
      setAdmins([]);
      setOwnerInfo(null);
      setLoading(false);
      return;
    }
    const raw = orgDoc.admins;
    const enterprise =
      !!(orgDoc.LicenseType || orgDoc.licenseType || "")
        .toLowerCase()
        .includes("enterprise") || isEnterprise;
    const slugs = getDashboardOptionSlugs(enterprise);
    if (Array.isArray(raw)) {
      setAdmins(raw.map((a) => normalizeAdmin(a, slugs)));
    } else {
      setAdmins([]);
    }
    setLoading(false);
  }, [orgDoc, isEnterprise]);

  useEffect(() => {
    if (!orgDoc?.id) {
      setOwnerInfo(null);
      return;
    }
    let cancelled = false;
    getDoc(doc(firestore, "users", orgDoc.id))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const d = snap.data();
        setOwnerInfo({
          uid: snap.id,
          name: d.name || "",
          email: (d.email || "").toLowerCase(),
        });
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [orgDoc?.id]);

  useEffect(() => {
    if (!admins.length) {
      setAdminNames({});
      return;
    }
    const uids = admins.map((a) => a.uid).filter(Boolean);
    if (uids.length === 0) {
      setAdminNames({});
      return;
    }
    const map = {};
    Promise.all(
      uids.map((id) =>
        getDoc(doc(firestore, "users", id)).then((snap) => {
          if (snap.exists()) map[id] = snap.data().name || "";
        })
      )
    ).then(() => setAdminNames(map));
  }, [admins]);

  useEffect(() => {
    if (!canAddMain && addRole === ROLE_MAIN && canAddSub) {
      setAddRole(ROLE_SUB);
    } else if (!canAddSub && addRole === ROLE_SUB && canAddMain) {
      setAddRole(ROLE_MAIN);
    }
  }, [canAddMain, canAddSub, addRole]);

  // Create-account form must always show an auto-generated password (Seat Control style),
  // no matter how the form was opened.
  useEffect(() => {
    if (!createMode) return;
    setCreatePassword((prev) => (prev ? prev : randomPassword()));
  }, [createMode, addRole]);

  const currentUserLabel = () => {
    if (isOwner && ownerInfo) {
      return ownerInfo.name || ownerInfo.email || "Owner";
    }
    const self = admins.find((a) => a.uid === uid);
    if (self) {
      return adminNames[self.uid] || self.email || "Admin";
    }
    return "Admin";
  };

  const persistAdmins = async (next, successMsg) => {
    await updateDoc(doc(firestore, "Institutional", orgDoc.id), {
      admins: next,
      adminsUpdatedAt: new Date().toISOString(),
    });
    setAdmins(next);
    if (successMsg) toast.success(successMsg);
  };

  const buildAdminEntry = (email, resolvedUid, role, password = null) => ({
    email,
    uid: resolvedUid,
    role,
    ...(password ? { password } : {}),
    allowedOptions: getDefaultOptionsForRole(role, isEnterprise),
    createdBy: uid || null,
    createdByEmail:
      (isOwner ? ownerInfo?.email : admins.find((a) => a.uid === uid)?.email) ||
      null,
    createdAt: new Date().toISOString(),
  });

  const validateNewAdmin = (email, role) => {
    if (!email) {
      toast.error("Enter an email address.");
      return false;
    }
    if (role === ROLE_MAIN && !canAddMain) {
      toast.error(
        `Maximum ${limits.main} main admins allowed (including the owner).`
      );
      return false;
    }
    if (role === ROLE_SUB && !canAddSub) {
      toast.error(
        !isMainAdmin
          ? "Only main admins can add sub-admins."
          : `Maximum ${limits.sub} sub-admins allowed.`
      );
      return false;
    }
    if (admins.some((a) => (a.email || "").toLowerCase() === email)) {
      toast.error("This email is already an org admin.");
      return false;
    }
    if (
      ownerInfo?.email &&
      ownerInfo.email.toLowerCase() === email
    ) {
      toast.error("This email is the organization owner.");
      return false;
    }
    return true;
  };

  const addAdmin = async (roleOverride) => {
    const role = roleOverride || addRole;
    const email = (
      (role === ROLE_MAIN ? mainEmail : subEmail) || ""
    )
      .trim()
      .toLowerCase();
    if (!validateNewAdmin(email, role)) return;
    if (!orgDoc?.id) return;
    setSaving(true);
    try {
      let resolvedUid = null;
      try {
        const q = query(
          collection(firestore, "users"),
          where("email", "==", email),
          limit(1)
        );
        const snap = await getDocs(q);
        if (!snap.empty) resolvedUid = snap.docs[0].id;
      } catch {
        // ignore lookup failures
      }
      const next = [...admins, buildAdminEntry(email, resolvedUid, role)];
      await persistAdmins(
        next,
        role === ROLE_MAIN
          ? "Main admin added with full dashboard access."
          : "Sub-admin added. Assign limited dashboard access below."
      );
      if (role === ROLE_MAIN) setMainEmail("");
      else setSubEmail("");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add admin.");
    } finally {
      setSaving(false);
    }
  };

  const updateAdminOptions = async (index, newAllowedOptions) => {
    if (!orgDoc?.id) return;
    const target = admins[index];
    if (!target) return;
    if (target.role === ROLE_MAIN) {
      return;
    }
    if (!isMainAdmin) {
      toast.error("Only main admins can change sub-admin access.");
      return;
    }
    let opts = newAllowedOptions;
    if (target.role === ROLE_SUB) {
      opts = opts.filter((s) => s !== "org-admins");
      if (!opts.includes("course-configuration")) {
        opts = [...opts, "course-configuration"];
      }
    }
    const next = admins.map((a, i) =>
      i === index ? { ...a, allowedOptions: opts } : a
    );
    setSaving(true);
    try {
      await persistAdmins(next, "Dashboard access updated.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update access.");
    } finally {
      setSaving(false);
    }
  };

  const toggleOption = (index, slug) => {
    const a = admins[index];
    // Course Configuration is required for sub-admins — cannot be removed
    if (
      a?.role === ROLE_SUB &&
      slug === "course-configuration" &&
      (a.allowedOptions || []).includes(slug)
    ) {
      toast.error("Material Configuration is required for all sub-admins.");
      return;
    }
    const current = a.allowedOptions || [];
    const next = current.includes(slug)
      ? current.filter((s) => s !== slug)
      : [...current, slug];
    updateAdminOptions(index, next);
  };

  const setAllOptions = (index, checked) => {
    const role = admins[index]?.role || ROLE_SUB;
    if (checked) {
      updateAdminOptions(index, [...slugsForRole(role)]);
    } else if (role === ROLE_SUB) {
      // Keep Course Configuration even when clearing
      updateAdminOptions(index, ["course-configuration"]);
    } else {
      updateAdminOptions(index, []);
    }
  };

  const canRemoveAdmin = (admin) => {
    if (!canManageAdmins) return false;
    if (admin.role === ROLE_MAIN) return isOwner;
    return isMainAdmin;
  };

  const canManageAccess = (admin) => {
    if (!canManageAdmins || admin.role === ROLE_MAIN) return false;
    return isMainAdmin;
  };

  const removeAdmin = async (index) => {
    if (!orgDoc?.id) return;
    const target = admins[index];
    if (!target || !canRemoveAdmin(target)) {
      toast.error(
        target?.role === ROLE_MAIN
          ? "Only the owner can remove main admins."
          : "You cannot remove this admin."
      );
      return;
    }
    const next = admins.filter((_, i) => i !== index);
    setSaving(true);
    try {
      await persistAdmins(next, "Admin removed.");
      setExpandedAccessKey(null);
    } catch (err) {
      console.error(err);
      toast.error("Failed to remove admin.");
    } finally {
      setSaving(false);
    }
  };

  const createAdminAccount = async (roleOverride) => {
    const email = (createEmail || "").trim().toLowerCase();
    // Password is auto-generated; regenerate as a fallback if the field was cleared.
    const password = createPassword || randomPassword();
    if (password !== createPassword) setCreatePassword(password);
    const name = (createName || "").trim();
    const role = roleOverride || addRole;
    if (!email) {
      toast.error("Enter an email address.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (!validateNewAdmin(email, role)) return;
    if (!orgDoc?.id) return;
    setSaving(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      const newUid = userCredential.user.uid;
      const licenseType =
        orgDoc.LicenseType || orgDoc.licenseType || "Advanced License";

      await setDoc(doc(firestore, "users", newUid), {
        uid: newUid,
        email,
        name: name || "",
        isInstitute: false,
        instituteId: orgDoc.id,
        licenseType,
        LicenseType: licenseType,
        GainedPoints: [],
        MessagesSeen: false,
        all_notification_seen: false,
        bio: "",
        chapters: 0,
        courses: [],
        created_at: new Date(),
        friends: [],
        is_blocked: false,
        is_deleted: false,
        quiz: 0,
        quizzes: [],
        saved_courses: [],
        token: "",
        phone: "",
        region: "",
        pfp: "",
      });

      const next = [...admins, buildAdminEntry(email, newUid, role, password)];
      await persistAdmins(
        next,
        role === ROLE_MAIN
          ? "Main admin account created with full dashboard access."
          : "Sub-admin account created. Assign limited access below."
      );
      setCreateEmail("");
      setCreatePassword(randomPassword());
      setCreateName("");
      setCreateMode(false);
    } catch (err) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        toast.error(
          "This email already has an account. Add them by email instead."
        );
      } else {
        toast.error(err.message || "Failed to create account.");
      }
    } finally {
      setSaving(false);
    }
  };

  const openCreateAdmin = (role) => {
    setAddRole(role);
    setCreateEmail("");
    setCreateName("");
    setCreatePassword(randomPassword());
    setCreateMode(true);
  };

  const closeCreateAdmin = () => {
    setCreateMode(false);
    setCreateEmail("");
    setCreatePassword(randomPassword());
    setCreateName("");
  };

  const adminKey = (a, idx) => `${a.role}-${a.email || idx}-${idx}`;

  const renderAdminTable = (list, role) => {
    const globalIndices = list.map((item) =>
      admins.findIndex((a) => a === item)
    );
    const emptyMsg =
      role === ROLE_MAIN
        ? "No additional main admins yet. Any main admin can add them below."
        : "No sub-admins yet. Main admins can add them below.";

    if (list.length === 0) {
      return <p className="allUsers__empty">{emptyMsg}</p>;
    }

    return (
      <>
        <div className="seatControl__tableWrap">
          <table className="seatControl__table">
            <thead>
              <tr>
                <th>#</th>
                <th>Email</th>
                <th>Password</th>
                <th>Role</th>
                <th>Added by</th>
                <th>Access</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a, i) => {
                const idx = globalIndices[i];
                const key = adminKey(a, idx);
                const addedBy =
                  a.createdByEmail ||
                  (a.createdBy === orgDoc?.id
                    ? ownerInfo?.email || "Owner"
                    : a.createdBy
                      ? adminNames[a.createdBy] || a.createdBy
                      : "—");
                return (
                  <tr key={key}>
                    <td>{i + 1}</td>
                    <td>
                      <span
                        className="seatControl__copyable"
                        title={a.email}
                      >
                        {a.email || "—"}
                      </span>
                    </td>
                    <td>
                      <span
                        className="seatControl__copyable"
                        title={
                          a.password
                            ? "Click to copy password"
                            : "Password not stored"
                        }
                        onClick={() => {
                          if (!a.password) {
                            toast.error(
                              "No saved password for this admin. Create with password to store it."
                            );
                            return;
                          }
                          navigator.clipboard
                            .writeText(a.password)
                            .then(() => toast.success("Password copied"))
                            .catch(() => toast.error("Could not copy"));
                        }}
                        style={{ cursor: a.password ? "pointer" : "default" }}
                      >
                        {a.password || "—"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`orgAdmins__roleBadge orgAdmins__roleBadge--${a.role}`}
                      >
                        {a.role === ROLE_MAIN ? "Main admin" : "Sub-admin"}
                      </span>
                    </td>
                    <td>
                      <span
                        className="seatControl__copyable"
                        title={addedBy}
                      >
                        {addedBy}
                      </span>
                    </td>
                    <td>
                      {a.role === ROLE_MAIN ? (
                        <span className="allUsers__badge allUsers__badgeActive">
                          Full access
                        </span>
                      ) : (
                        `${(a.allowedOptions || []).length} options`
                      )}
                    </td>
                    <td className="allUsers__actions">
                      {canManageAccess(a) && (
                        <button
                          type="button"
                          className="seatControl__copyBtn allUsers__btnDetails"
                          onClick={() =>
                            setExpandedAccessKey(
                              expandedAccessKey === key ? null : key
                            )
                          }
                          disabled={isLocked || saving}
                        >
                          {expandedAccessKey === key
                            ? "Close access"
                            : "Manage access"}
                        </button>
                      )}
                      {canRemoveAdmin(a) && (
                        <button
                          type="button"
                          className="seatControl__copyBtn allUsers__btnDelete"
                          onClick={() => removeAdmin(idx)}
                          disabled={isLocked || saving}
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {list.map((a, i) => {
          const idx = globalIndices[i];
          const key = adminKey(a, idx);
          if (expandedAccessKey !== key || !canManageAccess(a)) return null;
          const roleOpts = optionsForRole(a.role);
          const roleSlugs = slugsForRole(a.role);
          return (
            <div
              key={`access-${key}`}
              className="allUsers__accessSection orgAdmins__accessPanel"
            >
              <h3 className="allUsers__accessTitle">
                Dashboard access for {a.email}
              </h3>
              <p className="allUsers__accessDescription">
                {a.role === ROLE_SUB
                  ? "Sub-admins have limited access. Select which sections they can see. Org admins management is reserved for main admins."
                  : "Select the options this main admin can see in the sidebar."}
              </p>
              <div className="orgAdmins__accessSelectAll">
                <label className="orgAdmins__checkboxLabel">
                  <input
                    type="checkbox"
                    checked={
                      (a.allowedOptions || []).length >= roleSlugs.length &&
                      roleSlugs.every((s) =>
                        (a.allowedOptions || []).includes(s)
                      )
                    }
                    onChange={(e) => setAllOptions(idx, e.target.checked)}
                    disabled={saving}
                  />
                  Select all
                </label>
              </div>
              <div className="orgAdmins__accessGrid">
                {roleOpts.map((opt) => (
                  <label key={opt.slug} className="orgAdmins__checkboxLabel">
                    <input
                      type="checkbox"
                      checked={(a.allowedOptions || []).includes(opt.slug)}
                      onChange={() => toggleOption(idx, opt.slug)}
                      disabled={saving}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </>
    );
  };

  if (loading) {
    return (
      <div className="orgAdmins seatControl">
        <Toaster position="top-center" />
        <div className="seatControl__loading">Loading org admins…</div>
      </div>
    );
  }

  return (
    <div className="orgAdmins seatControl allUsers">
      <Toaster position="top-center" />
      <div className="seatControl__header">
        <h1 className="seatControl__title">Admin role assignment</h1>
        <p className="seatControl__subtitle">
          {isEnterprise ? (
            <>
              Enterprise plan: up to <strong>{limits.main} main admins</strong>{" "}
              (owner + {limits.main - 1}) and{" "}
              <strong>{limits.sub} sub-admins</strong> (
              {limits.main + limits.sub} total). Main admins assign limited
              access to each sub-admin.
            </>
          ) : (
            <>
              Advanced plan: up to <strong>{limits.main} main admins</strong>{" "}
              (owner + {limits.main - 1}) and{" "}
              <strong>{limits.sub} sub-admins</strong> (
              {limits.main + limits.sub} total). Main admins assign limited
              access to each sub-admin.
            </>
          )}
        </p>
      </div>

      <div className="orgAdmins__limitsRow">
        <div className="orgAdmins__limitCard">
          <span className="orgAdmins__limitLabel">Main admins</span>
          <span className="orgAdmins__limitValue">
            {mainCount} / {limits.main}
          </span>
        </div>
        <div className="orgAdmins__limitCard">
          <span className="orgAdmins__limitLabel">Sub-admins</span>
          <span className="orgAdmins__limitValue">
            {subCount} / {limits.sub}
          </span>
        </div>
        <div className="orgAdmins__limitCard">
          <span className="orgAdmins__limitLabel">Total</span>
          <span className="orgAdmins__limitValue">
            {mainCount + subCount} / {limits.main + limits.sub}
          </span>
        </div>
      </div>

      {!isOrgAdmin && (
        <p className="orgAdmins__locked">
          Only organization admins can view this section.
        </p>
      )}

      {isOrgAdmin && !canManageAdmins && (
        <p className="orgAdmins__locked">
          You are a sub-admin with limited access. Only main admins can add or
          manage other admins.
        </p>
      )}

      {orgDoc && (
        <div className="allUsers__accessSection orgAdmins__section">
          <h3 className="allUsers__accessTitle">Primary main admin (owner)</h3>
          <p className="allUsers__accessDescription">
            The primary main admin has full access. Only they can remove other
            main admins. All main admins can add more main admins and manage
            sub-admins.
          </p>
          <div className="orgAdmins__ownerRow">
            <span
              className="seatControl__copyable"
              title={ownerInfo?.email || orgDoc.id}
            >
              {ownerInfo?.email || orgDoc.id}
            </span>
            <span className="orgAdmins__roleBadge orgAdmins__roleBadge--main">
              Main admin · Owner
            </span>
          </div>
        </div>
      )}

      <div className="seatControl__listWrap orgAdmins__section">
        <h2 className="seatControl__listTitle">
          Main admins ({mainCount} / {limits.main})
        </h2>
        <p className="allUsers__accessDescription orgAdmins__listHint">
          Includes the owner above. All main admins have full dashboard access.
          Only the owner can remove other main admins.
        </p>
        {renderAdminTable(mainAdmins, ROLE_MAIN)}
      </div>

      {canAddMain && (
        <div className="allUsers__accessSection orgAdmins__section orgAdmins__addMainCard">
          <h3 className="allUsers__accessTitle">
            Create main admin ({mainCount} / {limits.main})
          </h3>
          <p className="allUsers__accessDescription">
            Any main admin can add up to {limits.main - 1} more main admin
            {limits.main - 1 === 1 ? "" : "s"} ({limits.main - mainCount}{" "}
            slot{limits.main - mainCount === 1 ? "" : "s"} left). Main admins
            receive full dashboard access automatically.
          </p>
          {!createMode || addRole !== ROLE_MAIN ? (
            <div className="allUsers__actions">
              <button
                type="button"
                className="allUsers__saveButton"
                onClick={() => openCreateAdmin(ROLE_MAIN)}
                disabled={isLocked || saving}
              >
                Create new main admin account
              </button>
            </div>
          ) : (
            <>
              <h3 className="allUsers__accessTitle">
                Create main admin account
              </h3>
              <p className="allUsers__accessDescription">
                Creates a sign-in account and adds them as a main admin.
                Password is auto-generated (same as Seat Control) — copy it
                before creating.
              </p>
              <div className="orgAdmins__createGrid">
                <div className="orgAdmins__field">
                  <label className="orgAdmins__label">Email</label>
                  <input
                    type="email"
                    className="orgAdmins__input"
                    placeholder="main.admin@institution.org"
                    value={createEmail}
                    onChange={(e) => setCreateEmail(e.target.value)}
                    disabled={isLocked || saving}
                  />
                </div>
                <div className="orgAdmins__field">
                  <label className="orgAdmins__label">Password (auto-generated)</label>
                  <div className="allUsers__actions" style={{ gap: "8px", flexWrap: "wrap" }}>
                    <input
                      type="text"
                      className="orgAdmins__input"
                      placeholder="Auto-generated password"
                      value={createPassword}
                      onChange={(e) => setCreatePassword(e.target.value)}
                      disabled={isLocked || saving}
                      autoComplete="new-password"
                      style={{ flex: "1 1 160px", minWidth: 0 }}
                    />
                    <button
                      type="button"
                      className="seatControl__copyBtn"
                      onClick={() => setCreatePassword(randomPassword())}
                      disabled={isLocked || saving}
                      title="Generate a new password"
                    >
                      Regenerate
                    </button>
                    <button
                      type="button"
                      className="seatControl__copyBtn"
                      onClick={() => {
                        if (!createPassword) return;
                        navigator.clipboard
                          .writeText(createPassword)
                          .then(() => toast.success("Password copied"))
                          .catch(() => toast.error("Copy failed"));
                      }}
                      disabled={isLocked || saving || !createPassword}
                      title="Copy password"
                    >
                      Copy
                    </button>
                  </div>
                </div>
                <div className="orgAdmins__field">
                  <label className="orgAdmins__label">
                    Display name (optional)
                  </label>
                  <input
                    type="text"
                    className="orgAdmins__input"
                    placeholder="Full name"
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    disabled={isLocked || saving}
                  />
                </div>
              </div>
              <div className="allUsers__saveButtonContainer">
                <button
                  type="button"
                  className="allUsers__saveButton"
                  onClick={() => createAdminAccount(ROLE_MAIN)}
                  disabled={
                    isLocked ||
                    saving ||
                    !createEmail.trim() ||
                    !createPassword ||
                    createPassword.length < 8
                  }
                >
                  {saving
                    ? "Creating…"
                    : "Create account & add as main admin"}
                </button>
                <button
                  type="button"
                  className="seatControl__copyBtn"
                  onClick={closeCreateAdmin}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <div className="seatControl__listWrap orgAdmins__section">
        <h2 className="seatControl__listTitle">
          Sub-admins ({subCount} / {limits.sub})
        </h2>
        <p className="allUsers__accessDescription orgAdmins__listHint">
          Limited access set by a main admin. Each row shows who added them.
        </p>
        {renderAdminTable(subAdmins, ROLE_SUB)}
      </div>

      {canAddSub && (
        <div className="allUsers__accessSection orgAdmins__section">
          <h3 className="allUsers__accessTitle">
            Create sub-admin ({subCount} / {limits.sub})
          </h3>
          <p className="allUsers__accessDescription">
            Main admins can add up to {limits.sub} sub-admins with limited
            dashboard access. Recorded as added by {currentUserLabel()}.
          </p>
          {!createMode || addRole !== ROLE_SUB ? (
            <div className="allUsers__actions">
              <button
                type="button"
                className="allUsers__saveButton"
                onClick={() => openCreateAdmin(ROLE_SUB)}
                disabled={isLocked || saving}
              >
                Create new sub-admin account
              </button>
            </div>
          ) : (
            <>
              <h3 className="allUsers__accessTitle">
                Create sub-admin account
              </h3>
              <p className="allUsers__accessDescription">
                Creates a sign-in account and adds them as a sub-admin with
                limited access. Password is auto-generated (same as Seat
                Control) — copy it before creating.
              </p>
              <div className="orgAdmins__createGrid">
                <div className="orgAdmins__field">
                  <label className="orgAdmins__label">Email</label>
                  <input
                    type="email"
                    className="orgAdmins__input"
                    placeholder="sub.admin@institution.org"
                    value={createEmail}
                    onChange={(e) => setCreateEmail(e.target.value)}
                    disabled={isLocked || saving}
                  />
                </div>
                <div className="orgAdmins__field">
                  <label className="orgAdmins__label">Password (auto-generated)</label>
                  <div className="allUsers__actions" style={{ gap: "8px", flexWrap: "wrap" }}>
                    <input
                      type="text"
                      className="orgAdmins__input"
                      placeholder="Auto-generated password"
                      value={createPassword}
                      onChange={(e) => setCreatePassword(e.target.value)}
                      disabled={isLocked || saving}
                      autoComplete="new-password"
                      style={{ flex: "1 1 160px", minWidth: 0 }}
                    />
                    <button
                      type="button"
                      className="seatControl__copyBtn"
                      onClick={() => setCreatePassword(randomPassword())}
                      disabled={isLocked || saving}
                      title="Generate a new password"
                    >
                      Regenerate
                    </button>
                    <button
                      type="button"
                      className="seatControl__copyBtn"
                      onClick={() => {
                        if (!createPassword) return;
                        navigator.clipboard
                          .writeText(createPassword)
                          .then(() => toast.success("Password copied"))
                          .catch(() => toast.error("Copy failed"));
                      }}
                      disabled={isLocked || saving || !createPassword}
                      title="Copy password"
                    >
                      Copy
                    </button>
                  </div>
                </div>
                <div className="orgAdmins__field">
                  <label className="orgAdmins__label">
                    Display name (optional)
                  </label>
                  <input
                    type="text"
                    className="orgAdmins__input"
                    placeholder="Full name"
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    disabled={isLocked || saving}
                  />
                </div>
              </div>
              <div className="allUsers__saveButtonContainer">
                <button
                  type="button"
                  className="allUsers__saveButton"
                  onClick={() => createAdminAccount(ROLE_SUB)}
                  disabled={
                    isLocked ||
                    saving ||
                    !createEmail.trim() ||
                    !createPassword ||
                    createPassword.length < 8
                  }
                >
                  {saving
                    ? "Creating…"
                    : "Create account & add as sub-admin"}
                </button>
                <button
                  type="button"
                  className="seatControl__copyBtn"
                  onClick={closeCreateAdmin}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {canManageAdmins && !canAddMain && !canAddSub && (
        <p className="orgAdmins__locked">
          Admin limits reached ({mainCount}/{limits.main} main, {subCount}/
          {limits.sub} sub). Remove an admin before adding another.
        </p>
      )}

      {isOwner && !canAddMain && mainCount >= limits.main && (
        <p className="orgAdmins__locked">
          Main admin limit reached ({mainCount}/{limits.main}). Remove a main
          admin before adding another.
        </p>
      )}

      {isInternalAdmin && (
        <p className="orgAdmins__internalNote">
          Internal BMEssentia staff access is separate from organization admin
          limits.
        </p>
      )}
    </div>
  );
}
