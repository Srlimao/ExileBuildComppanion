import type { HudLocale } from "../i18n/locale_storage_and_types.js";
import type { CampaignStepDetailLevel } from "./step_detail_storage_and_types.js";

export interface StepDetailMessages {
  sectionLabel: string;
  levels: Record<CampaignStepDetailLevel, { label: string; shortLabel: string; description: string }>;
  zoneReadLabel: string;
  layoutCluesLabel: string;
  decisionPathLabel: string;
  zoneTasksLabel: string;
  optionalBadge: string;
  pointsOfInterestLabel: string;
  leagueRewardLabel: string;
  authorNoteLabel: string;
  townNpcsLabel: string;
  showMore: (count: number) => string;
  showLess: string;
}

const PT_BR_STEP_DETAIL: StepDetailMessages = {
  sectionLabel: "Detalhe dos Passos",
  levels: {
    compact: {
      label: "Compacto",
      shortLabel: "Comp",
      description: "Apenas passos da rota, transição e emblemas principais (estilo racer).",
    },
    standard: {
      label: "Padrão",
      shortLabel: "Padrão",
      description: "Passos com leitura simples da zona, tarefas principais e dicas de chefe.",
    },
    detailed: {
      label: "Detalhado",
      shortLabel: "Detal.",
      description: "Guia completo da zona: pistas de layout, fluxograma, opcionais, PoIs e notas.",
    },
  },
  zoneReadLabel: "Leitura Rápida",
  layoutCluesLabel: "Regras de Layout",
  decisionPathLabel: "Fluxo de Decisão",
  zoneTasksLabel: "Objetivos na Zona",
  optionalBadge: "Opcional",
  pointsOfInterestLabel: "Pontos de Interesse",
  leagueRewardLabel: "Mecânica de Liga",
  authorNoteLabel: "Nota do Guia",
  townNpcsLabel: "NPCs da Cidade",
  showMore: (count) => `+${count} mais`,
  showLess: "Recolher",
};

const EN_STEP_DETAIL: StepDetailMessages = {
  sectionLabel: "Step Detail",
  levels: {
    compact: {
      label: "Compact",
      shortLabel: "Min",
      description: "Racer view: route steps, zone transitions, and bonus badges only.",
    },
    standard: {
      label: "Standard",
      shortLabel: "Std",
      description: "Steps plus Simple Read, main zone objectives, and boss tips.",
    },
    detailed: {
      label: "Detailed",
      shortLabel: "Full",
      description: "Full zone guide: layout rules, decision tree, optional tasks, POIs & notes.",
    },
  },
  zoneReadLabel: "Simple Read",
  layoutCluesLabel: "Layout Clues",
  decisionPathLabel: "Decision Path",
  zoneTasksLabel: "Zone Objectives",
  optionalBadge: "Optional",
  pointsOfInterestLabel: "Points of Interest",
  leagueRewardLabel: "League Mechanic",
  authorNoteLabel: "Guide Note",
  townNpcsLabel: "Town NPCs",
  showMore: (count) => `+${count} more`,
  showLess: "Show less",
};

export const STEP_DETAIL_MESSAGES: Record<HudLocale, StepDetailMessages> = {
  "pt-BR": PT_BR_STEP_DETAIL,
  en: EN_STEP_DETAIL,
};
