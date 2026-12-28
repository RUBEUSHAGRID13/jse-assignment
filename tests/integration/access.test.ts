import { describe, expect, it } from "vitest";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as createOrderRoute, GET as listOrdersRoute } from "@/app/api/orders/route";
import { POST as cancelOrderRoute } from "@/app/api/orders/[id]/cancel/route";
import { POST as confirmOrderRoute } from "@/app/api/orders/[id]/confirm/route";
import { GET as getOrderRoute } from "@/app/api/orders/[id]/route";
import {
  cancelOrder,
  confirmOrder,
  createOrder,
  getOrderById,
  listOrders,
} from "@/lib/checkout";
import { NotFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  adminAccess,
  createProduct,
  createUser,
  customer,
  guestAccess,
  shopperAccess,
  shopperOwner,
} from "../helpers";

async function readJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

function cookieFrom(response: Response, name: string) {
  const header = response.headers.get("set-cookie");
  if (!header || !header.includes(`${name}=`)) {
    throw new Error(`Expected a ${name} cookie.`);
  }
  const match = header
    .split(/,(?=\s*[^;]+=)/)
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!match) {
    throw new Error(`Expected a ${name} cookie.`);
  }
  return match.split(";")[0];
}

async function placeGuestOrder(productId: string, cookie?: string) {
  const response = await createOrderRoute(
    new Request("http://localhost/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify({
        customerName: "Guest Shopper",
        customerEmail: "guest.shopper@example.com",
        items: [{ productId, quantity: 1 }],
      }),
    }),
  );
  const body = await readJson(response);
  return { response, body, order: body.order as { id: string; placedAs: string } };
}

async function login(email: string) {
  const response = await loginRoute(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "MarketDemo1!" }),
    }),
  );
  expect(response.status).toBe(200);
  return cookieFrom(response, "lineate_session");
}

describe("guest checkout and admin access", () => {
  it("lets a guest place an order and scopes it to an httpOnly guest cookie", async () => {
    const product = await createProduct({ stock: 3, priceCents: 1800 });
    const { response, order } = await placeGuestOrder(product.id);
    const guestCookie = cookieFrom(response, "lineate_guest");
    const setCookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(201);
    expect(order.placedAs).toBe("guest");
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");

    const persisted = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(persisted.userId).toBeNull();
    expect(persisted.guestSessionId).toBeTruthy();

    const listResponse = await listOrdersRoute(
      new Request("http://localhost/api/orders", { headers: { cookie: guestCookie } }),
    );
    const list = await readJson(listResponse);
    expect(listResponse.status).toBe(200);
    expect((list.orders as Array<{ id: string }>).map((item) => item.id)).toEqual([order.id]);

    const detailResponse = await getOrderRoute(
      new Request("http://localhost/api/orders/x", { headers: { cookie: guestCookie } }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(detailResponse.status).toBe(200);

    await prisma.order.update({
      where: { id: order.id },
      data: { status: "pending" },
    });

    const confirmResponse = await confirmOrderRoute(
      new Request("http://localhost/api/orders/x/confirm", {
        method: "POST",
        headers: { cookie: guestCookie },
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(confirmResponse.status).toBe(200);

    const cancelResponse = await cancelOrderRoute(
      new Request("http://localhost/api/orders/x/cancel", {
        method: "POST",
        headers: { cookie: guestCookie },
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(cancelResponse.status).toBe(200);
  });

  it("keeps one guest session from seeing or changing another guest's order", async () => {
    const product = await createProduct({ stock: 4, priceCents: 2200 });
    const first = await placeGuestOrder(product.id);
    const second = await placeGuestOrder(product.id);
    const firstCookie = cookieFrom(first.response, "lineate_guest");
    const secondCookie = cookieFrom(second.response, "lineate_guest");

    expect(firstCookie).not.toBe(secondCookie);

    await prisma.order.update({
      where: { id: first.order.id },
      data: { status: "pending" },
    });

    const listResponse = await listOrdersRoute(
      new Request("http://localhost/api/orders", { headers: { cookie: secondCookie } }),
    );
    const list = await readJson(listResponse);
    expect((list.orders as Array<{ id: string }>).map((item) => item.id)).toEqual([second.order.id]);

    const detailResponse = await getOrderRoute(
      new Request("http://localhost/api/orders/x", { headers: { cookie: secondCookie } }),
      { params: Promise.resolve({ id: first.order.id }) },
    );
    expect(detailResponse.status).toBe(404);

    const confirmResponse = await confirmOrderRoute(
      new Request("http://localhost/api/orders/x/confirm", {
        method: "POST",
        headers: { cookie: secondCookie },
      }),
      { params: Promise.resolve({ id: first.order.id }) },
    );
    expect(confirmResponse.status).toBe(404);

    const cancelResponse = await cancelOrderRoute(
      new Request("http://localhost/api/orders/x/cancel", {
        method: "POST",
        headers: { cookie: secondCookie },
      }),
      { params: Promise.resolve({ id: first.order.id }) },
    );
    expect(cancelResponse.status).toBe(404);

    const unchanged = await prisma.order.findUniqueOrThrow({ where: { id: first.order.id } });
    expect(unchanged.status).toBe("pending");

    const anonymousDetail = await getOrderRoute(
      new Request("http://localhost/api/orders/x"),
      { params: Promise.resolve({ id: first.order.id }) },
    );
    expect(anonymousDetail.status).toBe(404);
  });

  it("keeps signed-in shoppers isolated from guest orders and other shoppers", async () => {
    const shopper = await createUser({ email: "shopper@example.com" });
    const other = await createUser({ email: "other.shopper@example.com" });
    const product = await createProduct({ stock: 5, priceCents: 2500 });
    const shopperCookie = await login(shopper.email);
    const otherCookie = await login(other.email);

    const shopperOrderResponse = await createOrderRoute(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: shopperCookie },
        body: JSON.stringify({
          ...customer,
          items: [{ productId: product.id, quantity: 1 }],
        }),
      }),
    );
    const shopperOrder = (await readJson(shopperOrderResponse)).order as { id: string };
    expect(shopperOrderResponse.headers.get("set-cookie")).toBeNull();

    const guest = await placeGuestOrder(product.id);
    const guestCookie = cookieFrom(guest.response, "lineate_guest");

    await prisma.order.update({
      where: { id: guest.order.id },
      data: { status: "pending" },
    });
    await prisma.order.update({
      where: { id: shopperOrder.id },
      data: { status: "pending" },
    });

    const shopperList = await readJson(
      await listOrdersRoute(
        new Request("http://localhost/api/orders", { headers: { cookie: shopperCookie } }),
      ),
    );
    expect((shopperList.orders as Array<{ id: string }>).map((item) => item.id)).toEqual([
      shopperOrder.id,
    ]);

    const guestSeesShopper = await getOrderRoute(
      new Request("http://localhost/api/orders/x", { headers: { cookie: guestCookie } }),
      { params: Promise.resolve({ id: shopperOrder.id }) },
    );
    expect(guestSeesShopper.status).toBe(404);

    const shopperSeesGuest = await getOrderRoute(
      new Request("http://localhost/api/orders/x", { headers: { cookie: shopperCookie } }),
      { params: Promise.resolve({ id: guest.order.id }) },
    );
    expect(shopperSeesGuest.status).toBe(404);

    const otherCancel = await cancelOrderRoute(
      new Request("http://localhost/api/orders/x/cancel", {
        method: "POST",
        headers: { cookie: otherCookie },
      }),
      { params: Promise.resolve({ id: shopperOrder.id }) },
    );
    expect(otherCancel.status).toBe(404);

    const guestCancelShopper = await cancelOrderRoute(
      new Request("http://localhost/api/orders/x/cancel", {
        method: "POST",
        headers: { cookie: guestCookie },
      }),
      { params: Promise.resolve({ id: shopperOrder.id }) },
    );
    expect(guestCancelShopper.status).toBe(404);

    expect(await listOrders(shopperAccess(shopper.id))).toHaveLength(1);
    await expect(getOrderById(guest.order.id, shopperAccess(shopper.id))).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("lets an admin list, view, confirm, and cancel every shopper and guest order", async () => {
    const shopper = await createUser({ email: "buyer@example.com" });
    const admin = await createUser({
      email: "admin@example.com",
      name: "Market Admin",
      role: "admin",
    });
    const product = await createProduct({ stock: 6, priceCents: 3000 });
    const shopperCookie = await login(shopper.email);
    const adminCookie = await login(admin.email);

    const shopperOrder = await createOrder(
      {
        ...customer,
        items: [{ productId: product.id, quantity: 1 }],
      },
      shopperOwner(shopper.id),
    );
    const guest = await placeGuestOrder(product.id);

    await prisma.order.update({
      where: { id: shopperOrder.id },
      data: { status: "pending" },
    });
    await prisma.order.update({
      where: { id: guest.order.id },
      data: { status: "pending" },
    });

    const adminListResponse = await listOrdersRoute(
      new Request("http://localhost/api/orders", { headers: { cookie: adminCookie } }),
    );
    const adminList = await readJson(adminListResponse);
    const adminIds = (adminList.orders as Array<{ id: string }>).map((item) => item.id).sort();
    expect(adminListResponse.status).toBe(200);
    expect(adminIds).toEqual([guest.order.id, shopperOrder.id].sort());

    const shopperList = await readJson(
      await listOrdersRoute(
        new Request("http://localhost/api/orders", { headers: { cookie: shopperCookie } }),
      ),
    );
    expect((shopperList.orders as unknown[]).length).toBe(1);

    const adminDetail = await getOrderRoute(
      new Request("http://localhost/api/orders/x", { headers: { cookie: adminCookie } }),
      { params: Promise.resolve({ id: guest.order.id }) },
    );
    expect(adminDetail.status).toBe(200);

    const adminConfirm = await confirmOrderRoute(
      new Request("http://localhost/api/orders/x/confirm", {
        method: "POST",
        headers: { cookie: adminCookie },
      }),
      { params: Promise.resolve({ id: shopperOrder.id }) },
    );
    expect(adminConfirm.status).toBe(200);

    const adminCancel = await cancelOrderRoute(
      new Request("http://localhost/api/orders/x/cancel", {
        method: "POST",
        headers: { cookie: adminCookie },
      }),
      { params: Promise.resolve({ id: guest.order.id }) },
    );
    expect(adminCancel.status).toBe(200);

    expect(await listOrders(adminAccess())).toHaveLength(2);
    expect((await getOrderById(shopperOrder.id, adminAccess())).status).toBe("confirmed");

    const guestSessionId = (
      await prisma.order.findUniqueOrThrow({ where: { id: guest.order.id } })
    ).guestSessionId;
    expect(guestSessionId).toBeTruthy();
    await expect(
      confirmOrder(guest.order.id, guestAccess(guestSessionId!)),
    ).rejects.toThrow();
    await expect(
      cancelOrder(shopperOrder.id, guestAccess(guestSessionId!)),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
