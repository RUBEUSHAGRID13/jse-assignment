import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../src/lib/seed-catalog";

const prisma = new PrismaClient();

async function main() {
  await seedDatabase(prisma, { reset: true });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
