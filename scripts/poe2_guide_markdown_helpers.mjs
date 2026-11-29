/**
 * Markdown parsing and Mermaid linearization helpers for compiling
 * `docs/poe2_campaign_layout_guide.md` into `campaign_zone_guides.json`.
 */

export function cleanInlineMarkdown(text) {
  return text
    .replace(/\*\*\s*\[Optional\]\s*\*\*/gi, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function splitMarkdownRow(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|")) return null;
  const parts = trimmed.replace(/^\|/, "").replace(/\|$/, "").split("|");
  return parts.map((cell) => cell.trim());
}

export function parseMarkdownTables(lines) {
  const tables = [];
  let i = 0;
  while (i < lines.length) {
    const headerCells = splitMarkdownRow(lines[i]);
    const sepLine = lines[i + 1]?.trim() ?? "";
    if (headerCells && /^\|[\s:|-]+\|?$/.test(sepLine)) {
      const headers = headerCells.map(cleanInlineMarkdown);
      const rows = [];
      let j = i + 2;
      while (j < lines.length) {
        const rowCells = splitMarkdownRow(lines[j]);
        if (!rowCells) break;
        rows.push(rowCells);
        j += 1;
      }
      tables.push({ headers, rows });
      i = j;
      continue;
    }
    i += 1;
  }
  return tables;
}

export function extractCallouts(lines) {
  const callouts = [];
  let i = 0;
  while (i < lines.length) {
    const match = /^>\s*\[!(TIP|NOTE|WARNING|CAUTION)\]\s*$/i.exec(lines[i].trim());
    if (!match) {
      i += 1;
      continue;
    }
    const kind = match[1].toUpperCase();
    const bodyLines = [];
    i += 1;
    while (i < lines.length && lines[i].trim().startsWith(">")) {
      bodyLines.push(lines[i].trim().replace(/^>\s?/, ""));
      i += 1;
    }
    let title = "";
    if (bodyLines.length > 0 && /^\*\*[^*]+\*\*\s*$/.test(bodyLines[0].trim())) {
      title = cleanInlineMarkdown(bodyLines.shift());
    }
    const body = bodyLines.map(cleanInlineMarkdown).filter(Boolean).join(" ");
    if (body) callouts.push({ kind, title, body });
  }
  return callouts;
}

function isBoilerplateClue(text) {
  return (
    !text ||
    text === "---" ||
    /^\*\(Visual minimap/i.test(text) ||
    /^For better readability/i.test(text) ||
    /^The \d+ Variants are:?$/i.test(text) ||
    /follows a couple of Layout Rules/i.test(text) ||
    /^Below are/i.test(text) ||
    /^SoonTM$/i.test(text)
  );
}

export function extractZoneReadClues(lines) {
  const clues = [];
  const seen = new Set();
  let inMermaid = false;
  let paragraphBuf = [];

  const pushClue = (raw) => {
    const cleaned = cleanInlineMarkdown(raw);
    if (isBoilerplateClue(cleaned) || seen.has(cleaned)) return;
    seen.add(cleaned);
    clues.push(cleaned);
  };

  const flushPara = () => {
    if (paragraphBuf.length > 0) {
      pushClue(paragraphBuf.join(" "));
      paragraphBuf = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("```")) {
      flushPara();
      inMermaid = !inMermaid;
      continue;
    }
    if (inMermaid) continue;
    if (trimmed.startsWith(">") || trimmed.startsWith("#") || trimmed.startsWith("|")) {
      flushPara();
      continue;
    }
    if (!trimmed) {
      flushPara();
      continue;
    }
    const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      flushPara();
      const indent = rawLine.search(/\S/);
      if (indent >= 2 && clues.length > 0) {
        const sub = cleanInlineMarkdown(bulletMatch[1]);
        if (sub && !isBoilerplateClue(sub)) {
          const prev = clues[clues.length - 1];
          const merged = `${prev} (${sub})`;
          seen.delete(prev);
          seen.add(merged);
          clues[clues.length - 1] = merged;
        }
      } else {
        pushClue(bulletMatch[1]);
      }
      continue;
    }
    paragraphBuf.push(trimmed);
  }
  flushPara();
  return clues.slice(0, 12);
}

export function extractPointsOfInterest(lines) {
  const pois = [];
  const seen = new Set();
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("|") || trimmed === "---") continue;
    const stripped = cleanInlineMarkdown(trimmed.replace(/^[-*]\s+/, ""));
    if (!stripped || isBoilerplateClue(stripped) || seen.has(stripped)) continue;
    seen.add(stripped);
    pois.push(stripped);
  }
  return pois;
}

function parseNodeToken(token, labels) {
  const cleaned = token.trim().replace(/;$/, "");
  const shapes = [
    /^([A-Za-z0-9_.-]+)\[\[([^\]]+)\]\]$/,
    /^([A-Za-z0-9_.-]+)\[([^\]]+)\]$/,
    /^([A-Za-z0-9_.-]+)\(\(([^)]+)\)\)$/,
    /^([A-Za-z0-9_.-]+)\(([^)]+)\)$/,
    /^([A-Za-z0-9_.-]+)\{([^}]+)\}$/,
  ];
  for (const re of shapes) {
    const m = re.exec(cleaned);
    if (m) {
      labels.set(m[1], cleanInlineMarkdown(m[2]));
      return m[1];
    }
  }
  const idMatch = /^([A-Za-z0-9_.-]+)$/.exec(cleaned);
  return idMatch ? idMatch[1] : null;
}

export function linearizeMermaidGraph(blockText) {
  const labels = new Map();
  const edges = [];
  const outMap = new Map();
  const inDegree = new Map();

  for (const rawLine of blockText.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/;$/, "");
    if (!line || /^(graph|flowchart|subgraph|end|style|classDef|class)\b/i.test(line)) continue;
    const condMatch = /^(.+?)\s*--+[->]\s*\|([^|]+)\|\s*(.+)$/.exec(line);
    const plainMatch = condMatch ? null : /^(.+?)\s*--+>\s*(.+)$/.exec(line);
    const m = condMatch ?? plainMatch;
    if (!m) continue;
    const fromId = parseNodeToken(m[1], labels);
    const cond = condMatch ? cleanInlineMarkdown(m[2]) : "";
    const toId = parseNodeToken(condMatch ? m[3] : m[2], labels);
    if (!fromId || !toId) continue;

    edges.push({ fromId, toId, cond });
    if (!outMap.has(fromId)) outMap.set(fromId, []);
    outMap.get(fromId).push({ toId, cond });
    inDegree.set(toId, (inDegree.get(toId) ?? 0) + 1);
    if (!inDegree.has(fromId)) inDegree.set(fromId, 0);
  }

  if (edges.length === 0) return [];

  const labelOf = (id) => labels.get(id) ?? "";
  const results = [];
  const seen = new Set();
  const roots = [...inDegree.entries()].filter(([, deg]) => deg === 0).map(([id]) => id);
  const startNodes = roots.length > 0 ? roots : [edges[0].fromId];

  const walkChain = (nodeId, condLabel, depth, visited) => {
    if (depth > 8 || visited.has(nodeId)) return;
    visited.add(nodeId);
    const parts = [];
    let cur = nodeId;
    const firstText = labelOf(cur);
    if (condLabel && firstText) parts.push(`${condLabel}: ${firstText}`);
    else if (condLabel) parts.push(condLabel);
    else if (firstText) parts.push(firstText);

    while (true) {
      const outs = outMap.get(cur) ?? [];
      if (outs.length !== 1 || outs[0].cond) break;
      const next = outs[0].toId;
      if (visited.has(next) || (inDegree.get(next) ?? 0) > 1) break;
      visited.add(next);
      const nextLabel = labelOf(next);
      if (nextLabel) parts.push(nextLabel);
      cur = next;
    }

    const outs = outMap.get(cur) ?? [];
    if (outs.length === 0) {
      const line = parts.join(" -> ");
      if (line && !seen.has(line)) {
        seen.add(line);
        results.push(line);
      }
      return;
    }

    if (parts.length > 0 && outs.every((o) => o.cond)) {
      const header = parts.join(" -> ");
      for (const o of outs) {
        const branchParts = [header];
        const targetText = labelOf(o.toId);
        const step = targetText ? `${o.cond} -> ${targetText}` : o.cond;
        let tailCur = o.toId;
        const tailSteps = [step];
        const localVis = new Set(visited);
        localVis.add(tailCur);
        while (true) {
          const nextOuts = outMap.get(tailCur) ?? [];
          if (nextOuts.length !== 1 || nextOuts[0].cond) break;
          const nextId = nextOuts[0].toId;
          if (localVis.has(nextId)) break;
          localVis.add(nextId);
          const lbl = labelOf(nextId);
          if (lbl) tailSteps.push(lbl);
          tailCur = nextId;
        }
        const line = `${branchParts[0]} [${tailSteps.join(" -> ")}]`;
        if (!seen.has(line)) {
          seen.add(line);
          results.push(line);
        }
      }
      return;
    }

    const line = parts.join(" -> ");
    if (line && !seen.has(line)) {
      seen.add(line);
      results.push(line);
    }
    for (const o of outs) {
      walkChain(o.toId, o.cond, depth + 1, new Set(visited));
    }
  };

  for (const root of startNodes) {
    walkChain(root, "", 0, new Set());
  }
  return results.slice(0, 10);
}
