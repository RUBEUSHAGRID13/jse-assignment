import { jsonError, jsonOk, readJson } from "@/lib/api";
import {
  GUEST_COOKIE_MAX_AGE,
  guestCookie,
  resolveCheckoutOwner,
  resolveOrderAccess,
} from "@/lib/auth";
import { createOrder, listOrders } from "@/lib/checkout";
import { privateJson } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const access = await resolveOrderAccess(request);
    const orders = await listOrders(access);
    return privateJson(jsonOk({ orders }));
  } catch (error) {
    return privateJson(jsonError(error));
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const { owner, guestToken } = await resolveCheckoutOwner(request);
    const order = await createOrder(body, owner);
    const response = privateJson(jsonOk({ order }, 201));
    if (guestToken) {
      response.headers.set("Set-Cookie", guestCookie(guestToken, request, GUEST_COOKIE_MAX_AGE));
    }
    return response;
  } catch (error) {
    return privateJson(jsonError(error));
  }
}
