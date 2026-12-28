import { destroySession } from "@/lib/auth";
import { signedOutResponse } from "@/lib/session-response";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await destroySession(request);
  return signedOutResponse(request);
}
