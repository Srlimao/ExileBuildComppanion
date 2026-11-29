import { cleanInlineMarkdown } from "./poe2_guide_markdown_helpers.mjs";

const EXPLICIT_ALIASES = {
  oghmavillage: ["G1_13_2"],
  mudborrow: ["G1_3"],
  buriedshrine: ["G2_4_3"],
  valleyoftitans: ["G2_6"],
  "act2:dreadnought": ["G2_11"],
  dreadnoughtvanguard: ["G2_12"],
  tempelofkopec: ["G3_12"],
  wakapanuisland: ["G4_3_1"],
  abandondendprison: ["G4_5_1"],
  abandondedprison: ["G4_5_1"],
  hallsoftehdead: ["G4_4_2"],
  stoneofserle: ["P1_2"],
};

const SUBZONE_ATTACHMENTS = {
  lightlesspassage: { areaIds: ["G2_5_1"], prefix: "Lightless Passage" },
  wellofsouls: { areaIds: ["G2_5_1"], prefix: "Well of Souls" },
};

export const TOWN_IDS_BY_ACT = {
  1: ["G1_town"],
  2: ["G2_town"],
  3: ["G3_town"],
  4: ["G4_town"],
  5: ["P1_Town", "P2_Town", "P3_Town"],
};

function normName(text) {
  return cleanInlineMarkdown(text)
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9]/g, "");
}

export function buildAreaIndex(areas) {
  const byNorm = new Map();
  for (const area of Object.values(areas)) {
    const key = normName(area.name);
    if (!byNorm.has(key)) byNorm.set(key, []);
    byNorm.get(key).push(area);
  }
  return byNorm;
}

export function resolveZoneTargets(rawName, currentAct, byNorm) {
  const cleaned = cleanInlineMarkdown(rawName);
  if (/^\d+(st|nd|rd|th)\s+Town\s+Visit$/i.test(cleaned)) {
    return { areaIds: TOWN_IDS_BY_ACT[currentAct] ?? [], prefix: "" };
  }
  const key = normName(cleaned);
  if (!key) return { areaIds: [], prefix: "" };

  if (SUBZONE_ATTACHMENTS[key]) {
    return SUBZONE_ATTACHMENTS[key];
  }
  const scopedKey = `act${currentAct}:${key}`;
  if (EXPLICIT_ALIASES[scopedKey]) {
    return { areaIds: EXPLICIT_ALIASES[scopedKey], prefix: "" };
  }
  if (EXPLICIT_ALIASES[key]) {
    return { areaIds: EXPLICIT_ALIASES[key], prefix: "" };
  }

  const candidates = byNorm.get(key) ?? [];
  if (candidates.length === 0) return { areaIds: [], prefix: "" };
  const actFiltered =
    currentAct <= 4
      ? candidates.filter((a) => a.act === currentAct)
      : candidates.filter((a) => a.act >= 5 && a.act <= 7);
  const chosen = actFiltered.length > 0 ? actFiltered : candidates;
  return { areaIds: chosen.map((a) => a.id), prefix: "" };
}
