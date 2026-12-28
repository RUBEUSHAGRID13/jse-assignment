export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details: unknown;
  };
};

export class ClientApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details: unknown) {
    super(message);
    this.name = "ClientApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const data = (await response.json()) as T | ApiErrorBody;

  if (!response.ok) {
    const errorBody = data as ApiErrorBody;
    throw new ClientApiError(
      response.status,
      errorBody.error?.code ?? "REQUEST_FAILED",
      errorBody.error?.message ?? "The request failed.",
      errorBody.error?.details ?? null,
    );
  }

  return data as T;
}
