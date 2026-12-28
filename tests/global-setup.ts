import { execSync } from "node:child_process";

export default function globalSetup() {
  process.env.DATABASE_URL = "file:./test.db";
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: "file:./test.db",
    },
  });
}
