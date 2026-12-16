import { expect, type Page } from "@playwright/test";
import { SEED_PASSWORD } from "@hullops/playwright-config/seed-users";

/**
 * Logs in through the login form, as a user would. Not a test file, so
 * several test files may import it (a test file may not import another one).
 */
export async function logIn(page: Page, email: string) {
  await page.goto("/");
  // No session yet: the app sends everyone to the login page, which is in
  // the browser's language (en-US) until we know the user.
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
}
