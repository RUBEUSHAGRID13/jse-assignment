import type { PrismaClient } from "@prisma/client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "./demo-users";
import { hashPassword } from "./password";

export const SEED_PRODUCTS = [
  {
    id: "prod_aurora_headphones",
    slug: "aurora-wireless-headphones",
    name: "Aurora Wireless Headphones",
    description:
      "Over-ear headphones with 30-hour battery life, soft memory-foam cups, and a fold-flat travel case.",
    category: "Audio",
    priceCents: 12900,
    stock: 8,
    imagePath: "/products/headphones.svg",
  },
  {
    id: "prod_clearview_webcam",
    slug: "clearview-webcam",
    name: "Clearview Webcam",
    description:
      "1080p webcam with a privacy shutter, dual mics, and a clip that sits cleanly on a laptop or monitor.",
    category: "Audio",
    priceCents: 7200,
    stock: 7,
    imagePath: "/products/webcam.svg",
  },
  {
    id: "prod_keystone_keyboard",
    slug: "keystone-mechanical-keyboard",
    name: "Keystone Mechanical Keyboard",
    description:
      "Compact 75% keyboard with tactile switches, a solid aluminum plate, and USB-C connectivity.",
    category: "Desk",
    priceCents: 9800,
    stock: 12,
    imagePath: "/products/keyboard.svg",
  },
  {
    id: "prod_drift_mouse",
    slug: "drift-wireless-mouse",
    name: "Drift Wireless Mouse",
    description:
      "Quiet wireless mouse with a sculpted grip, silent clicks, and a rechargeable battery.",
    category: "Desk",
    priceCents: 3600,
    stock: 14,
    imagePath: "/products/mouse.svg",
  },
  {
    id: "prod_ridge_stand",
    slug: "ridge-laptop-stand",
    name: "Ridge Laptop Stand",
    description:
      "Aluminum laptop stand that lifts the screen to eye level and leaves room for a keyboard underneath.",
    category: "Desk",
    priceCents: 4200,
    stock: 10,
    imagePath: "/products/stand.svg",
  },
  {
    id: "prod_monitor_bar",
    slug: "last-light-monitor-bar",
    name: "Last Light Monitor Bar",
    description:
      "Slim monitor light that reduces glare on the desk without washing out the screen. Limited remaining stock.",
    category: "Desk",
    priceCents: 5400,
    stock: 1,
    imagePath: "/products/lightbar.svg",
  },
  {
    id: "prod_harbor_hub",
    slug: "harbor-usb-c-hub",
    name: "Harbor USB-C Hub",
    description:
      "Seven-port USB-C hub with HDMI, SD card reader, and 100W pass-through charging.",
    category: "Accessories",
    priceCents: 4900,
    stock: 15,
    imagePath: "/products/hub.svg",
  },
  {
    id: "prod_lumen_lamp",
    slug: "lumen-desk-lamp",
    name: "Lumen Desk Lamp",
    description:
      "Adjustable desk lamp with warm and cool light modes and a weighted base that stays put.",
    category: "Home",
    priceCents: 6400,
    stock: 6,
    imagePath: "/products/lamp.svg",
  },
  {
    id: "prod_ember_mug",
    slug: "ember-ceramic-mug",
    name: "Ember Ceramic Mug",
    description:
      "Hand-glazed 12 oz ceramic mug with a comfortable handle and a satin finish.",
    category: "Home",
    priceCents: 1800,
    stock: 24,
    imagePath: "/products/mug.svg",
  },
  {
    id: "prod_trail_bottle",
    slug: "trail-insulated-bottle",
    name: "Trail Insulated Bottle",
    description:
      "Double-wall stainless bottle that keeps drinks cold for a full workday. Leakproof lid.",
    category: "Home",
    priceCents: 2800,
    stock: 18,
    imagePath: "/products/bottle.svg",
  },
  {
    id: "prod_field_notes",
    slug: "field-notes-notebook-set",
    name: "Field Notes Notebook Set",
    description:
      "Three pocket notebooks with dotted pages, stitched spines, and recycled paper covers.",
    category: "Stationery",
    priceCents: 1600,
    stock: 30,
    imagePath: "/products/notebooks.svg",
  },
  {
    id: "prod_northline_pack",
    slug: "northline-daypack",
    name: "Northline Daypack",
    description:
      "Everyday backpack with a padded laptop sleeve, water-resistant fabric, and a luggage pass-through.",
    category: "Carry",
    priceCents: 8600,
    stock: 5,
    imagePath: "/products/daypack.svg",
  },
  {
    id: "prod_archive_folio",
    slug: "archive-leather-folio",
    name: "Archive Leather Folio",
    description:
      "Slim leather folio for a notebook and cards. Currently sold out and shown so stock limits are visible.",
    category: "Carry",
    priceCents: 4800,
    stock: 0,
    imagePath: "/products/folio.svg",
  },
] as const;

export async function ensureDemoAccounts(prisma: PrismaClient) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  for (const account of DEMO_ACCOUNTS) {
    await prisma.user.upsert({
      where: { email: account.email },
      update: {
        name: account.name,
        role: account.role,
      },
      create: {
        id: account.id,
        name: account.name,
        email: account.email,
        passwordHash,
        role: account.role,
      },
    });
  }
}

export async function seedDatabase(
  prisma: PrismaClient,
  options: { reset?: boolean } = {},
) {
  if (options.reset) {
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.guestSession.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.product.deleteMany();
  }

  for (const product of SEED_PRODUCTS) {
    await prisma.product.create({ data: product });
  }

  await ensureDemoAccounts(prisma);

  await prisma.order.create({
    data: {
      id: "order_seed_confirmed",
      userId: "user_maya_chen",
      status: "confirmed",
      customerName: "Maya Chen",
      customerEmail: "maya.chen@example.com",
      subtotalCents: 16500,
      shippingCents: 0,
      totalCents: 16500,
      items: {
        create: [
          {
            productId: "prod_aurora_headphones",
            productName: "Aurora Wireless Headphones",
            quantity: 1,
            unitPriceCents: 12900,
            lineTotalCents: 12900,
          },
          {
            productId: "prod_drift_mouse",
            productName: "Drift Wireless Mouse",
            quantity: 1,
            unitPriceCents: 3600,
            lineTotalCents: 3600,
          },
        ],
      },
    },
  });

  await prisma.product.update({
    where: { id: "prod_aurora_headphones" },
    data: { stock: { decrement: 1 } },
  });
  await prisma.product.update({
    where: { id: "prod_drift_mouse" },
    data: { stock: { decrement: 1 } },
  });

  await prisma.order.create({
    data: {
      id: "order_seed_pending",
      userId: "user_jordan_hale",
      status: "pending",
      customerName: "Jordan Hale",
      customerEmail: "jordan.hale@example.com",
      subtotalCents: 6400,
      shippingCents: 0,
      totalCents: 6400,
      items: {
        create: [
          {
            productId: "prod_lumen_lamp",
            productName: "Lumen Desk Lamp",
            quantity: 1,
            unitPriceCents: 6400,
            lineTotalCents: 6400,
          },
        ],
      },
    },
  });

  await prisma.product.update({
    where: { id: "prod_lumen_lamp" },
    data: { stock: { decrement: 1 } },
  });

  await prisma.order.create({
    data: {
      id: "order_seed_cancelled",
      userId: "user_samira_ortiz",
      status: "cancelled",
      customerName: "Samira Ortiz",
      customerEmail: "samira.ortiz@example.com",
      subtotalCents: 1800,
      shippingCents: 0,
      totalCents: 1800,
      items: {
        create: [
          {
            productId: "prod_ember_mug",
            productName: "Ember Ceramic Mug",
            quantity: 1,
            unitPriceCents: 1800,
            lineTotalCents: 1800,
          },
        ],
      },
    },
  });
}
