import { createHash, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { ensureDatabaseReady } from "./db-ready";
import { isDemoEmail } from "./demo-users";
import { ConflictError, UnauthorizedError, ValidationError } from "./errors";
import { hashPassword, verifyPassword } from "./password";
import { prisma } from "./prisma";
import { demoLoginSchema, loginSchema, parseOrThrow, registerSchema } from "./validation";

export { hashPassword, verifyPassword };

export const SESSION_COOKIE = "lineate_session";
export const GUEST_COOKIE = "lineate_guest";
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const GUEST_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type UserRole = "shopper" | "admin";

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type OrderAccess =
  | { role: "admin" }
  | { role: "shopper"; userId: string }
  | { role: "guest"; guestSessionId: string }
  | { role: "anonymous" };

export type OrderOwner = { userId: string } | { guestSessionId: string };

export function shopperAccess(userId: string): OrderAccess {
  return { role: "shopper", userId };
}

export function guestAccess(guestSessionId: string): OrderAccess {
  return { role: "guest", guestSessionId };
}

export function adminAccess(): OrderAccess {
  return { role: "admin" };
}

function toRole(role: string): UserRole {
  return role === "admin" ? "admin" : "shopper";
}

export function toPublicUser(user: Pick<User, "id" | "name" | "email" | "role">): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: toRole(user.role),
  };
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function readCookie(request: Request, name: string) {
  const header = request.headers.get("cookie");
  if (!header) {
    return null;
  }

  for (const part of header.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === name) {
      return decodeURIComponent(rest.join("="));
    }
  }

  return null;
}

function buildCookie(name: string, value: string, request: Request, maxAgeSeconds: number) {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const secure = forwarded === "https" || new URL(request.url).protocol === "https:";
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function sessionCookie(token: string, request: Request, maxAgeSeconds: number) {
  return buildCookie(SESSION_COOKIE, token, request, maxAgeSeconds);
}

export function guestCookie(token: string, request: Request, maxAgeSeconds: number) {
  return buildCookie(GUEST_COOKIE, token, request, maxAgeSeconds);
}

export function clearSessionCookie(request: Request) {
  return sessionCookie("", request, 0);
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });
  return token;
}

export async function getSessionUser(request: Request): Promise<PublicUser | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) {
    return null;
  }

  await ensureDatabaseReady();
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });

  if (!session || session.expiresAt.getTime() <= Date.now()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    }
    return null;
  }

  return toPublicUser(session.user);
}

export async function requireUser(request: Request): Promise<PublicUser> {
  const user = await getSessionUser(request);
  if (!user) {
    throw new UnauthorizedError("Sign in to view or manage your orders.");
  }
  return user;
}

export async function getGuestSessionId(request: Request): Promise<string | null> {
  const token = readCookie(request, GUEST_COOKIE);
  if (!token) {
    return null;
  }

  await ensureDatabaseReady();
  const session = await prisma.guestSession.findUnique({
    where: { tokenHash: hashToken(token) },
  });

  if (!session || session.expiresAt.getTime() <= Date.now()) {
    return null;
  }

  return session.id;
}

export async function createGuestSession() {
  await ensureDatabaseReady();
  const token = randomBytes(32).toString("base64url");
  const session = await prisma.guestSession.create({
    data: {
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + GUEST_TTL_MS),
    },
  });
  return { id: session.id, token };
}

export async function resolveOrderAccess(request: Request): Promise<OrderAccess> {
  const user = await getSessionUser(request);
  if (user?.role === "admin") {
    return adminAccess();
  }
  if (user) {
    return shopperAccess(user.id);
  }

  const guestSessionId = await getGuestSessionId(request);
  if (guestSessionId) {
    return guestAccess(guestSessionId);
  }

  return { role: "anonymous" };
}

export async function resolveCheckoutOwner(request: Request): Promise<{
  owner: OrderOwner;
  guestToken: string | null;
}> {
  const user = await getSessionUser(request);
  if (user) {
    return { owner: { userId: user.id }, guestToken: null };
  }

  const existingGuestSessionId = await getGuestSessionId(request);
  if (existingGuestSessionId) {
    return { owner: { guestSessionId: existingGuestSessionId }, guestToken: null };
  }

  const created = await createGuestSession();
  return { owner: { guestSessionId: created.id }, guestToken: created.token };
}

export const GUEST_COOKIE_MAX_AGE = GUEST_TTL_MS / 1000;

export async function destroySession(request: Request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) {
    return;
  }

  await ensureDatabaseReady();
  await prisma.session.deleteMany({
    where: { tokenHash: hashToken(token) },
  });
}

export async function registerUser(rawInput: unknown) {
  const input = parseOrThrow(registerSchema, rawInput);
  await ensureDatabaseReady();
  const email = input.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError("An account with that email already exists. Sign in instead.");
  }

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email,
      passwordHash: await hashPassword(input.password),
      role: "shopper",
    },
  });

  return toPublicUser(user);
}

export async function loginUser(rawInput: unknown) {
  const input = parseOrThrow(loginSchema, rawInput);
  await ensureDatabaseReady();
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });

  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new UnauthorizedError("Email or password is incorrect.");
  }

  return toPublicUser(user);
}

export async function loginDemoUser(rawInput: unknown) {
  const input = parseOrThrow(demoLoginSchema, rawInput);
  await ensureDatabaseReady();
  const email = input.email.toLowerCase();
  if (!isDemoEmail(email)) {
    throw new ValidationError("That demo account is not available.");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new UnauthorizedError("Demo accounts are missing. Run npm run db:seed and try again.");
  }

  if (user.role === "admin") {
    throw new ValidationError("That demo account is not available.");
  }

  return toPublicUser(user);
}
