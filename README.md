# Lineate Market — Mini E-commerce Checkout

A full-stack checkout app for the Lineate Junior Software Engineer assignment. Shoppers can browse a catalog, manage a cart, and place orders that are priced and stored on the server.

The app also includes the optional assignment items: inventory checks, oversell protection, order statuses, concurrent checkout handling, database transactions, and server-side price validation.

## What it does

- Browse products with price and remaining stock.
- Add, remove, and change cart quantities.
- See subtotal and total from current catalog prices.
- Place an order as a guest or as a signed-in shopper.
- Persist orders and order items in SQLite.
- Confirm a pending order, or cancel an order and restore stock.

Checkout never trusts client prices. `POST /api/cart/quote` and `POST /api/orders` load products from the database and calculate totals on the server. Order creation runs in a transaction and decrements stock only when enough units remain, so two checkouts cannot buy the last unit.

Guests can check out without an account. Signed-in shoppers see only their own orders. The demo admin can review every order.

## Prerequisites

- Node.js 20.9 or newer
- npm 10 or newer

No separate database server is required.

## Local setup

Copy `.env.example` to `.env`, then run:

```bash
npm install
npm run setup
npm run dev
```

`npm run setup` generates the Prisma client, applies migrations, and seeds the catalog, demo accounts, and example orders.

Open [http://localhost:3000](http://localhost:3000).

Useful commands:

```bash
npm run db:migrate    # apply migrations
npm run db:seed       # reset sample catalog, demo accounts, and example orders
npm run db:reset      # drop, migrate, and seed
npm test              # unit and integration tests
npm run build         # production build
npm start             # serve the production build
npm run zip           # write mini-ecommerce-checkout.zip
```

## Demo accounts

Open [http://localhost:3000/login](http://localhost:3000/login). Every demo account uses the password `MarketDemo1!`. Shopper accounts can also sign in with one click.

| Role | Name | Email | What to try |
| --- | --- | --- | --- |
| Admin | Market Admin | `admin@example.com` | See every order, then confirm or cancel |
| Shopper | Maya Chen | `maya.chen@example.com` | Confirmed headphones and mouse |
| Shopper | Jordan Hale | `jordan.hale@example.com` | Pending desk lamp |
| Shopper | Samira Ortiz | `samira.ortiz@example.com` | Cancelled mug |

To try guest checkout, stay signed out, add a product, place the order, then open [http://localhost:3000/orders](http://localhost:3000/orders) in the same browser.

You can also register a new account at [http://localhost:3000/register](http://localhost:3000/register).

## Tests

```bash
npm test
```

The suite uses `prisma/test.db` and covers cart totals, order persistence, server-side price checks, stock limits, concurrent checkouts, guest isolation, shopper isolation, and admin access.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/products` | List catalog products |
| `GET` | `/api/products/:id` | Fetch one product |
| `POST` | `/api/cart/quote` | Price a cart from the database |
| `POST` | `/api/auth/register` | Create a shopper account |
| `POST` | `/api/auth/login` | Sign in |
| `POST` | `/api/auth/demo` | Sign in as a demo shopper |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/me` | Return the signed-in user, or `null` |
| `POST` | `/api/orders` | Create an order |
| `GET` | `/api/orders` | List orders the caller can see |
| `GET` | `/api/orders/:id` | Fetch one order the caller can see |
| `POST` | `/api/orders/:id/confirm` | Confirm a pending order |
| `POST` | `/api/orders/:id/cancel` | Cancel an order and restore stock |

Example checkout payload:

```json
{
  "customerName": "Alex Rivera",
  "customerEmail": "alex.rivera@example.com",
  "items": [{ "productId": "prod_ember_mug", "quantity": 2 }]
}
```

Errors use this shape:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Only 1 unit of Last Light Monitor Bar is available.",
    "details": {}
  }
}
```

## Project layout

```
prisma/           schema, migrations, and seed data
src/app/          pages and API routes
src/components/   cart state and shared UI
src/lib/          pricing, checkout, auth, and database helpers
tests/            unit and integration tests
scripts/zip.mjs   source archive for submission
```

## Submission archive

```bash
npm run zip
```

The archive excludes `node_modules`, `.next`, `.git`, local SQLite files, and `.env`. It should stay under 10 MB.
