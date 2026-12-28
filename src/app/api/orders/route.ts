import { jsonError, jsonOk, readJson } from "@/lib/api";
import { createOrder, listOrders } from "@/lib/checkout";
import { privateJson, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) {
    return identity;
  }

  try {
    const orders = await listOrders();
    return privateJson(jsonOk({ orders }));
  } catch (error) {
    return privateJson(jsonError(error));
  }
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) {
    return identity;
  }

  try {
    const body = await readJson(request);
    const order = await createOrder(body);
    return privateJson(jsonOk({ order }, 201));
  } catch (error) {
    return privateJson(jsonError(error));
  }
}
