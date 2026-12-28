import { jsonError, jsonOk, privateJson } from "@/lib/api";
import { resolveOrderAccess } from "@/lib/auth";
import { confirmOrder } from "@/lib/checkout";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const access = await resolveOrderAccess(request);
    const { id } = await context.params;
    const order = await confirmOrder(id, access);
    return privateJson(jsonOk({ order }));
  } catch (error) {
    return privateJson(jsonError(error));
  }
}
