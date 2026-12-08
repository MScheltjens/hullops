// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect, and
// their types.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./msw";

// A request no test mocked is a bug in the test: fail instead of letting it
// through to the network.
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));

afterEach(() => {
  // Vitest runs without globals, so Testing Library can't register its own
  // cleanup: unmount what each test rendered here.
  cleanup();
  // Each test starts without the answers an earlier test mocked.
  server.resetHandlers();
});

afterAll(() => server.close());
