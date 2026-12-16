import { expect, test, type Locator, type Page } from "@playwright/test";
import { SEED_USERS } from "@hullops/playwright-config/seed-users";
import { logIn } from "./login.ts";

/**
 * The project lead's day in the office app, against the real API and the
 * seeded database: find an order, read it, and plan a worker on the board.
 * Lena is seeded with German, so the UI is German once she is logged in.
 *
 * The tests change the plan, and the database is reset only before the run,
 * so each test puts the plan back as it found it, and they run in order.
 *
 * Seed (apps/api/prisma/seed-data.ts), for the week the board opens on
 * (next week): Nordlicht has Piotr, Sofia and Mehmet; Sea Breeze has Anna
 * and Tom.
 */
test.describe.configure({ mode: "serial" });

const column = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

/**
 * Drags a worker's card with the mouse, in small steps: dnd-kit's pointer
 * sensor starts a drag only after the pointer has moved a few pixels.
 */
async function drag(page: Page, card: Locator, target: Locator) {
  const from = await card.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("The card or the column isn't on screen");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 15,
  });
  await page.mouse.up();
}

test("finds an order, reads it, and plans a worker by dragging", async ({
  page,
}) => {
  await logIn(page, SEED_USERS.projectLead);
  await expect(page.getByRole("heading", { name: "Aufträge" })).toBeVisible();

  await test.step("filter the orders by vessel", async () => {
    await page.getByLabel("Schiff").selectOption({ label: "Nordlicht" });

    // The filter is in the URL, so the view can be shared.
    await expect(page).toHaveURL(/vessel=seed-vessel-nordlicht/);
    const machinery = page.getByRole("link", {
      name: "Clean the machinery spaces after the steel work",
    });
    await expect(machinery).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Hull cleaning before repainting" }),
    ).toHaveCount(0);

    await test.step("open one", async () => {
      await machinery.click();
      await expect(
        page.getByRole("heading", {
          name: "Clean the machinery spaces after the steel work",
        }),
      ).toBeVisible();
      await expect(page.getByRole("region", { name: "Details" })).toBeVisible();
      await expect(page.getByRole("region", { name: "Verlauf" })).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Kommentare" }),
      ).toBeVisible();
    });
  });

  await test.step("drag a worker to another vessel", async () => {
    await page.getByRole("link", { name: "Planung" }).click();
    await expect(
      page.getByRole("heading", { name: "Personalplanung" }),
    ).toBeVisible();

    const tom = column(page, "Sea Breeze").getByText("Tom de Jong");
    await expect(tom).toBeVisible();
    await drag(page, tom, column(page, "Nordlicht"));
    await expect(
      column(page, "Nordlicht").getByText("Tom de Jong"),
    ).toBeVisible();

    // What the API saved, not only what the board guessed.
    await page.reload();
    await expect(
      column(page, "Nordlicht").getByText("Tom de Jong"),
    ).toBeVisible();
    await expect(
      column(page, "Sea Breeze").getByText("Tom de Jong"),
    ).toHaveCount(0);
  });

  await test.step("put him back", async () => {
    await page
      .getByRole("combobox", { name: "Tom de Jong verschieben nach" })
      .selectOption({ label: "Sea Breeze" });
    await expect(
      column(page, "Sea Breeze").getByText("Tom de Jong"),
    ).toBeVisible();
  });
});

test("takes a worker off the plan with the list, and the plan keeps it", async ({
  page,
}) => {
  await logIn(page, SEED_USERS.projectLead);
  await page.getByRole("link", { name: "Planung" }).click();

  const move = (name: string) =>
    page.getByRole("combobox", { name: `${name} verschieben nach` });

  await move("Anna Schulz").selectOption({ label: "Nicht eingeplant" });
  await expect(
    column(page, "Nicht eingeplant").getByText("Anna Schulz"),
  ).toBeVisible();

  await page.reload();
  await expect(
    column(page, "Nicht eingeplant").getByText("Anna Schulz"),
  ).toBeVisible();

  await move("Anna Schulz").selectOption({ label: "Sea Breeze" });
  await expect(
    column(page, "Sea Breeze").getByText("Anna Schulz"),
  ).toBeVisible();
});
