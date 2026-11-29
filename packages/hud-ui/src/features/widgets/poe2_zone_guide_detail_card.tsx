import type { HudSessionSnapshot } from "@exile-hud/core";
import { poe2GameAdapter } from "@exile-hud/game-data";
import { AlertTriangle, Compass, GitBranch, Info, MapPin, Sparkles, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useHudI18n } from "../i18n/hud_i18n_provider.js";
import { STEP_DETAIL_MESSAGES } from "../step_detail/step_detail_messages.js";
import type { CampaignStepDetailLevel } from "../step_detail/step_detail_storage_and_types.js";

interface Poe2ZoneGuideDetailCardProps {
  snapshot: HudSessionSnapshot;
  detailLevel: CampaignStepDetailLevel;
  showBossTip?: boolean;
}

/** Renders compiled PoE 2 zone layout reads, objectives, flowcharts, and POIs by detail tier. */
export function Poe2ZoneGuideDetailCard({
  snapshot,
  detailLevel,
  showBossTip = true,
}: Poe2ZoneGuideDetailCardProps) {
  const { locale, appMsg } = useHudI18n();
  const detailMsg = STEP_DETAIL_MESSAGES[locale];
  const [expandClues, setExpandClues] = useState(false);
  const [expandDecisions, setExpandDecisions] = useState(false);

  useEffect(() => {
    setExpandClues(false);
    setExpandDecisions(false);
  }, [snapshot.currentAreaId, detailLevel]);

  if (detailLevel === "compact") return null;

  const guide = poe2GameAdapter.getCampaignZoneGuide(snapshot.currentAreaId, locale);
  const landmark = poe2GameAdapter.getZoneLandmarkHints(snapshot.currentAreaId);
  if (!guide && !landmark) return null;

  const landmarks = landmark ? (locale === "pt-BR" ? landmark.landmarksPtBr : landmark.landmarksEn) : [];
  const bossTip = showBossTip && landmark ? (locale === "pt-BR" ? landmark.bossTipPtBr : landmark.bossTipEn) : undefined;
  const simpleRead = guide?.simpleRead ?? landmarks[0];
  const tasks = guide?.tasks ?? [];
  const visibleTasks = detailLevel === "detailed" ? tasks : tasks.filter((t) => !t.optional).slice(0, 4);
  const clues = guide?.layoutClues ?? [];
  const shownClues = expandClues ? clues : clues.slice(0, 4);
  const decisions = guide?.decisionSteps ?? [];
  const shownDecisions = expandDecisions ? decisions : decisions.slice(0, 3);
  const pois = guide?.pointsOfInterest ?? [];
  const notes = guide?.notes ?? [];
  const townNpcs = guide?.townNpcs ?? [];
  const leagueReward = guide?.leagueReward;

  const hasContent =
    Boolean(simpleRead) ||
    visibleTasks.length > 0 ||
    Boolean(bossTip) ||
    (detailLevel === "detailed" &&
      (clues.length > 0 || decisions.length > 0 || pois.length > 0 || notes.length > 0 || townNpcs.length > 0 || Boolean(leagueReward)));
  if (!hasContent) return null;

  return (
    <div
      data-testid="poe2-zone-guide-card"
      className="rounded-lg bg-hud-subtle/60 border border-hud-hairline px-2.5 py-2 space-y-2 text-xs"
    >
      {simpleRead && (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-hud-accent">
            <Compass className="h-3 w-3 shrink-0" />
            <span>{detailMsg.zoneReadLabel}</span>
            <span className="text-hud-muted font-normal normal-case tracking-normal truncate">
              · {snapshot.currentAreaName}
            </span>
          </div>
          <p className="text-hud-text/90 leading-snug">{simpleRead}</p>
        </div>
      )}

      {visibleTasks.length > 0 && (
        <div className="space-y-1 pt-1.5 border-t border-hud-hairline/70">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-hud-muted">
            {detailMsg.zoneTasksLabel}
          </div>
          <ul className="space-y-1">
            {visibleTasks.map((task) => (
              <li key={`${task.order}-${task.title}`} className="flex items-start gap-1.5 leading-snug">
                <span className="font-mono text-[10px] text-hud-muted mt-0.5 shrink-0">#{task.order}</span>
                <div className="min-w-0 flex-1">
                  <span className={task.optional ? "text-hud-text/75" : "text-hud-text font-medium"}>
                    {task.title}
                  </span>
                  {task.optional && (
                    <span className="ml-1.5 px-1 py-0.2 rounded bg-hud-bg border border-hud-hairline text-[9px] font-semibold uppercase text-hud-muted">
                      {detailMsg.optionalBadge}
                    </span>
                  )}
                  {task.note && (
                    <span className="block text-[11px] text-hud-muted">{task.note}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detailLevel === "detailed" && clues.length > 0 && (
        <div className="space-y-1 pt-1.5 border-t border-hud-hairline/70">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-hud-muted">
              {detailMsg.layoutCluesLabel}
            </span>
            {clues.length > 4 && (
              <button
                type="button"
                onClick={() => setExpandClues((v) => !v)}
                className="text-[10px] text-hud-accent hover:underline cursor-pointer"
              >
                {expandClues ? detailMsg.showLess : detailMsg.showMore(clues.length - 4)}
              </button>
            )}
          </div>
          <ul className="space-y-1 text-hud-text/85">
            {shownClues.map((clue, idx) => (
              <li key={idx} className="flex items-start gap-1.5 leading-snug">
                <span className="text-hud-accent font-bold shrink-0">·</span>
                <span>{clue}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detailLevel === "detailed" && decisions.length > 0 && (
        <div className="space-y-1 pt-1.5 border-t border-hud-hairline/70">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-hud-muted">
              <GitBranch className="h-3 w-3 shrink-0" />
              <span>{detailMsg.decisionPathLabel}</span>
            </span>
            {decisions.length > 3 && (
              <button
                type="button"
                onClick={() => setExpandDecisions((v) => !v)}
                className="text-[10px] text-hud-accent hover:underline cursor-pointer"
              >
                {expandDecisions ? detailMsg.showLess : detailMsg.showMore(decisions.length - 3)}
              </button>
            )}
          </div>
          <ul className="space-y-1 text-[11px] text-hud-text/85">
            {shownDecisions.map((step, idx) => (
              <li key={idx} className="flex items-start gap-1.5 leading-snug">
                <span className="text-hud-quest font-mono shrink-0">→</span>
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detailLevel === "detailed" && (pois.length > 0 || leagueReward) && (
        <div className="space-y-1 pt-1.5 border-t border-hud-hairline/70">
          {pois.length > 0 && (
            <>
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-hud-muted">
                <MapPin className="h-3 w-3 shrink-0" />
                <span>{detailMsg.pointsOfInterestLabel}</span>
              </div>
              <ul className="space-y-0.5 text-[11px] text-hud-text/85">
                {pois.map((poi, idx) => (
                  <li key={idx} className="leading-snug">
                    · {poi}
                  </li>
                ))}
              </ul>
            </>
          )}
          {leagueReward && (
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-hud-bg border border-hud-hairline text-[11px] text-hud-quest">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span>
                {detailMsg.leagueRewardLabel}: {leagueReward.reward}
                {leagueReward.priority ? ` (${leagueReward.priority})` : ""}
              </span>
            </div>
          )}
        </div>
      )}

      {detailLevel === "detailed" && townNpcs.length > 0 && (
        <div className="space-y-1 pt-1.5 border-t border-hud-hairline/70">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-hud-muted">
            <Users className="h-3 w-3 shrink-0" />
            <span>{detailMsg.townNpcsLabel}</span>
          </div>
          <ul className="space-y-0.5 text-[11px] text-hud-text/85">
            {townNpcs.map((item) => (
              <li key={item.npc} className="leading-snug">
                <span className="font-semibold text-hud-text">{item.npc}:</span> {item.role}
              </li>
            ))}
          </ul>
        </div>
      )}

      {detailLevel === "detailed" && notes.length > 0 && (
        <div className="rounded-md border border-hud-hairline bg-hud-bg/70 px-2 py-1.5 space-y-0.5 text-[11px] text-hud-text/85">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-hud-muted">
            <Info className="h-3 w-3 shrink-0" />
            <span>{detailMsg.authorNoteLabel}</span>
          </div>
          {notes.map((n, idx) => (
            <p key={idx} className="leading-snug">
              {n}
            </p>
          ))}
        </div>
      )}

      {bossTip && (
        <div className="rounded-md border border-hud-warn/45 bg-hud-warn/10 px-2 py-1.5 text-[11px] text-hud-warn space-y-0.5">
          <div className="font-semibold uppercase tracking-wider text-[10px] inline-flex items-center gap-1">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span>{appMsg.poe2.bossTipLabel}</span>
          </div>
          <p className="text-hud-text leading-snug">{bossTip}</p>
        </div>
      )}
    </div>
  );
}
