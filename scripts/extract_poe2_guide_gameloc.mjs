import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const DEFAULT_IN_GUIDES_PATH = path.join(ROOT, "packages", "game-data", "data", "poe2", "campaign_zone_guides.json");
const DEFAULT_OUT_GAMELOC_PATH = path.join(ROOT, "localization", "poe2_campaign_guide_en.json");
const GUIDE_TONE = "concise gaming guide, Path of Exile 2 terminology";

const pad2 = (n) => String(n).padStart(2, "0");
const pad3 = (n) => String(n).padStart(3, "0");
const slugNpc = (name) => name.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "Npc";
const stageLabel = (act) => (act <= 4 ? `Act ${act}` : `Interlude ${act - 4}`);
const stageNamespace = (act) => (act <= 4 ? `PoE2.Act${act}` : `PoE2.Interlude${act - 4}`);

function contentSignature(entry) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        simpleRead: entry.simpleRead ?? null,
        layoutClues: entry.layoutClues ?? [],
        decisionSteps: entry.decisionSteps ?? [],
        pointsOfInterest: entry.pointsOfInterest ?? [],
        notes: entry.notes ?? [],
        tasks: entry.tasks ?? [],
        leagueReward: entry.leagueReward ?? null,
        townNpcs: entry.townNpcs ?? [],
      }),
    )
    .digest("hex");
}

function allocateId(baseId, seenIds) {
  if (!seenIds.has(baseId)) {
    seenIds.add(baseId);
    return baseId;
  }
  let suffix = 2;
  while (seenIds.has(`${baseId}.${suffix}`)) suffix += 1;
  const next = `${baseId}.${suffix}`;
  seenIds.add(next);
  return next;
}

function buildZoneGroups(guides) {
  const groupsBySig = new Map();
  for (const areaId of Object.keys(guides).sort()) {
    const entry = guides[areaId];
    const sig = contentSignature(entry);
    if (!groupsBySig.has(sig)) {
      groupsBySig.set(sig, { canonical: entry, mirrorAreaIds: [] });
    } else {
      groupsBySig.get(sig).mirrorAreaIds.push(areaId);
    }
  }
  return [...groupsBySig.values()].sort(
    (a, b) => a.canonical.act - b.canonical.act || a.canonical.areaId.localeCompare(b.canonical.areaId),
  );
}

function collectNpcTownTargets(groups) {
  const firstByNpcRole = new Map();
  const skipNpcKey = new Set();
  for (const { canonical } of groups) {
    for (const npcEntry of canonical.townNpcs ?? []) {
      const key = `${npcEntry.npc}\0${npcEntry.role}`;
      if (!firstByNpcRole.has(key)) {
        firstByNpcRole.set(key, { extraTownIds: [] });
      } else {
        firstByNpcRole.get(key).extraTownIds.push(canonical.areaId);
        skipNpcKey.add(`${canonical.areaId}\0${key}`);
      }
    }
  }
  return { firstByNpcRole, skipNpcKey };
}

function makeUnit(params) {
  const unit = {
    id: params.id,
    text: params.text,
    context: params.context,
    category: params.category,
    tone: GUIDE_TONE,
    ...(params.maxLength ? { maxLength: params.maxLength } : {}),
    status: "untranslated",
    tags: params.tags,
    areaId: params.areaId,
    ...(params.mirrorAreaIds?.length ? { mirrorAreaIds: params.mirrorAreaIds } : {}),
    field: params.field,
  };
  if (params.index !== undefined) unit.index = params.index;
  if (params.taskOrder !== undefined) unit.taskOrder = params.taskOrder;
  if (params.npcName !== undefined) unit.npcName = params.npcName;
  return unit;
}

const ARRAY_FIELD_SPECS = [
  {
    field: "layoutClues",
    idSeg: "LayoutClue",
    category: "Tutorial",
    tag: "layout-clue",
    describe: (zoneLabel, idx) =>
      `${zoneLabel}: Procedural zone layout reading clue #${idx + 1}. Keep PoE 2 landmark/POI names accurate.`,
  },
  {
    field: "decisionSteps",
    idSeg: "DecisionStep",
    category: "Tutorial",
    tag: "decision-step",
    describe: (zoneLabel, idx) =>
      `${zoneLabel}: Linearized decision-tree navigation step #${idx + 1}. Preserve '->' arrow notation and PoE 2 zone/NPC proper nouns.`,
  },
  {
    field: "pointsOfInterest",
    idSeg: "POI",
    category: "Quest",
    tag: "poi",
    describe: (zoneLabel, idx) => `${zoneLabel}: Zone Point of Interest & reward description #${idx + 1}.`,
  },
  {
    field: "notes",
    idSeg: "Note",
    category: "Tutorial",
    tag: "note",
    describe: (zoneLabel, idx) => `${zoneLabel}: Guide author warning/note #${idx + 1}.`,
  },
];

export function extractPoe2GuideGameloc(opts = {}) {
  const inPath = path.resolve(ROOT, opts.inPath ?? DEFAULT_IN_GUIDES_PATH);
  const outPath = path.resolve(ROOT, opts.outPath ?? DEFAULT_OUT_GAMELOC_PATH);
  const guides = JSON.parse(fs.readFileSync(inPath, "utf8"));
  const groups = buildZoneGroups(guides);
  const { firstByNpcRole, skipNpcKey } = collectNpcTownTargets(groups);
  const seenIds = new Set();
  const units = [];
  const fieldCounts = {};

  const pushUnit = (unit) => {
    units.push(unit);
    fieldCounts[unit.field] = (fieldCounts[unit.field] ?? 0) + 1;
  };

  for (const { canonical: g, mirrorAreaIds } of groups) {
    const ns = `${stageNamespace(g.act)}.${g.areaId}`;
    const baseTags = ["poe2", `act-${g.act}`, g.areaId.toLowerCase()];
    const zoneLabel = `${stageLabel(g.act)} — ${g.areaName} (${g.areaId})`;

    if (g.simpleRead) {
      pushUnit(makeUnit({
        id: allocateId(`${ns}.SimpleRead`, seenIds),
        text: g.simpleRead,
        context: `${zoneLabel}: HUD Simple Read summary tip for navigating the zone.`,
        category: "Tutorial",
        tags: [...baseTags, "simple-read"],
        areaId: g.areaId,
        mirrorAreaIds,
        field: "simpleRead",
      }));
    }

    for (const spec of ARRAY_FIELD_SPECS) {
      (g[spec.field] ?? []).forEach((text, idx) => {
        pushUnit(makeUnit({
          id: allocateId(`${ns}.${spec.idSeg}.${pad2(idx + 1)}`, seenIds),
          text,
          context: spec.describe(zoneLabel, idx),
          category: spec.category,
          tags: [...baseTags, spec.tag],
          areaId: g.areaId,
          mirrorAreaIds,
          field: spec.field,
          index: idx,
        }));
      });
    }

    (g.tasks ?? []).forEach((task, idx) => {
      const taskTags = task.optional ? [...baseTags, "task", "optional"] : [...baseTags, "task"];
      const optLabel = task.optional ? "Optional" : "Required";
      pushUnit(makeUnit({
        id: allocateId(`${ns}.Task.${pad3(task.order)}.Title`, seenIds),
        text: task.title,
        context: `${zoneLabel}: ${optLabel} progression step #${task.order} displayed in HUD checklist. Max 140 chars.`,
        category: "Quest",
        maxLength: 140,
        tags: taskTags,
        areaId: g.areaId,
        mirrorAreaIds,
        field: "taskTitle",
        index: idx,
        taskOrder: task.order,
      }));
      if (task.note) {
        pushUnit(makeUnit({
          id: allocateId(`${ns}.Task.${pad3(task.order)}.Note`, seenIds),
          text: task.note,
          context: `${zoneLabel}: Reward/tactical note for ${optLabel.toLowerCase()} progression step #${task.order} ("${task.title}").`,
          category: "Quest",
          tags: taskTags,
          areaId: g.areaId,
          mirrorAreaIds,
          field: "taskNote",
          index: idx,
          taskOrder: task.order,
        }));
      }
    });

    if (g.leagueReward?.reward) {
      pushUnit(makeUnit({
        id: allocateId(`${ns}.LeagueReward.Reward`, seenIds),
        text: g.leagueReward.reward,
        context: `${zoneLabel}: Guaranteed in-zone League Mechanic reward item/orb name. Max 60 chars.`,
        category: "Item",
        maxLength: 60,
        tags: [...baseTags, "league-reward"],
        areaId: g.areaId,
        mirrorAreaIds,
        field: "leagueReward",
      }));
      if (g.leagueReward.priority) {
        pushUnit(makeUnit({
          id: allocateId(`${ns}.LeagueReward.Priority`, seenIds),
          text: g.leagueReward.priority,
          context: `${zoneLabel}: Priority badge for League Mechanic reward ("${g.leagueReward.reward}"). Max 60 chars.`,
          category: "UI",
          maxLength: 60,
          tags: [...baseTags, "league-reward"],
          areaId: g.areaId,
          mirrorAreaIds,
          field: "leaguePriority",
        }));
      }
    }

    (g.townNpcs ?? []).forEach((npcEntry, idx) => {
      const key = `${npcEntry.npc}\0${npcEntry.role}`;
      if (skipNpcKey.has(`${g.areaId}\0${key}`)) return;
      const mergedMirrors = Array.from(new Set([...mirrorAreaIds, ...(firstByNpcRole.get(key)?.extraTownIds ?? [])]));
      pushUnit(makeUnit({
        id: allocateId(`${ns}.TownNpc.${slugNpc(npcEntry.npc)}.Role`, seenIds),
        text: npcEntry.role,
        context: `${zoneLabel}: Town NPC "${npcEntry.npc}" service/vendor/unlock description.`,
        category: "UI",
        tags: [...baseTags, "town-npc"],
        areaId: g.areaId,
        mirrorAreaIds: mergedMirrors,
        field: "townNpcRole",
        index: idx,
        npcName: npcEntry.npc,
      }));
    });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(units, null, 2) + "\n", "utf8");
  return {
    outPath,
    canonicalZones: groups.length,
    mirroredZoneVariants: groups.reduce((sum, grp) => sum + grp.mirrorAreaIds.length, 0),
    totalUnits: units.length,
    fieldCounts,
  };
}

function isDirectRun() {
  if (!process.argv[1]) return false;
  return path.resolve(process.argv[1]).toLowerCase() === path.resolve(fileURLToPath(import.meta.url)).toLowerCase();
}

if (isDirectRun()) {
  const summary = extractPoe2GuideGameloc();
  console.log(`Extracted GameLoc JSON -> ${path.relative(ROOT, summary.outPath)}`, {
    canonicalZones: summary.canonicalZones,
    mirroredZoneVariants: summary.mirroredZoneVariants,
    totalUnits: summary.totalUnits,
    fieldCounts: summary.fieldCounts,
  });
}
