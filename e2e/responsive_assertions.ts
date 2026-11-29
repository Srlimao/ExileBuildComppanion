import { expect, type Locator, type Page } from "@playwright/test";

export interface ViewportSpec {
  name: string;
  width: number;
  height: number;
}

export const PWA_VIEWPORTS: readonly ViewportSpec[] = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet-portrait", width: 768, height: 1024 },
  { name: "tablet-landscape", width: 1280, height: 800 },
];

export const DESKTOP_VIEWPORTS: readonly ViewportSpec[] = [
  { name: "desktop-default", width: 460, height: 640 },
  { name: "desktop-min", width: 420, height: 540 },
];

/** Collects unexpected runtime pageerrors and console errors during a test run. */
export function attachPageErrorCollector(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    // Desktop preview outside Tauri or offline relay checks may log expected invoke/network errors
    if (/Failed to fetch|ERR_CONNECTION_REFUSED|__TAURI__|tauri/i.test(text)) return;
    consoleErrors.push(text);
  });

  return {
    assertNoUnexpectedErrors() {
      expect(pageErrors, `Unexpected pageerror(s): ${pageErrors.join(" | ")}`).toEqual([]);
      expect(consoleErrors, `Unexpected console.error(s): ${consoleErrors.join(" | ")}`).toEqual([]);
    },
  };
}

/** Asserts that root document and body do not overflow horizontally beyond the viewport width. */
export async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    docScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  expect(
    metrics.docScrollWidth,
    `[${contextLabel}] documentElement.scrollWidth (${metrics.docScrollWidth}) > innerWidth (${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
  expect(
    metrics.bodyScrollWidth,
    `[${contextLabel}] body.scrollWidth (${metrics.bodyScrollWidth}) > innerWidth (${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

/** Asserts that an element is visible, non-zero sized, and horizontally contained within the viewport. */
export async function assertBoxWithinViewport(
  locator: Locator,
  viewport: ViewportSpec,
  label: string,
): Promise<{ width: number; height: number }> {
  await expect(locator, `[${viewport.name}] ${label} should be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `[${viewport.name}] ${label} should have a bounding box`).not.toBeNull();
  expect(box!.width, `[${viewport.name}] ${label} width > 0`).toBeGreaterThan(0);
  expect(box!.height, `[${viewport.name}] ${label} height > 0`).toBeGreaterThan(0);
  expect(box!.x, `[${viewport.name}] ${label} left edge >= -1`).toBeGreaterThanOrEqual(-1);
  expect(
    box!.x + box!.width,
    `[${viewport.name}] ${label} right edge (${box!.x + box!.width}) <= viewport (${viewport.width})`,
  ).toBeLessThanOrEqual(viewport.width + 2);
  return { width: box!.width, height: box!.height };
}
