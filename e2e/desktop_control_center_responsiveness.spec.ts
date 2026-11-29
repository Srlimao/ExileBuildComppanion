import { expect, test } from "@playwright/test";
import {
  assertBoxWithinViewport,
  assertNoHorizontalOverflow,
  attachPageErrorCollector,
  DESKTOP_VIEWPORTS,
} from "./responsive_assertions.js";

const DESKTOP_BASE = "http://127.0.0.1:4174";

for (const viewport of DESKTOP_VIEWPORTS) {
  test.describe(`Desktop Control Center responsiveness (${viewport.name} ${viewport.width}x${viewport.height})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("keeps header, all 4 tabs, game switch, and theme/detail popover inside bounds", async ({ page }) => {
      const errors = attachPageErrorCollector(page);
      await page.goto(`${DESKTOP_BASE}/`, { waitUntil: "domcontentloaded" });

      await assertBoxWithinViewport(page.locator("header"), viewport, "desktop header");
      await assertBoxWithinViewport(page.locator("main"), viewport, "desktop main");
      await assertNoHorizontalOverflow(page, `${viewport.name}:initial`);

      // Switch through Builds (0), Overlay (1), Connect (2), Game (3)
      const navButtons = page.locator("header nav button");
      await expect(navButtons).toHaveCount(4);
      for (let i = 0; i < 4; i += 1) {
        await navButtons.nth(i).click();
        await assertBoxWithinViewport(page.locator("main"), viewport, `desktop tab ${i}`);
        await assertNoHorizontalOverflow(page, `${viewport.name}:tab-${i}`);
      }

      // Return to Builds tab and toggle PoE 2 -> PoE 1
      await navButtons.nth(0).click();
      await page.getByTestId("game-mode-poe2").click();
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe2`);
      await page.getByTestId("game-mode-poe1").click();
      await assertNoHorizontalOverflow(page, `${viewport.name}:poe1`);

      // Open Theme & Step Detail popover and verify it is visible and not clipped off-screen
      await page.getByTestId("hud-theme-trigger").click();
      await assertBoxWithinViewport(page.getByTestId("hud-theme-popover"), viewport, "theme popover");
      await assertBoxWithinViewport(
        page.getByTestId("hud-step-detail-standard"),
        viewport,
        "popover step detail button",
      );
      await assertNoHorizontalOverflow(page, `${viewport.name}:theme-popover`);

      errors.assertNoUnexpectedErrors();
    });
  });
}
