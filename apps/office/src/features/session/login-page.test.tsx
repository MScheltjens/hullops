import { graphql } from "@hullops/graphql";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { api, apiErrorResponse, server } from "@/test/msw";
import { renderApp } from "@/test/render-app";
import { projectLead } from "@/test/session";

// The same operation the page sends; MSW matches it by name.
const START_SESSION = graphql(`
  mutation StartSession($input: LoginInput!) {
    startSession(input: $input) {
      user {
        id
        name
        role
        locale
      }
    }
  }
`);

async function logIn(email = "lena@example.com", password = "secret") {
  const user = userEvent.setup();
  // The route's loader runs first; wait until the form is there.
  await screen.findByRole("heading", { name: "Log in" });
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

describe("LoginPage", () => {
  it("logs in and goes on to the page in `next`", async () => {
    let sent: unknown;
    server.use(
      api.mutation(START_SESSION, ({ variables }) => {
        sent = variables;
        return HttpResponse.json({
          data: { startSession: { user: projectLead } },
        });
      }),
    );
    const { router } = renderApp("/login?next=%2Fdoes-not-exist");

    await logIn("lena@example.com", "secret");

    // No `me` handler: the page is shown from the user startSession returned.
    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/does-not-exist");
    expect(sent).toEqual({
      input: { email: "lena@example.com", password: "secret" },
    });
  });

  it("shows a message for a wrong password and stays on the form", async () => {
    server.use(
      api.mutation(START_SESSION, () =>
        apiErrorResponse("UNAUTHENTICATED", "Invalid email or password"),
      ),
    );
    const { router } = renderApp("/login");

    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password.",
    );
    expect(router.state.location.pathname).toBe("/login");
  });

  it("says the server can't be reached when the network fails", async () => {
    server.use(api.mutation(START_SESSION, () => HttpResponse.error()));
    renderApp("/login");

    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The server can't be reached right now.",
    );
  });
});
