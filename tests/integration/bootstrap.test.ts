import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { prepareSqliteDatabase } from "@/lib/db-ready";

describe("sqlite bootstrap", () => {
  it("creates the schema and seed catalog on an empty database file", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "lineate-bootstrap-"));
    const client = new PrismaClient({
      datasources: { db: { url: `file:${path.join(dir, "fresh.db")}` } },
    });
    try {
      await prepareSqliteDatabase(client, { seed: true });
      const products = await client.product.findMany();
      const users = await client.user.findMany();

      expect(products.length).toBe(13);
      expect(users.map((user) => user.email).sort()).toEqual([
        "jordan.hale@example.com",
        "maya.chen@example.com",
        "samira.ortiz@example.com",
      ]);
    } finally {
      await client.$disconnect();
    }
  });
});
