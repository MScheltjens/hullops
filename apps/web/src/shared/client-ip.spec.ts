import { describe, expect, it } from "vitest";
import { clientIpFrom } from "./client-ip";

describe("clientIpFrom", () => {
  it("takes the visitor, the first address of the list", () => {
    expect(clientIpFrom("203.0.113.7, 76.76.21.21")).toBe("203.0.113.7");
  });

  it("takes a single address as it is", () => {
    expect(clientIpFrom("203.0.113.7")).toBe("203.0.113.7");
  });

  it("copes with spaces and IPv6", () => {
    expect(clientIpFrom("  2001:db8::1 , 10.0.0.1")).toBe("2001:db8::1");
  });

  it.each([null, "", "  ", ","])("gives nothing for %p", (value) => {
    expect(clientIpFrom(value)).toBeUndefined();
  });
});
