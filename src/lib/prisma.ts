import { PrismaClient } from "@prisma/client";
import { PrismaClient as PostgresClient } from "../generated/postgres";
import { ensureDatabaseUrl, isPostgresUrl } from "./database-url";

ensureDatabaseUrl();

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export function createPrismaClient(): PrismaClient {
  if (isPostgresUrl(process.env.DATABASE_URL ?? "")) {
    return new PostgresClient() as unknown as PrismaClient;
  }
  return new PrismaClient();
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const configuredClients = new WeakSet<PrismaClient>();

export async function configureSqlite(client: PrismaClient = prisma): Promise<void> {
  if (isPostgresUrl(process.env.DATABASE_URL ?? "") || configuredClients.has(client)) {
    return;
  }

  await client.$queryRawUnsafe("PRAGMA foreign_keys = ON;");
  await client.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
  await client.$queryRawUnsafe("PRAGMA busy_timeout = 15000;");
  configuredClients.add(client);
}
