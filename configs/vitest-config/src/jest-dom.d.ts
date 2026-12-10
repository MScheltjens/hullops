// The types of the DOM matchers that setup-react.ts adds at runtime. A
// workspace lists this in its tsconfig ("types": ["@hullops/vitest-config/jest-dom"])
// so that tsc knows `expect(…).toBeInTheDocument()`.
import "@testing-library/jest-dom/vitest";
