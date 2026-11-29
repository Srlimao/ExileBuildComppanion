import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const DEFAULT_BASE_GUIDES_PATH = path.join(ROOT, "packages", "game-data", "data", "poe2", "campaign_zone_guides.json");
const DEFAULT_SOURCE_GAMELOC_PATH = path.join(ROOT, "localization", "poe2_campaign_guide_en.json");
const DEFAULT_IN_TRANSLATED_PATH = path.join(ROOT, "localization", "poe2_campaign_guide_pt-BR.json");
const DEFAULT_OUT_GUIDES_PATH = path.join(ROOT, "packages", "game-data", "data", "poe2", "campaign_zone_guides_pt_br.json");

/** Normalizes any GameLoc export shape (array, container document, or record map) into `{ id, text, ... }[]`. */
export function normalizeGameLocUnits(raw) {
  if (Array.isArray(raw)) {
    return raw.filter((item) => item && typeof item === "object");
  }
  if (raw && typeof raw === "object" && raw.entries) {
    if (Array.isArray(raw.entries)) {
      return raw.entries.filter((item) => item && typeof item === "object");
    }
    if (typeof raw.entries === "object") {
      return Object.entries(raw.entries).map(([id, val]) => ({ id, ...(val && typeof val === "object" ? val : {}) }));
    }
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw).map(([id, val]) => ({ id, ...(val && typeof val === "object" ? val : {}) }));
  }
  return [];
}

function resolveMeta(unit, sourceById) {
  const src = sourceById.get(unit.id);
  const areaId = unit.areaId ?? src?.areaId;
  const field = unit.field ?? src?.field;
  if (!areaId || !field) return null;
  return {
    areaId,
    mirrorAreaIds: unit.mirrorAreaIds ?? src?.mirrorAreaIds ?? [],
    field,
    index: unit.index ?? src?.index,
    taskOrder: unit.taskOrder ?? src?.taskOrder,
    npcName: unit.npcName ?? src?.npcName,
    sourceText: src?.text,
  };
}

function applyFieldToZone(guide, meta, text) {
  switch (meta.field) {
    case "simpleRead":
      guide.simpleRead = text;
      return true;
    case "layoutClues":
    case "decisionSteps":
    case "pointsOfInterest":
    case "notes": {
      const arr = guide[meta.field];
      if (!Array.isArray(arr) || typeof meta.index !== "number" || meta.index < 0 || meta.index >= arr.length) {
        return false;
      }
      arr[meta.index] = text;
      return true;
    }
    case "taskTitle":
    case "taskNote": {
      const tasks = guide.tasks;
      if (!Array.isArray(tasks)) return false;
      let task = typeof meta.index === "number" ? tasks[meta.index] : undefined;
      if (!task && meta.taskOrder !== undefined) {
        task = tasks.find((t) => t.order === meta.taskOrder);
      }
      if (!task) return false;
      if (meta.field === "taskTitle") task.title = text;
      else task.note = text;
      return true;
    }
    case "leagueReward":
      if (!guide.leagueReward) return false;
      guide.leagueReward.reward = text;
      return true;
    case "leaguePriority":
      if (!guide.leagueReward) return false;
      guide.leagueReward.priority = text;
      return true;
    case "townNpcRole": {
      const npcs = guide.townNpcs;
      if (!Array.isArray(npcs)) return false;
      const npc =
        (meta.npcName ? npcs.find((n) => n.npc === meta.npcName) : undefined) ??
        (typeof meta.index === "number" ? npcs[meta.index] : undefined);
      if (!npc) return false;
      npc.role = text;
      return true;
    }
    default:
      return false;
  }
}

/** Applies translated GameLoc units onto a deep-cloned PoE 2 campaign guide dictionary. */
export function applyTranslatedUnitsToGuides(baseGuides, sourceUnits, translatedRaw) {
  const guides = structuredClone(baseGuides);
  const sourceById = new Map();
  for (const src of normalizeGameLocUnits(sourceUnits)) {
    if (typeof src.id === "string" && src.id) sourceById.set(src.id, src);
  }

  const units = normalizeGameLocUnits(translatedRaw);
  const updatedAreaIds = new Set();
  const unknownIds = [];
  let matchedUnits = 0;
  let translatedUnits = 0;
  let unchangedUnits = 0;
  let skippedEmptyUnits = 0;

  for (const unit of units) {
    if (typeof unit.id !== "string" || !unit.id) continue;
    if (typeof unit.text !== "string" || !unit.text.trim()) {
      skippedEmptyUnits += 1;
      continue;
    }

    const meta = resolveMeta(unit, sourceById);
    if (!meta) {
      unknownIds.push(unit.id);
      continue;
    }

    const targets = Array.from(new Set([meta.areaId, ...meta.mirrorAreaIds]));
    let appliedAny = false;
    for (const areaId of targets) {
      const guide = guides[areaId];
      if (!guide) continue;
      if (applyFieldToZone(guide, meta, unit.text)) {
        updatedAreaIds.add(areaId);
        appliedAny = true;
      }
    }

    if (!appliedAny) {
      unknownIds.push(unit.id);
      continue;
    }

    matchedUnits += 1;
    if (meta.sourceText !== undefined && unit.text !== meta.sourceText) {
      translatedUnits += 1;
    } else {
      unchangedUnits += 1;
    }
  }

  return {
    guides,
    stats: {
      totalInputUnits: units.length,
      matchedUnits,
      translatedUnits,
      unchangedUnits,
      skippedEmptyUnits,
      unknownIds,
      zonesUpdated: updatedAreaIds.size,
    },
  };
}

export function importPoe2GuideGameloc(opts = {}) {
  const inPath = path.resolve(ROOT, opts.inPath ?? DEFAULT_IN_TRANSLATED_PATH);
  const outPath = path.resolve(ROOT, opts.outPath ?? DEFAULT_OUT_GUIDES_PATH);
  const sourcePath = path.resolve(ROOT, opts.sourcePath ?? DEFAULT_SOURCE_GAMELOC_PATH);
  const basePath = path.resolve(ROOT, opts.basePath ?? DEFAULT_BASE_GUIDES_PATH);

  if (!fs.existsSync(inPath)) {
    throw new Error(
      `Translated GameLoc file not found: ${inPath}\n` +
        `Export your translated file from LocalTranslator to localization/poe2_campaign_guide_pt-BR.json (or pass --in <path>).`,
    );
  }

  const baseGuides = JSON.parse(fs.readFileSync(basePath, "utf8"));
  const sourceUnits = fs.existsSync(sourcePath) ? JSON.parse(fs.readFileSync(sourcePath, "utf8")) : [];
  const translatedRaw = JSON.parse(fs.readFileSync(inPath, "utf8"));

  const { guides, stats } = applyTranslatedUnitsToGuides(baseGuides, sourceUnits, translatedRaw);
  if (!opts.dryRun) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(guides, null, 2) + "\n", "utf8");
  }
  return { outPath, dryRun: Boolean(opts.dryRun), stats };
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--in" && argv[i + 1]) opts.inPath = argv[++i];
    else if (arg === "--out" && argv[i + 1]) opts.outPath = argv[++i];
    else if (arg === "--source" && argv[i + 1]) opts.sourcePath = argv[++i];
    else if (arg === "--base" && argv[i + 1]) opts.basePath = argv[++i];
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node scripts/import_poe2_guide_gameloc.mjs [--in <translated.json>] [--out <guides_pt_br.json>] [--source <en_gameloc.json>] [--base <en_guides.json>] [--dry-run]",
      );
      process.exit(0);
    }
  }
  return opts;
}

function isDirectRun() {
  if (!process.argv[1]) return false;
  return path.resolve(process.argv[1]).toLowerCase() === path.resolve(fileURLToPath(import.meta.url)).toLowerCase();
}

if (isDirectRun()) {
  try {
    const result = importPoe2GuideGameloc(parseCliArgs(process.argv.slice(2)));
    const action = result.dryRun ? "Dry-run validated" : `Imported localized guides -> ${path.relative(ROOT, result.outPath)}`;
    console.log(action, {
      ...result.stats,
      unknownIdCount: result.stats.unknownIds.length,
    });
    if (result.stats.unknownIds.length > 0) {
      console.warn("Unknown IDs (first 10):", result.stats.unknownIds.slice(0, 10));
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
