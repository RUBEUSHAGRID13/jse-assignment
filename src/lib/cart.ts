import { lineTotalCents, sumCents } from "./money";
import { SHIPPING_CENTS } from "./constants";
import type { CartItemInput } from "./validation";

export type PricedLine = {
  productId: string;
  quantity: number;
  unitPriceCents: number;
};

export type CartTotals = {
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
};

export function mergeCartItems(items: CartItemInput[]): Array<{ productId: string; quantity: number }> {
  const quantities = new Map<string, number>();

  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }

  return [...quantities.entries()].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

export function calculateCartTotals(lines: PricedLine[], shippingCents = SHIPPING_CENTS): CartTotals {
  const subtotalCents = sumCents(
    lines.map((line) => lineTotalCents(line.unitPriceCents, line.quantity)),
  );

  return {
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
  };
}

export function clientCartSubtotal(
  items: Array<{ priceCents: number; quantity: number }>,
): number {
  return sumCents(items.map((item) => lineTotalCents(item.priceCents, item.quantity)));
}
