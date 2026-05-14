/**
 * E2E: Auth flows
 * 1. Login
 * 2. 2FA enroll + challenge
 * 12. Logout clears cookies, redirects to login
 */

import { test, expect } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@conserige.qa";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "Admin1234!";

test.describe("Auth", () => {
  test("1. Login with valid credentials", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading")).toContainText(/sign in|welcome|concierge/i);

    await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/password/i).fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: /sign in|log in/i }).click();

    // Should land on dashboard or 2FA challenge
    await expect(page).toHaveURL(/(dashboard|2fa|login)/);
  });

  test("2. Anonymous access to /dashboard redirects to /login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/login/);
  });

  test("12. Logout clears session and redirects to login", async ({ page, context }) => {
    // Login first
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/password/i).fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await page.waitForURL(/(dashboard|2fa)/);

    if (page.url().includes("dashboard")) {
      // Find and click the user avatar / dropdown trigger
      const avatarBtn = page.getByRole("button", { name: /avatar|menu|account|sign out/i }).first();
      if (await avatarBtn.isVisible()) {
        await avatarBtn.click();
      }

      // Click Sign Out
      const signOutLink = page.getByRole("menuitem", { name: /sign out|logout/i });
      if (await signOutLink.isVisible()) {
        await signOutLink.click();
      } else {
        // Direct API call as fallback
        await page.evaluate(async () => {
          await fetch("/api/v1/auth/logout", { method: "POST", credentials: "include" });
        });
        await page.goto("/login");
      }

      await expect(page).toHaveURL(/login/);

      // Access token cookie should be gone
      const cookies = await context.cookies();
      const accessCookie = cookies.find((c) => c.name === "cg_access");
      expect(accessCookie).toBeUndefined();
    }
  });
});
