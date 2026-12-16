/**
 * Small limits and a short window for login-rate-limit.e2e-spec.ts. A module
 * of its own, imported first: ConfigModule reads the environment when
 * AppModule is loaded, which for an `import` is before any code of the spec
 * file runs, so setting these inside `beforeAll` would be too late.
 */
export const WINDOW_SECONDS = 2;
export const EMAIL_FAILURES = 3;
export const IP_ATTEMPTS = 6;

process.env.LOGIN_WINDOW_SECONDS = String(WINDOW_SECONDS);
process.env.LOGIN_EMAIL_FAILURE_LIMIT = String(EMAIL_FAILURES);
process.env.LOGIN_IP_LIMIT = String(IP_ATTEMPTS);
// One proxy in front, as the spec's X-Forwarded-For stands for.
process.env.TRUST_PROXY = "1";
