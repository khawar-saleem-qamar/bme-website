import React, { createContext, useContext } from "react";
import { useEnterpriseFeatureToggles } from "../hooks/useEnterpriseFeatureToggles";

const EnterpriseFeatureTogglesContext = createContext({
  isEnterprise: false,
  loading: false,
  featureToggles: {
    exportEnabled: false,
    advancedAnalytics: false,
    brandedCertificates: false,
    orgBrandingOnDashboard: false,
    prioritySupport: false,
  },
  certificateConfig: null,
  organizationName: null,
  orgDoc: null,
});

export function EnterpriseFeatureTogglesProvider({ license, children }) {
  const value = useEnterpriseFeatureToggles(license);
  return (
    <EnterpriseFeatureTogglesContext.Provider value={value}>
      {children}
    </EnterpriseFeatureTogglesContext.Provider>
  );
}

export function useEnterpriseFeatureTogglesContext() {
  return useContext(EnterpriseFeatureTogglesContext);
}
