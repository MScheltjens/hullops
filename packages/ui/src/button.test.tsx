import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button, buttonClass } from "./button";

describe("Button", () => {
  it("is type=button by default, so it never submits a form by accident", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute(
      "type",
      "button",
    );
  });

  it("is a submit button when asked", () => {
    render(<Button type="submit">Log in</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
  });

  it("adds className after its own classes", () => {
    render(<Button className="self-start">Save</Button>);
    expect(screen.getByRole("button").className).toMatch(/ self-start$/);
  });

  it("passes other props on", () => {
    render(<Button disabled>Save</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});

describe("buttonClass", () => {
  it("is primary by default", () => {
    expect(buttonClass()).toBe(buttonClass({ variant: "primary" }));
    expect(buttonClass()).toContain("bg-accent");
  });

  it("styles each variant differently", () => {
    const variants = ["primary", "secondary", "ghost", "danger"] as const;
    const styles = new Set(variants.map((variant) => buttonClass({ variant })));
    expect(styles.size).toBe(variants.length);
  });

  it("uses the control height, so each app sets its own density", () => {
    expect(buttonClass()).toContain("min-h-control");
  });

  it("can fill its container", () => {
    expect(buttonClass({ fullWidth: true })).toContain("w-full");
    expect(buttonClass()).not.toContain("w-full");
  });
});
