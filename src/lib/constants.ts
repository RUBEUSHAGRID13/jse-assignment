export const ORDER_STATUSES = ["pending", "confirmed", "cancelled"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const SHIPPING_CENTS = 0;
export const MAX_LINE_QUANTITY = 99;
export const CART_STORAGE_KEY = "lineate-market-cart";
