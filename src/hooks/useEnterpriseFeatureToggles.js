import { useState, useEffect } from "react";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { firestore } from "../firebase";

const DEFAULT_TOGGLES = {
  exportEnabled: false,
  advancedAnalytics: false,
  brandedCertificates: false,
  orgBrandingOnDashboard: false,
  prioritySupport: false,
};

/**
 * Returns the current org's Enterprise feature toggles and certificate config.
 * Only relevant when license is "enterprise". Used to control visibility of:
 * Export (CSV/PDF), Advanced analytics, Branded certificates, Org branding on dashboards, Priority support.
 *
 * Resolves org doc by: (1) Institutional/{uid} if exists, or (2) users/{uid}.institutionalOrgId.
 */
export function useEnterpriseFeatureToggles(license) {
  const uid =
    typeof window !== "undefined" ? localStorage.getItem("uid") : null;
  const isEnterprise = (license || "").toLowerCase() === "enterprise";
  const [orgDoc, setOrgDoc] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid || !isEnterprise) {
      setOrgDoc(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let unsub = () => {};

    const attachToOrg = (orgId) => {
      if (!orgId || cancelled) return;
      unsub = onSnapshot(
        doc(firestore, "Institutional", orgId),
        (snap) => {
          if (cancelled) return;
          setOrgDoc(snap.exists() ? { id: snap.id, ...snap.data() } : null);
        },
        () => {
          if (!cancelled) setOrgDoc(null);
        },
      );
    };

    const init = async () => {
      const instRef = doc(firestore, "Institutional", uid);
      const instSnap = await getDoc(instRef);
      if (cancelled) return;
      if (instSnap.exists()) {
        // Subscribe so toggle changes in Enterprise settings update without reload
        attachToOrg(instSnap.id);
        setLoading(false);
        return;
      }
      const userRef = doc(firestore, "users", uid);
      const userSnap = await getDoc(userRef);
      if (cancelled) return;
      const orgId = userSnap.exists()
        ? userSnap.data()?.institutionalOrgId
        : null;
      if (orgId) {
        attachToOrg(orgId);
      } else {
        setOrgDoc(null);
      }
      setLoading(false);
    };

    init();
    return () => {
      cancelled = true;
      unsub();
    };
  }, [uid, isEnterprise]);

  const featureToggles =
    orgDoc?.featureToggles && typeof orgDoc.featureToggles === "object"
      ? { ...DEFAULT_TOGGLES, ...orgDoc.featureToggles }
      : DEFAULT_TOGGLES;
  const certificateConfig =
    orgDoc?.certificateConfig && typeof orgDoc.certificateConfig === "object"
      ? orgDoc.certificateConfig
      : null;
  const organizationName =
    orgDoc?.organizationName ||
    orgDoc?.fullName ||
    orgDoc?.step3?.organizationName ||
    null;

  return {
    isEnterprise,
    loading,
    featureToggles,
    certificateConfig,
    organizationName,
    orgDoc,
  };
}
