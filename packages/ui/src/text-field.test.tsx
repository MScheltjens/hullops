import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TextField } from "./text-field";

describe("TextField", () => {
  it("ties the label to the input", () => {
    render(<TextField id="email" label="Email" type="email" name="email" />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("type", "email");
    expect(input).toHaveAttribute("name", "email");
  });

  it("reads out the hint and the error with the input", () => {
    render(
      <TextField
        id="imo"
        label="IMO number"
        hint="Seven digits"
        error="Not a valid IMO number"
      />,
    );
    const input = screen.getByLabelText("IMO number");
    expect(input).toHaveAccessibleDescription(
      "Seven digits Not a valid IMO number",
    );
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("is not marked invalid and has no description without them", () => {
    render(<TextField id="name" label="Name" />);
    const input = screen.getByLabelText("Name");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
  });
});
