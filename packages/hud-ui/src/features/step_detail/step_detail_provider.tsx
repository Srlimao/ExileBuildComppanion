import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DEFAULT_STEP_DETAIL_LEVEL,
  loadSavedStepDetailLevel,
  saveStepDetailLevel,
  subscribeStepDetailLevelChanges,
  type CampaignStepDetailLevel,
} from "./step_detail_storage_and_types.js";

interface HudStepDetailContextValue {
  detailLevel: CampaignStepDetailLevel;
  setDetailLevel: (level: CampaignStepDetailLevel) => void;
  resetDetailLevel: () => void;
}

const DEFAULT_CONTEXT_VALUE: HudStepDetailContextValue = {
  detailLevel: DEFAULT_STEP_DETAIL_LEVEL,
  setDetailLevel: () => undefined,
  resetDetailLevel: () => undefined,
};

const HudStepDetailContext = createContext<HudStepDetailContextValue>(DEFAULT_CONTEXT_VALUE);

/** Provides reactive per-device campaign step detail preference synced across windows. */
export function HudStepDetailProvider({ children }: { children: ReactNode }) {
  const [detailLevel, setDetailLevelState] = useState<CampaignStepDetailLevel>(() =>
    loadSavedStepDetailLevel(),
  );

  useEffect(() => {
    return subscribeStepDetailLevelChanges((next) => setDetailLevelState(next));
  }, []);

  const setDetailLevel = useCallback((next: CampaignStepDetailLevel) => {
    saveStepDetailLevel(next);
    setDetailLevelState(next);
  }, []);

  const resetDetailLevel = useCallback(() => {
    saveStepDetailLevel(DEFAULT_STEP_DETAIL_LEVEL);
    setDetailLevelState(DEFAULT_STEP_DETAIL_LEVEL);
  }, []);

  const value = useMemo<HudStepDetailContextValue>(
    () => ({ detailLevel, setDetailLevel, resetDetailLevel }),
    [detailLevel, setDetailLevel, resetDetailLevel],
  );

  return <HudStepDetailContext.Provider value={value}>{children}</HudStepDetailContext.Provider>;
}

/** Reads the active 3-level campaign step detail setting and mutators. */
export function useHudStepDetail(): HudStepDetailContextValue {
  return useContext(HudStepDetailContext);
}
