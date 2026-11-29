import fs from "node:fs";
import path from "node:path";
import { buildAreaIndex, resolveZoneTargets, TOWN_IDS_BY_ACT } from "./poe2_guide_area_resolver.mjs";
import {
  cleanInlineMarkdown,
  extractCallouts,
  extractPointsOfInterest,
  extractZoneReadClues,
  linearizeMermaidGraph,
  parseMarkdownTables,
} from "./poe2_guide_markdown_helpers.mjs";

const ROOT = process.cwd();
const GUIDE_MD_PATH = path.join(ROOT, "docs", "poe2_campaign_layout_guide.md");
const AREAS_JSON_PATH = path.join(ROOT, "packages", "game-data", "data", "poe2", "areas.json");
const OUT_JSON_PATH = path.join(ROOT, "packages", "game-data", "data", "poe2", "campaign_zone_guides.json");

function ensureEntry(guides, areaId, areas) {
  if (!guides[areaId]) {
    const area = areas[areaId];
    guides[areaId] = {
      areaId,
      areaName: area?.name ?? areaId,
      act: area?.act ?? 1,
      layoutClues: [],
      decisionSteps: [],
      pointsOfInterest: [],
      notes: [],
      tasks: [],
      townNpcs: [],
    };
  }
  return guides[areaId];
}

function pushUnique(arr, value) {
  if (value && !arr.includes(value)) arr.push(value);
}

function splitSectionsByHeading(lines, regex) {
  const sections = [];
  let current = null;
  for (const line of lines) {
    const match = regex.exec(line);
    if (match) {
      if (current) sections.push(current);
      current = { title: match[1].trim(), lines: [] };
      continue;
    }
    if (current) current.lines.push(line);
  }
  if (current) sections.push(current);
  return sections;
}

function sliceSubsection(lines, headingRegex) {
  const out = [];
  let active = false;
  let activeLevel = 0;
  for (const line of lines) {
    const hMatch = /^(#{2,6})\s+(.+)$/.exec(line);
    if (hMatch) {
      const level = hMatch[1].length;
      if (headingRegex.test(line)) {
        active = true;
        activeLevel = level;
        continue;
      }
      if (active && level <= activeLevel) active = false;
    }
    if (active) out.push(line);
  }
  return out;
}

function parseOverviewPage(pageLines, currentAct, guides, areas, byNorm, unmatched) {
  const progLines = sliceSubsection(pageLines, /^####\s+Progression\b/i);
  for (const table of parseMarkdownTables(progLines)) {
    for (const row of table.rows) {
      if (row.length < 3) continue;
      const order = Number.parseInt(cleanInlineMarkdown(row[0]), 10);
      const zoneName = row[1];
      const rawTodo = row[2];
      const rawNote = row[3] ?? "";
      if (!Number.isFinite(order) || !zoneName || !rawTodo) continue;

      const optional = /\*\*\[Optional\]\*\*/i.test(rawTodo) || /\[Optional\]/i.test(rawTodo);
      const title = cleanInlineMarkdown(rawTodo);
      const note = cleanInlineMarkdown(rawNote);
      const { areaIds, prefix } = resolveZoneTargets(zoneName, currentAct, byNorm);
      if (areaIds.length === 0) {
        unmatched.add(`Overview Prog (Act ${currentAct}): ${cleanInlineMarkdown(zoneName)}`);
        continue;
      }
      const prefixedTitle = prefix ? `${prefix}: ${title}` : title;
      for (const areaId of areaIds) {
        ensureEntry(guides, areaId, areas).tasks.push({
          order,
          title: prefixedTitle,
          ...(note ? { note } : {}),
          optional,
        });
      }
    }
  }

  const leagueLines = sliceSubsection(pageLines, /^####\s+League Mechanic Rewards\b/i);
  const leagueCleanLines = [];
  for (const line of leagueLines) {
    if (/^#{4,5}\s+Town NPCs\b/i.test(line)) break;
    leagueCleanLines.push(line);
  }
  for (const table of parseMarkdownTables(leagueCleanLines)) {
    for (const row of table.rows) {
      if (row.length < 2) continue;
      const zoneName = row[0];
      const reward = cleanInlineMarkdown(row[1]);
      const priority = cleanInlineMarkdown(row[2] ?? "");
      if (!zoneName || !reward || reward === "-" || /^none$/i.test(reward)) continue;
      const { areaIds } = resolveZoneTargets(zoneName, currentAct, byNorm);
      if (areaIds.length === 0) {
        unmatched.add(`League Reward (Act ${currentAct}): ${cleanInlineMarkdown(zoneName)}`);
        continue;
      }
      for (const areaId of areaIds) {
        ensureEntry(guides, areaId, areas).leagueReward = {
          reward,
          ...(priority ? { priority } : {}),
        };
      }
    }
  }

  const npcLines = sliceSubsection(pageLines, /^#{4,5}\s+Town NPCs\b/i);
  const townIds = TOWN_IDS_BY_ACT[currentAct] ?? [];
  for (const table of parseMarkdownTables(npcLines)) {
    for (let col = 0; col < table.headers.length; col += 1) {
      const npc = table.headers[col];
      if (!npc) continue;
      const role = table.rows.map((r) => cleanInlineMarkdown(r[col] ?? "")).filter(Boolean).join(" · ");
      if (!role) continue;
      for (const areaId of townIds) {
        const entry = ensureEntry(guides, areaId, areas);
        if (!entry.townNpcs.some((item) => item.npc === npc)) {
          entry.townNpcs.push({ npc, role });
        }
      }
    }
  }
}

function parseZonePage(pageTitle, pageLines, currentAct, guides, areas, byNorm, unmatched) {
  const { areaIds, prefix } = resolveZoneTargets(pageTitle, currentAct, byNorm);
  if (areaIds.length === 0) {
    unmatched.add(`Zone Page (Act ${currentAct}): ${pageTitle}`);
    return;
  }

  const zoneReadLines = sliceSubsection(pageLines, /^####\s+Zone Read\b/i);
  const callouts = extractCallouts(zoneReadLines);
  const simpleRead = callouts.find((c) => c.kind === "TIP" || /simple read/i.test(c.title))?.body;
  const extraNotes = callouts
    .filter((c) => !(c.kind === "TIP" || /simple read/i.test(c.title)))
    .map((c) => (c.title ? `${c.title}: ${c.body}` : c.body));
  const clues = extractZoneReadClues(zoneReadLines);

  const decisionSteps = [];
  let inMermaid = false;
  let mermaidBuf = [];
  for (const line of zoneReadLines) {
    if (line.trim() === "```mermaid") {
      inMermaid = true;
      mermaidBuf = [];
      continue;
    }
    if (inMermaid && line.trim() === "```") {
      inMermaid = false;
      for (const step of linearizeMermaidGraph(mermaidBuf.join("\n"))) {
        pushUnique(decisionSteps, step);
      }
      continue;
    }
    if (inMermaid) mermaidBuf.push(line);
  }

  const poiLines = sliceSubsection(pageLines, /^#{4,5}\s+Points of Interest\b/i);
  const pois = extractPointsOfInterest(poiLines);

  for (const areaId of areaIds) {
    const entry = ensureEntry(guides, areaId, areas);
    const labelPrefix = prefix ? `${prefix}: ` : "";
    if (simpleRead) {
      entry.simpleRead = entry.simpleRead
        ? `${entry.simpleRead} | ${labelPrefix}${simpleRead}`
        : `${labelPrefix}${simpleRead}`;
    }
    for (const c of clues) pushUnique(entry.layoutClues, `${labelPrefix}${c}`);
    for (const d of decisionSteps.slice(0, 12)) pushUnique(entry.decisionSteps, `${labelPrefix}${d}`);
    for (const p of pois) pushUnique(entry.pointsOfInterest, `${labelPrefix}${p}`);
    for (const n of extraNotes) pushUnique(entry.notes, `${labelPrefix}${n}`);
  }
}

export function compilePoe2CampaignGuide() {
  const md = fs.readFileSync(GUIDE_MD_PATH, "utf8");
  const areas = JSON.parse(fs.readFileSync(AREAS_JSON_PATH, "utf8"));
  const byNorm = buildAreaIndex(areas);
  const guides = {};
  const unmatched = new Set();

  const actSections = splitSectionsByHeading(md.split(/\r?\n/), /^##\s+(Act\s+\d+|Interludes)\s*$/);
  for (const actSec of actSections) {
    const actMatch = /^Act\s+(\d+)$/i.exec(actSec.title);
    const currentAct = actMatch ? Number.parseInt(actMatch[1], 10) : 5;
    const pages = splitSectionsByHeading(actSec.lines, /^###\s+(.+)$/);
    for (const page of pages) {
      if (/^Overview$/i.test(page.title)) {
        parseOverviewPage(page.lines, currentAct, guides, areas, byNorm, unmatched);
      } else {
        parseZonePage(page.title, page.lines, currentAct, guides, areas, byNorm, unmatched);
      }
    }
  }

  const sortedGuides = {};
  for (const key of Object.keys(guides).sort()) {
    const g = guides[key];
    g.tasks.sort((a, b) => a.order - b.order);
    sortedGuides[key] = g;
  }

  fs.writeFileSync(OUT_JSON_PATH, JSON.stringify(sortedGuides, null, 2) + "\n", "utf8");
  return { sortedGuides, unmatched: [...unmatched] };
}

const { sortedGuides, unmatched } = compilePoe2CampaignGuide();
const entries = Object.values(sortedGuides);
console.log(`Compiled ${entries.length} PoE2 zone guides -> ${path.relative(ROOT, OUT_JSON_PATH)}`, {
  withSimpleRead: entries.filter((e) => Boolean(e.simpleRead)).length,
  withClues: entries.filter((e) => e.layoutClues.length > 0).length,
  withDecisions: entries.filter((e) => e.decisionSteps.length > 0).length,
  withTasks: entries.filter((e) => e.tasks.length > 0).length,
  withPois: entries.filter((e) => e.pointsOfInterest.length > 0).length,
  withLeagueReward: entries.filter((e) => Boolean(e.leagueReward)).length,
  unmatched,
});
