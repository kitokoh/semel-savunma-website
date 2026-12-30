/**
 * Type declarations for the disposable PostgreSQL wire-protocol server used by
 * the stock-bulletin delivery-state test. No database, no disk, no network.
 */

export type FakeResult =
  | { rows?: Record<string, string | null>[]; columns?: string[]; tag?: string }
  | { error: { code: string; message: string } };

export interface FakePostgresOptions {
  /** Named pipe (`\\.\pipe\name`) or unix socket path to listen on. */
  path: string;
  /** One result per statement in the SQL text, or an ErrorResponse. */
  handle: (sql: string, params: unknown[]) => FakeResult[];
}

export interface FakePostgres {
  statements: string[];
  close: () => Promise<void>;
}

export function startFakePostgres(options: FakePostgresOptions): Promise<FakePostgres>;
export function fakePostgresPath(): string;
export function fakePostgresUrl(path: string, database?: string): string;
