let queue: Promise<void> = Promise.resolve();

export function withSqliteWriteLock<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function isTransientSqliteError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as { code?: string; message?: string };
  const message = candidate.message ?? "";

  return (
    candidate.code === "P1008" ||
    candidate.code === "P2028" ||
    candidate.code === "P2034" ||
    message.includes("database is locked") ||
    message.includes("SQLITE_BUSY") ||
    message.includes("Socket timeout") ||
    message.includes("Transaction already closed")
  );
}

export async function withSqliteRetry<T>(
  work: () => Promise<T>,
  attempts = 6,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      lastError = error;
      if (!isTransientSqliteError(error) || attempt === attempts - 1) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
    }
  }

  throw lastError;
}
