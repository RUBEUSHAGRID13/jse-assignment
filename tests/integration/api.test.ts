import { describe, expect, it } from "vitest";
import { POST as demoLoginRoute } from "@/app/api/auth/demo/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { POST as quoteCartRoute } from "@/app/api/cart/quote/route";
import { POST as createOrderRoute, GET as listOrdersRoute } from "@/app/api/orders/route";
import { POST as cancelOrderRoute } from "@/app/api/orders/[id]/cancel/route";
import { POST as confirmOrderRoute } from "@/app/api/orders/[id]/confirm/route";
import { GET as getOrderRoute } from "@/app/api/orders/[id]/route";
import { GET as listProductsRoute } from "@/app/api/products/route";
import { prisma } from "@/lib/prisma";
import { createProduct, createUser, customer } from "../helpers";

async function readJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

function cookieFrom(response: Response) {
  const header = response.headers.get("set-cookie");
  if (!header) {
    throw new Error("Expected a session cookie.");
  }
  return header.split(";")[0];
}

async function register(email: string, name = "Alex Rivera") {
  const response = await registerRoute(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password: "MarketDemo1!",
      }),
    }),
  );
  expect(response.status).toBe(201);
  return cookieFrom(response);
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
    const cookie = await register("alex.rivera@example.com");
    const product = await createProduct({
      name: "Ridge Laptop Stand",
      priceCents: 4200,
      stock: 2,
    });

    const createResponse = await createOrderRoute(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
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

    const detailResponse = await getOrderRoute(
      new Request("http://localhost/api/orders/x", { headers: { cookie } }),
      { params: Promise.resolve({ id: order.id }) },
    );
    const detail = await readJson(detailResponse);
    expect(detailResponse.status).toBe(200);
    expect((detail.order as { id: string }).id).toBe(order.id);

    const listResponse = await listOrdersRoute(
      new Request("http://localhost/api/orders", { headers: { cookie } }),
    );
    const list = await readJson(listResponse);
    expect((list.orders as unknown[]).length).toBe(1);

    const remaining = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(remaining.stock).toBe(1);
  });

  it("returns a clear error when checkout exceeds stock", async () => {
    const cookie = await register("stock.buyer@example.com");
    const product = await createProduct({
      name: "Last Light Monitor Bar",
      stock: 1,
      priceCents: 5400,
    });

    const response = await createOrderRoute(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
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

  it("lets a visitor with no guest session see an empty order list", async () => {
    const response = await listOrdersRoute(new Request("http://localhost/api/orders"));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body.orders).toEqual([]);
  });

  it("hides another shopper's order from list, detail, confirm, and cancel", async () => {
    const ownerCookie = await register("owner@example.com", "Owner Shopper");
    const otherCookie = await register("other@example.com", "Other Shopper");
    const product = await createProduct({ stock: 4, priceCents: 1800 });

    const createResponse = await createOrderRoute(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: ownerCookie },
        body: JSON.stringify({
          ...customer,
          items: [{ productId: product.id, quantity: 1 }],
        }),
      }),
    );
    const created = await readJson(createResponse);
    const order = created.order as { id: string };
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "pending" },
    });

    const listResponse = await listOrdersRoute(
      new Request("http://localhost/api/orders", { headers: { cookie: otherCookie } }),
    );
    const list = await readJson(listResponse);
    expect(listResponse.status).toBe(200);
    expect(list.orders).toEqual([]);

    const detailResponse = await getOrderRoute(
      new Request("http://localhost/api/orders/x", { headers: { cookie: otherCookie } }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(detailResponse.status).toBe(404);

    const confirmResponse = await confirmOrderRoute(
      new Request("http://localhost/api/orders/x/confirm", {
        method: "POST",
        headers: { cookie: otherCookie },
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(confirmResponse.status).toBe(404);

    const cancelResponse = await cancelOrderRoute(
      new Request("http://localhost/api/orders/x/cancel", {
        method: "POST",
        headers: { cookie: otherCookie },
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(cancelResponse.status).toBe(404);

    const unchanged = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(unchanged.status).toBe("pending");

    const ownerConfirm = await confirmOrderRoute(
      new Request("http://localhost/api/orders/x/confirm", {
        method: "POST",
        headers: { cookie: ownerCookie },
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(ownerConfirm.status).toBe(200);
  });

  it("signs in with email and password and rejects a wrong password", async () => {
    await createUser({
      email: "maya.chen@example.com",
      name: "Maya Chen",
      password: "MarketDemo1!",
    });

    const failed = await loginRoute(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "maya.chen@example.com",
          password: "wrong-password",
        }),
      }),
    );
    expect(failed.status).toBe(401);

    const success = await loginRoute(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "maya.chen@example.com",
          password: "MarketDemo1!",
        }),
      }),
    );
    const body = await readJson(success);
    expect(success.status).toBe(200);
    expect((body.user as { email: string }).email).toBe("maya.chen@example.com");
    expect(success.headers.get("set-cookie")).toContain("lineate_session=");
  });

  it("allows one-click sign in only for seeded demo emails", async () => {
    await createUser({
      id: "user_jordan_hale",
      email: "jordan.hale@example.com",
      name: "Jordan Hale",
    });

    const denied = await demoLoginRoute(
      new Request("http://localhost/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "someone@example.com" }),
      }),
    );
    expect(denied.status).toBe(400);

    const allowed = await demoLoginRoute(
      new Request("http://localhost/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "jordan.hale@example.com" }),
      }),
    );
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("set-cookie")).toContain("lineate_session=");
  });

  it("rejects passwordless demo sign in for the admin account", async () => {
    await createUser({
      id: "user_market_admin",
      email: "admin@example.com",
      name: "Market Admin",
      role: "admin",
    });

    const denied = await demoLoginRoute(
      new Request("http://localhost/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "admin@example.com" }),
      }),
    );
    expect(denied.status).toBe(400);

    const success = await loginRoute(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "admin@example.com",
          password: "MarketDemo1!",
        }),
      }),
    );
    const body = await readJson(success);
    expect(success.status).toBe(200);
    expect((body.user as { role: string }).role).toBe("admin");
    expect(success.headers.get("set-cookie")).toContain("lineate_session=");
  });
});
