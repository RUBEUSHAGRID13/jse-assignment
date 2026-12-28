import { requireIdentity } from "../../cursor/identity";

export async function requireViewer(request: Request) {
  return requireIdentity(request);
}

export function privateJson(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
