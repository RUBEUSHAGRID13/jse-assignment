export const DEMO_PASSWORD = "MarketDemo1!";

export const DEMO_USERS = [
  {
    id: "user_maya_chen",
    name: "Maya Chen",
    email: "maya.chen@example.com",
    note: "Has a confirmed order with headphones and a mouse.",
  },
  {
    id: "user_jordan_hale",
    name: "Jordan Hale",
    email: "jordan.hale@example.com",
    note: "Has a pending desk lamp order you can confirm or cancel.",
  },
  {
    id: "user_samira_ortiz",
    name: "Samira Ortiz",
    email: "samira.ortiz@example.com",
    note: "Has a cancelled mug order.",
  },
] as const;

export function isDemoEmail(email: string) {
  return DEMO_USERS.some((user) => user.email === email.trim().toLowerCase());
}
