import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { User } from "@prisma/client";
import { isDemoEmail } from "./demo-users";
import { ConflictError, UnauthorizedError, ValidationError } from "./errors";
import { prisma } from "./prisma";
import { demoLoginSchema, loginSchema, parseOrThrow, registerSchema } from "./validation";

const scrypt = promisify(scryptCallback);

export const SESSION_COOKIE = "lineate_session";
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export type PublicUser = {
  id: string;
  name: string;
  email: string;
};

export function toPublicUser(user: Pick<User, "id" | "name" | "email">): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) {
    return false;
  }

  const derived = (await scrypt(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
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

export function sessionCookie(token: string, request: Request, maxAgeSeconds: number) {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const secure = forwarded === "https" || new URL(request.url).protocol === "https:";
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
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

export async function destroySession(request: Request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) {
    return;
  }

  await prisma.session.deleteMany({
    where: { tokenHash: hashToken(token) },
  });
}

export async function registerUser(rawInput: unknown) {
  const input = parseOrThrow(registerSchema, rawInput);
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
    },
  });

  return toPublicUser(user);
}

export async function loginUser(rawInput: unknown) {
  const input = parseOrThrow(loginSchema, rawInput);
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
  const email = input.email.toLowerCase();
  if (!isDemoEmail(email)) {
    throw new ValidationError("That demo account is not available.");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new UnauthorizedError("Demo accounts are missing. Run npm run db:seed and try again.");
  }

  return toPublicUser(user);
}
