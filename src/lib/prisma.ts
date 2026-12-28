import { PrismaClient } from "@prisma/client";
import { ensureDatabaseUrl } from "./database-url";

ensureDatabaseUrl();

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export function createPrismaClient(): PrismaClient {
  return new PrismaClient();
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const configuredClients = new WeakSet<PrismaClient>();

export async function configureSqlite(client: PrismaClient = prisma): Promise<void> {
  if (configuredClients.has(client)) {
    return;
  }

  await client.$queryRawUnsafe("PRAGMA foreign_keys = ON;");
  await client.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
  await client.$queryRawUnsafe("PRAGMA busy_timeout = 15000;");
  configuredClients.add(client);
}
