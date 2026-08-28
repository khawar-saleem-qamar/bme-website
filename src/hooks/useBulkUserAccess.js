import { useState, useEffect, useMemo } from "react";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { firestore, auth } from "../firebase";
import {
  hasBulkLimitedAccessConfig,
  isBulkLimitedAccessActive,
  isBulkLimitedAccessExpired,
  applyBulkCourseAccess,
  applyBulkDeviceAccess,
  applyBulkBmessentialAccess,
  applyBulkBmessenceAccess,
} from "../utils/bulkAccessUtils";

const resolveUid = (authUser) => {
  if (authUser?.uid) return authUser.uid;
  const lsUid = localStorage.getItem("uid");
  const lsBulk = localStorage.getItem("bulkUser") === "true";
  if (lsUid && lsBulk) return lsUid;
  const lsUserId = localStorage.getItem("userId");
  if (lsUserId) return lsUserId;
  return null;
};

/**
 * Loads bulkAccessConfig for the current user and exposes helpers for
 * limited-content access checks on bulk-created accounts.
 */
export function useBulkUserAccess() {
  const [bulkAccessConfig, setBulkAccessConfig] = useState(null);
  const [isBulkUser, setIsBulkUser] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let unsubUser = null;

    const attach = async (uid) => {
      if (unsubUser) {
        unsubUser();
        unsubUser = null;
      }

      if (!uid) {
        if (!cancelled) {
          setBulkAccessConfig(null);
          setIsBulkUser(false);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      const userRef = doc(firestore, "users", uid);
      unsubUser = onSnapshot(
        userRef,
        (snap) => {
          if (cancelled) return;
          if (!snap.exists()) {
            setBulkAccessConfig(null);
            setIsBulkUser(false);
            setLoading(false);
            return;
          }
          const data = snap.data();
          setIsBulkUser(data.bulkUser === true);
          setBulkAccessConfig(data.bulkAccessConfig || null);
          setLoading(false);
        },
        async () => {
          if (cancelled) return;
          try {
            const snap = await getDoc(userRef);
            if (!snap.exists()) {
              setBulkAccessConfig(null);
              setIsBulkUser(false);
            } else {
              const data = snap.data();
              setIsBulkUser(data.bulkUser === true);
              setBulkAccessConfig(data.bulkAccessConfig || null);
            }
          } catch (err) {
            console.error("useBulkUserAccess:", err);
            setBulkAccessConfig(null);
            setIsBulkUser(false);
          } finally {
            if (!cancelled) setLoading(false);
          }
        },
      );
    };

    const onAuth = (user) => {
      attach(resolveUid(user));
    };

    const unsubAuth = onAuthStateChanged(auth, onAuth);
    const onAuthChange = () => onAuth(auth.currentUser);
    window.addEventListener("authChange", onAuthChange);

    return () => {
      cancelled = true;
      unsubAuth();
      window.removeEventListener("authChange", onAuthChange);
      if (unsubUser) unsubUser();
    };
  }, []);

  const hasLimitedAccess = useMemo(
    () => isBulkUser && hasBulkLimitedAccessConfig(bulkAccessConfig),
    [isBulkUser, bulkAccessConfig],
  );

  const limitedAccessExpired = useMemo(
    () =>
      isBulkUser &&
      hasBulkLimitedAccessConfig(bulkAccessConfig) &&
      isBulkLimitedAccessExpired(bulkAccessConfig),
    [isBulkUser, bulkAccessConfig],
  );

  return {
    bulkAccessConfig,
    isBulkUser,
    hasLimitedAccess,
    limitedAccessExpired,
    loading,
    checkCourseAccess: (defaultAccessible, course) =>
      applyBulkCourseAccess(bulkAccessConfig, defaultAccessible, {
        id: course?.id ?? course?.courseId,
        title: course?.title ?? course,
      }),
    checkDeviceAccess: (defaultAccessible, device) =>
      applyBulkDeviceAccess(bulkAccessConfig, defaultAccessible, {
        id: device?.id,
        title: device?.title,
        name: device?.name ?? device?.productName ?? device,
      }),
    checkBmessentialAccess: (defaultAccessible, mod) =>
      applyBulkBmessentialAccess(bulkAccessConfig, defaultAccessible, mod),
    checkBmessenceAccess: (defaultAccessible, mod) =>
      applyBulkBmessenceAccess(bulkAccessConfig, defaultAccessible, mod),
  };
}
