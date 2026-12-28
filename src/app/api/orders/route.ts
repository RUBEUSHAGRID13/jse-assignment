import { jsonError, jsonOk, readJson } from "@/lib/api";
import { createOrder, listOrders } from "@/lib/checkout";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const orders = await listOrders();
    return jsonOk({ orders });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const order = await createOrder(body);
    return jsonOk({ order }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
