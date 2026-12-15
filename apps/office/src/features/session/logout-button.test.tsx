import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { api, server } from "@/test/msw";
import { emptyOrderList } from "@/test/orders";
import { renderApp } from "@/test/render-app";
import { loggedInAs } from "@/test/session";
import { END_SESSION, meQuery } from "./session";

describe("LogoutButton", () => {
  it("ends the session, clears the cache and goes to the login page", async () => {
    let ended = false;
    server.use(
      loggedInAs(),
      ...emptyOrderList(),
      api.mutation(END_SESSION, () => {
        ended = true;
        return HttpResponse.json({ data: { endSession: true } });
      }),
    );
    const { router, queryClient } = renderApp("/");
    await screen.findByText("Lena Hoffmann");

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(
      await screen.findByRole("heading", { name: "Log in" }),
    ).toBeInTheDocument();
    expect(ended).toBe(true);
    expect(router.state.location.pathname).toBe("/login");
    expect(queryClient.getQueryData(meQuery.queryKey)).toBeUndefined();
  });

  it("stays logged in and says so when the API can't be reached", async () => {
    server.use(
      loggedInAs(),
      ...emptyOrderList(),
      api.mutation(END_SESSION, () => HttpResponse.error()),
    );
    const { router } = renderApp("/");
    await screen.findByText("Lena Hoffmann");

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Logging out failed.",
    );
    expect(router.state.location.pathname).toBe("/orders");
  });
});
