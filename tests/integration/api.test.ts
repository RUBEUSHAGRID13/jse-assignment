import { describe, expect, it } from "vitest";
import { POST as quoteCartRoute } from "@/app/api/cart/quote/route";
import { POST as createOrderRoute, GET as listOrdersRoute } from "@/app/api/orders/route";
import { GET as getOrderRoute } from "@/app/api/orders/[id]/route";
import { GET as listProductsRoute } from "@/app/api/products/route";
import { prisma } from "@/lib/prisma";
import { createProduct, customer } from "../helpers";

async function readJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

describe("HTTP API", () => {
  it("lists seeded-style catalog products", async () => {
    await createProduct({ name: "Harbor USB-C Hub", priceCents: 4900, stock: 6 });

    const response = await listProductsRoute();
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(Array.isArray(body.products)).toBe(true);
    expect((body.products as Array<{ name: string }>)[0]?.name).toBe("Harbor USB-C Hub");
  });

  it("returns a server-priced cart quote and ignores client prices", async () => {
    const product = await createProduct({ priceCents: 4200, stock: 3 });

    const response = await quoteCartRoute(
      new Request("http://localhost/api/cart/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ productId: product.id, quantity: 2, unitPriceCents: 1 }],
        }),
      }),
    );
    const body = await readJson(response);
    const quote = body.quote as { subtotalCents: number; totalCents: number };

    expect(response.status).toBe(200);
    expect(quote.subtotalCents).toBe(8400);
    expect(quote.totalCents).toBe(8400);
  });

  it("creates an order through the API and returns the persisted record", async () => {
    const product = await createProduct({
      name: "Ridge Laptop Stand",
      priceCents: 4200,
      stock: 2,
    });

    const createResponse = await createOrderRoute(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...customer,
          items: [{ productId: product.id, quantity: 1, unitPriceCents: 50 }],
          totalCents: 50,
        }),
      }),
    );
    const created = await readJson(createResponse);
    const order = created.order as { id: string; totalCents: number; status: string };

    expect(createResponse.status).toBe(201);
    expect(order.status).toBe("confirmed");
    expect(order.totalCents).toBe(4200);

    const detailResponse = await getOrderRoute(new Request("http://localhost/api/orders/x"), {
      params: Promise.resolve({ id: order.id }),
    });
    const detail = await readJson(detailResponse);
    expect(detailResponse.status).toBe(200);
    expect((detail.order as { id: string }).id).toBe(order.id);

    const listResponse = await listOrdersRoute(new Request("http://localhost/api/orders"));
    const list = await readJson(listResponse);
    expect((list.orders as unknown[]).length).toBe(1);

    const remaining = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(remaining.stock).toBe(1);
  });

  it("returns a clear error when checkout exceeds stock", async () => {
    const product = await createProduct({
      name: "Last Light Monitor Bar",
      stock: 1,
      priceCents: 5400,
    });

    const response = await createOrderRoute(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...customer,
          items: [{ productId: product.id, quantity: 2 }],
        }),
      }),
    );
    const body = await readJson(response);
    const error = body.error as { code: string; message: string };

    expect(response.status).toBe(409);
    expect(error.code).toBe("INSUFFICIENT_STOCK");
    expect(error.message).toContain("Last Light Monitor Bar");
  });
});
