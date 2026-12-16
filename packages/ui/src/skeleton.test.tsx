import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Skeleton } from "./skeleton";

describe("Skeleton", () => {
  it("is hidden from assistive technology and takes extra classes", () => {
    const { container } = render(<Skeleton className="h-4 w-32" />);
    const box = container.firstElementChild;
    expect(box).toHaveAttribute("aria-hidden", "true");
    expect(box).toHaveClass("h-4", "w-32", "animate-pulse");
  });
});
