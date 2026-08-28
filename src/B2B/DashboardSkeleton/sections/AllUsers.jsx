import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  doc,
  getDocs,
  collection,
  updateDoc,
  getDoc,
  setDoc,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { firestore } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import "../../../userDashbord/seatControl/seatControl.css";
import "./AllUsers.css";

const ACCESS_OPTIONS = [
  { id: "no_access", label: "Lecture assignments only" },
  { id: "prebuilt_stacks", label: "Pre-built stacks only" },
  { id: "scratch_stacks", label: "Build-from-scratch stacks" },
  { id: "full_platform", label: "Full platform access" },
  { id: "device_focused", label: "Device-focused access" },
  { id: "course_focused", label: "Course-focused access" },
  { id: "bmessentials_focused", label: "BMEssentials-focused access" },
];

const PREBUILT_SUB_OPTIONS = [
  { id: "admin_assign", label: "Assign one of the 5 pre-built stacks" },
  { id: "user_choose", label: "Let user choose which pre-built stack" },
];

/** Normalize org license dates from bioMedica fields (string / ms / Timestamp). */
function toLicenseIso(value, endOfDay = false) {
  if (value == null || value === "") return null;
  try {
    if (typeof value?.toDate === "function") {
      return value.toDate().toISOString();
    }
    if (typeof value?.toMillis === "function") {
      return new Date(value.toMillis()).toISOString();
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      return new Date(value).toISOString();
    }
    const s = String(value).trim();
    if (!s) return null;
    if (s.includes("T") || s.endsWith("Z")) {
      const ms = new Date(s).getTime();
      return Number.isNaN(ms) ? null : new Date(ms).toISOString();
    }
    const ms = new Date(
      endOfDay ? `${s}T23:59:59.999Z` : `${s}T00:00:00.000Z`,
    ).getTime();
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  } catch {
    return null;
  }
}

/** Read org license dates set in bioMedica — do not change license display. */
async function fetchOrgLicenseFields(instituteId) {
  const empty = {
    institutionalLicenseStartAt: null,
    institutionalLicenseEndAt: null,
  };
  if (!instituteId) return empty;
  try {
    const snap = await getDoc(doc(firestore, "Institutional", instituteId));
    if (!snap.exists()) return empty;
    const d = snap.data() || {};
    let start = toLicenseIso(d.licenseStartDate, false);
    let end = toLicenseIso(d.licenseEndDate, true);
    if (!start && d.contractStartTimestamp != null) {
      start = toLicenseIso(d.contractStartTimestamp, false);
    }
    if (!end && d.contractEndTimestamp != null) {
      end = toLicenseIso(d.contractEndTimestamp, true);
    }
    return {
      institutionalLicenseStartAt: start,
      institutionalLicenseEndAt: end,
    };
  } catch (err) {
    console.error("fetchOrgLicenseFields:", err);
    return empty;
  }
}

function buildRoleLicenseExtras(assignedRole, licenseFields) {
  const extras = {
    institutionalLicenseStartAt:
      licenseFields.institutionalLicenseStartAt || null,
    institutionalLicenseEndAt: licenseFields.institutionalLicenseEndAt || null,
  };
  if (
    assignedRole === "full_platform" &&
    licenseFields.institutionalLicenseEndAt
  ) {
    extras.subscriptionPlan = {
      status: "active",
      plan: "institutional",
      expiryDate: licenseFields.institutionalLicenseEndAt,
      source: "institutional_full_platform",
    };
  } else if (assignedRole !== "full_platform") {
    // Clear leftover institutional full-platform plan when role changes.
    extras.subscriptionPlan = null;
  }
  return extras;
}

export default function AllUsers({ institutionalApproved, licenseSlug = "advanced" }) {
  const uid = localStorage.getItem("uid");
  const instituteId = localStorage.getItem("instituteId") || uid;
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actioning, setActioning] = useState(null);
  const isLocked = institutionalApproved === false;

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleModalUser, setRoleModalUser] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [prebuiltSubOption, setPrebuiltSubOption] = useState(null);
  const [selectedStackId, setSelectedStackId] = useState(null);
  const [prebuiltStacks, setPrebuiltStacks] = useState([]);
  const [loadingStacks, setLoadingStacks] = useState(false);
  const [savingRole, setSavingRole] = useState(false);

  const [bulkRole, setBulkRole] = useState(null);
  const [bulkPrebuiltSubOption, setBulkPrebuiltSubOption] = useState(null);
  const [bulkSelectedStackId, setBulkSelectedStackId] = useState(null);
  const [bulkSaving, setBulkSaving] = useState(false);

  const loadUsers = async () => {
    if (!instituteId) return;
    try {
      const allUsersRef = collection(
        firestore,
        "Institutional",
        instituteId,
        "allUsers"
      );
      const snap = await getDocs(allUsersRef);
      const list = snap.docs.map((d) => ({ id: d.id, userId: d.id, ...d.data() }));
      setUsers(list.sort((a, b) => (a.index ?? 999) - (b.index ?? 999)));
    } catch (err) {
      console.error("AllUsers load error:", err);
      toast.error("Failed to load users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!instituteId) {
      setLoading(false);
      return;
    }
    loadUsers();
  }, [instituteId]);

  const fetchPrebuiltStacks = async () => {
    if (prebuiltStacks.length > 0) return;
    setLoadingStacks(true);
    try {
      const snap = await getDocs(collection(firestore, "preBuildStacks"));
      const stacks = snap.docs.map((d) => ({ id: d.id, ...d.data() })).slice(0, 5);
      setPrebuiltStacks(stacks);
    } catch (err) {
      console.error("Fetch stacks error:", err);
      toast.error("Failed to load pre-built stacks.");
    } finally {
      setLoadingStacks(false);
    }
  };

  // Keep bulk role selection in sync with what is already assigned (leave/return).
  useEffect(() => {
    if (!users.length) return;
    const roles = users.map((u) => u.assignedRole).filter(Boolean);
    if (roles.length === 0) return;
    const allSame =
      roles.length === users.length &&
      roles.every((r) => r === roles[0]);
    if (!allSame) return;
    setBulkRole((prev) => prev || roles[0]);
    const sample = users[0];
    if (roles[0] === "prebuilt_stacks") {
      setBulkPrebuiltSubOption((prev) => prev || sample.prebuiltOption || null);
      setBulkSelectedStackId(
        (prev) => prev || sample.adminAssignedStackId || null,
      );
      fetchPrebuiltStacks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users]);

  const assignmentStatus = useMemo(() => {
    if (!users.length) return null;
    const assigned = users.filter((u) => u.assignedRole);
    if (assigned.length === 0) {
      return { kind: "none", text: "No roles assigned yet." };
    }
    const allSame =
      assigned.length === users.length &&
      users.every((u) => u.assignedRole === users[0].assignedRole);
    if (allSame) {
      const opt = ACCESS_OPTIONS.find((o) => o.id === users[0].assignedRole);
      const label = opt?.label || users[0].assignedRole;
      return {
        kind: "all",
        roleId: users[0].assignedRole,
        text: `Assigned to all ${users.length} users: ${label}. You can re-assign below if needed.`,
      };
    }
    return {
      kind: "partial",
      text: `${assigned.length} of ${users.length} users have a role assigned.`,
    };
  }, [users]);

  const openRoleModal = (user) => {
    setRoleModalUser(user);
    setSelectedRole(user.assignedRole || null);
    setPrebuiltSubOption(user.prebuiltOption || null);
    setSelectedStackId(user.adminAssignedStackId || null);
    setRoleModalOpen(true);
    if (user.assignedRole === "prebuilt_stacks") {
      fetchPrebuiltStacks();
    }
  };

  const closeRoleModal = () => {
    setRoleModalOpen(false);
    setRoleModalUser(null);
    setSelectedRole(null);
    setPrebuiltSubOption(null);
    setSelectedStackId(null);
  };

  const handleRoleChange = (roleId) => {
    setSelectedRole(roleId);
    if (roleId !== "prebuilt_stacks") {
      setPrebuiltSubOption(null);
      setSelectedStackId(null);
    }
    if (roleId === "prebuilt_stacks") {
      fetchPrebuiltStacks();
    }
  };

  const handleSaveRole = async () => {
    if (!instituteId || !roleModalUser || !selectedRole) {
      toast.error("Please select a role.");
      return;
    }
    if (selectedRole === "prebuilt_stacks" && !prebuiltSubOption) {
      toast.error("Please select a pre-built stack option.");
      return;
    }
    if (selectedRole === "prebuilt_stacks" && prebuiltSubOption === "admin_assign" && !selectedStackId) {
      toast.error("Please select a stack to assign.");
      return;
    }

    setSavingRole(true);
    try {
      const userId = roleModalUser.userId || roleModalUser.id;
      const allUserRef = doc(
        firestore,
        "Institutional",
        instituteId,
        "allUsers",
        userId
      );

      const roleData = {
        assignedRole: selectedRole,
        prebuiltOption: selectedRole === "prebuilt_stacks" ? prebuiltSubOption : null,
        adminAssignedStackId:
          selectedRole === "prebuilt_stacks" && prebuiltSubOption === "admin_assign"
            ? selectedStackId
            : null,
        adminAssignedStackName: null,
        userStackChosen: false,
        roleAssignedAt: new Date().toISOString(),
      };

      const licenseFields = await fetchOrgLicenseFields(instituteId);
      Object.assign(roleData, buildRoleLicenseExtras(selectedRole, licenseFields));

      if (
        selectedRole === "prebuilt_stacks" &&
        prebuiltSubOption === "admin_assign" &&
        selectedStackId
      ) {
        const stack = prebuiltStacks.find((s) => s.id === selectedStackId);
        roleData.adminAssignedStackName = stack?.stackName || "Pre-built Stack";

        const prebuildDocRef = doc(firestore, "preBuildStacks", selectedStackId);
        const prebuildSnap = await getDoc(prebuildDocRef);
        const prebuildData = prebuildSnap.exists() ? prebuildSnap.data() : {};

        const userDocRef = doc(firestore, "users", userId);
        await setDoc(
          userDocRef,
          {
            selectedPrebuildStack: {
              stackId: selectedStackId,
              stackName: stack?.stackName || "Pre-built Stack",
              dateTime: serverTimestamp(),
              customStack: false,
              adminAssigned: true,
            },
          },
          { merge: true }
        );

        const progressRef = collection(firestore, "userStackProgress");
        await addDoc(progressRef, {
          uid: userId,
          isPrebuildStack: true,
          isCustomStack: false,
          stackData: {
            stackId: selectedStackId,
            stackName: stack?.stackName || "Pre-built Stack",
            courses: Array.isArray(prebuildData.courses) ? prebuildData.courses : [],
            expertiseCourse: prebuildData.expertiseCourse ?? null,
            devices: Array.isArray(prebuildData.devices) ? prebuildData.devices : [],
            bmessentials: Array.isArray(prebuildData.bmessentials) ? prebuildData.bmessentials : [],
              bmessence: Array.isArray(prebuildData.bmessence) ? prebuildData.bmessence : [],
            duration: null,
          },
          pattern: null,
          adminAssigned: true,
          createdAt: serverTimestamp(),
        });

        roleData.userStackChosen = true;
      }

      await updateDoc(allUserRef, roleData);
      // CSV seat users may not have Firebase Auth. Mirror permissions so their
      // client can enforce the All Users role reliably.
      await setDoc(
        doc(firestore, "users", userId),
        {
          ...roleData,
          instituteId,
          institutionalOrgId: instituteId,
          isStudent: true,
          institutionalSeatUser: true,
        },
        { merge: true }
      );

      setUsers((prev) =>
        prev.map((u) => (u.id === (roleModalUser.userId || roleModalUser.id) ? { ...u, ...roleData } : u))
      );

      toast.success("Role assigned successfully!");
      closeRoleModal();
    } catch (err) {
      console.error("Save role error:", err);
      toast.error("Failed to save role.");
    } finally {
      setSavingRole(false);
    }
  };

  const handleBulkAssignRole = async () => {
    if (!instituteId || users.length === 0 || !bulkRole) {
      toast.error("Please select a role to assign to all users.");
      return;
    }
    if (bulkRole === "prebuilt_stacks" && !bulkPrebuiltSubOption) {
      toast.error("Please select a pre-built stack option.");
      return;
    }
    if (
      bulkRole === "prebuilt_stacks" &&
      bulkPrebuiltSubOption === "admin_assign" &&
      !bulkSelectedStackId
    ) {
      toast.error("Please select a stack to assign.");
      return;
    }

    setBulkSaving(true);
    try {
      const roleDataBase = {
        assignedRole: bulkRole,
        prebuiltOption: bulkRole === "prebuilt_stacks" ? bulkPrebuiltSubOption : null,
        adminAssignedStackId:
          bulkRole === "prebuilt_stacks" && bulkPrebuiltSubOption === "admin_assign"
            ? bulkSelectedStackId
            : null,
        adminAssignedStackName: null,
        userStackChosen: false,
        roleAssignedAt: new Date().toISOString(),
      };

      const licenseFields = await fetchOrgLicenseFields(instituteId);
      Object.assign(roleDataBase, buildRoleLicenseExtras(bulkRole, licenseFields));

      let prebuildData = {};
      let stackName = "Pre-built Stack";
      if (
        bulkRole === "prebuilt_stacks" &&
        bulkPrebuiltSubOption === "admin_assign" &&
        bulkSelectedStackId
      ) {
        const stack = prebuiltStacks.find((s) => s.id === bulkSelectedStackId);
        stackName = stack?.stackName || stackName;
        roleDataBase.adminAssignedStackName = stackName;
        const prebuildDocRef = doc(firestore, "preBuildStacks", bulkSelectedStackId);
        const prebuildSnap = await getDoc(prebuildDocRef);
        prebuildData = prebuildSnap.exists() ? prebuildSnap.data() : {};
      }

      for (const user of users) {
        const userId = user.userId || user.id;
        const allUserRef = doc(
          firestore,
          "Institutional",
          instituteId,
          "allUsers",
          userId
        );
        const roleData = { ...roleDataBase };

        if (
          bulkRole === "prebuilt_stacks" &&
          bulkPrebuiltSubOption === "admin_assign" &&
          bulkSelectedStackId
        ) {
          const userDocRef = doc(firestore, "users", userId);
          await setDoc(
            userDocRef,
            {
              selectedPrebuildStack: {
                stackId: bulkSelectedStackId,
                stackName: roleData.adminAssignedStackName,
                dateTime: serverTimestamp(),
                customStack: false,
                adminAssigned: true,
              },
            },
            { merge: true }
          );
          const progressRef = collection(firestore, "userStackProgress");
          await addDoc(progressRef, {
            uid: userId,
            isPrebuildStack: true,
            isCustomStack: false,
            stackData: {
              stackId: bulkSelectedStackId,
              stackName: roleData.adminAssignedStackName,
              courses: Array.isArray(prebuildData.courses) ? prebuildData.courses : [],
              expertiseCourse: prebuildData.expertiseCourse ?? null,
              devices: Array.isArray(prebuildData.devices) ? prebuildData.devices : [],
              bmessentials: Array.isArray(prebuildData.bmessentials) ? prebuildData.bmessentials : [],
              bmessence: Array.isArray(prebuildData.bmessence) ? prebuildData.bmessence : [],
              duration: null,
            },
            pattern: null,
            adminAssigned: true,
            createdAt: serverTimestamp(),
          });
          roleData.userStackChosen = true;
        }

        await updateDoc(allUserRef, roleData);
        await setDoc(
          doc(firestore, "users", userId),
          {
            ...roleData,
            instituteId,
            institutionalOrgId: instituteId,
            isStudent: true,
            institutionalSeatUser: true,
          },
          { merge: true }
        );
      }

      setUsers((prev) =>
        prev.map((u) => ({
          ...u,
          assignedRole: roleDataBase.assignedRole,
          prebuiltOption: roleDataBase.prebuiltOption,
          adminAssignedStackId: roleDataBase.adminAssignedStackId,
          adminAssignedStackName: roleDataBase.adminAssignedStackName,
          userStackChosen: roleDataBase.userStackChosen,
          institutionalLicenseEndAt: roleDataBase.institutionalLicenseEndAt,
          institutionalLicenseStartAt: roleDataBase.institutionalLicenseStartAt,
        }))
      );

      toast.success(`Role assigned to all ${users.length} user(s).`);
      // Keep selection so leave/return still shows the assigned role (not blank).
      setBulkRole(roleDataBase.assignedRole);
      setBulkPrebuiltSubOption(roleDataBase.prebuiltOption);
      setBulkSelectedStackId(roleDataBase.adminAssignedStackId);
    } catch (err) {
      console.error("Bulk assign role error:", err);
      toast.error("Failed to assign role to all users.");
    } finally {
      setBulkSaving(false);
    }
  };

  const handleBan = async (user) => {
    if (isLocked || actioning) return;
    const newBanned = !user.banned;
    setActioning(user.id);
    try {
      const allUserRef = doc(
        firestore,
        "Institutional",
        instituteId,
        "allUsers",
        user.id
      );
      await updateDoc(allUserRef, {
        banned: newBanned,
        bannedUpdatedAt: new Date().toISOString(),
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, banned: newBanned } : u))
      );
      toast.success(newBanned ? "User banned." : "User unbanned.");
      const userDocRef = doc(firestore, "users", user.userId || user.id);
      const userSnap = await getDoc(userDocRef);
      if (userSnap.exists()) {
        await updateDoc(userDocRef, { banned: newBanned });
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to update ban status.");
    } finally {
      setActioning(null);
    }
  };

  const openDetails = (user) => {
    const id = user.userId || user.id;
    navigate(`/dashboard/${licenseSlug}/all-users?userId=${encodeURIComponent(id)}`);
  };

  const getRoleLabel = (user) => {
    if (!user.assignedRole) return "Not assigned";
    const opt = ACCESS_OPTIONS.find((o) => o.id === user.assignedRole);
    if (!opt) return "Not assigned";
    if (user.assignedRole === "prebuilt_stacks" && user.prebuiltOption) {
      const sub = PREBUILT_SUB_OPTIONS.find((s) => s.id === user.prebuiltOption);
      if (user.prebuiltOption === "admin_assign" && user.adminAssignedStackName) {
        return `${opt.label} → ${user.adminAssignedStackName}`;
      }
      return sub ? `${opt.label} → ${sub.label}` : opt.label;
    }
    return opt.label;
  };

  const getRoleBadgeClass = (role) => {
    switch (role) {
      case "full_platform": return "allUsers__roleBadge--full";
      case "prebuilt_stacks": return "allUsers__roleBadge--prebuilt";
      case "scratch_stacks": return "allUsers__roleBadge--scratch";
      case "device_focused": return "allUsers__roleBadge--device";
      case "course_focused": return "allUsers__roleBadge--course";
      case "bmessentials_focused": return "allUsers__roleBadge--bmessentials";
      default: return "allUsers__roleBadge--none";
    }
  };

  if (loading) {
    return (
      <div className="allUsers seatControl">
        <Toaster position="top-center" />
        <div className="seatControl__loading">Loading users…</div>
      </div>
    );
  }

  return (
    <div className="allUsers seatControl">
      <Toaster position="top-center" />
      <div className="seatControl__header">
        <h1 className="seatControl__title">All users</h1>
        <p className="seatControl__subtitle">
          Manage users: assign roles, view details (progress), or ban users.
        </p>
      </div>

      {users.length === 0 ? (
        <p className="allUsers__empty">No users yet. Generate seats from Seat control.</p>
      ) : (
        <>
          <div className="allUsers__bulkAssign">
            <h3 className="allUsers__bulkAssignTitle">Assign role to all users</h3>
            {assignmentStatus && (
              <p
                className={`allUsers__assignedStatus allUsers__assignedStatus--${assignmentStatus.kind}`}
              >
                {assignmentStatus.text}
              </p>
            )}
            <p className="allUsers__bulkAssignSubtitle">
              Select a role and click &quot;Assign to all&quot; to apply it to every user in the list.
            </p>
            <div className="allUsers__bulkAssignStep">
              <span className="allUsers__bulkAssignLabel">Role</span>
              <div className="allUsers__roleOptions allUsers__bulkRoleOptions">
                {ACCESS_OPTIONS.map((opt) => (
                  <div
                    key={opt.id}
                    className={`allUsers__roleOption ${bulkRole === opt.id ? "allUsers__roleOption--selected" : ""}`}
                    onClick={() => {
                      setBulkRole(opt.id);
                      if (opt.id !== "prebuilt_stacks") {
                        setBulkPrebuiltSubOption(null);
                        setBulkSelectedStackId(null);
                      } else {
                        fetchPrebuiltStacks();
                      }
                    }}
                  >
                    <span className="allUsers__roleRadio">
                      {bulkRole === opt.id && <span className="allUsers__roleRadioDot" />}
                    </span>
                    <span className="allUsers__roleLabel">{opt.label}</span>
                  </div>
                ))}
              </div>
            </div>
            {bulkRole === "prebuilt_stacks" && (
              <>
                <div className="allUsers__bulkAssignStep">
                  <span className="allUsers__bulkAssignLabel">Pre-built option</span>
                  <div className="allUsers__roleOptions allUsers__bulkRoleOptions">
                    {PREBUILT_SUB_OPTIONS.map((opt) => (
                      <div
                        key={opt.id}
                        className={`allUsers__roleOption ${bulkPrebuiltSubOption === opt.id ? "allUsers__roleOption--selected" : ""}`}
                        onClick={() => {
                          setBulkPrebuiltSubOption(opt.id);
                          if (opt.id !== "admin_assign") setBulkSelectedStackId(null);
                        }}
                      >
                        <span className="allUsers__roleRadio">
                          {bulkPrebuiltSubOption === opt.id && <span className="allUsers__roleRadioDot" />}
                        </span>
                        <span className="allUsers__roleLabel">{opt.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {bulkPrebuiltSubOption === "admin_assign" && (
                  <div className="allUsers__bulkAssignStep">
                    <span className="allUsers__bulkAssignLabel">Stack</span>
                    {loadingStacks ? (
                      <p className="allUsers__roleLoading">Loading stacks…</p>
                    ) : prebuiltStacks.length === 0 ? (
                      <p className="allUsers__roleLoading">No pre-built stacks found.</p>
                    ) : (
                      <div className="allUsers__stackPicker">
                        {prebuiltStacks.map((stack) => (
                          <div
                            key={stack.id}
                            className={`allUsers__stackCard ${bulkSelectedStackId === stack.id ? "allUsers__stackCard--selected" : ""}`}
                            onClick={() => setBulkSelectedStackId(stack.id)}
                          >
                            <div className="allUsers__stackCardHeader">
                              <span className="allUsers__stackCardRadio">
                                {bulkSelectedStackId === stack.id && <span className="allUsers__roleRadioDot" />}
                              </span>
                              <span className="allUsers__stackCardName">
                                {stack.stackName || `Stack ${stack.id}`}
                              </span>
                            </div>
                            <div className="allUsers__stackCardDetails">
                              <span>{(stack.courses || []).length} courses</span>
                              <span>{(stack.devices || []).length} devices</span>
                              {stack.expertiseCourse && <span>1 expertise</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
            <div className="allUsers__bulkAssignActions">
              <button
                type="button"
                className="allUsers__roleBtn allUsers__roleBtn--save allUsers__bulkAssignBtn"
                onClick={handleBulkAssignRole}
                disabled={
                  bulkSaving ||
                  !bulkRole ||
                  (bulkRole === "prebuilt_stacks" && !bulkPrebuiltSubOption) ||
                  (bulkRole === "prebuilt_stacks" &&
                    bulkPrebuiltSubOption === "admin_assign" &&
                    !bulkSelectedStackId) ||
                  isLocked
                }
              >
                {bulkSaving
                  ? "Assigning…"
                  : assignmentStatus?.kind === "all" &&
                      assignmentStatus?.roleId === bulkRole
                    ? "Re-assign to all"
                    : "Assign to all"}
              </button>
            </div>
          </div>

          <div className="seatControl__listWrap">
          <h2 className="seatControl__listTitle">Seat users</h2>
          <div className="seatControl__tableWrap">
            <table className="seatControl__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Email</th>
                  {/* <th>User ID</th> */}
                  <th>Assigned Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u, idx) => (
                  <tr key={u.id} className={u.banned ? "allUsers__rowBanned" : ""}>
                    <td>{u.index ?? idx + 1}</td>
                    <td>
                      <span className="seatControl__copyable" title={u.email}>
                        {u.email || "—"}
                      </span>
                    </td>
                    {/* <td className="allUsers__userId">{u.userId || u.id}</td> */}
                    <td>
                      <span className={`allUsers__roleBadge ${getRoleBadgeClass(u.assignedRole)}`}>
                        {getRoleLabel(u)}
                      </span>
                    </td>
                    <td>
                      {u.banned ? (
                        <span className="allUsers__badge allUsers__badgeBanned">Banned</span>
                      ) : (
                        <span className="allUsers__badge allUsers__badgeActive">Active</span>
                      )}
                    </td>
                    <td className="allUsers__actions">
                      <button
                        type="button"
                        className="seatControl__copyBtn allUsers__btnRole"
                        onClick={() => openRoleModal(u)}
                        disabled={isLocked}
                      >
                        Assign Role
                      </button>
                      <button
                        type="button"
                        className="seatControl__copyBtn allUsers__btnDetails"
                        onClick={() => openDetails(u)}
                        disabled={isLocked}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        className="seatControl__copyBtn allUsers__btnBan"
                        onClick={() => handleBan(u)}
                        disabled={isLocked || actioning === u.id}
                      >
                        {actioning === u.id ? "…" : u.banned ? "Unban" : "Ban"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* Role Assignment Modal */}
      {roleModalOpen && roleModalUser && (
        <div
          className="allUsers__modalOverlay"
          onClick={(e) => e.target === e.currentTarget && closeRoleModal()}
        >
          <div className="allUsers__modal allUsers__roleModal" onClick={(e) => e.stopPropagation()}>
            <div className="allUsers__modalHeader">
              <h2 className="allUsers__modalTitle">Assign Role</h2>
              <button
                type="button"
                className="allUsers__modalClose"
                onClick={closeRoleModal}
              >
                ×
              </button>
            </div>
            <div className="allUsers__modalBody">
              <p className="allUsers__roleModalUser">
                Assigning role to: <strong>{roleModalUser.email || roleModalUser.userId || roleModalUser.id}</strong>
              </p>

              {/* Step 1: Select Role */}
              <div className="allUsers__roleStep">
                <h3 className="allUsers__roleStepTitle">Select Access Role</h3>
                <div className="allUsers__roleOptions">
                  {ACCESS_OPTIONS.map((opt) => (
                    <div
                      key={opt.id}
                      className={`allUsers__roleOption ${selectedRole === opt.id ? "allUsers__roleOption--selected" : ""}`}
                      onClick={() => handleRoleChange(opt.id)}
                    >
                      <span className="allUsers__roleRadio">
                        {selectedRole === opt.id && <span className="allUsers__roleRadioDot" />}
                      </span>
                      <span className="allUsers__roleLabel">{opt.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 2: Pre-built sub-options */}
              {selectedRole === "prebuilt_stacks" && (
                <div className="allUsers__roleStep allUsers__roleStepSub">
                  <h3 className="allUsers__roleStepTitle">Pre-built Stack Option</h3>
                  <div className="allUsers__roleOptions">
                    {PREBUILT_SUB_OPTIONS.map((opt) => (
                      <div
                        key={opt.id}
                        className={`allUsers__roleOption ${prebuiltSubOption === opt.id ? "allUsers__roleOption--selected" : ""}`}
                        onClick={() => {
                          setPrebuiltSubOption(opt.id);
                          if (opt.id !== "admin_assign") setSelectedStackId(null);
                        }}
                      >
                        <span className="allUsers__roleRadio">
                          {prebuiltSubOption === opt.id && <span className="allUsers__roleRadioDot" />}
                        </span>
                        <span className="allUsers__roleLabel">{opt.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 3: Stack picker (admin_assign) */}
              {selectedRole === "prebuilt_stacks" && prebuiltSubOption === "admin_assign" && (
                <div className="allUsers__roleStep allUsers__roleStepSub">
                  <h3 className="allUsers__roleStepTitle">Select Stack to Assign</h3>
                  {loadingStacks ? (
                    <p className="allUsers__roleLoading">Loading stacks…</p>
                  ) : prebuiltStacks.length === 0 ? (
                    <p className="allUsers__roleLoading">No pre-built stacks found.</p>
                  ) : (
                    <div className="allUsers__stackPicker">
                      {prebuiltStacks.map((stack) => (
                        <div
                          key={stack.id}
                          className={`allUsers__stackCard ${selectedStackId === stack.id ? "allUsers__stackCard--selected" : ""}`}
                          onClick={() => setSelectedStackId(stack.id)}
                        >
                          <div className="allUsers__stackCardHeader">
                            <span className="allUsers__stackCardRadio">
                              {selectedStackId === stack.id && <span className="allUsers__roleRadioDot" />}
                            </span>
                            <span className="allUsers__stackCardName">
                              {stack.stackName || `Stack ${stack.id}`}
                            </span>
                          </div>
                          <div className="allUsers__stackCardDetails">
                            <span>{(stack.courses || []).length} courses</span>
                            <span>{(stack.devices || []).length} devices</span>
                            {stack.expertiseCourse && <span>1 expertise</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Info notes */}
              {selectedRole === "prebuilt_stacks" && prebuiltSubOption === "admin_assign" && (
                <div className="allUsers__roleNote">
                  The selected stack will be automatically assigned to this user. They will not see the stack selection page.
                </div>
              )}
              {selectedRole === "prebuilt_stacks" && prebuiltSubOption === "user_choose" && (
                <div className="allUsers__roleNote">
                  The user will be able to select one pre-built stack. After selection, the stack page will be hidden until you reassign.
                </div>
              )}
              {selectedRole === "scratch_stacks" && (
                <div className="allUsers__roleNote">
                  The user will see the custom stack builder. After building their stack, they go directly to the platform.
                </div>
              )}
              {selectedRole === "device_focused" && (
                <div className="allUsers__roleNote">
                  Only the Device Library will be accessible. All other sections will be locked.
                </div>
              )}
              {selectedRole === "course_focused" && (
                <div className="allUsers__roleNote">
                  Only the Course page will be accessible. All other sections will be locked.
                </div>
              )}
              {selectedRole === "full_platform" && (
                <div className="allUsers__roleNote allUsers__roleNote--success">
                  The user will have full access to all platform features.
                </div>
              )}
              {selectedRole === "bmessentials_focused" && (
                <div className="allUsers__roleNote">
                  Only the BMEssentials series page will be accessible at /bmessentials-series. All other sections will be locked.
                </div>
              )}
            </div>
            <div className="allUsers__modalFooter">
              <button
                type="button"
                className="allUsers__roleBtn allUsers__roleBtn--cancel"
                onClick={closeRoleModal}
              >
                Cancel
              </button>
              <button
                type="button"
                className="allUsers__roleBtn allUsers__roleBtn--save"
                onClick={handleSaveRole}
                disabled={savingRole || !selectedRole}
              >
                {savingRole ? "Saving…" : "Save Role"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
