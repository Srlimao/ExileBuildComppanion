import type { CheckpointStepItem, HudSessionSnapshot } from "@exile-hud/core";
import { poe2GameAdapter } from "@exile-hud/game-data";
import { useState } from "react";
import { useHudI18n } from "../i18n/hud_i18n_provider.js";
import { localizeRouteStepTitle } from "../i18n/route_step_title_localizer.js";
import { localizeRouteSubNote } from "../i18n/route_subnote_localizer.js";
import { StepDetailLevelControl } from "../step_detail/step_detail_level_control.js";
import { useHudStepDetail } from "../step_detail/step_detail_provider.js";
import { selectChecklistWindow, type ChecklistWindowSelection } from "./checklist_window_selector.js";
import {
  Poe2PermanentBonusBadges,
  resolveChecklistCompleteLabel,
  resolveChecklistHeaderTitle,
} from "./poe2_permanent_bonus_badges.js";
import { Poe2ZoneGuideDetailCard } from "./poe2_zone_guide_detail_card.js";

export { selectChecklistWindow, type ChecklistWindowSelection };

interface ActiveChecklistWidgetProps {
  snapshot: HudSessionSnapshot;
  onToggleCheckpoint: (checkpointId: string) => void;
}

export function ActiveChecklistWidget({ snapshot, onToggleCheckpoint }: ActiveChecklistWidgetProps) {
  const { locale, msg, appMsg } = useHudI18n();
  const { detailLevel } = useHudStepDetail();
  const [showCompleted, setShowCompleted] = useState(false);
  const {
    currentActSteps,
    visibleSteps,
    doneCount,
    allActDone,
    earlierPendingCount,
    activeGroup,
    isHoldingForUnvisitedMandatory,
  } = selectChecklistWindow(snapshot);
  const visible = showCompleted ? currentActSteps : visibleSteps;
  const unvisitedMandatorySet = new Set<string>(activeGroup?.unvisitedMandatoryAreaIds ?? []);
  const shownUpcomingPreviewAreas = new Set<string>();

  return (
    <div className="flex flex-col h-full gap-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-hud-muted">
          {resolveChecklistHeaderTitle(snapshot, locale, msg, appMsg)}
        </h2>
        <div className="flex items-center gap-2 text-xs">
          <StepDetailLevelControl compact />
          {(doneCount > 0 || earlierPendingCount > 0) && (
            <button
              type="button"
              aria-pressed={showCompleted}
              data-testid="toggle-completed-steps"
              onClick={() => setShowCompleted((v) => !v)}
              className="px-2 py-1 rounded-lg text-hud-muted hover:text-hud-text hover:bg-hud-subtle transition-colors cursor-pointer"
            >
              {showCompleted
                ? msg.widgets.pendingOnly
                : earlierPendingCount > 0
                  ? msg.widgets.showAllEarlier(earlierPendingCount)
                  : msg.widgets.showAll}
            </button>
          )}
          <span className="font-mono text-hud-muted tabular-nums">
            {doneCount}/{currentActSteps.length}
          </span>
        </div>
      </div>

      {snapshot.gameId === "poe2" && <Poe2PermanentBonusBadges snapshot={snapshot} />}

      {!showCompleted && activeGroup && !allActDone && (
        <div
          data-testid="active-quest-group-bar"
          className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-hud-subtle/60 border border-hud-hairline text-[11px]"
        >
          <span className="font-medium text-hud-text/80 truncate">
            {msg.widgets.questGroupLabel(
              activeGroup.groupIndex + 1,
              activeGroup.totalGroups,
              locale === "pt-BR" ? activeGroup.titlePtBr : activeGroup.titleEn,
            )}
          </span>
          {isHoldingForUnvisitedMandatory && activeGroup.unvisitedMandatoryAreaIds.length > 0 && (
            <span
              data-testid="quest-group-blocked-badge"
              className="shrink-0 font-medium text-hud-warn"
            >
              {msg.widgets.groupBlockedByUnvisited(activeGroup.unvisitedMandatoryAreaIds.length)}
            </span>
          )}
        </div>
      )}

      <div className="space-y-1.5 overflow-y-auto pr-1">
        {snapshot.gameId === "poe2" && detailLevel !== "compact" && (
          <Poe2ZoneGuideDetailCard snapshot={snapshot} detailLevel={detailLevel} />
        )}

        <div className="divide-y divide-hud-hairline/60">
          {visible.map((cp: CheckpointStepItem) => {
            const isCurrentZone = cp.areaId === snapshot.currentAreaId;
            const isRequiredBlocker = Boolean(
              cp.isMandatoryGate &&
                !cp.completed &&
                unvisitedMandatorySet.has(cp.areaId) &&
                (!activeGroup || !cp.questGroupId || cp.questGroupId === activeGroup.groupId),
            );
            const showSubNotes =
              cp.subNotes.length > 0 &&
              !cp.completed &&
              (detailLevel === "detailed" ||
                (detailLevel === "standard" && (isCurrentZone || cp.category === "SKILL_BOOK")));

            let upcomingSimpleRead: string | undefined;
            if (
              snapshot.gameId === "poe2" &&
              detailLevel === "detailed" &&
              !cp.completed &&
              !isCurrentZone &&
              !shownUpcomingPreviewAreas.has(cp.areaId)
            ) {
              shownUpcomingPreviewAreas.add(cp.areaId);
              upcomingSimpleRead = poe2GameAdapter.getCampaignZoneGuide(cp.areaId, locale)?.simpleRead;
            }

            return (
              <button
                key={cp.id}
                type="button"
                aria-pressed={cp.completed}
                onClick={() => onToggleCheckpoint(cp.id)}
                className={`w-full text-left px-2 py-2 transition-colors hover:bg-hud-subtle flex items-baseline justify-between gap-3 cursor-pointer ${
                  cp.completed
                    ? "text-hud-dim line-through"
                    : isCurrentZone
                      ? "border-l-2 border-hud-accent pl-2.5"
                      : ""
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 transition-colors"
                    style={{
                      backgroundColor: cp.completed
                        ? "var(--hud-dim)"
                        : cp.softCompleted || (isHoldingForUnvisitedMandatory && isRequiredBlocker)
                          ? "var(--hud-warn)"
                          : isCurrentZone
                            ? "var(--hud-accent)"
                            : "var(--hud-muted)",
                      boxShadow: !cp.completed && isCurrentZone ? "0 0 8px var(--hud-accent-glow)" : "none",
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-sm leading-snug ${
                        cp.completed
                          ? "text-hud-dim"
                          : isCurrentZone
                            ? "text-hud-text font-semibold"
                            : "text-hud-text/80"
                      }`}
                    >
                      {localizeRouteStepTitle(cp.title, locale)}
                    </div>
                    <div className="text-xs text-hud-muted mt-0.5 truncate">{cp.areaName}</div>

                    {showSubNotes && (
                      <div className="mt-1 space-y-0.5 text-[11px] text-hud-muted/90">
                        {cp.subNotes.map((note, idx) => (
                          <div key={`${note}-${idx}`} className="leading-snug">
                            · {localizeRouteSubNote(note, locale)}
                          </div>
                        ))}
                      </div>
                    )}

                    {upcomingSimpleRead && (
                      <div className="mt-1 text-[11px] text-hud-accent/85 leading-snug line-clamp-2">
                        {upcomingSimpleRead}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 text-xs font-medium">
                  {isRequiredBlocker && (
                    <span data-testid="required-unvisited-badge" className="text-hud-warn">
                      {msg.widgets.requiredUnvisitedBadge}
                    </span>
                  )}
                  {cp.category === "SKILL_BOOK" && (
                    <span className="text-hud-quest">{msg.widgets.plusOneSkill}</span>
                  )}
                  {cp.category === "LAB_TRIAL" && (
                    <span className="text-hud-ok">{msg.widgets.trial}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {allActDone && !showCompleted && (
          <p className="text-sm text-hud-ok py-4 font-medium">
            {resolveChecklistCompleteLabel(snapshot, locale, msg, appMsg)}
          </p>
        )}
      </div>
    </div>
  );
}
