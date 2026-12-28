import { jsonError, readJson } from "@/lib/api";
import { loginDemoUser } from "@/lib/auth";
import { signedInResponse } from "@/lib/session-response";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await loginDemoUser(await readJson(request));
    return signedInResponse(request, user);
  } catch (error) {
    return jsonError(error);
  }
}
