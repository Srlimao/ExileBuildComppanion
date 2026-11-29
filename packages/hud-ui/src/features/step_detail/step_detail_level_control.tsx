import { ListTree } from "lucide-react";
import { useHudI18n } from "../i18n/hud_i18n_provider.js";
import { STEP_DETAIL_MESSAGES } from "./step_detail_messages.js";
import { useHudStepDetail } from "./step_detail_provider.js";
import { CAMPAIGN_STEP_DETAIL_LEVELS } from "./step_detail_storage_and_types.js";

/** 3-level segmented selector for campaign step detail (Compact / Standard / Detailed). */
export function StepDetailLevelControl({ compact = false }: { compact?: boolean }) {
  const { locale } = useHudI18n();
  const { detailLevel, setDetailLevel } = useHudStepDetail();
  const detailMsg = STEP_DETAIL_MESSAGES[locale];

  if (compact) {
    return (
      <div
        role="group"
        aria-label={detailMsg.sectionLabel}
        className="inline-flex items-center p-0.5 rounded-lg bg-hud-bg border border-hud-hairline"
      >
        {CAMPAIGN_STEP_DETAIL_LEVELS.map((level) => {
          const active = detailLevel === level;
          const entry = detailMsg.levels[level];
          return (
            <button
              key={level}
              type="button"
              aria-pressed={active}
              data-testid={`checklist-detail-${level}`}
              title={`${entry.label} — ${entry.description}`}
              onClick={() => setDetailLevel(level)}
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-hud-accent text-hud-accent-fg shadow-sm"
                  : "text-hud-muted hover:text-hud-text"
              }`}
            >
              {entry.shortLabel}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-hud-muted">
        <ListTree className="h-3.5 w-3.5" />
        <span>{detailMsg.sectionLabel}</span>
      </div>
      <div
        role="group"
        aria-label={detailMsg.sectionLabel}
        className="grid grid-cols-3 gap-1 border-b border-hud-hairline pb-2"
      >
        {CAMPAIGN_STEP_DETAIL_LEVELS.map((level) => {
          const active = detailLevel === level;
          const entry = detailMsg.levels[level];
          return (
            <button
              key={level}
              type="button"
              aria-pressed={active}
              data-testid={`hud-step-detail-${level}`}
              title={entry.description}
              onClick={() => setDetailLevel(level)}
              className={`py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                active
                  ? "bg-hud-accent text-hud-accent-fg font-semibold"
                  : "text-hud-muted hover:text-hud-text hover:bg-hud-subtle"
              }`}
            >
              {entry.label}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-hud-muted leading-snug">{detailMsg.levels[detailLevel].description}</p>
    </div>
  );
}
