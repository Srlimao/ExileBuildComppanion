export type CampaignStepDetailLevel = "compact" | "standard" | "detailed";

export const CAMPAIGN_STEP_DETAIL_LEVELS: readonly CampaignStepDetailLevel[] = [
  "compact",
  "standard",
  "detailed",
];

export const DEFAULT_STEP_DETAIL_LEVEL: CampaignStepDetailLevel = "standard";
export const HUD_STEP_DETAIL_STORAGE_KEY = "exile_hud_step_detail_v1";
const STEP_DETAIL_CHANGE_EVENT = "exile-hud-step-detail-change";

const VALID_DETAIL_LEVELS = new Set<CampaignStepDetailLevel>(CAMPAIGN_STEP_DETAIL_LEVELS);

/** Parses serialized step detail preference with safe fallback to standard. */
export function parseSavedStepDetailLevel(raw: string | null): CampaignStepDetailLevel {
  if (!raw) return DEFAULT_STEP_DETAIL_LEVEL;
  const trimmed = raw.trim();
  if (VALID_DETAIL_LEVELS.has(trimmed as CampaignStepDetailLevel)) {
    return trimmed as CampaignStepDetailLevel;
  }
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (typeof parsed === "string" && VALID_DETAIL_LEVELS.has(parsed as CampaignStepDetailLevel)) {
      return parsed as CampaignStepDetailLevel;
    }
  } catch {
    // Fall back to default when stored value is malformed
  }
  return DEFAULT_STEP_DETAIL_LEVEL;
}

/** Loads the per-device campaign step detail level from localStorage safely. */
export function loadSavedStepDetailLevel(): CampaignStepDetailLevel {
  if (typeof window === "undefined") return DEFAULT_STEP_DETAIL_LEVEL;
  try {
    return parseSavedStepDetailLevel(window.localStorage.getItem(HUD_STEP_DETAIL_STORAGE_KEY));
  } catch {
    return DEFAULT_STEP_DETAIL_LEVEL;
  }
}

/** Persists the step detail preference and notifies listeners across windows. */
export function saveStepDetailLevel(level: CampaignStepDetailLevel): void {
  const normalized = VALID_DETAIL_LEVELS.has(level) ? level : DEFAULT_STEP_DETAIL_LEVEL;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HUD_STEP_DETAIL_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage quota or sandbox errors
  }
  window.dispatchEvent(
    new CustomEvent<CampaignStepDetailLevel>(STEP_DETAIL_CHANGE_EVENT, { detail: normalized }),
  );
}

/** Subscribes to step detail level updates across same-window and cross-window storage events. */
export function subscribeStepDetailLevelChanges(
  listener: (level: CampaignStepDetailLevel) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;

  const onStorage = (ev: StorageEvent) => {
    if (ev.key !== HUD_STEP_DETAIL_STORAGE_KEY) return;
    listener(parseSavedStepDetailLevel(ev.newValue));
  };

  const onCustom = (ev: Event) => {
    const detail = (ev as CustomEvent<CampaignStepDetailLevel>).detail;
    if (detail && VALID_DETAIL_LEVELS.has(detail)) {
      listener(detail);
    }
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener(STEP_DETAIL_CHANGE_EVENT, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STEP_DETAIL_CHANGE_EVENT, onCustom);
  };
}
