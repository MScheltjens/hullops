import { expect, test, type Page } from "@playwright/test";
import {
  SEED_PASSWORD,
  SEED_USERS,
} from "@hullops/playwright-config/seed-users";

/**
 * The office app's happy path, against the real API and database: what
 * exists so far is the session. Each feature that lands (the order table,
 * the order detail, the planning board) extends it with its own step
 * (#97).
 */

async function logIn(page: Page, email: string) {
  await page.goto("/");
  // No session yet: the app sends everyone to the login page, which is in
  // the browser's language (en-US) until we know the user.
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("a project lead logs in, works in their language, and logs out", async ({
  page,
  context,
}) => {
  await logIn(page, SEED_USERS.projectLead);

  // Lena is seeded with German: after login the app speaks her language,
  // not the browser's.
  await expect(page.getByRole("heading", { name: "Aufträge" })).toBeVisible();
  await expect(page.getByText("Lena Hoffmann")).toBeVisible();

  // The session is the API's httpOnly cookie on the office app's own origin
  // (docs/adr/0003-auth-for-browser-clients.md): JavaScript can't read it,
  // and it goes only with API calls.
  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({
    name: "hullops_office_session",
    domain: "localhost",
    path: "/graphql",
    httpOnly: true,
    sameSite: "Strict",
  });

  // Still logged in after a reload: the session lives in the cookie, not in
  // the page.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Aufträge" })).toBeVisible();

  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("a worker is pointed to the mobile app", async ({ page }) => {
  await logIn(page, SEED_USERS.worker);

  await expect(
    page.getByRole("heading", { name: "Bitte die mobile App nutzen" }),
  ).toBeVisible();
});
