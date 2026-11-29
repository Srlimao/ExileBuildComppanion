import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { poe1GameAdapter, poe2Areas, poe2CampaignZoneGuides, poe2GameAdapter } from "@exile-hud/game-data";
import {
  CAMPAIGN_STEP_DETAIL_LEVELS,
  DEFAULT_STEP_DETAIL_LEVEL,
  HUD_STEP_DETAIL_STORAGE_KEY,
  STEP_DETAIL_MESSAGES,
  loadSavedStepDetailLevel,
  parseSavedStepDetailLevel,
  saveStepDetailLevel,
  subscribeStepDetailLevelChanges,
} from "@exile-hud/hud-ui";
import { describe, expect, it, vi } from "vitest";
import { applyTranslatedUnitsToGuides } from "../../../scripts/import_poe2_guide_gameloc.mjs";

describe("poe2_step_detail_and_guide", () => {
  it("resolves compiled PoE 2 campaign guides across Acts 1-4, towns, and Interludes", () => {
    const expectedAreaIds = [
      "G1_2",
      "G1_4",
      "G1_town",
      "G2_2",
      "G2_5_1",
      "G2_11",
      "G2_12",
      "G2_town",
      "G3_7",
      "G3_town",
      "G4_4_2",
      "G4_town",
      "P1_1",
      "P2_1",
      "P3_2",
    ];
    for (const areaId of expectedAreaIds) {
      const guide = poe2GameAdapter.getCampaignZoneGuide(areaId);
      expect(guide, `Expected guide for ${areaId}`).not.toBeNull();
      expect(guide?.areaId).toBe(areaId);
    }

    expect(poe1GameAdapter.getCampaignZoneGuide("1_1_1")).toBeNull();

    for (const areaId of Object.keys(poe2CampaignZoneGuides)) {
      expect(Boolean(poe2Areas[areaId]), `Invalid areaId in campaign_zone_guides.json: ${areaId}`).toBe(true);
    }
  });

  it("preserves Simple Read, layout clues, decision trees, POIs, league rewards, and optional tasks", () => {
    const clearfell = poe2GameAdapter.getCampaignZoneGuide("G1_2");
    expect(clearfell?.simpleRead).toContain("Grelwood");
    expect(clearfell?.layoutClues.length).toBeGreaterThan(2);
    expect(clearfell?.decisionSteps.length).toBeGreaterThan(0);
    expect(clearfell?.pointsOfInterest.length).toBeGreaterThan(0);
    expect(clearfell?.leagueReward?.reward).toBe("Orb of Transmutation");
    expect(clearfell?.tasks.some((t) => t.optional)).toBe(true);
    expect(clearfell?.tasks.some((t) => !t.optional)).toBe(true);

    const traitors = poe2GameAdapter.getCampaignZoneGuide("G2_2");
    expect(traitors?.simpleRead).toContain("Stairs upwards");
    expect(traitors?.decisionSteps.length).toBeGreaterThan(0);
    expect(traitors?.notes.some((n) => n.includes("Deshar"))).toBe(true);

    const kingsmarch = poe2GameAdapter.getCampaignZoneGuide("G4_town");
    expect(kingsmarch?.townNpcs.length).toBeGreaterThanOrEqual(5);
  });

  it("validates, persists, and broadcasts 3-level step detail config cleanly", () => {
    expect(CAMPAIGN_STEP_DETAIL_LEVELS).toEqual(["compact", "standard", "detailed"]);
    expect(DEFAULT_STEP_DETAIL_LEVEL).toBe("standard");
    expect(parseSavedStepDetailLevel(null)).toBe("standard");
    expect(parseSavedStepDetailLevel("invalid")).toBe("standard");
    expect(parseSavedStepDetailLevel("compact")).toBe("compact");
    expect(parseSavedStepDetailLevel(JSON.stringify("detailed"))).toBe("detailed");

    const store = new Map<string, string>();
    const listeners = new Map<string, Set<EventListener>>();
    const mockWindow = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
      addEventListener: (type: string, fn: EventListener) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: EventListener) => {
        listeners.get(type)?.delete(fn);
      },
      dispatchEvent: (ev: Event) => {
        for (const fn of listeners.get(ev.type) ?? []) {
          fn(ev);
        }
        return true;
      },
    };

    vi.stubGlobal("window", mockWindow);
    try {
      expect(loadSavedStepDetailLevel()).toBe("standard");
      const observed: string[] = [];
      const unsub = subscribeStepDetailLevelChanges((lvl) => observed.push(lvl));

      saveStepDetailLevel("detailed");
      expect(store.get(HUD_STEP_DETAIL_STORAGE_KEY)).toBe("detailed");
      expect(loadSavedStepDetailLevel()).toBe("detailed");

      saveStepDetailLevel("compact");
      expect(observed).toEqual(["detailed", "compact"]);
      unsub();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("maintains full pt-BR and en key parity for step detail messages", () => {
    const pt = STEP_DETAIL_MESSAGES["pt-BR"];
    const en = STEP_DETAIL_MESSAGES.en;
    expect(Object.keys(pt).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(pt.levels).sort()).toEqual(["compact", "detailed", "standard"]);
    expect(Object.keys(en.levels).sort()).toEqual(["compact", "detailed", "standard"]);
    expect(pt.showMore(3)).toContain("3");
    expect(en.showMore(3)).toContain("3");
  });

  it("re-injects stripped GameLoc units and propagates mirrorAreaIds across zone variants and towns", () => {
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const sourceUnits = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "localization", "poe2_campaign_guide_en.json"), "utf8"),
    ) as Array<{ id: string; text: string }>;

    // Pass minimal { id, text } container document (simulating a translator stripping extra metadata)
    const translatedPayload = {
      entries: {
        "PoE2.Act1.G1_2.SimpleRead": { text: "Leitura simples de Clearfell PT-BR" },
        "PoE2.Act1.G1_2.LayoutClue.01": { text: "Pista 1 de Clearfell PT-BR" },
        "PoE2.Act1.G1_2.Task.004.Title": { text: "Mate Beira da Alcateia Podre" },
        "PoE2.Act1.G1_2.Task.004.Note": { text: "Bônus permanente +10% Res Gelo" },
        "PoE2.Act1.G1_2.LeagueReward.Reward": { text: "Orbe de Transmutação" },
        "PoE2.Act2.G2_3.SimpleRead": { text: "Portões de Halani espelhado PT-BR" },
        "PoE2.Interlude1.P1_Town.TownNpc.Hooded_One.Role": { text: "Viajar entre os Interlúdios" },
      },
    };

    const { guides, stats } = applyTranslatedUnitsToGuides(poe2CampaignZoneGuides, sourceUnits, translatedPayload);
    expect(stats.matchedUnits).toBe(7);
    expect(stats.translatedUnits).toBe(7);
    expect(stats.unknownIds).toEqual([]);

    expect(guides.G1_2?.simpleRead).toBe("Leitura simples de Clearfell PT-BR");
    expect(guides.G1_2?.layoutClues[0]).toBe("Pista 1 de Clearfell PT-BR");
    expect(guides.G1_2?.tasks.find((t: { order: number }) => t.order === 4)).toMatchObject({
      title: "Mate Beira da Alcateia Podre",
      note: "Bônus permanente +10% Res Gelo",
    });
    expect(guides.G1_2?.leagueReward?.reward).toBe("Orbe de Transmutação");

    // Verify mirrorAreaIds propagation for duplicate Halani Gates & Interlude Town NPCs
    expect(guides.G2_3a?.simpleRead).toBe("Portões de Halani espelhado PT-BR");
    expect(guides.G2_3s?.simpleRead).toBe("Portões de Halani espelhado PT-BR");
    expect(guides.P2_Town?.townNpcs.find((n: { npc: string }) => n.npc === "Hooded One")?.role).toBe(
      "Viajar entre os Interlúdios",
    );
    expect(guides.P3_Town?.townNpcs.find((n: { npc: string }) => n.npc === "Hooded One")?.role).toBe(
      "Viajar entre os Interlúdios",
    );
  });

  it("falls back safely to English PoE 2 guides when pt-BR dataset is empty", () => {
    const enGuide = poe2GameAdapter.getCampaignZoneGuide("G1_2", "en");
    const ptFallback = poe2GameAdapter.getCampaignZoneGuide("G1_2", "pt-BR");
    expect(enGuide).not.toBeNull();
    expect(ptFallback).toEqual(enGuide);
  });
});
