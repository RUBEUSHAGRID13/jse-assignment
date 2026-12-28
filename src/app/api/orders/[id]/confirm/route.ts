import { jsonError, jsonOk } from "@/lib/api";
import { confirmOrder } from "@/lib/checkout";
import { privateJson, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) {
    return identity;
  }

  try {
    const { id } = await context.params;
    const order = await confirmOrder(id);
    return privateJson(jsonOk({ order }));
  } catch (error) {
    return privateJson(jsonError(error));
  }
}
