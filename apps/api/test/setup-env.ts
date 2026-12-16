import { testDatabaseUrl } from "./test-database";

// Runs in every test worker before the suites load. The app's ConfigModule
// doesn't override variables that are already set, so it connects to the
// test database instead of the one in .env.
process.env.DATABASE_URL = testDatabaseUrl();
process.env.NODE_ENV = "test";

// The suites log many users in from one address, and some fail a login on
// purpose. The limits are out of the way here; test/login-rate-limit.e2e-spec.ts
// sets its own.
process.env.LOGIN_IP_LIMIT = "100000";
process.env.LOGIN_EMAIL_FAILURE_LIMIT = "100000";
