import { jsonError, jsonOk } from "@/lib/api";
import { resolveOrderAccess } from "@/lib/auth";
import { cancelOrder } from "@/lib/checkout";
import { privateJson } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const access = await resolveOrderAccess(request);
    const { id } = await context.params;
    const order = await cancelOrder(id, access);
    return privateJson(jsonOk({ order }));
  } catch (error) {
    return privateJson(jsonError(error));
  }
}
