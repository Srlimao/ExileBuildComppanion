export interface Poe2ZoneGuideTask {
  order: number;
  title: string;
  note?: string;
  optional: boolean;
}

export interface Poe2ZoneGuideLeagueReward {
  reward: string;
  priority?: string;
}

export interface Poe2ZoneGuideTownNpc {
  npc: string;
  role: string;
}

export interface Poe2ZoneGuideEntry {
  areaId: string;
  areaName: string;
  act: number;
  simpleRead?: string;
  layoutClues: string[];
  decisionSteps: string[];
  pointsOfInterest: string[];
  notes: string[];
  tasks: Poe2ZoneGuideTask[];
  townNpcs: Poe2ZoneGuideTownNpc[];
  leagueReward?: Poe2ZoneGuideLeagueReward;
}
