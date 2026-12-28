import { jsonError, jsonOk } from "@/lib/api";
import { getOrderById } from "@/lib/checkout";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const order = await getOrderById(id);
    return jsonOk({ order });
  } catch (error) {
    return jsonError(error);
  }
}
