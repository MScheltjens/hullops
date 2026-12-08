import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusScreen } from "./status-screen";

describe("StatusScreen", () => {
  it("shows the title as the page heading, the message and the actions", () => {
    render(
      <StatusScreen title="Page not found" message="It doesn't exist.">
        <a href="/">Back</a>
      </StatusScreen>,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
    expect(screen.getByText("It doesn't exist.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toBeInTheDocument();
  });
});
