import { z } from "zod";
import { MAX_LINE_QUANTITY } from "./constants";
import { ValidationError } from "./errors";

export const cartItemSchema = z.object({
  productId: z.string().trim().min(1, "Each cart item needs a product id."),
  quantity: z
    .number()
    .int("Quantity must be a whole number.")
    .positive("Quantity must be at least 1.")
    .max(MAX_LINE_QUANTITY, `Quantity cannot exceed ${MAX_LINE_QUANTITY}.`),
  unitPriceCents: z.number().optional(),
  priceCents: z.number().optional(),
});

export const cartQuoteSchema = z.object({
  items: z.array(cartItemSchema).max(50, "A cart cannot contain more than 50 lines."),
});

export const createOrderSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Enter the name that should appear on the order.")
    .max(80, "Name is too long."),
  customerEmail: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(120, "Email is too long."),
  items: z
    .array(cartItemSchema)
    .min(1, "Your cart is empty. Add at least one item before checking out.")
    .max(50, "A cart cannot contain more than 50 lines."),
  subtotalCents: z.number().optional(),
  totalCents: z.number().optional(),
  shippingCents: z.number().optional(),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter the name that should appear on your account.")
    .max(80, "Name is too long."),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(120, "Email is too long."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72, "Password is too long."),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(120, "Email is too long."),
  password: z.string().min(1, "Enter your password.").max(72, "Password is too long."),
});

export const demoLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(120, "Email is too long."),
});

export type CartItemInput = z.infer<typeof cartItemSchema>;
export type CartQuoteInput = z.infer<typeof cartQuoteSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new ValidationError(firstIssue?.message ?? "The request is invalid.", {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}
