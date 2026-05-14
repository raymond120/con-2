/**
 * Phase 1 — customer portal smoke (public pages).
 * Full happy-path (OTP → ticket → payment) requires WAHA + seeded data; keep this lightweight.
 */

import { test, expect } from "@playwright/test";

test.describe("Customer portal (Phase 1)", () => {
  test("account login page renders", async ({ page }) => {
    await page.goto("/account/login");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expect(page.getByPlaceholder(/\+974/)).toBeVisible();
  });

  test("new-request picker lists Wave-1 services", async ({ page }) => {
    await page.goto("/account/new-request");
    await expect(page.getByRole("heading").first()).toBeVisible();
    const cards = page.locator(".grid").locator("button");
    await expect(cards.first()).toBeVisible({ timeout: 20_000 });
  });
});
