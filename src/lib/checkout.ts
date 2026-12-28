import type { Prisma, PrismaClient, Product } from "@prisma/client";
import type { OrderAccess, OrderOwner } from "./auth";
import { calculateCartTotals, mergeCartItems } from "./cart";
import { SHIPPING_CENTS } from "./constants";
import {
  EmptyCartError,
  InsufficientStockError,
  InvalidStatusError,
  NotFoundError,
  ProductUnavailableError,
  ValidationError,
  type StockIssue,
} from "./errors";
import { lineTotalCents } from "./money";
import { ensureDatabaseReady } from "./db-ready";
import { configureSqlite, prisma } from "./prisma";
import { withSqliteRetry, withSqliteWriteLock } from "./sqlite-lock";
import {
  cartQuoteSchema,
  createOrderSchema,
  parseOrThrow,
  type CartItemInput,
} from "./validation";

type DbClient = PrismaClient | Prisma.TransactionClient;

export type QuotedLine = {
  productId: string;
  slug: string;
  name: string;
  imagePath: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  availableStock: number;
  inStock: boolean;
};

export type CartQuote = {
  items: QuotedLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  valid: boolean;
  issues: StockIssue[];
};

export type OrderRecord = {
  id: string;
  status: string;
  customerName: string;
  customerEmail: string;
  placedAs: "account" | "guest";
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    productId: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
};

function serializeOrder(order: {
  id: string;
  userId: string | null;
  guestSessionId: string | null;
  status: string;
  customerName: string;
  customerEmail: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    id: string;
    productId: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
}): OrderRecord {
  return {
    id: order.id,
    status: order.status,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    placedAs: order.guestSessionId && !order.userId ? "guest" : "account",
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents: item.lineTotalCents,
    })),
  };
}

function accessWhere(access: OrderAccess, id?: string): Prisma.OrderWhereInput {
  if (access.role === "admin") {
    return id ? { id } : {};
  }
  if (access.role === "shopper") {
    return { ...(id ? { id } : {}), userId: access.userId };
  }
  if (access.role === "guest") {
    return { ...(id ? { id } : {}), guestSessionId: access.guestSessionId };
  }
  return { id: "__no_access__" };
}

function ownerData(owner: OrderOwner) {
  if ("userId" in owner && owner.userId) {
    return { userId: owner.userId, guestSessionId: null };
  }
  if ("guestSessionId" in owner && owner.guestSessionId) {
    return { userId: null, guestSessionId: owner.guestSessionId };
  }
  throw new ValidationError("An order must belong to a shopper or a guest session.");
}

async function loadProductsById(db: DbClient, productIds: string[]) {
  const products = await db.product.findMany({
    where: { id: { in: productIds } },
  });
  return new Map(products.map((product) => [product.id, product]));
}

function quoteFromProducts(
  items: Array<{ productId: string; quantity: number }>,
  products: Map<string, Product>,
): CartQuote {
  const issues: StockIssue[] = [];
  const quotedItems: QuotedLine[] = [];

  for (const item of items) {
    const product = products.get(item.productId);
    if (!product) {
      throw new ProductUnavailableError(item.productId);
    }

    if (item.quantity > product.stock) {
      issues.push({
        productId: product.id,
        productName: product.name,
        requested: item.quantity,
        available: product.stock,
      });
    }

    quotedItems.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imagePath: product.imagePath,
      quantity: item.quantity,
      unitPriceCents: product.priceCents,
      lineTotalCents: lineTotalCents(product.priceCents, item.quantity),
      availableStock: product.stock,
      inStock: product.stock > 0,
    });
  }

  const totals = calculateCartTotals(quotedItems, SHIPPING_CENTS);

  return {
    items: quotedItems,
    ...totals,
    valid: issues.length === 0,
    issues,
  };
}

export async function quoteCart(
  rawInput: unknown,
  db: PrismaClient = prisma,
): Promise<CartQuote> {
  const input = parseOrThrow(cartQuoteSchema, rawInput);
  await ensureDatabaseReady();
  const merged = mergeCartItems(input.items);

  if (merged.length === 0) {
    return {
      items: [],
      subtotalCents: 0,
      shippingCents: SHIPPING_CENTS,
      totalCents: SHIPPING_CENTS,
      valid: true,
      issues: [],
    };
  }

  const products = await loadProductsById(
    db,
    merged.map((item) => item.productId),
  );
  return quoteFromProducts(merged, products);
}

async function decrementStockOrThrow(
  tx: Prisma.TransactionClient,
  product: Product,
  quantity: number,
) {
  const result = await tx.product.updateMany({
    where: {
      id: product.id,
      stock: { gte: quantity },
    },
    data: {
      stock: { decrement: quantity },
    },
  });

  if (result.count !== 1) {
    const latest = await tx.product.findUnique({ where: { id: product.id } });
    throw new InsufficientStockError([
      {
        productId: product.id,
        productName: product.name,
        requested: quantity,
        available: latest?.stock ?? 0,
      },
    ]);
  }
}

export async function createOrder(
  rawInput: unknown,
  owner: OrderOwner,
  db: PrismaClient = prisma,
): Promise<OrderRecord> {
  const input = parseOrThrow(createOrderSchema, rawInput);
  await ensureDatabaseReady();
  const merged = mergeCartItems(input.items);

  if (merged.length === 0) {
    throw new EmptyCartError();
  }

  for (const item of merged) {
    if (item.quantity > 99) {
      throw new ValidationError("Quantity cannot exceed 99.");
    }
  }

  const order = await withSqliteWriteLock(() =>
    withSqliteRetry(async () => {
      await configureSqlite(db);

      return db.$transaction(
        async (tx) => {
          const products = await loadProductsById(
            tx,
            merged.map((item) => item.productId),
          );
          const quote = quoteFromProducts(merged, products);

          if (!quote.valid) {
            throw new InsufficientStockError(quote.issues);
          }

          for (const line of quote.items) {
            const product = products.get(line.productId);
            if (!product) {
              throw new ProductUnavailableError(line.productId);
            }
            await decrementStockOrThrow(tx, product, line.quantity);
          }

          return tx.order.create({
            data: {
              ...ownerData(owner),
              status: "confirmed",
              customerName: input.customerName,
              customerEmail: input.customerEmail.toLowerCase(),
              subtotalCents: quote.subtotalCents,
              shippingCents: quote.shippingCents,
              totalCents: quote.totalCents,
              items: {
                create: quote.items.map((line) => ({
                  productId: line.productId,
                  productName: line.name,
                  quantity: line.quantity,
                  unitPriceCents: line.unitPriceCents,
                  lineTotalCents: line.lineTotalCents,
                })),
              },
            },
            include: { items: true },
          });
        },
        {
          maxWait: 15000,
          timeout: 15000,
        },
      );
    }),
  );

  return serializeOrder(order);
}

export async function listOrders(
  access: OrderAccess,
  db: PrismaClient = prisma,
): Promise<OrderRecord[]> {
  await ensureDatabaseReady();
  if (access.role === "anonymous") {
    return [];
  }

  const orders = await db.order.findMany({
    where: accessWhere(access),
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return orders.map(serializeOrder);
}

async function findAccessibleOrder(
  db: DbClient,
  id: string,
  access: OrderAccess,
) {
  const order = await db.order.findFirst({
    where: accessWhere(access, id),
    include: { items: true },
  });

  if (!order) {
    throw new NotFoundError("That order could not be found.");
  }

  return order;
}

export async function getOrderById(
  id: string,
  access: OrderAccess,
  db: PrismaClient = prisma,
): Promise<OrderRecord> {
  await ensureDatabaseReady();
  return serializeOrder(await findAccessibleOrder(db, id, access));
}

export async function cancelOrder(
  id: string,
  access: OrderAccess,
  db: PrismaClient = prisma,
): Promise<OrderRecord> {
  await ensureDatabaseReady();
  const order = await withSqliteWriteLock(() =>
    withSqliteRetry(async () => {
      await configureSqlite(db);

      return db.$transaction(
        async (tx) => {
          const existing = await findAccessibleOrder(tx, id, access);

          if (existing.status === "cancelled") {
            throw new InvalidStatusError("This order is already cancelled.");
          }

          if (existing.status !== "pending" && existing.status !== "confirmed") {
            throw new InvalidStatusError("This order cannot be cancelled.");
          }

          const updated = await tx.order.updateMany({
            where: {
              ...accessWhere(access, id),
              status: { in: ["pending", "confirmed"] },
            },
            data: { status: "cancelled" },
          });

          if (updated.count !== 1) {
            throw new InvalidStatusError("This order could not be cancelled.");
          }

          for (const item of existing.items) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }

          return tx.order.findUniqueOrThrow({
            where: { id },
            include: { items: true },
          });
        },
        {
          maxWait: 15000,
          timeout: 15000,
        },
      );
    }),
  );

  return serializeOrder(order);
}

export async function confirmOrder(
  id: string,
  access: OrderAccess,
  db: PrismaClient = prisma,
): Promise<OrderRecord> {
  await ensureDatabaseReady();
  const order = await db.$transaction(async (tx) => {
    const existing = await findAccessibleOrder(tx, id, access);

    if (existing.status !== "pending") {
      throw new InvalidStatusError("Only pending orders can be confirmed.");
    }

    const updated = await tx.order.updateMany({
      where: { ...accessWhere(access, id), status: "pending" },
      data: { status: "confirmed" },
    });

    if (updated.count !== 1) {
      throw new InvalidStatusError("This order could not be confirmed.");
    }

    return tx.order.findUniqueOrThrow({
      where: { id },
      include: { items: true },
    });
  });

  return serializeOrder(order);
}

export function ignoreClientPricing(items: CartItemInput[]) {
  return items.map(({ productId, quantity }) => ({ productId, quantity }));
}
