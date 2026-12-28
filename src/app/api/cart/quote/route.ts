import { jsonError, jsonOk, readJson } from "@/lib/api";
import { quoteCart } from "@/lib/checkout";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const quote = await quoteCart(body);
    return jsonOk({ quote });
  } catch (error) {
    return jsonError(error);
  }
}
