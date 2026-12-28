import { jsonError, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { createOrder, listOrders } from "@/lib/checkout";
import { privateJson } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const orders = await listOrders(user.id);
    return privateJson(jsonOk({ orders }));
  } catch (error) {
    return privateJson(jsonError(error));
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await readJson(request);
    const order = await createOrder(body, user.id);
    return privateJson(jsonOk({ order }, 201));
  } catch (error) {
    return privateJson(jsonError(error));
  }
}
