// Only for idempotent reads. Do not wrap writes, permissions or private data in this cache.
function transient(error: unknown) {
  for (let depth = 0; error instanceof Error && depth < 4; depth++, error = error.cause) {
    if (/^(Query read timeout|Connection terminated due to connection timeout|timeout exceeded when trying to connect)$/i.test(error.message)) return true;
  }
  return false;
}

export async function retryPublicRead<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!transient(error)) throw error;
    // The first query may still be running in PostgreSQL. Never launch concurrent retries.
    await new Promise(resolve => setTimeout(resolve, 150));
    return read();
  }
}

export function publicCopyCache<T>(read: () => Promise<T>, ttlMs = 30_000) {
  let current: { value: T; until: number } | undefined;
  let loading: Promise<T> | undefined;
  return {
    invalidate() {
      current = undefined;
      loading = undefined;
    },
    async get() {
      if (current && Date.now() < current.until) return current.value;
      if (loading) return loading;
      const pending = retryPublicRead(read);
      loading = pending;
      try {
        const value = await pending;
        if (loading === pending) current = { value, until: Date.now() + ttlMs };
        return value;
      } finally {
        if (loading === pending) loading = undefined;
      }
    },
  };
}
