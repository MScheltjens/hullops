import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { END_SESSION, START_SESSION } from "@/features/session/session";
import { api, server } from "@/test/msw";
import { emptyOrderList } from "@/test/orders";
import { renderApp } from "@/test/render-app";
import { loggedInAs, projectLead } from "@/test/session";

// renderApp uses English as the fallback, standing in for the browser's
// language; the user in these tests has chosen German.
const germanLead = { ...projectLead, locale: "DE" as const };

describe("language", () => {
  it("shows the app in the user's language, not the browser's", async () => {
    server.use(loggedInAs(germanLead), ...emptyOrderList());
    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: "Aufträge" }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("de");
  });

  it("switches to the user's language right after login", async () => {
    server.use(
      api.mutation(START_SESSION, () =>
        HttpResponse.json({ data: { startSession: { user: germanLead } } }),
      ),
      ...emptyOrderList(),
    );
    renderApp("/login");
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Log in" });

    await user.type(screen.getByLabelText("Email"), "lena@example.com");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(
      await screen.findByRole("heading", { name: "Aufträge" }),
    ).toBeInTheDocument();
  });

  it("goes back to the browser's language after logout", async () => {
    server.use(
      loggedInAs(germanLead),
      ...emptyOrderList(),
      api.mutation(END_SESSION, () =>
        HttpResponse.json({ data: { endSession: true } }),
      ),
    );
    renderApp("/");
    await screen.findByRole("heading", { name: "Aufträge" });

    await userEvent.click(screen.getByRole("button", { name: "Abmelden" }));

    expect(
      await screen.findByRole("heading", { name: "Log in" }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });
});
