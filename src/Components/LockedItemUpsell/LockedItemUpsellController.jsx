import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { LOCKED_ITEM_UPSELL_EVENT } from "../../utils/lockedItemUpsell";
import LockedItemTrialUpsell from "./LockedItemTrialUpsell";
import LockedItemArchitectUpsell from "./LockedItemArchitectUpsell";

export default function LockedItemUpsellController() {
  const [kind, setKind] = useState(null);
  const location = useLocation();

  useEffect(() => {
    const onOpen = (e) => {
      const next = e.detail?.kind;
      if (next === "trial" || next === "architect") setKind(next);
    };
    window.addEventListener(LOCKED_ITEM_UPSELL_EVENT, onOpen);
    return () => window.removeEventListener(LOCKED_ITEM_UPSELL_EVENT, onOpen);
  }, []);

  // Any route change dismisses the upsell (CTA navigate, back, etc.)
  useEffect(() => {
    setKind(null);
  }, [location.pathname, location.search]);

  const close = useCallback(() => setKind(null), []);

  return (
    <>
      <LockedItemTrialUpsell open={kind === "trial"} onClose={close} />
      <LockedItemArchitectUpsell open={kind === "architect"} onClose={close} />
    </>
  );
}
