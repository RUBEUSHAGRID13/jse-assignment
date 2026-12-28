import type { PrismaClient } from "@prisma/client";
import { isPostgresUrl } from "./database-url";
import { prisma } from "./prisma";
import { seedDatabase } from "./seed-catalog";
import { splitSqlStatements, SQLITE_MIGRATIONS } from "./sqlite-schema";

const REQUIRED_TABLES = ["User", "Session", "Product", "Order", "OrderItem"];

const globalForDatabase = globalThis as unknown as {
  databaseReady?: Promise<void>;
};

async function tableNames(client: PrismaClient) {
  if (isPostgresUrl(process.env.DATABASE_URL ?? "")) {
    const rows = await client.$queryRawUnsafe<Array<{ name: string }>>(
      `SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public'`,
    );
    return new Set(rows.map((row) => row.name));
  }

  const rows = await client.$queryRawUnsafe<Array<{ name: string }>>(
    `SELECT name FROM sqlite_master WHERE type = 'table'`,
  );
  return new Set(rows.map((row) => row.name));
}

async function runStatement(client: PrismaClient, statement: string) {
  if (/^pragma\b/i.test(statement) || /^select\b/i.test(statement)) {
    await client.$queryRawUnsafe(statement);
    return;
  }
  await client.$executeRawUnsafe(statement);
}

async function applySchema(client: PrismaClient) {
  for (const migration of SQLITE_MIGRATIONS) {
    for (const statement of splitSqlStatements(migration.sql)) {
      await runStatement(client, statement);
    }
  }
}

async function prepareDatabase(
  client: PrismaClient,
  options: { seed?: boolean } = {},
) {
  const tables = await tableNames(client);
  const schemaReady = REQUIRED_TABLES.every((table) => tables.has(table));

  if (!schemaReady && !isPostgresUrl(process.env.DATABASE_URL ?? "")) {
    await applySchema(client);
  } else if (!schemaReady) {
    throw new Error("The hosted database schema is not ready yet.");
  }

  const shouldSeed = options.seed ?? process.env.NODE_ENV !== "test";
  if (!shouldSeed) {
    return;
  }

  const productCount = await client.product.count();
  if (productCount === 0) {
    await seedDatabase(client, { reset: true });
  }
}

export async function prepareSqliteDatabase(
  client: PrismaClient,
  options: { seed?: boolean } = {},
) {
  await prepareDatabase(client, options);
}

export function ensureDatabaseReady(client: PrismaClient = prisma) {
  if (!globalForDatabase.databaseReady) {
    globalForDatabase.databaseReady = prepareDatabase(client).catch((error) => {
      globalForDatabase.databaseReady = undefined;
      throw error;
    });
  }
  return globalForDatabase.databaseReady;
}
