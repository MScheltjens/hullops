import { describe, expect, it } from "vitest";
import { claudeCodeCommand, mcpUrlFrom } from "./access-token-input";

describe("mcpUrlFrom", () => {
  it("swaps the GraphQL path for /mcp", () => {
    expect(mcpUrlFrom("http://localhost:4000/graphql")).toBe(
      "http://localhost:4000/mcp",
    );
    expect(mcpUrlFrom("https://hullops-api.example.com/graphql")).toBe(
      "https://hullops-api.example.com/mcp",
    );
  });
});

describe("claudeCodeCommand", () => {
  it("adds the server locally with the token as a bearer header", () => {
    expect(claudeCodeCommand("http://localhost:4000/mcp", "hop_abc")).toBe(
      'claude mcp add --transport http --scope local hullops http://localhost:4000/mcp --header "Authorization: Bearer hop_abc"',
    );
  });
});
