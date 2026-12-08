// DOM matchers (toBeInTheDocument, toHaveAccessibleDescription) and their
// types; and, as Vitest runs without globals, Testing Library's cleanup.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);
