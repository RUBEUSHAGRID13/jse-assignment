export const DEMO_PASSWORD = "MarketDemo1!";

export const DEMO_USERS = [
  {
    id: "user_maya_chen",
    name: "Maya Chen",
    email: "maya.chen@example.com",
    role: "shopper",
    note: "Has a confirmed order with headphones and a mouse.",
  },
  {
    id: "user_jordan_hale",
    name: "Jordan Hale",
    email: "jordan.hale@example.com",
    role: "shopper",
    note: "Has a pending desk lamp order you can confirm or cancel.",
  },
  {
    id: "user_samira_ortiz",
    name: "Samira Ortiz",
    email: "samira.ortiz@example.com",
    role: "shopper",
    note: "Has a cancelled mug order.",
  },
] as const;

export const DEMO_ADMIN = {
  id: "user_market_admin",
  name: "Market Admin",
  email: "admin@example.com",
  role: "admin",
  note: "Can view, confirm, and cancel every shopper and guest order.",
} as const;

export const DEMO_ACCOUNTS = [...DEMO_USERS, DEMO_ADMIN];

export function isDemoEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  return DEMO_ACCOUNTS.some((user) => user.email === normalized);
}
