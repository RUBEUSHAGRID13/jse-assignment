import { jsonError, readJson } from "@/lib/api";
import { registerUser } from "@/lib/auth";
import { signedInResponse } from "@/lib/session-response";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await registerUser(await readJson(request));
    return signedInResponse(request, user, 201);
  } catch (error) {
    return jsonError(error);
  }
}
