# PoE 2 Campaign Guide Localization (`GameLoc`)

End-to-end export/import pipeline for translating [campaign_zone_guides.json](../packages/game-data/data/poe2/campaign_zone_guides.json) using [LocalTranslator](file:///d:/Apps/LocalTranslator).

## 1. Export English Strings (GameLoc Array JSON)

Whenever `docs/poe2_campaign_layout_guide.md` updates:

```bash
pnpm run compile:poe2-guide
pnpm run extract:poe2-gameloc
```

This writes [poe2_campaign_guide_en.json](./poe2_campaign_guide_en.json) (`array_of_objects` format, deduplicated across identical zone variants and shared town NPCs via `mirrorAreaIds`).

Optional schema validation before importing:

```powershell
npx tsx d:\Apps\LocalTranslator\scripts\validate-gameloc.ts localization/poe2_campaign_guide_en.json
```

## 2. Translate in LocalTranslator

1. Import `localization/poe2_campaign_guide_en.json` into LocalTranslator (`array_of_objects`, key: `id`, text: `text`, context: `context`).
2. Translate to `pt-BR` and export the localized JSON to `localization/poe2_campaign_guide_pt-BR.json`.

## 3. Re-Inject Translated `pt-BR` Guides

```bash
# Dry-run check (validates unit IDs without writing)
pnpm run import:poe2-gameloc -- --in localization/poe2_campaign_guide_pt-BR.json --dry-run

# Write localized guides to packages/game-data/data/poe2/campaign_zone_guides_pt_br.json
pnpm run import:poe2-gameloc
```

All 3 GameLoc export shapes (`array_of_objects`, `{ entries: ... }` container document, and record map) and stripped `{ id, text }`-only payloads are supported automatically by matching IDs against `localization/poe2_campaign_guide_en.json`.

## 4. Rebuild & Verify

```bash
pnpm run build:all
pnpm test
```

Once `campaign_zone_guides_pt_br.json` is populated, `poe2GameAdapter.getCampaignZoneGuide(areaId, "pt-BR")` serves translated guides automatically when the HUD language is set to `PT-BR`, falling back per-zone to English when an entry is missing.
