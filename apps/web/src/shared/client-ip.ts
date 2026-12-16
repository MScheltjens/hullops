/**
 * The visitor's address, from the X-Forwarded-For header of the request to
 * this server, so it can be passed on to the API (graphqlRequest's
 * `clientIp`). The API counts login attempts per address, and from the API's
 * side every request from this server comes from the same address.
 *
 * The header is a list, the visitor first, then every proxy it passed. On
 * Vercel the platform sets it (and overwrites a value the visitor sent), so
 * the first entry is the visitor. Without the header (local development)
 * there is nothing to pass on, and the API uses the connection's address.
 */
export function clientIpFrom(forwardedFor: string | null): string | undefined {
  const first = forwardedFor?.split(",")[0]?.trim();
  return first ? first : undefined;
}
