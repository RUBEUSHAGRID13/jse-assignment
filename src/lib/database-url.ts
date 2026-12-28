import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function directoryWritable(dir: string) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    const probe = path.join(dir, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

function sqliteFileUrl(filePath: string) {
  return `file:${filePath}`;
}

/**
 * Published hosts do not ship `.env` or the local SQLite file.
 * Keep an explicit DATABASE_URL when one is set, otherwise open a writable file.
 */
export function isPostgresUrl(url: string) {
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

export function resolveDatabaseUrl() {
  const configured = process.env.DATABASE_URL?.trim();
  if (configured) {
    return configured;
  }

  const candidates = [
    path.join(process.cwd(), "prisma"),
    path.join(os.tmpdir(), "lineate-market"),
  ];

  for (const dir of candidates) {
    if (directoryWritable(dir)) {
      return sqliteFileUrl(path.join(dir, "app.db"));
    }
  }

  throw new Error("No writable directory is available for the SQLite database.");
}

export function ensureDatabaseUrl() {
  if (!process.env.DATABASE_URL?.trim()) {
    process.env.DATABASE_URL = resolveDatabaseUrl();
  }
  return process.env.DATABASE_URL;
}
