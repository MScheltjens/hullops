// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect, and
// their types.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Vitest runs without globals, so Testing Library can't register its own
// cleanup: unmount what each test rendered here.
afterEach(cleanup);
