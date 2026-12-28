import { prisma } from "@/lib/prisma";

export async function resetDatabase() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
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

export const customer = {
  customerName: "Alex Rivera",
  customerEmail: "alex.rivera@example.com",
};
