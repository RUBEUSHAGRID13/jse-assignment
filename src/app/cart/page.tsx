"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { StockBadge } from "@/components/StockBadge";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { formatMoney } from "@/lib/money";

type Quote = {
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
    availableStock: number;
    imagePath: string;
  }>;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  valid: boolean;
  issues: Array<{ productName: string; available: number; requested: number }>;
};

export default function CartPage() {
  const { items, hydrated, setQuantity, removeItem, syncStock } = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    let cancelled = false;

    async function refreshQuote() {
      try {
        const data = await apiFetch<{ quote: Quote }>("/api/cart/quote", {
          method: "POST",
          body: JSON.stringify({
            items: items.map((item) => ({
              productId: item.id,
              quantity: item.quantity,
            })),
          }),
        });
        if (!cancelled) {
          setQuote(data.quote);
          syncStock(
            data.quote.items.map((item) => ({
              id: item.productId,
              stock: item.availableStock,
              priceCents: item.unitPriceCents,
              name: item.name,
            })),
          );
          setError(null);
        }
      } catch (quoteError) {
        if (!cancelled) {
          setError(
            quoteError instanceof ClientApiError
              ? quoteError.message
              : "Cart totals could not be refreshed.",
          );
        }
      }
    }

    void refreshQuote();
    return () => {
      cancelled = true;
    };
  }, [hydrated, items, syncStock]);

  if (!hydrated) {
    return <p className="text-muted">Loading your cart…</p>;
  }

  if (items.length === 0) {
    return (
      <section className="card px-6 py-12 text-center">
        <h1 className="font-serif text-4xl">Your cart is empty</h1>
        <p className="mt-3 text-muted">Add something from the catalog to start an order.</p>
        <Link href="/" className="btn btn-primary mt-6">
          Browse catalog
        </Link>
      </section>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.8fr)]">
      <section className="space-y-4">
        <h1 className="font-serif text-4xl">Shopping cart</h1>
        {notice ? (
          <p className="rounded-2xl bg-warn-soft px-4 py-3 text-warn" role="status">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {quote && !quote.valid ? (
          <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
            Some quantities are higher than the current stock. Reduce them before checkout.
          </p>
        ) : null}

        {items.map((cartItem) => {
          const quoted = quote?.items.find((item) => item.productId === cartItem.id);
          const item = {
            productId: cartItem.id,
            name: quoted?.name ?? cartItem.name,
            quantity: cartItem.quantity,
            unitPriceCents: quoted?.unitPriceCents ?? cartItem.priceCents,
            lineTotalCents: quoted
              ? quoted.unitPriceCents * cartItem.quantity
              : cartItem.priceCents * cartItem.quantity,
            availableStock: quoted?.availableStock ?? cartItem.stock,
            imagePath: quoted?.imagePath ?? cartItem.imagePath,
          };

          return (
          <article key={item.productId} className="card flex flex-col gap-4 p-4 sm:flex-row">
            {/* Local SVG illustrations do not need Next.js image optimization. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imagePath}
              alt=""
              className="h-28 w-full rounded-2xl object-cover sm:w-36"
            />
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl">{item.name}</h2>
                  <p className="text-muted">{formatMoney(item.unitPriceCents)} each</p>
                </div>
                <StockBadge stock={item.availableStock} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    aria-label={`Decrease quantity of ${item.name}`}
                    onClick={() => {
                      const nextError = setQuantity(item.productId, item.quantity - 1);
                      setNotice(nextError);
                    }}
                  >
                    −
                  </button>
                  <span className="min-w-8 text-center font-semibold">{item.quantity}</span>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    aria-label={`Increase quantity of ${item.name}`}
                    onClick={() => {
                      const nextError = setQuantity(item.productId, item.quantity + 1);
                      setNotice(nextError);
                    }}
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <p className="font-semibold">{formatMoney(item.lineTotalCents)}</p>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => removeItem(item.productId)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          </article>
          );
        })}
      </section>

      <aside className="card h-fit space-y-4 p-6">
        <h2 className="font-serif text-2xl">Order summary</h2>
        <div className="flex justify-between text-muted">
          <span>Subtotal</span>
          <span>{formatMoney(quote?.subtotalCents ?? 0)}</span>
        </div>
        <div className="flex justify-between text-muted">
          <span>Shipping</span>
          <span>{formatMoney(quote?.shippingCents ?? 0)}</span>
        </div>
        <div className="flex justify-between border-t border-line pt-4 text-lg font-semibold">
          <span>Total</span>
          <span>{formatMoney(quote?.totalCents ?? 0)}</span>
        </div>
        <p className="text-sm text-muted">
          Totals are calculated on the server from current catalog prices.
        </p>
        <Link
          href="/checkout"
          className={`btn btn-primary w-full ${quote && !quote.valid ? "pointer-events-none opacity-55" : ""}`}
          aria-disabled={quote ? !quote.valid : false}
        >
          Continue to checkout
        </Link>
      </aside>
    </div>
  );
}
