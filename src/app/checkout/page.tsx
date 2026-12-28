"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useCart } from "@/components/CartProvider";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { formatMoney } from "@/lib/money";

type Quote = {
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    lineTotalCents: number;
  }>;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  valid: boolean;
};

export default function CheckoutPage() {
  const router = useRouter();
  const { items, hydrated, clearCart } = useCart();
  const { user, ready } = useAuth();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = nameDraft ?? user?.name ?? "";
  const email = emailDraft ?? user?.email ?? "";

  useEffect(() => {
    if (!hydrated || items.length === 0) {
      return;
    }

    let cancelled = false;

    async function loadQuote() {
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
        }
      } catch (quoteError) {
        if (!cancelled) {
          setError(
            quoteError instanceof ClientApiError
              ? quoteError.message
              : "Checkout totals could not be loaded.",
          );
        }
      }
    }

    void loadQuote();
    return () => {
      cancelled = true;
    };
  }, [hydrated, items]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const data = await apiFetch<{ order: { id: string } }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: name,
          customerEmail: email,
          items: items.map((item) => ({
            productId: item.id,
            quantity: item.quantity,
          })),
        }),
      });
      clearCart();
      router.push(`/orders/${data.order.id}?placed=1`);
    } catch (submitError) {
      setError(
        submitError instanceof ClientApiError
          ? submitError.message
          : "The order could not be placed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!hydrated || !ready) {
    return <p className="text-muted">Preparing checkout…</p>;
  }

  if (items.length === 0) {
    return (
      <section className="card px-6 py-12 text-center">
        <h1 className="font-serif text-4xl">Nothing to check out</h1>
        <p className="mt-3 text-muted">Your cart is empty, so there is no order to place.</p>
        <Link href="/" className="btn btn-primary mt-6">
          Return to catalog
        </Link>
      </section>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
      <section className="card p-6 sm:p-8">
        <h1 className="font-serif text-4xl">Checkout</h1>
        <p className="mt-2 text-muted">
          Enter your details to place the order. Prices and stock are confirmed on the server.
          {user
            ? " This order is saved to your account."
            : " You can check out as a guest. This browser keeps a private guest session so only you can view or cancel the order."}
        </p>
        {!user ? (
          <p className="mt-3 text-sm text-muted">
            Prefer an account?{" "}
            <Link href="/login?next=/checkout" className="font-semibold text-accent-dark underline">
              Sign in
            </Link>{" "}
            or{" "}
            <Link href="/register" className="font-semibold text-accent-dark underline">
              create one
            </Link>
            .
          </p>
        ) : null}
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <label className="field">
            <span>Full name</span>
            <input
              value={name}
              onChange={(event) => setNameDraft(event.target.value)}
              autoComplete="name"
              required
            />
          </label>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmailDraft(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          {error ? (
            <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || (quote ? !quote.valid : false)}
          >
            {submitting ? "Placing order…" : "Place order"}
          </button>
        </form>
      </section>

      <aside className="card h-fit space-y-4 p-6">
        <h2 className="font-serif text-2xl">Review</h2>
        <ul className="space-y-3">
          {(quote?.items ?? []).map((item) => (
            <li key={item.productId} className="flex justify-between gap-3 text-sm">
              <span>
                {item.name} × {item.quantity}
              </span>
              <span>{formatMoney(item.lineTotalCents)}</span>
            </li>
          ))}
        </ul>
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
      </aside>
    </div>
  );
}
