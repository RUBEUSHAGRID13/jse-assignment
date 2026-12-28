import { jsonError, jsonOk } from "@/lib/api";
import { confirmOrder } from "@/lib/checkout";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const order = await confirmOrder(id);
    return jsonOk({ order });
  } catch (error) {
    return jsonError(error);
  }
}
