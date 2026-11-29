import { expect, test } from "@playwright/test";
import {
  assertBoxWithinViewport,
  assertNoHorizontalOverflow,
  attachPageErrorCollector,
  PWA_VIEWPORTS,
} from "./responsive_assertions.js";

const PWA_BASE = "http://127.0.0.1:4173";

for (const viewport of PWA_VIEWPORTS) {
  test.describe(`PWA visibility & responsiveness (${viewport.name} ${viewport.width}x${viewport.height})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("renders pairing landing page cleanly without overflow", async ({ page }) => {
      const errors = attachPageErrorCollector(page);
      await page.goto(`${PWA_BASE}/`, { waitUntil: "domcontentloaded" });

      await assertBoxWithinViewport(page.locator("header"), viewport, "landing header");
      await assertBoxWithinViewport(page.locator("#hud-main-content"), viewport, "landing main");
      await assertNoHorizontalOverflow(page, `${viewport.name}:landing`);
      errors.assertNoUnexpectedErrors();
    });

    test("renders PoE 2 demo HUD, switches all 3 step detail levels, opens settings, and checks modes", async ({
      page,
    }) => {
      const errors = attachPageErrorCollector(page);
      await page.goto(`${PWA_BASE}/?demo=1&game=poe2`, { waitUntil: "domcontentloaded" });

      const header = page.locator("header");
      await assertBoxWithinViewport(header, viewport, "poe2 header");
      await assertBoxWithinViewport(page.locator("#hud-main-content"), viewport, "poe2 main");
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2:field`);

      // Test 3-level step detail controls inside Active Checklist header
      const compactBtn = page.getByTestId("checklist-detail-compact");
      const standardBtn = page.getByTestId("checklist-detail-standard");
      const detailedBtn = page.getByTestId("checklist-detail-detailed");
      await assertBoxWithinViewport(compactBtn, viewport, "compact detail button");
      await assertBoxWithinViewport(standardBtn, viewport, "standard detail button");
      await assertBoxWithinViewport(detailedBtn, viewport, "detailed detail button");

      await compactBtn.click();
      await expect(page.getByTestId("poe2-zone-guide-card")).toHaveCount(0);
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2:compact`);

      await standardBtn.click();
      const stdCardBox = await assertBoxWithinViewport(
        page.getByTestId("poe2-zone-guide-card"),
        viewport,
        "standard zone guide card",
      );
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2:standard`);

      await detailedBtn.click();
      const fullCardBox = await assertBoxWithinViewport(
        page.getByTestId("poe2-zone-guide-card"),
        viewport,
        "detailed zone guide card",
      );
      expect(fullCardBox.height).toBeGreaterThanOrEqual(stdCardBox.height);
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2:detailed`);

      // Open Settings Drawer and verify step detail controls inside drawer
      await page.getByTestId("hud-settings-trigger").click();
      await assertBoxWithinViewport(page.getByTestId("hud-settings-drawer"), viewport, "settings drawer");
      await assertBoxWithinViewport(page.getByTestId("hud-step-detail-detailed"), viewport, "drawer detail btn");
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2:settings`);
      await page.getByTestId("hud-settings-close").click();
      await expect(page.getByTestId("hud-settings-drawer")).toHaveCount(0);

      // Cycle TOWN (1), LAB (2), TREE (3)
      const modeButtons = page.locator("header nav button");
      await expect(modeButtons).toHaveCount(4);

      await modeButtons.nth(1).click();
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2:town`);

      await modeButtons.nth(2).click();
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2:lab`);

      await modeButtons.nth(3).click();
      const treeCanvas = page.locator("canvas").first();
      const canvasBox = await assertBoxWithinViewport(treeCanvas, viewport, "passive tree canvas");
      expect(canvasBox.width).toBeGreaterThan(200);
      expect(canvasBox.height).toBeGreaterThan(150);
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2:tree`);

      errors.assertNoUnexpectedErrors();
    });

    test("renders PoE 1 demo HUD FIELD and TOWN modes cleanly without overflow", async ({ page }) => {
      const errors = attachPageErrorCollector(page);
      await page.goto(`${PWA_BASE}/?demo=1&game=poe1`, { waitUntil: "domcontentloaded" });

      await assertBoxWithinViewport(page.locator("header"), viewport, "poe1 header");
      await assertBoxWithinViewport(page.locator("#hud-main-content"), viewport, "poe1 main");
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe1:field`);

      await page.locator("header nav button").nth(1).click();
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe1:town`);

      errors.assertNoUnexpectedErrors();
    });
  });
}
