import type { HudSessionSnapshot } from "@exile-hud/core";
import { getGameAdapter } from "@exile-hud/game-data";
import { useHudI18n } from "../i18n/hud_i18n_provider.js";
import { formatRunTimerClock, useLiveRunElapsedMs } from "./run_timer_clock_tracker.js";

/** Computes a 3-stage rolling act window centered on `currentAct`, clamped to `[1, totalStages]`. */
export function computeRollingActSplitsWindow(currentAct: number, totalStages: number): number[] {
  const safeTotal = Math.max(1, totalStages);
  const windowSize = Math.min(3, safeTotal);
  const maxStart = Math.max(1, safeTotal - windowSize + 1);
  const start = Math.min(maxStart, Math.max(1, currentAct - 1));
  return Array.from({ length: windowSize }, (_, idx) => start + idx);
}

export function RunTimerWidget({ snapshot }: { snapshot: HudSessionSnapshot }) {
  const { locale, msg } = useHudI18n();
  const adapter = getGameAdapter(snapshot.gameId);
  const displayMs = useLiveRunElapsedMs(snapshot);
  const isLive = snapshot.runTimerRunning && snapshot.poeRunning;
  const completedCount = snapshot.checkpoints.filter((c) => c.completed).length;
  const rollingActs = computeRollingActSplitsWindow(snapshot.currentAct, adapter.getCampaignStageCount());

  return (
    <div className="flex flex-col h-full justify-between gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-hud-muted">
          {msg.widgets.runTimer}
        </h2>
        <span className={`text-xs font-mono ${isLive ? "text-hud-ok" : "text-hud-muted"}`}>
          {isLive ? msg.widgets.live : msg.widgets.paused}
        </span>
      </div>

      <div>
        <div className="text-3xl sm:text-4xl font-mono tabular-nums font-bold text-hud-text tracking-tight">
          {formatRunTimerClock(displayMs)}
        </div>
        <div className="text-xs text-hud-muted mt-1">
          {adapter.getActDisplayLabel(snapshot.currentAct, locale)} · {msg.widgets.checkpointsLabel} {completedCount}/
          {snapshot.checkpoints.length}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-hud-hairline">
        {rollingActs.map((act) => {
          const isCurrent = act === snapshot.currentAct;
          return (
            <div key={act}>
              <div className={`text-[11px] ${isCurrent ? "text-hud-accent font-semibold" : "text-hud-muted"}`}>
                {adapter.getActDisplayLabel(act, locale)}
              </div>
              <div className="text-xs font-mono tabular-nums text-hud-text">
                {snapshot.actSplitsMs[`act_${act}`] ? formatRunTimerClock(snapshot.actSplitsMs[`act_${act}`]!) : "--:--"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
