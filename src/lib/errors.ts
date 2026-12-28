export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "EMPTY_CART"
  | "INSUFFICIENT_STOCK"
  | "PRODUCT_UNAVAILABLE"
  | "INVALID_STATUS"
  | "CONFLICT"
  | "UNAUTHORIZED";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super("VALIDATION_ERROR", message, 400, details);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super("NOT_FOUND", message, 404);
    this.name = "NotFoundError";
  }
}

export class EmptyCartError extends AppError {
  constructor() {
    super("EMPTY_CART", "Your cart is empty. Add at least one item before checking out.", 400);
    this.name = "EmptyCartError";
  }
}

export type StockIssue = {
  productId: string;
  productName: string;
  requested: number;
  available: number;
};

export class InsufficientStockError extends AppError {
  constructor(issues: StockIssue[]) {
    const message =
      issues.length === 1
        ? stockIssueMessage(issues[0])
        : "Some items in your cart exceed the available stock.";
    super("INSUFFICIENT_STOCK", message, 409, { issues });
    this.name = "InsufficientStockError";
  }
}

export class ProductUnavailableError extends AppError {
  constructor(productId: string) {
    super(
      "PRODUCT_UNAVAILABLE",
      "A product in your cart is no longer available.",
      409,
      { productId },
    );
    this.name = "ProductUnavailableError";
  }
}

export class InvalidStatusError extends AppError {
  constructor(message: string) {
    super("INVALID_STATUS", message, 409);
    this.name = "InvalidStatusError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Sign in to continue.") {
    super("UNAUTHORIZED", message, 401);
    this.name = "UnauthorizedError";
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super("CONFLICT", message, 409);
    this.name = "ConflictError";
  }
}

export function stockIssueMessage(issue: StockIssue): string {
  if (issue.available <= 0) {
    return `${issue.productName} is out of stock.`;
  }
  if (issue.available === 1) {
    return `Only 1 unit of ${issue.productName} is available.`;
  }
  return `Only ${issue.available} units of ${issue.productName} are available.`;
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
