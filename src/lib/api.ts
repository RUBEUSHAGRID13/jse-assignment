import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isAppError, ValidationError } from "./errors";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function privateJson(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function jsonError(error: unknown) {
  if (isAppError(error)) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? null,
        },
      },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    const validationError = new ValidationError(
      error.issues[0]?.message ?? "The request is invalid.",
    );
    return jsonError(validationError);
  }

  console.error(error);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong. Please try again.",
        details: null,
      },
    },
    { status: 500 },
  );
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
}
