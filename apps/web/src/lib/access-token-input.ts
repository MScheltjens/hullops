/**
 * Text limits of the "new access token" form. A copy of the API's input
 * validation (apps/api/src/access-tokens/access-token.model.ts), so the
 * browser stops a too long name before sending; #82 will take it from the
 * API instead.
 */
export const ACCESS_TOKEN_FIELD_LIMITS = {
  name: 100,
} as const;

/**
 * The address AI clients connect to. The API serves GraphQL and MCP side by
 * side, so it is the GraphQL URL with the path swapped:
 * https://api.example.com/graphql → https://api.example.com/mcp.
 */
export function mcpUrlFrom(apiUrl: string): string {
  return new URL("/mcp", apiUrl).toString();
}

/**
 * The one command that connects Claude Code with a new token, so the user
 * copies one line instead of assembling it from the docs. `--scope local`
 * keeps it in the user's own ~/.claude.json, never in a repository.
 */
export function claudeCodeCommand(mcpUrl: string, token: string): string {
  return (
    `claude mcp add --transport http --scope local hullops ${mcpUrl} ` +
    `--header "Authorization: Bearer ${token}"`
  );
}
