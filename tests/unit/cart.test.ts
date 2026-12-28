import { describe, expect, it } from "vitest";
import { calculateCartTotals, clientCartSubtotal, mergeCartItems } from "@/lib/cart";
import { formatMoney, lineTotalCents } from "@/lib/money";

describe("cart calculations", () => {
  it("merges duplicate product lines before pricing", () => {
    expect(
      mergeCartItems([
        { productId: "a", quantity: 1 },
        { productId: "b", quantity: 2 },
        { productId: "a", quantity: 3 },
      ]),
    ).toEqual([
      { productId: "a", quantity: 4 },
      { productId: "b", quantity: 2 },
    ]);
  });

  it("calculates line totals, subtotal, and total from unit prices", () => {
    const totals = calculateCartTotals([
      { productId: "mug", quantity: 2, unitPriceCents: 1800 },
      { productId: "lamp", quantity: 1, unitPriceCents: 6400 },
    ]);

    expect(lineTotalCents(1800, 2)).toBe(3600);
    expect(totals).toEqual({
      subtotalCents: 10000,
      shippingCents: 0,
      totalCents: 10000,
    });
  });

  it("keeps a client-side preview subtotal aligned with the same arithmetic", () => {
    expect(
      clientCartSubtotal([
        { priceCents: 12900, quantity: 1 },
        { priceCents: 3600, quantity: 2 },
      ]),
    ).toBe(20100);
  });

  it("formats integer cents as USD", () => {
    expect(formatMoney(12900)).toBe("$129.00");
  });
});
