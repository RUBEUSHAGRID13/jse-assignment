import { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { quoteCart, createOrder, cancelOrder, confirmOrder, getOrderById, listOrders } from "@/lib/checkout";
import { InsufficientStockError, NotFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  createProduct,
  createUser,
  customer,
  shopperAccess,
  shopperOwner,
} from "../helpers";

describe("checkout and persistence", () => {
  it("quotes the cart from database prices and current stock", async () => {
    const mug = await createProduct({
      name: "Ember Ceramic Mug",
      priceCents: 1800,
      stock: 4,
    });
    const lamp = await createProduct({
      name: "Lumen Desk Lamp",
      priceCents: 6400,
      stock: 2,
    });

    const quote = await quoteCart({
      items: [
        { productId: mug.id, quantity: 2, unitPriceCents: 1 },
        { productId: lamp.id, quantity: 1, priceCents: 1 },
      ],
    });

    expect(quote.valid).toBe(true);
    expect(quote.subtotalCents).toBe(10000);
    expect(quote.totalCents).toBe(10000);
    expect(quote.items.map((item) => item.unitPriceCents)).toEqual([1800, 6400]);
  });

  it("creates an order, persists items, and decrements stock", async () => {
    const user = await createUser();
    const headphones = await createProduct({
      name: "Aurora Wireless Headphones",
      priceCents: 12900,
      stock: 3,
    });

    const order = await createOrder(
      {
        ...customer,
        items: [{ productId: headphones.id, quantity: 2 }],
      },
      shopperOwner(user.id),
    );

    expect(order.status).toBe("confirmed");
    expect(order.subtotalCents).toBe(25800);
    expect(order.totalCents).toBe(25800);
    expect(order.items).toHaveLength(1);
    expect(order.items[0]).toMatchObject({
      productId: headphones.id,
      productName: "Aurora Wireless Headphones",
      quantity: 2,
      unitPriceCents: 12900,
      lineTotalCents: 25800,
    });

    const persisted = await prisma.order.findUnique({
      where: { id: order.id },
      include: { items: true },
    });
    expect(persisted?.items).toHaveLength(1);
    expect(persisted?.userId).toBe(user.id);

    const updated = await prisma.product.findUniqueOrThrow({
      where: { id: headphones.id },
    });
    expect(updated.stock).toBe(1);
  });

  it("ignores tampered client prices and totals", async () => {
    const user = await createUser();
    const keyboard = await createProduct({
      name: "Keystone Mechanical Keyboard",
      priceCents: 9800,
      stock: 5,
    });

    const order = await createOrder(
      {
        ...customer,
        items: [{ productId: keyboard.id, quantity: 1, unitPriceCents: 1, priceCents: 1 }],
        subtotalCents: 1,
        totalCents: 1,
        shippingCents: 0,
      },
      shopperOwner(user.id),
    );

    expect(order.items[0].unitPriceCents).toBe(9800);
    expect(order.subtotalCents).toBe(9800);
    expect(order.totalCents).toBe(9800);
  });

  it("rejects an order that exceeds available stock and leaves inventory unchanged", async () => {
    const user = await createUser();
    const light = await createProduct({
      name: "Last Light Monitor Bar",
      priceCents: 5400,
      stock: 1,
    });

    await expect(
      createOrder(
        {
          ...customer,
          items: [{ productId: light.id, quantity: 2 }],
        },
        shopperOwner(user.id),
      ),
    ).rejects.toBeInstanceOf(InsufficientStockError);

    const unchanged = await prisma.product.findUniqueOrThrow({ where: { id: light.id } });
    expect(unchanged.stock).toBe(1);
    expect(await prisma.order.count()).toBe(0);
  });

  it("restores stock when a confirmed order is cancelled", async () => {
    const user = await createUser();
    const bottle = await createProduct({
      name: "Trail Insulated Bottle",
      priceCents: 2800,
      stock: 4,
    });

    const order = await createOrder(
      {
        ...customer,
        items: [{ productId: bottle.id, quantity: 2 }],
      },
      shopperOwner(user.id),
    );

    const cancelled = await cancelOrder(order.id, shopperAccess(user.id));
    expect(cancelled.status).toBe("cancelled");

    const restored = await prisma.product.findUniqueOrThrow({ where: { id: bottle.id } });
    expect(restored.stock).toBe(4);
  });

  it("keeps one shopper from reading or changing another shopper's order", async () => {
    const owner = await createUser({ email: "owner@example.com" });
    const other = await createUser({ email: "other@example.com" });
    const product = await createProduct({ stock: 3, priceCents: 2800 });

    const order = await createOrder(
      {
        ...customer,
        items: [{ productId: product.id, quantity: 1 }],
      },
      shopperOwner(owner.id),
    );

    await prisma.order.update({
      where: { id: order.id },
      data: { status: "pending" },
    });

    expect(await listOrders(shopperAccess(other.id))).toEqual([]);
    await expect(getOrderById(order.id, shopperAccess(other.id))).rejects.toBeInstanceOf(NotFoundError);
    await expect(confirmOrder(order.id, shopperAccess(other.id))).rejects.toBeInstanceOf(NotFoundError);
    await expect(cancelOrder(order.id, shopperAccess(other.id))).rejects.toBeInstanceOf(NotFoundError);

    const unchanged = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(unchanged.status).toBe("pending");
    expect(unchanged.userId).toBe(owner.id);

    const stock = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(stock.stock).toBe(2);
  });
});

describe("concurrent purchases", () => {
  it("allows only one of two simultaneous checkouts to buy the last item", async () => {
    const buyerOne = await createUser({ email: "one@example.com" });
    const buyerTwo = await createUser({ email: "two@example.com" });
    const product = await createProduct({
      name: "Last Light Monitor Bar",
      priceCents: 5400,
      stock: 1,
    });

    const clientA = new PrismaClient();
    const clientB = new PrismaClient();

    try {
      const results = await Promise.allSettled([
        createOrder(
          {
            customerName: "Buyer One",
            customerEmail: "one@example.com",
            items: [{ productId: product.id, quantity: 1 }],
          },
          shopperOwner(buyerOne.id),
          clientA,
        ),
        createOrder(
          {
            customerName: "Buyer Two",
            customerEmail: "two@example.com",
            items: [{ productId: product.id, quantity: 1 }],
          },
          shopperOwner(buyerTwo.id),
          clientB,
        ),
      ]);

      const fulfilled = results.filter((result) => result.status === "fulfilled");
      const rejected = results.filter((result) => result.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(await prisma.order.count()).toBe(1);

      const remaining = await prisma.product.findUniqueOrThrow({
        where: { id: product.id },
      });
      expect(remaining.stock).toBe(0);
    } finally {
      await clientA.$disconnect();
      await clientB.$disconnect();
    }
  });

  it("never lets concurrent checkouts drive stock below zero", async () => {
    const product = await createProduct({
      name: "Northline Daypack",
      priceCents: 8600,
      stock: 3,
    });

    const clients = Array.from({ length: 5 }, () => new PrismaClient());
    const buyers = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        createUser({ email: `buyer${index + 1}@example.com` }),
      ),
    );

    try {
      const results = await Promise.allSettled(
        clients.map((client, index) =>
          createOrder(
            {
              customerName: `Buyer ${index + 1}`,
              customerEmail: `buyer${index + 1}@example.com`,
              items: [{ productId: product.id, quantity: 1 }],
            },
            shopperOwner(buyers[index].id),
            client,
          ),
        ),
      );

      const succeeded = results.filter((result) => result.status === "fulfilled");
      expect(succeeded).toHaveLength(3);
      expect(await prisma.order.count()).toBe(3);

      const remaining = await prisma.product.findUniqueOrThrow({
        where: { id: product.id },
      });
      expect(remaining.stock).toBe(0);
      expect(remaining.stock).toBeGreaterThanOrEqual(0);
    } finally {
      await Promise.all(clients.map((client) => client.$disconnect()));
    }
  });
});
