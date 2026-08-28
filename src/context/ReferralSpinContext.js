import { createContext, useContext } from "react";

export const ReferralSpinContext = createContext(null);

export function useReferralSpin() {
  return useContext(ReferralSpinContext);
}
