import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Alert } from "./alert";

describe("Alert", () => {
  it.each(["danger", "warning"] as const)(
    "announces %s at once (role=alert)",
    (tone) => {
      render(<Alert tone={tone}>Something is wrong</Alert>);
      expect(screen.getByRole("alert")).toHaveTextContent("Something is wrong");
    },
  );

  it.each(["success", "info"] as const)(
    "announces %s politely (role=status)",
    (tone) => {
      render(<Alert tone={tone}>Saved</Alert>);
      expect(screen.getByRole("status")).toHaveTextContent("Saved");
    },
  );

  it("is a danger alert by default", () => {
    render(<Alert>Failed</Alert>);
    expect(screen.getByRole("alert").className).toContain("text-danger");
  });
});
