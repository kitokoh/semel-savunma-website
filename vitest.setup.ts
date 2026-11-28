// Test bootstrap: `_core/env.ts` validates its variables at module load, so any
// test that transitively imports it (routers → services/email → _core/env)
// needs placeholder values. These are never used to connect anywhere — the DB
// driver is mocked in the tests that need it.
process.env.DATABASE_URL ??= "postgres://test:test@127.0.0.1:5432/test";
process.env.JWT_SECRET ??= "test-secret-not-used-for-real-sessions";
process.env.NODE_ENV ??= "test";
