import { jsonError, jsonOk } from "@/lib/api";
import { listProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const products = await listProducts();
    return jsonOk({ products });
  } catch (error) {
    return jsonError(error);
  }
}
