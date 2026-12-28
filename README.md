# Lineate Market — Mini E-commerce Checkout

A full-stack checkout app for the Lineate Junior Software Engineer assignment. Shoppers can browse a seeded catalog, manage a cart, and place orders that are priced and persisted on the server.

## Architecture

The app is a Next.js App Router project with TypeScript, Prisma, and SQLite.

- **UI:** catalog, cart, checkout, sign-in, registration, order list, and order detail pages.
- **API:** Next.js route handlers under `src/app/api`.
- **Domain logic:** `src/lib/checkout.ts`, `src/lib/cart.ts`, `src/lib/catalog.ts`, and `src/lib/auth.ts`. Route handlers stay thin and call these functions.
- **Database:** Prisma models for `User`, `Session`, `Product`, `Order`, and `OrderItem`. Money is stored as integer cents.

Cart contents live in the browser (`localStorage`) so add, remove, and quantity changes stay instant. Checkout never trusts that local state for money or inventory. The cart and checkout pages ask `POST /api/cart/quote` for current prices, stock, and totals.

### Server-side pricing

`quoteCart` and `createOrder` load every product from SQLite and calculate line totals, subtotal, and total on the server. Optional client fields such as `unitPriceCents`, `priceCents`, `subtotalCents`, and `totalCents` are accepted only so a tampered payload can be ignored. The persisted order always uses the catalog price at checkout time, and each order item stores that unit price as a snapshot.

### Inventory and overselling

Each product has a `stock` count. The catalog and cart show remaining stock. Adding more than the available quantity is blocked in the UI, and checkout rejects the same case with a `409` response and a message such as `Only 1 unit of Last Light Monitor Bar is available.`

### Transactions and concurrent purchases

Order creation runs in a Prisma interactive transaction:

1. Load the requested products.
2. Recalculate prices from the database.
3. Decrement stock with a conditional update: `stock >= quantity`.
4. Insert the order and its items.
5. Commit, or roll back the whole checkout if any step fails.

The conditional decrement is the concurrency guard. If two requests try to buy the last unit, only one `UPDATE` matches a row. The other request sees `count !== 1`, throws an insufficient-stock error, and leaves inventory unchanged. Stock cannot go negative.

SQLite allows one writer at a time, so checkout writes are also queued in process and retried if a lock timeout occurs. The database transaction remains the source of truth: even if two app processes raced, the conditional stock update would still reject the losing purchase.

Successful checkout writes a `confirmed` order. Seed data also includes a `pending` order and a `cancelled` order so every status is visible immediately. Pending orders can be confirmed. Pending or confirmed orders can be cancelled, which restores stock in a transaction.

### Accounts and per-user orders

Shoppers sign in with an email and password. Passwords are stored as scrypt hashes, and the browser keeps an HttpOnly session cookie. Catalog browsing and cart quotes stay public. Placing an order, listing orders, and reading, confirming, or cancelling an order all require that session.

Every order stores the signed-in user's id. `GET /api/orders` returns only that user's orders. `GET /api/orders/:id`, confirm, and cancel look up the order by both id and owner. Another signed-in user receives `404` and cannot change the order or restore its stock.

There is no separate admin view in this app. A production shop would add one for fulfillment staff, still without letting one customer open another customer's orders.

## Demo accounts

After `npm run setup` or `npm run db:seed`, open [http://localhost:3000/login](http://localhost:3000/login). Each demo account uses the password `MarketDemo1!`, and the sign-in page can also sign you in with one click.

| Name | Email | Seeded order |
| --- | --- | --- |
| Maya Chen | `maya.chen@example.com` | Confirmed headphones and mouse |
| Jordan Hale | `jordan.hale@example.com` | Pending desk lamp, ready to confirm or cancel |
| Samira Ortiz | `samira.ortiz@example.com` | Cancelled mug |

You can also register a new account from [http://localhost:3000/register](http://localhost:3000/register). A new account starts with an empty order list.

## Prerequisites

- Node.js 20.9 or newer
- npm 10 or newer

No separate database server is required.

## Local setup

```bash
cp .env.example .env
npm install
npm run setup
npm run dev
```

`npm run setup` generates the Prisma client, applies migrations, and seeds sample products, three demo accounts, and one example order for each account.

The published app does not receive the local `.env` file or `prisma/dev.db`. On first request it creates a writable SQLite file, applies the schema, and loads the same seed data, so the catalog and demo accounts work without a separate database setup. Local `npm run dev`, `npm run build`, and `npm test` still use the SQLite files from `.env` and the test setup.

Open [http://localhost:3000](http://localhost:3000).

Useful follow-up commands:

```bash
npm run db:migrate    # apply migrations
npm run db:seed       # reset sample catalog and example orders
npm run db:reset      # drop, migrate, and seed
npm test              # unit + API/integration tests
npm run build         # production build
npm start             # serve the production build
npm run zip           # write mini-ecommerce-checkout.zip
```

## Tests

```bash
npm test
```

The suite uses a separate SQLite file (`prisma/test.db`) and covers:

- cart merging and subtotal/total calculation
- order creation and persistence of orders plus order items
- server-side price validation when the client sends tampered prices
- stock validation that rejects quantities above available inventory
- concurrent checkouts competing for limited stock
- sign-in, and order ownership isolation across list, detail, confirm, and cancel

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/products` | List catalog products with price and stock |
| `GET` | `/api/products/:id` | Fetch one product |
| `POST` | `/api/cart/quote` | Price a cart from the database and report stock issues |
| `POST` | `/api/auth/register` | Create an account and start a session |
| `POST` | `/api/auth/login` | Sign in with email and password |
| `POST` | `/api/auth/demo` | Sign in as a seeded demo account |
| `POST` | `/api/auth/logout` | End the current session |
| `GET` | `/api/auth/me` | Return the signed-in user, or `null` |
| `POST` | `/api/orders` | Create an order for the signed-in user |
| `GET` | `/api/orders` | List the signed-in user's orders |
| `GET` | `/api/orders/:id` | Fetch one of the signed-in user's orders |
| `POST` | `/api/orders/:id/confirm` | Confirm one of the signed-in user's pending orders |
| `POST` | `/api/orders/:id/cancel` | Cancel one of the signed-in user's orders and restore stock |

### Quote a cart

```http
POST /api/cart/quote
Content-Type: application/json

{
  "items": [{ "productId": "prod_ember_mug", "quantity": 2 }]
}
```

### Place an order

Sign in first so the response includes the `lineate_session` cookie, then send that cookie with the order request.

```http
POST /api/orders
Content-Type: application/json
Cookie: lineate_session=...

{
  "customerName": "Alex Rivera",
  "customerEmail": "alex.rivera@example.com",
  "items": [{ "productId": "prod_ember_mug", "quantity": 2 }]
}
```

Error responses use this shape:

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
prisma/                 schema, migrations, and seed data
src/app/                pages and API routes
src/components/         cart state and shared UI
src/lib/                pricing, checkout, auth, validation, and Prisma client
tests/                  unit and integration tests
scripts/zip.sh          clean source archive for submission
```

## Submission archive

```bash
npm run zip
```

The archive excludes `node_modules`, `.next`, `.git`, local SQLite files, and `.env`. It should stay well under 10 MB.
