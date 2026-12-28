import { jsonError, jsonOk } from "@/lib/api";
import { getProductById } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const product = await getProductById(id);
    return jsonOk({ product });
  } catch (error) {
    return jsonError(error);
  }
}
