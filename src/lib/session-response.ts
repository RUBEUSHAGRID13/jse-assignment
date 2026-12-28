import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  createSession,
  sessionCookie,
  type PublicUser,
} from "./auth";

const SESSION_MAX_AGE = 14 * 24 * 60 * 60;

export async function signedInResponse(
  request: Request,
  user: PublicUser,
  status = 200,
) {
  const token = await createSession(user.id);
  const response = NextResponse.json({ user }, { status });
  response.headers.set("Set-Cookie", sessionCookie(token, request, SESSION_MAX_AGE));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function signedOutResponse(request: Request) {
  const response = NextResponse.json({ user: null });
  response.headers.set("Set-Cookie", clearSessionCookie(request));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
