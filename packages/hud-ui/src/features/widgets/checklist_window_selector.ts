import {
  evaluateActiveActQuestGroups,
  type CheckpointStepItem,
  type HudSessionSnapshot,
  type QuestGroupProgressSummary,
} from "@exile-hud/core";

export interface ChecklistWindowSelection {
  currentActSteps: CheckpointStepItem[];
  visibleSteps: CheckpointStepItem[];
  doneCount: number;
  allActDone: boolean;
  earlierPendingCount: number;
  anchorIdx: number;
  activeGroup: QuestGroupProgressSummary | null;
  isHoldingForUnvisitedMandatory: boolean;
  missingMandatoryAreaIds: string[];
}

function arePrereqsCleared(cp: CheckpointStepItem, cleared: ReadonlySet<string>): boolean {
  const prereqs = cp.prerequisiteAreaIds;
  if (!prereqs || prereqs.length === 0) return true;
  return prereqs.every((areaId) => cleared.has(areaId));
}

/**
 * Selects the 7-step rolling window constrained to the earliest unsatisfied Mandatory Quest
 * Group so the HUD never jumps past unvisited mandatory maps into the next story phase.
 */
export function selectChecklistWindow(snapshot: HudSessionSnapshot): ChecklistWindowSelection {
  const currentActSteps = snapshot.checkpoints.filter(
    (cp) => cp.sectionAct === snapshot.currentAct || cp.areaId === snapshot.currentAreaId,
  );
  const doneCount = currentActSteps.filter((c) => c.completed).length;
  const firstActPendingIdx = currentActSteps.findIndex((cp) => !cp.completed);
  const allActDone = currentActSteps.length > 0 && firstActPendingIdx === -1;
  const groupEval = evaluateActiveActQuestGroups(snapshot);
  const activeGroup = groupEval.activeGroup;

  if (currentActSteps.length === 0 || allActDone || !activeGroup || activeGroup.checkpoints.length === 0) {
    return {
      currentActSteps,
      visibleSteps: [],
      doneCount,
      allActDone,
      earlierPendingCount: 0,
      anchorIdx: -1,
      activeGroup: allActDone ? null : activeGroup,
      isHoldingForUnvisitedMandatory: false,
      missingMandatoryAreaIds: activeGroup?.missingMandatoryAreaIds ?? [],
    };
  }

  const groupSteps = activeGroup.checkpoints;
  const cleared = new Set<string>(snapshot.clearedAreaIds ?? []);
  const visited = new Set<string>(snapshot.visitedAreaIds ?? []);
  if (snapshot.currentAreaId && !/hideout/i.test(snapshot.currentAreaId)) {
    visited.add(snapshot.currentAreaId);
  }
  const missingSet = new Set<string>(activeGroup.missingMandatoryAreaIds);
  const findPending = (predicate: (cp: CheckpointStepItem, idx: number) => boolean): number =>
    groupSteps.findIndex((cp, idx) => !cp.completed && predicate(cp, idx));

  let afterCombatIdx = -1;
  if (!groupEval.isHoldingForUnvisitedMandatory && snapshot.lastCombatZoneId) {
    afterCombatIdx = findPending(
      (cp) => cp.areaId === snapshot.lastCombatZoneId && arePrereqsCleared(cp, cleared),
    );
    if (afterCombatIdx === -1) {
      let lastCombatIdx = -1;
      for (let i = groupSteps.length - 1; i >= 0; i -= 1) {
        if (groupSteps[i]!.areaId === snapshot.lastCombatZoneId) {
          lastCombatIdx = i;
          break;
        }
      }
      if (lastCombatIdx !== -1) {
        afterCombatIdx = findPending(
          (cp, idx) => idx > lastCombatIdx && !cp.isOptionalDetour && arePrereqsCleared(cp, cleared),
        );
      }
    }
  }

  const firstGroupPendingIdx = groupSteps.findIndex((cp) => !cp.completed);
  const candidates = [
    findPending(
      (cp) =>
        cp.areaId === snapshot.currentAreaId &&
        cp.stepKind === "quest_turn_in" &&
        arePrereqsCleared(cp, cleared),
    ),
    findPending(
      (cp) =>
        cp.areaId === snapshot.currentAreaId &&
        cp.stepKind !== "quest_turn_in" &&
        cp.stepKind !== "travel_lead_in" &&
        arePrereqsCleared(cp, cleared),
    ),
    findPending(
      (cp) =>
        cp.areaId === snapshot.currentAreaId &&
        cp.stepKind !== "quest_turn_in" &&
        cp.stepKind !== "travel_lead_in",
    ),
    afterCombatIdx,
    findPending((cp) => Boolean(cp.isMandatoryGate) && missingSet.has(cp.areaId) && !visited.has(cp.areaId)),
    findPending((cp) => Boolean(cp.isMandatoryGate) && missingSet.has(cp.areaId)),
    findPending((cp) => !cp.isOptionalDetour && arePrereqsCleared(cp, cleared)),
    firstGroupPendingIdx !== -1 ? firstGroupPendingIdx : 0,
  ];
  const anchorIdx = candidates.find((idx) => idx !== -1) ?? 0;
  const startIdx = Math.max(0, anchorIdx - 1);
  const visibleSteps = groupSteps.slice(startIdx, startIdx + 7);
  const firstVisibleActIdx = visibleSteps[0]
    ? currentActSteps.findIndex((cp) => cp.id === visibleSteps[0]!.id)
    : 0;
  const earlierPendingCount =
    firstVisibleActIdx > 0
      ? currentActSteps.slice(0, firstVisibleActIdx).filter((cp) => !cp.completed).length
      : 0;

  return {
    currentActSteps,
    visibleSteps,
    doneCount,
    allActDone,
    earlierPendingCount,
    anchorIdx,
    activeGroup,
    isHoldingForUnvisitedMandatory: groupEval.isHoldingForUnvisitedMandatory,
    missingMandatoryAreaIds: activeGroup.missingMandatoryAreaIds,
  };
}
