import { expect, test } from "@playwright/test";
import { authFile } from "./auth";

test.describe("project lead", () => {
  // Lena (project lead, German UI).
  test.use({ storageState: authFile("projectLead") });

  test("creates a token, shows it once and revokes it", async ({ page }) => {
    // Unique per attempt, so a token left by a failed first attempt (CI
    // retries once) doesn't match as well.
    const name = `Claude ${Date.now().toString(36)}`;

    await page.goto("/orders");
    // Reached through the settings menu in the header.
    await page.getByRole("button", { name: /Einstellungen/ }).click();
    await page.getByRole("link", { name: "KI-Assistenten" }).click();
    await expect(
      page.getByRole("heading", { name: "KI-Assistenten", level: 1 }),
    ).toBeVisible();
    // The menu closes on navigation instead of covering the page.
    await expect(
      page.getByRole("link", { name: "KI-Assistenten" }),
    ).toBeHidden();

    await page.getByRole("textbox", { name: "Name" }).fill(name);
    await page.getByRole("button", { name: "Token erstellen" }).click();

    await expect(
      page.getByRole("heading", { name: `Token „${name}“ erstellt` }),
    ).toBeVisible();
    // getByRole, not getByLabel: the copy buttons' aria-labels ("Token
    // kopieren") would match getByLabel as well.
    const tokenField = page.getByRole("textbox", {
      name: "Token",
      exact: true,
    });
    const token = await tokenField.inputValue();
    expect(token).toMatch(/^hop_/);
    await expect(
      page.getByRole("textbox", { name: "Befehl für Claude Code" }),
    ).toHaveValue(new RegExp(`--header "Authorization: Bearer ${token}"`));

    // Shown once: after a reload only the last four characters are left.
    await page.reload();
    await expect(tokenField).toHaveCount(0);
    const item = page.getByRole("listitem").filter({ hasText: name });
    await expect(item).toContainText(`…${token.slice(-4)}`);
    await expect(item).toContainText("noch nie genutzt");

    await page.getByRole("button", { name: `${name} widerrufen` }).click();
    await expect(item).toHaveCount(0);
  });
});

test.describe("worker", () => {
  // Mehmet (worker, German UI): no AI assistants page, a UX choice
  // (seesAiAssistants); the API would still let him create a token.
  test.use({ storageState: authFile("worker") });

  test("doesn't see the page in the menu, and the URL leads home", async ({
    page,
  }) => {
    await page.goto("/orders");
    await page.getByRole("button", { name: /Einstellungen/ }).click();
    await expect(page.getByRole("button", { name: "Abmelden" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "KI-Assistenten" }),
    ).toHaveCount(0);

    await page.goto("/access-tokens");
    await expect(page).toHaveURL(/\/orders$/);
  });
});
