import { spawnSync } from "node:child_process";
import { existsSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const archiveName = "mini-ecommerce-checkout.zip";
const archivePath = path.join(root, archiveName);
const maxBytes = 10 * 1024 * 1024;

const excludes = [
  "node_modules",
  ".next",
  ".git",
  "coverage",
  "*.db",
  "*.db-journal",
  "*.db-wal",
  "*.db-shm",
  ".env",
  ".env.local",
  ".env.*.local",
  "*.zip",
  "*.tsbuildinfo",
  ".DS_Store",
];

if (existsSync(archivePath)) {
  rmSync(archivePath);
}

const tarArgs = [
  "-a",
  "-cf",
  archiveName,
  ...excludes.flatMap((pattern) => ["--exclude", pattern]),
  ".",
];

const result = spawnSync("tar", tarArgs, {
  cwd: root,
  stdio: "inherit",
});

if (result.status !== 0) {
  console.error("Could not create the submission archive. Install tar and try again.");
  process.exit(result.status ?? 1);
}

const sizeBytes = statSync(archivePath).size;
const sizeMb = (sizeBytes / (1024 * 1024)).toFixed(2);
console.log(`Created ${archiveName} (${sizeMb} MB)`);

if (sizeBytes >= maxBytes) {
  console.error("Archive is 10 MB or larger; remove extra assets before submitting.");
  process.exit(1);
}
