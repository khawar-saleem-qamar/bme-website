import { useEffect, useState } from "react";
import {
  getCachedFreeTrialStackConfig,
  loadFreeTrialStackConfig,
  subscribeFreeTrialStackConfig,
} from "../utils/freeTrialStackConfig";
import { applyLiveFreeTrialStackConfig } from "../utils/freeTrialContent";

/**
 * Loads admin Free Trial Stack config into freeTrialContent allowlists.
 * Safe to call from App / catalog pages; falls back to hardcoded defaults.
 */
export function useFreeTrialStackConfig() {
  const [config, setConfig] = useState(() => getCachedFreeTrialStackConfig());
  const [loading, setLoading] = useState(() => !getCachedFreeTrialStackConfig());

  useEffect(() => {
    let cancelled = false;
    const unsub = subscribeFreeTrialStackConfig((next) => {
      if (cancelled) return;
      applyLiveFreeTrialStackConfig(next);
      setConfig(next);
      setLoading(false);
    });

    loadFreeTrialStackConfig()
      .then((next) => {
        if (cancelled) return;
        applyLiveFreeTrialStackConfig(next);
        setConfig(next);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  return { config, loading };
}
