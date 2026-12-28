import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function resetDatabase() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.guestSession.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.product.deleteMany();
}

export async function createProduct(
  overrides: Partial<{
    id: string;
    slug: string;
    name: string;
    description: string;
    category: string;
    priceCents: number;
    stock: number;
    imagePath: string;
  }> = {},
) {
  const suffix = Math.random().toString(36).slice(2, 8);
  return prisma.product.create({
    data: {
      id: overrides.id ?? `prod_${suffix}`,
      slug: overrides.slug ?? `product-${suffix}`,
      name: overrides.name ?? "Test Product",
      description: overrides.description ?? "A product used in automated tests.",
      category: overrides.category ?? "Desk",
      priceCents: overrides.priceCents ?? 2500,
      stock: overrides.stock ?? 5,
      imagePath: overrides.imagePath ?? "/products/mug.svg",
    },
  });
}

export async function createUser(
  overrides: Partial<{
    id: string;
    name: string;
    email: string;
    password: string;
    role: "shopper" | "admin";
  }> = {},
) {
  const suffix = Math.random().toString(36).slice(2, 8);
  return prisma.user.create({
    data: {
      id: overrides.id,
      name: overrides.name ?? "Alex Rivera",
      email: overrides.email ?? `alex.${suffix}@example.com`,
      passwordHash: await hashPassword(overrides.password ?? "MarketDemo1!"),
      role: overrides.role ?? "shopper",
    },
  });
}

export function shopperOwner(userId: string) {
  return { userId };
}

export function shopperAccess(userId: string) {
  return { role: "shopper" as const, userId };
}

export function guestAccess(guestSessionId: string) {
  return { role: "guest" as const, guestSessionId };
}

export function adminAccess() {
  return { role: "admin" as const };
}

export const customer = {
  customerName: "Alex Rivera",
  customerEmail: "alex.rivera@example.com",
};
