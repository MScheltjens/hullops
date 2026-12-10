import type { CallToolResult } from "@modelcontextprotocol/server";

/**
 * A tool's answer as data. `structuredContent` is what a client checks
 * against the tool's outputSchema; the same JSON goes into `content` as
 * text, for clients that only read text.
 */
export function jsonResult(data: Record<string, unknown>): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
  };
}

/**
 * A refusal the assistant should read and explain, e.g. an order that
 * doesn't exist. `isError` tells the client the call didn't work, without
 * failing the whole MCP request.
 */
export function errorResult(message: string): CallToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

/**
 * Something that doesn't exist and something out of the user's sight get
 * the same answer, as `null` does in GraphQL (see vessel-scope.ts), so a
 * tool can't be used to find out what exists.
 */
export function notFound(what: string, id: string): CallToolResult {
  return errorResult(`No ${what} with id ${id} (or not visible to you)`);
}
