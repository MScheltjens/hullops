// The DOM matchers and Testing Library's cleanup come from
// @hullops/vitest-config (setup-react.ts). This app's own part: MSW.
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./msw";

// A request no test mocked is a bug in the test: fail instead of letting it
// through to the network.
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));

// Each test starts without the answers an earlier test mocked.
afterEach(() => server.resetHandlers());

afterAll(() => server.close());
