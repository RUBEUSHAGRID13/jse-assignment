import type { PrismaClient, Product } from "@prisma/client";
import { ensureDatabaseReady } from "./db-ready";
import { prisma } from "./prisma";
import { NotFoundError } from "./errors";

export type CatalogProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  priceCents: number;
  stock: number;
  imagePath: string;
  inStock: boolean;
};

export function toCatalogProduct(product: Product): CatalogProduct {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    category: product.category,
    priceCents: product.priceCents,
    stock: product.stock,
    imagePath: product.imagePath,
    inStock: product.stock > 0,
  };
}

export async function listProducts(db: PrismaClient = prisma): Promise<CatalogProduct[]> {
  await ensureDatabaseReady();
  const products = await db.product.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  return products.map(toCatalogProduct);
}

export async function getProductById(
  id: string,
  db: PrismaClient = prisma,
): Promise<CatalogProduct> {
  await ensureDatabaseReady();
  const product = await db.product.findUnique({ where: { id } });
  if (!product) {
    throw new NotFoundError("That product could not be found.");
  }
  return toCatalogProduct(product);
}
